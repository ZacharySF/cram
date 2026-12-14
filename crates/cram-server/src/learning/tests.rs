//! The learning type against a real database, without agents: the lab's pairs from a course, finishing, turning
//! dials, the one tuning question after a chat, a chat's own mode, and the tutor's system prompt.

use std::sync::Arc;

use tokio::sync::broadcast;
use tokio_util::sync::CancellationToken;

use super::*;
use crate::agent::Agents;
use crate::agent::chat;
use crate::app::{App, new_id};
use crate::db::{ChatRow, Db};
use crate::share::Imports;
use crate::share_client::ShareClient;

fn app(tag: &str) -> Arc<App> {
    let data = std::env::temp_dir().join(format!("cram-learning-{tag}-{}", new_id()));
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

/// A small C++ course: three units, the middle one built on the first, each with a card or two.
async fn cpp(app: &Arc<App>) -> (Course, Vec<Unit>) {
    let course = app
        .create_course(NewCourse {
            title: "CSCE 121".into(),
            subject: "C++".into(),
            exam_at: None,
            exam_label: String::new(),
            settings: None,
            visibility: None,
        })
        .await
        .expect("course");
    let mut units = Vec::new();
    for (title, weight) in [("Pointers and references", 3), ("RAII and destructors", 2), ("Function templates", 1)] {
        let input = UnitInput {
            title: title.into(),
            summary: format!("What {title} are and why C++ has them."),
            objectives: vec![format!("Use {title}")],
            est_minutes: 30,
            weight,
            module: "C++".into(),
            source_refs: vec![],
        };
        units.push(app.create_unit(course.id.clone(), input).await.expect("unit"));
    }
    app.link(Prereq { from: units[0].id.clone(), to: units[1].id.clone() }).await.expect("link");
    let card = |unit: &Unit, kind: CardKind, front: &str, back: &str| CardInput {
        unit_id: unit.id.clone(),
        kind,
        front: front.into(),
        back: back.into(),
        explanation: "Because the pointer stores the address.".into(),
        hint: "Think of an arrow.".into(),
        source_locator: String::new(),
        provenance: None,
    };
    let inputs = vec![
        card(&units[0], CardKind::Problem, "What does `*p` give after `int x = 4; int* p = &x;`?", "`4`"),
        card(&units[0], CardKind::Basic, "Can a reference be reseated?", "No."),
    ];
    app.create_cards(units[0].id.clone(), inputs, Origin::Agent).await.expect("cards");
    let raii = vec![card(&units[1], CardKind::Explain, "Explain why RAII is exception safe.", "Destructors run.")];
    app.create_cards(units[1].id.clone(), raii, Origin::Agent).await.expect("cards");
    let tmpl = vec![card(&units[2], CardKind::Basic, "When is a template instantiated?", "When it is used.")];
    app.create_cards(units[2].id.clone(), tmpl, Origin::Agent).await.expect("cards");
    (course, units)
}

fn answers(pairs: &[LabPair], side: PairSide) -> Vec<PairAnswer> {
    pairs.iter().map(|p| PairAnswer { pair_id: p.id.clone(), dial: p.dial, side, ms: 2500 }).collect()
}

async fn tutor_chat(app: &Arc<App>, course: &Course, unit: &Unit) -> ChatRow {
    let mut row = chat::new_row(
        &course.id,
        format!("Learning {}", unit.title),
        ChatRole::Tutor,
        vec![unit.id.clone()],
        Effort::Normal,
    );
    row.chat.status = ChatStatus::Idle;
    let copy = row.clone();
    app.db.call(move |c| db::insert_chat(c, &copy)).await.expect("chat");
    row
}

async fn say(app: &Arc<App>, chat_id: &str, author: Author, text: &str) {
    let m = ChatMessage {
        id: new_id(),
        chat_id: chat_id.to_owned(),
        author,
        text: text.into(),
        tool: None,
        widget: None,
        at: now_ms(),
        entry_id: String::new(),
        lesson: None,
        outline: None,
        images: vec![],
    };
    app.db.call(move |c| db::insert_message(c, &m)).await.expect("message");
}

#[tokio::test]
async fn the_labs_pairs_tell_the_courses_own_units() {
    let app = app("pairs");
    let (course, units) = cpp(&app).await;
    let pairs = lab_pairs(&app, course.id.clone()).await.expect("pairs");
    assert_eq!(pairs.len(), 8);
    let all = serde_json::to_string(&pairs).expect("json");
    for u in &units {
        assert!(all.contains(&u.title), "{} missing", u.title);
    }
    assert!(all.contains("int* p = &x"));
    assert!(pairs.iter().all(|p| p.unit_id.as_ref().is_some_and(|id| units.iter().any(|u| &u.id == id))));
    let see = pairs.iter().find(|p| p.dial == DialId::See).expect("see");
    assert!(see.high.figure.as_deref().is_some_and(|f| f.starts_with("```mermaid")));
    assert!(lab_pairs(&app, "nope".into()).await.is_err());
    std::fs::remove_dir_all(&app.data).ok();
}

#[tokio::test]
async fn finishing_the_lab_stores_a_personal_profile_and_says_so() {
    let app = app("finish");
    let (course, units) = cpp(&app).await;
    assert_eq!(profile(&app).await.expect("none yet"), None);
    let mut events = app.events.subscribe();
    let pairs = lab_pairs(&app, course.id.clone()).await.expect("pairs");
    let p = finish(&app, LabFinish { course_id: course.id.clone(), answers: answers(&pairs, PairSide::High) })
        .await
        .expect("finish");
    assert!(p.dials.start > 70 && p.dials.push > 70);
    assert_eq!(p.course_id.as_deref(), Some(course.id.as_str()));
    assert!(p.lab_at.is_some());
    assert_eq!(p.mix.iter().map(|s| u32::from(s.share)).sum::<u32>(), 100);
    assert!(p.promises.iter().any(|x| x.origin == "you" && x.text.contains(&units[0].title)), "{:?}", p.promises);
    assert_eq!(profile(&app).await.expect("stored"), Some(p));
    assert!(matches!(events.recv().await, Ok(Event::LearningChanged)));
    let bad = LabFinish { course_id: course.id.clone(), answers: vec![] };
    assert!(finish(&app, bad).await.is_err(), "no answers, no type");
    std::fs::remove_dir_all(&app.data).ok();
}

#[tokio::test]
async fn patching_turns_dials_with_one_move_each_and_can_skip() {
    let app = app("patch");
    let skipped = patch(&app, LearningPatch { dials: None, promises: None, skipped: Some(true), why: String::new() })
        .await
        .expect("skip");
    assert!(skipped.skipped);
    assert_eq!(skipped.dials, cram_core::learning::MIDDLE);
    let mut to = skipped.dials;
    to.see = 85;
    let p = patch(&app, LearningPatch { dials: Some(to), promises: None, skipped: None, why: "More pictures".into() })
        .await
        .expect("turn");
    assert_eq!(p.moves.len(), 1);
    assert_eq!((p.moves[0].dial, p.moves[0].from, p.moves[0].to), (DialId::See, 50, 85));
    assert_eq!(p.moves[0].why, "More pictures");
    assert_eq!(p.mix, cram_core::learning::mix(&p.dials));
    let mut too_far = to;
    too_far.hook = 101;
    assert!(
        patch(&app, LearningPatch { dials: Some(too_far), promises: None, skipped: None, why: String::new() })
            .await
            .is_err()
    );
    std::fs::remove_dir_all(&app.data).ok();
}

#[tokio::test]
async fn one_tuning_question_per_chat_and_its_answer_turns_the_dial() {
    let app = app("tune");
    let (course, units) = cpp(&app).await;
    let row = tutor_chat(&app, &course, &units[0]).await;
    let id = row.chat.id.clone();
    assert_eq!(tune_question(&app, id.clone()).await.expect("nothing yet"), None);
    say(&app, &id, Author::Learner, "teach me pointers").await;
    say(&app, &id, Author::Learner, cram_core::learning::JUST_TELL_ME).await;
    let q = tune_question(&app, id.clone()).await.expect("ask").expect("a question");
    assert_eq!(q.dial, DialId::Start);
    assert_eq!(tune_question(&app, id.clone()).await.expect("again"), Some(q.clone()), "the same one until answered");
    let down = q.choices.iter().position(|c| c.delta < 0).expect("a way down") as u32;
    let r =
        answer_tune(&app, TuneAnswer { id: q.id.clone(), chat_id: id.clone(), choice: down }).await.expect("answer");
    let moved = r.moved.expect("moved");
    assert_eq!((moved.dial, moved.from), (DialId::Start, 50));
    assert!(moved.to < 50 && moved.why.contains(&row.chat.title));
    assert_eq!(r.profile.dials.start, moved.to);
    assert_eq!(profile(&app).await.expect("stored").expect("profile").dials.start, moved.to);
    assert_eq!(tune_question(&app, id.clone()).await.expect("after"), None, "at most one per chat");
    assert!(answer_tune(&app, TuneAnswer { id: q.id, chat_id: id, choice: 0 }).await.is_err());
    std::fs::remove_dir_all(&app.data).ok();
}

#[tokio::test]
async fn the_tutors_system_prompt_carries_the_learner_and_the_chats_mode() {
    let app = app("prompt");
    let (course, units) = cpp(&app).await;
    let row = tutor_chat(&app, &course, &units[0]).await;
    let system = |app: Arc<App>, id: String| async move {
        app.db
            .call(move |c| {
                let row = db::chat(c, &id)?;
                let course = db::course(c, &row.chat.course_id)?;
                let units = db::units(c, &course.id)?;
                let profile = db::learning(c)?;
                Ok(chat::system_prompt(&row, &course, &units, &[], profile.as_ref()))
            })
            .await
            .expect("prompt")
    };
    let before = system(Arc::clone(&app), row.chat.id.clone()).await;
    assert!(before.contains("## How this learner learns\nNo learning type yet"), "{before}");

    let pairs = lab_pairs(&app, course.id.clone()).await.expect("pairs");
    let p = finish(&app, LabFinish { course_id: course.id.clone(), answers: answers(&pairs, PairSide::High) })
        .await
        .expect("finish");
    let text = system(Arc::clone(&app), row.chat.id.clone()).await;
    let section = text.split("## How this learner learns").nth(1).expect("the section").split("\n\nFigures:").next();
    println!("## How this learner learns{}", section.unwrap_or_default());
    assert!(text.contains("strongly toward “Let me try first”"), "{text}");
    assert!(text.contains(&p.promises[0].text));
    assert!(text.contains("from their own answers in CRAM’s lab"));

    let patch = ChatPatch {
        title: None,
        unit_ids: None,
        effort: None,
        mode: Some("apprentice".into()),
        strictness: Some(20),
        clear_teaching: None,
    };
    let chat = chat::patch(&app, row.chat.id.clone(), patch).await.expect("mode");
    assert_eq!((chat.mode.as_deref(), chat.strictness), (Some("apprentice"), Some(20)));
    let moded = system(Arc::clone(&app), row.chat.id.clone()).await;
    assert!(moded.contains("taught like The Apprentice") && moded.contains("(20/100, set for this chat)"), "{moded}");
    let cleared = ChatPatch {
        title: None,
        unit_ids: None,
        effort: None,
        mode: None,
        strictness: None,
        clear_teaching: Some(true),
    };
    let chat = chat::patch(&app, row.chat.id.clone(), cleared).await.expect("clear");
    assert_eq!((chat.mode, chat.strictness), (None, None));
    let wrong = ChatPatch { mode: Some("wizard".into()), ..ChatPatch::default() };
    assert!(chat::patch(&app, row.chat.id.clone(), wrong).await.is_err());

    // Builders and workers never hear it.
    let builder = prompts_for_builder(&course);
    assert!(!builder.contains("How this learner learns") && !builder.contains("{{learner}}"));
    std::fs::remove_dir_all(&app.data).ok();
}

fn prompts_for_builder(course: &Course) -> String {
    use crate::agent::prompts::{Prompt, render};
    render(Prompt::Chat(ChatRole::Builder), course, &[], &[], None, crate::app::clock())
}
