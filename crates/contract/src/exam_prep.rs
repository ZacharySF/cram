//! What the course's Exam prep page reads beyond the plan: each unit's standing for the exam.

use serde::{Deserialize, Serialize};
use specta::Type;

use crate::{Id, Num};

/// One unit on the exam as readiness sees it (cram-core's `readiness` module states the rules).
#[derive(Debug, Clone, Serialize, Deserialize, Type, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct UnitReadiness {
    pub unit_id: Id,
    /// 0–1: the unit's proficiency, its evidence blended; 0 with none.
    #[specta(type = Num)]
    pub score: f64,
    pub band: ReadinessBand,
}

#[derive(Debug, Clone, Copy, Serialize, Deserialize, Type, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub enum ReadinessBand {
    /// 80% or better on at least three pieces of evidence, or mastered.
    Strong,
    /// Started or tried, not yet strong.
    Shaky,
    /// No evidence and never studied.
    NotStarted,
}
