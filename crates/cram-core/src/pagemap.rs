//! A PDF book's page map (docs/notes.md § "Page map"): which printed page each PDF page is and where sections start,
//! made once per PDF source from its text. The PDF's own page labels win when it has them; else the printed page
//! numbers in each page's running head or foot are read and fitted to an offset. Agents cite PDF pages (the reader
//! counts those) while units and books name printed pages; the map turns one into the other.

use serde::{Deserialize, Serialize};
use serde_json::Value;

/// Pages either side of a page whose printed numbers vote on its offset.
const WINDOW: usize = 5;
/// Non-empty lines at the top and bottom of a page where a printed page number is looked for.
const EDGE: usize = 4;
/// Runs of numbered pages told to agents at most.
const RUNS: usize = 6;
/// Runs shorter than this are left out of the summary when a longer one exists.
const SHORT_RUN: u32 = 5;
/// A range in a locator longer than this is a typo, not pages.
const LONGEST_RANGE: u32 = 200;

/// How the labels were found.
#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub enum Method {
    /// The PDF's own page labels.
    Labels,
    /// Printed page numbers read from the pages' text.
    Printed,
    /// Neither: a scan, or a book without page numbers.
    Unnumbered,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct Section {
    /// "3.5"
    pub number: String,
    pub title: String,
    /// The 1-based PDF page it starts on.
    pub page: u32,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct PageMap {
    pub pages: u32,
    /// Pages with any text: none for a scan.
    pub texted: u32,
    pub method: Method,
    /// Each PDF page's printed label, PDF page 1 first; '' where unknown.
    pub labels: Vec<String>,
    pub sections: Vec<Section>,
}

/// One range of a PDF's page labels, from its first page on.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct LabelRange {
    /// 0-based index of its first page.
    pub first: u32,
    /// `D` decimal, `r`/`R` roman, `a`/`A` letters; `None`: the prefix alone.
    pub style: Option<char>,
    pub prefix: String,
    /// The number its first page has.
    pub start: u32,
}

/// A PDF string as qpdf's JSON writes it: `u:` text, or `b:` hex bytes (UTF-16 with a byte order mark, else Latin-1).
fn qpdf_string(s: &str) -> String {
    if let Some(u) = s.strip_prefix("u:") {
        return u.to_owned();
    }
    let Some(hex) = s.strip_prefix("b:") else { return s.to_owned() };
    let bytes: Vec<u8> =
        (0..hex.len() / 2).filter_map(|i| u8::from_str_radix(hex.get(2 * i..2 * i + 2)?, 16).ok()).collect();
    match bytes.strip_prefix(&[0xfe, 0xff]) {
        Some(utf16) => {
            let units: Vec<u16> = utf16.as_chunks::<2>().0.iter().map(|c| u16::from_be_bytes(*c)).collect();
            String::from_utf16_lossy(&units)
        }
        None => bytes.iter().map(|&b| char::from(b)).collect(),
    }
}

/// The page label ranges in `qpdf --json --json-key=pagelabels` output.
pub fn qpdf_labels(json: &str) -> Result<Vec<LabelRange>, String> {
    let v: Value = serde_json::from_str(json).map_err(|e| format!("qpdf's page labels aren't JSON: {e}"))?;
    let Some(list) = v.get("pagelabels").and_then(Value::as_array) else { return Ok(Vec::new()) };
    let mut out = Vec::with_capacity(list.len());
    for e in list {
        let first = e.get("index").and_then(Value::as_u64).and_then(|n| u32::try_from(n).ok());
        let Some(first) = first else { return Err("a page label range has no page index".to_owned()) };
        let l = e.get("label").unwrap_or(&Value::Null);
        let style = l.get("/S").and_then(Value::as_str).and_then(|s| s.trim_start_matches('/').chars().next());
        let prefix = l.get("/P").and_then(Value::as_str).map(qpdf_string).unwrap_or_default();
        let start = l.get("/St").and_then(Value::as_u64).and_then(|n| u32::try_from(n).ok()).unwrap_or(1);
        out.push(LabelRange { first, style, prefix, start });
    }
    Ok(out)
}

fn roman(mut n: u32) -> String {
    const DIGITS: [(u32, &str); 13] = [
        (1000, "m"),
        (900, "cm"),
        (500, "d"),
        (400, "cd"),
        (100, "c"),
        (90, "xc"),
        (50, "l"),
        (40, "xl"),
        (10, "x"),
        (9, "ix"),
        (5, "v"),
        (4, "iv"),
        (1, "i"),
    ];
    let mut out = String::new();
    for (value, digits) in DIGITS {
        while n >= value {
            out.push_str(digits);
            n -= value;
        }
    }
    out
}

/// a…z, then aa…zz, and so on (the PDF way).
fn letters(n: u32) -> String {
    let n = n.max(1) - 1;
    let c = char::from(b'a' + u8::try_from(n % 26).unwrap_or(0));
    std::iter::repeat_n(c, usize::try_from(n / 26 + 1).unwrap_or(1)).collect()
}

/// Every page's label from the ranges.
pub fn expand(ranges: &[LabelRange], pages: usize) -> Vec<String> {
    (0..pages)
        .map(|i| {
            let i = u32::try_from(i).unwrap_or(u32::MAX);
            let Some(r) = ranges.iter().rev().find(|r| r.first <= i) else { return String::new() };
            let n = r.start + (i - r.first);
            let number = match r.style {
                Some('D') => n.to_string(),
                Some('r') => roman(n),
                Some('R') => roman(n).to_uppercase(),
                Some('a') => letters(n),
                Some('A') => letters(n).to_uppercase(),
                _ => String::new(),
            };
            format!("{}{number}", r.prefix)
        })
        .collect()
}

/// A whole number of 1–4 digits.
fn number(s: &str) -> Option<u32> {
    (!s.is_empty() && s.len() <= 4 && s.bytes().all(|b| b.is_ascii_digit())).then(|| s.parse().ok()).flatten()
}

/// The printed page number a running head or foot line may be: the line alone ("209", "Page 9", "— 9 —"), first in
/// it ("198 CHAPTER 3 Differentiation Rules") or last ("SECTION 3.5 Implicit Differentiation 209").
fn printed(line: &str) -> Option<u32> {
    let bare = line.trim_matches(|c: char| c.is_whitespace() || matches!(c, '-' | '–' | '—'));
    let bare = bare.strip_prefix("Page ").or_else(|| bare.strip_prefix("page ")).unwrap_or(bare).trim();
    if let Some(n) = number(bare) {
        return Some(n);
    }
    let words: Vec<&str> = bare.split_whitespace().collect();
    let (first, last) = (words.first()?, words.last()?);
    if words.len() >= 2 && words[1].starts_with(char::is_alphabetic) && number(first).is_some() {
        return number(first);
    }
    if words.len() >= 2 && first.starts_with(char::is_alphabetic) {
        return number(last);
    }
    None
}

/// The numbers a page's head and foot lines may be its printed number.
fn candidates(text: &str) -> Vec<u32> {
    let lines: Vec<&str> = text.lines().map(str::trim).filter(|l| !l.is_empty()).collect();
    let k = lines.len();
    let mut out: Vec<u32> =
        (0..k).filter(|&i| i < EDGE || i + EDGE >= k).filter_map(|i| printed(lines[i])).filter(|&n| n >= 1).collect();
    out.sort_unstable();
    out.dedup();
    out
}

/// Each page's printed number: a page takes the offset (PDF page − printed number) most pages near it agree on, when
/// it is one of its own candidates and a page nearby shares it (a stray exercise number never outvotes the heads);
/// pages between two pages of one offset take it, and pages before the first or after the last numbered page take the
/// nearest offset for a few pages.
fn fit(pages: &[&str]) -> Vec<Option<u32>> {
    let n = pages.len();
    let offsets: Vec<Vec<i64>> = pages
        .iter()
        .enumerate()
        .map(|(i, t)| candidates(t).into_iter().map(|c| i as i64 + 1 - i64::from(c)).collect())
        .collect();
    let mut fitted: Vec<Option<i64>> = vec![None; n];
    for i in 0..n {
        let near = i.saturating_sub(WINDOW)..=(i + WINDOW).min(n.saturating_sub(1));
        let support = |d: i64| near.clone().filter(|&j| offsets[j].contains(&d)).count();
        let prev = i.checked_sub(1).and_then(|j| fitted[j]);
        let best = near
            .clone()
            .flat_map(|j| offsets[j].iter().copied())
            .map(|d| (support(d), Some(d) == prev, std::cmp::Reverse(d.abs()), d))
            .filter(|(s, ..)| *s >= 2)
            .max();
        fitted[i] = best.map(|(.., d)| d).filter(|d| offsets[i].contains(d));
    }
    let mut i = 0;
    while i < n {
        if fitted[i].is_some() {
            i += 1;
            continue;
        }
        let end = (i..n).find(|&j| fitted[j].is_some()).unwrap_or(n);
        let left = i.checked_sub(1).and_then(|j| fitted[j]);
        let right = fitted.get(end).copied().flatten();
        match (left, right) {
            (Some(a), Some(b)) if a == b => fitted[i..end].fill(Some(a)),
            (None, Some(b)) => fitted[end.saturating_sub(WINDOW).max(i)..end].fill(Some(b)),
            (Some(a), None) => fitted[i..(i + WINDOW).min(end)].fill(Some(a)),
            _ => {}
        }
        i = end;
    }
    fitted
        .iter()
        .enumerate()
        .map(|(i, d)| d.and_then(|d| u32::try_from(i as i64 + 1 - d).ok()).filter(|&p| p >= 1))
        .collect()
}

/// A section heading: "3.5 Implicit Differentiation", or a running head "SECTION 3.5 Implicit Differentiation". A
/// line ending in a number is a contents entry, not a heading.
fn heading(line: &str) -> Option<(String, String)> {
    let t = line.trim();
    let t = ["SECTION ", "Section ", "§ ", "§"].iter().find_map(|p| t.strip_prefix(p)).unwrap_or(t);
    let (num, title) = t.split_once(char::is_whitespace)?;
    let (a, b) = num.split_once('.')?;
    let ok = |s: &str| (1..=2).contains(&s.len()) && s.bytes().all(|c| c.is_ascii_digit());
    let title = title.trim();
    let words = title.split_whitespace().count();
    let fits = ok(a)
        && ok(b)
        && title.starts_with(char::is_uppercase)
        && (2..=80).contains(&title.chars().count())
        && (1..=12).contains(&words)
        && !title.ends_with(|c: char| c.is_ascii_digit());
    fits.then(|| (num.to_owned(), title.to_owned()))
}

/// Where each section starts: the first page with its heading or running head, contents pages (four sections or
/// more on one page) left out. In page order.
fn sections(pages: &[&str]) -> Vec<Section> {
    let mut out: Vec<Section> = Vec::new();
    for (i, text) in pages.iter().enumerate() {
        let mut found: Vec<(String, String)> = Vec::new();
        for (num, title) in text.lines().filter_map(heading) {
            if !found.iter().any(|(n, _)| *n == num) {
                found.push((num, title));
            }
        }
        if found.len() >= 4 {
            continue;
        }
        let page = u32::try_from(i + 1).unwrap_or(u32::MAX);
        for (number, title) in found {
            if !out.iter().any(|s| s.number == number) {
                out.push(Section { number, title, page });
            }
        }
    }
    out
}

/// The map of a book whose pages' text is `pages` (PDF page 1 first), from its own `labels` when it has them.
pub fn build(pages: &[&str], labels: Option<Vec<String>>) -> PageMap {
    let count = u32::try_from(pages.len()).unwrap_or(u32::MAX);
    let texted = u32::try_from(pages.iter().filter(|t| !t.trim().is_empty()).count()).unwrap_or(u32::MAX);
    let sections = sections(pages);
    if let Some(labels) = labels.filter(|l| l.len() == pages.len() && l.iter().any(|s| !s.is_empty())) {
        return PageMap { pages: count, texted, method: Method::Labels, labels, sections };
    }
    let fitted = fit(pages);
    let numbered = fitted.iter().flatten().count();
    let (method, labels) = if numbered >= 2 {
        (Method::Printed, fitted.iter().map(|p| p.map(|n| n.to_string()).unwrap_or_default()).collect())
    } else {
        (Method::Unnumbered, vec![String::new(); pages.len()])
    };
    PageMap { pages: count, texted, method, labels, sections }
}

/// The printed page ranges a locator names after "p.", "pp.", "page" or "pages": "pp. 208–215", "p. 92",
/// "pp. 114, 120".
fn page_refs(s: &str) -> Vec<(u32, u32)> {
    let lower = s.to_ascii_lowercase();
    let chars: Vec<char> = lower.chars().collect();
    let digits = |at: &mut usize| -> Option<u32> {
        let start = *at;
        while chars.get(*at).is_some_and(char::is_ascii_digit) {
            *at += 1;
        }
        chars[start..*at].iter().collect::<String>().parse().ok()
    };
    let spaces = |at: &mut usize| {
        while chars.get(*at).is_some_and(|c| *c == ' ') {
            *at += 1;
        }
    };
    let mut out = Vec::new();
    let mut i = 0;
    while i < chars.len() {
        let at_word = i == 0 || !chars[i - 1].is_alphanumeric();
        let rest: String = chars[i..chars.len().min(i + 6)].iter().collect();
        let marker = ["pages", "page", "pp.", "pp", "p."].into_iter().find(|m| at_word && rest.starts_with(m));
        let Some(m) = marker else {
            i += 1;
            continue;
        };
        let mut j = i + m.chars().count();
        loop {
            spaces(&mut j);
            let Some(a) = digits(&mut j) else { break };
            let mut k = j;
            spaces(&mut k);
            let mut b = a;
            if chars.get(k).is_some_and(|c| matches!(c, '-' | '–' | '—')) {
                k += 1;
                spaces(&mut k);
                if let Some(n) = digits(&mut k) {
                    b = n;
                    j = k;
                }
            }
            if b >= a && b - a <= LONGEST_RANGE {
                out.push((a, b));
            }
            let mut k = j;
            if chars.get(k) != Some(&',') {
                break;
            }
            k += 1;
            spaces(&mut k);
            if !chars.get(k).is_some_and(char::is_ascii_digit) {
                break;
            }
            j = k;
        }
        i = j.max(i + 1);
    }
    out
}

/// The section numbers a locator names after "§": "§3.5".
fn section_refs(s: &str) -> Vec<String> {
    s.split('§')
        .skip(1)
        .filter_map(|rest| {
            let t = rest.trim_start();
            let end = t.find(|c: char| !(c.is_ascii_digit() || c == '.')).unwrap_or(t.len());
            let num = t[..end].trim_end_matches('.');
            num.contains('.').then(|| num.to_owned())
        })
        .collect()
}

impl PageMap {
    /// PDF page `page`'s printed label.
    pub fn label(&self, page: u32) -> Option<&str> {
        let i = usize::try_from(page.checked_sub(1)?).ok()?;
        self.labels.get(i).map(String::as_str).filter(|l| !l.is_empty())
    }

    /// The first PDF page labelled `label`.
    pub fn page_of(&self, label: &str) -> Option<u32> {
        let i = self.labels.iter().position(|l| !l.is_empty() && l == label)?;
        u32::try_from(i + 1).ok()
    }

    /// The PDF pages a unit's locator names ("Stewart §3.5 Implicit Differentiation, pp. 208–215; Exercises, p. 215"):
    /// its printed pages and ranges, else the sections it names, start to end.
    pub fn locate(&self, locator: &str) -> Vec<u32> {
        let mut out: Vec<u32> = Vec::new();
        let refs = page_refs(locator);
        if refs.is_empty() {
            let mut starts: Vec<u32> = self.sections.iter().map(|s| s.page).collect();
            starts.sort_unstable();
            for num in section_refs(locator) {
                let Some(s) = self.sections.iter().find(|s| s.number == num) else { continue };
                let end = starts.iter().find(|&&p| p > s.page).map_or(self.pages, |p| p - 1);
                out.extend(s.page..=end);
            }
        } else {
            for (a, b) in refs {
                out.extend((a..=b).filter_map(|n| self.page_of(&n.to_string())));
            }
        }
        out.sort_unstable();
        out.dedup();
        out
    }

    /// For agents: which PDF pages are which printed pages ("PDF 33–1404 = pp. 1–1372"), runs of numbered pages
    /// joined by "; ". `None` when nothing is numbered.
    pub fn summary(&self) -> Option<String> {
        // (first PDF page, last PDF page, first printed page)
        let mut runs: Vec<(u32, u32, u32)> = Vec::new();
        for (i, l) in self.labels.iter().enumerate() {
            let (Some(p), Ok(pdf)) = (number(l), u32::try_from(i + 1)) else { continue };
            match runs.last_mut() {
                Some(r) if r.1 + 1 == pdf && r.2 + (pdf - r.0) == p => r.1 = pdf,
                _ => runs.push((pdf, pdf, p)),
            }
        }
        if runs.is_empty() {
            return None;
        }
        // a back-matter page or two that read as "1" is noise beside the book's real runs
        if runs.iter().any(|r| r.1 - r.0 + 1 >= SHORT_RUN) {
            runs.retain(|r| r.1 - r.0 + 1 >= SHORT_RUN);
        }
        if runs.len() > RUNS {
            let mut longest = runs.clone();
            longest.sort_by_key(|r| std::cmp::Reverse(r.1 - r.0));
            longest.truncate(RUNS);
            runs.retain(|r| longest.contains(r));
        }
        let line = runs
            .iter()
            .map(|&(a, b, p)| {
                if a == b { format!("PDF {a} = p. {p}") } else { format!("PDF {a}–{b} = pp. {p}–{}", p + (b - a)) }
            })
            .collect::<Vec<_>>()
            .join("; ");
        Some(line)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_pdfs_own_labels_are_read() {
        let json = r#"{"version": 2, "pagelabels": [
            {"index": 0, "label": {"/S": "/r", "/St": 1}},
            {"index": 2, "label": {"/S": "/D", "/St": 1}},
            {"index": 4, "label": {"/P": "u:A-", "/S": "/D", "/St": 5}},
            {"index": 7, "label": {"/P": "u:Cover"}},
            {"index": 8, "label": {"/S": "/A", "/St": 27}}
        ]}"#;
        let ranges = qpdf_labels(json).unwrap();
        assert_eq!(ranges[2], LabelRange { first: 4, style: Some('D'), prefix: "A-".into(), start: 5 });
        let labels = expand(&ranges, 10);
        assert_eq!(labels, ["i", "ii", "1", "2", "A-5", "A-6", "A-7", "Cover", "AA", "BB"]);
        assert!(qpdf_labels(r#"{"pagelabels": []}"#).unwrap().is_empty());
        assert!(qpdf_labels("not json").is_err());

        let pages = ["x"; 10];
        let map = build(&pages, Some(labels));
        assert_eq!(map.method, Method::Labels);
        assert_eq!((map.label(3), map.page_of("2"), map.page_of("9")), (Some("1"), Some(4), None));
        assert_eq!(map.summary().as_deref(), Some("PDF 3–4 = pp. 1–2"));
        // a stray back page read as "1" stays out of the summary beside the book's run
        let back: Vec<String> = ["1", "2", "3", "4", "5", "6", "", "1"].map(String::from).to_vec();
        assert_eq!(build(&["x"; 8], Some(back)).summary().as_deref(), Some("PDF 1–6 = pp. 1–6"));
    }

    /// A 40-page book: a title page, a contents page and two roman-numbered pages; then printed pages 1–15 at PDF
    /// 5–19 with heads on both sides (number first on even pages, last on odd ones) and a chapter opener without one;
    /// two unnumbered plates at PDF 20–21; then printed 16–34 at PDF 22–40.
    fn book() -> Vec<String> {
        let mut pages = vec![
            "CALCULUS\n\nEarly Transcendentals".to_owned(),
            "Contents\n1.1 Four Ways to Represent a Function 1\n1.2 Mathematical Models 8\n1.3 New Functions from Old Functions 15\n2.1 Tangents 20\n2.2 Limits 30".to_owned(),
            "Preface\n\nThis book is about calculus.\n\niii".to_owned(),
            "iv\n\nTo the student\n\nRead it.".to_owned(),
        ];
        for pdf in 5..=40u32 {
            let printed = if pdf <= 19 { pdf - 4 } else { pdf - 6 };
            let section = match printed {
                1..=5 => "1.1 Four Ways to Represent a Function",
                6..=12 => "1.2 Mathematical Models",
                _ => "1.3 New Functions from Old Functions",
            };
            let body = format!("2 x 3 1 y 3 − 6xy is the curve.\nTable\n1790 3.9\n1800 {pdf}.3");
            pages.push(match pdf {
                20 | 21 => "PLATE\n\nA photograph.".to_owned(),
                17 => format!("1.3 New Functions from Old Functions\n\n{body}"),
                _ if printed % 2 == 0 => format!("{printed}\n\nCHAPTER 1 Functions\n\n{body}"),
                _ => format!("SECTION {section}\n\n{printed}\n\n{body}"),
            });
        }
        pages
    }

    #[test]
    fn printed_page_numbers_are_read_and_fitted() {
        let pages = book();
        let refs: Vec<&str> = pages.iter().map(String::as_str).collect();
        let map = build(&refs, None);
        assert_eq!((map.pages, map.texted, map.method), (40, 40, Method::Printed));
        assert_eq!(map.label(5), Some("1"));
        // the section opener between two numbered pages
        assert_eq!(map.label(17), Some("13"));
        assert_eq!(map.label(19), Some("15"));
        // the plates, between two different offsets, stay unknown; so do the front pages
        assert_eq!((map.label(20), map.label(21), map.label(2)), (None, None, None));
        assert_eq!(map.label(22), Some("16"));
        assert_eq!(map.label(40), Some("34"));
        assert_eq!(map.page_of("16"), Some(22));
        assert_eq!(map.summary().as_deref(), Some("PDF 5–19 = pp. 1–15; PDF 22–40 = pp. 16–34"));
        // the contents page lists sections with page numbers: it is not where they start
        assert_eq!(
            map.sections,
            [
                Section { number: "1.1".into(), title: "Four Ways to Represent a Function".into(), page: 5 },
                Section { number: "1.2".into(), title: "Mathematical Models".into(), page: 11 },
                Section { number: "1.3".into(), title: "New Functions from Old Functions".into(), page: 17 },
            ]
        );
        assert_eq!(map.locate("Book §1.3 New Functions, pp. 6–8; assigned Exercises 1–5, p. 12"), [10, 11, 12, 16]);
        assert_eq!(map.locate("pages 15-16"), [19, 22]);
        // a section without pages: from its start to the next section's, the last one to the end
        assert_eq!(map.locate("Book §1.2 Mathematical Models"), (11..=16).collect::<Vec<_>>());
        assert_eq!(map.locate("§1.3"), (17..=40).collect::<Vec<_>>());
        assert!(map.locate("Chapter 9").is_empty());
    }

    #[test]
    fn a_book_without_page_numbers_or_text_maps_to_nothing() {
        let prose = ["Chapter one.\nIt was a dark night.", "The rain fell.\nOn and on.", "The end."];
        let map = build(&prose, None);
        assert_eq!((map.method, map.texted), (Method::Unnumbered, 3));
        assert!(map.labels.iter().all(String::is_empty));
        assert_eq!((map.summary(), map.locate("pp. 1–2")), (None, vec![]));

        let scan = build(&["", " \n", ""], None);
        assert_eq!((scan.pages, scan.texted, scan.method), (3, 0, Method::Unnumbered));
        // empty labels from the PDF are no labels
        assert_eq!(build(&["a", "b"], Some(vec![String::new(), String::new()])).method, Method::Unnumbered);
    }
}
