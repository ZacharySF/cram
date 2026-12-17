//! Levels (docs/levels.md): every unit's place on its five steps, kept from the first tries the learner makes in
//! quizzes, chat question cards and card reviews (`cram_core::levels` holds the rule). Each first-try miss queues a
//! twin, which the question maker (`maker`) writes and checks in the background, one at a time; Fix and the unit's
//! next quiz serve the ready ones. "New one like this" uses the same maker on demand, for a quiz question or a chat
//! question card (the same step, harder, combined with a linked unit, or exam style), served from the unit's spares
//! (`bank`) when one is ready; the tutor's `new_question` asks the same checked questions. Every question a unit shows
//! goes on its seen list, so a made one is never a repeat.

pub mod bank;
pub mod maker;
#[cfg(test)]
mod tests;

use std::collections::HashSet;
use std::path::PathBuf;
use std::sync::{Arc, LazyLock, Mutex, PoisonError};

use axum::Json;
use axum::Router;
use axum::extract::{Path, State};
use axum::routing::{get, post};
use contract::*;
use cram_core::Clock;
use cram_core::levels::{self as rule, Standing, Try};
use rusqlite::{Connection, OptionalExtension, params};

use crate::agent::workers;
use crate::app::{AppRef, clock, new_id, now_ms};
use crate::db;
use crate::error::{ApiErr, ApiResult};
use maker::{AgentHands, Brief};

// ───────────────────────────── storage ─────────────────────────────

fn standing(c: &Connection, unit_id: &str) -> ApiResult<Standing> {
    Ok(c.query_row("SELECT level, since, held, dropped_on FROM unit_levels WHERE unit_id = ?1", [unit_id], |r| {
        Ok(Standing { level: r.get(0)?, since: r.get(1)?, held: r.get(2)?, dropped_on: r.get(3)? })
    })
    .optional()?
    .unwrap_or_default())
}

fn save_standing(c: &Connection, unit_id: &str, st: &Standing) -> ApiResult<()> {
    c.execute(
        "INSERT INTO unit_levels (unit_id, level, since, held, dropped_on) VALUES (?1, ?2, ?3, ?4, ?5) \
         ON CONFLICT(unit_id) DO UPDATE SET level = ?2, since = ?3, held = ?4, dropped_on = ?5",
        params![unit_id, st.level, st.since, st.held, st.dropped_on],
    )?;
    Ok(())
}

/// The unit's first tries in the order they were made.
fn tries(c: &Connection, unit_id: &str) -> ApiResult<Vec<Try>> {
    let mut stmt = c.prepare_cached(
        "SELECT id, at, demand, correct, sure, from_memory, source, twin_of FROM level_tries WHERE unit_id = ?1 \
         ORDER BY at, rowid",
    )?;
    let rows = stmt.query_map([unit_id], |r| {
        Ok(Try {
            id: r.get(0)?,
            at: r.get(1)?,
            demand: r.get(2)?,
            right: r.get(3)?,
            sure: r.get(4)?,
            from_memory: r.get(5)?,
            review: r.get::<_, String>(6)? == REVIEW,
            twin_of: r.get(7)?,
        })
    })?;
    Ok(rows.collect::<rusqlite::Result<_>>()?)
}

/// When the unit was last taught: the latest tutor or guide message in a chat on it.
fn taught_at(c: &Connection, unit_id: &str) -> ApiResult<Option<Ms>> {
    Ok(c.query_row(
        "SELECT MAX(m.at) FROM chat_messages m JOIN chats ch ON ch.id = m.chat_id \
         WHERE m.author = 'agent' AND ch.role IN ('tutor', 'guide') \
         AND EXISTS (SELECT 1 FROM json_each(ch.unit_ids) WHERE value = ?1)",
        [unit_id],
        |r| r.get(0),
    )?)
}

/// The unit's seen list, oldest first.
fn seen(c: &Connection, unit_id: &str) -> ApiResult<Vec<String>> {
    let mut stmt = c.prepare_cached("SELECT key FROM seen_questions WHERE unit_id = ?1 ORDER BY at, rowid")?;
    let rows = stmt.query_map([unit_id], |r| r.get(0))?;
    Ok(rows.collect::<rusqlite::Result<_>>()?)
}

/// Puts a question the unit showed on its seen list.
fn see(c: &Connection, unit_id: &str, prompt: &str) -> ApiResult<()> {
    let key = rule::seen_key(prompt);
    if !key.is_empty() {
        c.execute(
            "INSERT OR IGNORE INTO seen_questions (unit_id, key, at) VALUES (?1, ?2, ?3)",
            params![unit_id, key, now_ms()],
        )?;
    }
    Ok(())
}

const QUIZ: &str = "quiz";
const CHAT: &str = "chat";
const REVIEW: &str = "review";

const QUEUED: &str = "queued";
const READY: &str = "ready";
const PLACED: &str = "placed";
const ANSWERED: &str = "answered";
const DROPPED: &str = "dropped";

/// A question CRAM made (or is making).
#[derive(Debug, Clone)]
struct Made {
    id: Id,
    unit_id: Id,
    level: u8,
    root: Option<Id>,
    base: Question,
    way: LikeWay,
}

fn made(c: &Connection, id: &str) -> ApiResult<Option<Made>> {
    let row: Option<(Id, Id, u8, Option<Id>, String, String)> = c
        .query_row("SELECT id, unit_id, level, root, base_json, way FROM level_twins WHERE id = ?1", [id], |r| {
            Ok((r.get(0)?, r.get(1)?, r.get(2)?, r.get(3)?, r.get(4)?, r.get(5)?))
        })
        .optional()?;
    row.map(|(id, unit_id, level, root, base, way)| {
        let base = serde_json::from_str(&base).map_err(|e| ApiErr::internal(format!("a made question: {e}")))?;
        let way = serde_json::from_value(serde_json::Value::String(way)).unwrap_or_default();
        Ok(Made { id, unit_id, level, root, base, way })
    })
    .transpose()
}

/// Queues a twin of `base` at `level`, fixing the miss `root`, unless one for that miss is already on its way.
fn queue_twin(c: &Connection, unit_id: &str, base: &Question, level: u8, root: &str, not_before: Ms) -> ApiResult<()> {
    let waiting: bool = c.query_row(
        "SELECT EXISTS (SELECT 1 FROM level_twins WHERE root = ?1 AND status IN ('queued', 'ready') AND not_before = ?2)",
        params![root, not_before],
        |r| r.get(0),
    )?;
    if waiting {
        return Ok(());
    }
    insert_made(c, &new_id(), unit_id, level, Some(root), base, None, QUEUED, not_before, LikeWay::Same)
}

#[allow(clippy::too_many_arguments)]
fn insert_made(
    c: &Connection,
    id: &str,
    unit_id: &str,
    level: u8,
    root: Option<&str>,
    base: &Question,
    question: Option<&Question>,
    status: &str,
    not_before: Ms,
    way: LikeWay,
) -> ApiResult<()> {
    let json = |q: &Question| serde_json::to_string(q).unwrap_or_default();
    c.execute(
        "INSERT INTO level_twins (id, unit_id, level, root, base_json, question_json, status, not_before, created_at, \
         way) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10)",
        params![id, unit_id, level, root, json(base), question.map(json), status, not_before, now_ms(), db::enc(&way)],
    )?;
    Ok(())
}

/// The twins ready to answer now, oldest first.
fn ready_twins(c: &Connection, unit_id: &str, now: Ms) -> ApiResult<Vec<Question>> {
    let mut stmt = c.prepare_cached(
        "SELECT question_json FROM level_twins WHERE unit_id = ?1 AND status = 'ready' AND not_before <= ?2 \
         ORDER BY created_at, rowid",
    )?;
    let rows = stmt.query_map(params![unit_id, now], |r| r.get::<_, String>(0))?;
    let mut out = Vec::new();
    for json in rows {
        if let Ok(q) = serde_json::from_str::<Question>(&json?) {
            out.push(q);
        }
    }
    Ok(out)
}

/// The step a quiz written by "Quiz me" asks for.
fn quiz_level(c: &Connection, quiz_id: &str) -> ApiResult<Option<u8>> {
    Ok(c.query_row("SELECT level FROM level_quizzes WHERE quiz_id = ?1", [quiz_id], |r| r.get(0)).optional()?)
}

fn unit_exists(c: &Connection, unit_id: &str) -> ApiResult<bool> {
    Ok(c.query_row("SELECT EXISTS (SELECT 1 FROM units WHERE id = ?1)", [unit_id], |r| r.get(0))?)
}

// ───────────────────────────── recording first tries ─────────────────────────────

/// One first try as the paths that answer questions see it.
struct Answered<'a> {
    unit_id: &'a str,
    source: &'static str,
    /// The question id, the widget id, or "card id:day".
    reference: String,
    at: Ms,
    /// The step the question asks for, unless CRAM made it (then the step it was made at).
    demand: u8,
    right: bool,
    sure: bool,
    /// What a twin of a miss is made from; `None` for card reviews, which need none.
    base: Option<Question>,
    /// What they answered, as stored, and the grader's feedback: what mistake memory keeps of a miss.
    said: String,
    feedback: String,
}

/// Records a first try (a second answer to the same question is ignored), applies the rule to the unit, and queues
/// the twins it calls for: one for a miss, and a second, a day later, after the first right twin of a sure miss.
/// Answers whether a twin was queued.
fn record(c: &Connection, a: Answered, clk: Clock) -> ApiResult<bool> {
    let unit_id = a.unit_id.to_owned();
    let Some(new) = insert_try(c, a, clk)? else { return Ok(false) };
    settle_unit(c, &unit_id, &new.id, clk)?;
    Ok(new.queued)
}

/// A first try as stored, and whether it queued a twin.
struct Inserted {
    id: Id,
    right: bool,
    queued: bool,
}

/// Applies the rule to the unit after the try `try_id` (see `rule::settle`).
fn settle_unit(c: &Connection, unit_id: &str, try_id: &str, clk: Clock) -> ApiResult<()> {
    let all = tries(c, unit_id)?;
    let Some(new) = all.iter().find(|t| t.id == try_id) else { return Ok(()) };
    let mut st = standing(c, unit_id)?;
    if rule::settle(&mut st, &all, new, clk).is_some() {
        save_standing(c, unit_id, &st)?;
    }
    Ok(())
}

/// Stores a first try (`None` for a second answer to the same question) and queues the twins it calls for, without
/// applying the rule yet.
fn insert_try(c: &Connection, a: Answered, clk: Clock) -> ApiResult<Option<Inserted>> {
    let tried: bool = c.query_row(
        "SELECT EXISTS (SELECT 1 FROM level_tries WHERE unit_id = ?1 AND source = ?2 AND ref = ?3)",
        params![a.unit_id, a.source, a.reference],
        |r| r.get(0),
    )?;
    if tried {
        return Ok(None);
    }
    let made = made(c, &a.reference)?.filter(|m| m.unit_id == a.unit_id);
    let (demand, twin_of) = match &made {
        Some(m) => (m.level, m.root.clone()),
        None => (a.demand, None),
    };
    if let Some(m) = &made {
        c.execute("UPDATE level_twins SET status = ?2 WHERE id = ?1", params![m.id, ANSWERED])?;
    }
    let review = a.source == REVIEW;
    let from_memory = review || rule::from_memory(a.at, taught_at(c, a.unit_id)?, clk);
    let id = new_id();
    c.execute(
        "INSERT INTO level_tries (id, unit_id, source, ref, at, demand, correct, sure, from_memory, twin_of) \
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10)",
        params![id, a.unit_id, a.source, a.reference, a.at, demand, a.right, a.sure, from_memory, twin_of],
    )?;
    let done = |queued| Ok(Some(Inserted { id: id.clone(), right: a.right, queued }));
    let Some(base) = &a.base else { return done(false) };
    if !a.right {
        if twin_of.is_none() {
            crate::habits::note_miss(c, a.unit_id, &id, base, &a.said, &a.feedback)?;
        }
        queue_twin(c, a.unit_id, base, demand, twin_of.as_ref().unwrap_or(&id), 0)?;
        return done(true);
    }
    if let Some(root) = &twin_of {
        crate::habits::fixed(c, root)?;
        let all = tries(c, a.unit_id)?;
        let sure_miss = all.iter().any(|t| t.id == *root && t.sure);
        let rights = all.iter().filter(|t| t.right && t.twin_of.as_ref() == Some(root)).count();
        if sure_miss && rights == 1 {
            let tomorrow = clk.start_of_day(&clk.day_of(a.at + 24 * 60 * 60 * 1000));
            queue_twin(c, a.unit_id, base, demand, root, tomorrow)?;
            return done(true);
        }
    }
    done(false)
}

/// A settled quiz's answers, each a first try of its question (Pretest and Placement quizzes measure what was known
/// before learning, and don't count). The rule runs once per unit after all its answers are in, so a miss late in the
/// quiz holds the unit back like an early one; it settles on the unit's first miss (a missed surprise) or else its
/// last try. A flagged question is no try and gets no twin; a twin CRAM made that was flagged is dropped, so the miss
/// it was fixing gets a fresh one. Answers whether a twin was queued. Runs in the settling transaction.
pub fn record_quiz(c: &Connection, q: &Quiz) -> ApiResult<bool> {
    if matches!(q.config.kind, QuizKind::Pretest | QuizKind::Placement) {
        return Ok(false);
    }
    let clk = clock();
    let at = q.finished_at.unwrap_or(clk.now);
    let level = quiz_level(c, &q.id)?;
    let mut queued = false;
    // per unit, in question order: the try the rule settles on
    let mut settle_on: Vec<(Id, Inserted)> = Vec::new();
    for question in &q.questions {
        if !cram_core::quiz::counts(q, &question.id) {
            c.execute("UPDATE level_twins SET status = ?2 WHERE id = ?1", params![question.id, DROPPED])?;
            continue;
        }
        let Some(a) = q.answers.iter().find(|a| a.question_id == question.id) else { continue };
        let Some(score) = a.score else { continue };
        if !unit_exists(c, &question.unit_id)? {
            continue;
        }
        let answered = Answered {
            unit_id: &question.unit_id,
            source: QUIZ,
            reference: question.id.clone(),
            at,
            demand: level.unwrap_or_else(|| rule::demand(question.kind, question.difficulty, q.config.kind)),
            right: rule::right(score),
            sure: a.confidence == Some(Confidence::Sure),
            base: Some(question.clone()),
            said: a.response.clone(),
            feedback: a.feedback.clone(),
        };
        let Some(new) = insert_try(c, answered, clk)? else { continue };
        queued |= new.queued;
        match settle_on.iter_mut().find(|(u, _)| *u == question.unit_id) {
            None => settle_on.push((question.unit_id.clone(), new)),
            Some((_, kept)) if kept.right => *kept = new,
            Some(_) => {}
        }
    }
    for (unit_id, t) in &settle_on {
        settle_unit(c, unit_id, &t.id, clk)?;
    }
    Ok(queued)
}

/// A card review, as a first try when it is the card's first review of the day. It is from memory, and a miss needs
/// no twin: the card comes back by itself.
pub fn record_review(c: &Connection, card: &Card, log: &ReviewLog) -> ApiResult<()> {
    let clk = clock();
    let answered = Answered {
        unit_id: &card.unit_id,
        source: REVIEW,
        reference: format!("{}:{}", card.id, clk.day_of(log.at)),
        at: log.at,
        demand: rule::card_demand(card.kind),
        right: rule::review_right(log.rating),
        sure: log.confidence == Some(Confidence::Sure),
        base: None,
        said: String::new(),
        feedback: String::new(),
    };
    record(c, answered, clk).map(|_| ())
}

/// A chat question card was flagged: its first tries are forgotten (a surprise review's too), with the twins they
/// queued that weren't asked yet and their place in mistake memory, and a card CRAM made is dropped, so the miss it
/// was fixing gets a fresh twin. Taking the flag back records the answer again (`answered_widget`).
pub fn forget_widget(c: &Connection, widget_id: &str) -> ApiResult<()> {
    c.execute(
        "DELETE FROM mistake_notes WHERE try_id IN (SELECT id FROM level_tries WHERE source = ?1 AND ref = ?2)",
        params![CHAT, widget_id],
    )?;
    c.execute(
        "DELETE FROM level_twins WHERE status IN ('queued', 'ready') \
         AND root IN (SELECT id FROM level_tries WHERE source = ?1 AND ref = ?2)",
        params![CHAT, widget_id],
    )?;
    c.execute("DELETE FROM level_tries WHERE source = ?1 AND ref = ?2", params![CHAT, widget_id])?;
    c.execute("UPDATE level_twins SET status = ?2 WHERE id = ?1", params![widget_id, DROPPED])?;
    Ok(())
}

/// A chat question card as a quiz question, for twins: a choice card becomes multiple choice, a typed one short answer.
fn widget_question(w: &Widget, key: &str, why: &str, unit_id: &str) -> Question {
    let picks = !w.choices.is_empty();
    let answer = if picks {
        w.choices.iter().position(|c| c.trim() == key.trim()).map_or_else(String::new, |i| i.to_string())
    } else {
        key.trim().to_owned()
    };
    Question {
        id: w.id.clone(),
        unit_id: unit_id.to_owned(),
        kind: if picks { QuestionKind::Mcq } else { QuestionKind::Short },
        prompt: w.prompt.clone(),
        choices: w.choices.clone(),
        answer,
        tolerance: 0.01,
        explanation: why.to_owned(),
        objective: String::new(),
        difficulty: 1,
    }
}

/// A chat question card was answered and graded (`correct` is `None` when it can't be judged): a first try on each of
/// its chat's units (a made card: on its own unit; a surprise review: on its older unit). Answers whether CRAM made the
/// card, which the tutor isn't waiting on.
pub async fn answered_widget(app: &AppRef, m: &ChatMessage, correct: Option<bool>) -> bool {
    let Some(w) = m.widget.clone() else { return false };
    let chat_id = m.chat_id.clone();
    let recorded = app
        .db
        .call(move |c| {
            let made = made(c, &w.id)?;
            let Some(right) = correct else { return Ok((made.is_some(), false)) };
            let units = match (&made, crate::habits::surprise_unit(c, &w.id)?) {
                (Some(m), _) => vec![m.unit_id.clone()],
                (None, Some(older)) => vec![older],
                (None, None) => db::chat(c, &chat_id)?.chat.unit_ids,
            };
            let (key, why) = db::widget_key(c, &w.id)?.unwrap_or_default();
            let clk = clock();
            let mut queued = false;
            for unit_id in units {
                if !unit_exists(c, &unit_id)? {
                    continue;
                }
                let answered = Answered {
                    unit_id: &unit_id,
                    source: CHAT,
                    reference: w.id.clone(),
                    at: clk.now,
                    demand: if w.choices.is_empty() { 2 } else { 1 },
                    right,
                    sure: w.reply.as_ref().and_then(|r| r.confidence) == Some(Confidence::Sure),
                    base: Some(widget_question(&w, &key, &why, &unit_id)),
                    said: w.reply.as_ref().map(|r| r.answer.clone()).unwrap_or_default(),
                    feedback: String::new(),
                };
                queued |= record(c, answered, clk)?;
            }
            Ok((made.is_some(), queued))
        })
        .await;
    match recorded {
        Ok((made, _)) => {
            // a miss queued a twin, or the unit is now being studied and keeps spares
            kick(app);
            made
        }
        Err(e) => {
            tracing::warn!("levels: a chat answer was not recorded: {e}");
            false
        }
    }
}

/// A quiz just written: its questions go on their units' seen lists, and a quiz on chosen units (not a pretest or a
/// placement) gets the ready twins of those units after its own questions. Runs where the questions are stored.
pub fn on_written(c: &Connection, q: &mut Quiz) -> ApiResult<()> {
    for question in &q.questions {
        see(c, &question.unit_id, &question.prompt)?;
    }
    if matches!(q.config.kind, QuizKind::Pretest | QuizKind::Placement) {
        return Ok(());
    }
    let now = now_ms();
    for unit_id in q.config.unit_ids.clone() {
        for twin in ready_twins(c, &unit_id, now)? {
            if !q.questions.iter().any(|x| x.id == twin.id) {
                q.questions.push(twin);
            }
        }
    }
    Ok(())
}

// ───────────────────────────── where a unit stands ─────────────────────────────

fn unit_level(c: &Connection, unit_id: &str) -> ApiResult<UnitLevel> {
    let clk = clock();
    let st = standing(c, unit_id)?;
    let climb = rule::climb(&st, &tries(c, unit_id)?, clk);
    // (ready now, being made, waiting for a later day)
    let (fixable, making, later): (u32, u32, u32) = c.query_row(
        "SELECT COALESCE(SUM(status = 'ready' AND not_before <= ?2), 0), COALESCE(SUM(status = 'queued' AND not_before <= ?2), 0), \
         COALESCE(SUM(status IN ('queued', 'ready') AND not_before > ?2), 0) FROM level_twins WHERE unit_id = ?1",
        params![unit_id, clk.now],
        |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?)),
    )?;
    Ok(UnitLevel {
        unit_id: unit_id.to_owned(),
        level: st.level,
        held: st.held,
        window: climb.window,
        from_memory: climb.from_memory,
        to_fix: u32::try_from(climb.fixes.len()).unwrap_or(u32::MAX),
        fixable,
        making,
        later,
        ready: climb.ready,
        since: st.since,
    })
}

fn course_levels(c: &Connection, course_id: &str) -> ApiResult<Vec<UnitLevel>> {
    db::units(c, course_id)?.iter().map(|u| unit_level(c, &u.id)).collect()
}

fn act(c: &Connection, unit_id: &str, action: LevelAction) -> ApiResult<UnitLevel> {
    db::unit(c, unit_id)?;
    let mut st = standing(c, unit_id)?;
    rule::act(&mut st, action, now_ms());
    save_standing(c, unit_id, &st)?;
    unit_level(c, unit_id)
}

/// Fix: a quiz of the unit's ready twins, with feedback after each.
fn fix_quiz(c: &Connection, unit_id: &str) -> ApiResult<Quiz> {
    let unit = db::unit(c, unit_id)?;
    let course = db::course(c, &unit.course_id)?;
    let questions = ready_twins(c, unit_id, now_ms())?;
    if questions.is_empty() {
        return Err(ApiErr::conflict("Nothing to fix right now: no twin is ready."));
    }
    let base = cram_core::quiz::default_config(QuizKind::Practice, vec![unit.id.clone()], &course);
    let config = QuizConfig {
        count: u8::try_from(questions.len()).unwrap_or(u8::MAX),
        auto_count: false,
        feedback: FeedbackTiming::Immediate,
        time_limit_min: None,
        shuffle: false,
        ..base
    };
    let quiz = Quiz {
        id: new_id(),
        course_id: course.id,
        title: format!("Fix · {}", unit.title),
        config,
        status: QuizStatus::Ready,
        questions,
        plan: Vec::new(),
        flagged: Vec::new(),
        answers: Vec::new(),
        score: None,
        passed: None,
        created_at: now_ms(),
        started_at: None,
        finished_at: None,
        error: String::new(),
    };
    db::insert_quiz(c, &quiz)?;
    Ok(quiz)
}

/// "Quiz me": a short practice quiz on the unit written at its next step; its answers count at that step.
async fn quiz_me(app: &AppRef, unit_id: String) -> ApiResult<Quiz> {
    let id = unit_id.clone();
    let (unit, course, st) = app
        .db
        .call(move |c| {
            let unit = db::unit(c, &id)?;
            let course = db::course(c, &unit.course_id)?;
            Ok((unit, course, standing(c, &id)?))
        })
        .await?;
    let step = rule::level(st.level + 1);
    let config = QuizConfig {
        count: 5,
        auto_count: false,
        difficulty: if step.n >= 4 { Difficulty::Harder } else { Difficulty::Mixed },
        instructions: format!(
            "Write every question at step {} of {}, {}: {}. Only on this unit's objectives; nothing it has already asked.",
            step.n,
            rule::TOP,
            step.name,
            step.asks
        ),
        ..cram_core::quiz::default_config(QuizKind::Practice, vec![unit.id.clone()], &course)
    };
    let quiz = workers::create_quiz(app, course.id, config).await?;
    let (qid, n) = (quiz.id.clone(), step.n);
    app.db
        .call(move |c| Ok(c.execute("INSERT INTO level_quizzes (quiz_id, level) VALUES (?1, ?2)", params![qid, n])?))
        .await?;
    Ok(quiz)
}

// ───────────────────────────── making questions ─────────────────────────────

/// The maker's brief for a question on `unit_id` at `level`, made `way` from `base` (or fresh, without one). A combo
/// pairs the unit with `cram_core::bank::partner` (an error when the map joins it to none); exam style is modelled on
/// `cram_core::bank::exam_model`. The seen list includes the unit's waiting spares, so a new one repeats none of them.
fn brief(
    c: &Connection,
    unit_id: &str,
    base: Option<Question>,
    level: u8,
    way: LikeWay,
    kinds: Vec<QuestionKind>,
) -> ApiResult<Brief> {
    let unit = db::unit(c, unit_id)?;
    let units = db::units(c, &unit.course_id)?;
    let prereqs = db::prereqs(c, &unit.course_id)?;
    let titles: Vec<String> = prereqs
        .iter()
        .filter(|p| p.to == unit.id)
        .filter_map(|p| units.iter().find(|u| u.id == p.from).map(|u| u.title.clone()))
        .collect();
    let partner = match way {
        LikeWay::Combo => Some(cram_core::bank::partner(&unit.id, &units, &prereqs).cloned().ok_or_else(|| {
            ApiErr::conflict(format!(
                "“{}” isn’t joined to another unit on the map, so there’s nothing to combine it with.",
                unit.title
            ))
        })?),
        _ => None,
    };
    let exam = match way {
        LikeWay::Exam => {
            let sources = db::agent_sources(c, &unit.course_id)?;
            Some(maker::exam_lines(&cram_core::bank::exam_model(&unit, &sources)))
        }
        _ => None,
    };
    let mut seen = seen(c, unit_id)?;
    seen.extend(bank::spare_keys(c, unit_id)?);
    Ok(Brief { base, level, harder: way == LikeWay::Harder, seen, unit, builds_on: titles, partner, exam, kinds })
}

/// Data directories whose twin queue is being worked through (one worker per running server).
static MAKING: LazyLock<Mutex<HashSet<PathBuf>>> = LazyLock::new(Mutex::default);

fn claim(app: &AppRef, on: bool) -> bool {
    let mut making = MAKING.lock().unwrap_or_else(PoisonError::into_inner);
    if on { making.insert(app.data.clone()) } else { making.remove(&app.data) }
}

/// How many twins a miss gets made before CRAM gives up on it (each one up to `maker::ATTEMPTS` writes).
pub const TWIN_TRIES: usize = 3;

/// A miss whose latest twin could not be made (the maker failed, or never agreed) gets a fresh one queued, until
/// it has had [`TWIN_TRIES`]. Runs when the queue starts working, so one failure is retried later, not at once.
fn requeue_dropped(c: &Connection) -> ApiResult<()> {
    let mut stmt = c.prepare_cached(
        "SELECT t.unit_id, t.level, t.root, t.base_json, t.not_before FROM level_twins t \
         WHERE t.status = 'dropped' AND t.root IS NOT NULL \
         AND t.rowid = (SELECT MAX(rowid) FROM level_twins WHERE root = t.root) \
         AND (SELECT COUNT(*) FROM level_twins WHERE root = t.root AND status = 'dropped') < ?1",
    )?;
    let rows: Vec<(Id, u8, Id, String, Ms)> = stmt
        .query_map([TWIN_TRIES], |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?, r.get(3)?, r.get(4)?)))?
        .collect::<rusqlite::Result<_>>()?;
    for (unit_id, level, root, base, not_before) in rows {
        c.execute(
            "INSERT INTO level_twins (id, unit_id, level, root, base_json, status, not_before, created_at) \
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)",
            params![new_id(), unit_id, level, root, base, QUEUED, not_before, now_ms()],
        )?;
    }
    Ok(())
}

/// What the background maker does next: the oldest queued twin, else the next spare.
enum Job {
    Twin(Box<Made>, Id),
    Spare { unit_id: Id, level: u8, course_id: Id },
}

impl Job {
    fn course_id(&self) -> &str {
        match self {
            Job::Twin(_, course_id) | Job::Spare { course_id, .. } => course_id,
        }
    }
}

fn next_job(c: &Connection) -> ApiResult<Option<Job>> {
    if let Some((twin, course_id)) = next_queued(c)? {
        return Ok(Some(Job::Twin(Box::new(twin), course_id)));
    }
    Ok(bank::next_spare(c, now_ms())?.map(|(unit_id, level, course_id)| Job::Spare { unit_id, level, course_id }))
}

/// The oldest queued twin and its course.
fn next_queued(c: &Connection) -> ApiResult<Option<(Made, Id)>> {
    let id: Option<Id> = c
        .query_row("SELECT id FROM level_twins WHERE status = 'queued' ORDER BY created_at, rowid LIMIT 1", [], |r| {
            r.get(0)
        })
        .optional()?;
    let Some(m) = id.map(|id| made(c, &id)).transpose()?.flatten() else { return Ok(None) };
    let course = db::unit(c, &m.unit_id)?.course_id;
    Ok(Some((m, course)))
}

/// Works through the queued twins in the background, then fills the spare pools, one question at a time; a second
/// call while it runs does nothing. Without agents the work waits for later.
pub fn kick(app: &AppRef) {
    if !claim(app, true) {
        return;
    }
    let app = Arc::clone(app);
    tokio::spawn(async move {
        if let Err(e) = app.db.call(|c| requeue_dropped(c)).await {
            tracing::warn!("levels: dropped twins were not queued again: {e}");
        }
        loop {
            let next = app.db.call(|c| next_job(c)).await.ok().flatten();
            let Some(job) = next else {
                claim(&app, false);
                // work that came while this was stopping is picked up by its own kick, or here
                let more = app.db.call(|c| next_job(c)).await.ok().flatten().is_some();
                if more && claim(&app, true) {
                    continue;
                }
                break;
            };
            if !app.agents.info(&app).await.available {
                claim(&app, false);
                break;
            }
            let course_id = job.course_id().to_owned();
            match job {
                Job::Twin(twin, _) => {
                    make_twin(&app, *twin, &course_id).await;
                    app.emit(Event::GraphChanged { course_id });
                }
                Job::Spare { unit_id, level, .. } => bank::make_spare(&app, unit_id, level, &course_id).await,
            }
        }
    });
}

async fn make_twin(app: &AppRef, twin: Made, course_id: &str) {
    let (unit_id, base, level) = (twin.unit_id.clone(), twin.base.clone(), twin.level);
    let kinds = vec![base.kind];
    let brief = match app.db.call(move |c| brief(c, &unit_id, Some(base), level, LikeWay::Same, kinds)).await {
        Ok(b) => b,
        Err(e) => {
            tracing::warn!("levels: no brief for a twin: {e}");
            return;
        }
    };
    let mut hands = AgentHands::new(app, course_id, |line: &str| tracing::debug!("twin: {line}"));
    let made = maker::make(&mut hands, &brief).await;
    drop(hands);
    let id = twin.id.clone();
    let stored = app
        .db
        .call(move |c| {
            match made {
                Ok(q) => {
                    let q = Question { id: id.clone(), ..q };
                    see(c, &q.unit_id, &q.prompt)?;
                    c.execute(
                        "UPDATE level_twins SET status = ?2, question_json = ?3 WHERE id = ?1 AND status = 'queued'",
                        params![id, READY, serde_json::to_string(&q).unwrap_or_default()],
                    )?;
                }
                Err(e) => {
                    c.execute("UPDATE level_twins SET status = ?2, error = ?3 WHERE id = ?1", params![id, DROPPED, e])?;
                }
            }
            Ok(())
        })
        .await;
    if let Err(e) = stored {
        tracing::warn!("levels: a made twin was not kept: {e}");
    }
}

/// One line on a quiz's progress log (the quiz page shows it under the question being made from).
fn tell_quiz(app: &AppRef, course_id: &str, quiz_id: &str, text: &str) {
    let line = ProgressLine { kind: ProgressKind::Note, text: text.to_owned(), at: now_ms() };
    app.agents.progress_push(quiz_id, line.clone());
    app.emit(Event::QuizProgress { course_id: course_id.to_owned(), quiz_id: quiz_id.to_owned(), line });
}

async fn agents_on(app: &AppRef) -> ApiResult<()> {
    let info = app.agents.info(app).await;
    if info.available {
        Ok(())
    } else {
        Err(ApiErr::unavailable(format!("New questions are made by an agent, and omp is unavailable: {}", info.error)))
    }
}

/// The step a question asks for: the step CRAM made it at, the step of its "Quiz me" quiz, or by its kind.
fn question_level(c: &Connection, quiz: &Quiz, q: &Question) -> ApiResult<u8> {
    if let Some(m) = made(c, &q.id)? {
        return Ok(m.level);
    }
    Ok(quiz_level(c, &quiz.id)?.unwrap_or_else(|| rule::demand(q.kind, q.difficulty, quiz.config.kind)))
}

/// The lines for making one `way`: (while it is made, once it is made).
fn doing(way: LikeWay, brief: &Brief) -> (String, String) {
    let (making, made) = match way {
        LikeWay::Same => ("Making a new one like this", "Made a new one like this"),
        LikeWay::Harder => ("Making a harder one", "Made a harder one"),
        LikeWay::Exam => ("Making an exam-style one", "Made an exam-style one"),
        LikeWay::Combo => {
            let with = brief.partner.as_ref().map_or_else(String::new, |p| format!(" with “{}”", p.title));
            return (format!("Making one combined{with}"), format!("Made one combined{with} · checked"));
        }
    };
    (making.to_owned(), format!("{made} · checked"))
}

/// A waiting spare for `brief` when one fits: the same step or a harder one (combos and exam style are always made
/// fresh), on its unit at its step, of a kind it may be. Taking one starts its refill.
async fn spare_for(app: &AppRef, brief: &Brief, way: LikeWay) -> Option<Question> {
    if !matches!(way, LikeWay::Same | LikeWay::Harder) {
        return None;
    }
    let (unit_id, level, kinds) = (brief.unit.id.clone(), brief.level, brief.kinds.clone());
    match app.db.call(move |c| bank::take_spare(c, &unit_id, level, &kinds)).await {
        Ok(Some(q)) => {
            kick(app);
            Some(q)
        }
        Ok(None) => None,
        Err(e) => {
            tracing::warn!("levels: the spares were not read: {e}");
            None
        }
    }
}

/// Makes one checked question for `brief` now, telling each step to `tell`.
async fn make_now(
    app: &AppRef,
    course_id: &str,
    brief: &Brief,
    tell: impl FnMut(&str) + Send,
) -> Result<Question, String> {
    let mut hands = AgentHands::new(app, course_id, tell);
    maker::make(&mut hands, brief).await.map_err(|e| format!("Couldn’t make one that checks out: {e}"))
}

/// "New one like this" on a quiz question, made `way`: a spare at once, else made now; then put right after it (in a
/// quiz that is done by then, it waits for Fix instead). Progress goes on the quiz's progress log. The work goes on
/// if the caller stops waiting.
async fn like_question(app: &AppRef, quiz_id: String, question_id: String, way: LikeWay) -> ApiResult<Question> {
    let (qid, quid) = (quiz_id.clone(), question_id.clone());
    let (quiz, brief) = app
        .db
        .call(move |c| {
            let quiz = db::quiz(c, &qid)?;
            let base =
                quiz.questions.iter().find(|q| q.id == quid).cloned().ok_or_else(|| ApiErr::not_found("Question"))?;
            if !cram_core::quiz::counts(&quiz, &quid) {
                return Err(ApiErr::conflict(
                    "This question is flagged as wrong or unclear: no new one is made like it.",
                ));
            }
            let level = cram_core::bank::level_for(way, question_level(c, &quiz, &base)?);
            let unit_id = base.unit_id.clone();
            let kinds = vec![base.kind];
            Ok((quiz.clone(), brief(c, &unit_id, Some(base), level, way, kinds)?))
        })
        .await?;
    let spare = spare_for(app, &brief, way).await;
    if spare.is_none() {
        agents_on(app).await?;
    }
    let app = Arc::clone(app);
    let work = tokio::spawn(async move {
        let (cid, qid) = (quiz.course_id.clone(), quiz.id.clone());
        let made = match spare {
            Some(q) => {
                tell_quiz(&app, &cid, &qid, "Took a checked one made earlier");
                Ok(q)
            }
            None => {
                tell_quiz(&app, &cid, &qid, &doing(way, &brief).0);
                make_now(&app, &cid, &brief, |line: &str| tell_quiz(&app, &cid, &qid, line)).await
            }
        };
        let q = match made {
            Ok(q) => q,
            Err(e) => {
                tell_quiz(&app, &cid, &qid, &e);
                return Err(ApiErr::conflict(e));
            }
        };
        let (base, level, kept) = (brief.base.clone().unwrap_or_else(|| q.clone()), brief.level, q.clone());
        let placed = app
            .db
            .call(move |c| {
                let mut quiz = db::quiz(c, &qid)?;
                let open = matches!(quiz.status, QuizStatus::Ready | QuizStatus::InProgress);
                if open {
                    let at =
                        quiz.questions.iter().position(|x| x.id == question_id).map_or(quiz.questions.len(), |i| i + 1);
                    quiz.questions.insert(at, q.clone());
                    db::update_quiz(c, &quiz)?;
                }
                let status = if open { PLACED } else { READY };
                insert_made(c, &q.id, &q.unit_id, level, None, &base, Some(&q), status, 0, way)?;
                see(c, &q.unit_id, &q.prompt)?;
                Ok(open)
            })
            .await;
        let open = placed?;
        tell_quiz(&app, &cid, &quiz.id, if open { "Added after this question" } else { "Kept for Fix" });
        app.emit(Event::QuizChanged { course_id: cid.clone(), quiz_id: quiz.id.clone() });
        app.emit(Event::GraphChanged { course_id: cid });
        Ok(kept)
    });
    work.await.map_err(|e| ApiErr::internal(format!("making a question: {e}")))?
}

/// A quiet line in a chat ("Making a new one like this…"), updated in place as it goes.
fn note_message(chat_id: &str, summary: &str, ok: bool) -> ChatMessage {
    ChatMessage {
        id: new_id(),
        chat_id: chat_id.to_owned(),
        author: Author::System,
        text: String::new(),
        tool: Some(ToolNote { name: "new_question".to_owned(), summary: summary.to_owned(), ok }),
        widget: None,
        at: now_ms(),
        entry_id: String::new(),
        lesson: None,
        outline: None,
        images: Vec::new(),
    }
}

/// "New one like this" on a chat question card, made `way` and asked as a new card under it. A choice card gets a
/// multiple-choice one, a typed one a short or number answer; explain-back cards have no key to check.
async fn like_widget(app: &AppRef, widget_id: String, way: LikeWay) -> ApiResult<ChatMessage> {
    let id = widget_id.clone();
    let (chat_id, course_id, brief, kind) = app
        .db
        .call(move |c| {
            let m = db::message_by_widget(c, &id)?;
            let w = m.widget.ok_or_else(|| ApiErr::not_found("Question"))?;
            if w.flagged {
                return Err(ApiErr::conflict(
                    "This question is flagged as wrong or unclear: no new one is made like it.",
                ));
            }
            let (key, why) = db::widget_key(c, &id)?
                .ok_or_else(|| ApiErr::conflict("This question has no answer to check a new one against."))?;
            let chat = db::chat(c, &m.chat_id)?.chat;
            let made_from = made(c, &id)?;
            let unit_id = match &made_from {
                Some(mf) => mf.unit_id.clone(),
                None => chat.unit_ids.first().cloned().ok_or_else(|| ApiErr::conflict("This chat is on no unit."))?,
            };
            let base = widget_question(&w, &key, &why, &unit_id);
            let at = made_from.map_or(if w.choices.is_empty() { 2 } else { 1 }, |mf| mf.level);
            let level = cram_core::bank::level_for(way, at);
            let kinds = if w.choices.is_empty() {
                vec![QuestionKind::Short, QuestionKind::Numeric]
            } else {
                vec![QuestionKind::Mcq]
            };
            Ok((m.chat_id, chat.course_id, brief(c, &unit_id, Some(base), level, way, kinds)?, w.kind))
        })
        .await?;
    ask_card(app, chat_id, course_id, brief, way, kind).await
}

/// Asks a checked question for `brief` in a chat as a new card (a choice card shown as `kind`): a spare at once, else
/// made now under a quiet note that is updated in place. Its key is kept with the card, and it is recorded as made,
/// so its answer counts on its own unit at its step.
async fn ask_card(
    app: &AppRef,
    chat_id: String,
    course_id: String,
    brief: Brief,
    way: LikeWay,
    kind: WidgetKind,
) -> ApiResult<ChatMessage> {
    let spare = spare_for(app, &brief, way).await;
    let (making, made_line) = doing(way, &brief);
    let mut note = None;
    if spare.is_none() {
        agents_on(app).await?;
        let first = note_message(&chat_id, &format!("{making}…"), true);
        let stored = first.clone();
        app.db.call(move |c| db::insert_message(c, &stored)).await?;
        app.emit(Event::ChatMessage { message: first.clone() });
        note = Some(first);
    }
    let app = Arc::clone(app);
    let work = tokio::spawn(async move {
        let made = match spare {
            Some(q) => Ok(q),
            None => make_now(&app, &course_id, &brief, |_: &str| {}).await,
        };
        let outcome = match made {
            Ok(q) => {
                let widget = Widget {
                    id: q.id.clone(),
                    kind: if q.choices.is_empty() { WidgetKind::Text } else { kind },
                    prompt: q.prompt.clone(),
                    choices: q.choices.clone(),
                    ask_confidence: true,
                    ask_thinking: false,
                    reply: None,
                    flagged: false,
                    answer: None,
                    explanation: None,
                };
                let key = if q.choices.is_empty() {
                    q.answer.clone()
                } else {
                    q.answer.parse::<usize>().ok().and_then(|i| q.choices.get(i).cloned()).unwrap_or_default()
                };
                let card = ChatMessage {
                    id: new_id(),
                    author: Author::Agent,
                    tool: None,
                    widget: Some(widget),
                    ..note_message(&chat_id, "", true)
                };
                let base = brief.base.clone().unwrap_or_else(|| q.clone());
                let (level, stored) = (brief.level, card.clone());
                let kept = app
                    .db
                    .call(move |c| {
                        db::insert_message(c, &stored)?;
                        db::set_widget_key(c, &q.id, &key, &q.explanation)?;
                        insert_made(c, &q.id, &q.unit_id, level, None, &base, Some(&q), PLACED, 0, way)?;
                        see(c, &q.unit_id, &q.prompt)
                    })
                    .await;
                match kept {
                    Ok(()) => {
                        app.emit(Event::ChatMessage { message: card.clone() });
                        Ok(card)
                    }
                    Err(e) => Err(e.message),
                }
            }
            Err(e) => Err(e),
        };
        if let Some(mut note) = note {
            let summary = match &outcome {
                Ok(_) => made_line,
                Err(e) => e.clone(),
            };
            note.tool = Some(ToolNote { name: "new_question".to_owned(), summary, ok: outcome.is_ok() });
            let stored = note.clone();
            if app.db.call(move |c| db::update_message(c, &stored)).await.is_ok() {
                app.emit(Event::ChatMessage { message: note });
            }
        }
        outcome.map_err(ApiErr::conflict)
    });
    work.await.map_err(|e| ApiErr::internal(format!("making a question: {e}")))?
}

/// Which of a quiz's questions CRAM made, at which step.
fn made_in(c: &Connection, quiz_id: &str) -> ApiResult<Vec<MadeQuestion>> {
    let quiz = db::quiz(c, quiz_id)?;
    let mut out = Vec::new();
    for q in &quiz.questions {
        if let Some(m) = made(c, &q.id)? {
            out.push(MadeQuestion { question_id: q.id.clone(), level: m.level, twin: m.root.is_some(), way: m.way });
        }
    }
    Ok(out)
}

// ───────────────────────────── routes ─────────────────────────────

type S = State<AppRef>;
type J<T> = ApiResult<Json<T>>;

/// The levels routes, merged into `/api`.
pub fn routes() -> Router<AppRef> {
    Router::new()
        .route("/courses/{id}/levels", get(levels))
        .route("/units/{id}/level", get(level).post(move_level))
        .route("/units/{id}/level/fix", post(fix))
        .route("/units/{id}/level/quiz", post(quiz_at_level))
        .route("/quizzes/{id}/made", get(made_questions))
        .route("/quizzes/{id}/questions/{qid}/like", post(like_in_quiz))
        .route("/widgets/{id}/like", post(like_in_chat))
}

async fn levels(State(app): S, Path(id): Path<String>) -> J<Vec<UnitLevel>> {
    Ok(Json(app.db.call(move |c| course_levels(c, &id)).await?))
}

async fn level(State(app): S, Path(id): Path<String>) -> J<UnitLevel> {
    Ok(Json(
        app.db
            .call(move |c| {
                db::unit(c, &id)?;
                unit_level(c, &id)
            })
            .await?,
    ))
}

/// Move up anyway, Stay here, or let CRAM move it again.
async fn move_level(State(app): S, Path(id): Path<String>, Json(m): Json<LevelMove>) -> J<UnitLevel> {
    let uid = id.clone();
    let (level, course_id) = app
        .db
        .call(move |c| {
            let level = act(c, &uid, m.action)?;
            Ok((level, db::unit(c, &uid)?.course_id))
        })
        .await?;
    app.emit(Event::GraphChanged { course_id });
    // a new step: its pool of spares
    kick(&app);
    Ok(Json(level))
}

async fn fix(State(app): S, Path(id): Path<String>) -> J<Quiz> {
    let quiz = app.db.call(move |c| fix_quiz(c, &id)).await?;
    app.emit(Event::QuizChanged { course_id: quiz.course_id.clone(), quiz_id: quiz.id.clone() });
    Ok(Json(quiz))
}

async fn quiz_at_level(State(app): S, Path(id): Path<String>) -> J<Quiz> {
    Ok(Json(quiz_me(&app, id).await?))
}

async fn made_questions(State(app): S, Path(id): Path<String>) -> J<Vec<MadeQuestion>> {
    Ok(Json(app.db.call(move |c| made_in(c, &id)).await?))
}

/// Answers once the new question is made and placed (the work goes on if the caller stops waiting).
async fn like_in_quiz(State(app): S, Path((id, qid)): Path<(String, String)>, Json(b): Json<LikeThis>) -> J<Question> {
    Ok(Json(like_question(&app, id, qid, b.way).await?))
}

/// Answers with the new card once it is asked.
async fn like_in_chat(State(app): S, Path(id): Path<String>, Json(b): Json<LikeThis>) -> J<ChatMessage> {
    Ok(Json(like_widget(&app, id, b.way).await?))
}
