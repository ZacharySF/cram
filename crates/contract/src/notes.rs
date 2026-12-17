//! A unit's notes (docs/notes.md): written once from every page the unit cites, checked, and shown on the unit page as
//! Detailed, Summary or Interactive.

use serde::{Deserialize, Serialize};
use specta::Type;

use crate::{Id, Ms, Num, ProgressLine};

#[derive(Debug, Clone, Copy, Serialize, Deserialize, Type, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub enum NotesStatus {
    /// Never written.
    Missing,
    /// The writer is at work; `progress` says what it is doing.
    Writing,
    Ready,
    /// The last write failed (`error`); notes written before stay.
    Failed,
}

/// What the checker found in the notes as stored: goals covered, quotes found on their pages, and what it still
/// found wrong after the writer's one fix.
#[derive(Debug, Clone, Serialize, Deserialize, Type, PartialEq, Eq, Default)]
#[serde(rename_all = "camelCase")]
pub struct NotesCheck {
    /// The unit's goals when the notes were written.
    pub goals: Vec<String>,
    /// The 1-based goals with a part.
    pub covered: Vec<u32>,
    /// Quotes checked against the page they cite, and how many were there.
    pub quotes: u32,
    pub quotes_found: u32,
    /// What was still wrong after the fix, one line each.
    pub misses: Vec<String>,
    /// The pages the writer was given, per book: "Stewart-Calculus.pdf pp. 208–215".
    pub read: Vec<String>,
    /// Why quotes could not be checked against pages ('' when they could): a scan, a book without page numbers, no
    /// PDF tools on this computer.
    pub unchecked: String,
}

/// A unit's notes (`GET /units/:id/notes`; `POST` writes them).
#[derive(Debug, Clone, Serialize, Deserialize, Type, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct UnitNotes {
    pub unit_id: Id,
    pub status: NotesStatus,
    /// The Detailed notes in the block grammar (docs/notes.md); Interactive is these with reveals. '' when none.
    pub detailed: String,
    /// The Detailed notes shortened, same grammar; '' when none.
    pub summary: String,
    /// The checker's report on `detailed`.
    pub check: Option<NotesCheck>,
    /// Why the last write failed; '' otherwise.
    pub error: String,
    /// The writer's lines while it writes (and after it failed, until CRAM restarts).
    pub progress: Vec<ProgressLine>,
    /// When the write running now (or the last one) started.
    #[specta(type = Option<Num>)]
    pub started_at: Option<Ms>,
    /// When `detailed` was written.
    #[specta(type = Option<Num>)]
    pub written_at: Option<Ms>,
}
