//! Publish → import → update round trips against an in-process mock of the share service.

use std::collections::HashMap;
use std::sync::{Arc, Mutex};

use axum::Router;
use axum::body::Bytes;
use axum::extract::{Path as UrlPath, Query, State};
use axum::http::{HeaderMap, StatusCode, header};
use axum::response::{IntoResponse, Response};
use axum::routing::{get, post};
use serde_json::json;
use tokio::sync::broadcast;
use tokio_util::sync::CancellationToken;

use super::*;
use crate::agent::Agents;
use crate::db::Db;
use crate::share_client::ShareClient;

// ───────────────────────────── the mock service ─────────────────────────────

#[derive(Default)]
pub(crate) struct MockShare {
    pub(crate) token: String,
    pub(crate) revisions: Vec<Vec<u8>>,
    removed: bool,
}

#[derive(Clone, Default)]
pub(crate) struct Mock {
    base: Arc<Mutex<String>>,
    pub(crate) shares: Arc<Mutex<HashMap<String, MockShare>>>,
}

fn authorized(headers: &HeaderMap, token: &str) -> bool {
    headers.get(header::AUTHORIZATION).and_then(|v| v.to_str().ok()) == Some(&format!("Bearer {token}"))
}

fn err(status: StatusCode, message: &str) -> Response {
    (status, axum::Json(json!({ "message": message }))).into_response()
}

async fn mock_create(State(m): State<Mock>, body: Bytes) -> Response {
    let mut shares = m.shares.lock().expect("mock");
    let id = format!("s{:09}", shares.len() + 1);
    let token = format!("token-{id}");
    shares.insert(id.clone(), MockShare { token: token.clone(), revisions: vec![body.to_vec()], removed: false });
    let url = format!("{}/s/{id}", m.base.lock().expect("base"));
    (StatusCode::CREATED, axum::Json(json!({ "id": id, "revision": 1, "editToken": token, "url": url })))
        .into_response()
}

async fn mock_update(State(m): State<Mock>, UrlPath(id): UrlPath<String>, headers: HeaderMap, body: Bytes) -> Response {
    let mut shares = m.shares.lock().expect("mock");
    let Some(s) = shares.get_mut(&id) else { return err(StatusCode::NOT_FOUND, "no such share") };
    if !authorized(&headers, &s.token) {
        return err(StatusCode::UNAUTHORIZED, "bad token");
    }
    if s.removed {
        return err(StatusCode::GONE, "removed");
    }
    s.revisions.push(body.to_vec());
    let url = format!("{}/s/{id}", m.base.lock().expect("base"));
    axum::Json(json!({ "id": id, "revision": s.revisions.len(), "url": url })).into_response()
}

async fn mock_delete(State(m): State<Mock>, UrlPath(id): UrlPath<String>, headers: HeaderMap) -> Response {
    let mut shares = m.shares.lock().expect("mock");
    let Some(s) = shares.get_mut(&id) else { return err(StatusCode::NOT_FOUND, "no such share") };
    if !authorized(&headers, &s.token) {
        return err(StatusCode::UNAUTHORIZED, "bad token");
    }
    s.removed = true;
    StatusCode::NO_CONTENT.into_response()
}

async fn mock_meta(State(m): State<Mock>, UrlPath(id): UrlPath<String>) -> Response {
    let shares = m.shares.lock().expect("mock");
    match shares.get(&id) {
        None => err(StatusCode::NOT_FOUND, "no such share"),
        Some(s) if s.removed => err(StatusCode::GONE, "removed"),
        Some(s) => axum::Json(json!({
            "id": id,
            "revision": s.revisions.len(),
            "updatedAt": 0,
            "bytes": s.revisions.last().map_or(0, Vec::len),
            "manifest": {},
        }))
        .into_response(),
    }
}

async fn mock_bundle(
    State(m): State<Mock>,
    UrlPath(id): UrlPath<String>,
    Query(q): Query<HashMap<String, String>>,
) -> Response {
    let shares = m.shares.lock().expect("mock");
    let Some(s) = shares.get(&id) else { return err(StatusCode::NOT_FOUND, "no such share") };
    if s.removed {
        return err(StatusCode::GONE, "removed");
    }
    let rev = q.get("revision").and_then(|r| r.parse::<usize>().ok()).unwrap_or(s.revisions.len());
    let Some(bytes) = rev.checked_sub(1).and_then(|i| s.revisions.get(i)) else {
        return err(StatusCode::NOT_FOUND, "no such revision");
    };
    ([("x-cram-revision", rev.to_string())], bytes.clone()).into_response()
}

/// The share routes of the service; `extra` (with its own state) is served beside them.
pub(crate) async fn spawn_mock_with(extra: Router) -> (Mock, String) {
    let mock = Mock::default();
    let router = Router::new()
        .route("/v1/shares", post(mock_create))
        .route("/v1/shares/{id}", get(mock_meta).put(mock_update).delete(mock_delete))
        .route("/v1/shares/{id}/bundle", get(mock_bundle))
        .with_state(mock.clone())
        .merge(extra);
    let listener = tokio::net::TcpListener::bind("127.0.0.1:0").await.expect("bind mock");
    let base = format!("http://{}", listener.local_addr().expect("addr"));
    *mock.base.lock().expect("base") = base.clone();
    tokio::spawn(async move { axum::serve(listener, router).await.expect("mock serve") });
    (mock, base)
}

async fn spawn_mock() -> (Mock, String) {
    spawn_mock_with(Router::new()).await
}

// ───────────────────────────── fixtures ─────────────────────────────

pub(crate) fn app(base: &str, tag: &str) -> Arc<App> {
    let data = std::env::temp_dir().join(format!("cram-share-{tag}-{}", new_id()));
    std::fs::create_dir_all(data.join("courses")).expect("data dir");
    let data = std::fs::canonicalize(&data).expect("canonical");
    let (events, _) = broadcast::channel(64);
    Arc::new(App {
        db: Db::open(&data.join("cram.db")).expect("db"),
        events,
        data,
        agents: Agents::new(None),
        shutdown: CancellationToken::new(),
        share: ShareClient::new(base),
        imports: Imports::default(),
        fitting: Default::default(),
        together: Default::default(),
        auth: Default::default(),
    })
}

pub(crate) fn options() -> ShareOptions {
    ShareOptions {
        unit_ids: vec![],
        include_quizzes: true,
        include_sources: true,
        include_chats: true,
        include_exam_date: true,
        author: "Michael".into(),
        note: "Everything for the final".into(),
        include_probes: false,
    }
}

fn unit_input(title: &str) -> UnitInput {
    UnitInput {
        title: title.into(),
        summary: format!("{title} summary"),
        objectives: vec![format!("Use {title}")],
        est_minutes: 30,
        weight: 2,
        module: "Calculus".into(),
        source_refs: vec![],
    }
}

fn card_input(unit_id: &str, front: &str) -> CardInput {
    CardInput {
        unit_id: unit_id.into(),
        kind: CardKind::Basic,
        front: front.into(),
        back: format!("{front} answer"),
        explanation: String::new(),
        hint: String::new(),
        source_locator: String::new(),
        provenance: None,
    }
}

pub(crate) struct Sharer {
    pub(crate) course: Course,
    units: Vec<Unit>,
}

/// A course with a source file (cited by the first unit), three chained units with cards, and a chat.
pub(crate) async fn sharer_course(app: &Arc<App>) -> Sharer {
    let course = app
        .create_course(NewCourse {
            title: "Calculus III".into(),
            subject: "MATH 251".into(),
            exam_at: Some(1_900_000_000_000),
            exam_label: "Final exam".into(),
            settings: None,
            visibility: None,
        })
        .await
        .expect("course");
    let path = app.sources_dir(&course.id).join("notes.txt");
    std::fs::write(&path, b"Stokes: the boundary integral.").expect("source file");
    let source = Source {
        id: new_id(),
        course_id: course.id.clone(),
        name: "notes.txt".into(),
        kind: SourceKind::Notes,
        path: path.display().to_string(),
        bytes: 30,
        added_at: now_ms(),
        accepted: true,
        priority: false,
        note: String::new(),
    };
    let s = source.clone();
    app.db.call(move |c| db::insert_source(c, &s)).await.expect("source");
    let mut units = Vec::new();
    for title in ["Limits", "Derivatives", "Integrals"] {
        let mut input = unit_input(title);
        if title == "Limits" {
            input.source_refs = vec![SourceRef { source_id: source.id.clone(), locator: "p. 3".into() }];
        }
        units.push(app.create_unit(course.id.clone(), input).await.expect("unit"));
    }
    app.link(Prereq { from: units[0].id.clone(), to: units[1].id.clone() }).await.expect("edge");
    app.link(Prereq { from: units[1].id.clone(), to: units[2].id.clone() }).await.expect("edge");
    for u in &units {
        app.create_cards(
            u.id.clone(),
            vec![card_input(&u.id, &format!("{} card 1", u.title)), card_input(&u.id, &format!("{} card 2", u.title))],
            Origin::User,
        )
        .await
        .expect("cards");
    }
    // A chat with a transcript (inserted directly: no agent needed).
    let row = ChatRow {
        chat: Chat {
            id: new_id(),
            course_id: course.id.clone(),
            title: "Learning Limits".into(),
            role: ChatRole::Tutor,
            unit_ids: vec![units[0].id.clone()],
            parent_id: None,
            excerpt: String::new(),
            branch_message_id: None,
            effort: contract::Effort::Normal,
            style: None,
            strictness: None,
            status: ChatStatus::Idle,
            error: String::new(),
            created_at: now_ms(),
            updated_at: now_ms(),
        },
        session_file: "/home/someone/.local/share/cram/courses/x/chats/session.jsonl".into(),
        origin_key: None,
    };
    let chat_id = row.chat.id.clone();
    let book = path.display().to_string();
    app.db
        .call(move |c| {
            db::insert_chat(c, &row)?;
            for (i, (author, text)) in
                [(Author::Learner, "Teach me limits".to_owned()), (Author::Agent, format!("Read {book} first."))]
                    .into_iter()
                    .enumerate()
            {
                db::insert_message(
                    c,
                    &ChatMessage {
                        id: new_id(),
                        chat_id: chat_id.clone(),
                        author,
                        text,
                        tool: None,
                        widget: None,
                        at: now_ms() + i as i64,
                        entry_id: format!("entry-{i}"),
                        lesson: None,
                        outline: None,
                        images: vec![],
                    },
                )?;
            }
            Ok(())
        })
        .await
        .expect("chat");
    Sharer { course, units }
}

async fn cards_of(app: &Arc<App>, course_id: &str) -> Vec<Card> {
    app.list_cards(course_id.to_owned(), None).await.expect("cards")
}

async fn course_of(app: &Arc<App>, id: &str) -> Course {
    let id = id.to_owned();
    app.db.call(move |c| course_out(c, db::course(c, &id)?)).await.expect("course")
}

// ───────────────────────────── tests ─────────────────────────────

#[test]
fn import_links_are_understood() {
    let base = "https://cram.songseeker.cc";
    let share = |b: &str, id: &str| Target::Share { base: b.into(), id: id.into() };
    assert_eq!(parse_target("https://cram.songseeker.cc/s/k3x9abcd12", base).expect("page"), share(base, "k3x9abcd12"));
    assert_eq!(parse_target("  K3X9ABCD12 ", base).expect("bare id"), share(base, "k3x9abcd12"));
    assert_eq!(
        parse_target("http://127.0.0.1:9999/s/abcdef1234?x=1#top", base).expect("other service"),
        share("http://127.0.0.1:9999", "abcdef1234")
    );
    assert_eq!(
        parse_target("https://cram.songseeker.cc/v1/shares/abcdef1234/bundle?revision=2", base).expect("bundle"),
        share(base, "abcdef1234")
    );
    assert_eq!(
        parse_target("https://example.com/files/calc.cram", base).expect("file"),
        Target::File("https://example.com/files/calc.cram".into())
    );
    assert!(parse_target("", base).is_err());
    assert!(parse_target("not a link!", base).is_err());
    assert!(parse_target("ftp://x/s/abcdef1234", base).is_err());
}

#[tokio::test(flavor = "multi_thread", worker_threads = 2)]
async fn publish_import_update_round_trip() {
    let (mock, base) = spawn_mock().await;
    let alice = app(&base, "alice");
    let bob = app(&base, "bob");
    let s = sharer_course(&alice).await;

    // ── publish
    let published = alice.publish(s.course.id.clone(), options()).await.expect("publish");
    assert_eq!(published.share.revision, 1);
    assert!(published.share.url.starts_with(&format!("{base}/s/")));
    assert!(!course_of(&alice, &s.course.id).await.share.expect("share").stale);
    let token_in_course = serde_json::to_string(&course_of(&alice, &s.course.id).await).expect("json");
    assert!(!token_in_course.contains("token-"), "the edit token never reaches the UI");

    // ── import from the page URL
    let preview = bob.preview_url(ImportFromUrl { url: published.share.url.clone() }).await.expect("preview");
    assert_eq!((preview.units, preview.cards, preview.sources, preview.chats), (3, 6, 1, 1));
    assert_eq!(preview.author, "Michael");
    assert!(preview.sources_included);
    assert_eq!(preview.existing_course_id, None);
    let course = bob.import(preview.token.clone(), ImportChoice::default()).await.expect("import");
    let origin = course.origin.clone().expect("origin");
    assert_eq!((origin.share_id.as_str(), origin.revision), (published.share.share_id.as_str(), 1));
    assert_eq!(course.exam_at, Some(1_900_000_000_000));
    assert!(bob.import(preview.token, ImportChoice::default()).await.is_err(), "a preview imports once");

    let graph = bob.graph(course.id.clone()).await.expect("graph");
    assert_eq!(graph.units.len(), 3);
    assert_eq!(graph.prereqs.len(), 2);
    let src = &graph.sources[0];
    assert!(src.path.starts_with(&bob.sources_dir(&course.id).display().to_string()), "{}", src.path);
    assert_eq!(std::fs::read(&src.path).expect("extracted"), b"Stokes: the boundary integral.");
    let limits = graph.units.iter().find(|u| u.title == "Limits").expect("limits");
    assert_eq!(limits.source_refs, vec![SourceRef { source_id: src.id.clone(), locator: "p. 3".into() }]);
    let chat = bob
        .db
        .call({
            let id = course.id.clone();
            move |c| db::chats(c, &id)
        })
        .await
        .expect("chats")
        .remove(0);
    assert!(chat.session_file.is_empty(), "imported chats have no session");
    assert!(chat.origin_key.is_some());
    let messages = bob.db.call(move |c| db::messages(c, &chat.chat.id)).await.expect("messages");
    assert_eq!(messages[1].text, "Read notes.txt first.", "paths never travel");

    // ── learner progress and a local edit on Bob's side
    let bob_cards = cards_of(&bob, &course.id).await;
    let reviewed = bob_cards.iter().find(|c| c.front == "Limits card 1").expect("card").clone();
    bob.grade(GradeInput {
        card_id: reviewed.id.clone(),
        rating: Rating::Good,
        confidence: None,
        response: String::new(),
        elapsed_ms: 3000,
    })
    .await
    .expect("grade");
    let edited = bob_cards.iter().find(|c| c.front == "Derivatives card 1").expect("card").clone();
    bob.patch_card(edited.id.clone(), CardPatch { back: Some("my own answer".into()), ..CardPatch::default() })
        .await
        .expect("edit");

    // ── Alice changes upstream and publishes revision 2
    let alice_cards = cards_of(&alice, &s.course.id).await;
    for front in ["Limits card 1", "Derivatives card 1"] {
        let c = alice_cards.iter().find(|c| c.front == front).expect("card");
        alice
            .patch_card(c.id.clone(), CardPatch { back: Some("a clearer answer".into()), ..CardPatch::default() })
            .await
            .expect("upstream edit");
    }
    alice.delete_unit(s.units[2].id.clone()).await.expect("drop Integrals");
    alice.create_unit(s.course.id.clone(), unit_input("Series")).await.expect("new unit");
    assert!(course_of(&alice, &s.course.id).await.share.expect("share").stale, "changes since publishing");
    let second = alice.publish(s.course.id.clone(), options()).await.expect("publish update");
    assert_eq!(second.share.revision, 2);
    assert_eq!(second.share.share_id, published.share.share_id);
    assert!(!course_of(&alice, &s.course.id).await.share.expect("share").stale);

    // ── Bob checks and applies
    let check = bob.check_update(course.id.clone(), false).await.expect("check");
    assert!(check.available, "{check:?}");
    assert_eq!((check.current, check.latest), (1, 2));
    let changes = check.changes.expect("changes");
    assert_eq!(changes.units_added, vec!["Series"]);
    assert_eq!(changes.units_removed, vec!["Integrals"]);
    assert!(changes.units_kept.is_empty());
    assert_eq!(changes.cards_updated, 1);
    assert_eq!(changes.kept_local_edits, 1);
    assert_eq!(changes.cards_removed, 2);
    assert_eq!(changes.prereqs_removed, 0, "b → c went with Integrals");
    let report = bob.apply_update(course.id.clone()).await.expect("apply");
    assert_eq!(report, changes);

    let after = cards_of(&bob, &course.id).await;
    let r = after.iter().find(|c| c.id == reviewed.id).expect("reviewed card");
    assert_eq!(r.back, "a clearer answer", "upstream text applied");
    assert!(r.memory.reps > 0 && r.memory.last_review.is_some(), "memory kept");
    let e = after.iter().find(|c| c.id == edited.id).expect("edited card");
    assert_eq!(e.back, "my own answer", "local edit kept");
    assert!(!after.iter().any(|c| c.front.starts_with("Integrals")));
    let course_now = course_of(&bob, &course.id).await;
    assert_eq!(course_now.origin.expect("origin").revision, 2);
    let graph = bob.graph(course.id.clone()).await.expect("graph");
    assert!(graph.units.iter().any(|u| u.title == "Series"));
    assert_eq!(graph.sources.len(), 1, "sources are not duplicated");

    // Asked again soon after: the stored check answers, as of the revision now applied.
    let again = bob.check_update(course.id.clone(), false).await.expect("check again");
    assert!(!again.available);
    assert_eq!(again.latest, 2);

    // ── opening the same link again updates the existing course instead of making a second one
    let preview = bob.preview_url(ImportFromUrl { url: second.share.url.clone() }).await.expect("preview again");
    assert_eq!(preview.existing_course_id.as_deref(), Some(course.id.as_str()));
    let same = bob.import(preview.token, ImportChoice::default()).await.expect("merge import");
    assert_eq!(same.id, course.id);
    assert_eq!(bob.db.call(|c| db::courses(c)).await.expect("courses").len(), 1);

    // ── Bob re-exports: the content matches what Alice published
    let id = course.id.clone();
    let (bob_bundle, _) = bob
        .db
        .call(move |c| {
            let course = db::course(c, &id)?;
            load_content(c, &course, &ShareOptions { include_sources: false, ..options() }, 1, 0)
        })
        .await
        .expect("bob export");
    let alice_id = s.course.id.clone();
    let (alice_bundle, _) = alice
        .db
        .call(move |c| {
            let course = db::course(c, &alice_id)?;
            load_content(c, &course, &ShareOptions { include_sources: false, ..options() }, 1, 0)
        })
        .await
        .expect("alice export");
    assert_eq!(bob_bundle.units, alice_bundle.units, "same keys and content");

    // ── unpublish
    alice.unpublish(s.course.id.clone()).await.expect("unpublish");
    assert!(course_of(&alice, &s.course.id).await.share.is_none());
    assert!(mock.shares.lock().expect("mock").values().all(|s| s.removed));
    let gone = bob.check_update(course.id.clone(), true).await.expect("check after removal");
    assert!(!gone.available);
    assert_eq!(gone.error, "This share link was removed by the person who shared it.");

    for a in [alice, bob] {
        std::fs::remove_dir_all(&a.data).ok();
    }
}

#[test]
fn update_checks_wait_hours_between_asks() {
    let at = 1_000_000_000_000;
    let ok =
        UpdateCheck { available: false, current: 1, latest: 1, changes: None, error: String::new(), checked_at: at };
    let failed = UpdateCheck { error: "offline".into(), ..ok.clone() };
    assert!(recheck(None, at), "never checked");
    assert!(!recheck(Some(&ok), at + UPDATE_CHECK_EVERY - 1));
    assert!(recheck(Some(&ok), at + UPDATE_CHECK_EVERY));
    assert!(!recheck(Some(&failed), at + UPDATE_RETRY - 1), "a failed check isn't retried at once");
    assert!(recheck(Some(&failed), at + UPDATE_RETRY), "but sooner than a good one");
    assert!(!recheck(Some(&ok), at + UPDATE_RETRY), "a good check outlasts a failed one");
    assert!(recheck(Some(&ok), at - 1), "a check from the future (clock moved back) is redone");
}

#[tokio::test(flavor = "multi_thread", worker_threads = 2)]
async fn an_update_check_is_kept_until_it_is_stale_or_forced() {
    let (_, base) = spawn_mock().await;
    let alice = app(&base, "alice-keep");
    let bob = app(&base, "bob-keep");
    let s = sharer_course(&alice).await;
    let published = alice.publish(s.course.id.clone(), options()).await.expect("publish");
    let preview = bob.preview_url(ImportFromUrl { url: published.share.url.clone() }).await.expect("preview");
    let course = bob.import(preview.token, ImportChoice::default()).await.expect("import");

    let first = bob.check_update(course.id.clone(), false).await.expect("check");
    assert!(!first.available && first.error.is_empty(), "{first:?}");
    assert!(first.checked_at > 0);

    alice.create_unit(s.course.id.clone(), unit_input("Series")).await.expect("new unit");
    alice.publish(s.course.id.clone(), options()).await.expect("publish update");

    // Within the window the share service isn't asked again.
    let kept = bob.check_update(course.id.clone(), false).await.expect("kept");
    assert_eq!(kept, first);
    // Once the stored check is old, opening the course asks again by itself.
    let id = course.id.clone();
    let old = UpdateCheck { checked_at: first.checked_at - UPDATE_CHECK_EVERY, ..first.clone() };
    bob.db.call(move |c| db::set_update_check(c, &id, &old)).await.expect("age the check");
    let fresh = bob.check_update(course.id.clone(), false).await.expect("fresh");
    assert!(fresh.available, "{fresh:?}");
    assert_eq!((fresh.current, fresh.latest), (1, 2));
    assert!(fresh.checked_at >= first.checked_at);
    // "Check now" always asks.
    let forced = bob.check_update(course.id.clone(), true).await.expect("forced");
    assert!(forced.available && forced.checked_at >= fresh.checked_at);

    for a in [alice, bob] {
        std::fs::remove_dir_all(&a.data).ok();
    }
}

#[tokio::test(flavor = "multi_thread", worker_threads = 2)]
async fn file_export_without_sources_imports_as_a_new_course() {
    let (_, base) = spawn_mock().await;
    let alice = app(&base, "alice-file");
    let bob = app(&base, "bob-file");
    let s = sharer_course(&alice).await;
    let opts = ShareOptions { include_sources: false, include_exam_date: false, ..options() };
    let (title, cram) = alice.export_file(s.course.id.clone(), opts).await.expect("export");
    assert_eq!(title, "Calculus III");
    let mut copy = bob.temp_cram().await.expect("temp");
    copy.bytes = std::fs::copy(&cram.path, &copy.path).expect("copy");
    let preview = bob.preview_file(cram).await.expect("preview");
    assert_eq!(preview.exam_at, None);
    assert!(!preview.sources_included);
    let course = bob.import(preview.token, ImportChoice::default()).await.expect("import");
    let origin = course.origin.expect("origin");
    assert!(origin.share_id.is_empty() && origin.url.is_empty());
    let graph = bob.graph(course.id.clone()).await.expect("graph");
    assert_eq!(graph.sources.len(), 1);
    assert!(graph.sources[0].path.is_empty(), "shared by name only");
    // A second file import is a separate course.
    let preview = bob.preview_file(copy).await.expect("preview again");
    assert_eq!(preview.existing_course_id, None);
    bob.import(preview.token, ImportChoice::default()).await.expect("import again");
    assert_eq!(bob.db.call(|c| db::courses(c)).await.expect("courses").len(), 2);
    // Updates need a link.
    let e = bob.check_update(course.id, false).await.unwrap_err();
    assert!(e.message.contains("imported from a file"));
    for a in [alice, bob] {
        std::fs::remove_dir_all(&a.data).ok();
    }
}

#[tokio::test(flavor = "multi_thread", worker_threads = 2)]
async fn a_selection_shares_only_those_units() {
    let (_, base) = spawn_mock().await;
    let alice = app(&base, "alice-sel");
    let s = sharer_course(&alice).await;
    let opts = ShareOptions { unit_ids: vec![s.units[1].id.clone(), s.units[2].id.clone()], ..options() };
    let (_, cram) = alice.export_file(s.course.id.clone(), opts).await.expect("export");
    let un = bundle::read(&cram.path).expect("read");
    assert_eq!(un.bundle.units.len(), 2);
    assert_eq!(un.bundle.prereqs.len(), 1, "Limits → Derivatives crosses the selection");
    assert!(un.bundle.sources.is_empty(), "only Limits cites the notes");
    assert!(un.bundle.chats.is_empty(), "the chat is about Limits");
    let none = ShareOptions { unit_ids: vec!["nope".into()], ..options() };
    let e = alice.export_file(s.course.id.clone(), none).await.unwrap_err();
    assert!(e.message.starts_with("There's nothing to share yet"));
    std::fs::remove_dir_all(&alice.data).ok();
}

// ───────────────────────────── for people without AI ─────────────────────────────

/// Writes a Find what you know bank for each unit the way a writer agent would (a Recall and a Core question,
/// multiple choice, the second choice right), stamped with the unit's content as it is now.
async fn bake(app: &Arc<App>, units: &[Unit]) {
    let units = units.to_vec();
    app.db
        .call(move |c| {
            for u in &units {
                let u = db::unit(c, &u.id)?;
                for tier in [PrimingTier::Recall, PrimingTier::Core] {
                    let q = cram_core::priming::BankQuestion {
                        id: new_id(),
                        unit_id: u.id.clone(),
                        tier,
                        kind: QuestionKind::Mcq,
                        prompt: format!("{tier:?} question on {}", u.title),
                        choices: vec!["wrong".into(), "right".into(), "also wrong".into()],
                        answer: "1".into(),
                        tolerance: 0.0,
                        explanation: format!("Because of {}.", u.title),
                        objective: u.objectives[0].clone(),
                    };
                    db::insert_bank_question(c, &u.course_id, &q, &crate::priming::content_hash(&u), now_ms())?;
                }
            }
            Ok(())
        })
        .await
        .expect("bank");
}

/// Exports `options` from alice's course and previews the file on bob's side.
async fn hand_over(alice: &Arc<App>, bob: &Arc<App>, course_id: &str, opts: ShareOptions) -> ImportPreview {
    let (_, cram) = alice.export_file(course_id.to_owned(), opts).await.expect("export");
    let mut copy = bob.temp_cram().await.expect("temp");
    copy.bytes = std::fs::copy(&cram.path, &copy.path).expect("copy");
    bob.preview_file(copy).await.expect("preview")
}

fn choice(mode: ImportMode) -> ImportChoice {
    ImportChoice { accept_links: false, mode }
}

async fn sessions(app: &Arc<App>, course_id: &str) -> Vec<db::SessionRow> {
    let id = course_id.to_owned();
    app.db.call(move |c| db::open_sessions(c, &id)).await.expect("sessions")
}

#[tokio::test(flavor = "multi_thread", worker_threads = 2)]
async fn taken_as_it_is_a_course_with_its_questions_is_placed_without_any_agent() {
    let (_, base) = spawn_mock().await;
    let alice = app(&base, "alice-asis");
    // bob has no omp at all (`Agents::new(None)`): nothing below may need an agent
    let bob = app(&base, "bob-asis");
    let s = sharer_course(&alice).await;
    bake(&alice, &s.units).await;
    // Integrals is edited after its questions were written: they no longer fit it, so they stay behind
    let id = s.units[2].id.clone();
    alice
        .db
        .call(move |c| {
            let mut u = db::unit(c, &id)?;
            u.objectives = vec!["Integrate by parts".into()];
            db::update_unit(c, &u)
        })
        .await
        .expect("edit");

    let preview = hand_over(&alice, &bob, &s.course.id, ShareOptions { include_probes: true, ..options() }).await;
    assert_eq!(preview.probe_units, 2);
    let course = bob.import(preview.token, choice(ImportMode::AsIs)).await.expect("import");
    assert_eq!(course.priming, PrimingStatus::NotStarted, "Find what you know is offered: it needs no agent");
    assert!(sessions(&bob, &course.id).await.is_empty(), "nothing started by itself");
    let cid = course.id.clone();
    let bank = bob.db.call(move |c| db::bank(c, &cid)).await.expect("bank");
    assert_eq!(bank.len(), 4);
    let units = bob.graph(course.id.clone()).await.expect("graph").units;
    let limits = units.iter().find(|u| u.title == "Limits").expect("Limits");
    assert!(bank.iter().any(|q| q.unit_id == limits.id && q.tier == PrimingTier::Core && q.answer == "1"));
    assert!(!bank.iter().any(|q| s.units.iter().any(|u| u.id == q.unit_id)), "on bob's units, not alice's ids");

    // Find what you know runs from the baked questions and checks answers against their keys
    let session = crate::priming::start(&bob, course.id.clone(), StartPriming::default()).await.expect("start");
    assert_eq!((session.mode, session.status), (PrimingMode::Questions, PrimingSessionStatus::Ready));
    let q = session.current.expect("a question to answer");
    let key = bank.iter().find(|b| b.id == q.id).expect("from the baked bank").answer.clone();
    let wrong = if key == "0" { "2" } else { "0" };
    let answer = |response: &str| PrimingAnswer {
        question_id: q.id.clone(),
        response: response.into(),
        sure: Some(9),
        dont_know: false,
        not_sure: false,
        elapsed_ms: 1000,
    };
    let after = crate::priming::answer(&bob, session.id.clone(), answer(&key)).await.expect("answer");
    let feedback = after.feedback.expect("graded at once");
    assert!(feedback.correct);
    assert_eq!(feedback.answer, key);
    assert_eq!(
        feedback.explanation,
        format!("Because of {}.", units.iter().find(|u| u.id == q.unit_id).expect("unit").title)
    );
    let next =
        crate::priming::next(&bob, session.id.clone(), PrimingNext { question_id: q.id.clone(), note: String::new() })
            .await
            .expect("next");
    assert_eq!(next.answered, 1);
    // a wrong pick on the next question is graded wrong, still with no agent
    if let Some(q2) = next.current {
        let after = crate::priming::answer(
            &bob,
            session.id.clone(),
            PrimingAnswer { question_id: q2.id.clone(), ..answer(wrong) },
        )
        .await
        .expect("answer");
        assert!(!after.feedback.expect("graded").correct);
    }
    for a in [alice, bob] {
        std::fs::remove_dir_all(&a.data).ok();
    }
}

#[tokio::test(flavor = "multi_thread", worker_threads = 2)]
async fn taken_as_it_is_without_questions_it_skips_find_what_you_know() {
    let (_, base) = spawn_mock().await;
    let alice = app(&base, "alice-asis-plain");
    let bob = app(&base, "bob-asis-plain");
    let s = sharer_course(&alice).await;
    bake(&alice, &s.units).await;
    // the sharer left the questions out
    let preview = hand_over(&alice, &bob, &s.course.id, options()).await;
    assert_eq!(preview.probe_units, 0);
    let course = bob.import(preview.token, choice(ImportMode::AsIs)).await.expect("import");
    assert_eq!(course.priming, PrimingStatus::Skipped, "as it is: the plan teaches every unit, no AI asked for");
    assert!(sessions(&bob, &course.id).await.is_empty());
    let cid = course.id.clone();
    assert!(bob.db.call(move |c| db::bank(c, &cid)).await.expect("bank").is_empty());
    let graph = bob.graph(course.id.clone()).await.expect("graph");
    assert_eq!((graph.units.len(), graph.prereqs.len()), (3, 2), "the sharer's map as it was");
    for a in [alice, bob] {
        std::fs::remove_dir_all(&a.data).ok();
    }
}

#[tokio::test(flavor = "multi_thread", worker_threads = 2)]
async fn edit_it_for_me_starts_find_what_you_know_at_once() {
    let (_, base) = spawn_mock().await;
    let alice = app(&base, "alice-tailor");
    let bob = app(&base, "bob-tailor");
    let s = sharer_course(&alice).await;
    bake(&alice, &s.units).await;

    // with the sharer's questions: asked from them
    let preview = hand_over(&alice, &bob, &s.course.id, ShareOptions { include_probes: true, ..options() }).await;
    let course = bob.import(preview.token, choice(ImportMode::Tailor)).await.expect("import");
    assert_eq!(course.priming, PrimingStatus::InProgress);
    let open = sessions(&bob, &course.id).await;
    assert_eq!(open.len(), 1);
    assert_eq!((open[0].mode, open[0].unit_ids.len()), (PrimingMode::Questions, 3));
    assert!(open[0].current_id.is_some(), "the first question is ready");
    // pressing Find what you know resumes that session
    let resumed = crate::priming::start(&bob, course.id.clone(), StartPriming::default()).await.expect("resume");
    assert_eq!(resumed.id, open[0].id);

    // without them, and with no omp to write any: the learner sorts the units
    let preview = hand_over(&alice, &bob, &s.course.id, options()).await;
    let course = bob.import(preview.token, choice(ImportMode::Tailor)).await.expect("import");
    let open = sessions(&bob, &course.id).await;
    assert_eq!(open.len(), 1);
    assert_eq!(open[0].mode, PrimingMode::SelfSort);
    for a in [alice, bob] {
        std::fs::remove_dir_all(&a.data).ok();
    }
}

#[tokio::test(flavor = "multi_thread", worker_threads = 2)]
async fn new_questions_make_a_share_with_them_stale() {
    let (_, base) = spawn_mock().await;
    let alice = app(&base, "alice-stale");
    let s = sharer_course(&alice).await;
    alice.publish(s.course.id.clone(), ShareOptions { include_probes: true, ..options() }).await.expect("publish");
    assert!(!course_of(&alice, &s.course.id).await.share.expect("share").stale);
    bake(&alice, &s.units).await;
    assert!(course_of(&alice, &s.course.id).await.share.expect("share").stale, "Publish update sends them");
    std::fs::remove_dir_all(&alice.data).ok();
}
