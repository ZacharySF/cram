//! Flagging a bad question: the learner marks it wrong or unclear from its ⋯ menu. A flagged question doesn't count,
//! is never asked again, and is replaced where CRAM writes its own; docs/architecture.md ("Flagged questions") tells
//! the rule for quizzes, chat question cards and Find what you know.

use serde::{Deserialize, Serialize};
use specta::Type;

/// `POST /api/quizzes/{id}/questions/{qid}/flag` (answers the quiz), `POST /api/widgets/{id}/flag` (the card's
/// message) and `POST /api/priming/{id}/questions/{qid}/flag` (the session): flag a question as wrong or unclear, or
/// take the flag back. A quiz's or a session's flags can change until it ends.
#[derive(Debug, Clone, Copy, Serialize, Deserialize, Type, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct QuestionFlag {
    pub flagged: bool,
}
