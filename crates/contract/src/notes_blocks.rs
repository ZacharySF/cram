//! What the interactive notes blocks ask the server (docs/notes.md § Forms): a cited page's text for page peek, and
//! an explain-it-back answer checked against its key points.

use serde::{Deserialize, Serialize};
use specta::Type;

use crate::Id;

/// `GET /api/sources/{id}/pages/{n}`: one PDF page's text, as CRAM extracted it for the book's page map.
#[derive(Debug, Clone, Serialize, Deserialize, Type, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct SourcePage {
    pub source_id: Id,
    /// The book's name.
    pub name: String,
    /// The 1-based PDF page.
    pub page: u32,
    /// The book's PDF pages.
    pub pages: u32,
    /// The page as the book prints it ("209", "xii"), when it shows one.
    pub label: Option<String>,
    pub text: String,
}

/// `POST /api/units/{id}/notes/explain`: an explain-it-back block and the learner's answer to it.
#[derive(Debug, Clone, Serialize, Deserialize, Type, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct ExplainInput {
    pub prompt: String,
    /// The key points a good answer has, as the block lists them.
    pub points: Vec<String>,
    pub answer: String,
}

/// Which key points the answer covered.
#[derive(Debug, Clone, Serialize, Deserialize, Type, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct ExplainResult {
    /// One per key point, in the block's order: the answer says it.
    pub covered: Vec<bool>,
    /// One sentence for the learner: the most important thing missing or wrong (empty when nothing is).
    pub feedback: String,
}
