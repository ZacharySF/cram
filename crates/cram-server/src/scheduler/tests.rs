//! The FSRS-7 scheduler against a real database: the startup rebuild of memories the FSRS-6 scheduler saved, and a
//! fit on simulated reviews pooled across two courses, compared, adopted and rebuilt.

use std::sync::Arc;

use cram_core::fsrs::{DEFAULT_WEIGHTS, new_memory, review};
use tokio::sync::broadcast;
use tokio_util::sync::CancellationToken;

use super::*;
use crate::agent::Agents;
use crate::app::{Snapshot, new_id};
use crate::db::Db;
use crate::share::Imports;
use crate::share_client::ShareClient;

const MINUTE: Ms = 60_000;
const HOUR: Ms = 60 * MINUTE;

fn app(tag: &str) -> Arc<App> {
    let data = std::env::temp_dir().join(format!("cram-scheduler-{tag}-{}", new_id()));
    std::fs::create_dir_all(data.join("courses")).expect("data dir");
    let (events, _) = broadcast::channel(256);
    Arc::new(App {
        db: Db::open(&data.join("cram.db")).expect("db"),
        events,
        data,
        agents: Agents::new(None),
        shutdown: CancellationToken::new(),
        share: ShareClient::new("http://127.0.0.1:9"),
        imports: Imports::default(),
        fitting: Fitting::default(),
        together: Default::default(),
        auth: Default::default(),
    })
}

/// A course with one unit of `n` cards, the exam three weeks out.
async fn course(app: &Arc<App>, title: &str, n: usize) -> (Course, Vec<Card>) {
    let course = app
        .create_course(NewCourse {
            title: title.into(),
            subject: "MATH 151".into(),
            exam_at: Some(now_ms() + 21 * DAY),
            exam_label: "Final exam".into(),
            settings: None,
            visibility: None,
        })
        .await
        .expect("course");
    let unit = app
        .create_unit(
            course.id.clone(),
            UnitInput {
                title: format!("{title} unit"),
                summary: String::new(),
                objectives: vec![],
                est_minutes: 30,
                weight: 2,
                module: "M".into(),
                source_refs: vec![],
            },
        )
        .await
        .expect("unit");
    let inputs = (0..n)
        .map(|i| CardInput {
            unit_id: unit.id.clone(),
            kind: CardKind::Basic,
            front: format!("{title} {i}"),
            back: format!("answer {i}"),
            explanation: String::new(),
            hint: String::new(),
            source_locator: String::new(),
            provenance: None,
        })
        .collect();
    let cards = app.create_cards(unit.id, inputs, Origin::User).await.expect("cards");
    (course, cards)
}

fn log(card: &Card, at: Ms, rating: Rating) -> ReviewLog {
    ReviewLog {
        id: new_id(),
        card_id: card.id.clone(),
        unit_id: card.unit_id.clone(),
        at,
        rating,
        confidence: None,
        response: String::new(),
        predicted: 0.0,
        elapsed_ms: 3000,
        confident_error: false,
    }
}

/// A memory as the FSRS-6 scheduler saved it: no model, no fast trace.
fn fsrs6_json(memory: Memory) -> String {
    let mut v = serde_json::to_value(memory).expect("json");
    let o = v.as_object_mut().expect("object");
    o.remove("model");
    o.remove("stabilityFast");
    v.to_string()
}

#[tokio::test]
async fn startup_rebuild_turns_fsrs6_memories_into_fsrs7_once() {
    let app = app("rebuild");
    let (course, cards) = course(&app, "Calculus", 4).await;
    let t = now_ms() - 10 * DAY;
    let reviewed = [(t, Rating::Good), (t + 10 * MINUTE, Rating::Good), (t + 3 * DAY, Rating::Again)];
    let (cid, c0, c1, c2) = (course.id.clone(), cards[0].clone(), cards[1].clone(), cards[2].clone());
    let before = app
        .db
        .call(move |c| {
            for (at, rating) in reviewed {
                db::insert_log(c, &cid, &log(&c0, at, rating))?;
            }
            let set = |id: &str, json: String| c.execute("UPDATE cards SET memory = ?2 WHERE id = ?1", [id, &json]);
            // Reviewed three times by FSRS-6; priming-seeded as Known at `t`; New.
            let old = |stability, difficulty, last: Ms, reps, lapses, phase| Memory {
                phase,
                stability,
                difficulty,
                due: last + DAY,
                last_review: Some(last),
                reps,
                lapses,
                ..new_memory(t)
            };
            set(&c0.id, fsrs6_json(old(1.54, 7.39, t + 3 * DAY, 3, 1, Phase::Relearning)))?;
            set(&c1.id, fsrs6_json(old(2.3065, 2.118, t, 1, 0, Phase::Review)))?;
            set(&c2.id, fsrs6_json(new_memory(t)))?;
            Ok((db::cards(c, &cid)?, db::logs(c, &cid)?))
        })
        .await
        .expect("seed");
    assert!(before.0[..3].iter().all(|x| x.memory.model == 6));

    let rebuilt = app.db.call(rebuild_stale).await.expect("rebuild");
    assert_eq!(rebuilt, 3);
    let cid = course.id.clone();
    let (after, logs) = app.db.call(move |c| Ok((db::cards(c, &cid)?, db::logs(c, &cid)?))).await.expect("read");
    assert!(after.iter().all(|x| x.memory.model == MODEL));
    assert_eq!(logs, before.1, "review logs are never modified");

    // Replayed: what grading those reviews under FSRS-7 leaves.
    let p = Params::new(course.settings.target_retention);
    let card_logs: Vec<&ReviewLog> = logs.iter().collect();
    assert_eq!(after[0].memory, session::rebuild(&before.0[0], &card_logs, &p, course.exam_at, now_ms()));
    assert_eq!((after[0].memory.phase, after[0].memory.reps, after[0].memory.lapses), (Phase::Relearning, 3, 1));
    // Seeded again at the original seed time, and spaced out (FSRS-7's first Good is about 5 days).
    let seeded = after[1].memory;
    assert_eq!((seeded.phase, seeded.last_review, seeded.reps), (Phase::Review, Some(t), 1));
    assert_eq!(seeded.stability, DEFAULT_WEIGHTS[2]);
    assert!(seeded.due >= t + 3 * DAY, "seeded card due {} days after seeding", (seeded.due - t) / DAY);
    // New stays New and due; FSRS-7 memories are untouched.
    assert_eq!(after[2].memory, new_memory(t));
    assert_eq!(after[3], before.0[3]);

    assert_eq!(app.db.call(rebuild_stale).await.expect("again"), 0, "idempotent");
}

/// Deterministic uniform draws in [0, 1).
struct Rng(u64);

impl Rng {
    fn next(&mut self) -> f64 {
        self.0 = self.0.wrapping_add(0x9E37_79B9_7F4A_7C15);
        let mut z = self.0;
        z = (z ^ (z >> 30)).wrapping_mul(0xBF58_476D_1CE4_E5B9);
        z = (z ^ (z >> 27)).wrapping_mul(0x94D0_49BB_1331_11EB);
        ((z ^ (z >> 31)) >> 11) as f64 / (1u64 << 53) as f64
    }
}

/// The simulated history ends here (2026-11-29), so the same reviews come out on every run.
const SIM_END: Ms = 1_796_000_000_000;

/// A learner who forgets much faster than the defaults assume, reviewing each card when it comes due (give or take
/// a few hours) over five months.
fn simulate(cards: &[Card], rng: &mut Rng) -> Vec<ReviewLog> {
    let mut truth = DEFAULT_WEIGHTS;
    truth[..4].copy_from_slice(&[0.05, 0.5, 1.0, 3.0]);
    truth[7] = 1.2;
    let truth = Params::with_weights(truth, 0.9);
    let mut logs = Vec::new();
    for card in cards {
        let fuzz = rng.next().to_bits();
        let mut memory = new_memory(SIM_END);
        let mut at = SIM_END - 150 * DAY + (rng.next() * 30.0 * DAY as f64) as Ms;
        while at < SIM_END {
            let recalled = rng.next() < truth.recall(&memory, at);
            let rating = match (recalled, rng.next()) {
                (false, _) => Rating::Again,
                (true, x) if x < 0.1 => Rating::Hard,
                (true, x) if x > 0.9 => Rating::Easy,
                _ => Rating::Good,
            };
            logs.push(log(card, at, rating));
            memory = review(&memory, rating, at, &truth, None, fuzz);
            at = memory.due + (rng.next() * 6.0 * HOUR as f64) as Ms;
        }
    }
    logs
}

#[tokio::test]
async fn fit_on_pooled_reviews_adopts_better_weights_and_rebuilds_every_card() {
    let app = app("fit");
    let (a, a_cards) = course(&app, "Calculus", 46).await;
    let (b, b_cards) = course(&app, "Physics", 46).await;

    let info = scheduler_info(&app).await;
    assert_eq!((info.model.as_str(), info.fitted, info.reviews, info.needed), ("FSRS-7", false, 0, NEEDED));
    let err = fit(&app).await.expect_err("too few reviews");
    assert_eq!(err.status, axum::http::StatusCode::CONFLICT);

    let now = now_ms();
    assert!(SIM_END < now);
    let mut rng = Rng(7);
    let mut logs = simulate(&a_cards, &mut rng);
    let b_logs = simulate(&b_cards, &mut rng);
    let (aid, bid) = (a.id.clone(), b.id.clone());
    let split = logs.len();
    logs.extend(b_logs);
    let total = logs.len();
    assert!(total >= 1800, "{total} simulated reviews");
    app.db
        .call(move |c| {
            let tx = c.transaction()?;
            for (i, l) in logs.iter().enumerate() {
                db::insert_log(&tx, if i < split { &aid } else { &bid }, l)?;
            }
            tx.commit()?;
            Ok(())
        })
        .await
        .expect("logs");

    let info = fit(&app).await.expect("fit");
    assert!(info.fitted && !info.fitting && info.error.is_empty(), "{info:?}");
    assert_eq!(info.reviews, u32::try_from(total).unwrap());
    let improvement = info.improvement.expect("improvement");
    assert!(improvement > 0.0 && improvement < 1.0, "{improvement}");
    assert!(info.fitted_at.is_some_and(|at| at >= now));

    // Every card of both courses is rebuilt from its logs with the adopted weights, and views use them.
    for course in [a, b] {
        let id = course.id.clone();
        let (weights, cards, logs, row, snapshot_weights) = app
            .db
            .call(move |c| {
                Ok((
                    db::weights(c)?,
                    db::cards(c, &id)?,
                    db::logs(c, &id)?,
                    db::scheduler(c)?,
                    Snapshot::load(c, &id)?.weights,
                ))
            })
            .await
            .expect("read");
        assert_ne!(weights, DEFAULT_WEIGHTS);
        assert_eq!(snapshot_weights, weights);
        assert_eq!(row.fit_reviews, u32::try_from(total).unwrap());
        let p = Params::with_weights(weights, course.settings.target_retention);
        for card in &cards {
            let card_logs: Vec<&ReviewLog> = logs.iter().filter(|l| l.card_id == card.id).collect();
            let want = session::rebuild(card, &card_logs, &p, course.exam_at, now_ms());
            // Memories and weights go through JSON in SQLite: equal up to the last bit of a float.
            let (got, close) = (card.memory, |a: f64, b: f64| (a - b).abs() <= 1e-9 * b.abs().max(1.0));
            assert_eq!(
                (got.phase, got.due, got.last_review, got.reps),
                (want.phase, want.due, want.last_review, want.reps)
            );
            assert_eq!((got.lapses, got.model), (want.lapses, want.model));
            assert!(close(got.stability, want.stability) && close(got.stability_fast, want.stability_fast), "{got:?}");
            assert!(close(got.difficulty, want.difficulty), "{got:?}");
            assert_eq!(got.reps as usize, card_logs.len());
        }
    }
}

async fn scheduler_info(app: &Arc<App>) -> SchedulerInfo {
    info(app).await.expect("info")
}
