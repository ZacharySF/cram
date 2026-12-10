//! The guard on a real server: other names for this computer, writes from other sites, the dev server's origin, and
//! frames.

use std::net::SocketAddr;
use std::sync::Arc;

use axum::Json;
use axum::response::Html;
use axum::routing::get;
use contract::ApiError;
use reqwest::header::{self, HeaderMap, HeaderValue};

use super::*;
use crate::app::AppRef;
use crate::share::tests::app;

/// Serves `app`'s routes on a free port: the page's URL and a client that sends its `Origin`, like a browser.
pub(crate) async fn serve(app: &AppRef) -> (String, reqwest::ClientBuilder) {
    let addr = spawn(app, None).await;
    let base = format!("http://{addr}");
    let mut headers = HeaderMap::new();
    headers.insert(header::ORIGIN, HeaderValue::from_str(&base).expect("origin"));
    (base, reqwest::Client::builder().default_headers(headers))
}

async fn spawn(app: &AppRef, dev_origin: Option<&str>) -> SocketAddr {
    let listener = tokio::net::TcpListener::bind("127.0.0.1:0").await.expect("bind");
    let addr = listener.local_addr().expect("addr");
    let router = crate::api::router(Arc::clone(app), Guard::new(addr, dev_origin).expect("guard"));
    tokio::spawn(async move { axum::serve(listener, router).await.expect("serve") });
    addr
}

fn local_app(tag: &str) -> AppRef {
    app("http://127.0.0.1:9", tag)
}

fn cleanup(app: &AppRef) {
    std::fs::remove_dir_all(&app.data).ok();
}

async fn refused(res: reqwest::Response) -> String {
    assert_eq!(res.status(), reqwest::StatusCode::FORBIDDEN);
    res.json::<ApiError>().await.expect("an ApiError").message
}

#[test]
fn the_answered_names_follow_the_listen_address() {
    let local = Guard::new("127.0.0.1:7357".parse().expect("addr"), None).expect("guard");
    for ok in ["127.0.0.1:7357", "localhost:7357", "LocalHost:7357", "[::1]:7357"] {
        assert!(local.host_ok(ok), "{ok}");
    }
    for bad in
        ["127.0.0.1:7358", "evil.example:7357", "127.0.0.1", "localhost.evil.example:7357", "100.64.0.1:7357", ""]
    {
        assert!(!local.host_ok(bad), "{bad}");
    }

    let tailnet = Guard::new("100.64.0.1:7357".parse().expect("addr"), None).expect("guard");
    assert!(tailnet.host_ok("100.64.0.1:7357") && tailnet.host_ok("127.0.0.1:7357"));
    let v6 = Guard::new("[fd7a::1]:7357".parse().expect("addr"), None).expect("guard");
    assert!(v6.host_ok("[fd7a::1]:7357") && !v6.host_ok("[fd7a::2]:7357"));
    let any = Guard::new("0.0.0.0:7357".parse().expect("addr"), None).expect("guard");
    assert!(!any.host_ok("0.0.0.0:7357") && any.host_ok("localhost:7357"));

    let port_80 = Guard::new("127.0.0.1:80".parse().expect("addr"), None).expect("guard");
    assert!(port_80.host_ok("127.0.0.1") && port_80.host_ok("[::1]") && port_80.host_ok("localhost:80"));

    let dev = Guard::new("127.0.0.1:7357".parse().expect("addr"), Some("http://127.0.0.1:5173/")).expect("guard");
    assert!(dev.host_ok("127.0.0.1:5173") && !dev.host_ok("localhost:5173"));
    assert!(Guard::new("127.0.0.1:7357".parse().expect("addr"), Some("not a url")).is_err());
}

#[tokio::test(flavor = "multi_thread", worker_threads = 2)]
async fn another_name_for_this_computer_is_refused() {
    let app = local_app("guard-host");
    let addr = spawn(&app, None).await;
    let http = reqwest::Client::new();
    let courses = format!("http://{addr}/api/courses");
    let port = addr.port();

    // DNS rebinding: a site's own name pointed at 127.0.0.1 reaches the port but keeps its name in Host.
    for host in [format!("evil.example:{port}"), format!("127.0.0.1:{}", port.wrapping_add(1)), String::new()] {
        let res = http.get(&courses).header(header::HOST, &host).send().await.expect("get");
        assert!(refused(res).await.contains("own address"), "{host}");
    }
    for host in [format!("127.0.0.1:{port}"), format!("localhost:{port}"), format!("[::1]:{port}")] {
        let res = http.get(&courses).header(header::HOST, &host).send().await.expect("get");
        assert_eq!(res.status(), reqwest::StatusCode::OK, "{host}");
    }
    // The event stream is a plain GET and still opens.
    let events = http.get(format!("http://{addr}/api/events")).send().await.expect("events");
    assert_eq!(events.status(), reqwest::StatusCode::OK);
    assert_eq!(events.headers()[header::CONTENT_TYPE], "text/event-stream");
    cleanup(&app);
}

#[tokio::test(flavor = "multi_thread", worker_threads = 2)]
async fn cross_site_writes_are_refused() {
    let app = local_app("guard-cross");
    let addr = spawn(&app, None).await;
    let http = reqwest::Client::new();
    let skip = format!("http://{addr}/api/account/skip");

    let other_port = format!("http://127.0.0.1:{}", addr.port().wrapping_add(1));
    for origin in ["https://evil.example", "http://evil.example", other_port.as_str()] {
        let res = http.post(&skip).header(header::ORIGIN, origin).send().await.expect("post");
        assert!(refused(res).await.contains("another website"), "{origin}");
    }
    // A form or fetch from another site that hides its origin.
    let res = http.post(&skip).header(header::ORIGIN, "null").header("sec-fetch-site", "cross-site").send();
    refused(res.await.expect("post")).await;
    let res = http.delete(format!("http://{addr}/api/courses/c1")).header("sec-fetch-site", "same-site");
    refused(res.send().await.expect("delete")).await;
    // Nothing to tell where it came from.
    refused(http.post(&skip).send().await.expect("post")).await;
    assert!(!app.account().await.expect("account").skipped, "nothing was changed");
    cleanup(&app);
}

#[tokio::test(flavor = "multi_thread", worker_threads = 2)]
async fn same_origin_writes_go_through() {
    let app = local_app("guard-same");
    let addr = spawn(&app, None).await;
    let http = reqwest::Client::new();
    let skip = format!("http://{addr}/api/account/skip");
    let port = addr.port();

    let ok = |res: reqwest::Response| assert_eq!(res.status(), reqwest::StatusCode::NO_CONTENT);
    ok(http.post(&skip).header(header::ORIGIN, format!("http://{addr}")).send().await.expect("post"));
    ok(http.post(&skip).header(header::ORIGIN, format!("http://{addr}/")).send().await.expect("post"));
    let localhost = http
        .post(&skip)
        .header(header::HOST, format!("localhost:{port}"))
        .header(header::ORIGIN, format!("http://localhost:{port}"));
    ok(localhost.send().await.expect("post"));
    ok(http.post(&skip).header("sec-fetch-site", "same-origin").send().await.expect("post"));
    ok(http
        .post(&skip)
        .header(header::ORIGIN, "null")
        .header("sec-fetch-site", "same-origin")
        .send()
        .await
        .expect("post"));
    ok(http.post(&skip).header("sec-fetch-site", "none").send().await.expect("post"));
    assert!(app.account().await.expect("account").skipped);
    cleanup(&app);
}

#[tokio::test(flavor = "multi_thread", worker_threads = 2)]
async fn the_dev_server_is_trusted_only_when_named() {
    let app = local_app("guard-dev");
    let http = reqwest::Client::new();
    // What the UI dev server's proxy forwards: the browser's Host and Origin for port 5173.
    let through_proxy = |addr: SocketAddr| {
        http.post(format!("http://{addr}/api/account/skip"))
            .header(header::HOST, "127.0.0.1:5173")
            .header(header::ORIGIN, "http://127.0.0.1:5173")
            .send()
    };

    let plain = spawn(&app, None).await;
    refused(through_proxy(plain).await.expect("post")).await;
    let dev = spawn(&app, Some("http://127.0.0.1:5173")).await;
    assert_eq!(through_proxy(dev).await.expect("post").status(), reqwest::StatusCode::NO_CONTENT);
    cleanup(&app);
}

#[tokio::test(flavor = "multi_thread", worker_threads = 2)]
async fn html_pages_cannot_be_framed() {
    let listener = tokio::net::TcpListener::bind("127.0.0.1:0").await.expect("bind");
    let addr = listener.local_addr().expect("addr");
    let router = Router::new()
        .route("/", get(|| async { Html("<!doctype html><p>CRAM</p>") }))
        .route("/json", get(|| async { Json(1) }));
    let router = protect(router, Guard::new(addr, None).expect("guard"));
    tokio::spawn(async move { axum::serve(listener, router).await.expect("serve") });
    let http = reqwest::Client::new();

    let page = http.get(format!("http://{addr}/")).send().await.expect("page");
    assert_eq!(page.headers()[header::CONTENT_SECURITY_POLICY], "frame-ancestors 'none'");
    assert_eq!(page.headers()[header::X_FRAME_OPTIONS], "DENY");
    let json = http.get(format!("http://{addr}/json")).send().await.expect("json");
    assert!(json.headers().get(header::X_FRAME_OPTIONS).is_none(), "only pages need it");
}
