//! What the interactive notes blocks ask the server (docs/notes.md § Forms). Page peek reads a cited page's text from
//! the book's page cache (the one the page map and the notes checker read). Explain it back has a grader
//! (`explain_grader.md`, low effort) say which of a block's key points the learner's answer covers; the block's other
//! checks (predicting output, steps in order) are judged on the page, with no AI.

use std::time::Duration;

use contract::{Effort, ExplainInput, ExplainResult, SourcePage};
use serde::Deserialize;
use serde_json::{Value, json};

use crate::agent::prompts::Prompt;
use crate::agent::tools::args;
use crate::agent::workers::{Patience, Worker};
use crate::app::AppRef;
use crate::db;
use crate::error::{ApiErr, ApiResult};
use crate::pagemap;

/// The explain grader's one tool.
pub const TOOL: &str = "submit_points";
/// The longest the learner waits for an answer to be checked.
const CHECK_TIMEOUT: Duration = Duration::from_secs(90);
/// The most key points a block may send, and the longest answer taken, in characters.
const MAX_POINTS: usize = 12;
const MAX_ANSWER: usize = 4_000;

/// The explain grader's tool, for `tools::definitions`.
pub fn tool_spec(name: &str) -> Option<(&'static str, Value)> {
    (name == TOOL).then(|| {
        (
            "Deliver which key points the learner's answer covers.",
            json!({
                "type": "object",
                "properties": {
                    "covered": {
                        "type": "array",
                        "items": { "type": "integer", "minimum": 1 },
                        "description": "The numbers of the key points the answer covers."
                    },
                    "feedback": {
                        "type": "string",
                        "description": "One sentence: the most important point missing or wrong; empty when none is."
                    }
                },
                "required": ["covered", "feedback"]
            }),
        )
    })
}

/// PDF page `page` of a source (`GET /sources/:id/pages/:n`), for page peek.
pub async fn source_page(app: &AppRef, source_id: String, page: u32) -> ApiResult<SourcePage> {
    let source = app.db.call(move |c| db::source(c, &source_id)).await?;
    if !pagemap::is_pdf(&source) {
        return Err(ApiErr::bad(format!("{} isn't a PDF, so it has no pages to show.", source.name)));
    }
    let book = pagemap::book(app, &source).await.map_err(ApiErr::unavailable)?;
    let Some(text) = book.page(page) else {
        return Err(ApiErr::new(
            axum::http::StatusCode::NOT_FOUND,
            format!("{} has {} pages; there is no page {page}.", source.name, book.map.pages),
        ));
    };
    Ok(SourcePage {
        text: text.to_owned(),
        label: book.map.label(page).map(str::to_owned),
        pages: book.map.pages,
        page,
        name: source.name,
        source_id: source.id,
    })
}

/// Checks an explain-it-back answer against its key points (`POST /units/:id/notes/explain`).
pub async fn explain(app: &AppRef, unit_id: String, input: ExplainInput) -> ApiResult<ExplainResult> {
    let answer = input.answer.trim();
    if answer.is_empty() {
        return Err(ApiErr::bad("Write your answer first."));
    }
    if answer.chars().count() > MAX_ANSWER {
        return Err(ApiErr::bad(format!("Keep it under {MAX_ANSWER} characters.")));
    }
    if input.points.is_empty() || input.points.len() > MAX_POINTS {
        return Err(ApiErr::bad(format!("An explain-it-back has 1 to {MAX_POINTS} key points.")));
    }
    let unit = app.db.call(move |c| db::unit(c, &unit_id)).await?;
    let info = app.agents.info(app).await;
    if !info.available {
        return Err(ApiErr::unavailable(format!(
            "Checking answers needs an agent, and omp is unavailable: {}",
            info.error
        )));
    }
    let points: Vec<String> =
        input.points.iter().enumerate().map(|(i, p)| format!("{}. {}", i + 1, p.trim())).collect();
    let message = format!(
        "From the unit “{}”.\n\nQuestion:\n{}\n\nKey points:\n{}\n\nLearner's answer:\n{answer}\n",
        unit.title,
        input.prompt.trim(),
        points.join("\n")
    );
    let n = input.points.len();
    let mut worker = Worker::spawn(app, &unit.course_id, Prompt::ExplainGrader, &[TOOL], Some(Effort::Low))
        .await
        .map_err(|e| ApiErr::unavailable(format!("Couldn't start the grader: {e}")))?;
    let result = worker.run(&message, TOOL, Patience::Within(CHECK_TIMEOUT), 1, |v| covered(v, n)).await;
    worker.close();
    result.map_err(|e| {
        ApiErr::new(axum::http::StatusCode::GATEWAY_TIMEOUT, format!("Your answer couldn't be checked: {e}"))
    })
}

#[derive(Deserialize)]
struct PointsArg {
    covered: Vec<u32>,
    #[serde(default)]
    feedback: String,
}

/// The grader's call as one flag per key point; a number that names no point goes back to it.
fn covered(v: Value, n: usize) -> Result<ExplainResult, String> {
    let a: PointsArg = args(TOOL, v)?;
    let mut covered = vec![false; n];
    for k in a.covered {
        let slot = usize::try_from(k).ok().and_then(|k| k.checked_sub(1)).and_then(|i| covered.get_mut(i));
        let Some(slot) = slot else {
            return Err(format!("`covered` names key point {k}; the key points are numbered 1 to {n}."));
        };
        *slot = true;
    }
    Ok(ExplainResult { covered, feedback: a.feedback.trim().to_owned() })
}

#[cfg(test)]
mod tests;
