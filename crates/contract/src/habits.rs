//! Tutor habits: switches on the learning profile for how the tutor (and for some, the quiz writer) behaves, next to
//! devil's advocate, and the mistake memory they feed. The catalog, the defaults and the logic live in
//! `cram_core::habits`; see docs/architecture.md § "Tutor habits".

use serde::{Deserialize, Serialize};
use specta::Type;

use crate::{Id, Ms, Num};

/// One tutor habit.
#[derive(Debug, Clone, Copy, Serialize, Deserialize, Type, PartialEq, Eq, Hash)]
#[serde(rename_all = "camelCase")]
pub enum Habit {
    /// A question first decides: a quick answer or a proper lesson.
    AskFirst,
    /// A few questions, easy to hard, before any teaching. Off by default.
    CheckFirst,
    /// Every message ends on one question, no hints after it.
    OneQuestion,
    /// Predict, explain why, find the flaw, apply, connect two ideas (the tutor and the quiz writer).
    FiveKinds,
    /// After an explanation, the same idea is asked again from another angle.
    NewAngle,
    /// Now and then one question from an older unit not touched for days; a miss drops its level.
    SurpriseReview,
    /// A unit at the top level (or mastered): an edge case, then explain it back.
    TeachBack,
    /// Checkpoints are one question per objective plus one problem joining them.
    MixedTest,
    /// Misses are remembered per unit and the next session starts from them.
    MistakeMemory,
    /// No praise for a wrong or vague answer: "not quite" and the gap.
    NoFlattery,
}

#[derive(Debug, Clone, Serialize, Deserialize, Type, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct HabitDef {
    pub id: Habit,
    pub name: String,
    /// One short line.
    pub does: String,
}

/// One remembered miss on a unit (mistake memory): kept until it is fixed by a right twin or deleted.
#[derive(Debug, Clone, Serialize, Deserialize, Type, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct MistakeNote {
    pub id: Id,
    pub unit_id: Id,
    /// The question, clipped.
    pub prompt: String,
    /// What they answered ("" when nothing).
    pub said: String,
    /// The right answer.
    pub right: String,
    /// Why, or the grader's feedback, clipped.
    pub why: String,
    #[specta(type = Num)]
    pub at: Ms,
}
