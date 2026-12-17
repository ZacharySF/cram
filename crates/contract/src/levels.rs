//! Levels: where each unit stands on its five-step staircase (Know it → Do it → Twist it → Combine it → Exam it), what
//! the next step still needs, and "New one like this". The rule lives in `cram_core::levels`; docs/levels.md tells it.

use serde::{Deserialize, Serialize};
use specta::Type;

use crate::{Id, LikeWay, Ms, Num};

/// `GET /api/units/{id}/level` (and one per unit in `GET /api/courses/{id}/levels`): a unit's level and the move-up
/// rule's state. Level 0 is the floor (no step cleared yet); a unit at level `n` works on step `n + 1`.
#[derive(Debug, Clone, Serialize, Deserialize, Type, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct UnitLevel {
    pub unit_id: Id,
    /// 0–5: steps cleared.
    pub level: u8,
    /// "Stay here": CRAM doesn't move this unit up by itself; Move up does.
    pub held: bool,
    /// The last (up to 4) first tries that count toward the next step, oldest first: right or not.
    pub window: Vec<bool>,
    /// At least one right answer in `window` came from memory (a later day than the unit was last taught, or a review).
    pub from_memory: bool,
    /// Misses since the last level change still waiting for a fresh twin answered right first try.
    pub to_fix: u32,
    /// Twins ready to answer now (what Fix serves).
    pub fixable: u32,
    /// Twins still being written and checked.
    pub making: u32,
    /// Sure-but-wrong misses whose second twin comes a day later.
    pub later: u32,
    /// The rule is met: a held unit waits for Move up; any other has already moved.
    pub ready: bool,
    /// When the level last changed (0: never).
    #[specta(type = Num)]
    pub since: Ms,
}

/// `POST /api/units/{id}/level`: the learner's say over the rule.
#[derive(Debug, Clone, Copy, Serialize, Deserialize, Type, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub enum LevelAction {
    /// Move up anyway: one step up now, whatever the rule says.
    Up,
    /// Stay here: CRAM stops moving this unit up by itself.
    Stay,
    /// Let CRAM move it up again when the rule is met.
    Release,
}

#[derive(Debug, Clone, Serialize, Deserialize, Type, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct LevelMove {
    pub action: LevelAction,
}

/// "New one like this" on a quiz question (`POST /api/quizzes/{id}/questions/{qid}/like`) or a chat question card
/// (`POST /api/widgets/{id}/like`). Answered once it is made and checked: the question, put right after the one it was
/// made from, or the new card's message. Progress streams meanwhile (`QuizProgress`, a chat note updated in place).
#[derive(Debug, Clone, Serialize, Deserialize, Type, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct LikeThis {
    /// Which maker: the same step, the next step, a combo with a linked unit, or exam style.
    pub way: LikeWay,
}

/// Where a quiz's question came from, for the questions CRAM made itself (`GET /api/quizzes/{id}/made`).
#[derive(Debug, Clone, Serialize, Deserialize, Type, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct MadeQuestion {
    pub question_id: Id,
    /// 1–5: the step it was written for.
    pub level: u8,
    /// A twin of a miss (else a "New one like this").
    pub twin: bool,
    /// How a "New one like this" was made (`Same` for a twin).
    pub way: LikeWay,
}
