//! How you learn (`/api/learning*`): the catalog, the profile (recipe and tweaks, rules, comfort, the tutor's
//! defaults), the one recipe switch CRAM suggests from what it saw (Switch or Keep), and the plan following the
//! recipe. The profile lives in `account.learning_json`, on this computer only. Every change says `LearningChanged`
//! and closes idle teaching chats, so their next turn resumes with the new `{{learner}}` section of the system
//! prompt. The logic is `cram_core::learning` and `cram_core::plan::follow_recipe`.

use contract::*;
use cram_core::learning::{self as core, JUST_TELL_ME, Signals};
use cram_core::plan::{self, QuizDone};
use cram_core::{Clock, Plan};
use rusqlite::Connection;

use crate::agent::{chat, prompts};
use crate::app::{AppRef, Snapshot, clock, now_ms};
use crate::db;
use crate::error::{ApiErr, ApiResult};

pub async fn profile(app: &AppRef) -> ApiResult<Option<LearningProfile>> {
    app.db.call(|c| db::learning(c)).await
}

/// Applies a patch; the first one makes the profile, on the recipe it names (else the default).
pub async fn patch(app: &AppRef, body: LearningPatch) -> ApiResult<LearningProfile> {
    let p = app
        .db
        .call(move |c| {
            let at = now_ms();
            let mut p = db::learning(c)?.unwrap_or_else(|| core::fresh(body.recipe.unwrap_or_default(), at));
            core::apply(&mut p, body, at).map_err(ApiErr::bad)?;
            db::set_learning(c, &p)?;
            Ok(p)
        })
        .await?;
    changed(app).await;
    Ok(p)
}

/// What CRAM saw in the last two weeks: the nearest exam ahead, "Just tell me" presses and every message in tutor
/// chats, quiz misses (and the sure ones), and how often they studied (quizzes finished, days with card reviews).
fn signals(c: &Connection, clk: Clock) -> ApiResult<Signals> {
    let after = clk.now - core::WINDOW;
    let (tutor_messages, just_tell_me) = db::tutor_messages_since(c, after, JUST_TELL_ME)?;
    let mut s = Signals { just_tell_me, tutor_messages, ..Signals::default() };
    let mut quizzes = 0;
    for course in db::courses(c)? {
        if !course.quick
            && course.exam_at.is_some_and(|at| at >= clk.now)
            && let Some(days) = prompts::days_left(&course, clk)
            && s.exam.as_ref().is_none_or(|(_, d)| days < *d)
        {
            let name = if course.subject.trim().is_empty() { &course.title } else { &course.subject };
            s.exam = Some((name.trim().to_owned(), days));
        }
        for q in db::quizzes(c, &course.id)?.into_iter().filter(|q| q.finished_at.is_some_and(|at| at > after)) {
            quizzes += 1;
            for a in q
                .answers
                .iter()
                .filter(|a| a.score.is_some_and(|x| x < 1.0) && cram_core::quiz::counts(&q, &a.question_id))
            {
                s.misses += 1;
                s.sure_misses += u32::from(a.confidence == Some(Confidence::Sure));
            }
        }
    }
    s.study_sessions = quizzes + db::review_days_since(c, after, clk)?;
    Ok(s)
}

/// The one recipe switch to suggest now, with why; `None` before a recipe was picked or when nothing holds.
pub async fn suggestion(app: &AppRef) -> ApiResult<Option<RecipeSuggestion>> {
    app.db
        .call(|c| {
            let Some(p) = db::learning(c)? else { return Ok(None) };
            let clk = clock();
            Ok(core::suggest(&p, &signals(c, clk)?, clk.now))
        })
        .await
}

/// Switch (to the suggestion's recipe) or Keep (that suggestion stays silent for two weeks).
pub async fn answer_suggestion(app: &AppRef, body: SuggestionAnswer) -> ApiResult<LearningProfile> {
    let p = app
        .db
        .call(move |c| {
            let Some(mut p) = db::learning(c)? else {
                return Err(ApiErr::conflict("Pick a recipe first."));
            };
            core::answer(&mut p, body.kind, body.switch, now_ms());
            db::set_learning(c, &p)?;
            Ok(p)
        })
        .await?;
    changed(app).await;
    Ok(p)
}

/// The plan as the learner's recipe has it: its steps per unit, today's done by the course's quizzes finished today.
pub(crate) fn follow(c: &Connection, s: &Snapshot, p: &mut Plan, clk: Clock) -> ApiResult<()> {
    let (recipe, tweaks) = match db::learning(c)? {
        Some(l) => (l.recipe, l.tweaks),
        None => (RecipeId::default(), core::default_tweaks(RecipeId::default())),
    };
    let quizzes: Vec<QuizDone> = s
        .quizzes
        .iter()
        .filter_map(|q| {
            Some(QuizDone {
                kind: q.config.kind,
                unit_ids: q.config.unit_ids.clone(),
                difficulty: q.config.difficulty,
                at: q.finished_at?,
            })
        })
        .collect();
    plan::follow_recipe(p, &s.view(), recipe, tweaks, &quizzes, clk);
    Ok(())
}

async fn changed(app: &AppRef) {
    app.emit(Event::LearningChanged);
    chat::learner_changed(app).await;
}

#[cfg(test)]
mod tests;
