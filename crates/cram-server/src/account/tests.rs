//! Sign-in, account proxies, profile listings and sending to friends against an in-process stub of the share
//! service's account API (beside the share mock of `share::tests`).

use std::sync::{Arc, Mutex};

use axum::Router;
use axum::body::Bytes;
use axum::extract::State;
use axum::http::{HeaderMap, Method, StatusCode, Uri, header};
use axum::response::{IntoResponse, Response};
use serde_json::{Value, json};

use super::*;
use crate::share::tests::{Mock, app, options, sharer_course, spawn_mock_with};
use crate::share_client::GOOGLE_NOT_SET_UP;

const SESSION: &str = "sess-1";

/// One call the stub answered.
#[derive(Debug, Clone)]
struct Call {
    method: Method,
    path: String,
    bearer: String,
    share_token: String,
    body: Value,
}

#[derive(Clone, Default)]
struct Worker {
    calls: Arc<Mutex<Vec<Call>>>,
    me: Arc<Mutex<Value>>,
    /// The session was revoked on the service.
    expired: Arc<Mutex<bool>>,
    inbox: Arc<Mutex<Vec<Value>>>,
    /// What `GET /v1/auth/google/start` answers instead of starting: 404 not deployed, 503 no Google secrets.
    google: Arc<Mutex<Option<StatusCode>>>,
}

impl Worker {
    fn calls(&self, method: Method, prefix: &str) -> Vec<Call> {
        let calls = self.calls.lock().expect("calls");
        calls.iter().filter(|c| c.method == method && c.path.starts_with(prefix)).cloned().collect()
    }
}

fn message(status: StatusCode, text: &str) -> Response {
    (status, axum::Json(json!({ "message": text }))).into_response()
}

fn person(id: &str, name: &str) -> Value {
    json!({ "id": id, "name": name, "picture": "", "school": "Texas A&M University" })
}

fn friends_body(outgoing: bool) -> Value {
    let outgoing =
        if outgoing { json!([{ "id": "r2", "person": person("u4", "Ana Torres"), "at": 5 }]) } else { json!([]) };
    json!({
        "friends": [person("u2", "Priya Raman")],
        "incoming": [{ "id": "r1", "person": person("u3", "Sam Ortiz"), "at": 4 }],
        "outgoing": outgoing,
    })
}

async fn worker(State(w): State<Worker>, method: Method, uri: Uri, headers: HeaderMap, body: Bytes) -> Response {
    let path = uri.path().to_owned();
    let get = |name: &str| headers.get(name).and_then(|v| v.to_str().ok()).unwrap_or_default().to_owned();
    let bearer = get(header::AUTHORIZATION.as_str()).trim_start_matches("Bearer ").to_owned();
    let body: Value = serde_json::from_slice(&body).unwrap_or(Value::Null);
    w.calls.lock().expect("calls").push(Call {
        method: method.clone(),
        path: path.clone(),
        bearer: bearer.clone(),
        share_token: get("x-share-token"),
        body: body.clone(),
    });
    if path == "/v1/auth/exchange" {
        return match body["code"].as_str() {
            Some("good") => axum::Json(json!({ "token": SESSION, "user": *w.me.lock().expect("me") })).into_response(),
            _ => message(StatusCode::BAD_REQUEST, "That sign-in code was already used."),
        };
    }
    if path == "/v1/auth/google/start" {
        if let Some(status) = *w.google.lock().expect("google") {
            return message(status, "Google sign-in isn't set up on this share service yet.");
        }
        return match uri.query().filter(|q| q.contains("state=")) {
            Some(_) => (StatusCode::FOUND, [(header::LOCATION, "https://accounts.google.com/o/oauth2/v2/auth")])
                .into_response(),
            None => message(StatusCode::BAD_REQUEST, "Sign-in only returns to the CRAM app on this computer."),
        };
    }
    if bearer != SESSION || *w.expired.lock().expect("expired") {
        return message(StatusCode::UNAUTHORIZED, "bad session");
    }
    let segments: Vec<&str> = path.trim_start_matches("/v1/").split('/').collect();
    match (method.as_str(), segments.as_slice()) {
        ("POST", ["auth", "signout"]) => StatusCode::NO_CONTENT.into_response(),
        ("GET", ["me"]) => axum::Json(w.me.lock().expect("me").clone()).into_response(),
        ("PATCH", ["me"]) => {
            let mut me = w.me.lock().expect("me");
            for key in ["name", "school", "major"] {
                if let Some(v) = body.get(key) {
                    me[key] = v.clone();
                }
            }
            axum::Json(me.clone()).into_response()
        }
        ("PUT", ["me", "courses", _]) => axum::Json(json!({})).into_response(),
        ("DELETE", ["me", "courses", _]) => StatusCode::NO_CONTENT.into_response(),
        ("GET", ["users", id]) => axum::Json(json!({
            "id": id, "name": "Marcus Lee", "picture": "", "school": "Texas A&M University", "major": "Biology",
            "friends": 3, "isFriend": true, "isMe": false,
            "courses": [{ "shareId": "abc123", "code": "MARB 301", "title": "Marine Ecology", "units": 12,
                "visibility": "friends", "updatedAt": 9, "similarTo": "MARB 301", "overlap": 0.82 }],
        }))
        .into_response(),
        ("GET", ["friends"]) => axum::Json(friends_body(false)).into_response(),
        ("POST", ["friends", "requests"]) if body["email"] == "nobody@example.com" => {
            message(StatusCode::NOT_FOUND, "No one with that email uses CRAM yet")
        }
        ("POST", ["friends", "requests"]) => axum::Json(friends_body(true)).into_response(),
        ("POST", ["friends", "requests", _, "accept" | "decline"]) | ("DELETE", ["friends", _]) => {
            axum::Json(friends_body(false)).into_response()
        }
        ("GET", ["inbox"]) => axum::Json(w.inbox.lock().expect("inbox").clone()).into_response(),
        ("POST", ["inbox"]) => (StatusCode::CREATED, axum::Json(json!({ "id": "i9" }))).into_response(),
        ("DELETE", ["inbox", _]) => StatusCode::NO_CONTENT.into_response(),
        _ => message(StatusCode::NOT_FOUND, "no such route"),
    }
}

async fn spawn_worker() -> (Worker, Mock, String) {
    let w = Worker::default();
    *w.me.lock().expect("me") = json!({
        "id": "u1", "name": "Zachary Stubbs", "email": "zach@example.com", "picture": "", "school": "",
        "major": "", "friends": 1,
    });
    let (mock, base) = spawn_mock_with(Router::new().fallback(worker).with_state(w.clone())).await;
    (w, mock, base)
}

/// Starts a sign-in and comes back from Google with `code`: where the browser lands.
async fn come_back(app: &Arc<App>, code: &str) -> String {
    let start = app.auth_start("127.0.0.1:5176").await.expect("start");
    let url = Url::parse(&start.url).expect("url");
    let state = url.query_pairs().find(|(k, _)| k == "state").expect("state").1.into_owned();
    app.auth_callback(Callback { code: code.into(), state, error: String::new() }).await
}

async fn signed_in(app: &Arc<App>) {
    assert_eq!(come_back(app, "good").await, "/");
}

fn cleanup(app: &Arc<App>) {
    std::fs::remove_dir_all(&app.data).ok();
}

// ───────────────────────────── tests ─────────────────────────────

#[test]
fn course_codes_come_from_the_subject() {
    assert_eq!(course_code("MATH 251 — Calculus III"), "MATH 251");
    assert_eq!(course_code(" MARB 301 "), "MARB 301");
    assert_eq!(course_code("CHEM 101: General Chemistry"), "CHEM 101");
    assert_eq!(course_code(""), "");
}

#[test]
fn only_this_computer_can_be_the_callback() {
    assert_eq!(local_host("127.0.0.1:7357"), Some("127.0.0.1:7357"));
    assert_eq!(local_host("localhost:5176"), Some("localhost:5176"));
    for bad in ["127.0.0.1", "example.com:80", "127.0.0.1:x", "evil.127.0.0.1:80", ""] {
        assert_eq!(local_host(bad), None, "{bad}");
    }
}

#[tokio::test(flavor = "multi_thread", worker_threads = 2)]
async fn signing_in_keeps_the_session_and_signing_out_revokes_it() {
    let (w, _, base) = spawn_worker().await;
    let app = app(&base, "signin");

    let fresh = app.account().await.expect("account");
    assert_eq!((fresh.signed_in, fresh.skipped, fresh.me), (false, false, None));
    app.skip_account().await.expect("skip");
    assert!(app.account().await.expect("account").skipped);

    let start = app.auth_start("127.0.0.1:5176").await.expect("start");
    let url = Url::parse(&start.url).expect("url");
    assert_eq!(url.path(), "/v1/auth/google/start");
    assert!(start.url.starts_with(&base));
    let q: HashMap<String, String> = url.query_pairs().into_owned().collect();
    assert_eq!(q["return"], "http://127.0.0.1:5176/api/auth/callback");
    assert!(q["state"].len() >= 40, "{}", q["state"]);
    assert!(app.auth_start("cram.example.com").await.is_err(), "only a local callback");

    // A state that didn't start here, then a used code, then Google's cancel.
    let forged = app.auth_callback(Callback { code: "good".into(), state: "x".into(), error: String::new() }).await;
    assert!(forged.starts_with("/?signinError="), "{forged}");
    assert!(come_back(&app, "stale").await.contains("already+used"), "the service's sentence reaches the page");
    let cancel = app
        .auth_callback(Callback { state: q["state"].clone(), error: "access_denied".into(), ..Default::default() })
        .await;
    assert!(cancel.contains("cancelled"), "{cancel}");
    assert!(!app.account().await.expect("account").signed_in);

    signed_in(&app).await;
    let account = app.account().await.expect("account");
    assert!(account.signed_in && !account.skipped, "signing in replaces skipping");
    assert_eq!(account.me.expect("me").name, "Zachary Stubbs");
    assert!(w.calls(Method::GET, "/v1/me").iter().all(|c| c.bearer == SESSION));
    let row = app.db.call(|c| db::account(c)).await.expect("row");
    assert_eq!(row.token.as_deref(), Some(SESSION));

    let me = app
        .patch_me(MePatch { school: Some("Texas A&M University Galveston".into()), ..MePatch::default() })
        .await
        .expect("patch");
    assert_eq!(me.school, "Texas A&M University Galveston");
    let sent = &w.calls(Method::PATCH, "/v1/me")[0].body;
    assert_eq!(sent, &json!({ "school": "Texas A&M University Galveston" }), "only the fields given");
    assert!(app.patch_me(MePatch { name: Some("  ".into()), ..MePatch::default() }).await.is_err());

    app.sign_out().await.expect("sign out");
    assert_eq!(w.calls(Method::POST, "/v1/auth/signout").len(), 1);
    assert!(!app.account().await.expect("account").signed_in);
    let e = app.friends().await.unwrap_err();
    assert_eq!(e.status, StatusCode::UNAUTHORIZED);
    cleanup(&app);
}

#[tokio::test(flavor = "multi_thread", worker_threads = 2)]
async fn a_revoked_session_signs_this_computer_out() {
    let (w, _, base) = spawn_worker().await;
    let app = app(&base, "revoked");
    signed_in(&app).await;
    *w.expired.lock().expect("expired") = true;
    let e = app.inbox().await.unwrap_err();
    assert_eq!((e.status, e.message.as_str()), (StatusCode::UNAUTHORIZED, "Your sign-in ran out. Sign in again."));
    assert!(app.db.call(|c| db::account(c)).await.expect("row").token.is_none());
    assert!(!app.account().await.expect("account").signed_in);
    cleanup(&app);
}

#[tokio::test(flavor = "multi_thread", worker_threads = 2)]
async fn offline_keeps_the_last_account_seen() {
    let (_, _, base) = spawn_worker().await;
    let app = app(&base, "offline-a");
    signed_in(&app).await;
    // The same database, the service gone.
    let offline =
        Arc::new(App { share: crate::share_client::ShareClient::new("http://127.0.0.1:9"), ..clone_app(&app) });
    let account = offline.account().await.expect("account");
    assert!(account.signed_in);
    assert_eq!(account.me.expect("cached").email, "zach@example.com");
    cleanup(&app);
}

fn local(name: &str, school: &str, major: &str) -> LocalProfile {
    LocalProfile { name: name.into(), school: school.into(), major: major.into(), picture: String::new() }
}

#[tokio::test(flavor = "multi_thread", worker_threads = 2)]
async fn a_profile_on_this_computer_needs_no_account() {
    let (w, _, base) = spawn_worker().await;
    let app = app(&base, "local");
    assert_eq!(app.local_profile().await.expect("get"), None);
    assert_eq!(app.account().await.expect("account").local, None);

    let saved = app.put_local_profile(local("  Zach Stubbs ", " TAMUG ", " Marine Biology")).await.expect("put");
    assert_eq!(saved, local("Zach Stubbs", "TAMUG", "Marine Biology"), "kept trimmed");
    assert_eq!(app.local_profile().await.expect("get"), Some(saved.clone()));
    let e = app.put_local_profile(local(" ", "TAMUG", "")).await.unwrap_err();
    assert_eq!((e.status, e.message.as_str()), (StatusCode::BAD_REQUEST, "Your name can't be empty."));

    let account = app.account().await.expect("account");
    assert_eq!((account.signed_in, account.me, account.local), (false, None, Some(saved.clone())));
    app.skip_account().await.expect("skip");
    assert_eq!(app.account().await.expect("account").local, Some(saved.clone()), "skipping keeps it");
    assert!(w.calls.lock().expect("calls").is_empty(), "nothing goes online");

    // Signing in and out of Google leaves it on this computer.
    signed_in(&app).await;
    assert_eq!(app.account().await.expect("account").local, Some(saved.clone()));
    app.sign_out().await.expect("sign out");
    assert_eq!(app.account().await.expect("account").local, Some(saved));
    cleanup(&app);
}

#[tokio::test(flavor = "multi_thread", worker_threads = 2)]
async fn google_not_set_up_on_the_service_says_so_calmly() {
    let (w, _, base) = spawn_worker().await;
    let app = app(&base, "nogoogle");
    for status in [StatusCode::NOT_FOUND, StatusCode::SERVICE_UNAVAILABLE] {
        *w.google.lock().expect("google") = Some(status);
        let e = app.auth_start("127.0.0.1:5176").await.unwrap_err();
        assert_eq!((e.status, e.message.as_str()), (StatusCode::SERVICE_UNAVAILABLE, GOOGLE_NOT_SET_UP), "{status}");
    }
    // Each try asks the service first and stops there.
    let probes = w.calls(Method::GET, "/v1/auth/google/start");
    assert_eq!(probes.len(), 2);
    *w.google.lock().expect("google") = None;
    assert!(app.auth_start("127.0.0.1:5176").await.is_ok());

    // Nobody at the address at all.
    let gone = App { share: crate::share_client::ShareClient::new("http://127.0.0.1:9"), ..clone_app(&app) };
    let e = gone.auth_start("127.0.0.1:5176").await.unwrap_err();
    assert_eq!(e.status, StatusCode::SERVICE_UNAVAILABLE);
    assert!(e.message.starts_with("Couldn't reach CRAM accounts"), "{}", e.message);
    cleanup(&app);
}

#[tokio::test(flavor = "multi_thread", worker_threads = 2)]
async fn signing_in_fills_the_empty_online_fields_from_this_computer() {
    let (w, _, base) = spawn_worker().await;
    let app = app(&base, "prefill");
    app.put_local_profile(local("Zach", "Texas A&M University Galveston", "Marine Biology")).await.expect("put");
    signed_in(&app).await;
    let patches = w.calls(Method::PATCH, "/v1/me");
    assert_eq!(patches.len(), 1);
    assert_eq!(
        patches[0].body,
        json!({ "school": "Texas A&M University Galveston", "major": "Marine Biology" }),
        "Google's name stays; only the empty fields"
    );
    let me = app.account().await.expect("account").me.expect("me");
    assert_eq!((me.name.as_str(), me.school.as_str()), ("Zachary Stubbs", "Texas A&M University Galveston"));

    // Filled online already: nothing to send.
    app.sign_out().await.expect("sign out");
    signed_in(&app).await;
    assert_eq!(w.calls(Method::PATCH, "/v1/me").len(), 1);
    cleanup(&app);
}

fn clone_app(app: &Arc<App>) -> App {
    let (events, _) = tokio::sync::broadcast::channel(8);
    App {
        db: app.db.clone(),
        events,
        data: app.data.clone(),
        agents: crate::agent::Agents::new(None),
        shutdown: tokio_util::sync::CancellationToken::new(),
        share: crate::share_client::ShareClient::new(app.share.base()),
        imports: Default::default(),
        fitting: Default::default(),
        auth: Default::default(),
    }
}

#[tokio::test(flavor = "multi_thread", worker_threads = 2)]
async fn friends_and_profiles_pass_through() {
    let (w, _, base) = spawn_worker().await;
    let app = app(&base, "friends");
    signed_in(&app).await;

    let f = app.friends().await.expect("friends");
    assert_eq!((f.friends[0].name.as_str(), f.incoming[0].person.name.as_str()), ("Priya Raman", "Sam Ortiz"));
    let e = app.add_friend(AddFriend { email: " nobody@example.com ".into() }).await.unwrap_err();
    assert_eq!((e.status, e.message.as_str()), (StatusCode::NOT_FOUND, "No one with that email uses CRAM yet"));
    assert_eq!(w.calls(Method::POST, "/v1/friends/requests")[0].body, json!({ "email": "nobody@example.com" }));
    assert!(app.add_friend(AddFriend { email: "not an email".into() }).await.is_err());
    let asked = app.add_friend(AddFriend { email: "ana@example.com".into() }).await.expect("ask");
    assert_eq!(asked.outgoing[0].person.name, "Ana Torres");
    app.answer_request("r1".into(), true).await.expect("accept");
    app.answer_request("r1".into(), false).await.expect("decline");
    app.unfriend("u2".into()).await.expect("unfriend");
    let paths: Vec<String> =
        w.calls.lock().expect("calls").iter().map(|c| format!("{} {}", c.method, c.path)).collect();
    for want in ["POST /v1/friends/requests/r1/accept", "POST /v1/friends/requests/r1/decline", "DELETE /v1/friends/u2"]
    {
        assert!(paths.iter().any(|p| p == want), "{want} in {paths:?}");
    }

    let p = app.profile("u 3/x".into()).await.expect("profile");
    assert_eq!(p.courses[0].overlap, Some(0.82));
    assert_eq!(w.calls(Method::GET, "/v1/users/").len(), 1);
    assert_eq!(w.calls(Method::GET, "/v1/users/u%203%2Fx").len(), 1, "ids are escaped");
    cleanup(&app);
}

#[tokio::test(flavor = "multi_thread", worker_threads = 2)]
async fn a_visible_published_course_is_listed_and_follows_its_visibility() {
    let (w, mock, base) = spawn_worker().await;
    let app = app(&base, "listing");
    let s = sharer_course(&app).await;
    let id = s.course.id.clone();
    assert_eq!(s.course.visibility, Visibility::Private, "private by default");
    let patch = |v| CoursePatch { visibility: Some(v), ..CoursePatch::default() };

    // Signed out and unpublished: stored, nothing listed.
    let c = app.patch_course(id.clone(), patch(Visibility::Friends)).await.expect("friends");
    assert_eq!(c.visibility, Visibility::Friends);
    signed_in(&app).await;
    app.patch_course(id.clone(), CoursePatch { title: Some("Calculus 3".into()), ..CoursePatch::default() })
        .await
        .expect("rename");
    assert!(w.calls(Method::PUT, "/v1/me/courses").is_empty(), "unpublished courses aren't listed");

    // Publishing lists it, with the share's edit token as proof.
    let published = app.publish(id.clone(), options()).await.expect("publish");
    let sid = published.share.share_id.clone();
    let puts = w.calls(Method::PUT, &format!("/v1/me/courses/{sid}"));
    assert_eq!(puts.len(), 1);
    let edit_token = mock.shares.lock().expect("mock")[&sid].token.clone();
    assert_eq!((puts[0].bearer.as_str(), puts[0].share_token.as_str()), (SESSION, edit_token.as_str()));
    assert_eq!(puts[0].body, json!({ "code": "MATH 251", "title": "Calculus 3", "units": 3, "visibility": "friends" }));

    // Everyone, then a rename, re-list; private takes it off.
    app.patch_course(id.clone(), patch(Visibility::Public)).await.expect("public");
    app.patch_course(id.clone(), CoursePatch { subject: Some("MATH 252".into()), ..CoursePatch::default() })
        .await
        .expect("subject");
    let puts = w.calls(Method::PUT, "/v1/me/courses");
    assert_eq!(puts.len(), 3);
    assert_eq!(
        (puts[1].body["visibility"].as_str(), puts[2].body["code"].as_str()),
        (Some("public"), Some("MATH 252"))
    );
    app.patch_course(id.clone(), patch(Visibility::Private)).await.expect("private");
    assert_eq!(w.calls(Method::DELETE, &format!("/v1/me/courses/{sid}")).len(), 1);
    // Private and only settings changed: no calls.
    app.patch_course(id.clone(), CoursePatch { exam_label: Some("Midterm".into()), ..CoursePatch::default() })
        .await
        .expect("label");
    assert_eq!(w.calls(Method::PUT, "/v1/me/courses").len() + w.calls(Method::DELETE, "/v1/me/courses").len(), 4);

    // Unpublishing a visible course takes it off the profile too.
    app.patch_course(id.clone(), patch(Visibility::Friends)).await.expect("friends again");
    app.unpublish(id.clone()).await.expect("unpublish");
    assert_eq!(w.calls(Method::DELETE, &format!("/v1/me/courses/{sid}")).len(), 2);
    assert_eq!(app.db.call(move |c| db::course(c, &id)).await.expect("course").visibility, Visibility::Friends);
    cleanup(&app);
}

#[tokio::test(flavor = "multi_thread", worker_threads = 2)]
async fn signing_in_lists_what_was_made_visible_while_signed_out() {
    let (w, _, base) = spawn_worker().await;
    let app = app(&base, "relist");
    let s = sharer_course(&app).await;
    app.publish(s.course.id.clone(), options()).await.expect("publish");
    app.patch_course(s.course.id.clone(), CoursePatch { visibility: Some(Visibility::Public), ..Default::default() })
        .await
        .expect("public");
    assert!(w.calls(Method::PUT, "/v1/me/courses").is_empty());
    signed_in(&app).await;
    app.sync_all_listings().await;
    assert_eq!(w.calls(Method::PUT, "/v1/me/courses")[0].body["visibility"], "public");
    cleanup(&app);
}

#[tokio::test(flavor = "multi_thread", worker_threads = 2)]
async fn sending_publishes_once_and_reaches_each_friend() {
    let (w, mock, base) = spawn_worker().await;
    let app = app(&base, "send");
    let s = sharer_course(&app).await;
    let id = s.course.id.clone();
    let send =
        |to: Vec<&str>| SendCourse { to: to.into_iter().map(str::to_owned).collect(), note: " For Friday ".into() };

    assert_eq!(app.send_course(id.clone(), send(vec!["u2"])).await.unwrap_err().status, StatusCode::UNAUTHORIZED);
    assert!(mock.shares.lock().expect("mock").is_empty(), "nothing published when signed out");
    signed_in(&app).await;
    assert!(app.send_course(id.clone(), send(vec![" "])).await.is_err(), "nobody picked");

    let sent = app.send_course(id.clone(), send(vec!["u2", "u4"])).await.expect("send");
    assert_eq!(sent.sent, 2);
    let share = sent.course.share.clone().expect("published");
    assert!(!share.options.include_sources, "files stay home unless chosen");
    assert_eq!(share.options.author, "Zachary Stubbs");
    let posts = w.calls(Method::POST, "/v1/inbox");
    assert_eq!(posts.len(), 2);
    assert_eq!(posts[0].body, json!({ "to": "u2", "shareId": share.share_id, "note": "For Friday" }));
    assert_eq!(posts[1].body["to"], "u4");

    // Already published and current: sent as is.
    app.send_course(id.clone(), send(vec!["u3"])).await.expect("again");
    assert_eq!(mock.shares.lock().expect("mock").len(), 1);
    assert_eq!(app.db.call(move |c| db::course(c, &id)).await.expect("course").share.expect("share").revision, 1);
    cleanup(&app);
}

#[tokio::test(flavor = "multi_thread", worker_threads = 2)]
async fn a_course_in_the_inbox_opens_as_an_import_preview() {
    let (w, _, base) = spawn_worker().await;
    let alice = app(&base, "inbox-alice");
    let bob = app(&base, "inbox-bob");
    let s = sharer_course(&alice).await;
    let published = alice.publish(s.course.id.clone(), options()).await.expect("publish");
    *w.inbox.lock().expect("inbox") = vec![json!({
        "id": "i1", "from": person("u2", "Priya Raman"), "shareId": published.share.share_id,
        "code": "MATH 251", "title": "Calculus III", "note": "Good luck", "at": 3, "prebaked": false,
    })];
    signed_in(&bob).await;

    let items = bob.inbox().await.expect("inbox");
    assert_eq!((items[0].from.name.as_str(), items[0].note.as_str()), ("Priya Raman", "Good luck"));
    let preview = bob.open_inbox("i1".into()).await.expect("open");
    assert_eq!((preview.title.as_str(), preview.units), ("Calculus III", 3));
    let course = bob.import(preview.token).await.expect("import");
    assert_eq!(course.origin.expect("origin").share_id, published.share.share_id);
    assert_eq!(course.visibility, Visibility::Private, "an imported course starts private");
    assert_eq!(bob.open_inbox("nope".into()).await.unwrap_err().status, StatusCode::NOT_FOUND);
    bob.dismiss_inbox("i1".into()).await.expect("dismiss");
    assert_eq!(w.calls(Method::DELETE, "/v1/inbox/i1").len(), 1);
    for a in [alice, bob] {
        cleanup(&a);
    }
}

#[tokio::test(flavor = "multi_thread", worker_threads = 2)]
async fn the_browser_signs_in_through_the_local_routes() {
    let (_, _, base) = spawn_worker().await;
    let app = app(&base, "routes");
    let listener = tokio::net::TcpListener::bind("127.0.0.1:0").await.expect("bind");
    let local = format!("http://{}", listener.local_addr().expect("addr"));
    let router = crate::api::router(Arc::clone(&app));
    tokio::spawn(async move { axum::serve(listener, router).await.expect("serve") });
    let http = reqwest::Client::builder().redirect(reqwest::redirect::Policy::none()).build().expect("client");

    let account: Account =
        http.get(format!("{local}/api/account")).send().await.expect("get").json().await.expect("json");
    assert!(!account.signed_in && !account.skipped);
    let start: AuthStart =
        http.post(format!("{local}/api/auth/start")).send().await.expect("start").json().await.expect("json");
    let url = Url::parse(&start.url).expect("url");
    let q: HashMap<String, String> = url.query_pairs().into_owned().collect();
    assert_eq!(q["return"], format!("{local}/api/auth/callback"), "back to the address the browser used");

    let back =
        http.get(format!("{local}/api/auth/callback?code=good&state={}", q["state"])).send().await.expect("callback");
    assert!(back.status().is_redirection());
    assert_eq!(back.headers()[header::LOCATION], "/");
    let account: Account =
        http.get(format!("{local}/api/account")).send().await.expect("get").json().await.expect("json");
    assert_eq!(account.me.expect("me").id, "u1");

    let replay =
        http.get(format!("{local}/api/auth/callback?code=good&state={}", q["state"])).send().await.expect("replay");
    assert!(replay.headers()[header::LOCATION].to_str().expect("location").starts_with("/?signinError="));

    let out = http.post(format!("{local}/api/auth/signout")).send().await.expect("sign out");
    assert_eq!(out.status(), StatusCode::NO_CONTENT);
    let skip = http.post(format!("{local}/api/account/skip")).send().await.expect("skip");
    assert_eq!(skip.status(), StatusCode::NO_CONTENT);
    let account: Account =
        http.get(format!("{local}/api/account")).send().await.expect("get").json().await.expect("json");
    assert!(!account.signed_in && account.skipped);
    let friends = http.get(format!("{local}/api/friends")).send().await.expect("friends");
    assert_eq!(friends.status(), StatusCode::UNAUTHORIZED);

    let none: Option<LocalProfile> =
        http.get(format!("{local}/api/profile/local")).send().await.expect("get").json().await.expect("json");
    assert_eq!(none, None);
    let put = http
        .put(format!("{local}/api/profile/local"))
        .json(&json!({ "name": " Zach ", "school": "TAMUG", "major": "Biology" }))
        .send()
        .await
        .expect("put");
    assert_eq!(put.status(), StatusCode::OK);
    let saved: Option<LocalProfile> =
        http.get(format!("{local}/api/profile/local")).send().await.expect("get").json().await.expect("json");
    assert_eq!(saved.as_ref().map(|p| p.name.as_str()), Some("Zach"));
    let account: Account =
        http.get(format!("{local}/api/account")).send().await.expect("get").json().await.expect("json");
    assert_eq!(account.local, saved);
    let blank = json!({ "name": "", "school": "", "major": "" });
    let empty = http.put(format!("{local}/api/profile/local")).json(&blank).send().await.expect("put");
    assert_eq!(empty.status(), StatusCode::BAD_REQUEST);
    cleanup(&app);
}

// ───────────────────────────── the photo on this computer ─────────────────────────────

/// The first bytes of each kind of picture, padded.
fn png() -> Vec<u8> {
    [b"\x89PNG\r\n\x1a\n".as_slice(), &[7; 40]].concat()
}
fn jpeg() -> Vec<u8> {
    [b"\xff\xd8\xff\xe0".as_slice(), &[9; 40]].concat()
}
fn webp() -> Vec<u8> {
    [b"RIFF\x24\0\0\0WEBPVP8 ".as_slice(), &[3; 40]].concat()
}

fn photo_files(app: &App) -> Vec<String> {
    let mut names: Vec<String> = std::fs::read_dir(app.data.join("profile"))
        .map(|d| d.filter_map(|e| e.ok()).map(|e| e.file_name().to_string_lossy().into_owned()).collect())
        .unwrap_or_default();
    names.sort();
    names
}

#[tokio::test(flavor = "multi_thread", worker_threads = 2)]
async fn a_photo_on_this_computer_replaces_the_initials() {
    let (w, _, base) = spawn_worker().await;
    let app = app(&base, "photo");
    let e = app.put_local_photo(&png()).await.unwrap_err();
    assert_eq!((e.status, e.message.as_str()), (StatusCode::BAD_REQUEST, "Make your profile first, then add a photo."));
    app.put_local_profile(local("Zach", "TAMUG", "")).await.expect("profile");
    assert_eq!(app.local_profile().await.expect("get").expect("profile").picture, "", "initials until a photo");

    let p = app.put_local_photo(&png()).await.expect("png");
    assert_eq!((p.name.as_str(), p.picture.as_str()), ("Zach", "/api/profile/local/photo?v=1"));
    assert_eq!(photo_files(&app), ["photo.png"]);
    assert_eq!(app.local_photo().await.expect("get"), (png(), "image/png"));
    assert_eq!(app.account().await.expect("account").local.expect("local").picture, p.picture);

    // A new photo takes the old one's place, at a new URL.
    let p = app.put_local_photo(&jpeg()).await.expect("jpeg");
    assert_eq!(p.picture, "/api/profile/local/photo?v=2");
    assert_eq!(photo_files(&app), ["photo.jpg"]);
    assert_eq!(app.local_photo().await.expect("get"), (jpeg(), "image/jpeg"));
    app.put_local_photo(&webp()).await.expect("webp");
    assert_eq!(app.local_photo().await.expect("get"), (webp(), "image/webp"));

    // Editing the words keeps it; a picture sent in the body is ignored.
    let edited =
        LocalProfile { picture: "https://elsewhere.example/x.png".into(), ..local("Zach Stubbs", "TAMUG", "") };
    let edited = app.put_local_profile(edited).await.expect("edit");
    assert_eq!(edited.picture, "/api/profile/local/photo?v=3");

    // Only pictures, and not huge ones; the photo there stays.
    for bad in [b"hello, not a picture".to_vec(), vec![], b"RIFF\x24\0\0\0WAVEfmt ".to_vec(), b"GIF89a....".to_vec()] {
        let e = app.put_local_photo(&bad).await.unwrap_err();
        assert_eq!((e.status, e.message.as_str()), (StatusCode::BAD_REQUEST, NOT_A_PHOTO), "{bad:?}");
    }
    let huge = [png(), vec![0; MAX_PHOTO_BYTES]].concat();
    let e = app.put_local_photo(&huge).await.unwrap_err();
    assert_eq!((e.status, e.message.as_str()), (StatusCode::PAYLOAD_TOO_LARGE, PHOTO_TOO_BIG));
    assert_eq!(app.local_photo().await.expect("still there").1, "image/webp");

    let p = app.delete_local_photo().await.expect("delete").expect("profile");
    assert_eq!((p.name.as_str(), p.picture.as_str()), ("Zach Stubbs", ""));
    assert!(photo_files(&app).is_empty());
    assert_eq!(app.local_photo().await.unwrap_err().status, StatusCode::NOT_FOUND);
    assert_eq!(app.delete_local_photo().await.expect("again").expect("profile").picture, "", "removing twice is fine");
    assert!(w.calls.lock().expect("calls").is_empty(), "nothing goes online");
    cleanup(&app);
}

#[tokio::test(flavor = "multi_thread", worker_threads = 2)]
async fn signed_in_a_photo_makes_the_profile_on_this_computer_from_the_account() {
    let (_, _, base) = spawn_worker().await;
    let app = app(&base, "photo-online");
    signed_in(&app).await;
    let p = app.put_local_photo(&png()).await.expect("png");
    assert_eq!((p.name.as_str(), p.picture.as_str()), ("Zachary Stubbs", "/api/profile/local/photo?v=1"));
    let account = app.account().await.expect("account");
    assert_eq!(account.me.expect("me").picture, "", "the online profile is untouched");
    assert_eq!(account.local, Some(p.clone()));
    app.sign_out().await.expect("sign out");
    assert_eq!(app.account().await.expect("account").local, Some(p), "kept after signing out");
    cleanup(&app);
}

#[tokio::test(flavor = "multi_thread", worker_threads = 2)]
async fn the_browser_uploads_reads_and_removes_the_photo() {
    let (_, _, base) = spawn_worker().await;
    let app = app(&base, "photo-routes");
    let listener = tokio::net::TcpListener::bind("127.0.0.1:0").await.expect("bind");
    let local_url = format!("http://{}", listener.local_addr().expect("addr"));
    let router = crate::api::router(Arc::clone(&app));
    tokio::spawn(async move { axum::serve(listener, router).await.expect("serve") });
    let http = reqwest::Client::new();
    let photo = format!("{local_url}/api/profile/local/photo");
    app.put_local_profile(local("Zach", "", "")).await.expect("profile");

    let put = http.put(&photo).header(header::CONTENT_TYPE, "image/png").body(png()).send().await.expect("put");
    assert_eq!(put.status(), StatusCode::OK);
    let p: LocalProfile = put.json().await.expect("json");
    assert_eq!(p.picture, "/api/profile/local/photo?v=1");

    let got = http.get(format!("{local_url}{}", p.picture)).send().await.expect("get");
    assert_eq!(got.status(), StatusCode::OK);
    assert_eq!(got.headers()[header::CONTENT_TYPE], "image/png");
    assert!(got.headers()[header::CACHE_CONTROL].to_str().expect("cache").contains("immutable"), "a URL per photo");
    assert_eq!(got.bytes().await.expect("bytes").as_ref(), png().as_slice());
    let bare = http.get(&photo).send().await.expect("get");
    assert_eq!(bare.headers()[header::CACHE_CONTROL], "no-cache");

    let text =
        http.put(&photo).header(header::CONTENT_TYPE, "image/png").body("not a picture").send().await.expect("text");
    assert_eq!(text.status(), StatusCode::BAD_REQUEST);
    assert_eq!(text.json::<ApiError>().await.expect("json").message, NOT_A_PHOTO);
    // One byte over (a bigger body is cut off at the same point, before it is all sent).
    let over = [png(), vec![0; MAX_PHOTO_BYTES + 1 - png().len()]].concat();
    let huge = http.put(&photo).body(over).send().await.expect("huge");
    assert_eq!(huge.status(), StatusCode::PAYLOAD_TOO_LARGE);
    assert_eq!(huge.json::<ApiError>().await.expect("json").message, PHOTO_TOO_BIG);

    let gone = http.delete(&photo).send().await.expect("delete");
    assert_eq!(gone.status(), StatusCode::OK);
    assert_eq!(gone.json::<Option<LocalProfile>>().await.expect("json").expect("profile").picture, "");
    assert_eq!(http.get(&photo).send().await.expect("get").status(), StatusCode::NOT_FOUND);
    cleanup(&app);
}
