//! Levels against a real database, without agents: first tries from quizzes and reviews, twins queued for misses and
//! served by Fix, the seen list, the API round trip, and the question maker with a scripted writer and solver.

use std::collections::VecDeque;
use std::sync::Arc;

use serde_json::{Value, json};
use tokio::sync::broadcast;
use tokio_util::sync::CancellationToken;

use super::maker::{self, Hands};
use super::*;
use crate::agent::Agents;
use crate::app::App;
use crate::db::Db;
use crate::share::Imports;
use crate::share_client::ShareClient;

const DAY: Ms = 24 * 60 * 60 * 1000;

fn app() -> Arc<App> {
    let data = std::env::temp_dir().join(format!("cram-levels-{}", new_id()));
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

/// A finished practice quiz on `unit` with these questions, each answered right or wrong (sure when asked).
async fn take(app: &Arc<App>, course: &Course, unit: &Unit, answers: &[(Question, bool, bool)]) -> Quiz {
    let mut config = cram_core::quiz::default_config(QuizKind::Practice, vec![unit.id.clone()], course);
    config.count = u8::try_from(answers.len()).expect("count");
    let quiz = Quiz {
        id: new_id(),
        course_id: course.id.clone(),
        title: "Practice".into(),
        config,
        status: QuizStatus::Grading,
        questions: answers.iter().map(|(q, ..)| q.clone()).collect(),
        plan: vec![],
        answers: answers
            .iter()
            .map(|(q, right, sure)| Answer {
                question_id: q.id.clone(),
                response: if *right { "1".into() } else { "0".into() },
                confidence: sure.then_some(Confidence::Sure),
                sure: sure.then_some(9),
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

async fn level_of(app: &Arc<App>, unit: &Unit) -> UnitLevel {
    // through the handler and the wire, as the UI reads it
    let Json(l) = level(State(Arc::clone(app)), Path(unit.id.clone())).await.expect("level");
    serde_json::from_str(&serde_json::to_string(&l).expect("json")).expect("UnitLevel")
}

/// Every queued twin made by a pretend maker: ready, with a fresh prompt.
async fn make_queued(app: &Arc<App>) -> usize {
    app.db
        .call(|c| {
            let mut n = 0;
            while let Some((m, _)) = next_queued(c)? {
                let q =
                    Question { id: m.id.clone(), prompt: format!("{} (twin {n})", m.base.prompt), ..m.base.clone() };
                c.execute(
                    "UPDATE level_twins SET status = 'ready', question_json = ?2 WHERE id = ?1",
                    params![m.id, serde_json::to_string(&q).expect("json")],
                )?;
                n += 1;
            }
            Ok(n)
        })
        .await
        .expect("made")
}

#[tokio::test]
async fn quiz_answers_move_a_unit_up_once_misses_are_fixed_by_twins() {
    let app = app();
    let (course, unit) = calculus(&app).await;
    let start = level_of(&app, &unit).await;
    assert_eq!((start.level, start.to_fix, start.window.len()), (0, 0, 0));

    // 3 right, 1 sure miss: the miss blocks the step and queues a twin
    let qs: Vec<Question> = (0..4).map(|i| mcq(&unit.id, &format!("Question {i}: find y′ when x = {i}"))).collect();
    take(
        &app,
        &course,
        &unit,
        &[
            (qs[0].clone(), true, false),
            (qs[1].clone(), true, false),
            (qs[2].clone(), false, true),
            (qs[3].clone(), true, false),
        ],
    )
    .await;
    let l = level_of(&app, &unit).await;
    assert_eq!(l.level, 0);
    assert_eq!(l.window, vec![true, true, false, true]);
    assert!(l.from_memory, "never taught here: from memory");
    assert_eq!((l.to_fix, l.making, l.fixable), (1, 1, 0));

    // the twin is made; Fix serves it
    assert_eq!(make_queued(&app).await, 1);
    assert_eq!(level_of(&app, &unit).await.fixable, 1);
    let Json(fix_quiz) = fix(State(Arc::clone(&app)), Path(unit.id.clone())).await.expect("fix");
    assert_eq!(fix_quiz.status, QuizStatus::Ready);
    assert_eq!(fix_quiz.questions.len(), 1);
    let twin = fix_quiz.questions[0].clone();

    // the twin right first try: a sure miss still needs a second twin a day later
    take(&app, &course, &unit, &[(twin.clone(), true, false)]).await;
    let l = level_of(&app, &unit).await;
    assert_eq!(l.level, 0);
    assert_eq!(l.to_fix, 1);
    assert_eq!(l.later, 1, "the second twin waits for tomorrow");
    assert!(fix(State(Arc::clone(&app)), Path(unit.id.clone())).await.is_err(), "nothing to fix today");

    // a day later (the try moved back so "later" is now) the second twin, right, moves the unit up
    make_queued(&app).await;
    let uid = unit.id.clone();
    app.db
        .call(move |c| {
            c.execute("UPDATE level_tries SET at = at - ?2 WHERE unit_id = ?1", params![uid, DAY + 1000])?;
            c.execute("UPDATE level_twins SET not_before = 0 WHERE unit_id = ?1", params![uid])?;
            Ok(())
        })
        .await
        .expect("a day passes");
    let Json(second) = fix(State(Arc::clone(&app)), Path(unit.id.clone())).await.expect("second fix");
    take(&app, &course, &unit, &[(second.questions[0].clone(), true, false)]).await;
    let l = level_of(&app, &unit).await;
    assert_eq!(l.level, 1, "3 of the last 4, from memory, every miss fixed");
    assert!(l.window.is_empty(), "a fresh count for the next step");

    // the same question answered again (another quiz holding the twin) is not a second first try
    take(&app, &course, &unit, &[(twin, false, false)]).await;
    assert_eq!(level_of(&app, &unit).await.to_fix, 0);
}

#[tokio::test]
async fn a_miss_late_in_a_quiz_still_holds_the_unit_back() {
    let app = app();
    let (course, unit) = calculus(&app).await;
    let qs: Vec<Question> = (0..4).map(|i| mcq(&unit.id, &format!("Limit {i}: x → ∞ of {i}x/(x+1)"))).collect();
    let answers: Vec<(Question, bool, bool)> = qs.iter().enumerate().map(|(i, q)| (q.clone(), i < 3, i == 3)).collect();
    take(&app, &course, &unit, &answers).await;
    let l = level_of(&app, &unit).await;
    assert_eq!(l.level, 0, "the whole quiz counts together: its miss needs a twin first");
    assert_eq!(l.window, vec![true, true, true, false]);
    assert_eq!(l.to_fix, 1);
}

#[tokio::test]
async fn a_dropped_twin_is_tried_again_up_to_three_times() {
    let app = app();
    let (course, unit) = calculus(&app).await;
    take(&app, &course, &unit, &[(mcq(&unit.id, "Limit of 3x/(x+1) as x → ∞"), false, false)]).await;
    for round in 1..=TWIN_TRIES {
        assert_eq!(level_of(&app, &unit).await.making, 1, "round {round}: a twin is on its way");
        app.db
            .call(|c| Ok(c.execute("UPDATE level_twins SET status = 'dropped' WHERE status = 'queued'", [])?))
            .await
            .expect("dropped");
        assert_eq!(level_of(&app, &unit).await.making, 0);
        app.db.call(|c| requeue_dropped(c)).await.expect("requeued");
    }
    assert_eq!(level_of(&app, &unit).await.making, 0, "no fourth try");
    assert_eq!(level_of(&app, &unit).await.to_fix, 1, "the miss still waits (Move up anyway always works)");
}

#[tokio::test]
async fn half_right_is_not_yet_and_pretests_do_not_count() {
    let app = app();
    let (course, unit) = calculus(&app).await;
    let q = mcq(&unit.id, "Find y′ for x² + y² = 25");
    let mut quiz = take(&app, &course, &unit, &[]).await;
    assert!(quiz.questions.is_empty());
    // a half-right graded answer
    quiz.id = new_id();
    quiz.status = QuizStatus::Grading;
    quiz.questions = vec![Question { kind: QuestionKind::Problem, ..q.clone() }];
    quiz.answers = vec![Answer {
        question_id: q.id.clone(),
        response: "dy/dx = -x/y, roughly".into(),
        confidence: None,
        sure: None,
        score: Some(0.5),
        feedback: String::new(),
        graded_by: GradedBy::Agent,
        elapsed_ms: 0,
        note: String::new(),
        pass: None,
        card_id: None,
    }];
    let half = quiz.clone();
    app.db.call(move |c| db::insert_quiz(c, &half)).await.expect("quiz");
    app.settle_quiz(quiz.id.clone()).await.expect("settled");
    let l = level_of(&app, &unit).await;
    assert_eq!(l.window, vec![false]);
    assert_eq!(l.to_fix, 1);

    let mut pre = quiz.clone();
    pre.id = new_id();
    pre.status = QuizStatus::Grading;
    pre.config.kind = QuizKind::Pretest;
    pre.questions = vec![Question { id: new_id(), ..q }];
    pre.answers[0].question_id = pre.questions[0].id.clone();
    let p = pre.clone();
    app.db.call(move |c| db::insert_quiz(c, &p)).await.expect("pretest");
    app.settle_quiz(pre.id).await.expect("settled");
    assert_eq!(level_of(&app, &unit).await.window, vec![false], "a pretest's answers don't count");
}

#[tokio::test]
async fn a_missed_review_after_days_away_drops_a_level_once_a_day() {
    let app = app();
    let (_course, unit) = calculus(&app).await;
    let card = app
        .create_cards(
            unit.id.clone(),
            vec![CardInput {
                unit_id: unit.id.clone(),
                kind: CardKind::Basic,
                front: "d/dx of y²?".into(),
                back: "2y·y′".into(),
                explanation: String::new(),
                hint: String::new(),
                source_locator: String::new(),
                provenance: None,
            }],
            Origin::User,
        )
        .await
        .expect("card")
        .remove(0);
    // at level 2, last practised five days ago
    let uid = unit.id.clone();
    app.db
        .call(move |c| {
            let clk = clock();
            save_standing(c, &uid, &Standing { level: 2, since: clk.now - 6 * DAY, held: false, dropped_on: None })?;
            let old = Answered {
                unit_id: &uid,
                source: QUIZ,
                reference: "old".into(),
                at: clk.now - 5 * DAY,
                demand: 3,
                right: true,
                sure: false,
                base: None,
                said: String::new(),
                feedback: String::new(),
            };
            record(c, old, clk).map(|_| ())
        })
        .await
        .expect("history");
    let grade = |rating| GradeInput {
        card_id: card.id.clone(),
        rating,
        confidence: None,
        response: String::new(),
        elapsed_ms: 900,
    };
    app.grade(grade(Rating::Again)).await.expect("graded");
    let l = level_of(&app, &unit).await;
    assert_eq!(l.level, 1, "a missed surprise review drops one level");
    assert_eq!(l.to_fix, 0, "a review miss needs no twin");
    assert_eq!(l.making, 0);
    // the same card again today is not a first try, and nothing drops twice in a day
    app.grade(grade(Rating::Again)).await.expect("graded");
    assert_eq!(level_of(&app, &unit).await.level, 1);
}

#[tokio::test]
async fn move_up_anyway_and_stay_here_through_the_api() {
    let app = app();
    let (course, unit) = calculus(&app).await;
    let post = |body: &str| {
        let m: LevelMove = serde_json::from_str(body).expect("LevelMove");
        move_level(State(Arc::clone(&app)), Path(unit.id.clone()), Json(m))
    };
    let Json(up) = post(r#"{"action":"up"}"#).await.expect("up");
    assert_eq!((up.level, up.held), (1, false));
    let Json(stay) = post(r#"{"action":"stay"}"#).await.expect("stay");
    assert!(stay.held);
    // answers count after the level changed: not in the same millisecond as Move up
    tokio::time::sleep(std::time::Duration::from_millis(5)).await;
    // a held unit meeting the rule stays and says it is ready
    let qs: Vec<Question> = (0..3).map(|i| mcq(&unit.id, &format!("Twist {i}: y′ at x = {i}"))).collect();
    let qs: Vec<Question> = qs.into_iter().map(|q| Question { kind: QuestionKind::Mcq, difficulty: 2, ..q }).collect();
    take(&app, &course, &unit, &qs.iter().map(|q| (q.clone(), true, false)).collect::<Vec<_>>()).await;
    let l = level_of(&app, &unit).await;
    assert_eq!(l.level, 1);
    assert!(l.ready);
    let Json(free) = post(r#"{"action":"release"}"#).await.expect("release");
    assert!(!free.held);
    let Json(all) = levels(State(Arc::clone(&app)), Path(course.id.clone())).await.expect("levels");
    assert_eq!(all.len(), 1);
    assert_eq!(all[0].unit_id, unit.id);
    assert!(level(State(Arc::clone(&app)), Path("nope".into())).await.is_err(), "no such unit");
}

#[tokio::test]
async fn written_quizzes_fill_the_seen_list_and_get_ready_twins() {
    let app = app();
    let (course, unit) = calculus(&app).await;
    let q = mcq(&unit.id, "Find $y'$ for $x^2 + xy + y^2 = 7$.");
    take(&app, &course, &unit, &[(q.clone(), false, false)]).await;
    make_queued(&app).await;
    let mut written = take(&app, &course, &unit, &[]).await;
    written.questions = vec![mcq(&unit.id, "Which rule differentiates a product?")];
    let w = written.clone();
    let (quiz, seen) = app
        .db
        .call(move |c| {
            let mut w = w;
            on_written(c, &mut w)?;
            Ok((w, seen(c, &unit.id)?))
        })
        .await
        .expect("written");
    assert_eq!(quiz.questions.len(), 2, "the ready twin comes after the quiz's own questions");
    assert!(seen.contains(&cram_core::levels::seen_key("Which rule differentiates a product?")));
    assert!(cram_core::levels::repeats("which rule differentiates a product", &seen));
}

// ───────────────────────────── the maker, scripted ─────────────────────────────

/// A writer that hands in these calls in turn (each `write` uses as many as `accept` needs, at most two: the first
/// and its one fix), and a solver that answers these in turn.
#[derive(Default)]
struct Script {
    writes: VecDeque<Value>,
    solves: VecDeque<String>,
    agrees: VecDeque<bool>,
    wrote: usize,
    solved: usize,
    notes: Vec<String>,
}

impl Hands for Script {
    async fn write(
        &mut self,
        _message: &str,
        mut accept: impl FnMut(Value) -> Result<Question, String>,
    ) -> Result<Question, String> {
        self.wrote += 1;
        let mut last = String::from("no call");
        for _ in 0..2 {
            let Some(v) = self.writes.pop_front() else { break };
            match accept(v) {
                Ok(q) => return Ok(q),
                Err(e) => last = e,
            }
        }
        Err(last)
    }

    async fn solve(&mut self, message: &str) -> Result<String, String> {
        assert!(!message.contains("Because"), "the solver never sees the explanation");
        self.solved += 1;
        self.solves.pop_front().ok_or_else(|| "no answer".to_owned())
    }

    async fn agrees(&mut self, _question: &Question, _answer: &str) -> Result<bool, String> {
        Ok(self.agrees.pop_front().unwrap_or(false))
    }

    fn note(&mut self, text: &str) {
        self.notes.push(text.to_owned());
    }
}

fn brief_for(unit: &Unit, seen: Vec<String>) -> Brief {
    Brief {
        base: mcq(&unit.id, "Find y′ for x² + y² = 25 at (3, 4)."),
        level: 2,
        harder: false,
        unit: unit.clone(),
        builds_on: vec![],
        seen,
        kinds: vec![QuestionKind::Mcq],
    }
}

fn written(unit: &Unit, prompt: &str, answer: &str) -> Value {
    json!({
        "unitId": unit.id, "kind": "mcq", "prompt": prompt,
        "choices": ["-3/4", "3/4", "-4/3", "4/3"], "answer": answer,
        "explanation": "Because.", "objective": "Find y′ implicitly", "difficulty": 2
    })
}

async fn unit_only() -> Unit {
    let app = app();
    calculus(&app).await.1
}

#[tokio::test]
async fn the_maker_keeps_a_question_both_agents_agree_on() {
    let unit = unit_only().await;
    let mut s = Script::default();
    s.writes.push_back(written(&unit, "Find y′ for x² + y² = 100 at (6, 8).", "0"));
    s.solves.push_back("0".into());
    let q = maker::make(&mut s, &brief_for(&unit, vec![])).await.expect("kept");
    assert_eq!(q.prompt, "Find y′ for x² + y² = 100 at (6, 8).");
    assert_eq!((s.wrote, s.solved), (1, 1));
}

#[tokio::test]
async fn the_maker_throws_out_a_disagreement_and_tries_once_more() {
    let unit = unit_only().await;
    let mut s = Script::default();
    s.writes.push_back(written(&unit, "Find y′ for x² + y² = 100 at (6, 8).", "0"));
    s.solves.push_back("2".into());
    s.writes.push_back(written(&unit, "Find y′ for x² + y² = 169 at (5, 12).", "0"));
    s.solves.push_back("0".into());
    let q = maker::make(&mut s, &brief_for(&unit, vec![])).await.expect("kept the second");
    assert!(q.prompt.contains("169"));
    assert_eq!((s.wrote, s.solved), (2, 2));
    assert!(s.notes.iter().any(|n| n.starts_with("Thrown out")));
}

#[tokio::test]
async fn the_maker_drops_it_after_two_disagreements() {
    let unit = unit_only().await;
    let mut s = Script::default();
    for p in ["Find y′ for x² + y² = 100 at (6, 8).", "Find y′ for x² + y² = 169 at (5, 12)."] {
        s.writes.push_back(written(&unit, p, "0"));
        s.solves.push_back("1".into());
    }
    // a third would agree, but there is no third try
    s.writes.push_back(written(&unit, "Find y′ for x² + y² = 4 at (0, 2).", "0"));
    s.solves.push_back("0".into());
    let e = maker::make(&mut s, &brief_for(&unit, vec![])).await.expect_err("dropped");
    assert!(e.contains("solver"), "{e}");
    assert_eq!((s.wrote, s.solved), (maker::ATTEMPTS, maker::ATTEMPTS));
    // an unanswerable question counts as a disagreement too
    let mut s = Script::default();
    s.writes.push_back(written(&unit, "Find y′ for x² + y² = 100 at (6, 8).", "0"));
    s.solves.push_back(String::new());
    s.writes.push_back(written(&unit, "Find y′ for x² + y² = 169 at (5, 12).", "0"));
    s.solves.push_back(String::new());
    assert!(maker::make(&mut s, &brief_for(&unit, vec![])).await.is_err());
}

#[tokio::test]
async fn the_maker_turns_away_a_repeat_of_a_seen_question() {
    let unit = unit_only().await;
    let seen = vec![cram_core::levels::seen_key("Find y′ for x² + y² = 100 at (6, 8).")];
    let mut s = Script::default();
    // the seen one reworded only in case and spacing, then the base itself, both refused; the attempt fails
    s.writes.push_back(written(&unit, "find y′ for  x²+y² = 100 at (6, 8)", "0"));
    s.writes.push_back(written(&unit, "Find y′ for x² + y² = 25 at (3, 4).", "0"));
    // the second attempt hands in a new one
    s.writes.push_back(written(&unit, "Find y′ for x² + y² = 169 at (5, 12).", "0"));
    s.solves.push_back("0".into());
    let q = maker::make(&mut s, &brief_for(&unit, seen)).await.expect("new is new");
    assert!(q.prompt.contains("169"));
    assert_eq!((s.wrote, s.solved), (2, 1));
}

#[tokio::test]
async fn the_maker_asks_the_grader_when_answers_are_written_out() {
    let unit = unit_only().await;
    let mut b = brief_for(&unit, vec![]);
    b.base.kind = QuestionKind::Problem;
    b.kinds = vec![QuestionKind::Problem];
    let problem = |p: &str| json!({ "unitId": unit.id, "kind": "problem", "prompt": p, "answer": "y′ = -x/y = -3/4", "explanation": "Because.", "objective": "Find y′ implicitly" });
    let mut s = Script::default();
    s.writes.push_back(problem("Find y′ for x² + y² = 100 at (6, 8)."));
    s.solves.push_back("-3/4".into());
    s.agrees.push_back(true);
    assert!(maker::make(&mut s, &b).await.is_ok());
}
