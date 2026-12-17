//! Sharing for people without AI: how a received course is added, and the ready-made Find what you know questions a
//! share can carry (docs/sharing.md).

use serde::{Deserialize, Serialize};
use specta::Type;

use crate::Id;

/// How a new course from a share is added (`ImportChoice.mode`).
#[derive(Debug, Clone, Copy, Default, Serialize, Deserialize, Type, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub enum ImportMode {
    /// "Take it as it is": the sharer's map, cards, quizzes and settings, and no agent. Find what you know is offered
    /// only when the share carries its questions (checked here); otherwise it is skipped.
    #[default]
    AsIs,
    /// "Edit it for me": Find what you know starts right away and the plan follows it (from the share's questions
    /// when it has them, else an agent writes them).
    Tailor,
}

/// A course's Find what you know questions as a share would carry them (`GET /courses/:id/probes`).
#[derive(Debug, Clone, Default, Serialize, Deserialize, Type, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct ProbeBank {
    /// Units with at least one question that still fits the unit.
    pub unit_ids: Vec<Id>,
    /// An agent is writing questions for this course right now.
    pub writing: bool,
}
