//! Flagging a bad question, wrong or unclear (docs/architecture.md "Flagged questions"): a quiz question while the quiz
//! is taken, a chat question card once it is answered, or the Find what you know question on screen (`priming::flag`).
//! A flagged question doesn't count and is never asked again; the flag can come off until the quiz or session ends.

#[cfg(test)]
mod tests;

use axum::Json;
use axum::Router;
use axum::extract::{Path, State};
use axum::routing::post;
use contract::*;

use crate::app::AppRef;
use crate::db;
use crate::error::{ApiErr, ApiResult};

/// Flags a question of a quiz being taken, or takes the flag off. An answer it has stays as given; settling leaves the
/// question out of the score, the levels, readiness and the cards from misses (`cram_core::quiz::counts`), and it gets
/// no twin. A flagged question can't be answered until the flag comes off.
pub async fn flag_quiz_question(app: &AppRef, quiz_id: String, question_id: String, flagged: bool) -> ApiResult<Quiz> {
    let quiz = app
        .db
        .call(move |c| {
            let mut q = db::quiz(c, &quiz_id)?;
            if q.status != QuizStatus::InProgress {
                return Err(ApiErr::conflict("Flags change only while the quiz is being taken."));
            }
            if !q.questions.iter().any(|x| x.id == question_id) {
                return Err(ApiErr::not_found("Question"));
            }
            q.flagged.retain(|id| *id != question_id);
            if flagged {
                q.flagged.push(question_id);
            }
            db::update_quiz(c, &q)?;
            Ok(q)
        })
        .await?;
    app.emit(Event::QuizChanged { course_id: quiz.course_id.clone(), quiz_id: quiz.id.clone() });
    Ok(quiz)
}

/// Flags an answered chat question card, or takes the flag off. Flagged, its first tries are forgotten (with the twins
/// they queued) and it is no tutor check for readiness; taken back, its answer is recorded again as when it was given.
pub async fn flag_widget(app: &AppRef, widget_id: String, flagged: bool) -> ApiResult<ChatMessage> {
    let (m, changed, course_id) = app
        .db
        .call(move |c| {
            let tx = c.transaction()?;
            let mut m = db::message_by_widget(&tx, &widget_id)?;
            let Some(w) = m.widget.as_mut() else { return Err(ApiErr::not_found("Question")) };
            if w.reply.is_none() {
                return Err(ApiErr::conflict("Answer the question first; then it can be flagged."));
            }
            let changed = w.flagged != flagged;
            if changed {
                w.flagged = flagged;
                db::update_message(&tx, &m)?;
                if flagged {
                    crate::levels::forget_widget(&tx, &widget_id)?;
                }
            }
            let course_id = db::chat(&tx, &m.chat_id)?.chat.course_id;
            tx.commit()?;
            Ok((m, changed, course_id))
        })
        .await?;
    if changed {
        if !flagged {
            let correct = m.widget.as_ref().and_then(|w| w.reply.as_ref()).and_then(|r| r.correct);
            crate::levels::answered_widget(app, &m, correct).await;
        }
        app.emit(Event::ChatMessage { message: m.clone() });
        // A tutor check is readiness evidence, which the graph carries.
        app.emit(Event::GraphChanged { course_id });
    }
    Ok(m)
}

// ───────────────────────────── routes ─────────────────────────────

type S = State<AppRef>;
type J<T> = ApiResult<Json<T>>;

/// The flag routes, merged into `/api`.
pub fn routes() -> Router<AppRef> {
    Router::new()
        .route("/quizzes/{id}/questions/{qid}/flag", post(flag_in_quiz))
        .route("/widgets/{id}/flag", post(flag_in_chat))
        .route("/priming/{id}/questions/{qid}/flag", post(flag_in_priming))
}

async fn flag_in_quiz(State(app): S, Path((id, qid)): Path<(String, String)>, Json(b): Json<QuestionFlag>) -> J<Quiz> {
    Ok(Json(flag_quiz_question(&app, id, qid, b.flagged).await?))
}

async fn flag_in_chat(State(app): S, Path(id): Path<String>, Json(b): Json<QuestionFlag>) -> J<ChatMessage> {
    Ok(Json(flag_widget(&app, id, b.flagged).await?))
}

async fn flag_in_priming(
    State(app): S,
    Path((id, qid)): Path<(String, String)>,
    Json(b): Json<QuestionFlag>,
) -> J<PrimingSession> {
    Ok(Json(crate::priming::flag(&app, id, qid, b.flagged).await?))
}
