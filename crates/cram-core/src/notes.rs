//! A unit's notes: the block grammar the notes writer writes in and the unit page reads (docs/notes.md), and the
//! checker that holds the notes to the book (every goal has a part, every quote is on the page it cites).
//! The web reads the same grammar (web/src/lib/components/unit/notes.ts).

/// The notes, parsed.
#[derive(Debug, Clone, PartialEq, Eq, Default)]
pub struct Notes {
    /// Markdown before the first part (usually nothing).
    pub lead: String,
    pub parts: Vec<Part>,
}

/// One part: `## Title {goals 1, 2}`, then its blocks.
#[derive(Debug, Clone, PartialEq, Eq, Default)]
pub struct Part {
    pub title: String,
    /// The 1-based numbers of the unit's goals (its objectives) this part teaches; empty for a part on no one goal.
    pub goals: Vec<u32>,
    pub blocks: Vec<Block>,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum Block {
    /// Markdown + KaTeX prose.
    Text(String),
    /// `:::example <problem>`, numbered steps, `:::`.
    Example { problem: String, steps: Vec<Step> },
    /// A ```figure block: the figure spec's JSON (`crate::figure`).
    Figure(String),
    /// `:::predict [lang]`, a fenced code block, `:::output`, what it prints, optionally `:::why` and why, `:::`.
    Predict { lang: String, code: String, output: String, why: String },
    /// `:::order <method>`, its steps numbered in the right order, `:::`.
    Order { title: String, steps: Vec<String> },
    /// `:::explain <prompt>`, the key points an answer needs as a `-` list, `:::`.
    Explain { prompt: String, points: Vec<String> },
}

/// One step of a worked example: `1. <work> — <why>`, the why optional.
#[derive(Debug, Clone, PartialEq, Eq, Default)]
pub struct Step {
    pub work: String,
    pub why: String,
}

/// A citation: `[p. 209](source:<sourceId>?page=241 "words on that page")`.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Cite {
    /// The link text: the printed page as the book numbers it ("p. 209").
    pub label: String,
    pub source_id: String,
    /// 1-based PDF page; `None` for a source without pages.
    pub page: Option<u32>,
    /// Words copied exactly from that page; '' for none.
    pub quote: String,
}

/// The blocks a part holds besides prose, by their `:::` name.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum Kind {
    Example,
    Order,
    Predict,
    Explain,
}

/// Where a predict-the-output block is.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum Section {
    Code,
    Output,
    Why,
}

/// A `:::` block being read.
struct Open {
    kind: Kind,
    /// The line it opened on.
    at: usize,
    /// What follows its name: the problem, the method, the prompt, the code's language.
    head: String,
    /// Lines before its first item.
    pre: Vec<String>,
    /// Its numbered steps or `-` points, each with the lines that continue it.
    items: Vec<String>,
    section: Section,
    code: Option<String>,
    output: Vec<String>,
    why: Vec<String>,
    has_output: bool,
}

/// Where the lines of an open code fence go.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum Into {
    /// Prose (kept with its fence lines).
    Text,
    /// A ```figure block.
    Figure,
    /// Lines of the open `:::` block (kept with its fence lines).
    Block,
    /// A predict-the-output block's code.
    Code,
}

struct Fence {
    c: char,
    n: usize,
    at: usize,
    into: Into,
    body: Vec<String>,
}

/// An opening or closing fence: its character, its length, and the info string after it.
fn fence(line: &str) -> Option<(char, usize, &str)> {
    let t = line.trim_start();
    let c = t.chars().next().filter(|c| *c == '`' || *c == '~')?;
    let n = t.chars().take_while(|x| *x == c).count();
    (n >= 3).then(|| (c, n, t[n..].trim()))
}

/// A numbered item's text: `1. text` or `1) text`.
fn numbered(line: &str) -> Option<&str> {
    let t = line.trim_start();
    let digits = t.bytes().take_while(u8::is_ascii_digit).count();
    if digits == 0 || !matches!(t.as_bytes().get(digits), Some(b'.' | b')')) {
        return None;
    }
    t[digits + 1..].strip_prefix(' ').map(str::trim)
}

/// A `-` or `*` list item's text.
fn bullet(line: &str) -> Option<&str> {
    let t = line.trim_start();
    t.strip_prefix("- ").or_else(|| t.strip_prefix("* ")).map(str::trim)
}

/// A part heading's title and goals: `## Title {goals 1, 2}` (or `{goal 3}`).
fn heading(at: usize, rest: &str) -> Result<(String, Vec<u32>), String> {
    let rest = rest.trim();
    let braces = rest.strip_suffix('}').and_then(|r| r.rfind('{').map(|i| (r[..i].trim(), r[i + 1..].trim())));
    let Some((title, inner)) = braces.filter(|(_, inner)| inner.starts_with("goal")) else {
        return Ok((rest.to_owned(), Vec::new()));
    };
    let bad = || format!("Line {at}: write a part's goals as `{{goals 1, 2}}` (the numbers of the unit's goals).");
    let numbers = inner.trim_start_matches("goals").trim_start_matches("goal");
    let mut goals = Vec::new();
    for n in numbers.split([',', ' ']).filter(|s| !s.is_empty()) {
        match n.parse::<u32>() {
            Ok(g) if g >= 1 => goals.push(g),
            _ => return Err(bad()),
        }
    }
    if goals.is_empty() {
        return Err(bad());
    }
    Ok((title.to_owned(), goals))
}

#[derive(Default)]
struct Parser {
    notes: Notes,
    part: Option<Part>,
    text: Vec<String>,
    fence: Option<Fence>,
    open: Option<Open>,
}

impl Parser {
    fn flush_text(&mut self) {
        let text = self.text.join("\n").trim().to_owned();
        self.text.clear();
        if text.is_empty() {
            return;
        }
        match self.part.as_mut() {
            Some(p) => p.blocks.push(Block::Text(text)),
            None if self.notes.lead.is_empty() => self.notes.lead = text,
            None => {
                self.notes.lead.push_str("\n\n");
                self.notes.lead.push_str(&text);
            }
        }
    }

    fn push(&mut self, at: usize, block: Block) -> Result<(), String> {
        match self.part.as_mut() {
            Some(p) => {
                p.blocks.push(block);
                Ok(())
            }
            None => Err(format!(
                "Line {at}: a block sits before the first part; start a part with `## Title {{goals 1}}` first."
            )),
        }
    }

    /// A line of the open `:::` block that isn't a marker or code.
    fn block_line(&mut self, raw: &str) {
        let Some(o) = self.open.as_mut() else { return };
        if o.kind == Kind::Predict {
            match o.section {
                Section::Code if !raw.trim().is_empty() => {
                    let code = o.code.get_or_insert_with(String::new);
                    if !code.is_empty() {
                        code.push('\n');
                    }
                    code.push_str(raw);
                }
                Section::Code => {}
                Section::Output => o.output.push(raw.to_owned()),
                Section::Why => o.why.push(raw.to_owned()),
            }
            return;
        }
        let item = match o.kind {
            Kind::Explain => bullet(raw),
            _ => numbered(raw),
        };
        match item {
            Some(t) => o.items.push(t.to_owned()),
            None if raw.trim().is_empty() => {}
            None => match o.items.last_mut() {
                Some(last) => {
                    last.push('\n');
                    last.push_str(raw.trim());
                }
                None => o.pre.push(raw.trim().to_owned()),
            },
        }
    }

    fn marker(&mut self, at: usize, name: &str, rest: &str) -> Result<(), String> {
        let kind = match name {
            "example" => Some(Kind::Example),
            "order" => Some(Kind::Order),
            "predict" => Some(Kind::Predict),
            "explain" => Some(Kind::Explain),
            _ => None,
        };
        match (self.open.as_mut(), kind, name) {
            (None, None, "") => Err(format!("Line {at}: a `:::` closes no block.")),
            (None, None, other) => Err(format!(
                "Line {at}: `:::{other}` isn't a block; use `:::example`, `:::order`, `:::predict` or `:::explain`."
            )),
            (None, Some(kind), _) => {
                self.flush_text();
                self.open = Some(Open {
                    kind,
                    at,
                    head: rest.trim().to_owned(),
                    pre: Vec::new(),
                    items: Vec::new(),
                    section: Section::Code,
                    code: None,
                    output: Vec::new(),
                    why: Vec::new(),
                    has_output: false,
                });
                Ok(())
            }
            (Some(_), _, "") => {
                let o = self.open.take().expect("open");
                let block = close(o)?;
                self.push(at, block)
            }
            (Some(o), None, "output") if o.kind == Kind::Predict => {
                o.section = Section::Output;
                o.has_output = true;
                Ok(())
            }
            (Some(o), None, "why") if o.kind == Kind::Predict => {
                o.section = Section::Why;
                Ok(())
            }
            (Some(_), _, other) => {
                Err(format!("Line {at}: `:::{other}` opens inside another block; close that one with `:::` first."))
            }
        }
    }

    fn line(&mut self, at: usize, raw: &str) -> Result<(), String> {
        if let Some(f) = self.fence.as_mut() {
            let closes = fence(raw).is_some_and(|(c, n, info)| c == f.c && n >= f.n && info.is_empty());
            if !closes {
                match f.into {
                    Into::Text => self.text.push(raw.to_owned()),
                    Into::Block => self.block_line(raw),
                    Into::Figure | Into::Code => f.body.push(raw.to_owned()),
                }
                return Ok(());
            }
            let f = self.fence.take().expect("fence");
            match f.into {
                Into::Text => self.text.push(raw.to_owned()),
                Into::Block => self.block_line(raw),
                Into::Code => {
                    if let Some(o) = self.open.as_mut() {
                        o.code = Some(f.body.join("\n"));
                    }
                }
                Into::Figure => {
                    let src = f.body.join("\n");
                    crate::figure::check(&src).map_err(|e| format!("Line {}: the figure won't draw: {e}", f.at))?;
                    self.push(f.at, Block::Figure(src))?;
                }
            }
            return Ok(());
        }
        if let Some((c, n, info)) = fence(raw) {
            let into = match self.open.as_ref() {
                Some(o) if o.kind == Kind::Predict && o.section == Section::Code => Into::Code,
                Some(_) => Into::Block,
                None if info == "figure" => Into::Figure,
                None => Into::Text,
            };
            match into {
                Into::Text => self.text.push(raw.to_owned()),
                Into::Block => self.block_line(raw),
                Into::Figure => self.flush_text(),
                Into::Code => {
                    if let Some(o) = self.open.as_mut().filter(|o| o.head.is_empty()) {
                        o.head = info.to_owned();
                    }
                }
            }
            self.fence = Some(Fence { c, n, at, into, body: Vec::new() });
            return Ok(());
        }
        let t = raw.trim();
        if let Some(m) = t.strip_prefix(":::") {
            let (name, rest) = m.split_once(char::is_whitespace).unwrap_or((m, ""));
            return self.marker(at, name.trim(), rest);
        }
        if self.open.is_some() {
            self.block_line(raw);
        } else if let Some(rest) = raw.strip_prefix("## ") {
            self.flush_text();
            let (title, goals) = heading(at, rest)?;
            if let Some(p) = self.part.replace(Part { title, goals, blocks: Vec::new() }) {
                self.notes.parts.push(p);
            }
        } else {
            self.text.push(raw.to_owned());
        }
        Ok(())
    }

    fn finish(mut self) -> Result<Notes, String> {
        if let Some(f) = &self.fence {
            return Err(format!("Line {}: a code block is never closed with {}.", f.at, f.c.to_string().repeat(f.n)));
        }
        if let Some(o) = &self.open {
            return Err(format!("Line {}: the `:::{}` block is never closed with `:::`.", o.at, name(o.kind)));
        }
        self.flush_text();
        if let Some(p) = self.part.take() {
            self.notes.parts.push(p);
        }
        if self.notes.parts.is_empty() {
            return Err("The notes have no parts: start each with `## Title {goals 1, 2}`.".to_owned());
        }
        Ok(self.notes)
    }
}

fn name(kind: Kind) -> &'static str {
    match kind {
        Kind::Example => "example",
        Kind::Order => "order",
        Kind::Predict => "predict",
        Kind::Explain => "explain",
    }
}

/// Lines joined and trimmed, a fence around them dropped (an output written as a code block).
fn joined(lines: &[String]) -> String {
    let text = lines.join("\n");
    let text = text.trim();
    let inner: Vec<&str> = text.lines().collect();
    if inner.len() >= 2 && fence(inner[0]).is_some() && fence(inner[inner.len() - 1]).is_some() {
        return inner[1..inner.len() - 1].join("\n");
    }
    text.to_owned()
}

/// The finished block, or what it lacks.
fn close(o: Open) -> Result<Block, String> {
    let at = o.at;
    let head = if o.pre.is_empty() { o.head } else { format!("{}\n{}", o.head, o.pre.join("\n")).trim().to_owned() };
    match o.kind {
        Kind::Example => {
            if head.is_empty() {
                return Err(format!("Line {at}: a worked example needs its problem: `:::example <the problem>`."));
            }
            if o.items.is_empty() {
                return Err(format!("Line {at}: a worked example needs numbered steps (`1. work — why`)."));
            }
            let steps = o
                .items
                .into_iter()
                .map(|s| match s.split_once(" — ") {
                    Some((work, why)) if !why.contains('\n') => {
                        Step { work: work.trim().to_owned(), why: why.trim().to_owned() }
                    }
                    _ => Step { work: s, why: String::new() },
                })
                .collect();
            Ok(Block::Example { problem: head, steps })
        }
        Kind::Order => {
            if o.items.len() < 2 {
                return Err(format!("Line {at}: steps in order need two steps or more, numbered in the right order."));
            }
            Ok(Block::Order { title: head, steps: o.items })
        }
        Kind::Explain => {
            if head.is_empty() {
                return Err(format!("Line {at}: an explain-it-back needs its prompt: `:::explain <the prompt>`."));
            }
            if o.items.is_empty() {
                return Err(format!(
                    "Line {at}: an explain-it-back needs the key points an answer has, as a `-` list."
                ));
            }
            Ok(Block::Explain { prompt: head, points: o.items })
        }
        Kind::Predict => {
            let code = o.code.unwrap_or_default();
            if code.trim().is_empty() {
                return Err(format!("Line {at}: a predict-the-output needs its code, in a fenced code block."));
            }
            if !o.has_output {
                return Err(format!("Line {at}: a predict-the-output needs `:::output` and what the code prints."));
            }
            Ok(Block::Predict { lang: head, code, output: joined(&o.output), why: joined(&o.why) })
        }
    }
}

/// Parses notes, or says what to fix (with the line).
pub fn parse(body: &str) -> Result<Notes, String> {
    citations(body)?;
    let mut p = Parser::default();
    for (i, raw) in body.lines().enumerate() {
        p.line(i + 1, raw)?;
    }
    p.finish()
}

const CITE: &str = "](source:";

/// Every citation in some markdown, in order, or the first malformed one.
pub fn citations(md: &str) -> Result<Vec<Cite>, String> {
    let mut out = Vec::new();
    let mut rest = md;
    while let Some(at) = rest.find(CITE) {
        let label = rest[..at].rfind('[').map_or("", |i| &rest[i + 1..at]).trim().to_owned();
        let after = &rest[at + CITE.len()..];
        let never_closed = || "A citation link `(source:…` is never closed with `)`.".to_owned();
        let id_end = after.find(['?', ' ', ')', '"']).ok_or_else(never_closed)?;
        let source_id = after[..id_end].trim().to_owned();
        if source_id.is_empty() {
            return Err("A citation `(source:…)` names no source id.".to_owned());
        }
        let mut tail = &after[id_end..];
        let mut page = None;
        if let Some(q) = tail.strip_prefix('?') {
            let end = q.find([' ', ')']).ok_or_else(never_closed)?;
            let target = &q[..end];
            let n = target.strip_prefix("page=").ok_or_else(|| {
                format!("The citation `source:{source_id}?{target}` should be `source:<id>` or `source:<id>?page=N`.")
            })?;
            page = match n.parse::<u32>() {
                Ok(p) if p >= 1 => Some(p),
                _ => {
                    return Err(format!(
                        "The citation `source:{source_id}?{target}` has a page that isn't a PDF page number from 1 up."
                    ));
                }
            };
            tail = &q[end..];
        }
        let mut quote = String::new();
        let trimmed = tail.trim_start();
        if let Some(q) = trimmed.strip_prefix('"') {
            let close = q.match_indices('"').map(|(i, _)| i).find(|&i| q[i + 1..].trim_start().starts_with(')'));
            let Some(i) = close else {
                return Err(format!(
                    "A citation's quote is never closed: write it as `(source:{source_id}?page=N \"words from the page\")`."
                ));
            };
            quote = q[..i].trim().to_owned();
            tail = q[i + 1..].trim_start();
        } else {
            tail = trimmed;
        }
        let Some(next) = tail.strip_prefix(')') else { return Err(never_closed()) };
        out.push(Cite { label, source_id, page, quote });
        rest = next;
    }
    Ok(out)
}

/// Text folded for finding a quote on a page whose text layer splits words, drops or doubles spaces and breaks words
/// over lines with a hyphen: no whitespace, hyphens or dashes, lower case, ligatures expanded, curly quotes straight.
/// The reader folds the same way (web/src/lib/components/sources/quote.ts).
pub fn fold(s: &str) -> String {
    let mut out = String::with_capacity(s.len());
    for c in s.chars() {
        match c {
            c if c.is_whitespace() => {}
            '\u{00ad}' | '-' | '\u{2010}'..='\u{2015}' | '\u{2212}' => {}
            '‘' | '’' | '‚' | '‛' => out.push('\''),
            '“' | '”' | '„' | '‟' => out.push('"'),
            'ﬀ' => out.push_str("ff"),
            'ﬁ' => out.push_str("fi"),
            'ﬂ' => out.push_str("fl"),
            'ﬃ' => out.push_str("ffi"),
            'ﬄ' => out.push_str("ffl"),
            'ﬅ' | 'ﬆ' => out.push_str("st"),
            c => out.extend(c.to_lowercase()),
        }
    }
    out
}

/// `quote` is on the page.
pub fn quote_on(page: &str, quote: &str) -> bool {
    let q = fold(quote);
    !q.is_empty() && fold(page).contains(&q)
}

/// Everything a part says, for its citations.
fn part_text(p: &Part) -> String {
    let mut out = String::new();
    for b in &p.blocks {
        let pieces: Vec<&str> = match b {
            Block::Text(t) => vec![t],
            Block::Example { problem, steps } => {
                std::iter::once(problem.as_str()).chain(steps.iter().flat_map(|s| [&*s.work, &*s.why])).collect()
            }
            Block::Order { title, steps } => {
                std::iter::once(title.as_str()).chain(steps.iter().map(|s| &**s)).collect()
            }
            Block::Explain { prompt, points } => {
                std::iter::once(prompt.as_str()).chain(points.iter().map(|s| &**s)).collect()
            }
            Block::Predict { why, .. } => vec![why],
            Block::Figure(_) => vec![],
        };
        for piece in pieces {
            out.push_str(piece);
            out.push('\n');
        }
    }
    out
}

/// The page number a label names ("p. 209" → "209"), when it names one.
fn label_number(label: &str) -> Option<&str> {
    let start = label.find(|c: char| c.is_ascii_digit())?;
    let rest = &label[start..];
    Some(&rest[..rest.find(|c: char| !c.is_ascii_digit()).unwrap_or(rest.len())])
}

/// What the checker can say about one cited page.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Lookup<'a> {
    /// Its text, and its printed label when the book's page map knows it.
    Page { text: &'a str, label: Option<&'a str> },
    /// A page the book doesn't have (past its last page).
    Missing { pages: u32 },
    /// A source of this course whose pages can't be read (a scan, a link, no page map): its quotes go unchecked.
    Unchecked,
    /// Not a source of this course.
    Unknown,
}

/// What the checker found.
#[derive(Debug, Clone, PartialEq, Eq, Default)]
pub struct Report {
    /// The 1-based goals with a part.
    pub covered: Vec<u32>,
    /// Quotes checked against their page, and how many were there.
    pub quotes: u32,
    pub found: u32,
    /// Everything to fix, one line each.
    pub misses: Vec<String>,
}

/// Checks notes against the unit's `goals` and the pages they cite. `cite` asks that every part cite a page (the unit
/// has sources to cite). `lookup` answers for a cited source and PDF page.
pub fn check<'a>(notes: &Notes, goals: &[String], cite: bool, lookup: impl Fn(&str, u32) -> Lookup<'a>) -> Report {
    let n = u32::try_from(goals.len()).unwrap_or(u32::MAX);
    let mut covered = std::collections::BTreeSet::new();
    let mut r = Report::default();
    for part in &notes.parts {
        for &g in &part.goals {
            if (1..=n).contains(&g) {
                covered.insert(g);
            } else {
                r.misses.push(format!("“{}” names goal {g}; the unit has {n} goals.", part.title));
            }
        }
        // `parse` already refused malformed citations
        let cites = citations(&part_text(part)).unwrap_or_default();
        if cite && cites.is_empty() {
            r.misses.push(format!(
                "“{}” cites no page: link each claim to its page as `[p. N](source:<id>?page=N)`.",
                part.title
            ));
        }
        for c in &cites {
            let Some(page) = c.page else { continue };
            match lookup(&c.source_id, page) {
                Lookup::Page { text, label } => {
                    let printed = label.map(|l| format!(" (printed p. {l})")).unwrap_or_default();
                    if !c.quote.is_empty() && !text.trim().is_empty() {
                        r.quotes += 1;
                        if quote_on(text, &c.quote) {
                            r.found += 1;
                        } else {
                            r.misses.push(format!(
                                "The quote “{}” is not on PDF page {page}{printed}: quote it from the page it is on, \
                                 word for word, or drop the quote.",
                                c.quote
                            ));
                        }
                    }
                    if let (Some(l), Some(said)) = (label, label_number(&c.label))
                        && l.bytes().all(|b| b.is_ascii_digit())
                        && said != l
                    {
                        r.misses.push(format!(
                            "“{}” links PDF page {page}; PDF page {page} is printed p. {l}. Fix the label or the page.",
                            c.label
                        ));
                    }
                }
                Lookup::Missing { pages } => r
                    .misses
                    .push(format!("“{}” links PDF page {page}, past the end of the book ({pages} pages).", c.label)),
                Lookup::Unchecked => {}
                Lookup::Unknown => r.misses.push(format!(
                    "“{}” cites source {}, which isn't one of this course's sources.",
                    c.label, c.source_id
                )),
            }
        }
    }
    for (i, g) in goals.iter().enumerate() {
        let k = u32::try_from(i + 1).unwrap_or(u32::MAX);
        if !covered.contains(&k) {
            r.misses.push(format!("Goal {k} ({g}) has no part: give it one with `{{goals {k}}}` in its heading."));
        }
    }
    r.covered = covered.into_iter().collect();
    r
}

#[cfg(test)]
mod tests {
    use super::*;

    const NOTES: &str = r#"A short lead.

## The idea {goals 1}

Differentiate both sides and treat $y$ as a function of $x$ [p. 209](source:S1?page=241 "the method of implicit differentiation").

```figure
{"x": [-6, 6], "items": [{"type": "circle", "center": [0, 0], "r": 5}]}
```

## Tangent line at a point {goals 2, 3}

:::example Find the tangent to $x^2 + y^2 = 25$ at $(3, 4)$.
1. $2x + 2yy' = 0$ — differentiate both sides
2. $y' = -x/y$
   $$y' = -\tfrac{3}{4}$$
3. $y - 4 = -\tfrac34(x - 3)$ — point-slope form
:::

:::order The method
1. Differentiate both sides
2. Collect the $y'$ terms
3. Factor and divide
:::

:::explain Why does every $y$-term pick up a $y'$?
- $y$ is a function of $x$
- the chain rule
:::

## Pass by value {goal 3}

:::predict cpp
```cpp
void bump(int n) { n++; }
int main() { int a = 4; bump(a); std::cout << a; }
```
:::output
4
:::why
`bump` got a copy of `a`.
:::
"#;

    #[test]
    fn notes_parse_into_parts_and_blocks() {
        let n = parse(NOTES).expect("parses");
        assert_eq!(n.lead, "A short lead.");
        assert_eq!(
            n.parts.iter().map(|p| p.title.as_str()).collect::<Vec<_>>(),
            ["The idea", "Tangent line at a point", "Pass by value"]
        );
        assert_eq!(n.parts.iter().map(|p| p.goals.clone()).collect::<Vec<_>>(), [vec![1], vec![2, 3], vec![3]]);
        let idea = &n.parts[0].blocks;
        assert!(matches!(&idea[0], Block::Text(t) if t.starts_with("Differentiate both sides")));
        assert!(matches!(&idea[1], Block::Figure(src) if src.contains("circle")));
        let Block::Example { problem, steps } = &n.parts[1].blocks[0] else { panic!("an example") };
        assert_eq!(problem, "Find the tangent to $x^2 + y^2 = 25$ at $(3, 4)$.");
        assert_eq!(steps[0], Step { work: "$2x + 2yy' = 0$".into(), why: "differentiate both sides".into() });
        // a step's indented line goes with it
        assert_eq!(steps[1].work, "$y' = -x/y$\n$$y' = -\\tfrac{3}{4}$$");
        assert_eq!(steps[1].why, "");
        assert_eq!(steps.len(), 3);
        let Block::Order { title, steps } = &n.parts[1].blocks[1] else { panic!("an order") };
        assert_eq!((title.as_str(), steps.len()), ("The method", 3));
        let Block::Explain { prompt, points } = &n.parts[1].blocks[2] else { panic!("an explain") };
        assert_eq!(prompt, "Why does every $y$-term pick up a $y'$?");
        assert_eq!(points, &["$y$ is a function of $x$", "the chain rule"]);
        let Block::Predict { lang, code, output, why } = &n.parts[2].blocks[0] else { panic!("a predict") };
        assert_eq!(lang, "cpp");
        assert!(code.starts_with("void bump(int n)") && code.ends_with("std::cout << a; }"));
        assert_eq!((output.as_str(), why.as_str()), ("4", "`bump` got a copy of `a`."));
    }

    #[test]
    fn a_fence_hides_block_markers_and_headings() {
        let n = parse("## A\n\n```text\n:::\n## not a part\n```\n").expect("parses");
        assert_eq!(n.parts.len(), 1);
        assert!(matches!(&n.parts[0].blocks[0], Block::Text(t) if t.contains("## not a part")));
    }

    #[test]
    fn broken_notes_say_what_to_fix() {
        let err = |b: &str| parse(b).unwrap_err();
        assert!(err("Just prose.").contains("no parts"));
        assert!(err("## A {goals one}\nx").contains("{goals 1, 2}"));
        assert!(err("## A {goals 0}\nx").contains("{goals 1, 2}"));
        assert!(err("## A\n:::example Find it\nJust prose.\n:::").contains("numbered steps"));
        assert!(err("## A\n:::example Find it\n1. Step.\n").contains("never closed"));
        assert!(err("## A\n:::example\n1. Step.\n:::").contains("problem"));
        assert!(err("## A\n:::order M\n1. Only one\n:::").contains("two steps"));
        assert!(err("## A\n:::explain Why?\nNo points.\n:::").contains("key points"));
        assert!(err("## A\n:::predict\n```cpp\nint x;\n```\n:::").contains(":::output"));
        assert!(err("## A\n:::predict\n:::output\n4\n:::").contains("code"));
        assert!(err("## A\n:::example A\n1. x\n:::order B\n").contains("inside another"));
        assert!(err("## A\n:::\n").contains("closes no block"));
        assert!(err("## A\n:::note\nhi\n:::").contains("isn't a block"));
        assert!(err(":::order M\n1. a\n2. b\n:::\n## A\nx").contains("before the first part"));
        assert!(err("## A\n```figure\n{\"items\": [{\"type\": \"blob\"}]}\n```\n").contains("figure"));
        let e = err("## A\n\nx\n\n:::example\n");
        assert!(e.starts_with("Line 5"), "{e}");
    }

    #[test]
    fn citations_carry_their_page_and_quote() {
        let md = r#"One [p. 209](source:S1?page=241 "the method of implicit differentiation"), two [p. 210](source:S1?page=242), the key [sheet](source:KEY) and [web](https://x.y)."#;
        assert_eq!(
            citations(md).unwrap(),
            [
                Cite {
                    label: "p. 209".into(),
                    source_id: "S1".into(),
                    page: Some(241),
                    quote: "the method of implicit differentiation".into()
                },
                Cite { label: "p. 210".into(), source_id: "S1".into(), page: Some(242), quote: String::new() },
                Cite { label: "sheet".into(), source_id: "KEY".into(), page: None, quote: String::new() },
            ]
        );
        // a quote may hold brackets and parentheses
        let odd = r#"[p. 3](source:S1?page=5 "f(x) = [x]")"#;
        assert_eq!(citations(odd).unwrap()[0].quote, "f(x) = [x]");
        let err = |s: &str| citations(s).unwrap_err();
        assert!(err("[p](source:S1?page=0)").contains("page"));
        assert!(err("[p](source:S1?page=two)").contains("page"));
        assert!(err("[p](source:S1?at=3)").contains("page=N"));
        assert!(err("[p](source:?page=3)").contains("no source"));
        assert!(err("[p](source:S1?page=3 \"open quote)").contains("quote"));
        assert!(err("[p](source:S1").contains("never closed"));
    }

    #[test]
    fn quotes_are_found_through_a_messy_text_layer() {
        let page = "Instead we can use the method of implicit differ-\nentiation. This consists\nof  differentiating both sides of the equation with respect to x and then solving the resul\u{AD}ting “equation” for y9.";
        assert!(quote_on(page, "the method of implicit differentiation"));
        assert!(quote_on(page, "differentiating both sides of the equation"));
        assert!(quote_on(page, "solving the resulting \"equation\""));
        assert!(quote_on("ﬁnd the ﬂow", "find the flow"));
        assert!(!quote_on(page, "both sides of the inequality"));
        assert!(!quote_on(page, "  "));
    }

    fn goals() -> Vec<String> {
        ["Find dy/dx implicitly", "Find the tangent line", "Pass by value"].map(String::from).to_vec()
    }

    const P241: &str = "Instead we can use the method of implicit differentiation. This consists of differentiating";

    fn book<'a>(source: &str, page: u32) -> Lookup<'a> {
        match (source, page) {
            ("S1", 241) => Lookup::Page { text: P241, label: Some("209") },
            ("S1", 242) => Lookup::Page { text: "y' = -x/y", label: Some("210") },
            ("S1", p) if p > 1404 => Lookup::Missing { pages: 1404 },
            ("S1", _) => Lookup::Page { text: "", label: None },
            ("SCAN", _) => Lookup::Unchecked,
            _ => Lookup::Unknown,
        }
    }

    #[test]
    fn notes_that_cover_every_goal_from_their_pages_pass() {
        let body = "## Idea {goals 1}\nUse it [p. 209](source:S1?page=241 \"the method of implicit differentiation\").\n\n\
                    ## Tangent {goals 2, 3}\nSolve [p. 210](source:S1?page=242).";
        let r = check(&parse(body).unwrap(), &goals(), true, book);
        assert_eq!(r, Report { covered: vec![1, 2, 3], quotes: 1, found: 1, misses: vec![] });
    }

    #[test]
    fn the_checker_lists_every_miss() {
        let body = "## Idea {goals 1, 5}\nUse it [p. 209](source:S1?page=241 \"the method of explicit differentiation\").\n\n\
                    ## Tangent\nNo page here.\n\n\
                    ## Guess {goals 1}\nSee [p. 300](source:S1?page=242), [p. 9](source:S1?page=2000), \
                    [x](source:ELSE?page=1) and [scan](source:SCAN?page=4 \"anything\").";
        let r = check(&parse(body).unwrap(), &goals(), true, book);
        assert_eq!(r.covered, [1]);
        assert_eq!((r.quotes, r.found), (1, 0));
        let all = r.misses.join("\n");
        for want in [
            "Goal 2 (Find the tangent line) has no part",
            "Goal 3 (Pass by value) has no part",
            "goal 5",
            "“Tangent” cites no page",
            "the method of explicit differentiation",
            "PDF page 242 is printed p. 210",
            "past the end",
            "ELSE",
        ] {
            assert!(all.contains(want), "missing {want:?} in:\n{all}");
        }
        assert_eq!(r.misses.len(), 8, "{all}");
    }

    #[test]
    fn without_sources_to_cite_parts_need_no_pages() {
        let r = check(&parse("## Idea {goals 1, 2, 3}\nJust prose.").unwrap(), &goals(), false, book);
        assert!(r.misses.is_empty(), "{:?}", r.misses);
    }
}
