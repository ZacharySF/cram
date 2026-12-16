//! The learning type against a real database, without agents: turning dials, starting from a type, undoing, the
//! dials learning from finished tutor sessions, the one tuning question after a chat, a chat's own mode, and the
//! tutor's system prompt.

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

/// Stores a message in the chat at `at` (the chat's `updated_at` follows).
async fn put(app: &Arc<App>, chat_id: &str, at: Ms, f: impl FnOnce(&mut ChatMessage)) {
    let mut m = ChatMessage {
        id: new_id(),
        chat_id: chat_id.to_owned(),
        author: Author::Agent,
        text: String::new(),
        tool: None,
        widget: None,
        at,
        entry_id: String::new(),
        lesson: None,
        outline: None,
        images: vec![],
    };
    f(&mut m);
    app.db.call(move |c| db::insert_message(c, &m)).await.expect("message");
}

fn step(m: &mut ChatMessage, picture: bool) {
    m.lesson = Some(Box::new(LessonStep {
        id: new_id(),
        title: "A step".into(),
        explanation: "How it works.".into(),
        picture: if picture { "```mermaid\nflowchart LR\n  a --> b\n```".into() } else { String::new() },
        worked_example: vec![],
        objective: String::new(),
        outline_step: None,
        awaits: false,
        response: None,
    }));
}

fn check(m: &mut ChatMessage, correct: bool) {
    m.widget = Some(Widget {
        id: new_id(),
        kind: WidgetKind::Choice,
        prompt: "Which?".into(),
        choices: vec!["a".into(), "b".into()],
        ask_confidence: false,
        ask_thinking: false,
        reply: Some(WidgetReply {
            answer: "a".into(),
            confidence: None,
            sure: None,
            thinking: String::new(),
            stuck: None,
            correct: Some(correct),
        }),
        answer: Some(0),
        explanation: None,
    });
}

/// A session: five checks after a picture (4 right), five after words (2 right), from `at` on.
async fn pictures_beat_words(app: &Arc<App>, chat_id: &str, at: Ms) {
    let mut t = at;
    for (picture, results) in [(true, [true, true, false, true, true]), (false, [true, false, false, true, false])] {
        put(app, chat_id, t, |m| step(m, picture)).await;
        for ok in results {
            t += 1000;
            put(app, chat_id, t, |m| check(m, ok)).await;
        }
        t += 1000;
    }
}

const MIN: Ms = 60 * 1000;

/// A profile made `ago` ms before now.
async fn profile_made(app: &Arc<App>, ago: Ms) -> LearningProfile {
    let p = cram_core::learning::neutral(now_ms() - ago);
    let copy = p.clone();
    app.db.call(move |c| db::set_learning(c, &copy)).await.expect("profile");
    p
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
async fn patching_turns_dials_starts_from_a_type_and_undoes() {
    let app = app("patch");
    assert_eq!(profile(&app).await.expect("none yet"), None);
    let p = patch(&app, LearningPatch { preset: Some("cartographer".into()), ..LearningPatch::default() })
        .await
        .expect("preset");
    assert_eq!(p.dials, cram_core::learning::type_def_of("cartographer").unwrap().dials);
    assert!(p.moves.iter().all(|m| m.source == MoveSource::Preset));
    assert!(p.since > 0);
    let mut to = p.dials;
    to.see = 40;
    let p = patch(&app, LearningPatch { dials: Some(to), why: "Words first".into(), ..LearningPatch::default() })
        .await
        .expect("turn");
    let last = p.moves.last().unwrap().clone();
    assert_eq!((last.dial, last.from, last.to, last.why.as_str()), (DialId::See, 90, 40, "Words first"));
    assert_eq!(p.mix, cram_core::learning::mix(&p.dials));
    assert_eq!(p.promises, cram_core::learning::promises(&p.dials), "written from the dials on every change");
    let p = patch(&app, LearningPatch { undo: Some(last.id.clone()), ..LearningPatch::default() }).await.expect("undo");
    assert_eq!(p.dials.see, 90);
    assert!(p.moves.iter().find(|m| m.id == last.id).unwrap().undone);
    assert!(patch(&app, LearningPatch { undo: Some(last.id), ..LearningPatch::default() }).await.is_err());
    let mut too_far = to;
    too_far.hook = 101;
    assert!(patch(&app, LearningPatch { dials: Some(too_far), ..LearningPatch::default() }).await.is_err());
    assert!(patch(&app, LearningPatch { preset: Some("wizard".into()), ..LearningPatch::default() }).await.is_err());
    std::fs::remove_dir_all(&app.data).ok();
}

#[tokio::test]
async fn a_finished_tutor_session_moves_the_dials_once_with_a_why_and_undo_puts_it_back() {
    let app = app("sessions");
    let (course, units) = cpp(&app).await;
    profile_made(&app, 3 * 60 * MIN).await;
    let row = tutor_chat(&app, &course, &units[0]).await;
    pictures_beat_words(&app, &row.chat.id, now_ms() - 60 * MIN).await;
    let mut events = app.events.subscribe();
    let p = profile(&app).await.expect("learned").expect("profile");
    let see = p.moves.iter().find(|m| m.dial == DialId::See).expect("See moved").clone();
    assert_eq!((see.from, see.to, see.source), (50, 55, MoveSource::Session));
    assert_eq!(see.chat_id.as_deref(), Some(row.chat.id.as_str()));
    assert_eq!(
        see.why,
        "From Learning Pointers and references: you answered 4 of 5 right after pictures vs 2 of 5 after text"
    );
    assert!(matches!(events.recv().await, Ok(Event::LearningChanged)));
    // the same session counts once
    assert_eq!(profile(&app).await.expect("again").expect("profile"), p);
    let back =
        patch(&app, LearningPatch { undo: Some(see.id.clone()), ..LearningPatch::default() }).await.expect("undo");
    assert_eq!(back.dials.see, 50);
    // a new session on that chat leaves See alone now that the learner chose it
    pictures_beat_words(&app, &row.chat.id, now_ms() - 30 * MIN).await;
    let after = profile(&app).await.expect("learned").expect("profile");
    assert_eq!(after.dials.see, 50);
    std::fs::remove_dir_all(&app.data).ok();
}

#[tokio::test]
async fn sessions_wait_until_finished_and_count_only_after_the_profile_was_made() {
    let app = app("waits");
    let (course, units) = cpp(&app).await;
    // no profile: nothing is learned and none is made
    let early = tutor_chat(&app, &course, &units[0]).await;
    pictures_beat_words(&app, &early.chat.id, now_ms() - 5 * 60 * MIN).await;
    assert_eq!(profile(&app).await.expect("none"), None);
    // made after that session: it doesn't count
    profile_made(&app, 2 * 60 * MIN).await;
    assert!(profile(&app).await.expect("p").expect("profile").moves.is_empty());
    // a session still going (quiet for minutes, not 20) waits
    let live = tutor_chat(&app, &course, &units[1]).await;
    pictures_beat_words(&app, &live.chat.id, now_ms() - 2 * MIN).await;
    assert!(profile(&app).await.expect("p").expect("profile").moves.is_empty());
    // until its lesson finishes on screen: the tuning question learns from it first
    tune_question(&app, live.chat.id.clone()).await.expect("tune");
    let p = profile(&app).await.expect("p").expect("profile");
    assert!(p.moves.iter().any(|m| m.dial == DialId::See && m.chat_id.as_deref() == Some(live.chat.id.as_str())));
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
    assert_eq!((moved.dial, moved.from, moved.source), (DialId::Start, 50, MoveSource::Tune));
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

    let p = patch(&app, LearningPatch { preset: Some("sparring".into()), ..LearningPatch::default() })
        .await
        .expect("preset");
    let text = system(Arc::clone(&app), row.chat.id.clone()).await;
    let section = text.split("## How this learner learns").nth(1).expect("the section").split("\n\nFigures:").next();
    println!("## How this learner learns{}", section.unwrap_or_default());
    assert!(text.contains("strongly toward “Let me try first”"), "{text}");
    for pr in &p.promises {
        assert!(text.contains(&pr.text), "{text}");
    }
    assert!(text.contains("set by the learner and tuned by their sessions"));
    for want in [
        "Before teaching: strongly toward “Find my level first”",
        "When you’re right: strongly toward “Defend it”",
        "When you’re stuck: strongly toward “Narrower questions”",
        "Feedback: strongly toward “Blunt, no flattery”",
        "Show progress: strongly toward “Skill map”",
        "teach nothing until they're answered",
        "0 unaware · 1 heard of it",
    ] {
        assert!(text.contains(want), "missing {want}: {text}");
    }
    assert!(!text.contains("Pointers and references comes with"), "promises name no units");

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
