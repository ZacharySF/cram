//! The checked bank's spares and the tutor's `new_question` (docs/levels.md § New one like this). Spares are checked
//! questions made ahead, one at a time in the background, so "New one like this" and "Harder one" are instant: each
//! unit being studied (`cram_core::bank::active`; at most [`SPARE_UNITS`] of them, the ones touched most recently)
//! keeps 2 at its working step and 1 at the step above. Taking one starts its refill. The tutor asks the same checked
//! questions as chat question cards with `new_question`.

use contract::*;
use cram_core::bank;
use cram_core::levels as rule;
use rusqlite::{Connection, OptionalExtension, params};
use serde::Deserialize;
use serde_json::{Value, json};

use super::maker::{self, AgentHands};
use super::{READY, brief, seen, standing, taught_at, widget_question};
use crate::agent::tools::args;
use crate::app::{AppRef, new_id};
use crate::db;
use crate::error::{ApiErr, ApiResult};

/// At most this many units keep spares at once (the ones touched most recently), so spares never cost more than a
/// few questions' worth of the learner's agent usage.
pub const SPARE_UNITS: usize = 3;
/// A step whose spare could not be made waits this long before CRAM tries it again.
const RETRY_AFTER: Ms = 24 * 60 * 60 * 1000;
/// A spare that could not be made (its step waits [`RETRY_AFTER`]).
const DROPPED: &str = "dropped";
/// The kind spares are made in: the one every course allows, every chat choice card shows, and most quiz questions are.
const SPARE_KIND: QuestionKind = QuestionKind::Mcq;

/// When the unit was last touched: its latest first try or tutor teaching.
fn last_touch(c: &Connection, unit_id: &str) -> ApiResult<Option<Ms>> {
    let tried: Option<Ms> =
        c.query_row("SELECT MAX(at) FROM level_tries WHERE unit_id = ?1", [unit_id], |r| r.get(0))?;
    Ok(tried.max(taught_at(c, unit_id)?))
}

/// Ready spares per step.
fn stock(c: &Connection, unit_id: &str) -> ApiResult<Vec<(u8, usize)>> {
    let mut stmt = c.prepare_cached(
        "SELECT level, COUNT(*) FROM level_spares WHERE unit_id = ?1 AND status = 'ready' GROUP BY level",
    )?;
    let rows = stmt.query_map([unit_id], |r| Ok((r.get(0)?, r.get(1)?)))?;
    Ok(rows.collect::<rusqlite::Result<_>>()?)
}

/// Steps whose spare failed since `since`.
fn blocked(c: &Connection, unit_id: &str, since: Ms) -> ApiResult<Vec<u8>> {
    let mut stmt = c.prepare_cached(
        "SELECT DISTINCT level FROM level_spares WHERE unit_id = ?1 AND status = 'dropped' AND created_at >= ?2",
    )?;
    let rows = stmt.query_map(params![unit_id, since], |r| r.get(0))?;
    Ok(rows.collect::<rusqlite::Result<_>>()?)
}

/// The next spare to make, as (unit, step, course): the first gap in the pools of the units that keep spares, the
/// most recently touched unit first. `None` when every pool is full (or waiting after a failure).
pub(super) fn next_spare(c: &Connection, now: Ms) -> ApiResult<Option<(Id, u8, Id)>> {
    let ids: Vec<Id> = c
        .prepare_cached("SELECT id FROM units WHERE started_at IS NOT NULL AND mastered_at IS NULL AND tested_out = 0")?
        .query_map([], |r| r.get(0))?
        .collect::<rusqlite::Result<_>>()?;
    let mut studied: Vec<(Ms, Unit)> = Vec::new();
    for id in ids {
        let unit = db::unit(c, &id)?;
        let touch = last_touch(c, &id)?;
        if let Some(at) = touch.filter(|_| bank::active(&unit, touch, now)) {
            studied.push((at, unit));
        }
    }
    studied.sort_by(|a, b| b.0.cmp(&a.0).then_with(|| a.1.id.cmp(&b.1.id)));
    for (_, unit) in studied.into_iter().take(SPARE_UNITS) {
        let level = standing(c, &unit.id)?.level;
        if let Some(step) = bank::next_spare(level, &stock(c, &unit.id)?, &blocked(c, &unit.id, now - RETRY_AFTER)?) {
            return Ok(Some((unit.id, step, unit.course_id)));
        }
    }
    Ok(None)
}

/// Keeps a made spare, or records that none could be made at that step.
pub(super) fn store_spare(c: &Connection, unit_id: &str, level: u8, made: Result<Question, String>) -> ApiResult<()> {
    let (json, status, error) = match made {
        Ok(q) => (Some(serde_json::to_string(&q).unwrap_or_default()), READY, String::new()),
        Err(e) => (None, DROPPED, e),
    };
    c.execute(
        "INSERT INTO level_spares (id, unit_id, level, question_json, status, error, created_at) \
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)",
        params![new_id(), unit_id, level, json, status, error, crate::app::now_ms()],
    )?;
    Ok(())
}

/// Takes the oldest ready spare on the unit at `level` of one of `kinds`. A spare the learner has seen since it was
/// made (a quiz asked the same) is thrown away instead.
pub(super) fn take_spare(
    c: &Connection,
    unit_id: &str,
    level: u8,
    kinds: &[QuestionKind],
) -> ApiResult<Option<Question>> {
    let seen = seen(c, unit_id)?;
    let rows: Vec<(Id, String)> = c
        .prepare_cached(
            "SELECT id, question_json FROM level_spares WHERE unit_id = ?1 AND level = ?2 AND status = 'ready' \
             ORDER BY created_at, rowid",
        )?
        .query_map(params![unit_id, level], |r| Ok((r.get(0)?, r.get(1)?)))?
        .collect::<rusqlite::Result<_>>()?;
    for (id, json) in rows {
        let Ok(q) = serde_json::from_str::<Question>(&json) else {
            c.execute("DELETE FROM level_spares WHERE id = ?1", [&id])?;
            continue;
        };
        if !kinds.contains(&q.kind) {
            continue;
        }
        c.execute("DELETE FROM level_spares WHERE id = ?1", [&id])?;
        if !rule::repeats(&q.prompt, &seen) {
            return Ok(Some(q));
        }
    }
    Ok(None)
}

/// The seen-list keys of the unit's waiting spares: a new question must not repeat one of them either.
pub(super) fn spare_keys(c: &Connection, unit_id: &str) -> ApiResult<Vec<String>> {
    let rows: Vec<String> = c
        .prepare_cached("SELECT question_json FROM level_spares WHERE unit_id = ?1 AND status = 'ready'")?
        .query_map([unit_id], |r| r.get(0))?
        .collect::<rusqlite::Result<_>>()?;
    Ok(rows
        .iter()
        .filter_map(|j| serde_json::from_str::<Question>(j).ok())
        .map(|q| rule::seen_key(&q.prompt))
        .collect())
}

/// Makes one spare (fresh on the unit, multiple choice, at `level`) and keeps it, or notes the failure.
pub(super) async fn make_spare(app: &AppRef, unit_id: Id, level: u8, course_id: &str) {
    let uid = unit_id.clone();
    let made = match app.db.call(move |c| brief(c, &uid, None, level, LikeWay::Same, vec![SPARE_KIND])).await {
        Ok(brief) => {
            let mut hands = AgentHands::new(app, course_id, |line: &str| tracing::debug!("spare: {line}"));
            maker::make(&mut hands, &brief).await
        }
        Err(e) => Err(e.message),
    };
    if let Err(e) = app.db.call(move |c| store_spare(c, &unit_id, level, made)).await {
        tracing::warn!("levels: a spare was not kept: {e}");
    }
}

// ───────────────────────────── the tutor's new_question ─────────────────────────────

/// The tutor's `new_question` tool.
pub fn tool_spec(name: &str) -> Option<(&'static str, Value)> {
    (name == "new_question").then(|| {
        (
            "Ask the learner a new checked question on a unit, as a question card, and wait for their answer. CRAM \
             makes it like the last question you asked here (or fresh on the unit), a second AI solves it blind and \
             must agree, and it is new to them; it counts toward the unit's level. It asks the unit's current step, \
             or the next one with `harder`. Instant when one is ready, else a minute or two. Returns what \
             ask_learner returns. Refused while you owe them teaching.",
            json!({
                "type": "object",
                "properties": {
                    "unitId": { "type": "string", "description": "Unit id (or exact title)." },
                    "harder": { "type": "boolean", "description": "One step above the unit's current step." }
                },
                "required": ["unitId"]
            }),
        )
    })
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct NewQuestionArg {
    unit_id: String,
    #[serde(default)]
    harder: bool,
}

/// The chat's latest question card with a key, as a question on `unit_id`: what the tutor's new one is made like.
fn last_card(c: &Connection, chat_id: &str, unit_id: &str) -> ApiResult<Option<Question>> {
    let id: Option<Id> = c
        .query_row(
            "SELECT widget_id FROM chat_messages WHERE chat_id = ?1 AND widget_id IS NOT NULL AND widget_key != '' \
             ORDER BY seq DESC LIMIT 1",
            [chat_id],
            |r| r.get(0),
        )
        .optional()?;
    let Some(id) = id else { return Ok(None) };
    let Some(w) = db::message_by_widget(c, &id)?.widget else { return Ok(None) };
    Ok(db::widget_key(c, &id)?.map(|(key, why)| widget_question(&w, &key, &why, unit_id)))
}

/// `new_question` in a chat: a checked question on the unit asked as a card (a spare at once, else made now).
/// Answers the card's widget id, which the chat then waits on like an `ask_learner` card.
pub async fn tutor_question(app: &AppRef, chat_id: &str, course_id: &str, v: Value) -> Result<Id, String> {
    let a: NewQuestionArg = args("new_question", v)?;
    let way = if a.harder { LikeWay::Harder } else { LikeWay::Same };
    let (cid, chid) = (course_id.to_owned(), chat_id.to_owned());
    let (brief, kind) = app
        .db
        .call(move |c| {
            let units = db::units(c, &cid)?;
            let key = a.unit_id.trim();
            let unit = units.iter().find(|u| u.id == key || u.title.eq_ignore_ascii_case(key)).ok_or_else(|| {
                ApiErr::bad(format!("No unit “{key}” in this course. Call course_overview for the unit ids."))
            })?;
            let base = last_card(c, &chid, &unit.id)?;
            let mixed = db::course(c, &cid)?.settings.question_types == QuestionTypes::Mixed;
            let typed = mixed && base.as_ref().is_some_and(|b| b.kind != QuestionKind::Mcq);
            let kinds = if typed { vec![QuestionKind::Short, QuestionKind::Numeric] } else { vec![QuestionKind::Mcq] };
            let at = (standing(c, &unit.id)?.level + 1).min(rule::TOP);
            let level = bank::level_for(way, at);
            Ok((
                brief(c, &unit.id, base, level, way, kinds)?,
                if typed { WidgetKind::Text } else { WidgetKind::Choice },
            ))
        })
        .await
        .map_err(|e| e.message)?;
    let card = super::ask_card(app, chat_id.to_owned(), course_id.to_owned(), brief, way, kind)
        .await
        .map_err(|e| e.message)?;
    card.widget.map(|w| w.id).ok_or_else(|| "The question was not shown.".to_owned())
}
