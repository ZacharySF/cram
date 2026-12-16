//! The learning type (`/api/learning*`): the catalog, the profile (turning dials, starting from a type, undoing a
//! move), the dials learning from finished tutor sessions, and the one tuning question after a tutor chat. The
//! profile lives in `account.learning_json`, on this computer only. Every change says `LearningChanged` and closes
//! idle teaching chats, so their next turn resumes with the new `{{learner}}` section of the system prompt. The logic
//! is `cram_core::learning`.

use contract::*;
use cram_core::Ms;
use cram_core::learning::sessions::{self, Session};
use cram_core::learning::{self as core, By};

use crate::agent::chat;
use crate::app::{AppRef, now_ms};
use crate::db;
use crate::error::{ApiErr, ApiResult};

/// A tutor chat counts as a finished session once it has been quiet this long (or its lesson plan is done).
const QUIET: Ms = 20 * 60 * 1000;

/// The profile, after the dials learned from any tutor session finished since the last look.
pub async fn profile(app: &AppRef) -> ApiResult<Option<LearningProfile>> {
    let (p, moved) = app
        .db
        .call(|c| {
            let moved = learn_in(c, None, now_ms())?;
            Ok((db::learning(c)?, moved))
        })
        .await?;
    if moved {
        changed(app).await;
    }
    Ok(p)
}

/// The chat's lesson plan has every step taught.
fn outline_done(messages: &[ChatMessage]) -> bool {
    messages
        .iter()
        .rev()
        .find_map(|m| m.outline.as_ref())
        .is_some_and(|o| !o.steps.is_empty() && usize::from(o.current) >= o.steps.len())
}

/// One pass of the dials learning from tutor sessions (`cram_core::learning::sessions`), for a learner with a
/// profile: every tutor chat touched since the profile was made and not looked at since, once finished (its plan
/// done, or quiet for `QUIET`; `only` names a chat whose lesson just finished on screen and reads just that one).
/// Each reads only its messages after the last pass that had enough to say; thin evidence waits for more. Whether a
/// dial moved.
fn learn_in(c: &rusqlite::Connection, only: Option<&str>, at: Ms) -> ApiResult<bool> {
    let Some(mut p) = db::learning(c)? else { return Ok(false) };
    let rows = match only {
        Some(id) => vec![db::chat(c, id)?],
        None => db::tutor_chats_to_learn(c, p.since)?,
    };
    let mut moved = false;
    for row in rows {
        let chat = &row.chat;
        if chat.role != ChatRole::Tutor || chat.status == ChatStatus::Working {
            continue;
        }
        let all = db::messages(c, &chat.id)?;
        if only.is_none() && !outline_done(&all) && at.saturating_sub(chat.updated_at) < QUIET {
            continue;
        }
        let (through, _) = db::learning_session(c, &chat.id)?.unwrap_or((0, 0));
        let after = through.max(p.since);
        let new: Vec<ChatMessage> = all.into_iter().filter(|m| m.at > after).collect();
        let s = Session {
            chat_id: &chat.id,
            title: &chat.title,
            messages: &new,
            whys: db::why_branches(c, &chat.id, after)?,
        };
        let said = !sessions::signals(&s).is_empty();
        moved |= !sessions::learn(&mut p, &s, at).is_empty();
        let through = if said { new.last().map_or(through, |m| m.at) } else { through };
        db::set_learning_session(c, &chat.id, through, at)?;
    }
    if moved {
        db::set_learning(c, &p)?;
    }
    Ok(moved)
}

/// Turns dials (one move each, with `why`), loads a named type's dials, or undoes a move. The first change makes the
/// profile, every dial in the middle; the promises are written again from the dials every time.
pub async fn patch(app: &AppRef, body: LearningPatch) -> ApiResult<LearningProfile> {
    if let Some(d) = &body.dials
        && core::DIALS.iter().any(|id| core::get(d, *id) > 100)
    {
        return Err(ApiErr::bad("A dial goes from 0 to 100."));
    }
    let p = app
        .db
        .call(move |c| {
            let at = now_ms();
            let mut p = db::learning(c)?.unwrap_or_else(|| core::neutral(at));
            if let Some(t) = &body.preset {
                core::preset(&mut p, t, at).map_err(ApiErr::bad)?;
            }
            if let Some(d) = body.dials {
                let why = if body.why.trim().is_empty() { "Turned by hand" } else { body.why.trim() };
                core::turn(&mut p, d, By::hand(why), at);
            }
            if let Some(id) = &body.undo {
                core::undo(&mut p, id, at).map_err(ApiErr::conflict)?;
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
/// chat (stored, so it stays the same); `None` once answered, or when the chat shows nothing to ask about. Asked when
/// the lesson finishes on screen, so the dials learn from the session first.
pub async fn tune_question(app: &AppRef, chat_id: Id) -> ApiResult<Option<TuneQuestion>> {
    let (q, moved) = app
        .db
        .call(move |c| {
            let row = db::chat(c, &chat_id)?;
            if row.chat.role != ChatRole::Tutor {
                return Ok((None, false));
            }
            let moved = learn_in(c, Some(&chat_id), now_ms())?;
            if let Some((q, answered)) = db::tune(c, &chat_id)? {
                return Ok(((!answered).then_some(q), moved));
            }
            let Some(q) = core::tune_question(&chat_id, &db::messages(c, &chat_id)?) else { return Ok((None, moved)) };
            db::insert_tune(c, &chat_id, &q, now_ms())?;
            Ok((Some(q), moved))
        })
        .await?;
    if moved {
        changed(app).await;
    }
    Ok(q)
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
            let moved =
                core::apply_tune(&mut p, &q, choice, (&body.chat_id, &row.chat.title), at).map_err(ApiErr::bad)?;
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
