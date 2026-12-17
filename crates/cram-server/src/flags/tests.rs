//! Flagging against a real database, without agents, through the handlers and the wire: a quiz question flagged and
//! unflagged while the quiz is taken (left out of the score, the cards and the levels once it's settled), and a chat
//! question card (no level try and no readiness check while it's flagged).

use std::sync::Arc;

use axum::Json;
use axum::extract::{Path, State};
use rusqlite::params;
use serde::de::DeserializeOwned;
use serde_json::json;
use tokio::sync::broadcast;
use tokio_util::sync::CancellationToken;

use super::*;
use crate::agent::{Agents, lesson, workers};
use crate::app::{App, new_id, now_ms};
use crate::db::{ChatRow, Db};
use crate::share::Imports;
use crate::share_client::ShareClient;

fn app() -> Arc<App> {
    let data = std::env::temp_dir().join(format!("cram-flags-{}", new_id()));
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

async fn calculus(app: &Arc<App>) -> (Course, Unit) {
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
    let unit = app
        .create_unit(
            course.id.clone(),
            UnitInput {
                title: "Implicit differentiation".into(),
                summary: "Differentiate both sides.".into(),
                objectives: vec!["Find y′ implicitly".into()],
                est_minutes: 30,
                weight: 2,
                module: "Derivatives".into(),
                source_refs: vec![],
            },
        )
        .await
        .expect("unit");
    (course, unit)
}

/// A choice question whose right answer is choice 1.
fn mcq(unit_id: &str, prompt: &str) -> Question {
    Question {
        id: new_id(),
        unit_id: unit_id.to_owned(),
        kind: QuestionKind::Mcq,
        prompt: prompt.to_owned(),
        choices: vec!["1".into(), "2".into(), "3".into(), "4".into()],
        answer: "1".into(),
        tolerance: 0.01,
        explanation: "Because.".into(),
        objective: "Find y′ implicitly".into(),
        difficulty: 1,
    }
}

/// A practice quiz on `unit` being taken, with feedback after each question and how sure asked.
async fn taking(app: &Arc<App>, course: &Course, unit: &Unit, questions: &[Question]) -> Quiz {
    let mut config = cram_core::quiz::default_config(QuizKind::Practice, vec![unit.id.clone()], course);
    config.count = u8::try_from(questions.len()).expect("count");
    config.feedback = FeedbackTiming::Immediate;
    config.ask_confidence = true;
    let quiz = Quiz {
        id: new_id(),
        course_id: course.id.clone(),
        title: "Practice".into(),
        config,
        status: QuizStatus::InProgress,
        questions: questions.to_vec(),
        plan: vec![],
        answers: vec![],
        flagged: vec![],
        score: None,
        passed: None,
        created_at: now_ms(),
        started_at: Some(now_ms()),
        finished_at: None,
        error: String::new(),
    };
    let q = quiz.clone();
    app.db.call(move |c| db::insert_quiz(c, &q)).await.expect("quiz");
    quiz
}

/// What a handler answered, as the browser reads it off the wire.
fn wire<T: serde::Serialize + DeserializeOwned>(v: T) -> T {
    serde_json::from_str(&serde_json::to_string(&v).expect("json")).expect("decode")
}

async fn flag_question(app: &Arc<App>, quiz_id: &str, qid: &str, flagged: bool) -> ApiResult<Quiz> {
    let path = Path((quiz_id.to_owned(), qid.to_owned()));
    let Json(q) = flag_in_quiz(State(Arc::clone(app)), path, Json(QuestionFlag { flagged })).await?;
    Ok(wire(q))
}

async fn flag_card(app: &Arc<App>, widget_id: &str, flagged: bool) -> ApiResult<ChatMessage> {
    let Json(m) =
        flag_in_chat(State(Arc::clone(app)), Path(widget_id.to_owned()), Json(QuestionFlag { flagged })).await?;
    Ok(wire(m))
}

/// The unit's first tries (their refs) and how many twins are queued or ready for it.
async fn tries_and_twins(app: &Arc<App>, unit_id: &str) -> (Vec<String>, i64) {
    let id = unit_id.to_owned();
    app.db
        .call(move |c| {
            let mut stmt = c.prepare("SELECT ref FROM level_tries WHERE unit_id = ?1 ORDER BY at, rowid")?;
            let refs = stmt.query_map([&id], |r| r.get(0))?.collect::<rusqlite::Result<Vec<String>>>()?;
            let twins = c.query_row(
                "SELECT COUNT(*) FROM level_twins WHERE unit_id = ?1 AND status IN ('queued', 'ready')",
                params![id],
                |r| r.get(0),
            )?;
            Ok((refs, twins))
        })
        .await
        .expect("levels")
}

/// How many misses the unit's mistake memory keeps.
async fn remembered(app: &Arc<App>, unit_id: &str) -> usize {
    let id = unit_id.to_owned();
    app.db.call(move |c| crate::habits::mistakes(c, &id)).await.expect("mistakes").len()
}

#[tokio::test]
async fn a_flagged_quiz_question_does_not_count_and_no_new_one_is_made_from_it() {
    let app = app();
    let (course, unit) = calculus(&app).await;
    let qs = [mcq(&unit.id, "x² + y² = 1: y′?"), mcq(&unit.id, "xy = 1: y′?"), mcq(&unit.id, "e^y = x: y′?")];
    let quiz = taking(&app, &course, &unit, &qs).await;
    let answer = |q: &Question, response: &str| AnswerInput {
        question_id: q.id.clone(),
        response: response.into(),
        elapsed_ms: 1000,
        sure: Some(9),
        pass: None,
        typed: false,
    };
    // Right on the first; sure and wrong on the second, which is then flagged from its feedback.
    workers::answer(&app, quiz.id.clone(), answer(&qs[0], "1")).await.expect("right");
    workers::answer(&app, quiz.id.clone(), answer(&qs[1], "0")).await.expect("wrong");
    let q = flag_question(&app, &quiz.id, &qs[1].id, true).await.expect("flag");
    assert_eq!(q.flagged, [qs[1].id.clone()]);
    // The third is flagged before it's answered: while flagged it can't be answered; the flag comes off again.
    flag_question(&app, &quiz.id, &qs[2].id, true).await.expect("flag");
    assert!(workers::answer(&app, quiz.id.clone(), answer(&qs[2], "1")).await.is_err(), "flagged: not answered");
    let q = flag_question(&app, &quiz.id, &qs[2].id, false).await.expect("unflag");
    assert_eq!(q.flagged, [qs[1].id.clone()]);
    assert!(flag_question(&app, &quiz.id, "nope", true).await.is_err(), "only the quiz's own questions");
    workers::answer(&app, quiz.id.clone(), answer(&qs[2], "1")).await.expect("right");

    let done = workers::finish(&app, quiz.id.clone()).await.expect("finish");
    // 2 of the 2 that count, not 2 of 3; the flagged sure miss is no card, no first try, and gets no twin.
    assert_eq!((done.score, done.passed, done.flagged.len()), (Some(1.0), Some(true), 1));
    assert!(done.answers.iter().all(|a| a.card_id.is_none()), "a flagged miss is no card");
    let (tries, twins) = tries_and_twins(&app, &unit.id).await;
    assert_eq!(tries, [qs[0].id.clone(), qs[2].id.clone()]);
    assert_eq!(twins, 0, "no twin of a flagged question");
    assert_eq!(remembered(&app, &unit.id).await, 0, "a flagged miss stays out of mistake memory");
    // The flags are fixed once the quiz is finished.
    assert!(flag_question(&app, &quiz.id, &qs[1].id, false).await.is_err());
}

#[tokio::test]
async fn a_flagged_chat_card_is_no_level_try_and_no_readiness_check_until_the_flag_comes_off() {
    let app = app();
    let (course, unit) = calculus(&app).await;
    let chat = Chat {
        id: new_id(),
        course_id: course.id.clone(),
        title: "Learning".into(),
        role: ChatRole::Tutor,
        unit_ids: vec![unit.id.clone()],
        parent_id: None,
        excerpt: String::new(),
        branch_message_id: None,
        effort: Effort::Normal,
        style: None,
        strictness: None,
        status: ChatStatus::Idle,
        error: String::new(),
        created_at: 1,
        updated_at: 1,
    };
    let a = lesson::ask(
        json!({ "prompt": "xy = 1: y′?", "choices": ["-y/x", "y/x", "x/y", "xy"], "correct": 1, "explanation": "Product rule." }),
        QuestionTypes::MultipleChoice,
    )
    .expect("ask");
    let m = ChatMessage {
        id: new_id(),
        chat_id: chat.id.clone(),
        author: Author::Agent,
        text: String::new(),
        tool: None,
        widget: Some(Widget {
            id: "w1".into(),
            kind: a.kind,
            prompt: a.prompt,
            choices: a.choices,
            ask_confidence: true,
            ask_thinking: false,
            reply: None,
            flagged: false,
            answer: None,
            explanation: None,
        }),
        at: 2,
        entry_id: String::new(),
        lesson: None,
        outline: None,
        images: vec![],
    };
    let (key, why, chat_id, surprise_on) = (a.answer, a.explanation, chat.id.clone(), unit.id.clone());
    app.db
        .call(move |c| {
            db::insert_chat(c, &ChatRow { chat, session_file: String::new(), origin_key: None })?;
            db::insert_message(c, &m)?;
            // the chat's surprise review: flagged, it must not count on its unit either
            crate::habits::begin_surprise(c, "w1", &chat_id, &surprise_on)?;
            db::set_widget_key(c, "w1", &key, &why)
        })
        .await
        .expect("seed");
    // Not answered yet: nothing to flag.
    assert!(flag_card(&app, "w1", true).await.is_err(), "a card is flagged once it's answered");

    let wrong = WidgetReply {
        answer: "y/x".into(),
        confidence: None,
        sure: Some(9),
        thinking: String::new(),
        stuck: None,
        correct: None,
    };
    crate::agent::chat::widget_reply(&app, "w1".into(), wrong).await.expect("reply");
    let cid = course.id.clone();
    let checks = |app: &Arc<App>| {
        let (app, cid) = (Arc::clone(app), cid.clone());
        async move { app.db.call(move |c| db::tutor_checks(c, &cid)).await.expect("checks").len() }
    };
    assert_eq!((tries_and_twins(&app, &unit.id).await, checks(&app).await), ((vec!["w1".into()], 1), 1));
    assert_eq!(remembered(&app, &unit.id).await, 1);

    // Flagged: no first try, no twin of it, no readiness check, nothing in mistake memory.
    let m = flag_card(&app, "w1", true).await.expect("flag");
    assert!(m.widget.as_ref().is_some_and(|w| w.flagged));
    assert_eq!((tries_and_twins(&app, &unit.id).await, checks(&app).await), ((vec![], 0), 0));
    assert_eq!(remembered(&app, &unit.id).await, 0, "a flagged miss leaves mistake memory");

    // Taken back: it counts again.
    let m = flag_card(&app, "w1", false).await.expect("unflag");
    assert!(m.widget.as_ref().is_some_and(|w| !w.flagged));
    assert_eq!((tries_and_twins(&app, &unit.id).await, checks(&app).await), ((vec!["w1".into()], 1), 1));
}
