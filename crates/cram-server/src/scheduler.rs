//! The learner's FSRS-7 scheduler (docs/architecture.md § FSRS): weights fitted on review logs pooled across every
//! course, and card memories rebuilt from their logs — after a fit adopts new weights, and at startup for memories
//! the FSRS-6 scheduler saved.

use std::collections::HashMap;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex, PoisonError};

use contract::*;
use cram_core::fsrs::{MODEL, Params, Weights};
use cram_core::session;
use fsrs::{ComputeParametersInput, DEFAULT_PARAMETERS, FSRS, FSRSError, FSRSItem, FSRSReview, compute_parameters};
use rusqlite::Connection;

use crate::app::{App, AppRef, now_ms};
use crate::db;
use crate::error::{ApiErr, ApiResult};

/// Reviews (pooled across courses) before fitting is worth it: the optimizer's guidance for a reliable fit is about
/// a thousand reviews (its hard floor is 64 training items).
pub const NEEDED: u32 = 1000;
/// New reviews between automatic fits.
const REFIT_EVERY: u32 = 400;
/// Share of the latest training items held out to compare the fitted weights with the defaults.
const HOLDOUT: f64 = 0.2;

/// Whether a fit is running, and the last fit's error ("" when it went fine).
#[derive(Default)]
pub struct Fitting {
    running: AtomicBool,
    error: Mutex<String>,
}

impl Fitting {
    fn error(&self) -> String {
        self.error.lock().unwrap_or_else(PoisonError::into_inner).clone()
    }

    fn set_error(&self, message: String) {
        *self.error.lock().unwrap_or_else(PoisonError::into_inner) = message;
    }
}

/// Clears `running` however the fit ends.
struct Running<'a>(&'a AtomicBool);

impl Drop for Running<'_> {
    fn drop(&mut self) {
        self.0.store(false, Ordering::SeqCst);
    }
}

pub async fn info(app: &App) -> ApiResult<SchedulerInfo> {
    let (row, reviews) = app.db.call(|c| Ok((db::scheduler(c)?, db::review_count(c)?))).await?;
    Ok(SchedulerInfo {
        model: "FSRS-7".to_owned(),
        fitted: row.weights.is_some(),
        reviews,
        needed: NEEDED,
        fitted_at: row.weights.and(row.fitted_at),
        improvement: row.weights.and(row.improvement),
        fitting: app.fitting.running.load(Ordering::SeqCst),
        error: app.fitting.error(),
    })
}

/// Fits now (`POST /api/scheduler/fit`) and answers once the fit and any rebuild are done.
pub async fn fit(app: &AppRef) -> ApiResult<SchedulerInfo> {
    let reviews = app.db.call(|c| db::review_count(c)).await?;
    if reviews < NEEDED {
        return Err(ApiErr::conflict(format!("Fitting needs {NEEDED} reviews; there are {reviews} so far.")));
    }
    run(app).await?;
    info(app).await
}

/// After a review: once there are enough reviews and [`REFIT_EVERY`] more since the last fit, fits in the background.
pub async fn after_review(app: &AppRef) {
    let due = app
        .db
        .call(|c| {
            let reviews = db::review_count(c)?;
            Ok(reviews >= NEEDED && reviews >= db::scheduler(c)?.fit_reviews.saturating_add(REFIT_EVERY))
        })
        .await;
    match due {
        Ok(true) if !app.fitting.running.load(Ordering::SeqCst) => {
            let app = Arc::clone(app);
            tokio::spawn(async move {
                if let Err(e) = run(&app).await {
                    tracing::warn!("automatic scheduler fit: {e}");
                }
            });
        }
        Ok(_) => {}
        Err(e) => tracing::warn!("checking whether to fit the scheduler: {e}"),
    }
}

async fn run(app: &AppRef) -> ApiResult<()> {
    if app.fitting.running.swap(true, Ordering::SeqCst) {
        return Err(ApiErr::conflict("The scheduler is already being fitted."));
    }
    let _running = Running(&app.fitting.running);
    let result = fit_and_rebuild(app).await;
    app.fitting.set_error(result.as_ref().err().map(|e| e.message.clone()).unwrap_or_default());
    result
}

async fn fit_and_rebuild(app: &AppRef) -> ApiResult<()> {
    let logs = app.db.call(|c| db::all_logs(c)).await?;
    let reviews = u32::try_from(logs.len()).unwrap_or(u32::MAX);
    let fitted = tokio::task::spawn_blocking(move || optimize(&logs))
        .await
        .map_err(|e| ApiErr::internal(format!("Fitting task failed: {e}")))??;
    let now = now_ms();
    let improvement = fitted.as_ref().map(|f| f.improvement);
    let changed = app
        .db
        .call(move |c| {
            let tx = c.transaction()?;
            db::record_fit(&tx, reviews, fitted.as_ref().map(|f| (&f.weights, now, f.improvement)))?;
            let mut changed = Vec::new();
            if let Some(f) = &fitted {
                for course in db::courses(&tx)? {
                    if rebuild_course(&tx, &course.id, &f.weights, Scope::All, now)? > 0 {
                        changed.push(course.id);
                    }
                }
            }
            tx.commit()?;
            Ok(changed)
        })
        .await?;
    match improvement {
        Some(improvement) => tracing::info!(
            "scheduler fitted on {reviews} reviews: {:.1}% lower log loss than the defaults on the latest reviews; \
             rebuilt cards in {} course(s)",
            improvement * 100.0,
            changed.len()
        ),
        None => tracing::info!("scheduler fit on {reviews} reviews did not beat the defaults; keeping them"),
    }
    for course_id in changed {
        app.emit(Event::CardsChanged { course_id: course_id.clone(), unit_id: None });
        app.emit(Event::PlanChanged { course_id });
    }
    Ok(())
}

/// Weights that beat the defaults on held-out reviews, and by how much (relative log-loss drop).
#[derive(Debug)]
struct Fitted {
    weights: Weights,
    improvement: f64,
}

/// Fits on all but the latest [`HOLDOUT`] of the training items and compares log loss on those with the defaults'.
/// Only when the fit predicts them better are weights adopted, refitted on everything (recency weighted, with the
/// optimizer's scheduling penalties).
fn optimize(logs: &[ReviewLog]) -> ApiResult<Option<Fitted>> {
    let (items, card_ids) = training_items(logs);
    let held_out = ((items.len() as f64) * HOLDOUT).ceil() as usize;
    if items.len() < 2 || held_out == 0 {
        return Err(ApiErr::conflict("There are not enough repeated reviews to fit yet."));
    }
    let split = items.len() - held_out;
    let tail = (items[split..].to_vec(), card_ids[split..].to_vec());
    let loss = |w: &[f32]| -> ApiResult<f64> {
        let model = FSRS::new(w).map_err(failed)?;
        Ok(f64::from(model.evaluate_with_card_ids(tail.0.clone(), tail.1.clone(), |_| true).map_err(failed)?.log_loss))
    };
    let default_loss = loss(&DEFAULT_PARAMETERS)?;
    let fitted_loss = loss(&train(items[..split].to_vec(), card_ids[..split].to_vec())?)?;
    // Both are finite: `evaluate` rejects anything else.
    if fitted_loss >= default_loss {
        return Ok(None);
    }
    let all = train(items, card_ids)?;
    let weights = Weights::try_from(all.iter().map(|&w| f64::from(w)).collect::<Vec<_>>())
        .map_err(|w| ApiErr::internal(format!("The optimizer returned {} weights, not 34.", w.len())))?;
    Ok(Some(Fitted { weights, improvement: (default_loss - fitted_loss) / default_loss }))
}

fn train(train_set: Vec<FSRSItem>, card_ids: Vec<i64>) -> ApiResult<Vec<f32>> {
    compute_parameters(ComputeParametersInput {
        train_set,
        card_ids: Some(card_ids),
        enable_sched_penalties: true,
        ..ComputeParametersInput::default()
    })
    .map_err(failed)
}

fn failed(e: FSRSError) -> ApiErr {
    ApiErr::internal(format!("Fitting the scheduler failed: {e}"))
}

/// One item per review after a card's first: that card's reviews up to it, elapsed time in fractional days. Ordered
/// by review time (the optimizer's recency weights and the held-out tail rely on it), with each item's card index.
fn training_items(logs: &[ReviewLog]) -> (Vec<FSRSItem>, Vec<i64>) {
    let mut cards: HashMap<&str, (i64, Vec<FSRSReview>, Ms)> = HashMap::new();
    let mut items = Vec::new();
    let mut card_ids = Vec::new();
    for log in logs {
        let next_id = i64::try_from(cards.len()).unwrap_or(i64::MAX);
        let (id, reviews, last) = cards.entry(log.card_id.as_str()).or_insert((next_id, Vec::new(), log.at));
        let delta_t = if reviews.is_empty() { 0.0 } else { ((log.at - *last).max(0) as f64 / DAY as f64) as f32 };
        reviews.push(FSRSReview { rating: rating(log.rating), delta_t });
        *last = log.at;
        if reviews.len() > 1 {
            items.push(FSRSItem { reviews: reviews.clone() });
            card_ids.push(*id);
        }
    }
    (items, card_ids)
}

const DAY: Ms = 86_400_000;

fn rating(r: Rating) -> u32 {
    match r {
        Rating::Again => 1,
        Rating::Hard => 2,
        Rating::Good => 3,
        Rating::Easy => 4,
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum Scope {
    /// Memories saved by another scheduler model (FSRS-6).
    Stale,
    All,
}

/// Rebuilds a course's card memories from their review logs with `weights` (see [`session::rebuild`]); answers how
/// many changed. Review logs are only read.
fn rebuild_course(c: &Connection, course_id: &str, weights: &Weights, scope: Scope, now: Ms) -> ApiResult<usize> {
    let course = db::course(c, course_id)?;
    let params = Params::with_weights(*weights, course.settings.target_retention);
    let logs = db::logs(c, course_id)?;
    let mut by_card: HashMap<&str, Vec<&ReviewLog>> = HashMap::new();
    for log in &logs {
        by_card.entry(log.card_id.as_str()).or_default().push(log);
    }
    let mut changed = 0;
    for mut card in db::cards(c, course_id)? {
        if scope == Scope::Stale && card.memory.model == MODEL {
            continue;
        }
        let card_logs = by_card.get(card.id.as_str()).map_or(&[][..], Vec::as_slice);
        let memory = session::rebuild(&card, card_logs, &params, course.exam_at, now);
        if memory != card.memory {
            card.memory = memory;
            db::update_card(c, &card)?;
            changed += 1;
        }
    }
    Ok(changed)
}

/// At startup: rebuilds every memory the FSRS-6 scheduler saved, one transaction per course. Idempotent: rebuilt
/// memories are model 7 and skipped next time. Answers how many cards were rebuilt.
pub fn rebuild_stale(c: &mut Connection) -> ApiResult<usize> {
    let weights = db::weights(c)?;
    let now = now_ms();
    let mut total = 0;
    for course in db::courses(c)? {
        let tx = c.transaction()?;
        total += rebuild_course(&tx, &course.id, &weights, Scope::Stale, now)?;
        tx.commit()?;
    }
    Ok(total)
}

#[cfg(test)]
mod tests;
