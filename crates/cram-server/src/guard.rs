//! Who may talk to the server. It listens on this computer, so any website open in a browser here can send it
//! requests: a page on another site could POST to `http://127.0.0.1:7357/api/...`, or rebind its own name to
//! 127.0.0.1 and read the answers. Every request must therefore name this server in `Host`, every request that
//! changes something must come from the server's own pages, and the pages can't be framed by another site.

use std::net::SocketAddr;
use std::sync::Arc;

use axum::Router;
use axum::extract::{Request, State};
use axum::http::{HeaderValue, Method, StatusCode, header};
use axum::middleware::Next;
use axum::response::{IntoResponse, Response};
use reqwest::Url;

use crate::error::ApiErr;

/// The env var naming one more origin to trust, for the UI's dev server (`http://127.0.0.1:5173`) whose proxy
/// forwards the browser's `Host` and `Origin` unchanged.
pub const DEV_ORIGIN_VAR: &str = "CRAM_DEV_ORIGIN";

/// The `Host` values and origins the server answers to.
#[derive(Debug)]
pub struct Guard {
    /// `host:port`, lowercase.
    hosts: Vec<String>,
    /// `http://host:port`, lowercase.
    origins: Vec<String>,
}

impl Guard {
    /// The loopback names on `addr`'s port, `addr` itself when it is a specific address elsewhere (a tailnet IP),
    /// and `dev_origin` when given.
    pub fn new(addr: SocketAddr, dev_origin: Option<&str>) -> anyhow::Result<Guard> {
        let port = addr.port();
        let mut hosts = vec![format!("127.0.0.1:{port}"), format!("localhost:{port}"), format!("[::1]:{port}")];
        let ip = addr.ip();
        if !ip.is_loopback() && !ip.is_unspecified() {
            hosts.push(addr.to_string());
        }
        let mut origins: Vec<String> = hosts.iter().map(|h| format!("http://{h}")).collect();
        if let Some(dev) = dev_origin {
            let url = Url::parse(dev).map_err(|e| anyhow::anyhow!("{DEV_ORIGIN_VAR} is not a URL ({dev}): {e}"))?;
            let (Some(name), Some(port)) = (url.host_str(), url.port_or_known_default()) else {
                anyhow::bail!("{DEV_ORIGIN_VAR} has no host: {dev}");
            };
            hosts.push(format!("{name}:{port}"));
            origins.push(url.origin().ascii_serialization());
        }
        for h in hosts.iter_mut().chain(origins.iter_mut()) {
            h.make_ascii_lowercase();
        }
        Ok(Guard { hosts, origins })
    }

    /// [`Guard::new`] with `CRAM_DEV_ORIGIN` from the environment.
    pub fn from_env(addr: SocketAddr) -> anyhow::Result<Guard> {
        let dev = std::env::var(DEV_ORIGIN_VAR).ok().filter(|v| !v.trim().is_empty());
        if addr.ip().is_unspecified() {
            tracing::warn!(
                "listening on {addr}: only 127.0.0.1, localhost and [::1] are answered; pass the address other \
                 devices use (a Tailscale IP) as --listen to reach CRAM from them"
            );
        }
        if let Some(dev) = &dev {
            tracing::info!("also answering the dev UI at {dev}");
        }
        Guard::new(addr, dev.as_deref().map(str::trim))
    }

    fn host_ok(&self, host: &str) -> bool {
        // Browsers leave out port 80.
        let with_port = if host.ends_with(']') || !host.contains(':') { format!("{host}:80") } else { host.to_owned() };
        self.hosts.iter().any(|h| h.eq_ignore_ascii_case(&with_port))
    }

    /// A request that changes something must say it came from one of our pages: its `Origin`, or when the browser
    /// sent none (or `null`), `Sec-Fetch-Site: same-origin` (or `none`, typed by the user).
    fn origin_ok(&self, req: &Request) -> bool {
        let get = |name: &str| req.headers().get(name).and_then(|v| v.to_str().ok());
        match get("origin").filter(|o| *o != "null") {
            Some(origin) => self.origins.iter().any(|o| o.eq_ignore_ascii_case(origin.trim_end_matches('/'))),
            None => matches!(get("sec-fetch-site"), Some("same-origin" | "none")),
        }
    }
}

fn forbidden(message: &str) -> Response {
    ApiErr::new(StatusCode::FORBIDDEN, message).into_response()
}

/// `router` behind [`check`].
pub fn protect(router: Router, guard: Guard) -> Router {
    router.layer(axum::middleware::from_fn_with_state(Arc::new(guard), check))
}

/// Checks `Host` and the origin of state-changing requests, and keeps HTML pages out of frames.
async fn check(State(guard): State<Arc<Guard>>, req: Request, next: Next) -> Response {
    let host = req
        .headers()
        .get(header::HOST)
        .and_then(|v| v.to_str().ok())
        .or_else(|| req.uri().authority().map(|a| a.as_str()));
    if !host.is_some_and(|h| guard.host_ok(h)) {
        tracing::warn!("refused a request for host {:?}", host.unwrap_or(""));
        return forbidden(&format!("CRAM only answers at its own address, {}.", guard.origins[0]));
    }
    let safe = matches!(*req.method(), Method::GET | Method::HEAD | Method::OPTIONS);
    if !safe && !guard.origin_ok(&req) {
        tracing::warn!("refused {} {} from another site", req.method(), req.uri().path());
        return forbidden("CRAM turned this down because it came from another website. Use CRAM from its own page.");
    }
    let mut res = next.run(req).await;
    let html = res
        .headers()
        .get(header::CONTENT_TYPE)
        .and_then(|v| v.to_str().ok())
        .is_some_and(|t| t.trim_start().to_ascii_lowercase().starts_with("text/html"));
    if html {
        let h = res.headers_mut();
        h.insert(header::CONTENT_SECURITY_POLICY, HeaderValue::from_static("frame-ancestors 'none'"));
        h.insert(header::X_FRAME_OPTIONS, HeaderValue::from_static("DENY"));
    }
    res
}

#[cfg(test)]
pub(crate) mod tests;
