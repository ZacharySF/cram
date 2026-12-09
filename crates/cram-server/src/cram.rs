//! Cram sessions (docs/crunch.md § 8): what Begin starts. "How long do you have right now?" sizes a timeline of
//! blocks from `cram_core::crunch::session`; it is stored so a reload resumes. Starting a Learn or once-over block
//! opens the unit's Tutor chat with the block's depth, minute budget and refreshers. Finishing a block late or early
//! re-plans the rest of the session in place.

use contract::*;
use cram_core::{crunch, plan};
use rusqlite::Connection;

use crate::agent::chat;
use crate::app::{AppRef, Snapshot, clock, new_id, now_ms};
use crate::db;
use crate::error::{ApiErr, ApiResult};

/// Longest session Begin can start: a whole day.
const MAX_MINUTES: u16 = 16 * 60;
/// A finished block re-plans the rest when the time left and the blocks left differ by at least this much.
const REPLAN_SLACK: i64 = 5;

fn changed(app: &AppRef, s: &CramSession) {
    app.emit(Event::CramChanged { course_id: s.course_id.clone(), session_id: s.id.clone() });
}

/// Blocks that teach a unit in a Tutor chat.
fn teaches(b: &CramBlock) -> bool {
    matches!(b.kind, PlanItemKind::Learn | PlanItemKind::OnceOver) && b.unit_id.is_some()
}

fn open_block(b: &CramBlock) -> bool {
    matches!(b.status, CramBlockStatus::Pending | CramBlockStatus::Active)
}

/// Fresh blocks for `minutes` from the current plan, each Learn/once-over block pointing at the unit's existing
/// Tutor chat (so it reads "continue"), units in `skip` left out.
fn blocks_for(c: &Connection, course_id: &str, minutes: u16, skip: &[Id]) -> ApiResult<Vec<CramBlock>> {
    let s = Snapshot::load(c, course_id)?;
    let overrides = db::overrides(c, course_id)?;
    let logs = db::logs(c, course_id)?;
    let clk = clock();
    let p = plan::build(&s.view(), &overrides, &logs, clk);
    let chats = db::chats(c, course_id)?;
    let mut blocks = crunch::session(&s.view(), &p, minutes, clk);
    blocks.retain(|b| b.unit_id.as_ref().is_none_or(|u| !skip.contains(u)));
    for b in blocks.iter_mut().filter(|b| teaches(b)) {
        if let Some(unit) = &b.unit_id {
            b.chat_id = chat::latest_tutor(&chats, unit).map(|c| c.id);
        }
    }
    Ok(blocks)
}

/// Ends a session: whatever is left is skipped.
fn close(s: &mut CramSession, now: Ms) {
    for b in s.blocks.iter_mut().filter(|b| open_block(b)) {
        b.status = CramBlockStatus::Skipped;
    }
    s.finished_at = Some(now);
}

pub async fn start(app: &AppRef, course_id: String, input: StartCram) -> ApiResult<CramSession> {
    if input.minutes == 0 || input.minutes > MAX_MINUTES {
        return Err(ApiErr::bad("Pick between 1 minute and 16 hours."));
    }
    let session = app
        .db
        .call(move |c| {
            db::course(c, &course_id)?;
            let blocks = blocks_for(c, &course_id, input.minutes, &[])?;
            if blocks.is_empty() {
                return Err(ApiErr::conflict("There's nothing left to study before the exam."));
            }
            let now = now_ms();
            let tx = c.transaction()?;
            // One session at a time: starting again replaces the open one.
            for mut old in db::open_crams(&tx, &course_id)? {
                close(&mut old, now);
                db::update_cram(&tx, &old)?;
            }
            let s = CramSession {
                id: new_id(),
                course_id,
                minutes: input.minutes,
                blocks,
                started_at: now,
                finished_at: None,
            };
            db::insert_cram(&tx, &s)?;
            tx.commit()?;
            Ok(s)
        })
        .await?;
    changed(app, &session);
    Ok(session)
}

/// The course's open session (resuming after a reload), if any.
pub async fn current(app: &AppRef, course_id: String) -> ApiResult<Option<CramSession>> {
    app.db
        .call(move |c| {
            db::course(c, &course_id)?;
            Ok(db::open_crams(c, &course_id)?.into_iter().next())
        })
        .await
}

fn block_mut(s: &mut CramSession, i: usize) -> ApiResult<&mut CramBlock> {
    if s.finished_at.is_some() {
        return Err(ApiErr::conflict("This session has ended."));
    }
    s.blocks.get_mut(i).ok_or_else(|| ApiErr::not_found("Block"))
}

/// The first prompt of a block's tutor chat: depth, minute budget and the prerequisites to fold in.
fn brief(block: &CramBlock, refreshers: &[String]) -> String {
    let depth =
        block.depth.unwrap_or(if block.kind == PlanItemKind::OnceOver { Depth::OnceOver } else { Depth::Condensed });
    let mut text = format!(
        "Let's begin this unit. This is a block of a cram session before the exam: teach it at `{}` depth in about {} \
         minutes, and fit your outline to that budget.",
        db::enc(&depth),
        block.minutes
    );
    if !refreshers.is_empty() {
        text.push_str(&format!(
            " I haven't learned its prerequisites {} yet: fold in a quick 2 to 5 minute refresher of just what this \
             unit needs from them before you teach it.",
            refreshers.join(", ")
        ));
    }
    text
}

/// Marks a block Active; a Learn or once-over block opens (or continues) the unit's Tutor chat.
pub async fn start_block(app: &AppRef, id: String, i: usize) -> ApiResult<CramSession> {
    let (mut session, refreshers) = app
        .db
        .call(move |c| {
            let mut s = db::cram(c, &id)?;
            let b = block_mut(&mut s, i)?.clone();
            if !open_block(&b) {
                return Err(ApiErr::conflict("This block is already over."));
            }
            let mut refreshers = Vec::new();
            if let Some(unit) = &b.unit_id {
                let snap = Snapshot::load(c, &s.course_id)?;
                let p =
                    plan::build(&snap.view(), &db::overrides(c, &s.course_id)?, &db::logs(c, &s.course_id)?, clock());
                if let Some(cov) = p.units.iter().find(|x| &x.unit_id == unit) {
                    refreshers = cov.refreshers.iter().filter_map(|r| snap.unit(r)).map(|u| u.title.clone()).collect();
                }
            }
            Ok((s, refreshers))
        })
        .await?;
    let course_id = session.course_id.clone();
    let block = block_mut(&mut session, i)?;
    if block.status == CramBlockStatus::Active && (block.chat_id.is_some() || !teaches(block)) {
        return Ok(session);
    }
    block.status = CramBlockStatus::Active;
    block.started_at.get_or_insert_with(now_ms);
    if teaches(block)
        && let Some(unit) = block.unit_id.clone()
    {
        // A once-over counts as done on later days only for a started unit.
        app.start_unit(unit.clone()).await?;
        if app.agents.info(app).await.available {
            let chat = chat::for_block(app, &course_id, &unit, brief(block, &refreshers)).await?;
            block.chat_id = Some(chat.id);
        }
    }
    let s = session.clone();
    app.db.call(move |c| db::update_cram(c, &s)).await?;
    changed(app, &session);
    Ok(session)
}

/// Done or skipped. A done block re-plans the rest when the time left no longer matches the blocks left: an
/// overrun drops what no longer fits, finishing early pulls the next units forward. Units already done in this
/// session aren't planned again. Nothing left: the session ends.
pub async fn finish_block(app: &AppRef, id: String, i: usize, status: CramBlockStatus) -> ApiResult<CramSession> {
    let session = app
        .db
        .call(move |c| {
            let mut s = db::cram(c, &id)?;
            let now = now_ms();
            let b = block_mut(&mut s, i)?;
            if !open_block(b) {
                return Ok(s);
            }
            b.status = status;
            if status == CramBlockStatus::Done {
                let left: i64 = s
                    .blocks
                    .iter()
                    .filter(|b| b.status == CramBlockStatus::Pending)
                    .map(|b| i64::from(b.minutes))
                    .sum();
                let remaining = i64::from(s.minutes) - (now - s.started_at) / 60_000;
                if (remaining - left).abs() >= REPLAN_SLACK {
                    let done: Vec<Id> = s
                        .blocks
                        .iter()
                        .filter(|b| b.status == CramBlockStatus::Done && teaches(b))
                        .filter_map(|b| b.unit_id.clone())
                        .collect();
                    s.blocks.retain(|b| b.status != CramBlockStatus::Pending);
                    if let Ok(minutes) = u16::try_from(remaining)
                        && minutes > 0
                    {
                        s.blocks.extend(blocks_for(c, &s.course_id, minutes, &done)?);
                    }
                }
            }
            if !s.blocks.iter().any(open_block) {
                s.finished_at = Some(now);
            }
            db::update_cram(c, &s)?;
            Ok(s)
        })
        .await?;
    changed(app, &session);
    app.emit(Event::PlanChanged { course_id: session.course_id.clone() });
    Ok(session)
}

/// Stop any time: the rest is skipped and the plan updates.
pub async fn stop(app: &AppRef, id: String) -> ApiResult<CramSession> {
    let session = app
        .db
        .call(move |c| {
            let mut s = db::cram(c, &id)?;
            if s.finished_at.is_none() {
                close(&mut s, now_ms());
                db::update_cram(c, &s)?;
            }
            Ok(s)
        })
        .await?;
    changed(app, &session);
    app.emit(Event::PlanChanged { course_id: session.course_id.clone() });
    Ok(session)
}

#[cfg(test)]
mod tests;
