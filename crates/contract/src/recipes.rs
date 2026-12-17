//! How you learn: a study recipe (the steps a unit is studied in) with a few tweaks, the learner's own rules, comfort
//! settings, and the tutor's defaults (devil's advocate, strictness). The catalog and the logic live in
//! `cram_core::learning`; see docs/architecture.md § "How you learn".

use serde::{Deserialize, Serialize};
use specta::Type;

use crate::{Habit, HabitDef, Ms, Num};

/// One of the eight study recipes.
#[derive(Debug, Clone, Copy, Serialize, Deserialize, Type, PartialEq, Eq, Hash, Default)]
#[serde(rename_all = "camelCase")]
pub enum RecipeId {
    /// In-depth notes → quiz → fix mistakes → level up. No flashcards: misses come back as quiz questions.
    Deep,
    /// Quiz → learn the misses → re-quiz from a new angle.
    Quiz,
    /// Solved example → half-solved → your turn → checkpoint. The default.
    #[default]
    Show,
    /// Questions only: check-in, one question at a time, surprise review, mixed test.
    Socratic,
    /// Short lesson → cards → daily review → weekly quiz.
    Cards,
    /// High-yield once-over → mock exam → sure-but-wrong first.
    Cram,
    /// Notes → quiz → review; the tutor only when asked.
    Solo,
    /// Easy problem → harder → harder → exam-level.
    Ladder,
}

/// What a recipe's card lets the learner flip: each recipe sets its own defaults (`RecipeDef.tweaks`).
#[derive(Debug, Clone, Copy, Serialize, Deserialize, Type, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct Tweaks {
    /// Each unit starts with its notes.
    pub notes: bool,
    /// Flashcards: off, misses come back as quiz questions instead (the course's own Flashcards switch still wins).
    pub cards: bool,
    /// The tutor teaches the lessons; off, the plan has no tutor steps and Continue never opens a chat.
    pub chat: bool,
}

/// A comfort setting: how things are shown and paced, never the teaching.
#[derive(Debug, Clone, Copy, Serialize, Deserialize, Type, PartialEq, Eq, Hash)]
#[serde(rename_all = "camelCase")]
pub enum Comfort {
    ReadAloud,
    /// Everything a size up, app-wide.
    BiggerText,
    ShortBursts,
    Calm,
    /// Every agent writes short sentences and defines each term.
    SimplerEnglish,
    TypedAnswers,
    NoTimers,
    Focus,
}

/// How a tutor chat talks (the style half of its chip).
#[derive(Debug, Clone, Copy, Serialize, Deserialize, Type, PartialEq, Eq, Hash)]
#[serde(rename_all = "camelCase")]
pub enum ChatStyle {
    /// Explains, then checks.
    Teach,
    /// Only questions.
    Socratic,
    /// Quick fire.
    Drill,
    /// No lesson: answers what is asked.
    Answer,
}

#[derive(Debug, Clone, Serialize, Deserialize, Type, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct RecipeDef {
    pub id: RecipeId,
    pub name: String,
    /// "read deep, prove it".
    pub tag: String,
    /// The steps of a session, as shown on its card.
    pub steps: Vec<String>,
    /// One line of what is special about it.
    pub note: String,
    /// What its card starts with.
    pub tweaks: Tweaks,
    /// The chat style its tutor chats start in.
    pub style: ChatStyle,
}

#[derive(Debug, Clone, Serialize, Deserialize, Type, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct StyleDef {
    pub id: ChatStyle,
    pub name: String,
    pub does: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, Type, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct ComfortDef {
    pub id: Comfort,
    pub name: String,
    pub does: String,
}

/// `GET /api/learning/catalog`: the recipes, chat styles and comfort settings (the one copy; the web never
/// hard-codes them).
#[derive(Debug, Clone, Serialize, Deserialize, Type, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct LearningCatalog {
    pub recipes: Vec<RecipeDef>,
    pub styles: Vec<StyleDef>,
    pub comfort: Vec<ComfortDef>,
    /// The tutor habits, in the order the list shows them.
    pub habits: Vec<HabitDef>,
    /// The most rules a profile keeps.
    pub max_rules: u8,
    /// The longest a rule may be, in characters.
    pub max_rule_chars: u16,
}

/// A pattern CRAM watches for to suggest another recipe.
#[derive(Debug, Clone, Copy, Serialize, Deserialize, Type, PartialEq, Eq, Hash)]
#[serde(rename_all = "camelCase")]
pub enum SuggestionKind {
    /// An exam within a few days → Last-minute cram.
    ExamClose,
    /// Most quiz misses were answers they were sure of → Quiz first.
    SureButWrong,
    /// "Just tell me" pressed again and again → Show me, then let me.
    JustTellMe,
    /// Studying without ever talking to the tutor → Solo, no chat.
    NoTutor,
}

/// A suggestion the learner answered Keep to: silent until `until`.
#[derive(Debug, Clone, Serialize, Deserialize, Type, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct KeptSuggestion {
    pub kind: SuggestionKind,
    #[specta(type = Num)]
    pub until: Ms,
}

/// `GET /api/learning`: how this learner learns, kept on this computer only.
#[derive(Debug, Clone, Serialize, Deserialize, Type, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct LearningProfile {
    pub recipe: RecipeId,
    pub tweaks: Tweaks,
    /// Up to `LearningCatalog.max_rules` short lines in their own words; tutor, quizzes and cards follow them.
    pub rules: Vec<String>,
    pub comfort: Vec<Comfort>,
    /// The tutor sometimes pushes back on a right answer so they defend it.
    pub devils_advocate: bool,
    /// The tutor habits that are on, in catalog order.
    pub habits: Vec<Habit>,
    /// How strict tutor chats are, 0–100 (a chat can override it).
    pub strictness: u8,
    /// Suggestions answered Keep, each silent for a while.
    pub kept: Vec<KeptSuggestion>,
    #[specta(type = Num)]
    pub updated_at: Ms,
}

/// `PATCH /api/learning`: any of the parts. A new `recipe` brings its own tweaks unless `tweaks` comes with it.
#[derive(Debug, Clone, Default, Serialize, Deserialize, Type, PartialEq)]
#[serde(rename_all = "camelCase", default)]
pub struct LearningPatch {
    #[specta(optional)]
    pub recipe: Option<RecipeId>,
    #[specta(optional)]
    pub tweaks: Option<Tweaks>,
    /// The whole list (blank lines dropped).
    #[specta(optional)]
    pub rules: Option<Vec<String>>,
    #[specta(optional)]
    pub comfort: Option<Vec<Comfort>>,
    #[specta(optional)]
    pub devils_advocate: Option<bool>,
    /// The whole list of habits that are on.
    #[specta(optional)]
    pub habits: Option<Vec<Habit>>,
    #[specta(optional)]
    pub strictness: Option<u8>,
}

/// `GET /api/learning/suggestion`: the one recipe switch CRAM suggests now, with why.
#[derive(Debug, Clone, Serialize, Deserialize, Type, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct RecipeSuggestion {
    pub kind: SuggestionKind,
    pub recipe: RecipeId,
    /// "You pressed “Just tell me” 4 times in two weeks."
    pub reason: String,
}

/// `POST /api/learning/suggestion`: Switch (to its recipe) or Keep (silences that suggestion for two weeks).
#[derive(Debug, Clone, Serialize, Deserialize, Type, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct SuggestionAnswer {
    pub kind: SuggestionKind,
    pub switch: bool,
}
