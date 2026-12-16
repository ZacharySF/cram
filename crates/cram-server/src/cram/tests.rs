//! Time-aware planning against a real database, without agents: the 006 migration (Strict → Auto once, with the
//! plan notice), settings, unit flags, a cram session from start to stop, the review queue scope, and the plain sheet.

use std::sync::Arc;

use tokio::sync::broadcast;
use tokio_util::sync::CancellationToken;

use super::*;
use crate::agent::Agents;
use crate::app::App;
use crate::db::Db;
use crate::ops::{GATING_NOTICE, default_settings, plan_in};
use crate::share::Imports;
use crate::share_client::ShareClient;

const HOUR: Ms = 3_600_000;

fn app(tag: &str) -> Arc<App> {
    let data = std::env::temp_dir().join(format!("cram-crunch-{tag}-{}", new_id()));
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
        fitting: Default::default(),
        together: Default::default(),
        auth: Default::default(),
    })
}

/// Four chained units with two cards each, the exam `hours` from now.
async fn course(app: &Arc<App>, hours: i64) -> (Course, Vec<Unit>) {
    let course = app
        .create_course(NewCourse {
            title: "Calculus".into(),
            subject: "MATH 151".into(),
            exam_at: Some(now_ms() + hours * HOUR),
            exam_label: "Final exam".into(),
            settings: None,
            visibility: None,
        })
        .await
        .expect("course");
    let mut units: Vec<Unit> = Vec::new();
    for title in ["Vectors", "Limits", "Derivatives", "Chain rule"] {
        let input = UnitInput {
            title: title.into(),
            summary: format!("{title} summary"),
            objectives: vec![format!("Compute {title}")],
            est_minutes: 45,
            weight: 2,
            module: "Calculus".into(),
            source_refs: vec![],
        };
        let u = app.create_unit(course.id.clone(), input).await.expect("unit");
        if let Some(prev) = units.last() {
            app.link(Prereq { from: prev.id.clone(), to: u.id.clone() }).await.expect("edge");
        }
        let cards = (1..=2)
            .map(|i| CardInput {
                unit_id: u.id.clone(),
                kind: CardKind::Basic,
                front: format!("{title} card {i}"),
                back: format!("{title} answer {i}"),
                explanation: String::new(),
                hint: String::new(),
                source_locator: String::new(),
                provenance: None,
            })
            .collect();
        app.create_cards(u.id.clone(), cards, Origin::User).await.expect("cards");
        units.push(u);
    }
    (course, units)
}

fn settings_patch(settings: CourseSettings) -> CoursePatch {
    CoursePatch {
        title: None,
        subject: None,
        exam_at: None,
        clear_exam: None,
        exam_label: None,
        visibility: None,
        settings: Some(settings),
    }
}

#[tokio::test]
async fn migration_moves_strict_courses_to_auto_once_with_a_notice() {
    let dir = std::env::temp_dir().join(format!("cram-crunch-migrate-{}", new_id()));
    std::fs::create_dir_all(&dir).expect("dir");
    let path = dir.join("cram.db");
    let strict = CourseSettings { gating: Gating::Strict, ..default_settings() };
    let mut old = serde_json::to_value(&strict).expect("json");
    // Settings written before bedtime and wake existed.
    if let Some(o) = old.as_object_mut() {
        o.remove("bedtime");
        o.remove("wake");
    }
    {
        let c = Connection::open(&path).expect("open");
        for sql in [
            include_str!("../../migrations/001_init.sql"),
            include_str!("../../migrations/002_sharing.sql"),
            include_str!("../../migrations/003_priming.sql"),
            include_str!("../../migrations/004_priming_hash.sql"),
            include_str!("../../migrations/005_lessons.sql"),
        ] {
            c.execute_batch(sql).expect("old migration");
        }
        c.pragma_update(None, "user_version", 5).expect("version");
        for (id, settings) in [("strict", old.to_string()), ("soft", old.to_string().replace("strict", "soft"))] {
            c.execute(
                "INSERT INTO courses (id, title, subject, exam_at, exam_label, settings, created_at) \
                 VALUES (?1, 'Old', 'MATH 151', ?2, 'Final exam', ?3, 1)",
                rusqlite::params![id, now_ms() + 34 * HOUR, settings],
            )
            .expect("course");
        }
    }
    let db = Db::open(&path).expect("migrate");
    let (strict, soft, notes) = db
        .call(|c| Ok((db::course(c, "strict")?, db::course(c, "soft")?, plan_in(c, "strict")?.notes)))
        .await
        .expect("read");
    assert_eq!(strict.settings.gating, Gating::Auto);
    assert_eq!((strict.settings.bedtime.as_str(), strict.settings.wake.as_str()), ("23:30", "07:30"));
    assert_eq!(soft.settings.gating, Gating::Soft, "only Strict was the old default");
    assert_eq!(notes.first().map(String::as_str), Some(GATING_NOTICE));
    let soft_notes = db.call(|c| Ok(plan_in(c, "soft")?.notes)).await.expect("plan");
    assert!(!soft_notes.iter().any(|n| n == GATING_NOTICE));

    // Back to Strict by hand: the notice goes, and reopening never migrates again.
    db.call(|c| {
        let mut x = db::course(c, "strict")?;
        x.settings.gating = Gating::Strict;
        db::update_course(c, &x)
    })
    .await
    .expect("undo");
    drop(db);
    let db = Db::open(&path).expect("reopen");
    let (course, notes) = db.call(|c| Ok((db::course(c, "strict")?, plan_in(c, "strict")?.notes))).await.expect("read");
    assert_eq!(course.settings.gating, Gating::Strict);
    assert!(!notes.iter().any(|n| n == GATING_NOTICE));
}

#[tokio::test]
async fn bedtime_and_wake_are_settings() {
    let app = app("settings");
    let (course, _) = course(&app, 34).await;
    assert_eq!(course.settings.gating, Gating::Auto, "Auto is the new default");
    let late = CourseSettings { bedtime: "01:15".into(), wake: "09:00".into(), ..course.settings.clone() };
    let saved = app.patch_course(course.id.clone(), settings_patch(late)).await.expect("patch");
    assert_eq!((saved.settings.bedtime.as_str(), saved.settings.wake.as_str()), ("01:15", "09:00"));
    let bad = CourseSettings { bedtime: "late".into(), ..course.settings };
    assert!(app.patch_course(course.id, settings_patch(bad)).await.is_err());
}

#[tokio::test]
async fn a_course_look_is_a_setting() {
    let app = app("look");
    let (course, _) = course(&app, 34).await;
    assert_eq!(course.settings.look, None, "a new course follows the app's look");
    let plum = CourseSettings { look: Some(PaletteId::Plum), ..course.settings.clone() };
    let saved = app.patch_course(course.id.clone(), settings_patch(plum)).await.expect("patch");
    assert_eq!(saved.settings.look, Some(PaletteId::Plum));
    let id = course.id.clone();
    let read = app.db.call(move |c| db::course(c, &id)).await.expect("read");
    assert_eq!(read.settings.look, Some(PaletteId::Plum), "stored with the settings");
    let back = CourseSettings { look: None, ..read.settings };
    let saved = app.patch_course(course.id, settings_patch(back)).await.expect("clear");
    assert_eq!(saved.settings.look, None);
}

#[test]
fn settings_read_without_a_look_or_with_one_this_build_lacks() {
    let mut v = serde_json::to_value(default_settings()).expect("json");
    let o = v.as_object_mut().expect("object");
    o.remove("look");
    let s: CourseSettings = serde_json::from_value(v.clone()).expect("no look");
    assert_eq!(s.look, None);
    v["look"] = "moss".into();
    assert_eq!(serde_json::from_value::<CourseSettings>(v.clone()).expect("moss").look, Some(PaletteId::Moss));
    v["look"] = "neon".into();
    assert_eq!(
        serde_json::from_value::<CourseSettings>(v).expect("unknown").look,
        None,
        "a newer palette reads as none"
    );
}

#[test]
fn settings_saved_before_the_options_existed_read_with_flashcards_and_pretest_on() {
    let mut v = serde_json::to_value(default_settings()).expect("json");
    let o = v.as_object_mut().expect("object");
    o.remove("flashcards");
    o.remove("pretest");
    let s: CourseSettings = serde_json::from_value(v).expect("old settings");
    assert!(s.flashcards && s.pretest);
}

#[tokio::test]
async fn flashcards_off_hides_every_card_and_turning_them_on_brings_them_back() {
    let app = app("flashcards");
    let (course, units) = course(&app, 24 * 20).await;
    let reviewing = |p: &Plan| p.days.iter().flat_map(|d| &d.items).filter(|it| plan::reviews_cards(it.kind)).count();
    let shown = |g: &CourseGraph| g.states.iter().map(|s| (s.cards_total, s.cards_due)).collect::<Vec<_>>();
    let graph = app.graph(course.id.clone()).await.expect("graph");
    let plan = app.plan(course.id.clone()).await.expect("plan");
    assert!(shown(&graph).iter().all(|&(total, _)| total == 2));
    assert!(reviewing(&plan) > 0);

    let off = CourseSettings { flashcards: false, ..course.settings.clone() };
    app.patch_course(course.id.clone(), settings_patch(off)).await.expect("off");
    let g = app.graph(course.id.clone()).await.expect("graph");
    assert!(shown(&g).iter().all(|&s| s == (0, 0)), "nothing for the bell or Home to announce: {:?}", shown(&g));
    assert_eq!(reviewing(&app.plan(course.id.clone()).await.expect("plan")), 0);
    let input = CardInput {
        unit_id: units[0].id.clone(),
        kind: CardKind::Basic,
        front: "New?".into(),
        back: "No.".into(),
        explanation: String::new(),
        hint: String::new(),
        source_locator: String::new(),
        provenance: None,
    };
    assert!(app.create_cards(units[0].id.clone(), vec![input.clone()], Origin::Agent).await.is_err());
    let kept = app.list_cards(course.id.clone(), None).await.expect("cards");
    assert_eq!(kept.len(), 8, "every card is kept");

    app.patch_course(course.id.clone(), settings_patch(course.settings.clone())).await.expect("on");
    let g = app.graph(course.id.clone()).await.expect("graph");
    assert_eq!(shown(&g), shown(&graph));
    let back = app.plan(course.id.clone()).await.expect("plan");
    assert_eq!(lessons(&back), lessons(&plan));
    assert!(reviewing(&back) > 0);
    assert_eq!(app.list_cards(course.id.clone(), None).await.expect("cards"), kept);
    assert!(app.create_cards(units[0].id.clone(), vec![input], Origin::Agent).await.is_ok());
}

#[tokio::test]
async fn without_a_pretest_the_plan_starts_with_learning_and_turning_it_on_brings_it_back() {
    let app = app("pretest");
    let (course, _) = course(&app, 24 * 20).await;
    let first = |p: &Plan| p.days[0].items.iter().find(|it| !plan::reviews_cards(it.kind)).map(|it| it.kind);
    let plan = app.plan(course.id.clone()).await.expect("plan");
    assert_eq!(first(&plan), Some(PlanItemKind::Prime), "Find what you know comes first");

    let off = CourseSettings { pretest: false, ..course.settings.clone() };
    app.patch_course(course.id.clone(), settings_patch(off)).await.expect("off");
    let p = app.plan(course.id.clone()).await.expect("plan");
    assert_eq!(first(&p), Some(PlanItemKind::Learn), "Continue goes straight to learning");
    assert!(
        p.days.iter().flat_map(|d| &d.items).all(|it| !matches!(it.kind, PlanItemKind::Prime | PlanItemKind::ProveIt))
    );

    app.patch_course(course.id.clone(), settings_patch(course.settings.clone())).await.expect("on");
    assert_eq!(lessons(&app.plan(course.id.clone()).await.expect("plan")), lessons(&plan));
}

/// What a plan has each day other than card reviews, whose days follow the clock to the millisecond.
fn lessons(p: &Plan) -> Vec<Vec<(PlanItemKind, Option<Id>, u16)>> {
    p.days
        .iter()
        .map(|d| {
            d.items
                .iter()
                .filter(|it| !plan::reviews_cards(it.kind))
                .map(|it| (it.kind, it.unit_id.clone(), it.minutes))
                .collect()
        })
        .collect()
}

#[tokio::test]
async fn flags_are_stored_per_unit_and_follow_the_plan() {
    let app = app("flags");
    let (course, units) = course(&app, 34).await;
    let mut rx = app.events.subscribe();
    let u =
        app.set_unit_flag(units[0].id.clone(), UnitFlagPatch { flag: Some(UnitFlag::Excluded) }).await.expect("flag");
    assert_eq!(u.flag, Some(UnitFlag::Excluded));
    let mut plan_changed = false;
    while let Ok(e) = rx.try_recv() {
        plan_changed |= matches!(e, Event::PlanChanged { .. });
    }
    assert!(plan_changed);
    let plan = app.plan(course.id.clone()).await.expect("plan");
    assert!(!plan.units.iter().any(|c| c.unit_id == units[0].id && c.depth.is_some()), "excluded never planned");
    let pinned =
        app.set_unit_flag(units[3].id.clone(), UnitFlagPatch { flag: Some(UnitFlag::Pinned) }).await.expect("pin");
    assert_eq!(pinned.flag, Some(UnitFlag::Pinned));
    let cleared = app.set_unit_flag(units[0].id.clone(), UnitFlagPatch { flag: None }).await.expect("clear");
    assert_eq!(cleared.flag, None);
    app.delete_unit(units[3].id.clone()).await.expect("delete");
    let left: i64 = app
        .db
        .call(|c| Ok(c.query_row("SELECT COUNT(*) FROM course_unit_flags", [], |r| r.get(0))?))
        .await
        .expect("count");
    assert_eq!(left, 0, "a deleted unit's flag goes with it");
}

#[tokio::test]
async fn a_cram_session_runs_from_start_to_stop() {
    let app = app("session");
    let (course, units) = course(&app, 34).await;
    assert_eq!(current(&app, course.id.clone()).await.expect("none"), None);
    assert!(start(&app, course.id.clone(), StartCram { minutes: 0 }).await.is_err());

    let s = start(&app, course.id.clone(), StartCram { minutes: 60 }).await.expect("start");
    assert!(!s.blocks.is_empty());
    assert!(s.blocks.iter().map(|b| u32::from(b.minutes)).sum::<u32>() <= 60);
    assert!(s.blocks.iter().all(|b| b.status == CramBlockStatus::Pending));
    let i = s.blocks.iter().position(teaches).expect("a lesson block");
    assert!(units.iter().any(|u| s.blocks[i].unit_id.as_ref() == Some(&u.id)));
    assert_eq!(current(&app, course.id.clone()).await.expect("open").map(|x| x.id), Some(s.id.clone()));

    // Without agents the block still starts; it just has no chat.
    let started = start_block(&app, s.id.clone(), i).await.expect("start block");
    assert_eq!(started.blocks[i].status, CramBlockStatus::Active);
    assert!(started.blocks[i].started_at.is_some());
    let done = finish_block(&app, s.id.clone(), i, CramBlockStatus::Done).await.expect("done");
    assert_eq!(done.blocks[i].status, CramBlockStatus::Done);
    assert!(start_block(&app, s.id.clone(), i).await.is_err(), "a done block is over");

    // Starting again replaces the open session.
    let again = start(&app, course.id.clone(), StartCram { minutes: 30 }).await.expect("restart");
    let old = app.db.call(move |c| db::cram(c, &s.id)).await.expect("old");
    assert!(old.finished_at.is_some());
    assert!(old.blocks.iter().all(|b| !open_block(b)));

    let stopped = stop(&app, again.id.clone()).await.expect("stop");
    assert!(stopped.finished_at.is_some());
    assert_eq!(current(&app, course.id).await.expect("none"), None);
}

#[tokio::test]
async fn crunch_review_queue_leaves_out_uncovered_units() {
    let app = app("queue");
    let (course, units) = course(&app, 34).await;
    app.set_unit_flag(units[0].id.clone(), UnitFlagPatch { flag: Some(UnitFlag::Excluded) }).await.expect("flag");
    let q = app
        .queue(ReviewQuery { course_id: course.id.clone(), unit_ids: vec![], minutes: Some(120), extra: true })
        .await
        .expect("queue");
    let ids: Vec<Id> = q.items.iter().map(|i| i.card.unit_id.clone()).collect();
    assert!(!ids.contains(&units[0].id), "an excluded unit's cards aren't scheduled before the exam");
}

#[tokio::test]
async fn the_sheet_without_agents_comes_from_card_backs_with_confident_misses() {
    let app = app("sheet");
    let (course, units) = course(&app, 34).await;
    let card = db_cards(&app, &units[3].id).await.remove(0);
    let wrong = GradeInput {
        card_id: card.id,
        rating: Rating::Again,
        confidence: Some(Confidence::Sure),
        response: "f'(g'(x))".into(),
        elapsed_ms: 4000,
    };
    app.grade(wrong).await.expect("grade");
    let sheet = crate::sheet::get(&app, course.id.clone()).await.expect("sheet");
    assert!(!sheet.written);
    assert!(!sheet.updating);
    assert!(!sheet.sections.is_empty());
    let chain = sheet.sections.iter().find(|s| s.unit_id == units[3].id).expect("chain rule covered");
    assert!(chain.body.contains("Chain rule answer 1"));
    assert_eq!(chain.your_misses, vec!["Chain rule card 1: you said f'(g'(x)); it's Chain rule answer 1.".to_owned()]);
    assert!(crate::sheet::regenerate(&app, course.id).await.is_err(), "regenerating needs an agent");
}

async fn db_cards(app: &Arc<App>, unit_id: &str) -> Vec<Card> {
    let id = unit_id.to_owned();
    app.db.call(move |c| db::unit_cards(c, &id)).await.expect("cards")
}
