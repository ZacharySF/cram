//! The learning type (`/api/learning*`): the catalog, the lab's pairs from a course, finishing the lab, turning dials,
//! and the one tuning question after a tutor chat. The profile lives in `account.learning_json`, on this computer
//! only. Every change says `LearningChanged` and closes idle teaching chats, so their next turn resumes with the new
//! `{{learner}}` section of the system prompt. The logic is `cram_core::learning`.

use contract::*;
use cram_core::learning::{self as core, CourseContent};

use crate::agent::chat;
use crate::app::{AppRef, now_ms};
use crate::db;
use crate::error::{ApiErr, ApiResult};

pub async fn profile(app: &AppRef) -> ApiResult<Option<LearningProfile>> {
    app.db.call(|c| db::learning(c)).await
}

/// The course's units, cards, map and taught lessons, and the lab's eight pairs told from them.
pub async fn lab_pairs(app: &AppRef, course_id: Id) -> ApiResult<Vec<LabPair>> {
    app.db.call(move |c| pairs_in(c, &course_id)).await
}

fn pairs_in(c: &rusqlite::Connection, course_id: &str) -> ApiResult<Vec<LabPair>> {
    db::course(c, course_id)?;
    let units = db::units(c, course_id)?;
    let prereqs = db::prereqs(c, course_id)?;
    let cards = db::cards(c, course_id)?;
    let lessons = db::course_lessons(c, course_id)?;
    let content = CourseContent { units: &units, prereqs: &prereqs, cards: &cards, lessons: &lessons };
    let pairs = core::pairs(&content).map_err(ApiErr::conflict)?;
    Ok(pairs)
}

/// Scores the lab's answers into the learner's own profile, its promises worded with the units the pairs drew on.
pub async fn finish(app: &AppRef, body: LabFinish) -> ApiResult<LearningProfile> {
    if body.answers.is_empty() {
        return Err(ApiErr::bad("Answer at least one pair first."));
    }
    let p = app
        .db
        .call(move |c| {
            let pairs = pairs_in(c, &body.course_id)?;
            let units = db::units(c, &body.course_id)?;
            let mut titles: Vec<&str> = Vec::new();
            for id in pairs.iter().filter_map(|p| p.unit_id.as_deref()) {
                if let Some(u) = units.iter().find(|u| u.id == id)
                    && !titles.contains(&u.title.as_str())
                {
                    titles.push(&u.title);
                }
            }
            let p = core::from_lab(&body.course_id, body.answers, &titles, now_ms());
            db::set_learning(c, &p)?;
            Ok(p)
        })
        .await?;
    changed(app).await;
    Ok(p)
}

/// Turns dials (one move each, with `why`), replaces the promises, or skips the lab. Works before the lab too: the
/// profile then starts with every dial in the middle.
pub async fn patch(app: &AppRef, body: LearningPatch) -> ApiResult<LearningProfile> {
    if let Some(d) = &body.dials
        && core::DIALS.iter().any(|id| core::get(d, *id) > 100)
    {
        return Err(ApiErr::bad("A dial goes from 0 to 100."));
    }
    if body.promises.as_ref().is_some_and(|ps| ps.iter().any(|p| p.text.trim().is_empty())) {
        return Err(ApiErr::bad("A promise can’t be empty."));
    }
    let p = app
        .db
        .call(move |c| {
            let at = now_ms();
            let mut p = db::learning(c)?.unwrap_or_else(|| core::neutral(at));
            if let Some(d) = body.dials {
                let why = if body.why.trim().is_empty() { "Turned by hand" } else { body.why.trim() };
                core::turn(&mut p, d, why, at);
            }
            if let Some(ps) = body.promises {
                p.promises = ps.into_iter().map(|x| Promise { text: x.text.trim().to_owned(), ..x }).collect();
            }
            if let Some(s) = body.skipped {
                p.skipped = s;
            }
            p.updated_at = at;
            db::set_learning(c, &p)?;
            Ok(p)
        })
        .await?;
    changed(app).await;
    Ok(p)
}

/// The one tuning question after a tutor chat: the one already asked until it is answered, else one chosen from the
/// chat (stored, so it stays the same); `None` once answered, or when the chat shows nothing to ask about.
pub async fn tune_question(app: &AppRef, chat_id: Id) -> ApiResult<Option<TuneQuestion>> {
    app.db
        .call(move |c| {
            let row = db::chat(c, &chat_id)?;
            if let Some((q, answered)) = db::tune(c, &chat_id)? {
                return Ok((!answered).then_some(q));
            }
            if row.chat.role != ChatRole::Tutor {
                return Ok(None);
            }
            let Some(q) = core::tune_question(&chat_id, &db::messages(c, &chat_id)?) else { return Ok(None) };
            db::insert_tune(c, &chat_id, &q, now_ms())?;
            Ok(Some(q))
        })
        .await
}

/// The learner's answer to the tuning question: turns its dial (or leaves it), and the question is done.
pub async fn answer_tune(app: &AppRef, body: TuneAnswer) -> ApiResult<TuneResult> {
    let r = app
        .db
        .call(move |c| {
            let row = db::chat(c, &body.chat_id)?;
            let Some((q, answered)) = db::tune(c, &body.chat_id)? else {
                return Err(ApiErr::conflict("No question was asked after this chat."));
            };
            if answered {
                return Err(ApiErr::conflict("That question was already answered."));
            }
            if q.id != body.id {
                return Err(ApiErr::conflict("That isn’t the question asked after this chat."));
            }
            let at = now_ms();
            let mut p = db::learning(c)?.unwrap_or_else(|| core::neutral(at));
            let choice = usize::try_from(body.choice).unwrap_or(usize::MAX);
            let moved = core::apply_tune(&mut p, &q, choice, &row.chat.title, at).map_err(ApiErr::bad)?;
            p.updated_at = at;
            db::set_learning(c, &p)?;
            db::answer_tune(c, &body.chat_id, at)?;
            Ok(TuneResult { profile: p, moved })
        })
        .await?;
    changed(app).await;
    Ok(r)
}

async fn changed(app: &AppRef) {
    app.emit(Event::LearningChanged);
    chat::learner_changed(app).await;
}

#[cfg(test)]
mod tests;
