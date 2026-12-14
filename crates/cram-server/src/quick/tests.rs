//! Quick cram without agents: the light course and its one unit, its sources, the Tutor chat on it and what that
//! tutor is told, and deleting it like any course.

use std::sync::Arc;

use tokio::sync::broadcast;
use tokio_util::sync::CancellationToken;

use super::*;
use crate::agent::Agents;
use crate::agent::prompts::{Prompt, render};
use crate::app::{App, clock, new_id};
use crate::db::Db;
use crate::share::Imports;
use crate::share_client::ShareClient;

fn app(tag: &str) -> Arc<App> {
    let data = std::env::temp_dir().join(format!("cram-quick-{tag}-{}", new_id()));
    std::fs::create_dir_all(data.join("courses")).expect("data dir");
    let (events, _) = broadcast::channel(64);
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

fn quick(topic: &str) -> NewQuickCram {
    NewQuickCram { topic: topic.into(), links: Vec::new() }
}

fn link(url: &str, title: &str) -> NewLink {
    NewLink { url: url.into(), title: title.into() }
}

async fn plain_course(app: &Arc<App>) -> Course {
    app.create_course(NewCourse {
        title: "MATH 251".into(),
        subject: "Calc III".into(),
        exam_at: None,
        exam_label: String::new(),
        settings: None,
        visibility: None,
    })
    .await
    .expect("course")
}

#[tokio::test]
async fn a_quick_cram_is_a_light_course_with_one_unit_on_the_topic() {
    let app = app("make");
    let q = create(&app, quick("  How eigenvalues   and eigenvectors work \n"), vec![]).await.expect("quick cram");
    assert!(q.course.quick);
    assert_eq!(q.course.title, "How eigenvalues and eigenvectors work");
    assert_eq!(q.course.exam_at, None);
    // nothing to place: no "Find what you know" offer
    assert_eq!(q.course.priming, PrimingStatus::Skipped);
    assert_eq!(q.unit.course_id, q.course.id);
    assert_eq!(q.unit.title, "How eigenvalues and eigenvectors work");
    assert!(q.unit.objectives.is_empty(), "the tutor writes them once it knows the scope");

    // stored as quick, with exactly that unit and no map around it
    let id = q.course.id.clone();
    let (courses, units, prereqs) =
        app.db.call(move |c| Ok((db::courses(c)?, db::units(c, &id)?, db::prereqs(c, &id)?))).await.expect("read");
    assert_eq!(courses, vec![q.course.clone()]);
    assert_eq!(units, vec![q.unit.clone()]);
    assert!(prereqs.is_empty());
    let graph = app.graph(q.course.id.clone()).await.expect("graph");
    assert!(graph.course.quick);

    // courses made the usual way are not quick
    let plain = plain_course(&app).await;
    assert!(!plain.quick);
    let pid = plain.id.clone();
    assert!(!app.db.call(move |c| db::course(c, &pid)).await.expect("plain").quick);
    std::fs::remove_dir_all(&app.data).ok();
}

#[tokio::test]
async fn a_quick_cram_needs_something_to_go_over() {
    let app = app("empty");
    for blank in ["", "   ", "\n\t"] {
        let e = create(&app, quick(blank), vec![]).await.unwrap_err();
        assert!(e.message.contains("go over"), "{blank:?}: {}", e.message);
    }
    assert!(app.db.call(|c| db::courses(c)).await.expect("courses").is_empty());
    std::fs::remove_dir_all(&app.data).ok();
}

#[tokio::test]
async fn a_long_topic_gets_a_short_name_and_keeps_every_word_for_the_tutor() {
    let app = app("long");
    let topic = "Integration by parts, the tabular method, and when to pick which part is u and which is dv, \
                 because my quiz on Friday has three of these and I keep picking them backwards";
    let q = create(&app, quick(topic), vec![]).await.expect("quick cram");
    assert!(q.course.title.chars().count() <= 61, "{}", q.course.title);
    assert!(q.course.title.starts_with("Integration by parts") && q.course.title.ends_with('…'));
    assert_eq!(q.unit.title, q.course.title);
    let words = topic.split_whitespace().collect::<Vec<_>>().join(" ");
    assert!(q.unit.summary.contains(&words), "{}", q.unit.summary);
    std::fs::remove_dir_all(&app.data).ok();
}

#[tokio::test]
async fn its_tutor_chat_is_the_full_tutor_and_reads_the_sources() {
    let app = app("tutor");
    let staged = app.data.join("staged-notes.md");
    std::fs::write(&staged, "eigen notes").expect("staged");
    let file = Staged { name: "notes.md".into(), path: staged, bytes: 11 };
    let input = NewQuickCram {
        links: vec![link("https://example.edu/eigen.pdf", "Lecture 12")],
        ..quick("Eigenvalues for tomorrow's quiz")
    };
    let q = create(&app, input, vec![file]).await.expect("quick cram");

    // made with its Tutor chat, the same any unit gets (no agent here, so it waits for one)
    assert_eq!((q.chat.role, q.chat.unit_ids.clone()), (ChatRole::Tutor, vec![q.unit.id.clone()]));
    assert_eq!(q.chat.title, "Learning Eigenvalues for tomorrow's quiz");
    let cid = q.course.id.clone();
    let (chats, unit, sources) = app
        .db
        .call(move |c| Ok((db::chats(c, &cid)?, db::units(c, &cid)?.remove(0), db::sources(c, &cid)?)))
        .await
        .expect("read");
    assert_eq!(chats.len(), 1);
    assert!(unit.started_at.is_some());
    assert_eq!(sources.len(), 2, "the link and the file");
    let file = sources.iter().find(|s| s.name == "notes.md").expect("file");
    assert_eq!(std::fs::read_to_string(&file.path).expect("moved in"), "eigen notes");

    // its system prompt: the tutor's own, the sources, and what a quick cram changes
    let system = render(Prompt::Chat(ChatRole::Tutor), &q.course, &[&unit], &sources, None, clock());
    assert!(system.contains("You are the learner's tutor for: Eigenvalues for tomorrow's quiz."));
    assert!(system.contains("https://example.edu/eigen.pdf"));
    assert!(system.contains("## Quick cram"), "{system}");
    assert!(system.contains("`update_unit`"));
    // a course's tutor hears nothing about quick crams
    let plain = plain_course(&app).await;
    assert!(!render(Prompt::Chat(ChatRole::Tutor), &plain, &[&unit], &sources, None, clock()).contains("Quick cram"));
    std::fs::remove_dir_all(&app.data).ok();
}

#[tokio::test]
async fn without_omp_a_quick_cram_is_still_made_and_its_tutor_waits_with_the_topic() {
    // `app` has no omp at all: Start works, nothing is sent, nothing is left working
    let app = app("noomp");
    assert!(!app.agents.info(&app).await.available);
    let q = create(&app, quick("Le passé composé, for Friday"), vec![]).await.expect("made without agents");
    assert!(q.course.quick);
    assert_ne!(q.chat.status, ChatStatus::Working, "nothing is answering it");
    let (cid, chat_id) = (q.course.id.clone(), q.chat.id.clone());
    let (messages, chat, unit) = app
        .db
        .call(move |c| Ok((db::messages(c, &chat_id)?, db::chat(c, &chat_id)?, db::units(c, &cid)?.remove(0))))
        .await
        .expect("read");
    assert!(messages.is_empty(), "the topic is not posted in the learner's name with no tutor to answer");
    assert_ne!(chat.chat.status, ChatStatus::Working);
    assert!(unit.summary.contains("Le passé composé, for Friday"), "the topic waits in the unit for the tutor");
    assert!(unit.started_at.is_some(), "the unit is open to study by hand");
    std::fs::remove_dir_all(&app.data).ok();
}

#[tokio::test]
async fn a_bad_link_makes_nothing_and_names_the_link() {
    let app = app("badlink");
    let staged = app.data.join("staged.pdf");
    std::fs::write(&staged, "pdf").expect("staged");
    for bad in ["http://localhost:7357/api/courses", "file:///etc/passwd", "http://192.168.1.1/"] {
        let input = NewQuickCram { links: vec![link("https://openstax.org/", ""), link(bad, "")], ..quick("Limits") };
        let file = Staged { name: "notes.pdf".into(), path: staged.clone(), bytes: 3 };
        let e = create(&app, input, vec![file]).await.unwrap_err();
        assert_eq!(e.status, axum::http::StatusCode::BAD_REQUEST);
        assert!(
            e.message.contains(bad.split_once("://").map_or(bad, |(_, r)| r).split('/').next().unwrap_or(bad)),
            "{}",
            e.message
        );
    }
    assert!(app.db.call(|c| db::courses(c)).await.expect("courses").is_empty(), "no half-made quick cram");
    let courses: Vec<_> = std::fs::read_dir(app.data.join("courses")).expect("dir").collect();
    assert!(courses.is_empty(), "no folders left behind");
    std::fs::remove_dir_all(&app.data).ok();
}

#[tokio::test]
async fn a_quick_cram_deletes_like_a_course() {
    let app = app("delete");
    let input = NewQuickCram { links: vec![link("https://example.org/grammar", "")], ..quick("Le passé composé") };
    let q = create(&app, input, vec![]).await.expect("quick cram");
    let cid = q.course.id.clone();
    let left = app
        .db
        .call(move |c| {
            db::delete_course(c, &cid)?;
            Ok((
                db::courses(c)?.len(),
                db::units(c, &cid)?.len(),
                db::sources(c, &cid)?.len(),
                db::chats(c, &cid)?.len(),
            ))
        })
        .await
        .expect("delete");
    assert_eq!(left, (0, 0, 0, 0));
    std::fs::remove_dir_all(&app.data).ok();
}
