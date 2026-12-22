//! New course without agents: link sources (stored, refused, shown to the builder, shared), and the builder's
//! first prompt carrying the learner's video and card choices.

use std::sync::Arc;

use tokio::sync::broadcast;
use tokio_util::sync::CancellationToken;

use super::*;
use crate::agent::Agents;
use crate::agent::chat::build_prompt;
use crate::agent::prompts::source_lines;
use crate::db::Db;
use crate::share::Imports;
use crate::share_client::ShareClient;

fn app(tag: &str) -> Arc<App> {
    let data = std::env::temp_dir().join(format!("cram-ops-{tag}-{}", new_id()));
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

async fn course(app: &Arc<App>) -> Course {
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

fn link(url: &str, title: &str) -> NewLink {
    NewLink { url: url.into(), title: title.into() }
}

#[tokio::test]
async fn a_link_is_a_source_with_its_address() {
    let app = app("link");
    let c = course(&app).await;
    let s = app
        .add_link(c.id.clone(), link("  https://www.khanacademy.org/math/chain-rule  ", "Multivariable chain rule"))
        .await
        .expect("link");
    assert_eq!(
        (s.kind, s.bytes, s.path.as_str()),
        (SourceKind::Link, 0, "https://www.khanacademy.org/math/chain-rule")
    );
    assert_eq!(s.name, "Multivariable chain rule");
    // without a title it is called by its address
    let bare = app.add_link(c.id.clone(), link("http://example.edu/notes/", "")).await.expect("bare");
    assert_eq!(bare.name, "example.edu/notes");
    let graph = app.graph(c.id.clone()).await.expect("graph");
    assert_eq!(graph.sources.len(), 2);
    for bad in ["", "khanacademy.org", "ftp://files.edu/x", "https://", "https://exa mple.com", "javascript:alert(1)"] {
        let e = app.add_link(c.id.clone(), link(bad, "x")).await.unwrap_err();
        // "That isn't a web address…" or, for another scheme, "Only web links (http or https)…"
        assert!(e.message.contains("web"), "{bad}: {}", e.message);
    }
    assert!(app.add_link("nope".into(), link("https://example.com", "")).await.is_err());
    std::fs::remove_dir_all(&app.data).ok();
}

#[tokio::test]
async fn the_builder_reads_links_by_their_address() {
    let app = app("lines");
    let c = course(&app).await;
    let s = app.add_link(c.id.clone(), link("https://youtu.be/abc", "Chain rule, 6:12")).await.expect("link");
    let lines = source_lines(std::slice::from_ref(&s));
    assert!(lines.contains("· link · Chain rule, 6:12 · https://youtu.be/abc"), "{lines}");
    assert!(lines.contains("`read` the address"), "{lines}");
    let (_, prompt) = build_prompt(&c.title, &[s], &BuildRequest::default());
    assert!(prompt.contains("https://youtu.be/abc"));
    std::fs::remove_dir_all(&app.data).ok();
}

#[test]
fn the_build_prompt_carries_videos_and_card_kinds() {
    // nothing chosen: the prompt and the message are what they always were
    let (shown, prompt) = build_prompt("MATH 251", &[], &BuildRequest::default());
    assert_eq!(shown, "Build the map from my sources.");
    assert!(!prompt.contains("Videos:") && !prompt.contains("Cards:") && !prompt.contains("My instructions"));

    let short = BuildRequest { videos: Videos::Short, ..BuildRequest::default() };
    let (shown, prompt) = build_prompt("MATH 251", &[], &short);
    assert_eq!(shown, "Build the map from my sources.\nVideos: short ones from YouTube.");
    assert!(prompt.contains("short YouTube videos (under about ten minutes)"));
    // the unit's `unitId` cites the video on it, next to the sources it already has
    assert!(prompt.contains("`web_search`") && prompt.contains("`add_link`") && prompt.contains("`unitId`"));

    let any = BuildRequest { videos: Videos::Any, ..BuildRequest::default() };
    let (_, prompt) = build_prompt("MATH 251", &[], &any);
    assert!(prompt.contains("YouTube videos of any length"));

    let picked = BuildRequest {
        instructions: "  Only chapters 12–16. I'm worried about Lagrange multipliers.  ".into(),
        videos: Videos::Off,
        card_kinds: vec![CardKind::Problem, CardKind::Basic, CardKind::Problem],
        effort: None,
    };
    let (shown, prompt) = build_prompt("MATH 251", &[], &picked);
    assert_eq!(shown, "Only chapters 12–16. I'm worried about Lagrange multipliers.\nCards: basic, problem.");
    assert!(prompt.contains(
        "write only these kinds when you seed cards: Basic (question and answer), Problem (a worked problem)."
    ));
    assert!(prompt.ends_with(
        "My instructions (they override the sources): Only chapters 12–16. I'm worried about Lagrange multipliers.\n"
    ));
    assert!(!prompt.contains("Videos:"));

    // all four kinds is the builder's own mix: no restriction
    let all = BuildRequest {
        card_kinds: vec![CardKind::Basic, CardKind::Cloze, CardKind::Explain, CardKind::Problem],
        ..BuildRequest::default()
    };
    assert!(!build_prompt("MATH 251", &[], &all).1.contains("Cards:"));
}

/// A link travels only when sources are shared (as format 2), is listed in the preview, and stays closed to agents
/// until allowed.
#[tokio::test(flavor = "multi_thread", worker_threads = 2)]
async fn a_shared_link_keeps_its_address_only_with_sources_and_waits_to_be_allowed() {
    let alice = app("share-alice");
    let bob = app("share-bob");
    let c = course(&alice).await;
    let s = alice.add_link(c.id.clone(), link("https://youtu.be/abc", "Chain rule, 6:12")).await.expect("link");
    let unit = UnitInput {
        title: "Chain rule".into(),
        summary: String::new(),
        objectives: vec!["Use the chain rule".into()],
        est_minutes: 30,
        weight: 2,
        module: String::new(),
        source_refs: vec![SourceRef { source_id: s.id, locator: "video, 6:12".into() }],
    };
    alice.create_unit(c.id.clone(), unit).await.expect("unit");
    for include_sources in [true, false] {
        let options = ShareOptions {
            unit_ids: vec![],
            include_quizzes: false,
            include_sources,
            include_chats: false,
            include_exam_date: false,
            author: String::new(),
            note: String::new(),
            include_probes: false,
        };
        let (_, cram) = alice.export_file(c.id.clone(), options).await.expect("export");
        let version = crate::bundle::read(&cram.path).expect("read").bundle.manifest.version;
        assert_eq!(version, if include_sources { 2 } else { 1 });
        let preview = bob.preview_file(cram).await.expect("preview");
        let got = bob.import(preview.token, ImportChoice::default()).await.expect("import");
        let graph = bob.graph(got.id.clone()).await.expect("graph");
        if !include_sources {
            assert!(preview.links.is_empty() && graph.sources.is_empty(), "the address stays home");
            assert!(graph.units[0].source_refs.is_empty());
            continue;
        }
        assert_eq!(preview.links[0].host, "youtu.be");
        let s = &graph.sources[0];
        assert_eq!(
            (s.kind, s.path.as_str(), s.name.as_str(), s.accepted),
            (SourceKind::Link, "https://youtu.be/abc", "Chain rule, 6:12", false)
        );
        let gid = got.id.clone();
        assert!(bob.db.call(move |c| db::agent_sources(c, &gid)).await.expect("agent").is_empty(), "not yet");
        bob.accept_source(s.id.clone()).await.expect("allow");
        let gid = got.id.clone();
        assert_eq!(bob.db.call(move |c| db::agent_sources(c, &gid)).await.expect("agent").len(), 1);
    }
    for a in [alice, bob] {
        std::fs::remove_dir_all(&a.data).ok();
    }
}

#[tokio::test]
async fn a_source_can_be_made_priority_and_carry_a_note_the_agents_read() {
    let app = app("priority");
    let c = course(&app).await;
    let s = app.add_link(c.id.clone(), link("https://pages.cs.wisc.edu/~remzi/OSTEP/", "OSTEP")).await.expect("link");
    assert!(!s.priority && s.note.is_empty(), "new sources are plain: {s:?}");

    let p = app
        .patch_source(
            s.id.clone(),
            SourcePatch { priority: Some(true), note: Some("  Chapters 4–6 are the exam.  ".into()), kind: None },
        )
        .await
        .expect("patch");
    assert!(p.priority);
    assert_eq!(p.note, "Chapters 4–6 are the exam.");

    // one field at a time: the other stays
    let p = app
        .patch_source(s.id.clone(), SourcePatch { note: Some("Skip the appendix.".into()), ..Default::default() })
        .await
        .expect("note");
    assert!(p.priority, "priority kept when only the note changes");
    let stored = app
        .db
        .call({
            let id = s.id.clone();
            move |c| db::source(c, &id)
        })
        .await
        .expect("stored");
    assert_eq!((stored.priority, stored.note.as_str()), (true, "Skip the appendix."));

    let lines = source_lines(std::slice::from_ref(&stored));
    assert!(lines.contains("PRIORITY"), "{lines}");
    assert!(lines.contains("learner's note: Skip the appendix."), "{lines}");

    // taking it back
    let p = app
        .patch_source(s.id.clone(), SourcePatch { priority: Some(false), note: Some("   ".into()), kind: None })
        .await
        .expect("clear");
    assert!(!p.priority && p.note.is_empty());
    let lines = source_lines(std::slice::from_ref(&p));
    assert!(!lines.contains("PRIORITY") && !lines.contains("note"), "{lines}");

    let long = "x".repeat(crate::priming::NOTE_MAX + 1);
    let err = app
        .patch_source(s.id.clone(), SourcePatch { note: Some(long), ..Default::default() })
        .await
        .expect_err("too long");
    assert_eq!(err.status, axum::http::StatusCode::BAD_REQUEST);
    let err = app
        .patch_source("nope".into(), SourcePatch { priority: Some(true), ..Default::default() })
        .await
        .expect_err("missing");
    assert_eq!(err.status, axum::http::StatusCode::NOT_FOUND);
    std::fs::remove_dir_all(&app.data).ok();
}

#[tokio::test]
async fn a_files_kind_can_change_but_a_link_stays_a_link() {
    let app = app("kind");
    let c = course(&app).await;
    let file = Source {
        id: new_id(),
        course_id: c.id.clone(),
        name: "Stewart-Calculus-Early-Transcendentals.pdf".into(),
        kind: SourceKind::Other,
        path: "/nowhere/Stewart.pdf".into(),
        bytes: 46_853_871,
        added_at: 1,
        accepted: true,
        priority: true,
        note: "The whole course.".into(),
    };
    let copy = file.clone();
    app.db.call(move |c| db::insert_source(c, &copy)).await.expect("insert");
    let mut events = app.events.subscribe();

    let p = app
        .patch_source(file.id.clone(), SourcePatch { kind: Some(SourceKind::Textbook), ..Default::default() })
        .await
        .expect("kind");
    assert_eq!(p.kind, SourceKind::Textbook);
    assert!(p.priority && p.note == "The whole course.", "the rest stays: {p:?}");
    assert!(matches!(events.try_recv(), Ok(Event::GraphChanged { .. })));
    let graph = app.graph(c.id.clone()).await.expect("graph");
    assert_eq!(graph.sources[0].kind, SourceKind::Textbook, "stored");

    let err = app
        .patch_source(file.id.clone(), SourcePatch { kind: Some(SourceKind::Link), ..Default::default() })
        .await
        .expect_err("a file isn't a link");
    assert_eq!(err.status, axum::http::StatusCode::BAD_REQUEST);
    let link =
        app.add_link(c.id.clone(), link("https://pages.cs.wisc.edu/~remzi/OSTEP/", "OSTEP")).await.expect("link");
    let err = app
        .patch_source(link.id.clone(), SourcePatch { kind: Some(SourceKind::Textbook), ..Default::default() })
        .await
        .expect_err("a link stays a link");
    assert_eq!(err.status, axum::http::StatusCode::BAD_REQUEST);
    // a link may still be told it is a link, alongside its other marks
    let p = app
        .patch_source(link.id.clone(), SourcePatch { kind: Some(SourceKind::Link), priority: Some(true), note: None })
        .await
        .expect("same kind");
    assert_eq!((p.kind, p.priority), (SourceKind::Link, true));
    std::fs::remove_dir_all(&app.data).ok();
}

#[tokio::test]
async fn a_card_keeps_the_passage_it_came_from() {
    let app = app("provenance");
    let c = course(&app).await;
    let s = app.add_link(c.id.clone(), link("https://example.edu/ch14", "Textbook ch.14")).await.expect("link");
    let other = course(&app).await;
    let elsewhere = app.add_link(other.id.clone(), link("https://example.edu/x", "X")).await.expect("other link");
    let unit = app
        .create_unit(
            c.id.clone(),
            UnitInput {
                title: "Chain rule".into(),
                summary: String::new(),
                objectives: vec![],
                est_minutes: 0,
                weight: 3,
                module: String::new(),
                source_refs: vec![],
            },
        )
        .await
        .expect("unit");
    let input = |p: Option<Provenance>| CardInput {
        unit_id: unit.id.clone(),
        kind: CardKind::Basic,
        front: "dz/dt?".into(),
        back: "f_x x' + f_y y'".into(),
        explanation: String::new(),
        hint: String::new(),
        source_locator: "p. 913".into(),
        provenance: p,
    };
    let prov = |source_id: &str, page: Option<u32>, quote: &str| Provenance {
        source_id: source_id.into(),
        page,
        quote: quote.into(),
    };

    let made = app
        .create_cards(
            unit.id.clone(),
            vec![input(Some(prov(&s.id, Some(913), "  Suppose that\n  z = f(x, y)  ")))],
            Origin::Agent,
        )
        .await
        .expect("card");
    let want = prov(&s.id, Some(913), "Suppose that z = f(x, y)");
    assert_eq!(made[0].provenance.as_ref(), Some(&want), "the quote is trimmed and its spaces collapsed");
    let stored = app.list_cards(c.id.clone(), Some(unit.id.clone())).await.expect("cards");
    assert_eq!(stored[0].provenance.as_ref(), Some(&want), "stored as given");

    // without one it stays empty
    let plain = app.create_cards(unit.id.clone(), vec![input(None)], Origin::User).await.expect("plain");
    assert_eq!(plain[0].provenance, None);

    // a rewrite can move it; other edits keep it
    let id = made[0].id.clone();
    let moved = app
        .patch_card(
            id.clone(),
            CardPatch { provenance: Some(prov(&s.id, Some(914), "Each term")), ..Default::default() },
        )
        .await
        .expect("move");
    assert_eq!(moved.provenance, Some(prov(&s.id, Some(914), "Each term")));
    let kept =
        app.patch_card(id.clone(), CardPatch { hint: Some("tree".into()), ..Default::default() }).await.expect("hint");
    assert_eq!(kept.provenance, Some(prov(&s.id, Some(914), "Each term")));

    // a long quote is cut, not refused
    let long = "word ".repeat(200);
    let cut = app
        .patch_card(id.clone(), CardPatch { provenance: Some(prov(&s.id, None, &long)), ..Default::default() })
        .await
        .expect("long");
    assert!(cut.provenance.expect("kept").quote.chars().count() <= QUOTE_MAX);

    // it must point at one of this course's sources, on a real page
    for bad in [prov("nope", Some(1), "x"), prov(&elsewhere.id, Some(1), "x"), prov(&s.id, Some(0), "x")] {
        let e = app
            .patch_card(id.clone(), CardPatch { provenance: Some(bad.clone()), ..Default::default() })
            .await
            .expect_err("bad provenance");
        assert_eq!(e.status, axum::http::StatusCode::BAD_REQUEST, "{bad:?}");
        let e =
            app.create_cards(unit.id.clone(), vec![input(Some(bad.clone()))], Origin::Agent).await.expect_err("bad");
        assert_eq!(e.status, axum::http::StatusCode::BAD_REQUEST, "{bad:?}");
    }
    std::fs::remove_dir_all(&app.data).ok();
}
