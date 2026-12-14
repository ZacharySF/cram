//! The learning type: six dials that each pick between two evidence-backed teaching methods (not "visual /
//! auditory" matching, which has no evidence behind it), the named types that sit on them, the lab's
//! would-you-rather pairs built from the learner's own course, scoring the picks into dials, the mix of the nearest
//! two types, personal promises, the tutor's `{{learner}}` prompt section and the one tuning question after a
//! session. See docs/architecture.md § "Learning type".

use contract::{
    Author, Card, CardKind, ChatMessage, DialDef, DialId, DialMove, DialPole, Dials, LabPair, LearningCatalog,
    LearningProfile, LearningTypeDef, LessonChoice, LessonStep, PairAnswer, PairSide, Prereq, Promise, Telling,
    TuneChoice, TuneQuestion, TypeShare, Unit,
};

use crate::Ms;

/// The dials in their fixed order.
pub const DIALS: [DialId; 6] = [DialId::Start, DialId::See, DialId::Hook, DialId::Pace, DialId::Push, DialId::Prove];

/// Every dial in the middle: no lean either way.
pub const MIDDLE: Dials = Dials { start: 50, see: 50, hook: 50, pace: 50, push: 50, prove: 50 };

pub fn get(d: &Dials, id: DialId) -> u8 {
    match id {
        DialId::Start => d.start,
        DialId::See => d.see,
        DialId::Hook => d.hook,
        DialId::Pace => d.pace,
        DialId::Push => d.push,
        DialId::Prove => d.prove,
    }
}

pub fn set(d: &mut Dials, id: DialId, v: u8) {
    let v = v.min(100);
    match id {
        DialId::Start => d.start = v,
        DialId::See => d.see = v,
        DialId::Hook => d.hook = v,
        DialId::Pace => d.pace = v,
        DialId::Push => d.push = v,
        DialId::Prove => d.prove = v,
    }
}

/// "start" … "prove", as on the wire.
pub fn dial_key(id: DialId) -> &'static str {
    match id {
        DialId::Start => "start",
        DialId::See => "see",
        DialId::Hook => "hook",
        DialId::Pace => "pace",
        DialId::Push => "push",
        DialId::Prove => "prove",
    }
}

// ───────────────────────────── catalog ─────────────────────────────

fn pole(label: &str, does: &str) -> DialPole {
    DialPole { label: label.into(), does: does.into() }
}

fn dial_def(id: DialId, name: &str, low: DialPole, high: DialPole, evidence: &str) -> DialDef {
    DialDef { id, name: name.into(), low, high, evidence: evidence.into() }
}

fn type_def(id: &str, name: &str, motto: &str, d: [u8; 6], promises: [&str; 3], lineage: &str) -> LearningTypeDef {
    let [start, see, hook, pace, push, prove] = d;
    LearningTypeDef {
        id: id.into(),
        name: name.into(),
        motto: motto.into(),
        dials: Dials { start, see, hook, pace, push, prove },
        promises: promises.iter().map(|p| (*p).to_owned()).collect(),
        lineage: lineage.into(),
    }
}

/// The dials and named types (`GET /api/learning/catalog`), the one copy the web reads.
pub fn catalog() -> LearningCatalog {
    LearningCatalog { dials: dial_defs(), types: type_defs() }
}

pub fn dial_defs() -> Vec<DialDef> {
    vec![
        dial_def(
            DialId::Start,
            "How a new idea starts",
            pole("Show me one solved", "a worked example first, then steps fade as you take over"),
            pole("Let me try first", "a question first; you reason it out before anything is explained"),
            "Worked examples help most when an idea is new; questions first help once you have a foothold.",
        ),
        dial_def(
            DialId::See,
            "What leads",
            pole("Words and symbols", "the formula and a precise sentence lead, the picture backs them up"),
            pole("The picture", "a diagram leads every idea, the formula is read off it"),
            "Everyone gets both (dual coding); this picks which one comes first.",
        ),
        dial_def(
            DialId::Hook,
            "Why or how first",
            pole("Straight to how", "the mechanics right away, the meaning once it works"),
            pole("Why it matters", "a story or analogy first, so the mechanics have somewhere to land"),
            "Concrete examples and analogies help ideas stick when they connect to something you know.",
        ),
        dial_def(
            DialId::Pace,
            "Chunk size",
            pole("Bite-sized", "one small step per message, a check after each"),
            pole("Deep dive", "the whole idea in one go, then a harder check at the end"),
            "Small steps keep working memory free; longer runs suit ideas you already half know.",
        ),
        dial_def(
            DialId::Push,
            "How hard it pushes",
            pole("Build momentum", "warm, quick wins first, hints offered early"),
            pole("Earn every level", "strict: no answer until you have tried twice, levels only on proof"),
            "Effortful retrieval sticks better, but only while it stays possible; this sets where the line is.",
        ),
        dial_def(
            DialId::Prove,
            "How you prove it",
            pole("Drill it", "quick recall sprints and spaced cards"),
            pole("Explain it back", "you teach it back in your own words; the tutor finds the gaps"),
            "Retrieval practice and self-explanation both beat rereading; people lean to one.",
        ),
    ]
}

pub fn type_defs() -> Vec<LearningTypeDef> {
    vec![
        type_def(
            "sparring",
            "The Sparring Partner",
            "Ask me. Don’t tell me.",
            [90, 35, 30, 35, 90, 85],
            [
                "One question at a time, and I wait for your answer.",
                "Wrong? I ask a narrower question instead of giving it away.",
                "A level goes up only after you show it twice.",
            ],
            "Socratic questioning, after Jane Street’s socratic-tutor",
        ),
        type_def(
            "apprentice",
            "The Apprentice",
            "Show me one, then let me do one.",
            [10, 45, 40, 20, 35, 30],
            [
                "Every new idea starts with one fully worked example.",
                "Each next example leaves one more step for you.",
                "Short checks after every step, so nothing slips.",
            ],
            "Worked examples with fading",
        ),
        type_def(
            "cartographer",
            "The Cartographer",
            "Show me the whole map first.",
            [40, 90, 75, 75, 50, 60],
            [
                "Every idea comes with a picture you can point at.",
                "We start from where it sits in the big picture.",
                "Formulas get read off the diagram, not memorised.",
            ],
            "Dual coding and concept maps",
        ),
        type_def(
            "storyteller",
            "The Storyteller",
            "Tell me why it matters.",
            [45, 40, 95, 60, 40, 80],
            [
                "A real situation or analogy before any symbols.",
                "I connect each idea to one you already know.",
                "You retell it in your own words to lock it in.",
            ],
            "Concrete examples and elaboration",
        ),
        type_def(
            "tinkerer",
            "The Tinkerer",
            "Let me break it first.",
            [95, 60, 20, 30, 70, 40],
            [
                "You get a problem before the lesson; the near-miss teaches.",
                "Small, hands-on steps you can test right away.",
                "Then the clean explanation, tied to what you tried.",
            ],
            "Productive failure",
        ),
        type_def(
            "sprinter",
            "The Sprinter",
            "Just the moves. Then drill me.",
            [30, 20, 10, 15, 75, 10],
            [
                "Straight to the method, no detours.",
                "Fast recall rounds until it is automatic.",
                "Spaced cards bring it back right before you forget.",
            ],
            "Retrieval practice and spacing",
        ),
    ]
}

/// The named type with this id.
pub fn type_def_of(id: &str) -> Option<LearningTypeDef> {
    type_defs().into_iter().find(|t| t.id == id)
}

// ───────────────────────────── scoring ─────────────────────────────

/// How far one pick pulls its dial toward its side (of the distance left).
const PULL: f64 = 0.45;
/// A pick this quick (ms) or quicker counts the most; one this slow or slower counts plainly.
const QUICK_MS: f64 = 1500.0;
const SLOW_MS: f64 = 8000.0;
/// How much more the quickest pick counts.
const QUICK_BONUS: f64 = 0.5;

/// The dials from the lab's picks, in order: every dial starts in the middle, each pick pulls its dial toward its
/// side (Same toward the middle), and a quick pick a little more than a slow one. An unknown time (0) counts plainly.
pub fn score(answers: &[PairAnswer]) -> Dials {
    let mut d = [50.0_f64; 6];
    for a in answers {
        let target = match a.side {
            PairSide::Low => 0.0,
            PairSide::High => 100.0,
            PairSide::Same => 50.0,
        };
        let weight = if a.ms == 0 {
            1.0
        } else {
            1.0 + QUICK_BONUS * ((SLOW_MS - f64::from(a.ms)) / (SLOW_MS - QUICK_MS)).clamp(0.0, 1.0)
        };
        let i = DIALS.iter().position(|x| *x == a.dial).unwrap_or(0);
        d[i] += (target - d[i]) * PULL * weight;
    }
    let mut out = MIDDLE;
    for (i, id) in DIALS.iter().enumerate() {
        set(&mut out, *id, d[i].round().clamp(0.0, 100.0) as u8);
    }
    out
}

fn sq_distance(a: &Dials, b: &Dials) -> i64 {
    DIALS.iter().map(|d| (i64::from(get(a, *d)) - i64::from(get(b, *d))).pow(2)).sum()
}

/// The nearest two named types with shares summing to 100: the learner's dials projected onto the line from the
/// nearest type to the second nearest. The nearest always has at least half.
pub fn mix(dials: &Dials) -> Vec<TypeShare> {
    let mut types = type_defs();
    types.sort_by_key(|t| sq_distance(&t.dials, dials));
    let (a, b) = (&types[0], &types[1]);
    let len = sq_distance(&a.dials, &b.dials) as f64;
    let along: f64 = DIALS
        .iter()
        .map(|d| {
            let (x, ta, tb) = (f64::from(get(dials, *d)), f64::from(get(&a.dials, *d)), f64::from(get(&b.dials, *d)));
            (x - ta) * (tb - ta)
        })
        .sum();
    let t = if len > 0.0 { (along / len).clamp(0.0, 1.0) } else { 0.0 };
    let share = ((1.0 - t) * 100.0).round().clamp(50.0, 100.0) as u8;
    vec![TypeShare { type_id: a.id.clone(), share }, TypeShare { type_id: b.id.clone(), share: 100 - share }]
}

// ───────────────────────────── the profile ─────────────────────────────

/// A profile with every dial in the middle (before the lab, or after skipping it).
pub fn neutral(at: Ms) -> LearningProfile {
    LearningProfile {
        dials: MIDDLE,
        answers: Vec::new(),
        mix: mix(&MIDDLE),
        promises: Vec::new(),
        lab_at: None,
        course_id: None,
        moves: Vec::new(),
        skipped: false,
        updated_at: at,
    }
}

/// A dial counts as leaning once it sits this far from the middle.
const LEANS: u8 = 10;
/// … and strongly from here.
const STRONGLY: u8 = 25;

/// What the tutor promises when a dial leans, worded around one of the course's units.
fn promise_text(dial: DialId, high: bool, unit: &str) -> String {
    match (dial, high) {
        (DialId::Start, true) => format!("In {unit}, you get a question first; I explain after you’ve had a go."),
        (DialId::Start, false) => {
            format!("Every new idea in {unit} starts with one fully worked example, then the steps fade to you.")
        }
        (DialId::See, true) => format!("{unit} comes with a picture you can point at before any formula."),
        (DialId::See, false) => {
            format!("In {unit}, the precise definition and the formula come first; the picture backs them up.")
        }
        (DialId::Hook, true) => format!("Before the mechanics of {unit}: why it matters and where it shows up."),
        (DialId::Hook, false) => format!("Straight to how {unit} works; what it means once it runs."),
        (DialId::Pace, true) => format!("{unit} in one go, then a harder check at the end."),
        (DialId::Pace, false) => format!("{unit} one small step at a time, with a check after each."),
        (DialId::Push, true) => format!("No hints in {unit} until you’ve tried twice; a level goes up only on proof."),
        (DialId::Push, false) => format!("Quick wins in {unit} first, and a hint as soon as you hesitate."),
        (DialId::Prove, true) => format!("You explain {unit} back in your own words; I find the gaps."),
        (DialId::Prove, false) => format!("Quick recall sprints on {unit}, then spaced cards bring it back."),
    }
}

/// The promises for these dials: one for each of the (up to three) dials leaning furthest, worded with the course's
/// units in turn, then the nearest type's own promises to make three.
pub fn promises(dials: &Dials, units: &[&str]) -> Vec<Promise> {
    let mut leaning: Vec<DialId> = DIALS.iter().copied().filter(|d| get(dials, *d).abs_diff(50) >= LEANS).collect();
    leaning.sort_by_key(|d| std::cmp::Reverse(get(dials, *d).abs_diff(50)));
    let mut out: Vec<Promise> = leaning
        .iter()
        .take(3)
        .enumerate()
        .map(|(i, d)| {
            let unit = units.get(i % units.len().max(1)).copied().unwrap_or("every unit");
            Promise {
                id: format!("you-{}", dial_key(*d)),
                text: promise_text(*d, get(dials, *d) > 50, unit),
                dial: Some(*d),
                origin: "you".into(),
                struck: false,
            }
        })
        .collect();
    let nearest = &mix(dials)[0].type_id;
    if let Some(t) = type_def_of(nearest) {
        let need = 3 - out.len();
        out.extend(t.promises.iter().take(need).enumerate().map(|(i, text)| Promise {
            id: format!("{}-{}", t.id, i + 1),
            text: text.clone(),
            dial: None,
            origin: t.id.clone(),
            struck: false,
        }));
    }
    out
}

/// The profile the lab's answers make: the dials from the picks, the mix, and promises worded with `units` (the
/// course's unit titles, in the order the lab drew them).
pub fn from_lab(course_id: &str, answers: Vec<PairAnswer>, units: &[&str], at: Ms) -> LearningProfile {
    let dials = score(&answers);
    LearningProfile {
        dials,
        mix: mix(&dials),
        promises: promises(&dials, units),
        answers,
        lab_at: Some(at),
        course_id: Some(course_id.to_owned()),
        moves: Vec::new(),
        skipped: false,
        updated_at: at,
    }
}

/// Turns the dials to `to`: one move per dial that changed, recorded with `why`, and the mix again.
pub fn turn(p: &mut LearningProfile, to: Dials, why: &str, at: Ms) -> Vec<DialMove> {
    let mut moved = Vec::new();
    for d in DIALS {
        let (from, next) = (get(&p.dials, d), get(&to, d).min(100));
        if from != next {
            moved.push(DialMove { dial: d, from, to: next, at, why: why.to_owned() });
            set(&mut p.dials, d, next);
        }
    }
    if !moved.is_empty() {
        p.mix = mix(&p.dials);
        p.moves.extend(moved.iter().cloned());
        p.updated_at = at;
    }
    moved
}

// ───────────────────────────── pairs from the course ─────────────────────────────

/// A lesson step the tutor taught, with the units of the chat it was taught in.
#[derive(Debug, Clone, PartialEq)]
pub struct Taught {
    pub unit_ids: Vec<String>,
    pub step: LessonStep,
}

/// Everything of one course the lab's pairs are told from.
#[derive(Debug, Clone, Copy)]
pub struct CourseContent<'a> {
    pub units: &'a [Unit],
    pub prereqs: &'a [Prereq],
    pub cards: &'a [Card],
    pub lessons: &'a [Taught],
}

/// The dial each of the eight pairs asks about, in order.
const PLAN: [DialId; 8] =
    [DialId::Start, DialId::See, DialId::Hook, DialId::Pace, DialId::Push, DialId::Prove, DialId::Start, DialId::Push];

/// How many units the pairs are spread over.
const UNITS_DRAWN: usize = 4;

/// One unit with what the pairs tell it from.
struct Drawn<'a> {
    unit: &'a Unit,
    cards: Vec<&'a Card>,
    lessons: Vec<&'a LessonStep>,
}

impl Drawn<'_> {
    /// The card that asks the best question: a problem, else a basic card, an explain card, a cloze.
    fn card(&self, nth: usize) -> Option<&Card> {
        let rank = |c: &Card| match c.kind {
            CardKind::Problem => 0,
            CardKind::Basic => 1,
            CardKind::Explain => 2,
            CardKind::Cloze => 3,
        };
        let mut cards = self.cards.clone();
        cards.sort_by_key(|c| rank(c));
        if cards.is_empty() { None } else { Some(cards[nth % cards.len()]) }
    }

    fn question(&self, nth: usize) -> String {
        match self.card(nth) {
            Some(c) => question(c),
            None => format!("What does {} let you do?", self.unit.title),
        }
    }

    fn answer(&self, nth: usize) -> String {
        match self.card(nth) {
            Some(c) => answer(c),
            None => self.about(),
        }
    }

    /// Why the answer holds: the card's explanation, else its hint, else the unit's summary.
    fn why(&self, nth: usize) -> String {
        self.card(nth)
            .and_then(|c| [&c.explanation, &c.hint].into_iter().find(|s| !s.trim().is_empty()))
            .map(|s| s.trim().to_owned())
            .unwrap_or_else(|| self.about())
    }

    fn hint(&self, nth: usize) -> String {
        match self.card(nth) {
            Some(c) if !c.hint.trim().is_empty() => c.hint.trim().to_owned(),
            Some(c) if !c.explanation.trim().is_empty() => first_sentence(&c.explanation),
            _ => format!("Start from what {} is for: {}.", self.unit.title, self.objective().to_lowercase()),
        }
    }

    fn about(&self) -> String {
        let s = self.unit.summary.trim();
        if s.is_empty() { format!("{}: {}.", self.unit.title, self.objective()) } else { s.to_owned() }
    }

    fn objective(&self) -> String {
        self.unit.objectives.first().map(|o| o.trim().to_owned()).unwrap_or_else(|| self.unit.title.clone())
    }

    /// A worked example the tutor already taught for this unit, as numbered steps with their reasons.
    fn worked(&self) -> Option<String> {
        let step = self.lessons.iter().find(|l| !l.worked_example.is_empty())?;
        Some(
            step.worked_example
                .iter()
                .enumerate()
                .map(|(i, w)| {
                    if w.why.trim().is_empty() {
                        format!("{}. {}", i + 1, w.step.trim())
                    } else {
                        format!("{}. {} (*{}*)", i + 1, w.step.trim(), w.why.trim())
                    }
                })
                .collect::<Vec<_>>()
                .join("\n"),
        )
    }

    /// A figure the course already has for this unit: a lesson step's picture, else one inside a card.
    fn figure(&self) -> Option<String> {
        self.lessons.iter().find_map(|l| figure_block(&l.picture)).or_else(|| {
            self.cards
                .iter()
                .find_map(|c| [&c.back, &c.front, &c.explanation].into_iter().find_map(|t| figure_block(t)))
        })
    }

    /// Recall questions for a drill: basic and cloze fronts first.
    fn drill(&self) -> Vec<String> {
        let mut cards: Vec<&&Card> =
            self.cards.iter().filter(|c| matches!(c.kind, CardKind::Basic | CardKind::Cloze)).collect();
        cards.extend(self.cards.iter().filter(|c| !matches!(c.kind, CardKind::Basic | CardKind::Cloze)));
        let mut out: Vec<String> = cards.iter().take(3).map(|c| one_line(&question(c))).collect();
        if out.is_empty() {
            out = self.unit.objectives.iter().take(3).map(|o| format!("{}?", o.trim().trim_end_matches('.'))).collect();
        }
        out
    }

    fn explain_prompt(&self) -> String {
        self.cards.iter().find(|c| c.kind == CardKind::Explain).map(|c| c.front.trim().to_owned()).unwrap_or_else(
            || format!("Explain {} to a classmate who missed the lecture, in your own words.", self.unit.title),
        )
    }
}

/// A card's question: a cloze with its blanks hidden.
fn question(c: &Card) -> String {
    if c.kind == CardKind::Cloze { cloze(&c.front, false) } else { c.front.trim().to_owned() }
}

/// A card's answer: a cloze with its blanks filled in bold.
fn answer(c: &Card) -> String {
    if c.kind == CardKind::Cloze && c.back.trim().is_empty() { cloze(&c.front, true) } else { c.back.trim().to_owned() }
}

/// `{{answer}}` blanks hidden (`\_\_\_`) or shown (`**answer**`).
fn cloze(text: &str, show: bool) -> String {
    let mut out = String::new();
    let mut rest = text.trim();
    while let Some(open) = rest.find("{{") {
        let Some(len) = rest[open + 2..].find("}}") else { break };
        out.push_str(&rest[..open]);
        let inner = &rest[open + 2..open + 2 + len];
        if show {
            out.push_str(&format!("**{inner}**"));
        } else {
            out.push_str("\\_\\_\\_\\_\\_");
        }
        rest = &rest[open + 2 + len + 2..];
    }
    out.push_str(rest);
    out
}

fn first_sentence(s: &str) -> String {
    let s = s.trim();
    match s.find(". ") {
        Some(i) => s[..=i].to_owned(),
        None => s.to_owned(),
    }
}

/// Text on one line, for a numbered list (a multi-line card front would break it).
fn one_line(s: &str) -> String {
    s.split_whitespace().collect::<Vec<_>>().join(" ")
}

/// The first ```figure or ```mermaid block in `text`, fences included.
fn figure_block(text: &str) -> Option<String> {
    let start = ["```figure", "```mermaid"].iter().filter_map(|f| text.find(f)).min()?;
    let body = &text[start + 3..];
    let end = body.find("\n```")?;
    Some(text[start..start + 3 + end + 4].to_owned())
}

fn quoted(s: &str) -> String {
    s.replace('"', "'")
}

/// Where the unit sits on the map: what it builds on and what it unlocks, as a small mermaid flowchart. A unit with
/// neither shows its objectives instead.
fn map_figure(unit: &Unit, units: &[Unit], prereqs: &[Prereq]) -> String {
    let title = |id: &str| units.iter().find(|u| u.id == id).map(|u| u.title.as_str());
    let before: Vec<&str> = prereqs.iter().filter(|p| p.to == unit.id).filter_map(|p| title(&p.from)).take(3).collect();
    let after: Vec<&str> = prereqs.iter().filter(|p| p.from == unit.id).filter_map(|p| title(&p.to)).take(3).collect();
    let mut lines = vec!["```mermaid".to_owned(), "flowchart LR".to_owned()];
    lines.push(format!("  u[\"{}\"]", quoted(&unit.title)));
    for (i, b) in before.iter().enumerate() {
        lines.push(format!("  b{i}[\"{}\"] --> u", quoted(b)));
    }
    for (i, a) in after.iter().enumerate() {
        lines.push(format!("  u --> a{i}[\"{}\"]", quoted(a)));
    }
    if before.is_empty() && after.is_empty() {
        for (i, o) in unit.objectives.iter().take(3).enumerate() {
            lines.push(format!("  u --> o{i}[\"{}\"]", quoted(o.trim())));
        }
    }
    lines.push("```".to_owned());
    lines.join("\n")
}

fn tell(label: &str, text: String) -> Telling {
    Telling { label: label.into(), text, figure: None }
}

/// The lab's eight would-you-rather pairs, every dial at least once and `start` and `push` twice, each telling the
/// same bit of the learner's own course both ways. Drawn from the weightiest units not yet mastered that have cards
/// (in turn), with their cards, the worked examples and pictures the tutor already taught, and the map. Deterministic:
/// the same course gives the same pairs.
pub fn pairs(course: &CourseContent) -> Result<Vec<LabPair>, &'static str> {
    if course.units.is_empty() {
        return Err("This course has no units yet, so there is nothing to build the lab from.");
    }
    let cards_of = |u: &Unit| -> Vec<&Card> {
        let mut cs: Vec<&Card> = course.cards.iter().filter(|c| c.unit_id == u.id && !c.suspended).collect();
        cs.sort_by(|a, b| a.created_at.cmp(&b.created_at).then_with(|| a.id.cmp(&b.id)));
        cs
    };
    let mut order: Vec<&Unit> = course.units.iter().collect();
    order.sort_by(|a, b| {
        let key = |u: &Unit| (cards_of(u).is_empty(), u.mastered_at.is_some() || u.tested_out);
        key(a)
            .cmp(&key(b))
            .then_with(|| b.weight.cmp(&a.weight))
            .then_with(|| a.title.cmp(&b.title))
            .then_with(|| a.id.cmp(&b.id))
    });
    let with_cards = order.iter().filter(|u| !cards_of(u).is_empty()).count();
    let n = if with_cards == 0 { order.len().min(UNITS_DRAWN) } else { with_cards.min(UNITS_DRAWN) };
    let drawn: Vec<Drawn> = order[..n]
        .iter()
        .map(|u| Drawn {
            unit: u,
            cards: cards_of(u),
            lessons: course.lessons.iter().filter(|l| l.unit_ids.contains(&u.id)).map(|l| &l.step).collect(),
        })
        .collect();

    Ok(PLAN
        .iter()
        .enumerate()
        .map(|(i, dial)| {
            let d = &drawn[i % drawn.len()];
            // The second round over the units uses their next card.
            let nth = i / drawn.len();
            let title = &d.unit.title;
            let (situation, low, high) = match (dial, i) {
                (DialId::Start, 0..=5) => {
                    let shown = d.worked().unwrap_or_else(|| d.answer(nth));
                    let next = if d.cards.len() > 1 {
                        d.question(nth + 1)
                    } else {
                        "one like it, with new numbers.".to_owned()
                    };
                    (
                        format!("A new idea in {title}"),
                        tell(
                            "Show me one solved",
                            format!("**Worked example.** {}\n\n{shown}\n\n**Now you:** {next}", d.question(nth)),
                        ),
                        tell(
                            "Let me try first",
                            format!(
                                "{}\n\nHave a go first: what do you think, and why? The explanation comes after your attempt.",
                                d.question(nth)
                            ),
                        ),
                    )
                }
                (DialId::Start, _) => (
                    format!("How {title} gets taught"),
                    tell("“Here’s how it’s done.”", format!("Here’s how it’s done:\n\n{}\n\n{}", d.answer(nth), d.why(nth))),
                    tell("“What do you think happens if…?”", format!("What do you think happens here?\n\n{}", d.question(nth))),
                ),
                (DialId::See, _) => {
                    let figure = d.figure().unwrap_or_else(|| map_figure(d.unit, course.units, course.prereqs));
                    (
                        format!("Seeing {title}"),
                        tell(
                            "Words and symbols",
                            format!("**{}.**\n\n{}\n\n{}", d.objective().trim_end_matches('.'), d.answer(nth), d.why(nth)),
                        ),
                        Telling {
                            label: "The picture".into(),
                            text: format!("The picture first, then the words: {}.", d.objective().trim_end_matches('.')),
                            figure: Some(figure),
                        },
                    )
                }
                (DialId::Hook, _) => (
                    format!("Why {title}?"),
                    tell("Straight to how", format!("{}\n\n{}", d.question(nth), d.answer(nth))),
                    tell("Why it matters", format!("{}\n\n{}", d.about(), d.why(nth))),
                ),
                (DialId::Pace, _) => {
                    let steps = d.unit.objectives.len().max(1);
                    let list = d.unit.objectives.iter().map(|o| format!("- {}", o.trim())).collect::<Vec<_>>().join("\n");
                    (
                        format!("How much of {title} at once"),
                        tell(
                            "Bite-sized",
                            format!(
                                "**Step 1 of {steps}:** {}.\n\n**Check:** {}",
                                d.objective().trim_end_matches('.'),
                                d.question(nth)
                            ),
                        ),
                        tell(
                            "Deep dive",
                            format!("{}\n\n{list}\n\n**Then a harder check:** {}", d.about(), d.question(nth + 1)),
                        ),
                    )
                }
                (DialId::Push, 0..=5) => (
                    format!("Stuck on {title}"),
                    tell("Hints as soon as I hesitate", format!("{}\n\n*Hint:* {}", d.question(nth), d.hint(nth))),
                    tell(
                        "No hints until I’ve tried twice",
                        format!("{}\n\nNo hint yet: try it twice first. Stuck? Say what you tried.", d.question(nth)),
                    ),
                ),
                (DialId::Push, _) => (
                    format!("After an answer in {title}"),
                    tell(
                        "“Nice, that’s it!”",
                        format!("**You:** {}\n\n“Nice, that’s it! One more like it.”", one_line(&d.answer(nth))),
                    ),
                    tell(
                        "“Not quite. Why would that be true?”",
                        format!(
                            "**You:** {}\n\n“Not quite. Why would that be true? Start from the step you’re surest of.”",
                            one_line(&d.answer(nth))
                        ),
                    ),
                ),
                (DialId::Prove, _) => {
                    let drill =
                        d.drill().iter().enumerate().map(|(k, q)| format!("{}. {q}", k + 1)).collect::<Vec<_>>().join("\n");
                    (
                        format!("Proving you know {title}"),
                        tell("Ten quick recall questions", format!("Quick recall, a few seconds each:\n\n{drill}")),
                        tell(
                            "Explain it back",
                            format!("{}\n\nI listen for the gaps and ask about the one that matters.", d.explain_prompt()),
                        ),
                    )
                }
            };
            LabPair {
                id: format!("{}-{}", dial_key(*dial), i + 1),
                dial: *dial,
                situation,
                low,
                high,
                unit_id: Some(d.unit.id.clone()),
            }
        })
        .collect())
}

// ───────────────────────────── the tutor's prompt ─────────────────────────────

/// What the tutor's `{{learner}}` section is rendered from: the learner's profile and this chat's own mode and
/// strictness, which win over it.
#[derive(Debug, Clone, Copy, Default)]
pub struct Learner<'a> {
    pub profile: Option<&'a LearningProfile>,
    /// A type id this chat teaches like.
    pub mode: Option<&'a str>,
    /// This chat's `push`, 0–100.
    pub strictness: Option<u8>,
}

/// A `does` line (written to the learner) said about them: "you reason it out" → "they reason it out".
fn about_them(s: &str) -> String {
    let mut out = String::with_capacity(s.len());
    let mut word = String::new();
    let flush = |word: &mut String, out: &mut String| {
        out.push_str(match word.as_str() {
            "you" => "they",
            "You" => "They",
            "your" => "their",
            "Your" => "Their",
            "yours" => "theirs",
            w => w,
        });
        word.clear();
    };
    for ch in s.chars() {
        if ch.is_alphabetic() || ch == '’' || ch == '\'' {
            word.push(ch);
        } else {
            flush(&mut word, &mut out);
            out.push(ch);
        }
    }
    flush(&mut word, &mut out);
    out
}

fn dial_line(def: &DialDef, v: u8, note: &str) -> String {
    let lean = v.abs_diff(50);
    let at = if note.is_empty() { format!("{v}/100") } else { format!("{v}/100, {note}") };
    if lean < LEANS {
        return format!(
            "- {}: no strong lean ({at}); mix “{}” and “{}” as the idea needs.",
            def.name, def.low.label, def.high.label
        );
    }
    let p = if v > 50 { &def.high } else { &def.low };
    let how = if lean >= STRONGLY { "strongly toward" } else { "leans toward" };
    format!("- {}: {how} “{}” ({at}). For them: {}.", def.name, p.label, about_them(&p.does))
}

const HEADING: &str = "## How this learner learns";

/// The `{{learner}}` section of a teaching role's system prompt: one line per dial saying what the tutor does (the
/// side it leans to, how strongly), the promises not struck, and the mix. A chat's mode replaces the dials and
/// promises with that type's; its strictness replaces `push`. No profile and no mode: a neutral line.
pub fn learner_block(l: &Learner) -> String {
    let mode = l.mode.and_then(type_def_of);
    let profile = l.profile.filter(|p| !(p.skipped && p.answers.is_empty() && p.moves.is_empty()));
    let defs = dial_defs();
    let strict_line = |v: u8| dial_line(&defs[4], v, "set for this chat");
    let (dials, promises, intro): (Dials, Vec<String>, String) = match (&mode, profile) {
        (Some(t), _) => (
            t.dials,
            t.promises.clone(),
            format!(
                "In this chat only, the learner chose to be taught like {} (“{}”, {}); their own profile is set aside here.",
                t.name, t.motto, t.lineage
            ),
        ),
        (None, Some(p)) => {
            let names: Vec<String> = p
                .mix
                .iter()
                .filter(|s| s.share > 0)
                .filter_map(|s| type_def_of(&s.type_id).map(|t| format!("{} {}%", t.name, s.share)))
                .collect();
            let from =
                if p.answers.is_empty() { "set by the learner" } else { "from their own answers in CRAM’s lab" };
            (
                p.dials,
                p.promises.iter().filter(|x| !x.struck).map(|x| x.text.clone()).collect(),
                format!("Their learning type, {from}: {}.", names.join(", ")),
            )
        }
        (None, None) => {
            let mut text = format!(
                "{HEADING}\nNo learning type yet: teach the default way below, and notice what works for them."
            );
            if let Some(s) = l.strictness {
                text.push('\n');
                text.push_str(&strict_line(s));
            }
            return text;
        }
    };
    let mut lines = vec![HEADING.to_owned(), format!("{intro} Teach this way unless they ask otherwise in the chat:")];
    for def in &defs {
        lines.push(match (def.id, l.strictness) {
            (DialId::Push, Some(s)) => strict_line(s),
            _ => dial_line(def, get(&dials, def.id), ""),
        });
    }
    if !promises.is_empty() {
        lines.push("What you promised them (keep each one, word for word):".to_owned());
        lines.extend(promises.iter().map(|p| format!("- {p}")));
    }
    lines.push(
        "Where this says a question comes first or the picture leads, it wins over the default order in “How to teach \
         one idea”. When they press “Just tell me”, explain directly that turn whatever the dials say."
            .to_owned(),
    );
    lines.join("\n")
}

// ───────────────────────────── tuning after a session ─────────────────────────────

/// What a chat shows about how the teaching went.
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
struct Evidence {
    tells: u32,
    stuck: u32,
    wrong: u32,
    right_sure: u32,
    right: u32,
    differently: u32,
    another: u32,
    /// Questions the tutor asked before it taught anything that the learner didn't get right.
    asked_first: u32,
    lessons: u32,
    answered: u32,
    typed: u32,
    typed_chars: usize,
}

/// The learner message "Just tell me" sends.
pub const JUST_TELL_ME: &str = "Just tell me";

fn evidence(messages: &[ChatMessage]) -> Evidence {
    let mut e = Evidence::default();
    for m in messages {
        if m.author == Author::Learner {
            if m.text.trim().eq_ignore_ascii_case(JUST_TELL_ME) {
                e.tells += 1;
            } else if !m.text.trim().is_empty() {
                e.typed += 1;
                e.typed_chars += m.text.trim().chars().count();
            }
        }
        if let Some(w) = &m.widget {
            let right = w.reply.as_ref().is_some_and(|r| r.stuck.is_none() && r.correct == Some(true));
            if e.lessons == 0 && !right {
                e.asked_first += 1;
            }
            if let Some(r) = &w.reply {
                e.answered += 1;
                if r.stuck.is_some() {
                    e.stuck += 1;
                } else if r.correct == Some(false) {
                    e.wrong += 1;
                } else if r.correct == Some(true) {
                    e.right += 1;
                    if r.sure.is_some_and(|s| s >= 7) {
                        e.right_sure += 1;
                    }
                }
            }
        }
        if let Some(l) = &m.lesson {
            e.lessons += 1;
            match l.response.as_ref().and_then(|r| r.choice) {
                Some(LessonChoice::Differently) => e.differently += 1,
                Some(LessonChoice::AnotherExample) => e.another += 1,
                _ => {}
            }
        }
    }
    e
}

fn choice(label: &str, delta: i8) -> TuneChoice {
    TuneChoice { label: label.into(), delta }
}

/// Typed messages this long on average (characters) ask about bigger chunks.
const LONG_MESSAGE: usize = 280;

/// The one question to ask after this chat, chosen from what happened in it (first rule that fits): "Just tell me"
/// presses, getting stuck or many questions before any teaching → how a new idea starts; "explain it differently"
/// twice → the picture; "another example" twice → chunk size; wrong twice → how hard it pushes; all right and sure →
/// push harder?; long messages → chunk size; any teaching or answer at all → how you prove it. A chat the learner
/// never spoke or answered in asks nothing.
pub fn tune_question(chat_id: &str, messages: &[ChatMessage]) -> Option<TuneQuestion> {
    let e = evidence(messages);
    let (dial, question, choices) = if e.tells > 0 || e.stuck >= 2 || e.asked_first >= 3 {
        (
            DialId::Start,
            "Too many questions before the explanation?",
            vec![
                choice("Yes: show me one solved first", -14),
                choice("It was about right", 0),
                choice("No: let me try even more first", 8),
            ],
        )
    } else if e.differently >= 2 {
        (
            DialId::See,
            "Would a picture first have helped?",
            vec![
                choice("Yes: lead with the picture", 14),
                choice("It was about right", 0),
                choice("No: words first", -10),
            ],
        )
    } else if e.another >= 2 {
        (
            DialId::Pace,
            "Were the steps too big?",
            vec![choice("Yes: smaller steps", -14), choice("They were about right", 0), choice("No: go deeper", 10)],
        )
    } else if e.wrong >= 2 {
        (
            DialId::Push,
            "Was it too hard to keep going?",
            vec![
                choice("Yes: hints sooner", -14),
                choice("It was about right", 0),
                choice("No: the struggle helps", 8),
            ],
        )
    } else if e.right >= 3 && e.wrong == 0 && e.stuck == 0 && e.right_sure * 2 >= e.right {
        (
            DialId::Push,
            "That went smoothly. Push harder next time?",
            vec![choice("Yes: make me earn it", 14), choice("Keep it like this", 0), choice("No: keep it gentle", -10)],
        )
    } else if e.typed >= 2 && e.typed_chars / e.typed as usize >= LONG_MESSAGE {
        (
            DialId::Pace,
            "You wrote a lot. Bigger chunks next time?",
            vec![
                choice("Yes: the whole idea at once", 12),
                choice("It was about right", 0),
                choice("No: smaller steps", -10),
            ],
        )
    } else if e.lessons > 0 || e.answered > 0 || e.typed > 0 {
        (
            DialId::Prove,
            "How do you want to prove it next time?",
            vec![choice("Explain it back to you", 14), choice("Like this time", 0), choice("Quick recall drills", -14)],
        )
    } else {
        return None;
    };
    Some(TuneQuestion { id: format!("{chat_id}-{}", dial_key(dial)), dial, question: question.into(), choices })
}

/// Applies the learner's pick: turns the question's dial by the choice's delta, recorded with why (`chat` names the
/// session). `None` when the dial stays put; an error for a choice the question doesn't have.
pub fn apply_tune(
    p: &mut LearningProfile,
    q: &TuneQuestion,
    choice: usize,
    chat: &str,
    at: Ms,
) -> Result<Option<DialMove>, &'static str> {
    let c = q.choices.get(choice).ok_or("That question has no such answer.")?;
    let mut to = p.dials;
    let from = get(&p.dials, q.dial);
    set(&mut to, q.dial, (i16::from(from) + i16::from(c.delta)).clamp(0, 100) as u8);
    let why = format!("After “{chat}”: {}", c.label);
    Ok(turn(p, to, &why, at).into_iter().next())
}

#[cfg(test)]
mod tests;
