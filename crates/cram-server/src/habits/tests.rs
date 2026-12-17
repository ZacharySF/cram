//! Tutor habits against a real database, without agents: mistake memory from quiz misses (kept, fixed by a right
//! twin, deleted, capped, off), what a tutor chat starts from, the surprise review counting on its older unit, and a
//! profile stored before habits.

use std::sync::Arc;

use tokio::sync::broadcast;
use tokio_util::sync::CancellationToken;

use super::*;
use crate::agent::{Agents, chat};
use crate::app::App;
use crate::db::Db;
use crate::share::Imports;
use crate::share_client::ShareClient;

const DAY: Ms = 24 * 60 * 60 * 1000;

fn app() -> Arc<App> {
    let data = std::env::temp_dir().join(format!("cram-habits-{}", new_id()));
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
        auth: Default::default(),
        together: Default::default(),
    })
}

/// MATH 151 with two units: Implicit differentiation, then Limits at infinity.
async fn calculus(app: &Arc<App>) -> (Course, Vec<Unit>) {
    let course = app
        .create_course(NewCourse {
            title: "MATH 151".into(),
            subject: "Calculus".into(),
            exam_at: None,
            exam_label: String::new(),
            settings: None,
            visibility: None,
        })
        .await
        .expect("course");
    let mut units = Vec::new();
    for title in ["Implicit differentiation", "Limits at infinity"] {
        let input = UnitInput {
            title: title.into(),
            summary: String::new(),
            objectives: vec![format!("Use {title}")],
            est_minutes: 30,
            weight: 2,
            module: "Calculus".into(),
            source_refs: vec![],
        };
        units.push(app.create_unit(course.id.clone(), input).await.expect("unit"));
    }
    (course, units)
}

fn mcq(unit_id: &str, prompt: &str) -> Question {
    Question {
        id: new_id(),
        unit_id: unit_id.to_owned(),
        kind: QuestionKind::Mcq,
        prompt: prompt.to_owned(),
        choices: vec!["$2y$".into(), "$2yy'$".into(), "$y'$".into(), "$0$".into()],
        answer: "1".into(),
        tolerance: 0.01,
        explanation: "y depends on x.".into(),
        objective: "Find y′".into(),
        difficulty: 1,
    }
}

/// A finished practice quiz on `unit` with each question answered right or wrong (wrong picks choice 0).
async fn take(app: &Arc<App>, course: &Course, unit: &Unit, answers: &[(Question, bool)]) -> Quiz {
    let mut config = cram_core::quiz::default_config(QuizKind::Practice, vec![unit.id.clone()], course);
    config.count = u8::try_from(answers.len()).expect("count");
    let quiz = Quiz {
        id: new_id(),
        course_id: course.id.clone(),
        title: "Practice".into(),
        config,
        status: QuizStatus::Grading,
        questions: answers.iter().map(|(q, _)| q.clone()).collect(),
        plan: vec![],
        flagged: Vec::new(),
        answers: answers
            .iter()
            .map(|(q, right)| Answer {
                question_id: q.id.clone(),
                response: if *right { "1".into() } else { "0".into() },
                confidence: None,
                sure: None,
                score: Some(if *right { 1.0 } else { 0.0 }),
                feedback: String::new(),
                graded_by: GradedBy::Auto,
                elapsed_ms: 1000,
                note: String::new(),
                pass: None,
                card_id: None,
            })
            .collect(),
        score: None,
        passed: None,
        created_at: now_ms(),
        started_at: Some(now_ms()),
        finished_at: Some(now_ms()),
        error: String::new(),
    };
    let q = quiz.clone();
    app.db.call(move |c| db::insert_quiz(c, &q)).await.expect("quiz");
    app.settle_quiz(quiz.id).await.expect("settled")
}

async fn listed(app: &Arc<App>, unit: &Unit) -> Vec<MistakeNote> {
    let Json(ms) = unit_mistakes(State(Arc::clone(app)), Path(unit.id.clone())).await.expect("mistakes");
    ms
}

async fn habits_on(app: &Arc<App>, habits: Vec<Habit>) {
    crate::learning::patch(app, LearningPatch { habits: Some(habits), ..LearningPatch::default() })
        .await
        .expect("patch");
}

fn without(h: Habit) -> Vec<Habit> {
    core::defaults().into_iter().filter(|x| *x != h).collect()
}

#[tokio::test]
async fn a_quiz_miss_is_remembered_with_both_answers_and_can_be_deleted() {
    let app = app();
    let (course, units) = calculus(&app).await;
    take(&app, &course, &units[0], &[(mcq(&units[0].id, "d/dx of $y^2$?"), false), (mcq(&units[0].id, "ok"), true)])
        .await;
    let ms = listed(&app, &units[0]).await;
    assert_eq!(ms.len(), 1, "only the miss");
    assert_eq!(
        (ms[0].prompt.as_str(), ms[0].said.as_str(), ms[0].right.as_str()),
        ("d/dx of $y^2$?", "$2y$", "$2yy'$")
    );
    assert!(listed(&app, &units[1]).await.is_empty(), "per unit");

    let gone = forget(State(Arc::clone(&app)), Path(ms[0].id.clone())).await.expect("deleted");
    assert_eq!(gone, StatusCode::NO_CONTENT);
    assert!(listed(&app, &units[0]).await.is_empty());
    assert!(forget(State(Arc::clone(&app)), Path(ms[0].id.clone())).await.is_err(), "already gone");
}

#[tokio::test]
async fn mistake_memory_keeps_the_newest_five_and_nothing_while_off() {
    let app = app();
    let (course, units) = calculus(&app).await;
    habits_on(&app, without(Habit::MistakeMemory)).await;
    take(&app, &course, &units[0], &[(mcq(&units[0].id, "off"), false)]).await;
    assert!(listed(&app, &units[0]).await.is_empty(), "off: nothing remembered");

    habits_on(&app, core::defaults()).await;
    let seven: Vec<(Question, bool)> = (0..7).map(|i| (mcq(&units[0].id, &format!("miss {i}")), false)).collect();
    take(&app, &course, &units[0], &seven).await;
    let ms = listed(&app, &units[0]).await;
    assert_eq!(ms.len(), core::MAX_MISTAKES);
    assert_eq!(ms[0].prompt, "miss 6", "newest first");
}

#[tokio::test]
async fn a_twin_answered_right_fixes_the_miss_out_of_memory() {
    let app = app();
    let (course, units) = calculus(&app).await;
    let miss = mcq(&units[0].id, "d/dx of $y^2$?");
    take(&app, &course, &units[0], &[(miss, false)]).await;
    assert_eq!(listed(&app, &units[0]).await.len(), 1);
    // the queued twin, made and ready
    let twin = app
        .db
        .call(|c| {
            let (id, base): (String, String) =
                c.query_row("SELECT id, base_json FROM level_twins WHERE root IS NOT NULL", [], |r| {
                    Ok((r.get(0)?, r.get(1)?))
                })?;
            let base: Question = serde_json::from_str(&base).expect("base");
            let q = Question { id: id.clone(), prompt: "d/dx of $x y^2$?".into(), ..base };
            c.execute(
                "UPDATE level_twins SET status = 'ready', question_json = ?2 WHERE id = ?1",
                params![id, serde_json::to_string(&q).expect("json")],
            )?;
            Ok(q)
        })
        .await
        .expect("twin");
    take(&app, &course, &units[0], &[(twin, true)]).await;
    assert!(listed(&app, &units[0]).await.is_empty(), "fixed");
}

async fn tutor_chat(app: &Arc<App>, course: &Course, unit: &Unit) -> ChatRow {
    let row = chat::new_row(
        &course.id,
        format!("Learning {}", unit.title),
        ChatRole::Tutor,
        vec![unit.id.clone()],
        Effort::Normal,
    );
    let copy = row.clone();
    app.db.call(move |c| db::insert_chat(c, &copy)).await.expect("chat");
    row
}

async fn start(app: &Arc<App>, row: &ChatRow) -> Start {
    let id = row.chat.id.clone();
    app.db
        .call(move |c| {
            let row = db::chat(c, &id)?;
            let course = db::course(c, &row.chat.course_id)?;
            let units = db::units(c, &course.id)?;
            session(c, &row, &course, &units, db::learning(c)?.as_ref())
        })
        .await
        .expect("session")
}

#[tokio::test]
async fn a_tutor_chat_starts_from_its_units_mistakes_and_offers_level_five() {
    let app = app();
    let (course, units) = calculus(&app).await;
    take(&app, &course, &units[0], &[(mcq(&units[0].id, "d/dx of $y^2$?"), false)]).await;
    let uid = units[0].id.clone();
    app.db
        .call(move |c| Ok(c.execute("INSERT INTO unit_levels (unit_id, level) VALUES (?1, 5)", [uid])?))
        .await
        .expect("level 5");
    let row = tutor_chat(&app, &course, &units[0]).await;
    let s = start(&app, &row).await;
    assert!(s.block.contains("d/dx of $y^2$?"), "{}", s.block);
    assert!(s.block.contains("Level 5") && s.block.contains("Implicit differentiation"), "{}", s.block);
    assert_eq!(s.surprise, None, "the other unit was never studied");

    habits_on(&app, without(Habit::MistakeMemory).into_iter().filter(|h| *h != Habit::TeachBack).collect()).await;
    assert_eq!(start(&app, &row).await.block, "", "both off: nothing said");

    let other = tutor_chat(&app, &course, &units[1]).await;
    habits_on(&app, core::defaults()).await;
    assert!(!start(&app, &other).await.block.contains("d/dx of $y^2$?"), "another unit's mistakes stay out");
}

#[tokio::test]
async fn a_surprise_question_counts_on_its_older_unit_and_a_miss_drops_it() {
    let app = app();
    let (course, units) = calculus(&app).await;
    let (old, chat_unit) = (units[1].clone(), units[0].clone());
    let at = now_ms() - 5 * DAY;
    let oid = old.id.clone();
    app.db
        .call(move |c| {
            c.execute(
                "INSERT INTO level_tries (id, unit_id, source, ref, at, demand, correct, sure, from_memory) \
                 VALUES ('t1', ?1, 'quiz', 'q1', ?2, 1, 1, 0, 1)",
                params![oid, at],
            )?;
            c.execute("INSERT INTO unit_levels (unit_id, level, since) VALUES (?1, 2, ?2)", params![oid, at])?;
            Ok(())
        })
        .await
        .expect("studied a while ago");
    let row = tutor_chat(&app, &course, &chat_unit).await;
    let s = start(&app, &row).await;
    assert_eq!(s.surprise.as_deref(), Some(old.id.as_str()));
    assert!(s.block.contains("Limits at infinity") && s.block.contains("surprise: true"), "{}", s.block);

    // the tutor asks it: a card marked as the surprise, answered wrong
    let widget = Widget {
        id: new_id(),
        kind: WidgetKind::Choice,
        prompt: "lim (2x+1)/(x−3) as x → ∞?".into(),
        choices: vec!["2".into(), "0".into(), "∞".into(), "1".into()],
        answer: None,
        explanation: None,
        ask_confidence: false,
        ask_thinking: false,
        reply: None,
        flagged: false,
    };
    let m = ChatMessage {
        id: new_id(),
        chat_id: row.chat.id.clone(),
        author: Author::Agent,
        text: String::new(),
        tool: None,
        widget: Some(widget.clone()),
        at: now_ms(),
        entry_id: String::new(),
        lesson: None,
        outline: None,
        images: Vec::new(),
    };
    let (stored, wid, cid, oid) = (m.clone(), widget.id.clone(), row.chat.id.clone(), old.id.clone());
    app.db
        .call(move |c| {
            db::insert_message(c, &stored)?;
            db::set_widget_key(c, &wid, "2", "Divide by x.")?;
            begin_surprise(c, &wid, &cid, &oid)
        })
        .await
        .expect("asked");
    crate::levels::answered_widget(&app, &m, Some(false)).await;
    let (oid, cuid) = (old.id.clone(), chat_unit.id.clone());
    let (on_old, on_chat, level): (i64, i64, u8) = app
        .db
        .call(move |c| {
            let count = |u: &str| -> rusqlite::Result<i64> {
                c.query_row("SELECT COUNT(*) FROM level_tries WHERE unit_id = ?1 AND source = 'chat'", [u], |r| {
                    r.get(0)
                })
            };
            let level = c.query_row("SELECT level FROM unit_levels WHERE unit_id = ?1", [&oid], |r| r.get(0))?;
            Ok((count(&oid)?, count(&cuid)?, level))
        })
        .await
        .expect("tries");
    assert_eq!((on_old, on_chat), (1, 0), "it counts on the older unit, not the chat's");
    assert_eq!(level, 1, "a missed surprise review drops a level");
    assert_eq!(start(&app, &row).await.surprise, None, "one a day per chat");
}

#[tokio::test]
async fn no_surprise_while_that_habit_is_off() {
    let app = app();
    let (course, units) = calculus(&app).await;
    let (oid, at) = (units[1].id.clone(), now_ms() - 9 * DAY);
    app.db
        .call(move |c| {
            Ok(c.execute(
                "INSERT INTO level_tries (id, unit_id, source, ref, at, demand, correct, sure, from_memory) \
                 VALUES ('t1', ?1, 'quiz', 'q1', ?2, 1, 1, 0, 1)",
                params![oid, at],
            )?)
        })
        .await
        .expect("tried");
    let row = tutor_chat(&app, &course, &units[0]).await;
    assert!(start(&app, &row).await.surprise.is_some());
    habits_on(&app, without(Habit::SurpriseReview)).await;
    let s = start(&app, &row).await;
    assert_eq!((s.surprise, s.block.contains("surprise: true")), (None, false));
}

#[tokio::test]
async fn a_profile_stored_before_habits_has_the_default_habits() {
    let app = app();
    app.db
        .call(|c| {
            Ok(c.execute(
                "UPDATE account SET learning_json = '{\"recipe\":\"quiz\",\"devilsAdvocate\":false,\"strictness\":55}' \
                 WHERE id = 1",
                [],
            )?)
        })
        .await
        .expect("old profile");
    let p = crate::learning::profile(&app).await.expect("profile").expect("one");
    assert_eq!(p.habits, core::defaults());
    assert!(!p.devils_advocate);
}
