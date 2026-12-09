//! HTTP client for the share service (docs/sharing.md "Share service"). Base URL: `CRAM_SHARE_URL`, else
//! https://cram.songseeker.cc. Every failure becomes a sentence for the learner.

use std::time::Duration;

use axum::http::StatusCode;
use contract::{Friends, InboxItem, Me, MePatch, Profile, Visibility};
use cram_core::share::MAX_BUNDLE_BYTES;
use reqwest::{Method, Url};
use serde::de::DeserializeOwned;
use serde::{Deserialize, Serialize};
use serde_json::json;

use crate::error::{ApiErr, ApiResult};

pub const DEFAULT_URL: &str = "https://cram.songseeker.cc";

/// What sign-in says when the share service can't sign in with Google: not deployed there, or no Google secrets.
pub const GOOGLE_NOT_SET_UP: &str = "Google sign-in isn't set up yet. Make a profile on this computer for now.";

pub struct ShareClient {
    http: reqwest::Client,
    base: String,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Created {
    pub id: String,
    pub revision: u32,
    pub edit_token: String,
    pub url: String,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Updated {
    pub revision: u32,
    pub url: String,
}

/// `GET /v1/shares/:id` (only what CRAM uses).
#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Meta {
    pub revision: u32,
}

/// `POST /v1/auth/exchange`: a session for this computer.
#[derive(Debug, Deserialize)]
pub struct Session {
    pub token: String,
    pub user: Me,
}

/// `PUT /v1/me/courses/:shareId`: a published course as listed on the profile.
#[derive(Debug, Serialize)]
pub struct Listing {
    pub code: String,
    pub title: String,
    pub units: u32,
    pub visibility: Visibility,
}

#[derive(Deserialize)]
struct ErrorBody {
    message: String,
}

fn trim_base(url: &str) -> String {
    url.trim().trim_end_matches('/').to_owned()
}

impl ShareClient {
    pub fn new(base: &str) -> Self {
        let http = reqwest::Client::builder()
            .user_agent(concat!("cram/", env!("CARGO_PKG_VERSION")))
            .connect_timeout(Duration::from_secs(10))
            .timeout(Duration::from_secs(180))
            .build()
            .unwrap_or_default();
        ShareClient { http, base: trim_base(base) }
    }

    pub fn from_env() -> Self {
        let base = std::env::var("CRAM_SHARE_URL").ok().filter(|v| !v.trim().is_empty());
        Self::new(base.as_deref().unwrap_or(DEFAULT_URL))
    }

    /// The configured service, e.g. `https://cram.songseeker.cc`.
    pub fn base(&self) -> &str {
        &self.base
    }

    /// The service a share page (`<service>/s/<id>`) lives on; the configured one for anything else.
    pub fn base_of(&self, page_url: &str) -> String {
        match page_url.find("/s/") {
            Some(i) if page_url.starts_with("http://") || page_url.starts_with("https://") => trim_base(&page_url[..i]),
            _ => self.base.clone(),
        }
    }

    pub async fn create(&self, bundle: Vec<u8>) -> ApiResult<Created> {
        let req = self.http.post(format!("{}/v1/shares", self.base)).header("content-type", "application/zip");
        json(send(req.body(bundle), &self.base).await?).await
    }

    pub async fn update(&self, base: &str, id: &str, token: &str, bundle: Vec<u8>) -> ApiResult<Updated> {
        let req = self
            .http
            .put(format!("{base}/v1/shares/{id}"))
            .bearer_auth(token)
            .header("content-type", "application/zip")
            .body(bundle);
        json(send(req, base).await?).await
    }

    /// Deletes the share; an already removed or unknown share counts as deleted.
    pub async fn delete(&self, base: &str, id: &str, token: &str) -> ApiResult<()> {
        let req = self.http.delete(format!("{base}/v1/shares/{id}")).bearer_auth(token);
        match send(req, base).await {
            Ok(_) => Ok(()),
            Err(e) if e.status == StatusCode::NOT_FOUND || e.status == StatusCode::GONE => Ok(()),
            Err(e) => Err(e),
        }
    }

    pub async fn meta(&self, base: &str, id: &str) -> ApiResult<Meta> {
        json(send(self.http.get(format!("{base}/v1/shares/{id}")), base).await?).await
    }

    /// The bundle of a revision (latest when `None`), with the revision served when the service says.
    pub async fn bundle(&self, base: &str, id: &str, revision: Option<u32>) -> ApiResult<(Vec<u8>, Option<u32>)> {
        let mut url = format!("{base}/v1/shares/{id}/bundle");
        if let Some(r) = revision {
            url.push_str(&format!("?revision={r}"));
        }
        let res = send(self.http.get(url), base).await?;
        let served =
            res.headers().get("x-cram-revision").and_then(|v| v.to_str().ok()).and_then(|v| v.trim().parse().ok());
        Ok((body(res).await?, served))
    }

    /// A `.cram` file from any URL.
    pub async fn download(&self, url: &str) -> ApiResult<Vec<u8>> {
        body(send(self.http.get(url), url).await?).await
    }

    // ───────────────────────────── accounts ─────────────────────────────

    /// `<base>/v1/<segments…>`, each segment escaped.
    fn v1(&self, segments: &[&str]) -> ApiResult<Url> {
        let mut url = Url::parse(&self.base)
            .map_err(|e| ApiErr::internal(format!("The share service address {} is not a URL: {e}", self.base)))?;
        url.path_segments_mut()
            .map_err(|()| ApiErr::internal(format!("The share service address {} is not a URL", self.base)))?
            .pop_if_empty()
            .push("v1")
            .extend(segments);
        Ok(url)
    }

    /// Where the browser goes to sign in with Google; Google's answer comes back to `return_to`.
    pub fn auth_start_url(&self, return_to: &str, state: &str) -> ApiResult<String> {
        let mut url = self.v1(&["auth", "google", "start"])?;
        url.query_pairs_mut().append_pair("return", return_to).append_pair("state", state);
        Ok(url.into())
    }

    /// Whether the service can sign in with Google. Asked without a return address, a service set up for it turns
    /// the request down (400) and stores nothing; one where accounts aren't deployed answers 404, one without its
    /// Google secrets 503.
    pub async fn google_ready(&self) -> ApiResult<()> {
        let req = self.call(Method::GET, &["auth", "google", "start"], None)?;
        let res = req.send().await.map_err(|e| unreachable_accounts(&e, &self.base))?;
        match res.status() {
            StatusCode::NOT_FOUND | StatusCode::NOT_IMPLEMENTED | StatusCode::SERVICE_UNAVAILABLE => {
                Err(ApiErr::unavailable(GOOGLE_NOT_SET_UP))
            }
            _ => Ok(()),
        }
    }

    fn call(&self, method: Method, segments: &[&str], token: Option<&str>) -> ApiResult<reqwest::RequestBuilder> {
        let req = self.http.request(method, self.v1(segments)?);
        Ok(match token {
            Some(t) => req.bearer_auth(t),
            None => req,
        })
    }

    async fn account_json<T: DeserializeOwned>(&self, req: reqwest::RequestBuilder) -> ApiResult<T> {
        json(send_account(req, &self.base).await?).await
    }

    async fn account_done(&self, req: reqwest::RequestBuilder) -> ApiResult<()> {
        send_account(req, &self.base).await.map(drop)
    }

    pub async fn exchange(&self, code: &str) -> ApiResult<Session> {
        self.account_json(self.call(Method::POST, &["auth", "exchange"], None)?.json(&json!({ "code": code }))).await
    }

    /// Revokes the session; one the service no longer knows counts as signed out.
    pub async fn sign_out(&self, token: &str) -> ApiResult<()> {
        match self.account_done(self.call(Method::POST, &["auth", "signout"], Some(token))?).await {
            Err(e) if e.status == StatusCode::UNAUTHORIZED => Ok(()),
            r => r,
        }
    }

    pub async fn me(&self, token: &str) -> ApiResult<Me> {
        self.account_json(self.call(Method::GET, &["me"], Some(token))?).await
    }

    /// Sends only the fields given.
    pub async fn patch_me(&self, token: &str, patch: &MePatch) -> ApiResult<Me> {
        let mut body = serde_json::Map::new();
        for (key, value) in [("name", &patch.name), ("school", &patch.school), ("major", &patch.major)] {
            if let Some(v) = value {
                body.insert(key.to_owned(), v.clone().into());
            }
        }
        self.account_json(self.call(Method::PATCH, &["me"], Some(token))?.json(&body)).await
    }

    pub async fn user(&self, token: &str, id: &str) -> ApiResult<Profile> {
        self.account_json(self.call(Method::GET, &["users", id], Some(token))?).await
    }

    pub async fn friends(&self, token: &str) -> ApiResult<Friends> {
        self.account_json(self.call(Method::GET, &["friends"], Some(token))?).await
    }

    pub async fn request_friend(&self, token: &str, email: &str) -> ApiResult<Friends> {
        let req = self.call(Method::POST, &["friends", "requests"], Some(token))?.json(&json!({ "email": email }));
        self.account_json(req).await
    }

    /// Accepts (or declines) a request.
    pub async fn answer_request(&self, token: &str, id: &str, accept: bool) -> ApiResult<Friends> {
        let verb = if accept { "accept" } else { "decline" };
        self.account_json(self.call(Method::POST, &["friends", "requests", id, verb], Some(token))?).await
    }

    pub async fn unfriend(&self, token: &str, user_id: &str) -> ApiResult<Friends> {
        self.account_json(self.call(Method::DELETE, &["friends", user_id], Some(token))?).await
    }

    pub async fn inbox(&self, token: &str) -> ApiResult<Vec<InboxItem>> {
        self.account_json(self.call(Method::GET, &["inbox"], Some(token))?).await
    }

    pub async fn send_to(&self, token: &str, to: &str, share_id: &str, note: &str) -> ApiResult<()> {
        let body = json!({ "to": to, "shareId": share_id, "note": note });
        self.account_done(self.call(Method::POST, &["inbox"], Some(token))?.json(&body)).await
    }

    /// Removes an inbox item; one already gone counts as removed.
    pub async fn delete_inbox(&self, token: &str, id: &str) -> ApiResult<()> {
        match self.account_done(self.call(Method::DELETE, &["inbox", id], Some(token))?).await {
            Err(e) if e.status == StatusCode::NOT_FOUND => Ok(()),
            r => r,
        }
    }

    /// Lists a published course on the profile; `share_token` proves this computer holds the share.
    pub async fn put_listing(
        &self,
        token: &str,
        share_id: &str,
        share_token: &str,
        listing: &Listing,
    ) -> ApiResult<()> {
        let req = self
            .call(Method::PUT, &["me", "courses", share_id], Some(token))?
            .header("x-share-token", share_token)
            .json(listing);
        self.account_done(req).await
    }

    /// Takes a course off the profile; one not listed counts as removed.
    pub async fn delete_listing(&self, token: &str, share_id: &str) -> ApiResult<()> {
        match self.account_done(self.call(Method::DELETE, &["me", "courses", share_id], Some(token))?).await {
            Err(e) if e.status == StatusCode::NOT_FOUND => Ok(()),
            r => r,
        }
    }
}

fn host(url: &str) -> &str {
    let rest = url.split_once("://").map_or(url, |(_, r)| r);
    rest.split(['/', '?', '#']).next().unwrap_or(rest)
}

/// Sends; non-2xx answers become readable errors.
async fn send(req: reqwest::RequestBuilder, base: &str) -> ApiResult<reqwest::Response> {
    let res = req.send().await.map_err(|e| {
        tracing::warn!("share service: {e}");
        let why = if e.is_timeout() { "it took too long to answer" } else { "check your connection" };
        ApiErr::unavailable(format!("Couldn't reach the share service at {} ({why}).", host(base)))
    })?;
    let status = res.status();
    if status.is_success() {
        return Ok(res);
    }
    let text = res.text().await.unwrap_or_default();
    let detail = serde_json::from_str::<ErrorBody>(&text).map(|b| b.message).unwrap_or_default();
    let (code, message) = match status.as_u16() {
        400 => (StatusCode::BAD_REQUEST, format!("The share service turned the course down: {detail}")),
        401 | 403 => (
            StatusCode::FORBIDDEN,
            "The share service didn't accept this computer's key for that share link.".to_owned(),
        ),
        404 => (StatusCode::NOT_FOUND, "There's no share at that link. Check it was copied whole.".to_owned()),
        409 => (StatusCode::CONFLICT, "Another update of this share was being published. Try again.".to_owned()),
        410 => (StatusCode::GONE, "This share link was removed by the person who shared it.".to_owned()),
        413 => {
            (StatusCode::PAYLOAD_TOO_LARGE, "The course is over 50 MB. Share it without the source files.".to_owned())
        }
        429 => (StatusCode::TOO_MANY_REQUESTS, "The share service is busy. Try again in a minute.".to_owned()),
        _ => {
            let detail = if detail.is_empty() { String::new() } else { format!(": {detail}") };
            (StatusCode::BAD_GATEWAY, format!("The share service had a problem ({status}){detail}."))
        }
    };
    Err(ApiErr::new(code, message))
}

fn unreachable_accounts(e: &reqwest::Error, base: &str) -> ApiErr {
    tracing::warn!("account service: {e}");
    let why = if e.is_timeout() { "it took too long to answer" } else { "check your connection" };
    ApiErr::unavailable(format!("Couldn't reach CRAM accounts at {} ({why}).", host(base)))
}

/// Sends an account call; the service's own sentence for anything else than an expired sign-in.
async fn send_account(req: reqwest::RequestBuilder, base: &str) -> ApiResult<reqwest::Response> {
    let res = req.send().await.map_err(|e| unreachable_accounts(&e, base))?;
    let status = res.status();
    if status.is_success() {
        return Ok(res);
    }
    let text = res.text().await.unwrap_or_default();
    let detail = serde_json::from_str::<ErrorBody>(&text).map(|b| b.message).unwrap_or_default();
    let code = match status.as_u16() {
        400 | 422 => StatusCode::BAD_REQUEST,
        401 => return Err(ApiErr::new(StatusCode::UNAUTHORIZED, "Your sign-in ran out. Sign in again.")),
        403 => StatusCode::FORBIDDEN,
        404 => StatusCode::NOT_FOUND,
        409 => StatusCode::CONFLICT,
        410 => StatusCode::GONE,
        429 => {
            return Err(ApiErr::new(StatusCode::TOO_MANY_REQUESTS, "CRAM accounts are busy. Try again in a minute."));
        }
        _ => StatusCode::BAD_GATEWAY,
    };
    let message = if detail.is_empty() { format!("CRAM accounts had a problem ({status}).") } else { detail };
    Err(ApiErr::new(code, message))
}

async fn json<T: DeserializeOwned>(res: reqwest::Response) -> ApiResult<T> {
    let bytes = body(res).await?;
    serde_json::from_slice(&bytes).map_err(|e| {
        ApiErr::new(StatusCode::BAD_GATEWAY, format!("The share service sent an answer CRAM can't read: {e}"))
    })
}

/// The response body, at most 50 MB.
async fn body(mut res: reqwest::Response) -> ApiResult<Vec<u8>> {
    let too_big = || ApiErr::new(StatusCode::PAYLOAD_TOO_LARGE, "That download is over 50 MB, so CRAM won't open it.");
    if res.content_length().is_some_and(|n| n > MAX_BUNDLE_BYTES) {
        return Err(too_big());
    }
    let mut out = Vec::new();
    while let Some(chunk) =
        res.chunk().await.map_err(|e| ApiErr::unavailable(format!("The download broke off: {e}")))?
    {
        if (out.len() + chunk.len()) as u64 > MAX_BUNDLE_BYTES {
            return Err(too_big());
        }
        out.extend_from_slice(&chunk);
    }
    Ok(out)
}
