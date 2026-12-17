//! The checked bank (docs/levels.md § New one like this): the ways CRAM makes a new question from one the learner had.

use serde::{Deserialize, Serialize};
use specta::Type;

/// Which maker a "New one like this" uses (the ⋯ on a question, or the tutor's `new_question`).
#[derive(Debug, Clone, Copy, Default, Serialize, Deserialize, Type, PartialEq, Eq, Hash)]
#[serde(rename_all = "camelCase")]
pub enum LikeWay {
    /// The same step, new numbers or setting.
    #[default]
    Same,
    /// The next step's demand.
    Harder,
    /// This unit together with one it builds on or leads to on the map; at the next step's demand.
    Combo,
    /// In the style of the course's past exams (or the textbook's end-of-section exercises); at step 4 or 5.
    Exam,
}
