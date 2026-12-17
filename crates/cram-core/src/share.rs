//! Sharing: the `.cram` bundle entries (docs/sharing.md), export, content hashes, validation and the update merge.
//!
//! Pure: the server reads and writes the zip, the core decides what goes in and what an update changes.

use std::collections::{HashMap, HashSet, VecDeque};

use contract::{
    Author, Card, CardKind, Chat, ChatMessage, ChatRole, Course, CourseSettings, Difficulty, FeedbackTiming, Gating,
    Id, MergeReport, Ms, PrimingTier, Prereq, QuestionKind, Quiz, QuizKind, QuizStatus, ShareOptions, Source,
    SourceKind, ToolNote, Unit, Widget,
};
use serde::{Deserialize, Serialize};

use crate::priming::BankQuestion;
use crate::{CheckpointResult, graph, lesson};

/// `manifest.json` `format`.
pub const FORMAT: &str = "cram-course";
/// The newest bundle format this build reads. It writes 1, or 2 when the course carries web links (`links.json`,
/// which CRAM before links ignores, so it reads the version and says the course is newer instead of damaged).
pub const VERSION: u32 = 2;
const VERSION_PLAIN: u32 = 1;
const VERSION_LINKS: u32 = 2;
/// What a CRAM says about a course made with a newer CRAM.
pub const NEWER: &str = "This course was made with a newer CRAM. Update CRAM to open it.";
pub const MAX_UNITS: usize = 2_000;
pub const MAX_CARDS: usize = 50_000;
/// Largest `.cram` file accepted or produced: enough for a course with its textbooks.
pub const MAX_BUNDLE_BYTES: u64 = 1024 * 1024 * 1024;
/// Largest total unpacked size of a bundle (zip-bomb guard).
pub const MAX_UNPACKED_BYTES: u64 = 4 * MAX_BUNDLE_BYTES;
/// The most the share service takes in one request: a bundle up to this size goes up in one request, a bigger one in
/// parts of at most this size (Cloudflare refuses request bodies over 100 MB).
pub const MAX_PART_BYTES: u64 = 50 * 1024 * 1024;

/// A size for a sentence: "1 GB", "50 MB", "194.5 MB", "2 KB" (binary units, at most one decimal, none when whole).
pub fn size_words(bytes: u64) -> String {
    const KB: u64 = 1024;
    const MB: u64 = KB * KB;
    const GB: u64 = MB * KB;
    let (unit, name) = match bytes {
        b if b >= GB => (GB, "GB"),
        b if b >= MB => (MB, "MB"),
        _ => return format!("{} KB", (bytes + KB / 2) / KB),
    };
    let tenths = (bytes * 10 + unit / 2) / unit;
    if tenths.is_multiple_of(10) {
        format!("{} {name}", tenths / 10)
    } else {
        format!("{}.{} {name}", tenths / 10, tenths % 10)
    }
}

// ───────────────────────────── bundle entries ─────────────────────────────

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct Manifest {
    pub format: String,
    pub version: u32,
    pub revision: u32,
    pub title: String,
    pub subject: String,
    pub author: String,
    pub note: String,
    pub created_at: Ms,
    pub counts: Counts,
    pub includes: Includes,
    pub modules: Vec<String>,
}

#[derive(Debug, Clone, Copy, Default, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct Counts {
    pub units: u32,
    pub cards: u32,
    pub quizzes: u32,
    pub sources: u32,
    pub chats: u32,
}

#[derive(Debug, Clone, Copy, Default, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct Includes {
    pub quizzes: bool,
    pub sources: bool,
    pub chats: bool,
    pub exam_date: bool,
    /// `probes.json` holds ready-made Find what you know questions (absent in bundles from before it existed).
    #[serde(default)]
    pub probes: bool,
}

/// `course.json`.
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct SharedCourse {
    pub title: String,
    pub subject: String,
    pub exam_label: String,
    pub exam_at: Option<Ms>,
    pub settings: SharedSettings,
}

/// The plan has no daily time budget any more, but an older CRAM requires `dailyMinutes` to open a version 1 file, so
/// shares still carry its old default; readers ignore it.
pub const LEGACY_DAILY_MINUTES: [u16; 7] = [60, 60, 60, 60, 60, 90, 90];

/// `CourseSettings` minus the model (a machine setting).
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct SharedSettings {
    pub target_retention: f64,
    /// Always [`LEGACY_DAILY_MINUTES`] when written; optional and unused when read.
    #[serde(default)]
    pub daily_minutes: [u16; 7],
    pub mastery_threshold: f64,
    pub gating: Gating,
    pub new_cards_per_day: u16,
    pub session_minutes: u16,
    pub mock_exam_days_before: u8,
    pub ask_confidence: bool,
    pub typed_answers: bool,
}

impl SharedSettings {
    pub fn from_settings(s: &CourseSettings) -> Self {
        Self {
            target_retention: s.target_retention,
            daily_minutes: LEGACY_DAILY_MINUTES,
            mastery_threshold: s.mastery_threshold,
            gating: s.gating,
            new_cards_per_day: s.new_cards_per_day,
            session_minutes: s.session_minutes,
            mock_exam_days_before: s.mock_exam_days_before,
            ask_confidence: s.ask_confidence,
            typed_answers: s.typed_answers,
        }
    }

    pub fn into_settings(self, model: String) -> CourseSettings {
        CourseSettings {
            target_retention: self.target_retention,
            mastery_threshold: self.mastery_threshold,
            gating: self.gating,
            new_cards_per_day: self.new_cards_per_day,
            session_minutes: self.session_minutes,
            mock_exam_days_before: self.mock_exam_days_before,
            ask_confidence: self.ask_confidence,
            typed_answers: self.typed_answers,
            model,
            effort: contract::Effort::Normal,
            question_types: contract::QuestionTypes::MultipleChoice,
            bedtime: "23:30".into(),
            wake: "07:30".into(),
            look: None,
            flashcards: true,
            pretest: true,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct SharedUnit {
    pub key: String,
    pub title: String,
    pub summary: String,
    pub objectives: Vec<String>,
    pub est_minutes: u16,
    pub weight: u8,
    pub module: String,
    pub source_refs: Vec<SharedSourceRef>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct SharedSourceRef {
    pub source_key: String,
    pub locator: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq, Hash, PartialOrd, Ord)]
#[serde(rename_all = "camelCase")]
pub struct SharedPrereq {
    pub from: String,
    pub to: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct SharedCard {
    pub key: String,
    pub unit_key: String,
    pub kind: CardKind,
    pub front: String,
    pub back: String,
    pub explanation: String,
    pub hint: String,
    pub source_locator: String,
    pub suspended: bool,
    /// Absent in bundles from before provenance, and left out when empty so their hashes stay the same.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub provenance: Option<SharedProvenance>,
}

/// `Provenance` with a source key instead of a source id.
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct SharedProvenance {
    pub source_key: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub page: Option<u32>,
    #[serde(default)]
    pub quote: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct SharedQuiz {
    pub key: String,
    pub title: String,
    pub config: SharedQuizConfig,
    pub questions: Vec<SharedQuestion>,
}

/// `QuizConfig` with unit keys instead of unit ids.
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct SharedQuizConfig {
    pub kind: QuizKind,
    pub unit_keys: Vec<String>,
    pub include_prereqs: bool,
    pub count: u8,
    pub kinds: Vec<QuestionKind>,
    pub difficulty: Difficulty,
    pub time_limit_min: Option<u16>,
    pub pass_mark: f64,
    pub feedback: FeedbackTiming,
    pub ask_confidence: bool,
    pub shuffle: bool,
    pub instructions: String,
}

/// `Question` with a unit key instead of a unit id.
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct SharedQuestion {
    pub id: String,
    pub unit_key: String,
    pub kind: QuestionKind,
    pub prompt: String,
    pub choices: Vec<String>,
    pub answer: String,
    pub tolerance: f64,
    pub explanation: String,
    pub objective: String,
    pub difficulty: u8,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct SharedSource {
    pub key: String,
    pub name: String,
    pub kind: SourceKind,
    pub bytes: u64,
    /// The file itself is in the bundle under `sources/<key>/<name>`.
    pub included: bool,
    /// A Link source's web address (links have no file); empty for files.
    #[serde(default, skip_serializing_if = "String::is_empty")]
    pub url: String,
}

/// `chats/<key>.json`.
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct SharedChat {
    pub key: String,
    pub title: String,
    pub role: ChatRole,
    pub unit_keys: Vec<String>,
    pub parent_key: Option<String>,
    pub excerpt: String,
    pub messages: Vec<SharedMessage>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct SharedMessage {
    pub author: Author,
    pub text: String,
    pub tool: Option<ToolNote>,
    pub widget: Option<Widget>,
    pub at: Ms,
}

/// `probes.json`: a Find what you know question with its answer key, so whoever adds the course is placed with no
/// agent (graded instantly: multiple choice, true/false or a number).
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct SharedProbe {
    pub unit_key: String,
    pub tier: PrimingTier,
    pub kind: QuestionKind,
    pub prompt: String,
    pub choices: Vec<String>,
    /// Multiple choice and true/false: the right choice's index as text; a number question: the number.
    pub answer: String,
    pub tolerance: f64,
    pub explanation: String,
    pub objective: String,
}

/// Every JSON entry of a bundle (source files stay in the zip).
#[derive(Debug, Clone, PartialEq)]
pub struct Bundle {
    pub manifest: Manifest,
    pub course: SharedCourse,
    pub units: Vec<SharedUnit>,
    pub prereqs: Vec<SharedPrereq>,
    pub cards: Vec<SharedCard>,
    pub quizzes: Vec<SharedQuiz>,
    pub sources: Vec<SharedSource>,
    pub chats: Vec<SharedChat>,
    pub probes: Vec<SharedProbe>,
}

// ───────────────────────────── origins and hashes ─────────────────────────────

/// Where an imported entity came from: its key in the share and the hash of the content imported.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct OriginRef {
    pub key: String,
    pub hash: String,
}

/// Local id → origin, for every imported unit, card, quiz, source and chat of a course (ids are unique across
/// kinds).
pub type Origins = HashMap<Id, OriginRef>;

fn key_of(origins: &Origins, id: &str) -> String {
    origins.get(id).map_or_else(|| id.to_owned(), |o| o.key.clone())
}

/// FNV-1a, 128 bit, over a canonical JSON rendering: stable across runs, builds and machines.
fn hash_json<T: Serialize + ?Sized>(value: &T) -> String {
    const OFFSET: u128 = 0x6c62_272e_07bb_0142_62b8_2175_6295_c58d;
    const PRIME: u128 = 0x0000_0000_0100_0000_0000_0000_0000_013b;
    // Serializing these plain data types cannot fail; an empty rendering would still hash deterministically.
    let json = serde_json::to_vec(value).unwrap_or_default();
    let h = json.iter().fold(OFFSET, |h, &b| (h ^ u128::from(b)).wrapping_mul(PRIME));
    format!("{h:032x}")
}

/// A unit's shareable content (its key excluded).
pub fn unit_hash(u: &SharedUnit) -> String {
    hash_json(&(&u.title, &u.summary, &u.objectives, u.est_minutes, u.weight, &u.module, &u.source_refs))
}

/// A card's text (key, unit and suspension excluded: suspending is the learner's choice, not an edit). Provenance
/// counts only when there is one, so cards without it hash as they did before it existed.
pub fn card_hash(c: &SharedCard) -> String {
    let text = (c.kind, &c.front, &c.back, &c.explanation, &c.hint, &c.source_locator);
    match &c.provenance {
        None => hash_json(&text),
        Some(p) => hash_json(&(text, p)),
    }
}

pub fn quiz_hash(q: &SharedQuiz) -> String {
    hash_json(&(&q.title, &q.config, &q.questions))
}

pub fn source_hash(s: &SharedSource) -> String {
    // files hash as they always did; a link also by its address
    if s.url.is_empty() {
        hash_json(&(&s.name, s.kind, s.bytes))
    } else {
        hash_json(&(&s.name, s.kind, s.bytes, &s.url))
    }
}

pub fn chat_hash(c: &SharedChat) -> String {
    hash_json(&(&c.title, c.role, &c.unit_keys, &c.parent_key, &c.excerpt, &c.messages))
}

/// The shared content of a bundle (units, prereqs, cards, and quizzes/sources/chats when included), independent
/// of entry order. Equal for an export and the export of its import; drives `ShareInfo.stale`.
pub fn content_hash(b: &Bundle) -> String {
    fn sorted<T>(items: &[T], key: impl Fn(&T) -> &str) -> Vec<&T> {
        let mut v: Vec<&T> = items.iter().collect();
        v.sort_by(|a, b| key(a).cmp(key(b)));
        v
    }
    let mut prereqs: Vec<&SharedPrereq> = b.prereqs.iter().collect();
    prereqs.sort();
    let content = (
        sorted(&b.units, |u| &u.key),
        prereqs,
        sorted(&b.cards, |c| &c.key),
        sorted(&b.quizzes, |q| &q.key),
        sorted(&b.sources, |s| &s.key),
        sorted(&b.chats, |c| &c.key),
    );
    // Baked questions count only when there are some, so shares published before them hash as they did.
    if b.probes.is_empty() {
        return hash_json(&content);
    }
    let mut probes: Vec<&SharedProbe> = b.probes.iter().collect();
    probes.sort_by(|x, y| (&x.unit_key, &x.prompt, &x.answer).cmp(&(&y.unit_key, &y.prompt, &y.answer)));
    hash_json(&(content, probes))
}

/// A unit as it would be shared (source refs by source key).
pub fn shared_unit(u: &Unit, origins: &Origins) -> SharedUnit {
    SharedUnit {
        key: key_of(origins, &u.id),
        title: u.title.clone(),
        summary: u.summary.clone(),
        objectives: u.objectives.clone(),
        est_minutes: u.est_minutes,
        weight: u.weight,
        module: u.module.clone(),
        source_refs: u
            .source_refs
            .iter()
            .map(|r| SharedSourceRef { source_key: key_of(origins, &r.source_id), locator: r.locator.clone() })
            .collect(),
    }
}

/// A card as it would be shared. No memory, no review state.
pub fn shared_card(c: &Card, origins: &Origins) -> SharedCard {
    SharedCard {
        key: key_of(origins, &c.id),
        unit_key: key_of(origins, &c.unit_id),
        kind: c.kind,
        front: c.front.clone(),
        back: c.back.clone(),
        explanation: c.explanation.clone(),
        hint: c.hint.clone(),
        source_locator: c.source_locator.clone(),
        suspended: c.suspended,
        provenance: c.provenance.as_ref().map(|p| SharedProvenance {
            source_key: key_of(origins, &p.source_id),
            page: p.page,
            quote: p.quote.clone(),
        }),
    }
}

// ───────────────────────────── export ─────────────────────────────

/// A course as stored, for export.
#[derive(Debug, Clone, Copy)]
pub struct CourseContent<'a> {
    pub course: &'a Course,
    pub units: &'a [Unit],
    pub prereqs: &'a [Prereq],
    pub cards: &'a [Card],
    pub quizzes: &'a [Quiz],
    pub sources: &'a [Source],
    /// Each chat with its messages (only read when `include_chats`).
    pub chats: &'a [(Chat, Vec<ChatMessage>)],
    pub origins: &'a Origins,
    /// The Find what you know questions that still fit their units (only read when `include_probes`).
    pub probes: &'a [BankQuestion],
}

/// Builds the bundle for `options`. Keys are origin keys for imported entities, else local ids. Prerequisites
/// crossing the unit selection are dropped; card memory, review logs, quiz attempts, mastery, positions, the
/// model setting and session files never go in; source paths in chat text become file names.
pub fn export(content: &CourseContent, options: &ShareOptions, revision: u32, now: Ms) -> Bundle {
    let o = content.origins;
    let wanted: HashSet<&str> = options.unit_ids.iter().map(String::as_str).collect();
    let whole = wanted.is_empty();
    let units: Vec<&Unit> = content.units.iter().filter(|u| whole || wanted.contains(u.id.as_str())).collect();
    let selected: HashSet<&str> = units.iter().map(|u| u.id.as_str()).collect();

    let source_ids: HashSet<&str> = if whole {
        content.sources.iter().map(|s| s.id.as_str()).collect()
    } else {
        units.iter().flat_map(|u| u.source_refs.iter().map(|r| r.source_id.as_str())).collect()
    };
    // Web addresses are part of the sources: shared only when the learner ticks sources (off by default).
    let shared =
        |s: &&Source| source_ids.contains(s.id.as_str()) && (s.kind != SourceKind::Link || options.include_sources);
    let sources: Vec<SharedSource> = content
        .sources
        .iter()
        .filter(shared)
        .map(|s| SharedSource {
            key: key_of(o, &s.id),
            name: s.name.clone(),
            kind: s.kind,
            bytes: s.bytes,
            included: options.include_sources && s.kind != SourceKind::Link,
            url: if s.kind == SourceKind::Link { s.path.clone() } else { String::new() },
        })
        .collect();
    let known_sources: HashSet<&str> = content.sources.iter().filter(shared).map(|s| s.id.as_str()).collect();
    let version = if sources.iter().any(|s| s.kind == SourceKind::Link) { VERSION_LINKS } else { VERSION_PLAIN };

    let shared_units: Vec<SharedUnit> = units
        .iter()
        .map(|u| {
            let mut s = shared_unit(u, o);
            // A ref to a deleted source has nothing to point at.
            s.source_refs = u
                .source_refs
                .iter()
                .filter(|r| known_sources.contains(r.source_id.as_str()))
                .map(|r| SharedSourceRef { source_key: key_of(o, &r.source_id), locator: r.locator.clone() })
                .collect();
            s
        })
        .collect();
    let prereqs: Vec<SharedPrereq> = content
        .prereqs
        .iter()
        .filter(|p| selected.contains(p.from.as_str()) && selected.contains(p.to.as_str()))
        .map(|p| SharedPrereq { from: key_of(o, &p.from), to: key_of(o, &p.to) })
        .collect();
    let cards: Vec<SharedCard> = content
        .cards
        .iter()
        .filter(|c| selected.contains(c.unit_id.as_str()))
        .map(|c| {
            let mut s = shared_card(c, o);
            // Like a unit's refs: a passage in a source that isn't shared has nothing to point at.
            if c.provenance.as_ref().is_some_and(|p| !known_sources.contains(p.source_id.as_str())) {
                s.provenance = None;
            }
            s
        })
        .collect();

    let quizzes: Vec<SharedQuiz> = if options.include_quizzes {
        content.quizzes.iter().filter_map(|q| export_quiz(q, &selected, whole, o)).collect()
    } else {
        Vec::new()
    };

    let chats: Vec<SharedChat> =
        if options.include_chats { export_chats(content, &selected, whole, o) } else { Vec::new() };

    let probes: Vec<SharedProbe> = if options.include_probes {
        content
            .probes
            .iter()
            .filter(|q| selected.contains(q.unit_id.as_str()))
            .map(|q| SharedProbe {
                unit_key: key_of(o, &q.unit_id),
                tier: q.tier,
                kind: q.kind,
                prompt: q.prompt.clone(),
                choices: q.choices.clone(),
                answer: q.answer.clone(),
                tolerance: q.tolerance,
                explanation: q.explanation.clone(),
                objective: q.objective.clone(),
            })
            .collect()
    } else {
        Vec::new()
    };

    let mut modules: Vec<String> = Vec::new();
    for u in &shared_units {
        if !u.module.trim().is_empty() && !modules.contains(&u.module) {
            modules.push(u.module.clone());
        }
    }
    let c = content.course;
    Bundle {
        manifest: Manifest {
            format: FORMAT.to_owned(),
            version,
            revision,
            title: c.title.clone(),
            subject: c.subject.clone(),
            author: options.author.trim().to_owned(),
            note: options.note.trim().to_owned(),
            created_at: now,
            counts: Counts {
                units: count(shared_units.len()),
                cards: count(cards.len()),
                quizzes: count(quizzes.len()),
                sources: count(sources.len()),
                chats: count(chats.len()),
            },
            includes: Includes {
                quizzes: options.include_quizzes,
                sources: options.include_sources,
                chats: options.include_chats,
                exam_date: options.include_exam_date,
                probes: !probes.is_empty(),
            },
            modules,
        },
        course: SharedCourse {
            title: c.title.clone(),
            subject: c.subject.clone(),
            exam_label: c.exam_label.clone(),
            exam_at: if options.include_exam_date { c.exam_at } else { None },
            settings: SharedSettings::from_settings(&c.settings),
        },
        units: shared_units,
        prereqs,
        cards,
        quizzes,
        sources,
        chats,
        probes,
    }
}

fn count(n: usize) -> u32 {
    u32::try_from(n).unwrap_or(u32::MAX)
}

/// The question set of a written quiz inside the selection (no answers, no scores).
fn export_quiz(q: &Quiz, selected: &HashSet<&str>, whole: bool, o: &Origins) -> Option<SharedQuiz> {
    if matches!(q.status, QuizStatus::Writing | QuizStatus::Failed) {
        return None;
    }
    // A whole-course quiz (empty scope) only travels with the whole course.
    let in_scope = if q.config.unit_ids.is_empty() {
        whole
    } else {
        q.config.unit_ids.iter().all(|u| selected.contains(u.as_str()))
    };
    if !in_scope {
        return None;
    }
    let questions: Vec<SharedQuestion> = q
        .questions
        .iter()
        .filter(|x| selected.contains(x.unit_id.as_str()))
        .map(|x| SharedQuestion {
            id: x.id.clone(),
            unit_key: key_of(o, &x.unit_id),
            kind: x.kind,
            prompt: x.prompt.clone(),
            choices: x.choices.clone(),
            answer: x.answer.clone(),
            tolerance: x.tolerance,
            explanation: x.explanation.clone(),
            objective: x.objective.clone(),
            difficulty: x.difficulty,
        })
        .collect();
    if questions.is_empty() {
        return None;
    }
    let c = &q.config;
    Some(SharedQuiz {
        key: key_of(o, &q.id),
        title: q.title.clone(),
        config: SharedQuizConfig {
            kind: c.kind,
            unit_keys: c.unit_ids.iter().map(|u| key_of(o, u)).collect(),
            include_prereqs: c.include_prereqs,
            count: c.count,
            kinds: c.kinds.clone(),
            difficulty: c.difficulty,
            time_limit_min: c.time_limit_min,
            pass_mark: c.pass_mark,
            feedback: c.feedback,
            ask_confidence: c.ask_confidence,
            shuffle: c.shuffle,
            instructions: c.instructions.clone(),
        },
        questions,
    })
}

/// Chats attached to the selection (or to no unit), with their transcripts. Source paths become file names.
fn export_chats(content: &CourseContent, selected: &HashSet<&str>, whole: bool, o: &Origins) -> Vec<SharedChat> {
    let mut paths: Vec<(&str, &str)> =
        content.sources.iter().filter(|s| !s.path.is_empty()).map(|s| (s.path.as_str(), s.name.as_str())).collect();
    // Longest first, so a path is never replaced by a shorter prefix of it.
    paths.sort_by_key(|(p, _)| std::cmp::Reverse(p.len()));
    let scrub = |text: &str| -> String {
        let mut t = text.to_owned();
        for (path, name) in &paths {
            if t.contains(path) {
                t = t.replace(path, name);
            }
        }
        t
    };
    let included: Vec<&(Chat, Vec<ChatMessage>)> = content
        .chats
        .iter()
        .filter(|(chat, messages)| {
            !messages.is_empty()
                && (whole || chat.unit_ids.is_empty() || chat.unit_ids.iter().any(|u| selected.contains(u.as_str())))
        })
        .collect();
    let ids: HashSet<&str> = included.iter().map(|(c, _)| c.id.as_str()).collect();
    included
        .into_iter()
        .map(|(chat, messages)| SharedChat {
            key: key_of(o, &chat.id),
            title: chat.title.clone(),
            role: chat.role,
            unit_keys: chat.unit_ids.iter().filter(|u| selected.contains(u.as_str())).map(|u| key_of(o, u)).collect(),
            parent_key: chat.parent_id.as_deref().filter(|p| ids.contains(p)).map(|p| key_of(o, p)),
            excerpt: scrub(&chat.excerpt),
            messages: messages
                .iter()
                .map(|m| SharedMessage {
                    author: m.author,
                    // Lessons and the lesson plan travel as their markdown: the payloads are local.
                    text: scrub(&match (&m.lesson, &m.outline) {
                        (Some(l), _) => lesson::step_markdown(l),
                        (None, Some(o)) => lesson::outline_markdown(o),
                        (None, None) => m.text.clone(),
                    }),
                    tool: m.tool.as_ref().map(|t| ToolNote { summary: scrub(&t.summary), ..t.clone() }),
                    widget: m.widget.as_ref().map(|w| Widget { prompt: scrub(&w.prompt), ..w.clone() }),
                    at: m.at,
                })
                .collect(),
        })
        .collect()
}

// ───────────────────────────── validation ─────────────────────────────

/// Keys are used in zip paths and as stored ids: short, plain characters only.
pub fn valid_key(key: &str) -> bool {
    !key.is_empty() && key.len() <= 64 && key.bytes().all(|b| b.is_ascii_alphanumeric() || b == b'-' || b == b'_')
}

/// Checks a parsed bundle; the error is a sentence for the learner.
pub fn validate(b: &Bundle) -> Result<(), String> {
    let m = &b.manifest;
    if m.format != FORMAT {
        return Err("This file isn't a CRAM course (its manifest is for something else).".to_owned());
    }
    if m.version > VERSION {
        return Err(NEWER.to_owned());
    }
    if b.course.title.trim().is_empty() {
        return Err("This course file is damaged: the course has no title.".to_owned());
    }
    if b.units.len() > MAX_UNITS {
        return Err(format!("This course has {} units; CRAM opens at most {MAX_UNITS}.", b.units.len()));
    }
    if b.cards.len() > MAX_CARDS {
        return Err(format!("This course has {} cards; CRAM opens at most {MAX_CARDS}.", b.cards.len()));
    }
    let s = &b.course.settings;
    if !(0.70..=0.97).contains(&s.target_retention)
        || !(0.0..=1.0).contains(&s.mastery_threshold)
        || s.session_minutes == 0
    {
        return Err("This course file is damaged: its study settings are out of range.".to_owned());
    }
    fn unique<'a>(what: &str, keys: impl Iterator<Item = &'a str>) -> Result<HashSet<&'a str>, String> {
        let mut seen = HashSet::new();
        for k in keys {
            if !valid_key(k) {
                return Err(format!("This course file is damaged: a {what} has an unusable key (“{k}”)."));
            }
            if !seen.insert(k) {
                return Err(format!("This course file is damaged: two {what}s share the key “{k}”."));
            }
        }
        Ok(seen)
    }
    let units = unique("unit", b.units.iter().map(|u| u.key.as_str()))?;
    unique("card", b.cards.iter().map(|c| c.key.as_str()))?;
    unique("quiz", b.quizzes.iter().map(|q| q.key.as_str()))?;
    unique("source", b.sources.iter().map(|s| s.key.as_str()))?;
    let chats = unique("chat", b.chats.iter().map(|c| c.key.as_str()))?;
    for u in &b.units {
        if u.title.trim().is_empty() {
            return Err("This course file is damaged: a unit has no title.".to_owned());
        }
        if !(1..=3).contains(&u.weight) {
            return Err(format!("This course file is damaged: unit “{}” has weight {} (1–3).", u.title, u.weight));
        }
    }
    for c in &b.cards {
        if !units.contains(c.unit_key.as_str()) {
            return Err("This course file is damaged: a card belongs to a unit that isn't in it.".to_owned());
        }
    }
    for p in &b.prereqs {
        if !units.contains(p.from.as_str()) || !units.contains(p.to.as_str()) {
            return Err("This course file is damaged: a prerequisite points at a unit that isn't in it.".to_owned());
        }
    }
    for q in &b.quizzes {
        let mut keys = q.config.unit_keys.iter().chain(q.questions.iter().map(|x| &x.unit_key));
        if q.questions.is_empty() || keys.any(|k| !units.contains(k.as_str())) {
            return Err(format!("This course file is damaged: quiz “{}” doesn't match the units.", q.title));
        }
    }
    for c in &b.chats {
        let parent_missing = c.parent_key.as_deref().is_some_and(|p| !chats.contains(p));
        if parent_missing || c.unit_keys.iter().any(|k| !units.contains(k.as_str())) {
            return Err(format!("This course file is damaged: chat “{}” doesn't match the units.", c.title));
        }
    }
    for p in &b.probes {
        if !units.contains(p.unit_key.as_str()) || !checkable(p) {
            return Err("This course file is damaged: a ready-made question can't be checked.".to_owned());
        }
    }
    Ok(())
}

/// A baked question has a prompt and an answer key it can be graded against instantly.
fn checkable(p: &SharedProbe) -> bool {
    if p.prompt.trim().is_empty() {
        return false;
    }
    match p.kind {
        QuestionKind::Mcq | QuestionKind::TrueFalse => {
            p.choices.len() >= 2 && p.answer.trim().parse::<usize>().is_ok_and(|i| i < p.choices.len())
        }
        QuestionKind::Numeric => p.answer.trim().parse::<f64>().is_ok_and(f64::is_finite),
        _ => false,
    }
}

/// The baked questions to add to `units` (a course imported from `incoming`): each goes to the unit here with its
/// key, when that unit has no questions of its own yet (`banked`) and is still what the sharer wrote them for (its
/// shared content hashes the same as upstream's). Answers (local unit id, question).
pub fn probes_for<'a>(
    units: &[Unit],
    origins: &Origins,
    incoming: &'a Bundle,
    banked: &HashSet<Id>,
) -> Vec<(Id, &'a SharedProbe)> {
    let upstream: HashMap<&str, String> = incoming.units.iter().map(|u| (u.key.as_str(), unit_hash(u))).collect();
    let fits: HashMap<&str, &Id> = units
        .iter()
        .filter(|u| !banked.contains(&u.id))
        .filter_map(|u| {
            let key = origins.get(&u.id)?.key.as_str();
            (upstream.get(key)? == &unit_hash(&shared_unit(u, origins))).then_some((key, &u.id))
        })
        .collect();
    incoming.probes.iter().filter_map(|p| fits.get(p.unit_key.as_str()).map(|id| ((*id).clone(), p))).collect()
}

// ───────────────────────────── merge ─────────────────────────────

/// The course an import or update merges into.
#[derive(Debug, Clone, Copy)]
pub struct LocalCourse<'a> {
    pub course: &'a Course,
    pub units: &'a [Unit],
    pub prereqs: &'a [Prereq],
    pub cards: &'a [Card],
    pub quizzes: &'a [Quiz],
    pub sources: &'a [Source],
    pub chats: &'a [Chat],
    pub checkpoints: &'a [CheckpointResult],
    pub origins: &'a Origins,
}

/// A unit an added edge or card points at: one already here, or one this plan adds (by key).
#[derive(Debug, Clone, PartialEq, Eq, Hash)]
pub enum UnitRef {
    Local(Id),
    New(String),
}

/// What applying an update does, in terms of local ids and incoming entries. The server applies it in one
/// transaction; new entities get their `origin_key` = key and `origin_hash` = the entry's hash.
#[derive(Debug, Clone, Default, PartialEq)]
pub struct MergePlan {
    pub units_add: Vec<SharedUnit>,
    /// Local id → upstream content (progress fields untouched; origin hash moves to the new content).
    pub units_update: Vec<(Id, SharedUnit)>,
    /// Cards, edges and chat attachments go with them.
    pub units_delete: Vec<Id>,
    pub cards_add: Vec<(UnitRef, SharedCard)>,
    /// Local id → upstream text (memory kept).
    pub cards_update: Vec<(Id, SharedCard)>,
    pub cards_delete: Vec<Id>,
    pub cards_suspend: Vec<Id>,
    /// Units and cards gone upstream but kept here: they become yours (origin cleared).
    pub detach: Vec<Id>,
    /// Your edit already matches upstream: only the origin hash moves.
    pub rehash: Vec<(Id, String)>,
    pub prereqs_add: Vec<(UnitRef, UnitRef)>,
    pub prereqs_remove: Vec<Prereq>,
    pub quizzes_add: Vec<SharedQuiz>,
    pub sources_add: Vec<SharedSource>,
    pub chats_add: Vec<SharedChat>,
    /// Exam date and label to fill in (only when the course has none).
    pub exam: Option<(Ms, String)>,
}

impl MergePlan {
    pub fn is_empty(&self) -> bool {
        *self == MergePlan::default()
    }
}

fn reviewed(c: &Card) -> bool {
    c.memory.reps > 0 || c.memory.last_review.is_some()
}

enum Change<'a, T> {
    Same,
    Update(&'a T),
    /// Local edit equals the new upstream content.
    Rehash(String),
    KeptLocal,
}

/// Upstream vs the imported baseline vs local content.
fn compare<'a, T>(origin: &OriginRef, incoming: &'a T, incoming_hash: String, local_hash: String) -> Change<'a, T> {
    if incoming_hash == origin.hash {
        Change::Same
    } else if local_hash == origin.hash {
        Change::Update(incoming)
    } else if local_hash == incoming_hash {
        Change::Rehash(incoming_hash)
    } else {
        Change::KeptLocal
    }
}

/// Plans merging `incoming` into `local` (docs/sharing.md "Importing and updating"). A first import is a merge
/// into an empty course. Pure and deterministic; the report says what the plan does.
pub fn plan_merge(local: &LocalCourse, incoming: &Bundle) -> (MergePlan, MergeReport) {
    let o = local.origins;
    let mut plan = MergePlan::default();
    let mut report = MergeReport::default();

    // ── units
    let in_units: HashMap<&str, &SharedUnit> = incoming.units.iter().map(|u| (u.key.as_str(), u)).collect();
    let mut unit_by_key: HashMap<&str, &Unit> = HashMap::new();
    let mut deleted: HashSet<&str> = HashSet::new();
    let mut detached: HashSet<&str> = HashSet::new();
    for u in local.units {
        let Some(origin) = o.get(&u.id) else { continue };
        if unit_by_key.contains_key(origin.key.as_str()) {
            continue;
        }
        unit_by_key.insert(origin.key.as_str(), u);
        let local_hash = unit_hash(&shared_unit(u, o));
        match in_units.get(origin.key.as_str()) {
            Some(inc) => match compare(origin, *inc, unit_hash(inc), local_hash) {
                Change::Same => {}
                Change::Update(inc) => {
                    report.units_updated.push(inc.title.clone());
                    plan.units_update.push((u.id.clone(), inc.clone()));
                }
                Change::Rehash(h) => plan.rehash.push((u.id.clone(), h)),
                Change::KeptLocal => report.kept_local_edits += 1,
            },
            None => {
                let has_own_cards = local.cards.iter().any(|c| c.unit_id == u.id && !o.contains_key(&c.id));
                if unit_has_progress(local, u) || local_hash != origin.hash || has_own_cards {
                    detached.insert(u.id.as_str());
                    plan.detach.push(u.id.clone());
                    report.units_kept.push(u.title.clone());
                } else {
                    deleted.insert(u.id.as_str());
                    plan.units_delete.push(u.id.clone());
                    report.units_removed.push(u.title.clone());
                }
            }
        }
    }
    let mut added_units: HashSet<&str> = HashSet::new();
    for inc in &incoming.units {
        if !unit_by_key.contains_key(inc.key.as_str()) && added_units.insert(inc.key.as_str()) {
            report.units_added.push(inc.title.clone());
            plan.units_add.push(inc.clone());
        }
    }
    let unit_ref = |key: &str| -> Option<UnitRef> {
        match unit_by_key.get(key) {
            Some(u) if !deleted.contains(u.id.as_str()) && !detached.contains(u.id.as_str()) => {
                Some(UnitRef::Local(u.id.clone()))
            }
            Some(_) => None,
            None => added_units.contains(key).then(|| UnitRef::New(key.to_owned())),
        }
    };

    // ── cards
    let in_cards: HashMap<&str, &SharedCard> = incoming.cards.iter().map(|c| (c.key.as_str(), c)).collect();
    let mut card_keys: HashSet<&str> = HashSet::new();
    for c in local.cards {
        let Some(origin) = o.get(&c.id) else { continue };
        card_keys.insert(origin.key.as_str());
        if deleted.contains(c.unit_id.as_str()) {
            // Goes with its unit.
            report.cards_removed += 1;
            continue;
        }
        let local_hash = card_hash(&shared_card(c, o));
        match in_cards.get(origin.key.as_str()) {
            Some(inc) => match compare(origin, *inc, card_hash(inc), local_hash) {
                Change::Same => {}
                Change::Update(inc) => {
                    report.cards_updated += 1;
                    plan.cards_update.push((c.id.clone(), inc.clone()));
                }
                Change::Rehash(h) => plan.rehash.push((c.id.clone(), h)),
                Change::KeptLocal => report.kept_local_edits += 1,
            },
            None if reviewed(c) => {
                report.cards_removed += 1;
                if !c.suspended {
                    plan.cards_suspend.push(c.id.clone());
                }
                plan.detach.push(c.id.clone());
            }
            None if local_hash != origin.hash => {
                report.kept_local_edits += 1;
                plan.detach.push(c.id.clone());
            }
            None => {
                report.cards_removed += 1;
                plan.cards_delete.push(c.id.clone());
            }
        }
    }
    for inc in &incoming.cards {
        if card_keys.insert(inc.key.as_str())
            && let Some(unit) = unit_ref(&inc.unit_key)
        {
            report.cards_added += 1;
            plan.cards_add.push((unit, inc.clone()));
        }
    }

    // ── prerequisites: between imported units the set becomes upstream's; edges touching your units stay.
    let node = |r: &UnitRef| match r {
        UnitRef::Local(id) => id.clone(),
        UnitRef::New(key) => format!("\u{0}new:{key}"),
    };
    let imported: HashSet<&str> = unit_by_key
        .values()
        .map(|u| u.id.as_str())
        .filter(|id| !deleted.contains(id) && !detached.contains(id))
        .collect();
    let mut upstream: Vec<(UnitRef, UnitRef)> = Vec::new();
    let mut upstream_set: HashSet<(String, String)> = HashSet::new();
    for p in &incoming.prereqs {
        if let (Some(f), Some(t)) = (unit_ref(&p.from), unit_ref(&p.to))
            && upstream_set.insert((node(&f), node(&t)))
        {
            upstream.push((f, t));
        }
    }
    let mut edges: Vec<Prereq> = Vec::new();
    for p in local.prereqs {
        if deleted.contains(p.from.as_str()) || deleted.contains(p.to.as_str()) {
            continue;
        }
        let between_imported = imported.contains(p.from.as_str()) && imported.contains(p.to.as_str());
        if between_imported && !upstream_set.contains(&(p.from.clone(), p.to.clone())) {
            report.prereqs_removed += 1;
            plan.prereqs_remove.push(p.clone());
        } else {
            edges.push(p.clone());
        }
    }
    let present: HashSet<(String, String)> = edges.iter().map(|p| (p.from.clone(), p.to.clone())).collect();
    let fresh: Vec<(UnitRef, UnitRef)> =
        upstream.into_iter().filter(|(f, t)| !present.contains(&(node(f), node(t)))).collect();
    let mut candidate = edges.clone();
    candidate.extend(fresh.iter().map(|(f, t)| Prereq { from: node(f), to: node(t) }));
    // Checking each edge is quadratic; only needed when the combined graph has a loop.
    let check_each = !acyclic(&candidate);
    for (f, t) in fresh {
        let edge = Prereq { from: node(&f), to: node(&t) };
        if check_each && graph::would_cycle(&edges, &edge.from, &edge.to) {
            continue;
        }
        edges.push(edge);
        report.prereqs_added += 1;
        plan.prereqs_add.push((f, t));
    }

    // ── quizzes, sources, chats: new ones are added, existing ones left alone.
    let local_keys = |ids: &mut dyn Iterator<Item = &Id>| -> HashSet<String> {
        ids.filter_map(|id| o.get(id).map(|x| x.key.clone())).collect()
    };
    let mut have = local_keys(&mut local.quizzes.iter().map(|q| &q.id));
    for q in &incoming.quizzes {
        if have.insert(q.key.clone()) {
            report.quizzes_added += 1;
            plan.quizzes_add.push(q.clone());
        }
    }
    let mut have = local_keys(&mut local.sources.iter().map(|s| &s.id));
    for s in &incoming.sources {
        if have.insert(s.key.clone()) {
            report.sources_added += 1;
            plan.sources_add.push(s.clone());
        }
    }
    let mut have = local_keys(&mut local.chats.iter().map(|c| &c.id));
    for c in &incoming.chats {
        if have.insert(c.key.clone()) {
            report.chats_added += 1;
            plan.chats_add.push(c.clone());
        }
    }

    // ── the course itself is yours; only a missing exam date is filled in.
    if local.course.exam_at.is_none()
        && let Some(at) = incoming.course.exam_at
    {
        plan.exam = Some((at, incoming.course.exam_label.clone()));
    }
    (plan, report)
}

/// Started, mastered, tested out, primed (a prior is progress), a reviewed card, or a checkpoint taken.
fn unit_has_progress(local: &LocalCourse, u: &Unit) -> bool {
    u.started_at.is_some()
        || u.mastered_at.is_some()
        || u.tested_out
        || u.prior.is_some()
        || local.cards.iter().any(|c| c.unit_id == u.id && reviewed(c))
        || local.checkpoints.iter().any(|c| c.unit_id == u.id)
}

/// Kahn's algorithm: whether the edges form no cycle.
fn acyclic(edges: &[Prereq]) -> bool {
    let mut index: HashMap<&str, usize> = HashMap::new();
    for p in edges {
        for id in [p.from.as_str(), p.to.as_str()] {
            let n = index.len();
            index.entry(id).or_insert(n);
        }
    }
    let mut indegree = vec![0usize; index.len()];
    let mut out: Vec<Vec<usize>> = vec![Vec::new(); index.len()];
    let mut seen = HashSet::new();
    for p in edges {
        let (f, t) = (index[p.from.as_str()], index[p.to.as_str()]);
        if f == t {
            return false;
        }
        if seen.insert((f, t)) {
            indegree[t] += 1;
            out[f].push(t);
        }
    }
    let mut ready: VecDeque<usize> = (0..indegree.len()).filter(|&i| indegree[i] == 0).collect();
    let mut placed = 0;
    while let Some(i) = ready.pop_front() {
        placed += 1;
        for &t in &out[i] {
            indegree[t] -= 1;
            if indegree[t] == 0 {
                ready.push_back(t);
            }
        }
    }
    placed == indegree.len()
}

#[cfg(test)]
mod tests;
