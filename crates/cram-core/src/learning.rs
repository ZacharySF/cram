//! The learning type: twelve dials that each pick between two evidence-backed teaching methods (not "visual /
//! auditory" matching, which has no evidence behind it), the named types that sit on them, the mix of the nearest
//! two types, promises written from the dials, the tutor's `{{learner}}` prompt section, the one tuning question
//! after a session, and (`sessions`) the dials learning from what happened in tutor sessions. See
//! docs/architecture.md § "Learning type".

pub mod sessions;

use contract::{
    Author, ChatMessage, DialDef, DialGroup, DialId, DialMove, DialPole, Dials, LearningCatalog, LearningProfile,
    LearningTypeDef, LessonChoice, MoveSource, Promise, TuneChoice, TuneQuestion, TypeShare,
};

use crate::Ms;

/// The dials in their fixed order: the catalog's, the panel's and the tutor prompt's.
pub const DIALS: [DialId; 12] = [
    DialId::Start,
    DialId::See,
    DialId::Hook,
    DialId::Pace,
    DialId::Place,
    DialId::Prove,
    DialId::Defend,
    DialId::Review,
    DialId::Push,
    DialId::Stuck,
    DialId::Tone,
    DialId::Map,
];

/// Every dial in the middle: no lean either way.
pub const MIDDLE: Dials = Dials {
    start: 50,
    see: 50,
    hook: 50,
    pace: 50,
    place: 50,
    prove: 50,
    defend: 50,
    review: 50,
    push: 50,
    stuck: 50,
    tone: 50,
    map: 50,
};

pub fn get(d: &Dials, id: DialId) -> u8 {
    match id {
        DialId::Start => d.start,
        DialId::See => d.see,
        DialId::Hook => d.hook,
        DialId::Pace => d.pace,
        DialId::Place => d.place,
        DialId::Prove => d.prove,
        DialId::Defend => d.defend,
        DialId::Review => d.review,
        DialId::Push => d.push,
        DialId::Stuck => d.stuck,
        DialId::Tone => d.tone,
        DialId::Map => d.map,
    }
}

pub fn set(d: &mut Dials, id: DialId, v: u8) {
    let v = v.min(100);
    match id {
        DialId::Start => d.start = v,
        DialId::See => d.see = v,
        DialId::Hook => d.hook = v,
        DialId::Pace => d.pace = v,
        DialId::Place => d.place = v,
        DialId::Prove => d.prove = v,
        DialId::Defend => d.defend = v,
        DialId::Review => d.review = v,
        DialId::Push => d.push = v,
        DialId::Stuck => d.stuck = v,
        DialId::Tone => d.tone = v,
        DialId::Map => d.map = v,
    }
}

/// "start" … "map", as on the wire.
pub fn dial_key(id: DialId) -> &'static str {
    match id {
        DialId::Start => "start",
        DialId::See => "see",
        DialId::Hook => "hook",
        DialId::Pace => "pace",
        DialId::Place => "place",
        DialId::Prove => "prove",
        DialId::Defend => "defend",
        DialId::Review => "review",
        DialId::Push => "push",
        DialId::Stuck => "stuck",
        DialId::Tone => "tone",
        DialId::Map => "map",
    }
}

/// Dials from values in `DIALS` order.
pub fn dials(v: [u8; 12]) -> Dials {
    let mut d = MIDDLE;
    for (id, x) in DIALS.iter().zip(v) {
        set(&mut d, *id, x);
    }
    d
}

// ───────────────────────────── catalog ─────────────────────────────

fn pole(label: &str, does: &str) -> DialPole {
    DialPole { label: label.into(), does: does.into() }
}

fn dial_def(id: DialId, name: &str, low: DialPole, high: DialPole, evidence: &str) -> DialDef {
    DialDef { id, name: name.into(), low, high, evidence: evidence.into() }
}

fn type_def(id: &str, name: &str, motto: &str, d: [u8; 12], promises: [&str; 3], lineage: &str) -> LearningTypeDef {
    LearningTypeDef {
        id: id.into(),
        name: name.into(),
        motto: motto.into(),
        dials: dials(d),
        promises: promises.iter().map(|p| (*p).to_owned()).collect(),
        lineage: lineage.into(),
    }
}

/// The dials, their groups and the named types (`GET /api/learning/catalog`), the one copy the web reads.
pub fn catalog() -> LearningCatalog {
    LearningCatalog { dials: dial_defs(), groups: dial_groups(), types: type_defs() }
}

/// The panel's three groups of four, covering `DIALS` in order.
pub fn dial_groups() -> Vec<DialGroup> {
    let group = |name: &str, at: usize| DialGroup { name: name.into(), dials: DIALS[at..at + 4].to_vec() };
    vec![group("How it teaches", 0), group("How it checks", 4), group("How it talks", 8)]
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
            DialId::Place,
            "Before teaching",
            pole("Jump right in", "teaching starts right away, from the start of the topic"),
            pole(
                "Find my level first",
                "three to five probing questions, easy to hard, place you before anything is taught",
            ),
            "A short diagnostic skips what you already know and finds the real gaps first.",
        ),
        dial_def(
            DialId::Prove,
            "How you prove it",
            pole("Drill it", "quick recall sprints and spaced cards"),
            pole("Explain it back", "you teach it back in your own words; the tutor finds the gaps"),
            "Retrieval practice and self-explanation both beat rereading; people lean to one.",
        ),
        dial_def(
            DialId::Defend,
            "When you’re right",
            pole("Move on", "a right answer moves you straight to the next idea"),
            pole(
                "Defend it",
                "a right answer sometimes gets pushed back on (“are you sure? what about…?”) so you defend it",
            ),
            "Defending a right answer under pressure separates understanding from a lucky guess.",
        ),
        dial_def(
            DialId::Review,
            "Review",
            pole("Stay on this topic", "the session stays on the topic at hand; review is left to your cards"),
            pole("Surprise me", "earlier topics come back as surprise questions, without warning"),
            "Mixing in earlier topics (interleaved, spaced retrieval) keeps them better than blocked practice.",
        ),
        dial_def(
            DialId::Push,
            "How hard it pushes",
            pole("Build momentum", "warm, quick wins first, hints offered early"),
            pole("Earn every level", "strict: a level goes up only on two independent checks, one from memory"),
            "Effortful retrieval sticks better, but only while it stays possible; this sets where the line is.",
        ),
        dial_def(
            DialId::Stuck,
            "When you’re stuck",
            pole("Explain after one try", "a wrong answer gets the explanation right away, then a fresh check"),
            pole(
                "Narrower questions",
                "a wrong answer gets a narrower question that exposes the slip; the explanation only after three tries",
            ),
            "A near miss you work through yourself sticks, but past a few tries frustration wins; this sets how many.",
        ),
        dial_def(
            DialId::Tone,
            "Feedback",
            pole("Encouraging", "warm feedback that names what went right before what to fix"),
            pole("Blunt, no flattery", "plain feedback, no praise: “Not quite: why would X happen if Y were true?”"),
            "Specific feedback on the work helps; praise of the person doesn’t. This sets how much warmth wraps it.",
        ),
        dial_def(
            DialId::Map,
            "Show progress",
            pole("Out of the way", "progress stays out of the chat unless you ask for it"),
            pole("Skill map", "a 0–5 skill map of the topic’s parts after every level change"),
            "Seeing where you stand helps plan the next step; for some it is only a distraction.",
        ),
    ]
}

pub fn type_defs() -> Vec<LearningTypeDef> {
    vec![
        type_def(
            "sparring",
            "The Sparring Partner",
            "Ask me. Don’t tell me.",
            [90, 35, 30, 35, 85, 85, 90, 70, 90, 90, 85, 80],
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
            [10, 45, 40, 20, 40, 30, 25, 40, 35, 20, 30, 50],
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
            [40, 90, 75, 75, 70, 60, 45, 55, 50, 50, 45, 90],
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
            [45, 40, 95, 60, 35, 80, 50, 45, 40, 55, 25, 30],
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
            [95, 60, 20, 30, 20, 40, 65, 60, 70, 70, 70, 40],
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
            [30, 20, 10, 15, 30, 10, 30, 90, 75, 25, 75, 65],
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

fn sq_distance(a: &Dials, b: &Dials) -> i64 {
    DIALS.iter().map(|d| (i64::from(get(a, *d)) - i64::from(get(b, *d))).pow(2)).sum()
}

/// The nearest two named types with shares summing to 100, each share the other's distance over the two distances
/// together: dials on the line between two types split by where they sit on it, dials off it still give the second
/// type its due. The nearest always has at least half; a type's own dials are that type alone.
pub fn mix(dials: &Dials) -> Vec<TypeShare> {
    let mut types = type_defs();
    types.sort_by_key(|t| sq_distance(&t.dials, dials));
    let (a, b) = (&types[0], &types[1]);
    let (da, db) = ((sq_distance(&a.dials, dials) as f64).sqrt(), (sq_distance(&b.dials, dials) as f64).sqrt());
    let share = if da + db > 0.0 { (db / (da + db) * 100.0).round() as u8 } else { 100 };
    vec![TypeShare { type_id: a.id.clone(), share }, TypeShare { type_id: b.id.clone(), share: 100 - share }]
}

// ───────────────────────────── the profile ─────────────────────────────

/// How many moves a profile keeps (the newest).
const KEEP_MOVES: usize = 100;

/// A profile with every dial in the middle, made `at` (sessions after it count).
pub fn neutral(at: Ms) -> LearningProfile {
    LearningProfile {
        dials: MIDDLE,
        mix: mix(&MIDDLE),
        promises: promises(&MIDDLE),
        moves: Vec::new(),
        since: at,
        updated_at: at,
    }
}

/// A stored profile from any version: dials added since read as 50, moves from before ids get one and count as the
/// learner's own, and a profile from before sessions counted starts counting from its last change. The mix and the
/// promises are worked out again from the dials (so older wordings go), and fields of the lab (answers, its date
/// and course, skipped, struck promises) are dropped.
pub fn read_profile(json: &str) -> serde_json::Result<LearningProfile> {
    use serde_json::{Value, json};
    let mut v: Value = serde_json::from_str(json)?;
    if let Some(d) = v.get_mut("dials").and_then(Value::as_object_mut) {
        for id in DIALS {
            d.entry(dial_key(id)).or_insert(json!(50));
        }
    }
    if let Some(moves) = v.get_mut("moves").and_then(Value::as_array_mut) {
        for (i, m) in moves.iter_mut().enumerate() {
            let Some(m) = m.as_object_mut() else { continue };
            let at = m.get("at").and_then(Value::as_u64).unwrap_or(0);
            let id = format!("{at}-{}-{i}", m.get("dial").and_then(Value::as_str).unwrap_or(""));
            m.entry("id").or_insert(json!(id));
            m.entry("source").or_insert(json!("hand"));
            m.entry("chatId").or_insert(Value::Null);
            m.entry("undone").or_insert(json!(false));
        }
    }
    if let Some(o) = v.as_object_mut() {
        let updated = o.get("updatedAt").cloned().unwrap_or(json!(0));
        o.entry("since").or_insert(updated);
    }
    let mut p: LearningProfile = serde_json::from_value(v)?;
    p.mix = mix(&p.dials);
    p.promises = promises(&p.dials);
    Ok(p)
}

/// A dial counts as leaning once it sits this far from the middle.
const LEANS: u8 = 10;
/// … and strongly from here.
const STRONGLY: u8 = 25;

/// What the tutor promises when a dial leans: one short, general line (no course or unit names).
fn promise_text(dial: DialId, high: bool) -> &'static str {
    match (dial, high) {
        (DialId::Start, true) => "A question first on every new idea; I explain after you’ve had a go.",
        (DialId::Start, false) => "Every new idea starts with one fully worked example, then the steps fade to you.",
        (DialId::See, true) => "Every new idea comes with a picture you can point at before any formula.",
        (DialId::See, false) => "The precise definition and the formula come first; a picture backs them up.",
        (DialId::Hook, true) => "Why it matters and where it shows up, before the mechanics.",
        (DialId::Hook, false) => "Straight to how it works; what it means once it runs.",
        (DialId::Pace, true) => "The whole idea in one go, then a harder check at the end.",
        (DialId::Pace, false) => "One small step at a time, with a check after each.",
        (DialId::Place, true) => "A few questions to find your level before I teach anything.",
        (DialId::Place, false) => "We start right away; no placement questions first.",
        (DialId::Prove, true) => "You explain it back in your own words; I find the gaps.",
        (DialId::Prove, false) => "Quick recall sprints, then spaced cards bring it back.",
        (DialId::Defend, true) => "When you’re right, I sometimes push back so you can defend it.",
        (DialId::Defend, false) => "When you’re right, we move straight on.",
        (DialId::Review, true) => "Surprise questions on earlier topics, without warning.",
        (DialId::Review, false) => "We stay on the topic at hand; review waits for your cards.",
        (DialId::Push, true) => "A level goes up only on proof: two checks, one from memory.",
        (DialId::Push, false) => "Quick wins first, and a hint as soon as you hesitate.",
        (DialId::Stuck, true) => "Wrong? A narrower question first; I explain only after three tries.",
        (DialId::Stuck, false) => "Wrong once? I explain it, then check again from a new angle.",
        (DialId::Tone, true) => "Blunt feedback, no flattery.",
        (DialId::Tone, false) => "Warm, encouraging feedback while you work it out.",
        (DialId::Map, true) => "A 0–5 skill map after every level change.",
        (DialId::Map, false) => "Progress stays out of the way unless you ask.",
    }
}

/// The promises for these dials: one for each of the (up to three) dials leaning furthest, then the nearest type's
/// own promises to make three. General lines, never a course's or unit's name.
pub fn promises(dials: &Dials) -> Vec<Promise> {
    let mut leaning: Vec<DialId> = DIALS.iter().copied().filter(|d| get(dials, *d).abs_diff(50) >= LEANS).collect();
    leaning.sort_by_key(|d| std::cmp::Reverse(get(dials, *d).abs_diff(50)));
    let mut out: Vec<Promise> = leaning
        .iter()
        .take(3)
        .map(|d| Promise {
            id: format!("you-{}", dial_key(*d)),
            text: promise_text(*d, get(dials, *d) > 50).to_owned(),
            dial: Some(*d),
            origin: "you".into(),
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
        }));
    }
    out
}

/// After the dials changed: the mix and the promises again, the newest moves kept.
fn refresh(p: &mut LearningProfile, at: Ms) {
    p.mix = mix(&p.dials);
    p.promises = promises(&p.dials);
    let extra = p.moves.len().saturating_sub(KEEP_MOVES);
    p.moves.drain(..extra);
    p.updated_at = at;
}

/// A move id not yet in the profile.
fn move_id(p: &LearningProfile, dial: DialId, at: Ms) -> String {
    let base = format!("{at}-{}", dial_key(dial));
    let mut id = base.clone();
    let mut n = 2;
    while p.moves.iter().any(|m| m.id == id) {
        id = format!("{base}-{n}");
        n += 1;
    }
    id
}

/// Who and why a turn is recorded with.
#[derive(Debug, Clone, Copy)]
pub struct By<'a> {
    pub source: MoveSource,
    pub why: &'a str,
    pub chat_id: Option<&'a str>,
}

impl<'a> By<'a> {
    pub fn hand(why: &'a str) -> Self {
        By { source: MoveSource::Hand, why, chat_id: None }
    }
}

/// Turns the dials to `to`: one move per dial that changed, recorded with `by`, then the mix and promises again.
pub fn turn(p: &mut LearningProfile, to: Dials, by: By, at: Ms) -> Vec<DialMove> {
    let mut moved = Vec::new();
    for d in DIALS {
        let (from, next) = (get(&p.dials, d), get(&to, d).min(100));
        if from != next {
            let m = DialMove {
                id: move_id(p, d, at),
                dial: d,
                from,
                to: next,
                at,
                why: by.why.to_owned(),
                source: by.source,
                chat_id: by.chat_id.map(str::to_owned),
                undone: false,
            };
            p.moves.push(m.clone());
            moved.push(m);
            set(&mut p.dials, d, next);
        }
    }
    if !moved.is_empty() {
        refresh(p, at);
    }
    moved
}

/// Loads a named type's dials as a starting point: `Preset` moves, which don't count as the learner's own choice.
pub fn preset(p: &mut LearningProfile, type_id: &str, at: Ms) -> Result<Vec<DialMove>, &'static str> {
    let t = type_def_of(type_id).ok_or("There is no such learning type.")?;
    let why = format!("Started from {}", t.name);
    Ok(turn(p, t.dials, By { source: MoveSource::Preset, why: &why, chat_id: None }, at))
}

/// Undoes a move: its dial goes back by what it moved (from where it is now), recorded as the learner's own turn so
/// sessions leave that dial alone for a while; the move is marked undone. `None` when the dial is already there.
pub fn undo(p: &mut LearningProfile, move_id: &str, at: Ms) -> Result<Option<DialMove>, &'static str> {
    let i = p.moves.iter().position(|m| m.id == move_id).ok_or("That change isn’t in your history any more.")?;
    if p.moves[i].undone {
        return Err("That change was already undone.");
    }
    p.moves[i].undone = true;
    let m = p.moves[i].clone();
    let now = get(&p.dials, m.dial);
    let back = (i16::from(now) - (i16::from(m.to) - i16::from(m.from))).clamp(0, 100) as u8;
    let mut to = p.dials;
    set(&mut to, m.dial, back);
    let why = format!("Undid “{}”", m.why);
    let moved = turn(p, to, By::hand(&why), at).into_iter().next();
    p.updated_at = at;
    Ok(moved)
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
/// side it leans to, how strongly), how to do the socratic ones that lean high, the promises, and the mix. A chat's
/// mode replaces the dials and promises with that type's; its strictness replaces `push`. No profile and no mode: a
/// neutral line.
pub fn learner_block(l: &Learner) -> String {
    let mode = l.mode.and_then(type_def_of);
    let defs = dial_defs();
    let push_def = defs.iter().find(|d| d.id == DialId::Push).expect("the push dial");
    let strict_line = |v: u8| dial_line(push_def, v, "set for this chat");
    let (mut dials, promises, intro): (Dials, Vec<String>, String) = match (&mode, l.profile) {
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
            (
                p.dials,
                p.promises.iter().map(|x| x.text.clone()).collect(),
                format!("Their learning type, set by the learner and tuned by their sessions: {}.", names.join(", ")),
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
    if let Some(s) = l.strictness {
        dials.push = s.min(100);
    }
    let mut lines = vec![HEADING.to_owned(), format!("{intro} Teach this way unless they ask otherwise in the chat:")];
    for def in &defs {
        lines.push(match (def.id, l.strictness) {
            (DialId::Push, Some(s)) => strict_line(s),
            _ => dial_line(def, get(&dials, def.id), ""),
        });
    }
    let how = how_to(&dials);
    if !how.is_empty() {
        lines.push("How to do those:".to_owned());
        lines.extend(how.into_iter().map(|h| format!("- {h}")));
    }
    if !promises.is_empty() {
        lines.push("What you promised them (keep each one, word for word):".to_owned());
        lines.extend(promises.iter().map(|p| format!("- {p}")));
    }
    lines.push(
        "Where this says a question comes first or the picture leads, it wins over the default order in “How to teach \
         one idea”. When they press “Just tell me”, explain directly that turn whatever the dials say. When they say \
         “harder” or “easier”, shift the difficulty for the rest of the chat."
            .to_owned(),
    );
    lines.join("\n")
}

/// The socratic-tutor practices behind the dials that lean high, spelled out so the tutor can follow them.
fn how_to(d: &Dials) -> Vec<&'static str> {
    let high = |id: DialId| get(d, id) >= 50 + LEANS;
    let mut out = Vec::new();
    if high(DialId::Place) {
        out.push(
            "Before teaching a new topic: say you'll start with a few questions, then ask 3–5 probing ones, easy to \
             hard, one at a time, and teach nothing until they're answered. Then say where you'll start.",
        );
    }
    if high(DialId::Stuck) {
        out.push(
            "When they're wrong: don't give the answer; ask one narrower question that exposes the slip. Explain \
             directly only after 2–3 failed tries, then re-test the same idea from a different angle.",
        );
    }
    if high(DialId::Defend) {
        out.push(
            "When they're right: now and then play devil's advocate (“are you sure? what about …?”) so they defend \
             it under pressure.",
        );
    }
    if high(DialId::Review) {
        out.push(
            "Every few questions, re-test an earlier part of the topic without warning; if they miss it, revisit it.",
        );
    }
    if high(DialId::Push) {
        out.push(
            "A level goes up only on 2+ independent checks, one of them unprompted recall (not right after you told \
             them). A vague or partly right answer is not right: probe it.",
        );
    }
    if high(DialId::Tone) {
        out.push("No flattery: “Not quite: why would X happen if Y were true?” beats “Great try!”.");
    }
    if high(DialId::Map) {
        out.push(
            "Keep a skill map of the topic's parts at levels 0–5 (0 unaware · 1 heard of it · 2 can follow along · \
             3 can do with help · 4 can do independently · 5 can teach it) and show it as a small text table after \
             every level change, and whenever they ask for progress.",
        );
    }
    out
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

/// Applies the learner's pick: turns the question's dial by the choice's delta, recorded with why (`title` names the
/// session, `chat_id` is it) as the learner's own choice (`Tune`). `None` when the dial stays put; an error for a
/// choice the question doesn't have.
pub fn apply_tune(
    p: &mut LearningProfile,
    q: &TuneQuestion,
    choice: usize,
    (chat_id, title): (&str, &str),
    at: Ms,
) -> Result<Option<DialMove>, &'static str> {
    let c = q.choices.get(choice).ok_or("That question has no such answer.")?;
    let mut to = p.dials;
    let from = get(&p.dials, q.dial);
    set(&mut to, q.dial, (i16::from(from) + i16::from(c.delta)).clamp(0, 100) as u8);
    let why = format!("After “{title}”: {}", c.label);
    Ok(turn(p, to, By { source: MoveSource::Tune, why: &why, chat_id: Some(chat_id) }, at).into_iter().next())
}

#[cfg(test)]
mod tests;
