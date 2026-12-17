//! Signing in by code, account proxies, the profile listing queue (fail-closed unlisting included), sending to friends
//! and the profile on this computer, against an in-process stub of the share service's account API (beside the share
//! mock of `share::tests`).

use std::sync::{Arc, Mutex};

use axum::Router;
use axum::body::Bytes;
use axum::extract::State;
use axum::http::{HeaderMap, Method, StatusCode, Uri, header};
use axum::response::{IntoResponse, Response};
use serde_json::{Value, json};

use super::*;
use crate::app::App;
use crate::guard::tests::serve;
use crate::share::tests::{Mock, app, options, sharer_course, spawn_mock_with};
use crate::share_client::GOOGLE_NOT_SET_UP;

/// One call the stub answered.
#[derive(Debug, Clone)]
struct Call {
    method: Method,
    path: String,
    bearer: String,
    share_token: String,
    body: Value,
    raw: Vec<u8>,
}

/// What the learner did on the sign-in page, as far as the service knows.
#[derive(Clone, Copy, Debug, PartialEq)]
enum Page {
    Nothing,
    SignedIn,
    Cancelled,
    Expired,
}

#[derive(Clone)]
struct Worker {
    calls: Arc<Mutex<Vec<Call>>>,
    me: Arc<Mutex<Value>>,
    /// Session tokens handed out; the last is the live one.
    sessions: Arc<Mutex<Vec<String>>>,
    /// Every session was revoked on the service.
    expired: Arc<Mutex<bool>>,
    inbox: Arc<Mutex<Vec<Value>>>,
    /// What `POST /v1/auth/device` answers instead of starting: 404 not deployed, 503 no Google secrets.
    google: Arc<Mutex<Option<StatusCode>>>,
    challenge: Arc<Mutex<String>>,
    page: Arc<Mutex<Page>>,
    /// Profile listing calls fail (the service is having a bad day).
    listings_down: Arc<Mutex<bool>>,
}

impl Default for Worker {
    fn default() -> Self {
        Worker {
            calls: Arc::default(),
            me: Arc::default(),
            sessions: Arc::default(),
            expired: Arc::default(),
            inbox: Arc::default(),
            google: Arc::default(),
            challenge: Arc::default(),
            page: Arc::new(Mutex::new(Page::Nothing)),
            listings_down: Arc::default(),
        }
    }
}

impl Worker {
    fn calls(&self, method: Method, prefix: &str) -> Vec<Call> {
        let calls = self.calls.lock().expect("calls");
        calls.iter().filter(|c| c.method == method && c.path.starts_with(prefix)).cloned().collect()
    }

    fn set<T>(&self, slot: &Mutex<T>, value: T) {
        *slot.lock().expect("lock") = value;
    }
}

fn message(status: StatusCode, text: &str) -> Response {
    (status, axum::Json(json!({ "message": text }))).into_response()
}

fn person(id: &str, name: &str) -> Value {
    json!({ "id": id, "name": name, "picture": "", "school": "Texas A&M University" })
}

fn friends_body(outgoing: bool) -> Value {
    let outgoing = if outgoing { json!([{ "id": "r2", "label": "ana@example.com", "at": 5 }]) } else { json!([]) };
    json!({
        "friends": [person("u2", "Priya Raman")],
        "incoming": [{ "id": "r1", "person": person("u3", "Sam Ortiz"), "at": 4 }],
        "outgoing": outgoing,
        "blocked": [],
        "invites": [],
    })
}

fn challenge_of(verifier: &str) -> String {
    URL_SAFE_NO_PAD.encode(Sha256::digest(verifier.as_bytes()))
}

async fn worker(State(w): State<Worker>, method: Method, uri: Uri, headers: HeaderMap, raw: Bytes) -> Response {
    let path = uri.path().to_owned();
    let get = |name: &str| headers.get(name).and_then(|v| v.to_str().ok()).unwrap_or_default().to_owned();
    let bearer = get(header::AUTHORIZATION.as_str()).trim_start_matches("Bearer ").to_owned();
    let body: Value = serde_json::from_slice(&raw).unwrap_or(Value::Null);
    w.calls.lock().expect("calls").push(Call {
        method: method.clone(),
        path: path.clone(),
        bearer: bearer.clone(),
        share_token: get("x-share-token"),
        body: body.clone(),
        raw: raw.to_vec(),
    });
    if path == "/v1/auth/device" {
        if let Some(status) = *w.google.lock().expect("google") {
            return message(status, "Google sign-in isn't set up on this share service yet.");
        }
        w.set(&w.challenge, body["challenge"].as_str().unwrap_or_default().to_owned());
        w.set(&w.page, Page::Nothing);
        let base = format!("http://{}", get("host"));
        return (
            StatusCode::CREATED,
            axum::Json(json!({
                "device": "dev-1", "code": "BCDF-GHJK", "verifyUrl": format!("{base}/link"),
                "expiresAt": now_ms() + 600_000, "interval": 1,
            })),
        )
            .into_response();
    }
    if path == "/v1/auth/device/token" {
        let verifier = body["verifier"].as_str().unwrap_or_default();
        if body["device"] != "dev-1" || challenge_of(verifier) != *w.challenge.lock().expect("challenge") {
            return message(StatusCode::FORBIDDEN, "This sign-in can't be finished from here. Choose Sign in again.");
        }
        let page = *w.page.lock().expect("page");
        return match page {
            Page::Nothing => axum::Json(json!({ "status": "waiting" })).into_response(),
            Page::Cancelled => message(StatusCode::FORBIDDEN, "Sign-in was cancelled."),
            Page::Expired => message(StatusCode::GONE, "This sign-in expired. Choose Sign in again for a new code."),
            Page::SignedIn => {
                w.set(&w.page, Page::Expired);
                let token = {
                    let mut sessions = w.sessions.lock().expect("sessions");
                    let token = format!("sess-{}", sessions.len() + 1);
                    sessions.push(token.clone());
                    token
                };
                axum::Json(json!({ "status": "done", "token": token, "user": *w.me.lock().expect("me") }))
                    .into_response()
            }
        };
    }
    let live = w.sessions.lock().expect("sessions").last().cloned().unwrap_or_default();
    if bearer.is_empty() || bearer != live || *w.expired.lock().expect("expired") {
        // Revoking an old session still answers like the service does.
        if path == "/v1/auth/signout" {
            return StatusCode::NO_CONTENT.into_response();
        }
        return message(StatusCode::UNAUTHORIZED, "bad session");
    }
    let listings_down = *w.listings_down.lock().expect("down");
    let segments: Vec<&str> = path.trim_start_matches("/v1/").split('/').collect();
    match (method.as_str(), segments.as_slice()) {
        ("POST", ["auth", "signout"]) => StatusCode::NO_CONTENT.into_response(),
        ("GET", ["me"]) => axum::Json(w.me.lock().expect("me").clone()).into_response(),
        ("DELETE", ["me"]) => StatusCode::NO_CONTENT.into_response(),
        ("PATCH", ["me"]) => {
            let mut me = w.me.lock().expect("me");
            for key in ["name", "school", "major", "findable"] {
                if let Some(v) = body.get(key) {
                    me[key] = v.clone();
                }
            }
            axum::Json(me.clone()).into_response()
        }
        ("PUT", ["me", "photo"]) => {
            let mut me = w.me.lock().expect("me");
            me["picture"] = json!("https://cram.test/v1/users/u1/photo?v=1");
            axum::Json(me.clone()).into_response()
        }
        ("PUT" | "DELETE", ["me", "courses", _]) if listings_down => {
            message(StatusCode::SERVICE_UNAVAILABLE, "Try again in a minute.")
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
        ("POST", ["friends", "requests"]) => axum::Json(friends_body(true)).into_response(),
        ("POST", ["friends", "invites"]) => (
            StatusCode::CREATED,
            axum::Json(
                json!({ "id": "inv1", "code": "KQTM-BXPD", "url": "https://cram.test/f/KQTM-BXPD", "expiresAt": 9 }),
            ),
        )
            .into_response(),
        ("POST", ["friends", "requests", _, "accept" | "decline"])
        | ("POST", ["friends", "invites", "redeem"] | ["friends", "blocks"])
        | ("DELETE", ["friends", _] | ["friends", "invites", _] | ["friends", "blocks", _]) => {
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
    w.set(
        &w.me,
        json!({
            "id": "u1", "name": "Zachary Stubbs", "email": "zach@example.com", "picture": "", "school": "",
            "major": "", "friends": 1, "findable": false,
        }),
    );
    let (mock, base) = spawn_mock_with(Router::new().fallback(worker).with_state(w.clone())).await;
    (w, mock, base)
}

/// Waits (up to 10 s) for the sign-in started here to settle.
async fn settled(app: &Arc<App>) -> SignInStatus {
    for _ in 0..200 {
        let s = app.auth_status();
        if s.state != SignInState::Waiting {
            return s;
        }
        tokio::time::sleep(Duration::from_millis(50)).await;
    }
    panic!("the sign-in never settled");
}

/// Starts a sign-in here, does `on_page` on the sign-in page, and waits for CRAM to notice.
async fn sign_in_as(app: &Arc<App>, w: &Worker, on_page: Page) -> SignInStatus {
    app.auth_start().await.expect("start");
    w.set(&w.page, on_page);
    settled(app).await
}

async fn signed_in(app: &Arc<App>, w: &Worker) {
    assert_eq!(sign_in_as(app, w, Page::SignedIn).await.state, SignInState::Done);
}

fn cleanup(app: &Arc<App>) {
    std::fs::remove_dir_all(&app.data).ok();
}

fn local(name: &str, school: &str, major: &str) -> LocalProfile {
    LocalProfile { name: name.into(), school: school.into(), major: major.into(), picture: String::new() }
}

fn patch(v: Visibility) -> CoursePatch {
    CoursePatch { visibility: Some(v), ..CoursePatch::default() }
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
fn verifiers_are_fresh_and_their_challenge_is_the_sha256() {
    let (a, ca) = verifier().expect("verifier");
    let (b, _) = verifier().expect("verifier");
    assert_ne!(a, b);
    assert_eq!(a.len(), 43);
    assert_eq!(ca, challenge_of(&a));
    assert_eq!(ca.len(), 43);
}

#[test]
fn listing_retries_back_off_to_an_hour() {
    assert_eq!(backoff_ms(0), 30_000);
    assert_eq!(backoff_ms(1), 60_000);
    assert_eq!(backoff_ms(40), MAX_BACKOFF_MS);
}

#[tokio::test(flavor = "multi_thread", worker_threads = 2)]
async fn signing_in_by_code_keeps_the_session_and_signing_out_revokes_it() {
    let (w, _, base) = spawn_worker().await;
    let app = app(&base, "signin");

    let fresh = app.account().await.expect("account");
    assert_eq!((fresh.signed_in, fresh.skipped, fresh.me), (false, false, None));
    app.skip_account().await.expect("skip");
    assert!(app.account().await.expect("account").skipped);

    let start = app.auth_start().await.expect("start");
    assert_eq!(start.code, "BCDF-GHJK");
    assert!(start.url.starts_with(&base) && start.url.ends_with("/link"), "{}", start.url);
    assert_eq!(app.auth_status().state, SignInState::Waiting);
    assert_eq!(app.auth_status().start, Some(start.clone()));
    // The verifier never leaves this process until the end; the service only ever sees its hash first.
    let asked = &w.calls(Method::POST, "/v1/auth/device")[0].body;
    assert_eq!(asked["challenge"].as_str().map(str::len), Some(43));
    tokio::time::sleep(Duration::from_millis(1500)).await;
    assert_eq!(app.auth_status().state, SignInState::Waiting, "still waiting until the learner signs in");
    assert!(!app.account().await.expect("account").signed_in);

    w.set(&w.page, Page::SignedIn);
    assert_eq!(settled(&app).await.state, SignInState::Done);
    let account = app.account().await.expect("account");
    assert!(account.signed_in && !account.skipped, "signing in replaces skipping");
    assert_eq!(account.me.expect("me").name, "Zachary Stubbs");
    assert_eq!(app.db.call(|c| db::account(c)).await.expect("row").token.as_deref(), Some("sess-1"));
    let polls = w.calls(Method::POST, "/v1/auth/device/token");
    assert!(polls.iter().all(|p| challenge_of(p.body["verifier"].as_str().expect("verifier")) == asked["challenge"]));

    let me = app
        .patch_me(MePatch { school: Some("Texas A&M University Galveston".into()), ..MePatch::default() })
        .await
        .expect("patch");
    assert_eq!(me.school, "Texas A&M University Galveston");
    assert_eq!(w.calls(Method::PATCH, "/v1/me")[0].body, json!({ "school": "Texas A&M University Galveston" }));
    let me = app.patch_me(MePatch { findable: Some(true), ..MePatch::default() }).await.expect("findable");
    assert!(me.findable);
    assert!(app.patch_me(MePatch { name: Some("  ".into()), ..MePatch::default() }).await.is_err());

    // "Go offline": the session ends on the service, CRAM keeps working signed out.
    app.sign_out().await.expect("sign out");
    let out = w.calls(Method::POST, "/v1/auth/signout");
    assert_eq!((out.len(), out[0].bearer.as_str()), (1, "sess-1"));
    assert!(!app.account().await.expect("account").signed_in);
    assert_eq!(app.friends().await.unwrap_err().status, StatusCode::UNAUTHORIZED);
    cleanup(&app);
}

#[tokio::test(flavor = "multi_thread", worker_threads = 2)]
async fn signing_in_again_ends_the_old_session() {
    let (w, _, base) = spawn_worker().await;
    let app = app(&base, "resign");
    signed_in(&app, &w).await;
    signed_in(&app, &w).await;
    assert_eq!(app.db.call(|c| db::account(c)).await.expect("row").token.as_deref(), Some("sess-2"));
    let revoked = w.calls(Method::POST, "/v1/auth/signout");
    assert_eq!(revoked.iter().map(|c| c.bearer.as_str()).collect::<Vec<_>>(), ["sess-1"]);
    cleanup(&app);
}

#[tokio::test(flavor = "multi_thread", worker_threads = 2)]
async fn cancelled_expired_and_stopped_sign_ins_say_so() {
    let (w, _, base) = spawn_worker().await;
    let app = app(&base, "signin-fail");
    let cancelled = sign_in_as(&app, &w, Page::Cancelled).await;
    assert_eq!((cancelled.state, cancelled.message.as_str()), (SignInState::Failed, "Sign-in was cancelled."));
    let expired = sign_in_as(&app, &w, Page::Expired).await;
    assert_eq!(expired.state, SignInState::Expired);

    // Stopped here: nothing more is asked.
    app.auth_start().await.expect("start");
    app.auth_cancel();
    assert_eq!(app.auth_status().state, SignInState::Idle);
    let asked = w.calls(Method::POST, "/v1/auth/device/token").len();
    w.set(&w.page, Page::SignedIn);
    tokio::time::sleep(Duration::from_millis(1500)).await;
    assert_eq!(w.calls(Method::POST, "/v1/auth/device/token").len(), asked);
    assert!(!app.account().await.expect("account").signed_in);
    cleanup(&app);
}

#[tokio::test(flavor = "multi_thread", worker_threads = 2)]
async fn google_not_set_up_on_the_service_says_so_calmly() {
    let (w, _, base) = spawn_worker().await;
    let app = app(&base, "nogoogle");
    for status in [StatusCode::NOT_FOUND, StatusCode::SERVICE_UNAVAILABLE] {
        w.set(&w.google, Some(status));
        let e = app.auth_start().await.unwrap_err();
        assert_eq!((e.status, e.message.as_str()), (StatusCode::SERVICE_UNAVAILABLE, GOOGLE_NOT_SET_UP), "{status}");
    }
    let gone = app_at("http://127.0.0.1:9", &app);
    let e = gone.auth_start().await.unwrap_err();
    assert_eq!(e.status, StatusCode::SERVICE_UNAVAILABLE);
    assert!(e.message.starts_with("Couldn't reach CRAM accounts"), "{}", e.message);
    cleanup(&app);
}

/// The same database and files with the share service at `base`.
fn app_at(base: &str, app: &Arc<App>) -> Arc<App> {
    let (events, _) = tokio::sync::broadcast::channel(8);
    Arc::new(App {
        db: app.db.clone(),
        events,
        data: app.data.clone(),
        agents: crate::agent::Agents::new(None),
        shutdown: CancellationToken::new(),
        share: crate::share_client::ShareClient::new(base),
        imports: Default::default(),
        fitting: Default::default(),
        together: Default::default(),
        auth: Default::default(),
    })
}

#[tokio::test(flavor = "multi_thread", worker_threads = 2)]
async fn a_revoked_session_signs_this_computer_out() {
    let (w, _, base) = spawn_worker().await;
    let app = app(&base, "revoked");
    signed_in(&app, &w).await;
    w.set(&w.expired, true);
    let e = app.inbox().await.unwrap_err();
    assert_eq!((e.status, e.message.as_str()), (StatusCode::UNAUTHORIZED, "Your sign-in ran out. Sign in again."));
    assert!(app.db.call(|c| db::account(c)).await.expect("row").token.is_none());
    assert!(!app.account().await.expect("account").signed_in);
    cleanup(&app);
}

#[tokio::test(flavor = "multi_thread", worker_threads = 2)]
async fn the_account_answers_at_once_even_when_the_service_hangs() {
    let (w, _, base) = spawn_worker().await;
    let app = app(&base, "nowait");
    signed_in(&app, &w).await;
    // A service that accepts connections and never answers.
    let hang = tokio::net::TcpListener::bind("127.0.0.1:0").await.expect("bind");
    let hung = app_at(&format!("http://{}", hang.local_addr().expect("addr")), &app);
    let started = Instant::now();
    let account = hung.account().await.expect("account");
    assert!(started.elapsed() < Duration::from_millis(500), "{:?}", started.elapsed());
    assert!(account.signed_in);
    assert_eq!(account.me.expect("last seen").email, "zach@example.com");
    cleanup(&app);
}

#[tokio::test(flavor = "multi_thread", worker_threads = 2)]
async fn a_profile_on_this_computer_needs_no_account_and_goes_online_only_when_asked() {
    let (w, _, base) = spawn_worker().await;
    let app = app(&base, "local");
    assert_eq!(app.local_profile().await.expect("get"), None);
    let saved = app.put_local_profile(local("  Zach Stubbs ", " TAMUG ", " Marine Biology")).await.expect("put");
    assert_eq!(saved, local("Zach Stubbs", "TAMUG", "Marine Biology"), "kept trimmed");
    let e = app.put_local_profile(local(" ", "TAMUG", "")).await.unwrap_err();
    assert_eq!((e.status, e.message.as_str()), (StatusCode::BAD_REQUEST, "Your name can't be empty."));
    app.put_local_photo(&jpeg_with_exif()).await.expect("photo");
    assert!(w.calls.lock().expect("calls").is_empty(), "nothing goes online");

    // The first sign-in asks; nothing is uploaded until the answer.
    signed_in(&app, &w).await;
    let account = app.account().await.expect("account");
    assert!(account.profile_offer);
    assert!(w.calls(Method::PATCH, "/v1/me").is_empty() && w.calls(Method::PUT, "/v1/me/photo").is_empty());

    let answered = app.answer_profile_offer(ProfileOffer { upload: true }).await.expect("upload");
    assert!(!answered.profile_offer);
    assert_eq!(
        w.calls(Method::PATCH, "/v1/me")[0].body,
        json!({ "name": "Zach Stubbs", "school": "TAMUG", "major": "Marine Biology" })
    );
    let sent = &w.calls(Method::PUT, "/v1/me/photo")[0].raw;
    assert!(!sent.windows(3).any(|x| x == b"GPS"), "the photo goes without its location");
    assert_eq!(answered.me.expect("me").picture, "https://cram.test/v1/users/u1/photo?v=1");

    // Asked once only: signing in again doesn't ask, and the profile stays on this computer.
    app.sign_out().await.expect("sign out");
    signed_in(&app, &w).await;
    assert!(!app.account().await.expect("account").profile_offer);
    assert_eq!(app.account().await.expect("account").local.map(|l| l.name), Some("Zach Stubbs".into()));
    cleanup(&app);
}

#[tokio::test(flavor = "multi_thread", worker_threads = 2)]
async fn saying_no_to_the_profile_offer_uploads_nothing() {
    let (w, _, base) = spawn_worker().await;
    let app = app(&base, "local-no");
    app.put_local_profile(local("Zach", "TAMUG", "")).await.expect("put");
    signed_in(&app, &w).await;
    assert!(app.account().await.expect("account").profile_offer);
    assert!(!app.answer_profile_offer(ProfileOffer { upload: false }).await.expect("no").profile_offer);
    assert!(w.calls(Method::PATCH, "/v1/me").is_empty() && w.calls(Method::PUT, "/v1/me/photo").is_empty());
    cleanup(&app);
}

#[tokio::test(flavor = "multi_thread", worker_threads = 2)]
async fn friends_invites_blocks_and_profiles_pass_through() {
    let (w, _, base) = spawn_worker().await;
    let app = app(&base, "friends");
    signed_in(&app, &w).await;

    let f = app.friends().await.expect("friends");
    assert_eq!((f.friends[0].name.as_str(), f.incoming[0].person.name.as_str()), ("Priya Raman", "Sam Ortiz"));
    assert!(app.add_friend(AddFriend { email: "not an email".into() }).await.is_err());
    let asked = app.add_friend(AddFriend { email: " ana@example.com ".into() }).await.expect("ask");
    assert_eq!(asked.outgoing[0].label, "ana@example.com", "only what was typed");
    assert_eq!(w.calls(Method::POST, "/v1/friends/requests")[0].body, json!({ "email": "ana@example.com" }));
    let invite = app.create_invite().await.expect("invite");
    assert_eq!(invite.code, "KQTM-BXPD");
    app.redeem_invite(RedeemInvite { code: " kqtm bxpd ".into() }).await.expect("redeem");
    app.cancel_invite("inv1".into()).await.expect("cancel");
    app.block(BlockPerson { user_id: "u3".into() }).await.expect("block");
    app.unblock("u3".into()).await.expect("unblock");
    app.answer_request("r1".into(), true).await.expect("accept");
    app.answer_request("r1".into(), false).await.expect("decline");
    app.unfriend("u2".into()).await.expect("unfriend");
    let paths: Vec<String> =
        w.calls.lock().expect("calls").iter().map(|c| format!("{} {}", c.method, c.path)).collect();
    for want in [
        "POST /v1/friends/invites",
        "POST /v1/friends/invites/redeem",
        "DELETE /v1/friends/invites/inv1",
        "POST /v1/friends/blocks",
        "DELETE /v1/friends/blocks/u3",
        "POST /v1/friends/requests/r1/accept",
        "POST /v1/friends/requests/r1/decline",
        "DELETE /v1/friends/u2",
    ] {
        assert!(paths.iter().any(|p| p == want), "{want} in {paths:?}");
    }
    assert_eq!(w.calls(Method::POST, "/v1/friends/blocks")[0].body, json!({ "userId": "u3" }));

    let p = app.profile("u 3/x".into()).await.expect("profile");
    assert_eq!(p.courses[0].overlap, Some(0.82));
    assert_eq!(w.calls(Method::GET, "/v1/users/u%203%2Fx").len(), 1, "ids are escaped");
    cleanup(&app);
}

#[tokio::test(flavor = "multi_thread", worker_threads = 2)]
async fn listings_follow_visibility_in_the_background_and_unlisting_fails_closed() {
    let (w, mock, base) = spawn_worker().await;
    let app = app(&base, "listing");
    let s = sharer_course(&app).await;
    let id = s.course.id.clone();
    assert_eq!(s.course.visibility, Visibility::Private, "private by default");
    signed_in(&app, &w).await;
    app.patch_course(id.clone(), patch(Visibility::Friends)).await.expect("friends");
    app.drain_listings().await.expect("drain");
    assert!(w.calls(Method::PUT, "/v1/me/courses").is_empty(), "unpublished courses aren't listed");

    // Publishing queues the listing; nothing waits on the account service.
    let published = app.publish(id.clone(), options()).await.expect("publish");
    let sid = published.share.share_id.clone();
    assert!(w.calls(Method::PUT, "/v1/me/courses").is_empty(), "publishing doesn't wait for the profile");
    assert_eq!(app.account().await.expect("account").pending_listings, 1);
    app.drain_listings().await.expect("drain");
    let puts = w.calls(Method::PUT, &format!("/v1/me/courses/{sid}"));
    let edit_token = mock.shares.lock().expect("mock")[&sid].token.clone();
    assert_eq!((puts[0].bearer.as_str(), puts[0].share_token.as_str()), ("sess-1", edit_token.as_str()));
    assert_eq!(
        puts[0].body,
        json!({ "code": "MATH 251", "title": "Calculus III", "units": 3, "visibility": "friends" })
    );
    assert_eq!(app.account().await.expect("account").pending_listings, 0);

    // A rename while the service is down waits in the queue and gets there later.
    w.set(&w.listings_down, true);
    app.patch_course(id.clone(), CoursePatch { title: Some("Calculus 3".into()), ..CoursePatch::default() })
        .await
        .expect("rename works offline");
    app.drain_listings().await.expect("drain");
    assert_eq!(app.account().await.expect("account").pending_listings, 1, "kept for a retry");

    // Going private while the service is down: nothing changes, and the reason is given.
    let e = app.patch_course(id.clone(), patch(Visibility::Private)).await.unwrap_err();
    assert!(e.message.starts_with("Couldn't take it off your profile first, so nothing was changed."), "{}", e.message);
    let cid = id.clone();
    assert_eq!(app.db.call(move |c| db::course(c, &cid)).await.expect("course").visibility, Visibility::Friends);
    // Deleting and unpublishing fail closed too.
    let cid = id.clone();
    assert!(app.unpublish(id.clone()).await.is_err());
    assert!(app.db.call(move |c| db::course(c, &cid)).await.expect("course").share.is_some(), "still published");

    // The attempts above reached the service and were refused; count what happens once it is back.
    let deletes = || w.calls(Method::DELETE, &format!("/v1/me/courses/{sid}")).len();
    let puts = || w.calls(Method::PUT, "/v1/me/courses").len();
    let (deletes_before, puts_before) = (deletes(), puts());
    w.set(&w.listings_down, false);
    app.patch_course(id.clone(), patch(Visibility::Private)).await.expect("private");
    assert_eq!(deletes() - deletes_before, 1, "taken off once");
    assert_eq!(app.account().await.expect("account").pending_listings, 0, "the waiting rename is dropped");
    app.drain_listings().await.expect("drain");
    assert_eq!(puts(), puts_before, "a private course is never listed again");
    cleanup(&app);
}

#[tokio::test(flavor = "multi_thread", worker_threads = 2)]
async fn signing_in_reconciles_what_changed_while_signed_out() {
    let (w, _, base) = spawn_worker().await;
    let app = app(&base, "reconcile");
    let listed = sharer_course(&app).await;
    let hidden = sharer_course(&app).await;
    let deleted = sharer_course(&app).await;
    for c in [&listed, &hidden, &deleted] {
        app.publish(c.course.id.clone(), options()).await.expect("publish");
        app.patch_course(c.course.id.clone(), patch(Visibility::Public)).await.expect("public");
    }
    let share = |c: &crate::share::tests::Sharer| {
        let id = c.course.id.clone();
        let app = Arc::clone(&app);
        async move { app.db.call(move |x| db::course(x, &id)).await.expect("course").share.expect("share").share_id }
    };
    let (sl, sh, sd) = (share(&listed).await, share(&hidden).await, share(&deleted).await);
    // Signed out: going private and deleting work, and are remembered.
    app.patch_course(hidden.course.id.clone(), patch(Visibility::Private)).await.expect("private");
    let course = app.db.call({
        let id = deleted.course.id.clone();
        move |c| db::course(c, &id)
    });
    app.unlist_first(&course.await.expect("course")).await.expect("queued");
    let id = deleted.course.id.clone();
    app.db.call(move |c| db::delete_course(c, &id)).await.expect("delete");
    assert!(w.calls.lock().expect("calls").is_empty());

    signed_in(&app, &w).await;
    app.drain_listings().await.expect("drain");
    assert_eq!(w.calls(Method::PUT, &format!("/v1/me/courses/{sl}")).len(), 1);
    assert_eq!(w.calls(Method::DELETE, &format!("/v1/me/courses/{sh}")).len(), 1);
    assert_eq!(w.calls(Method::DELETE, &format!("/v1/me/courses/{sd}")).len(), 1);
    assert!(w.calls(Method::PUT, &format!("/v1/me/courses/{sh}")).is_empty());
    assert_eq!(app.account().await.expect("account").pending_listings, 0);
    cleanup(&app);
}

#[tokio::test(flavor = "multi_thread", worker_threads = 2)]
async fn sending_never_publishes_on_its_own_and_keeps_the_note_private() {
    let (w, mock, base) = spawn_worker().await;
    let app = app(&base, "send");
    let s = sharer_course(&app).await;
    let id = s.course.id.clone();
    let send = |to: Vec<&str>, publish: Option<ShareOptions>| SendCourse {
        to: to.into_iter().map(str::to_owned).collect(),
        note: " For Friday ".into(),
        publish,
    };

    assert_eq!(app.send_course(id.clone(), send(vec!["u2"], None)).await.unwrap_err().status, StatusCode::UNAUTHORIZED);
    signed_in(&app, &w).await;
    assert!(app.send_course(id.clone(), send(vec![" "], None)).await.is_err(), "nobody picked");
    let e = app.send_course(id.clone(), send(vec!["u2"], None)).await.unwrap_err();
    assert_eq!(e.status, StatusCode::CONFLICT);
    assert!(mock.shares.lock().expect("mock").is_empty(), "nothing published without the learner's choices");

    let chosen = ShareOptions { include_sources: false, note: String::new(), ..options() };
    let sent = app.send_course(id.clone(), send(vec!["u2", "u4"], Some(chosen))).await.expect("send");
    assert_eq!(sent.sent, 2);
    let share = sent.course.share.clone().expect("published");
    assert_eq!(share.options.note, "", "the friend note isn't the public note");
    let posts = w.calls(Method::POST, "/v1/inbox");
    assert_eq!(posts[0].body, json!({ "to": "u2", "shareId": share.share_id, "note": "For Friday" }));
    assert_eq!(posts[1].body["to"], "u4");
    let bundle = mock.shares.lock().expect("mock")[&share.share_id].revisions.last().cloned().expect("bundle");
    let unpacked = crate::bundle::read_bytes(&bundle).expect("bundle");
    assert!(!unpacked.bundle.manifest.note.contains("Friday"));

    // Published already: sent as is, no new revision.
    app.send_course(id.clone(), send(vec!["u3"], None)).await.expect("again");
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
    w.set(
        &w.inbox,
        vec![json!({
            "id": "i1", "from": person("u2", "Priya Raman"), "shareId": published.share.share_id,
            "code": "MATH 251", "title": "Calculus III", "note": "Good luck", "at": 3, "prebaked": false,
        })],
    );
    signed_in(&bob, &w).await;
    let items = bob.inbox().await.expect("inbox");
    assert_eq!((items[0].from.name.as_str(), items[0].note.as_str()), ("Priya Raman", "Good luck"));
    let preview = bob.open_inbox("i1".into()).await.expect("open");
    assert_eq!((preview.title.as_str(), preview.units), ("Calculus III", 3));
    let course = bob.import(preview.token, ImportChoice::default()).await.expect("import");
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
async fn deleting_the_account_signs_out_and_keeps_everything_here() {
    let (w, _, base) = spawn_worker().await;
    let app = app(&base, "delete-me");
    let s = sharer_course(&app).await;
    app.put_local_profile(local("Zach", "", "")).await.expect("profile");
    signed_in(&app, &w).await;
    app.publish(s.course.id.clone(), options()).await.expect("publish");
    app.patch_course(s.course.id.clone(), patch(Visibility::Public)).await.expect("public");
    w.set(&w.listings_down, true);
    app.drain_listings().await.expect("drain");

    app.delete_account().await.expect("delete");
    assert_eq!(w.calls(Method::DELETE, "/v1/me")[0].bearer, "sess-1");
    let account = app.account().await.expect("account");
    assert!(!account.signed_in);
    assert_eq!(account.pending_listings, 0, "nothing left to list");
    assert_eq!(account.local.map(|l| l.name), Some("Zach".into()));
    assert_eq!(app.db.call(|c| db::courses(c)).await.expect("courses").len(), 1);
    cleanup(&app);
}

#[tokio::test(flavor = "multi_thread", worker_threads = 2)]
async fn the_browser_signs_in_through_the_local_routes() {
    let (w, _, base) = spawn_worker().await;
    let app = app(&base, "routes");
    let (local, client) = serve(&app).await;
    let http = client.build().expect("client");
    let account: Account =
        http.get(format!("{local}/api/account")).send().await.expect("get").json().await.expect("json");
    assert!(!account.signed_in && !account.skipped);

    let start: AuthStart =
        http.post(format!("{local}/api/auth/start")).send().await.expect("start").json().await.expect("json");
    assert_eq!(start.code, "BCDF-GHJK");
    let status: SignInStatus =
        http.get(format!("{local}/api/auth/status")).send().await.expect("status").json().await.expect("json");
    assert_eq!(status.state, SignInState::Waiting);
    w.set(&w.page, Page::SignedIn);
    assert_eq!(settled(&app).await.state, SignInState::Done);
    let account: Account =
        http.get(format!("{local}/api/account")).send().await.expect("get").json().await.expect("json");
    assert_eq!(account.me.expect("me").id, "u1");

    let invite: Invite =
        http.post(format!("{local}/api/friends/invites")).send().await.expect("invite").json().await.expect("json");
    assert_eq!(invite.url, "https://cram.test/f/KQTM-BXPD");
    let removed = http.delete(format!("{local}/api/profile/courses/abc123")).send().await.expect("remove");
    assert_eq!(removed.status(), StatusCode::NO_CONTENT);
    assert_eq!(w.calls(Method::DELETE, "/v1/me/courses/abc123").len(), 1, "a listing from another computer");

    http.post(format!("{local}/api/auth/start")).send().await.expect("start");
    let stop = http.delete(format!("{local}/api/auth/start")).send().await.expect("stop");
    assert_eq!(stop.status(), StatusCode::NO_CONTENT);
    let out = http.post(format!("{local}/api/auth/signout")).send().await.expect("sign out");
    assert_eq!(out.status(), StatusCode::NO_CONTENT);
    let skip = http.post(format!("{local}/api/account/skip")).send().await.expect("skip");
    assert_eq!(skip.status(), StatusCode::NO_CONTENT);
    let account: Account =
        http.get(format!("{local}/api/account")).send().await.expect("get").json().await.expect("json");
    assert!(!account.signed_in && account.skipped);
    assert_eq!(
        http.get(format!("{local}/api/friends")).send().await.expect("friends").status(),
        StatusCode::UNAUTHORIZED
    );
    cleanup(&app);
}

// ───────────────────────────── the photo on this computer ─────────────────────────────

/// The smallest pictures of each kind that parse.
fn png() -> Vec<u8> {
    let chunk = |kind: &[u8], data: &[u8]| {
        [&u32::try_from(data.len()).expect("small").to_be_bytes()[..], kind, data, &[0, 0, 0, 0]].concat()
    };
    [b"\x89PNG\r\n\x1a\n".to_vec(), chunk(b"IHDR", &[0; 13]), chunk(b"IDAT", &[7; 20]), chunk(b"IEND", b"")].concat()
}
fn jpeg_segment(marker: u8, data: &[u8]) -> Vec<u8> {
    [&[0xff, marker][..], &u16::try_from(data.len() + 2).expect("small").to_be_bytes(), data].concat()
}
fn jpeg() -> Vec<u8> {
    [
        vec![0xff, 0xd8],
        jpeg_segment(0xe0, b"JFIF\0\x01\x01\0\0\x01\0\x01\0\0"),
        jpeg_segment(0xda, b"\0"),
        vec![9; 20],
        vec![0xff, 0xd9],
    ]
    .concat()
}
fn jpeg_with_exif() -> Vec<u8> {
    let j = jpeg();
    [&j[..2], &jpeg_segment(0xe1, b"Exif\0\0GPS 30.6N 96.3W"), &j[2..]].concat()
}
fn webp() -> Vec<u8> {
    let body = [b"WEBPVP8L".as_slice(), &4u32.to_le_bytes(), &[3; 4]].concat();
    [b"RIFF".as_slice(), &u32::try_from(body.len()).expect("small").to_le_bytes(), &body].concat()
}

fn photo_files(app: &App) -> Vec<String> {
    let mut names: Vec<String> = std::fs::read_dir(app.data.join("profile"))
        .map(|d| d.filter_map(|e| e.ok()).map(|e| e.file_name().to_string_lossy().into_owned()).collect())
        .unwrap_or_default();
    names.sort();
    names
}

#[tokio::test(flavor = "multi_thread", worker_threads = 2)]
async fn a_photo_on_this_computer_replaces_the_initials_without_its_metadata() {
    let (w, _, base) = spawn_worker().await;
    let app = app(&base, "photo");
    let e = app.put_local_photo(&png()).await.unwrap_err();
    assert_eq!((e.status, e.message.as_str()), (StatusCode::BAD_REQUEST, "Make your profile first, then add a photo."));
    app.put_local_profile(local("Zach", "TAMUG", "")).await.expect("profile");

    let p = app.put_local_photo(&png()).await.expect("png");
    assert_eq!((p.name.as_str(), p.picture.as_str()), ("Zach", "/api/profile/local/photo?v=1"));
    assert_eq!(photo_files(&app), ["photo.png"]);
    assert_eq!(app.local_photo().await.expect("get"), (png(), "image/png"));

    // A new photo takes the old one's place, at a new URL, and its EXIF stays behind.
    let p = app.put_local_photo(&jpeg_with_exif()).await.expect("jpeg");
    assert_eq!(p.picture, "/api/profile/local/photo?v=2");
    assert_eq!(photo_files(&app), ["photo.jpg"]);
    assert_eq!(app.local_photo().await.expect("get"), (jpeg(), "image/jpeg"), "kept without the GPS");
    app.put_local_photo(&webp()).await.expect("webp");
    assert_eq!(app.local_photo().await.expect("get"), (webp(), "image/webp"));

    // Editing the words keeps it; a picture sent in the body is ignored.
    let edited =
        LocalProfile { picture: "https://elsewhere.example/x.png".into(), ..local("Zach Stubbs", "TAMUG", "") };
    assert_eq!(app.put_local_profile(edited).await.expect("edit").picture, "/api/profile/local/photo?v=3");

    // Only pictures that parse, and not huge ones; the photo there stays.
    for bad in
        [b"hello, not a picture".to_vec(), vec![], b"RIFF\x24\0\0\0WAVEfmt ".to_vec(), b"\xff\xd8\xff\xe0\0".to_vec()]
    {
        let e = app.put_local_photo(&bad).await.unwrap_err();
        assert_eq!((e.status, e.message.as_str()), (StatusCode::BAD_REQUEST, NOT_A_PHOTO), "{bad:?}");
    }
    let huge = [png(), vec![0; MAX_PHOTO_BYTES]].concat();
    assert_eq!(app.put_local_photo(&huge).await.unwrap_err().status, StatusCode::PAYLOAD_TOO_LARGE);
    assert_eq!(app.local_photo().await.expect("still there").1, "image/webp");

    let p = app.delete_local_photo().await.expect("delete").expect("profile");
    assert_eq!((p.name.as_str(), p.picture.as_str()), ("Zach Stubbs", ""));
    assert!(photo_files(&app).is_empty());
    assert_eq!(app.local_photo().await.unwrap_err().status, StatusCode::NOT_FOUND);
    assert!(w.calls.lock().expect("calls").is_empty(), "nothing goes online");
    cleanup(&app);
}

#[tokio::test(flavor = "multi_thread", worker_threads = 2)]
async fn the_browser_uploads_reads_and_removes_the_photo() {
    let (_, _, base) = spawn_worker().await;
    let app = app(&base, "photo-routes");
    let (local_url, client) = serve(&app).await;
    let http = client.build().expect("client");
    let photo = format!("{local_url}/api/profile/local/photo");
    app.put_local_profile(local("Zach", "", "")).await.expect("profile");

    let put = http.put(&photo).header(header::CONTENT_TYPE, "image/png").body(png()).send().await.expect("put");
    assert_eq!(put.status(), StatusCode::OK);
    let p: LocalProfile = put.json().await.expect("json");
    let got = http.get(format!("{local_url}{}", p.picture)).send().await.expect("get");
    assert_eq!(got.headers()[header::CONTENT_TYPE], "image/png");
    assert!(got.headers()[header::CACHE_CONTROL].to_str().expect("cache").contains("immutable"), "a URL per photo");
    assert_eq!(got.bytes().await.expect("bytes").as_ref(), png().as_slice());

    let text =
        http.put(&photo).header(header::CONTENT_TYPE, "image/png").body("not a picture").send().await.expect("text");
    assert_eq!(text.status(), StatusCode::BAD_REQUEST);
    let over = [png(), vec![0; MAX_PHOTO_BYTES + 1 - png().len()]].concat();
    let huge = http.put(&photo).body(over).send().await.expect("huge");
    assert_eq!(huge.status(), StatusCode::PAYLOAD_TOO_LARGE);
    assert_eq!(huge.json::<ApiError>().await.expect("json").message, PHOTO_TOO_BIG);
    let gone = http.delete(&photo).send().await.expect("delete");
    assert_eq!(gone.status(), StatusCode::OK);
    assert_eq!(http.get(&photo).send().await.expect("get").status(), StatusCode::NOT_FOUND);
    cleanup(&app);
}

#[tokio::test(flavor = "multi_thread", worker_threads = 2)]
async fn a_lookup_that_lands_late_never_overwrites_a_newer_profile() {
    let (w, _, base) = spawn_worker().await;
    let app = app(&base, "late");
    signed_in(&app, &w).await;
    let seen = app.db.call(|c| db::account(c)).await.expect("row").me.expect("me");
    // While a lookup that started earlier is still out, the learner's upload saves a newer profile.
    let newer = Me { picture: "https://cram.test/v1/users/u1/photo?v=1".into(), ..seen.clone() };
    let n = newer.clone();
    app.db.call(move |c| db::set_me(c, &n)).await.expect("set");
    // The lookup lands with what the service said before the upload: it is dropped.
    let stale = Me { name: "From before".into(), ..seen.clone() };
    let (k, s) = (seen.clone(), stale.clone());
    assert!(!app.db.call(move |c| db::refresh_me(c, Some(&k), &s)).await.expect("refresh"), "a late lookup is dropped");
    assert_eq!(app.db.call(|c| db::account(c)).await.expect("row").me, Some(newer.clone()));
    // A lookup that started after the upload lands.
    let (k, s) = (newer.clone(), stale.clone());
    assert!(app.db.call(move |c| db::refresh_me(c, Some(&k), &s)).await.expect("refresh"));
    assert_eq!(app.db.call(|c| db::account(c)).await.expect("row").me, Some(stale));
    cleanup(&app);
}
