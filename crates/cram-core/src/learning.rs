//! How you learn: the eight study recipes (the steps a unit is studied in; the planner follows them, see
//! `plan::recipe`), their tweaks, the learner's own rules and comfort settings, the one recipe switch CRAM suggests
//! when it sees a pattern, and the `{{learner}}` section of every agent prompt. See docs/architecture.md § "How you
//! learn".

use contract::{
    ChatStyle, Comfort, ComfortDef, Habit, KeptSuggestion, LearningCatalog, LearningPatch, LearningProfile, RecipeDef,
    RecipeId, RecipeSuggestion, StyleDef, SuggestionKind, Tweaks,
};
use serde::Deserialize;

use crate::{DAY, Ms, habits};

/// The most rules a profile keeps.
pub const MAX_RULES: usize = 8;
/// The longest a rule may be, in characters.
pub const MAX_RULE_CHARS: usize = 120;
/// How strict tutor chats are until the learner says otherwise ("Firm").
pub const DEFAULT_STRICTNESS: u8 = 55;
/// Keep silences a suggestion this long.
pub const KEEP_FOR: Ms = 14 * DAY;
/// Suggestions look this far back.
pub const WINDOW: Ms = 14 * DAY;
/// The learner message "Just tell me" sends.
pub const JUST_TELL_ME: &str = "Just tell me";

/// The recipes in the order the deck shows them.
pub const RECIPES: [RecipeId; 8] = [
    RecipeId::Deep,
    RecipeId::Quiz,
    RecipeId::Show,
    RecipeId::Socratic,
    RecipeId::Cards,
    RecipeId::Cram,
    RecipeId::Solo,
    RecipeId::Ladder,
];

const fn tweaks(notes: bool, cards: bool, chat: bool) -> Tweaks {
    Tweaks { notes, cards, chat }
}

fn def(id: RecipeId, name: &str, tag: &str, steps: &[&str], note: &str, tweaks: Tweaks, style: ChatStyle) -> RecipeDef {
    RecipeDef {
        id,
        name: name.into(),
        tag: tag.into(),
        steps: steps.iter().map(|s| (*s).to_owned()).collect(),
        note: note.into(),
        tweaks,
        style,
    }
}

/// A recipe's card: its name, steps, what is special, the tweaks it starts with and its chats' style.
pub fn recipe_def(id: RecipeId) -> RecipeDef {
    use ChatStyle::*;
    match id {
        RecipeId::Deep => def(
            id,
            "Deep notes",
            "read deep, prove it",
            &["In-depth notes", "Quiz", "Fix mistakes", "Level up"],
            "No flashcards: misses come back as quiz questions.",
            tweaks(true, false, true),
            Teach,
        ),
        RecipeId::Quiz => def(
            id,
            "Quiz first",
            "test, then teach",
            &["Quiz", "Learn the misses", "Re-quiz"],
            "Only teaches what you got wrong.",
            tweaks(false, true, true),
            Drill,
        ),
        RecipeId::Show => def(
            id,
            "Show me, then let me",
            "watch, then do",
            &["Solved example", "Half-solved", "Your turn", "Checkpoint"],
            "The default.",
            tweaks(false, true, true),
            Teach,
        ),
        RecipeId::Socratic => def(
            id,
            "Socratic sparring",
            "questions only",
            &["Check-in", "One question at a time", "Surprise review", "Mixed test"],
            "Never told, always asked.",
            tweaks(false, true, true),
            Socratic,
        ),
        RecipeId::Cards => def(
            id,
            "Flashcard heavy",
            "little and often",
            &["Short lesson", "Cards", "Daily review", "Weekly quiz"],
            "Cards from everything.",
            tweaks(false, true, true),
            Drill,
        ),
        RecipeId::Cram => def(
            id,
            "Last-minute cram",
            "exam is close",
            &["High-yield once-over", "Mock exam", "Sure-but-wrong first"],
            "For the last few days.",
            tweaks(false, true, true),
            Drill,
        ),
        RecipeId::Solo => def(
            id,
            "Solo, no chat",
            "just the material",
            &["Notes", "Quiz", "Review"],
            "The tutor only when you ask.",
            tweaks(true, true, false),
            Answer,
        ),
        RecipeId::Ladder => def(
            id,
            "Problem ladder",
            "step by step up",
            &["Easy problem", "Harder", "Harder", "Exam-level"],
            "Hints on tap.",
            tweaks(false, true, true),
            Teach,
        ),
    }
}

/// The tweaks a recipe starts with.
pub fn default_tweaks(id: RecipeId) -> Tweaks {
    recipe_def(id).tweaks
}

fn style_def(id: ChatStyle) -> StyleDef {
    let (name, does) = match id {
        ChatStyle::Teach => ("Teach", "explains, then checks"),
        ChatStyle::Socratic => ("Socratic", "only questions"),
        ChatStyle::Drill => ("Drill", "quick fire"),
        ChatStyle::Answer => ("Just answer", "no lesson"),
    };
    StyleDef { id, name: name.into(), does: does.into() }
}

fn comfort_def(id: Comfort) -> ComfortDef {
    let (name, does) = match id {
        Comfort::ReadAloud => ("Read it to me", "lessons read aloud"),
        Comfort::BiggerText => ("Bigger text", "everything a size up"),
        Comfort::ShortBursts => ("Short bursts", "10-minute pieces"),
        Comfort::Calm => ("Calm mode", "no streaks or clocks"),
        Comfort::SimplerEnglish => ("Simpler English", "short sentences"),
        Comfort::TypedAnswers => ("Typed answers", "type, don't pick"),
        Comfort::NoTimers => ("No timers", "no countdowns"),
        Comfort::Focus => ("Focus mode", "one thing at a time"),
    };
    ComfortDef { id, name: name.into(), does: does.into() }
}

/// The recipes, chat styles and comfort settings (`GET /api/learning/catalog`), the one copy the web reads.
pub fn catalog() -> LearningCatalog {
    use Comfort::*;
    LearningCatalog {
        recipes: RECIPES.iter().map(|r| recipe_def(*r)).collect(),
        styles: [ChatStyle::Teach, ChatStyle::Socratic, ChatStyle::Drill, ChatStyle::Answer]
            .into_iter()
            .map(style_def)
            .collect(),
        comfort: [ReadAloud, BiggerText, ShortBursts, Calm, SimplerEnglish, TypedAnswers, NoTimers, Focus]
            .into_iter()
            .map(comfort_def)
            .collect(),
        habits: habits::HABITS.into_iter().map(habits::habit_def).collect(),
        max_rules: MAX_RULES as u8,
        max_rule_chars: MAX_RULE_CHARS as u16,
    }
}

// ───────────────────────────── the profile ─────────────────────────────

/// A profile on this recipe with its own tweaks and nothing else set, made `at`.
pub fn fresh(recipe: RecipeId, at: Ms) -> LearningProfile {
    LearningProfile {
        recipe,
        tweaks: default_tweaks(recipe),
        rules: Vec::new(),
        comfort: Vec::new(),
        devils_advocate: true,
        habits: habits::defaults(),
        strictness: DEFAULT_STRICTNESS,
        kept: Vec::new(),
        updated_at: at,
    }
}

/// A profile as stored: the 030 migration writes only the recipe, the strictness and the date, so every other part
/// reads as the recipe's own or empty.
#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct Stored {
    recipe: RecipeId,
    tweaks: Option<Tweaks>,
    #[serde(default)]
    rules: Vec<String>,
    #[serde(default)]
    comfort: Vec<Comfort>,
    devils_advocate: Option<bool>,
    /// Stored before tutor habits: the defaults.
    habits: Option<Vec<Habit>>,
    strictness: Option<u8>,
    #[serde(default)]
    kept: Vec<KeptSuggestion>,
    #[serde(default)]
    updated_at: Ms,
}

/// A stored profile: parts it doesn't have read as a fresh profile's (tweaks as its recipe's).
pub fn read_profile(json: &str) -> serde_json::Result<LearningProfile> {
    let s: Stored = serde_json::from_str(json)?;
    let base = fresh(s.recipe, s.updated_at);
    Ok(LearningProfile {
        tweaks: s.tweaks.unwrap_or(base.tweaks),
        rules: s.rules,
        comfort: s.comfort,
        devils_advocate: s.devils_advocate.unwrap_or(base.devils_advocate),
        habits: s.habits.map_or(base.habits.clone(), |h| habits::clean(&h)),
        strictness: s.strictness.unwrap_or(base.strictness).min(100),
        kept: s.kept,
        ..base
    })
}

/// The rules as kept: trimmed, blank ones dropped. An error past `MAX_RULES` or for a rule over `MAX_RULE_CHARS`.
pub fn clean_rules(rules: Vec<String>) -> Result<Vec<String>, String> {
    let rules: Vec<String> = rules.into_iter().map(|r| r.trim().to_owned()).filter(|r| !r.is_empty()).collect();
    if rules.len() > MAX_RULES {
        return Err(format!("Keep it to {MAX_RULES} rules."));
    }
    if let Some(long) = rules.iter().find(|r| r.chars().count() > MAX_RULE_CHARS) {
        let start: String = long.chars().take(24).collect();
        return Err(format!("“{start}…” is too long: a rule is at most {MAX_RULE_CHARS} characters."));
    }
    Ok(rules)
}

/// Applies a patch, all or nothing: a new recipe brings its own tweaks unless tweaks come with it; comfort settings
/// are kept once each.
pub fn apply(p: &mut LearningProfile, patch: LearningPatch, at: Ms) -> Result<(), String> {
    if patch.strictness.is_some_and(|s| s > 100) {
        return Err("Strictness goes from 0 to 100.".into());
    }
    let rules = patch.rules.map(clean_rules).transpose()?;
    if let Some(r) = patch.recipe {
        p.recipe = r;
        p.tweaks = default_tweaks(r);
    }
    if let Some(t) = patch.tweaks {
        p.tweaks = t;
    }
    if let Some(r) = rules {
        p.rules = r;
    }
    if let Some(c) = patch.comfort {
        p.comfort.clear();
        for x in c {
            if !p.comfort.contains(&x) {
                p.comfort.push(x);
            }
        }
    }
    if let Some(d) = patch.devils_advocate {
        p.devils_advocate = d;
    }
    if let Some(h) = patch.habits {
        p.habits = habits::clean(&h);
    }
    if let Some(s) = patch.strictness {
        p.strictness = s;
    }
    p.updated_at = at;
    Ok(())
}

// ───────────────────────────── suggestions ─────────────────────────────

/// What CRAM saw in the last `WINDOW`, the facts the suggestions are made from.
#[derive(Debug, Clone, Default, PartialEq)]
pub struct Signals {
    /// The nearest exam still ahead: its course and the whole days until it.
    pub exam: Option<(String, i64)>,
    /// "Just tell me" presses in tutor chats.
    pub just_tell_me: u32,
    /// Quiz answers not fully right, and of those the ones they were sure of.
    pub misses: u32,
    pub sure_misses: u32,
    /// Messages they wrote in tutor chats.
    pub tutor_messages: u32,
    /// Times they studied: quizzes finished plus days with card reviews.
    pub study_sessions: u32,
}

/// An exam this many days away (or fewer) suggests Last-minute cram.
pub const EXAM_CLOSE_DAYS: i64 = 3;
/// "Just tell me" this many times suggests Show me, then let me.
pub const TELL_ME_PRESSES: u32 = 3;
/// At least this many sure-but-wrong misses, and at least half of all misses, suggest Quiz first.
pub const SURE_MISSES: u32 = 3;
/// Studying this many times without a word to the tutor suggests Solo, no chat.
pub const SOLO_SESSIONS: u32 = 5;

/// The recipe a suggestion switches to.
pub fn target(kind: SuggestionKind) -> RecipeId {
    match kind {
        SuggestionKind::ExamClose => RecipeId::Cram,
        SuggestionKind::SureButWrong => RecipeId::Quiz,
        SuggestionKind::JustTellMe => RecipeId::Show,
        SuggestionKind::NoTutor => RecipeId::Solo,
    }
}

fn times(n: u32) -> String {
    if n == 1 { "once".into() } else { format!("{n} times") }
}

/// Why, when the pattern holds.
fn reason(kind: SuggestionKind, p: &LearningProfile, s: &Signals) -> Option<String> {
    match kind {
        SuggestionKind::ExamClose => {
            let (course, days) = s.exam.as_ref().filter(|(_, d)| (0..=EXAM_CLOSE_DAYS).contains(d))?;
            Some(match days {
                0 => format!("{course}’s exam is today."),
                1 => format!("{course}’s exam is tomorrow."),
                n => format!("{course}’s exam is in {n} days."),
            })
        }
        SuggestionKind::SureButWrong => (s.sure_misses >= SURE_MISSES && s.sure_misses * 2 >= s.misses)
            .then(|| format!("{} of your {} quiz misses were answers you were sure of.", s.sure_misses, s.misses)),
        SuggestionKind::JustTellMe => (s.just_tell_me >= TELL_ME_PRESSES)
            .then(|| format!("You pressed “Just tell me” {} in two weeks.", times(s.just_tell_me))),
        SuggestionKind::NoTutor => (p.tweaks.chat && s.tutor_messages == 0 && s.study_sessions >= SOLO_SESSIONS)
            .then(|| format!("You studied {} in two weeks without the tutor.", times(s.study_sessions))),
    }
}

/// The one suggestion to show now, the first that holds of: an exam within a few days, mostly sure-but-wrong misses,
/// "Just tell me" again and again, studying without the tutor. Never one for the recipe already in use, nor one kept
/// less than two weeks ago.
pub fn suggest(p: &LearningProfile, s: &Signals, now: Ms) -> Option<RecipeSuggestion> {
    [SuggestionKind::ExamClose, SuggestionKind::SureButWrong, SuggestionKind::JustTellMe, SuggestionKind::NoTutor]
        .into_iter()
        .filter(|k| target(*k) != p.recipe && !p.kept.iter().any(|x| x.kind == *k && x.until > now))
        .find_map(|kind| reason(kind, p, s).map(|reason| RecipeSuggestion { kind, recipe: target(kind), reason }))
}

/// Switch (to the suggestion's recipe, with its tweaks) or Keep (that suggestion stays silent for `KEEP_FOR`).
pub fn answer(p: &mut LearningProfile, kind: SuggestionKind, switch: bool, now: Ms) {
    p.kept.retain(|x| x.until > now && x.kind != kind);
    if switch {
        p.recipe = target(kind);
        p.tweaks = default_tweaks(p.recipe);
    } else {
        p.kept.push(KeptSuggestion { kind, until: now + KEEP_FOR });
    }
    p.updated_at = now;
}

// ───────────────────────────── the agents' prompt ─────────────────────────────

/// A tutor or guide chat's own teaching, over the profile.
#[derive(Debug, Clone, Copy, Default)]
pub struct ChatTeaching {
    pub style: Option<ChatStyle>,
    pub strictness: Option<u8>,
}

/// What the `{{learner}}` section is rendered from: the learner's profile (none yet: the default recipe) and, for a
/// teaching chat, its own style and strictness, which win over the profile's.
#[derive(Debug, Clone, Copy, Default)]
pub struct Learner<'a> {
    pub profile: Option<&'a LearningProfile>,
    /// `None` for the writers (quizzes, cards): no chat lines.
    pub chat: Option<ChatTeaching>,
}

const HEADING: &str = "## How this learner learns";

/// How a recipe orders the teaching, said to the agent.
fn order(r: RecipeId) -> &'static str {
    match r {
        RecipeId::Deep => {
            "They study from in-depth notes, then a quiz, then fix every mistake, then level up. Teach in the notes' \
             order and depth; when they miss something, it comes back later as a quiz question."
        }
        RecipeId::Quiz => {
            "Test before teaching: open with questions on the idea, teach only what they get wrong, then check it \
             again from a new angle."
        }
        RecipeId::Show => {
            "A fully solved example first, then a half-solved one for them to finish, then a problem of their own, \
             then a checkpoint question."
        }
        RecipeId::Socratic => {
            "Teach through questions only, one at a time: a quick check-in on what they remember, then one question \
             per step, a surprise question on an earlier topic now and then, and a mixed test at the end."
        }
        RecipeId::Cards => {
            "Keep lessons short and turn every fact, definition and step worth keeping into a flashcard (more cards \
             than usual, one idea each); a weekly quiz checks them."
        }
        RecipeId::Cram => {
            "The exam is close: only the high-yield points in a quick once-over, exam-style questions fast, and what \
             they were sure of but got wrong first."
        }
        RecipeId::Solo => {
            "They study from the notes and quizzes on their own and only ask when stuck: answer what they ask, \
             directly and briefly, and don't start a lesson unless they ask for one."
        }
        RecipeId::Ladder => {
            "Problems that climb: an easy one first, each next one a step harder, up to exam level. Hints only when \
             asked, one at a time."
        }
    }
}

fn style_line(s: ChatStyle) -> &'static str {
    match s {
        ChatStyle::Teach => "Style in this chat: teach. Explain, then check with one question.",
        ChatStyle::Socratic => "Style in this chat: socratic. Only questions; never explain before they've tried.",
        ChatStyle::Drill => "Style in this chat: drill. Quick-fire questions, one line of feedback each.",
        ChatStyle::Answer => "Style in this chat: just answer. Answer what they ask directly; no lesson, no checks.",
    }
}

fn strict_line(s: u8) -> &'static str {
    match s {
        ..40 => "Strictness: gentle. Build momentum: accept a close answer and say what to tighten.",
        40..70 => "Strictness: firm. A vague or half-right answer is not yet: name the gap.",
        _ => "Strictness: strict. Every step is earned: accept only complete, precise answers.",
    }
}

/// The `{{learner}}` section: the recipe and the order it teaches in, the tweaks that change a step, the learner's
/// rules word for word, Simpler English when it is on, the tutor habits that are said in the prompt (for the writers
/// only Five kinds of questions), and for a chat its style, strictness and devil's advocate.
pub fn learner_block(l: &Learner) -> String {
    let fallback;
    let p = match l.profile {
        Some(p) => p,
        None => {
            fallback = fresh(RecipeId::default(), 0);
            &fallback
        }
    };
    let def = recipe_def(p.recipe);
    let mut out = vec![
        HEADING.to_owned(),
        format!("Their study recipe: {} ({}). {}", def.name, def.steps.join(" → "), order(p.recipe)),
    ];
    let own = def.tweaks;
    if p.tweaks.notes && !own.notes {
        out.push("- Each unit starts with its notes: point them there before teaching.".into());
    }
    if !p.tweaks.cards && own.cards {
        out.push("- No flashcards: never add cards; misses come back as quiz questions.".into());
    }
    if p.tweaks.cards && !own.cards {
        out.push("- They want flashcards: add cards for what is worth keeping.".into());
    }
    if !p.tweaks.chat && own.chat {
        out.push("- They chose no tutor lessons: answer what they ask; don't run a lesson.".into());
    }
    if p.comfort.contains(&Comfort::SimplerEnglish) {
        out.push(
            "- Simpler English: short sentences, everyday words, and define every term the first time you use it."
                .into(),
        );
    }
    let said: fn(Habit) -> Option<&'static str> = if l.chat.is_some() { habits::line } else { habits::writer_line };
    out.extend(p.habits.iter().filter_map(|h| said(*h)).map(|line| format!("- {line}")));
    if let Some(c) = l.chat {
        out.push(format!("- {}", style_line(c.style.unwrap_or(def.style))));
        out.push(format!("- {}", strict_line(c.strictness.unwrap_or(p.strictness))));
        out.push(if p.devils_advocate {
            "- Devil's advocate: now and then, after a right answer, push back (\"are you sure? what about…\") so \
             they defend it. Not after every answer."
                .into()
        } else {
            "- Devil's advocate is off: never push back on a right answer just to test them.".into()
        });
    }
    if !p.rules.is_empty() {
        out.push("Their rules, in their words (follow every one everywhere):".into());
        out.extend(p.rules.iter().map(|r| format!("- {r}")));
    }
    out.join("\n")
}

#[cfg(test)]
mod tests;
