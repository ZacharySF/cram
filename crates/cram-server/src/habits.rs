//! Tutor habits on the server (docs/architecture.md § "Tutor habits"): mistake memory kept from first-try misses
//! (`/api/units/:id/mistakes`, `/api/mistakes/:id`), the one surprise question a tutor chat may ask from an older
//! unit, and what a tutor chat starts from ([`session`]). The switches and the logic are `cram_core::habits`; the
//! switches said in the prompt are part of `{{learner}}` (`cram_core::learning::learner_block`).

#[cfg(test)]
mod tests;

use axum::extract::{Path, State};
use axum::http::StatusCode;
use axum::routing::{delete, get};
use axum::{Json, Router};
use contract::*;
use cram_core::habits::{self as core, Session, Studied};
use cram_core::levels::TOP;
use rusqlite::{Connection, OptionalExtension, params};

use crate::app::{AppRef, clock, new_id, now_ms};
use crate::db::{self, ChatRow};
use crate::error::{ApiErr, ApiResult};

// ───────────────────────────── mistake memory ─────────────────────────────

/// A first-try miss (`try_id`, on `unit_id`) goes into the unit's mistake memory while that habit is on; the unit
/// keeps its newest `MAX_MISTAKES`. `said` is their answer as stored, `feedback` the grader's ("" when none).
pub fn note_miss(
    c: &Connection,
    unit_id: &str,
    try_id: &str,
    base: &Question,
    said: &str,
    feedback: &str,
) -> ApiResult<()> {
    if !core::on(db::learning(c)?.as_ref(), Habit::MistakeMemory) {
        return Ok(());
    }
    let m = core::remember(base, said, feedback);
    c.execute(
        "INSERT OR IGNORE INTO mistake_notes (id, unit_id, try_id, prompt, said, right, why, at) \
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)",
        params![new_id(), unit_id, try_id, m.prompt, m.said, m.right, m.why, now_ms()],
    )?;
    c.execute(
        "DELETE FROM mistake_notes WHERE unit_id = ?1 AND id NOT IN \
         (SELECT id FROM mistake_notes WHERE unit_id = ?1 ORDER BY at DESC, rowid DESC LIMIT ?2)",
        params![unit_id, core::MAX_MISTAKES],
    )?;
    Ok(())
}

/// The miss `try_id` was fixed by a twin answered right: it leaves mistake memory.
pub fn fixed(c: &Connection, try_id: &str) -> ApiResult<()> {
    c.execute("DELETE FROM mistake_notes WHERE try_id = ?1", [try_id])?;
    Ok(())
}

/// A unit's remembered misses, newest first.
pub fn mistakes(c: &Connection, unit_id: &str) -> ApiResult<Vec<MistakeNote>> {
    let mut stmt = c.prepare_cached(
        "SELECT id, unit_id, prompt, said, right, why, at FROM mistake_notes WHERE unit_id = ?1 \
         ORDER BY at DESC, rowid DESC",
    )?;
    let rows = stmt.query_map([unit_id], |r| {
        Ok(MistakeNote {
            id: r.get(0)?,
            unit_id: r.get(1)?,
            prompt: r.get(2)?,
            said: r.get(3)?,
            right: r.get(4)?,
            why: r.get(5)?,
            at: r.get(6)?,
        })
    })?;
    Ok(rows.collect::<rusqlite::Result<_>>()?)
}

// ───────────────────────────── surprise review ─────────────────────────────

/// The card `widget_id` is the chat's surprise question on `unit_id`: its answer counts on that unit.
pub fn begin_surprise(c: &Connection, widget_id: &str, chat_id: &str, unit_id: &str) -> ApiResult<()> {
    c.execute(
        "INSERT OR IGNORE INTO surprise_reviews (widget_id, chat_id, unit_id, at) VALUES (?1, ?2, ?3, ?4)",
        params![widget_id, chat_id, unit_id, now_ms()],
    )?;
    Ok(())
}

/// The older unit a chat question card was the surprise question on, if it was one.
pub fn surprise_unit(c: &Connection, widget_id: &str) -> ApiResult<Option<Id>> {
    Ok(c.query_row("SELECT unit_id FROM surprise_reviews WHERE widget_id = ?1", [widget_id], |r| r.get(0))
        .optional()?)
}

// ───────────────────────────── what a tutor chat starts from ─────────────────────────────

/// What a tutor chat is told when its process starts (appended to its system prompt), and the unit of the surprise
/// question it may ask.
#[derive(Debug, Default)]
pub struct Start {
    pub block: String,
    pub surprise: Option<Id>,
}

/// For a tutor chat (not one set to just answer), each part while its habit is on: mistake memory of the chat's
/// units, Level 5 for those at the top level or mastered, and the surprise review (`core::surprise` over the
/// course's units in order, at most one a day per chat).
pub fn session(
    c: &Connection,
    row: &ChatRow,
    course: &Course,
    units: &[Unit],
    profile: Option<&LearningProfile>,
) -> ApiResult<Start> {
    let recipe = profile.map_or_else(RecipeId::default, |p| p.recipe);
    let style = row.chat.style.unwrap_or_else(|| cram_core::learning::recipe_def(recipe).style);
    if row.chat.role != ChatRole::Tutor || style == ChatStyle::Answer {
        return Ok(Start::default());
    }
    let on = |h| core::on(profile, h);
    let mine: Vec<&Unit> = row.chat.unit_ids.iter().filter_map(|id| units.iter().find(|u| &u.id == id)).collect();
    let memory: Vec<(&str, Vec<MistakeNote>)> = if on(Habit::MistakeMemory) {
        mine.iter().map(|u| Ok((u.title.as_str(), mistakes(c, &u.id)?))).collect::<ApiResult<_>>()?
    } else {
        Vec::new()
    };
    let mut teach_back = Vec::new();
    if on(Habit::TeachBack) {
        for u in &mine {
            let level: Option<u8> =
                c.query_row("SELECT level FROM unit_levels WHERE unit_id = ?1", [&u.id], |r| r.get(0)).optional()?;
            if level.is_some_and(|l| l >= TOP) || u.mastered_at.is_some() {
                teach_back.push(u.title.as_str());
            }
        }
    }
    let clk = clock();
    let mut last_tries = Vec::with_capacity(units.len());
    if on(Habit::SurpriseReview) {
        for u in units {
            let at: Option<Ms> =
                c.query_row("SELECT MAX(at) FROM level_tries WHERE unit_id = ?1", [&u.id], |r| r.get(0))?;
            last_tries.push(Studied { id: &u.id, title: &u.title, last_try: at });
        }
    }
    let had_today: bool = c.query_row(
        "SELECT EXISTS (SELECT 1 FROM surprise_reviews WHERE chat_id = ?1 AND at >= ?2)",
        params![row.chat.id, clk.start_of_day(&clk.day_of(clk.now))],
        |r| r.get(0),
    )?;
    let surprise = core::surprise(&last_tries, &row.chat.unit_ids, had_today, clk);
    let s = Session {
        mistakes: memory.iter().map(|(t, ms)| (*t, ms.as_slice())).collect(),
        surprise,
        teach_back,
        explain_back: course.settings.question_types == QuestionTypes::Mixed,
    };
    Ok(Start { block: core::session_block(&s), surprise: surprise.map(|s| s.unit.id.to_owned()) })
}

// ───────────────────────────── the API ─────────────────────────────

pub fn routes() -> Router<AppRef> {
    Router::new()
        .route("/units/{id}/mistakes", get(unit_mistakes))
        .route("/mistakes/{id}", delete(forget))
}

async fn unit_mistakes(State(app): State<AppRef>, Path(id): Path<String>) -> ApiResult<Json<Vec<MistakeNote>>> {
    Ok(Json(
        app.db
            .call(move |c| {
                db::unit(c, &id)?;
                mistakes(c, &id)
            })
            .await?,
    ))
}

/// Deletes a remembered mistake (a wrong note shouldn't stick).
async fn forget(State(app): State<AppRef>, Path(id): Path<String>) -> ApiResult<StatusCode> {
    let gone = app.db.call(move |c| Ok(c.execute("DELETE FROM mistake_notes WHERE id = ?1", [&id])?)).await?;
    if gone == 0 {
        return Err(ApiErr::not_found("Mistake"));
    }
    Ok(StatusCode::NO_CONTENT)
}
