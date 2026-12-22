//! "Change this card": the learner asks for a card to be easier, shorter, asked another way (or says what to change),
//! and the card writer, an omp worker with one host tool (`submit_card`, prompt `prompts/card_writer.md`), proposes a
//! whole new card. Nothing is saved here: the web shows the old and the new side by side, and applying the new one
//! is the ordinary `PATCH /cards/{id}`. Without omp nothing is proposed (503).

use std::sync::LazyLock;
use std::time::Duration;

use contract::{CardDraft, CardKind, Effort};
use serde::Deserialize;
use serde_json::Value;
use tokio::sync::Semaphore;

use crate::agent::prompts::Prompt;
use crate::agent::tools::args;
use crate::agent::workers::{Patience, Worker};
use crate::app::AppRef;
use crate::db;
use crate::error::{ApiErr, ApiResult};

pub const TOOL: &str = "submit_card";
/// Someone is waiting with the sheet open; a card writer may read a source section first.
const TIMEOUT: Duration = Duration::from_secs(180);
/// A sentence or two; more is a new card, which belongs in the editor.
const MAX_ASK: usize = 1000;
/// Any one field of the new card.
const MAX_FIELD: usize = 8000;
/// Card writers running at once; the sheet asks one at a time, so more is a stuck tab or a loop.
static RUNNING: LazyLock<Semaphore> = LazyLock::new(|| Semaphore::new(2));

/// A new version of card `card_id` changed as `ask` says, not saved.
pub async fn rewrite(app: &AppRef, card_id: &str, ask: &str) -> ApiResult<CardDraft> {
    let ask = ask.trim();
    if ask.is_empty() {
        return Err(ApiErr::bad("Say what to change about the card."));
    }
    if ask.chars().count() > MAX_ASK {
        return Err(ApiErr::bad(
            "That's a lot to change at once. Say it in a sentence or two, or edit the card by hand.",
        ));
    }
    let id = card_id.to_owned();
    let (card, unit) = app
        .db
        .call(move |c| {
            let card = db::card(c, &id)?;
            let unit = db::unit(c, &card.unit_id)?;
            Ok((card, unit))
        })
        .await?;
    let info = app.agents.info(app).await;
    if !info.available {
        return Err(ApiErr::unavailable(format!("The agents are off, so the card can't be rewritten. {}", info.error)));
    }
    let _turn = RUNNING.acquire().await.map_err(|e| ApiErr::internal(e.to_string()))?;
    let mut worker = Worker::spawn(app, &unit.course_id, Prompt::CardWriter, &[TOOL], Some(Effort::Low))
        .await
        .map_err(|e| ApiErr::unavailable(format!("CRAM couldn't start to rewrite the card: {e}")))?;
    let old = CardDraft {
        kind: card.kind,
        front: card.front,
        back: card.back,
        explanation: card.explanation,
        hint: card.hint,
    };
    let objectives = unit.objectives.iter().map(|o| format!("- {o}")).collect::<Vec<_>>().join("\n");
    let sources = unit.source_refs.iter().map(|r| format!("- {} ({})", r.locator, r.source_id)).collect::<Vec<_>>();
    let sources = if sources.is_empty() { "none cited".to_owned() } else { sources.join("\n") };
    let message = format!(
        "Unit: {title}\nObjectives:\n{objectives}\nCited sections:\n{sources}\n\nThe card now:\n```json\n{card}\n```\n\n\
         What the learner wants changed:\n\"\"\"\n{ask}\n\"\"\"\n\nCall `{TOOL}` once with the whole new card.",
        title = unit.title,
        card = serde_json::to_string_pretty(&old).unwrap_or_default(),
    );
    let draft = worker.run(&message, TOOL, Patience::Within(TIMEOUT), 2, |v| validate(v, &old)).await;
    worker.close();
    draft.map_err(|e| ApiErr::unavailable(format!("CRAM couldn't rewrite the card just now: {e}")))
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct DraftArg {
    kind: CardKind,
    front: String,
    #[serde(default)]
    back: String,
    #[serde(default)]
    explanation: String,
    #[serde(default)]
    hint: String,
}

/// Every `{{…}}` blank in `s`, empty ones included; `None` when a `{{` is never closed.
fn blanks(s: &str) -> Option<Vec<&str>> {
    let mut out = Vec::new();
    let mut rest = s;
    while let Some(i) = rest.find("{{") {
        let after = &rest[i + 2..];
        let j = after.find("}}")?;
        out.push(after[..j].trim());
        rest = &after[j + 2..];
    }
    Some(out)
}

/// The figures were checked by the worker already; this checks the card itself.
fn validate(v: Value, old: &CardDraft) -> Result<CardDraft, String> {
    let a: DraftArg = args(TOOL, v)?;
    let d = CardDraft {
        kind: a.kind,
        front: a.front.trim().to_owned(),
        back: a.back.trim().to_owned(),
        explanation: a.explanation.trim().to_owned(),
        hint: a.hint.trim().to_owned(),
    };
    if d.front.is_empty() {
        return Err("The card needs a front.".to_owned());
    }
    if d.kind != CardKind::Cloze && d.back.is_empty() {
        return Err("The card needs a back: the answer.".to_owned());
    }
    for (name, field) in [("front", &d.front), ("back", &d.back), ("explanation", &d.explanation), ("hint", &d.hint)] {
        if field.chars().count() > MAX_FIELD {
            return Err(format!(
                "The {name} is too long for a flashcard; keep each field under {MAX_FIELD} characters."
            ));
        }
    }
    if d.kind == CardKind::Cloze {
        match blanks(&d.front) {
            None => return Err("A {{ in the front is never closed; write each blank as {{answer}}.".to_owned()),
            Some(b) if b.is_empty() => {
                return Err("A cloze card's front needs at least one blank written {{answer}}.".to_owned());
            }
            Some(b) if b.iter().any(|x| x.is_empty()) => {
                return Err("A blank is empty; write the hidden answer inside it: {{answer}}.".to_owned());
            }
            Some(_) => {}
        }
    }
    if d == *old {
        return Err("This is the card as it is now. Change it the way the learner asked.".to_owned());
    }
    Ok(d)
}

#[cfg(test)]
mod tests;
