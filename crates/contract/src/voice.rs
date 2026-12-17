//! The textbook voice (docs/voice.md): one book per course, sampled into a short card (its symbols, how its worked
//! examples are laid out, its tone, its names for rules) that the tutor, the notes writer and the quiz writers follow,
//! each behind its own switch. Local, never shared.

use serde::{Deserialize, Serialize};
use specta::Type;

use crate::{Id, Ms, Num};

#[derive(Debug, Clone, Copy, Serialize, Deserialize, Type, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub enum VoiceStatus {
    /// No book's voice is on.
    Off,
    /// The card is being written from the book's sample pages.
    Writing,
    Ready,
    /// The last write failed (`error`); a card written before stays.
    Failed,
}

/// A course's voice card (`GET /courses/:id/voice`).
#[derive(Debug, Clone, Serialize, Deserialize, Type, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct CourseVoice {
    pub course_id: Id,
    /// The book the card comes from; `None` when Voice is off.
    pub source_id: Option<Id>,
    /// Its name; '' when off.
    pub source_name: String,
    pub status: VoiceStatus,
    /// The card, plain text, as written or as the learner edited it; '' until the first one lands.
    pub card: String,
    /// Why the last write failed; '' otherwise.
    pub error: String,
    /// The pages the writer read: "pp. 3, 45–46, 112"; '' before a card is written.
    pub read: String,
    /// Where the card is followed: tutor chats, the notes writer, the quiz and question writers.
    pub tutor: bool,
    pub notes: bool,
    pub quizzes: bool,
    /// When the write running now (or the last one) started.
    #[specta(type = Option<Num>)]
    pub started_at: Option<Ms>,
    /// When `card` was written.
    #[specta(type = Option<Num>)]
    pub written_at: Option<Ms>,
    /// The course's sources that can lend their voice: PDF books of 100 pages or more (by their page map) that aren't
    /// a syllabus or a past exam.
    pub books: Vec<Id>,
}

/// `POST /courses/:id/voice`: turn Voice on from this book (a PDF source of the course), or rewrite its card. Another
/// book's card is replaced.
#[derive(Debug, Clone, Serialize, Deserialize, Type, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct VoiceStart {
    pub source_id: Id,
}

/// `PATCH /courses/:id/voice`: the learner's edit of the card, or a switch. A field left out stays as it was.
#[derive(Debug, Clone, Default, Serialize, Deserialize, Type, PartialEq)]
#[serde(rename_all = "camelCase", default)]
pub struct VoicePatch {
    #[specta(optional)]
    pub card: Option<String>,
    #[specta(optional)]
    pub tutor: Option<bool>,
    #[specta(optional)]
    pub notes: Option<bool>,
    #[specta(optional)]
    pub quizzes: Option<bool>,
}
