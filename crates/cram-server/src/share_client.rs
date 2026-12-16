//! HTTP client for the share service (docs/sharing.md "Share service"). Base URL: `CRAM_SHARE_URL`, else
//! https://cram.songseeker.cc. Every failure becomes a sentence for the learner.

use std::path::Path;
use std::time::Duration;

use axum::http::StatusCode;
use contract::{Friends, InboxItem, Invite, Me, MePatch, Profile, Visibility};
use cram_core::share::{MAX_BUNDLE_BYTES, MAX_PART_BYTES, size_words};
use reqwest::{Method, Url};
use serde::de::DeserializeOwned;
use serde::{Deserialize, Serialize};
use serde_json::json;
use tokio::io::{AsyncReadExt, AsyncWriteExt};

use crate::error::{ApiErr, ApiResult};

/// How long one upload request (a whole small course, or one part) or one download may take.
const UPLOAD_TIMEOUT: Duration = Duration::from_secs(10 * 60);
const DOWNLOAD_TIMEOUT: Duration = Duration::from_secs(60 * 60);
/// The service answers every upload-in-parts call with this header, so a 404 without it is a service from before.
const UPLOADS_HEADER: &str = "x-cram-uploads";

/// Told how far a publish got: bytes sent so far, of the total.
pub type Progress<'a> = dyn Fn(u64, u64) + Send + Sync + 'a;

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

/// A finished sign-in: a session for this computer.
#[derive(Debug, Deserialize)]
pub struct Session {
    pub token: String,
    pub user: Me,
}

/// `POST /v1/auth/device`: the code to show, the page to type it on, and how often to ask.
#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DeviceStart {
    pub device: String,
    pub code: String,
    pub verify_url: String,
    pub expires_at: i64,
    pub interval: u64,
}

/// `POST /v1/auth/device/token`: `waiting`, or `done` with the session.
#[derive(Debug, Deserialize)]
struct Polled {
    status: String,
    token: Option<String>,
    user: Option<Me>,
}

/// `PUT /v1/me/courses/:shareId`: a published course as listed on the profile.
#[derive(Debug, Serialize)]
pub struct Listing {
    pub code: String,
    pub title: String,
    pub units: u32,
    pub visibility: Visibility,
}

/// `POST /v1/uploads`: an upload in parts, the token its parts need, and how big each part (but the last) must be.
#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct Started {
    upload: String,
    token: String,
    part_bytes: u64,
}

#[derive(Deserialize)]
struct PartDone {
    etag: String,
}

#[derive(Deserialize)]
struct ErrorBody {
    message: String,
}

/// What a service from before uploads in parts says about a course too big for one request.
fn older_service(size: u64) -> ApiErr {
    ApiErr::new(
        StatusCode::PAYLOAD_TOO_LARGE,
        format!(
            "This course comes to {}, and the share service doesn't take courses over {} yet. Share it without the \
             source files, or download the .cram file and send that.",
            size_words(size),
            size_words(MAX_PART_BYTES)
        ),
    )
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

    /// Publishes a new share. A course up to `MAX_PART_BYTES` goes up in one request, a bigger one in parts.
    pub async fn create(&self, bundle: &Path, progress: &Progress<'_>) -> ApiResult<Created> {
        let size = tokio::fs::metadata(bundle).await?.len();
        if size > MAX_PART_BYTES {
            return self.in_parts(&self.base, None, bundle, size, progress).await;
        }
        let req = self.http.post(format!("{}/v1/shares", self.base));
        self.in_one(req, &self.base, bundle, size, progress).await
    }

    /// Publishes a new revision of a share, like [`Self::create`].
    pub async fn update(
        &self,
        base: &str,
        id: &str,
        token: &str,
        bundle: &Path,
        progress: &Progress<'_>,
    ) -> ApiResult<Updated> {
        let size = tokio::fs::metadata(bundle).await?.len();
        if size > MAX_PART_BYTES {
            return self.in_parts(base, Some((id, token)), bundle, size, progress).await;
        }
        let req = self.http.put(format!("{base}/v1/shares/{id}")).bearer_auth(token);
        self.in_one(req, base, bundle, size, progress).await
    }

    async fn in_one<T: DeserializeOwned>(
        &self,
        req: reqwest::RequestBuilder,
        base: &str,
        bundle: &Path,
        size: u64,
        progress: &Progress<'_>,
    ) -> ApiResult<T> {
        progress(0, size);
        let body = tokio::fs::read(bundle).await?;
        let req = req.header("content-type", "application/zip").timeout(UPLOAD_TIMEOUT).body(body);
        let answer = json(send(req, base).await?).await?;
        progress(size, size);
        Ok(answer)
    }

    /// An upload in parts (docs/sharing.md "Share service"): start (with the edit token for a new revision), send
    /// each part in turn, complete. Any failure after the start aborts the upload, so nothing is left behind.
    async fn in_parts<T: DeserializeOwned>(
        &self,
        base: &str,
        share: Option<(&str, &str)>,
        bundle: &Path,
        size: u64,
        progress: &Progress<'_>,
    ) -> ApiResult<T> {
        let mut body = json!({ "bytes": size });
        let mut req = self.http.post(format!("{base}/v1/uploads")).timeout(Duration::from_secs(30));
        if let Some((id, token)) = share {
            body["share"] = id.into();
            req = req.bearer_auth(token);
        }
        let res = req.json(&body).send().await.map_err(|e| unreachable(&e, base))?;
        if res.status() == StatusCode::NOT_FOUND && !res.headers().contains_key(UPLOADS_HEADER) {
            return Err(older_service(size));
        }
        let started: Started = json(check(res).await?).await?;
        let sent = self.send_parts(base, &started, bundle, size, progress).await;
        let done = match sent {
            Ok(parts) => {
                let req = self
                    .http
                    .post(format!("{base}/v1/uploads/{}/complete", started.upload))
                    .bearer_auth(&started.token)
                    .timeout(UPLOAD_TIMEOUT)
                    .json(&json!({ "parts": parts }));
                match send(req, base).await {
                    Ok(res) => json(res).await,
                    Err(e) => Err(e),
                }
            }
            Err(e) => Err(e),
        };
        if done.is_err() {
            let req = self
                .http
                .delete(format!("{base}/v1/uploads/{}", started.upload))
                .bearer_auth(&started.token)
                .timeout(Duration::from_secs(30));
            if let Err(e) = send(req, base).await {
                tracing::warn!("share service: couldn't abort upload {}: {}", started.upload, e.message);
            }
        }
        done
    }

    /// Sends the parts one after another, each read from disk when its turn comes; answers what `complete` needs.
    async fn send_parts(
        &self,
        base: &str,
        started: &Started,
        bundle: &Path,
        size: u64,
        progress: &Progress<'_>,
    ) -> ApiResult<Vec<serde_json::Value>> {
        let part_bytes = started.part_bytes;
        if part_bytes == 0 || part_bytes > MAX_PART_BYTES {
            return Err(ApiErr::new(
                StatusCode::BAD_GATEWAY,
                format!("The share service asked for parts of {}, which CRAM doesn't send.", size_words(part_bytes)),
            ));
        }
        let mut file = tokio::fs::File::open(bundle).await?;
        let mut parts = Vec::new();
        let mut sent = 0;
        progress(0, size);
        for n in 1..=size.div_ceil(part_bytes) {
            let mut piece = vec![0u8; part_bytes.min(size - sent) as usize];
            file.read_exact(&mut piece).await?;
            let len = piece.len() as u64;
            let req = self
                .http
                .put(format!("{base}/v1/uploads/{}/{n}", started.upload))
                .bearer_auth(&started.token)
                .header("content-type", "application/octet-stream")
                .timeout(UPLOAD_TIMEOUT)
                .body(piece);
            let done: PartDone = json(send(req, base).await?).await?;
            parts.push(json!({ "part": n, "etag": done.etag }));
            sent += len;
            progress(sent, size);
        }
        Ok(parts)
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

    /// Saves the bundle of a revision (latest when `None`) to `dest`: its size, and the revision served when the
    /// service says.
    pub async fn bundle(
        &self,
        base: &str,
        id: &str,
        revision: Option<u32>,
        dest: &Path,
    ) -> ApiResult<(u64, Option<u32>)> {
        let mut url = format!("{base}/v1/shares/{id}/bundle");
        if let Some(r) = revision {
            url.push_str(&format!("?revision={r}"));
        }
        let res = send(self.http.get(url).timeout(DOWNLOAD_TIMEOUT), base).await?;
        let served =
            res.headers().get("x-cram-revision").and_then(|v| v.to_str().ok()).and_then(|v| v.trim().parse().ok());
        Ok((save(res, dest).await?, served))
    }

    /// Saves a `.cram` file from any URL to `dest`; answers its size.
    pub async fn download(&self, url: &str, dest: &Path) -> ApiResult<u64> {
        save(send(self.http.get(url).timeout(DOWNLOAD_TIMEOUT), url).await?, dest).await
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

    /// `POST /v1/auth/device`: a sign-in waiting for the learner, for the holder of the verifier behind `challenge`.
    /// A service without accounts (404) or Google secrets (503) answers in a sentence.
    pub async fn start_device(&self, challenge: &str) -> ApiResult<DeviceStart> {
        let req = self.call(Method::POST, &["auth", "device"], None)?.json(&json!({ "challenge": challenge }));
        match self.account_json(req).await {
            Err(e) if [StatusCode::NOT_FOUND, StatusCode::BAD_GATEWAY].contains(&e.status) => {
                Err(ApiErr::unavailable(GOOGLE_NOT_SET_UP))
            }
            r => r,
        }
    }

    /// `POST /v1/auth/device/token`: `None` while the learner hasn't signed in yet, then the session, once.
    pub async fn poll_device(&self, device: &str, verifier: &str) -> ApiResult<Option<Session>> {
        let req = self
            .call(Method::POST, &["auth", "device", "token"], None)?
            .json(&json!({ "device": device, "verifier": verifier }));
        let polled: Polled = self.account_json(req).await?;
        Ok(match (polled.status.as_str(), polled.token, polled.user) {
            ("done", Some(token), Some(user)) => Some(Session { token, user }),
            _ => None,
        })
    }

    /// An account call: small, so it may take 20 seconds at most (a change waiting on it fails readably instead).
    fn call(&self, method: Method, segments: &[&str], token: Option<&str>) -> ApiResult<reqwest::RequestBuilder> {
        let req = self.http.request(method, self.v1(segments)?).timeout(Duration::from_secs(20));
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

    /// `DELETE /v1/me`: the account and everything kept for it on the service.
    pub async fn delete_me(&self, token: &str) -> ApiResult<()> {
        self.account_done(self.call(Method::DELETE, &["me"], Some(token))?).await
    }

    /// `PUT /v1/me/photo`: the profile's photo (the service strips its metadata again).
    pub async fn put_photo(&self, token: &str, bytes: Vec<u8>, mime: &str) -> ApiResult<Me> {
        let req = self.call(Method::PUT, &["me", "photo"], Some(token))?.header("content-type", mime).body(bytes);
        self.account_json(req).await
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
        if let Some(findable) = patch.findable {
            body.insert("findable".to_owned(), findable.into());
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

    pub async fn create_invite(&self, token: &str) -> ApiResult<Invite> {
        self.account_json(self.call(Method::POST, &["friends", "invites"], Some(token))?).await
    }

    pub async fn cancel_invite(&self, token: &str, id: &str) -> ApiResult<Friends> {
        self.account_json(self.call(Method::DELETE, &["friends", "invites", id], Some(token))?).await
    }

    pub async fn redeem_invite(&self, token: &str, code: &str) -> ApiResult<Friends> {
        let req =
            self.call(Method::POST, &["friends", "invites", "redeem"], Some(token))?.json(&json!({ "code": code }));
        self.account_json(req).await
    }

    pub async fn block(&self, token: &str, user_id: &str) -> ApiResult<Friends> {
        let req = self.call(Method::POST, &["friends", "blocks"], Some(token))?.json(&json!({ "userId": user_id }));
        self.account_json(req).await
    }

    pub async fn unblock(&self, token: &str, user_id: &str) -> ApiResult<Friends> {
        self.account_json(self.call(Method::DELETE, &["friends", "blocks", user_id], Some(token))?).await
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

fn unreachable(e: &reqwest::Error, base: &str) -> ApiErr {
    tracing::warn!("share service: {e}");
    let why = if e.is_timeout() { "it took too long to answer" } else { "check your connection" };
    ApiErr::unavailable(format!("Couldn't reach the share service at {} ({why}).", host(base)))
}

/// Sends; non-2xx answers become readable errors.
async fn send(req: reqwest::RequestBuilder, base: &str) -> ApiResult<reqwest::Response> {
    check(req.send().await.map_err(|e| unreachable(&e, base))?).await
}

/// The answer when it is 2xx, else a readable error.
async fn check(res: reqwest::Response) -> ApiResult<reqwest::Response> {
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
        413 => (
            StatusCode::PAYLOAD_TOO_LARGE,
            format!(
                "The share service takes courses up to {}. Share it without the source files.",
                size_words(MAX_BUNDLE_BYTES)
            ),
        ),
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

/// The most an answer that isn't a course may weigh.
const MAX_ANSWER_BYTES: usize = 16 * 1024 * 1024;

async fn json<T: DeserializeOwned>(mut res: reqwest::Response) -> ApiResult<T> {
    let too_big = || ApiErr::new(StatusCode::BAD_GATEWAY, "The share service sent an answer too large to read.");
    let mut bytes = Vec::new();
    while let Some(chunk) = res.chunk().await.map_err(broke_off)? {
        if bytes.len() + chunk.len() > MAX_ANSWER_BYTES {
            return Err(too_big());
        }
        bytes.extend_from_slice(&chunk);
    }
    serde_json::from_slice(&bytes).map_err(|e| {
        ApiErr::new(StatusCode::BAD_GATEWAY, format!("The share service sent an answer CRAM can't read: {e}"))
    })
}

fn broke_off(e: reqwest::Error) -> ApiErr {
    ApiErr::unavailable(format!("The download broke off: {e}"))
}

/// Writes the response body to `dest` as it arrives, refusing more than `MAX_BUNDLE_BYTES`; answers its size.
async fn save(mut res: reqwest::Response, dest: &Path) -> ApiResult<u64> {
    let too_big = || {
        ApiErr::new(
            StatusCode::PAYLOAD_TOO_LARGE,
            format!("That download is over {}, so CRAM won't open it.", size_words(MAX_BUNDLE_BYTES)),
        )
    };
    if res.content_length().is_some_and(|n| n > MAX_BUNDLE_BYTES) {
        return Err(too_big());
    }
    let mut out = tokio::io::BufWriter::new(tokio::fs::File::create(dest).await?);
    let mut total = 0u64;
    while let Some(chunk) = res.chunk().await.map_err(broke_off)? {
        total += chunk.len() as u64;
        if total > MAX_BUNDLE_BYTES {
            return Err(too_big());
        }
        out.write_all(&chunk).await?;
    }
    out.flush().await?;
    Ok(total)
}

#[cfg(test)]
mod tests {
    use std::path::{Path, PathBuf};
    use std::sync::{Arc, Mutex};

    use axum::Router;
    use axum::body::Bytes;
    use axum::extract::{DefaultBodyLimit, Path as UrlPath, State};
    use axum::http::{HeaderMap, StatusCode, header};
    use axum::response::{IntoResponse, Response};
    use axum::routing::{delete, post, put};
    use cram_core::share::{MAX_PART_BYTES, size_words};
    use serde_json::{Value, json};

    use super::*;

    const MB: u64 = 1024 * 1024;
    /// What the fake service asks parts to be: small, so the tests move little.
    const PART: u64 = 20 * MB;

    /// One call the fake service answered: method and path, the bearer token, and the body's size or JSON.
    #[derive(Debug, Clone)]
    struct Call {
        what: String,
        token: String,
        bytes: usize,
        json: Value,
    }

    #[derive(Clone, Default)]
    struct Fake {
        calls: Arc<Mutex<Vec<Call>>>,
        /// The part answered 500.
        failing_part: Option<u32>,
    }

    impl Fake {
        fn log(&self, what: String, headers: &HeaderMap, body: &[u8]) {
            let token = headers
                .get(header::AUTHORIZATION)
                .and_then(|v| v.to_str().ok())
                .and_then(|v| v.strip_prefix("Bearer "))
                .unwrap_or_default()
                .to_owned();
            let json = serde_json::from_slice(body).unwrap_or(Value::Null);
            self.calls.lock().expect("calls").push(Call { what, token, bytes: body.len(), json });
        }

        fn calls(&self) -> Vec<Call> {
            self.calls.lock().expect("calls").clone()
        }
    }

    fn uploads_header() -> [(&'static str, &'static str); 1] {
        [("x-cram-uploads", "1")]
    }

    async fn create(State(f): State<Fake>, headers: HeaderMap, body: Bytes) -> Response {
        f.log("POST /v1/shares".into(), &headers, &body);
        let made = json!({ "id": "abc123", "revision": 1, "editToken": "edit", "url": "http://x/s/abc123" });
        (StatusCode::CREATED, axum::Json(made)).into_response()
    }

    async fn start(State(f): State<Fake>, headers: HeaderMap, body: Bytes) -> Response {
        f.log("POST /v1/uploads".into(), &headers, &body);
        let started = json!({ "upload": "up1", "token": "upload-token", "partBytes": PART });
        (StatusCode::CREATED, uploads_header(), axum::Json(started)).into_response()
    }

    async fn part(
        State(f): State<Fake>,
        UrlPath((upload, n)): UrlPath<(String, u32)>,
        headers: HeaderMap,
        body: Bytes,
    ) -> Response {
        f.log(format!("PUT /v1/uploads/{upload}/{n}"), &headers, &body);
        if f.failing_part == Some(n) {
            let oops = json!({ "message": "R2 hiccup" });
            return (StatusCode::INTERNAL_SERVER_ERROR, uploads_header(), axum::Json(oops)).into_response();
        }
        (uploads_header(), axum::Json(json!({ "part": n, "etag": format!("etag-{n}") }))).into_response()
    }

    async fn complete(
        State(f): State<Fake>,
        UrlPath(upload): UrlPath<String>,
        headers: HeaderMap,
        body: Bytes,
    ) -> Response {
        f.log(format!("POST /v1/uploads/{upload}/complete"), &headers, &body);
        let made = json!({ "id": "abc123", "revision": 2, "editToken": "edit", "url": "http://x/s/abc123" });
        (StatusCode::CREATED, uploads_header(), axum::Json(made)).into_response()
    }

    async fn abort(State(f): State<Fake>, UrlPath(upload): UrlPath<String>, headers: HeaderMap) -> Response {
        f.log(format!("DELETE /v1/uploads/{upload}"), &headers, &[]);
        (StatusCode::NO_CONTENT, uploads_header()).into_response()
    }

    /// The service as before uploads in parts: everything else answers like its catch-all.
    async fn nothing_here(State(f): State<Fake>, headers: HeaderMap, body: Bytes) -> Response {
        f.log("POST /v1/uploads".into(), &headers, &body);
        let message =
            "Nothing here. The API lives under /v1/shares, /v1/auth, /v1/me, /v1/users, /v1/friends and /v1/inbox.";
        (StatusCode::NOT_FOUND, axum::Json(json!({ "message": message }))).into_response()
    }

    async fn spawn(fake: Fake, with_uploads: bool) -> String {
        let mut router = Router::new().route("/v1/shares", post(create));
        router = if with_uploads {
            router
                .route("/v1/uploads", post(start))
                .route("/v1/uploads/{upload}/{n}", put(part))
                .route("/v1/uploads/{upload}/complete", post(complete))
                .route("/v1/uploads/{upload}", delete(abort))
        } else {
            router.route("/v1/uploads", post(nothing_here))
        };
        let router = router.layer(DefaultBodyLimit::disable()).with_state(fake);
        let listener = tokio::net::TcpListener::bind("127.0.0.1:0").await.expect("bind");
        let base = format!("http://{}", listener.local_addr().expect("addr"));
        tokio::spawn(async move { axum::serve(listener, router).await.expect("serve") });
        base
    }

    /// A sparse `.cram` stand-in of `len` bytes (the client sends whatever is in the file).
    fn bundle_of(len: u64) -> PathBuf {
        let path = std::env::temp_dir().join(format!("cram-client-{}.cram", crate::app::new_id()));
        std::fs::File::create(&path).expect("file").set_len(len).expect("sparse");
        path
    }

    /// Each (sent, total) a publish reported.
    type Seen = Arc<Mutex<Vec<(u64, u64)>>>;

    fn recorder() -> (Seen, impl Fn(u64, u64) + Send + Sync) {
        let seen = Arc::new(Mutex::new(Vec::new()));
        let sink = Arc::clone(&seen);
        (seen, move |sent, total| sink.lock().expect("progress").push((sent, total)))
    }

    fn whats(calls: &[Call]) -> Vec<&str> {
        calls.iter().map(|c| c.what.as_str()).collect()
    }

    fn cleanup(path: &Path) {
        std::fs::remove_file(path).ok();
    }

    #[tokio::test]
    async fn a_small_course_goes_up_in_one_request() {
        let fake = Fake::default();
        let client = ShareClient::new(&spawn(fake.clone(), true).await);
        let path = bundle_of(MAX_PART_BYTES);
        let (seen, progress) = recorder();
        let made = client.create(&path, &progress).await.expect("created");
        assert_eq!(made.id, "abc123");
        let calls = fake.calls();
        assert_eq!(whats(&calls), ["POST /v1/shares"]);
        assert_eq!(calls[0].bytes as u64, MAX_PART_BYTES);
        assert_eq!(seen.lock().expect("progress").last(), Some(&(MAX_PART_BYTES, MAX_PART_BYTES)));
        cleanup(&path);
    }

    #[tokio::test]
    async fn a_large_course_goes_up_in_parts() {
        let fake = Fake::default();
        let client = ShareClient::new(&spawn(fake.clone(), true).await);
        let size = MAX_PART_BYTES + 1;
        let path = bundle_of(size);
        let (seen, progress) = recorder();
        let made = client.create(&path, &progress).await.expect("created");
        assert_eq!((made.id.as_str(), made.edit_token.as_str()), ("abc123", "edit"));

        let calls = fake.calls();
        assert_eq!(
            whats(&calls),
            [
                "POST /v1/uploads",
                "PUT /v1/uploads/up1/1",
                "PUT /v1/uploads/up1/2",
                "PUT /v1/uploads/up1/3",
                "POST /v1/uploads/up1/complete"
            ]
        );
        assert_eq!(calls[0].json, json!({ "bytes": size }));
        assert_eq!(calls[0].token, "", "a new share needs no token to start");
        let parts: Vec<u64> = calls[1..4].iter().map(|c| c.bytes as u64).collect();
        assert_eq!(parts, [PART, PART, size - 2 * PART], "parts of the size the service asked for");
        assert!(calls[1..].iter().all(|c| c.token == "upload-token"));
        assert_eq!(
            calls[4].json,
            json!({ "parts": [
                { "part": 1, "etag": "etag-1" },
                { "part": 2, "etag": "etag-2" },
                { "part": 3, "etag": "etag-3" },
            ] })
        );
        assert_eq!(*seen.lock().expect("progress"), [(0, size), (PART, size), (2 * PART, size), (size, size)]);
        cleanup(&path);
    }

    #[tokio::test]
    async fn an_update_in_parts_starts_with_the_edit_token() {
        let fake = Fake::default();
        let base = spawn(fake.clone(), true).await;
        let client = ShareClient::new(&base);
        let path = bundle_of(MAX_PART_BYTES + 1);
        let up = client.update(&base, "abc123", "edit", &path, &|_, _| ()).await.expect("updated");
        assert_eq!(up.revision, 2);
        let calls = fake.calls();
        assert_eq!(calls[0].json, json!({ "bytes": MAX_PART_BYTES + 1, "share": "abc123" }));
        assert_eq!(calls[0].token, "edit");
        cleanup(&path);
    }

    #[tokio::test]
    async fn a_failed_part_aborts_the_upload() {
        let fake = Fake { failing_part: Some(2), ..Fake::default() };
        let client = ShareClient::new(&spawn(fake.clone(), true).await);
        let path = bundle_of(MAX_PART_BYTES + 1);
        let (seen, progress) = recorder();
        let e = client.create(&path, &progress).await.unwrap_err();
        assert_eq!(e.status, StatusCode::BAD_GATEWAY);
        assert!(e.message.contains("R2 hiccup"), "{}", e.message);
        let calls = fake.calls();
        assert_eq!(
            whats(&calls),
            ["POST /v1/uploads", "PUT /v1/uploads/up1/1", "PUT /v1/uploads/up1/2", "DELETE /v1/uploads/up1"]
        );
        assert_eq!(calls[3].token, "upload-token");
        assert_eq!(seen.lock().expect("progress").last(), Some(&(PART, MAX_PART_BYTES + 1)));
        cleanup(&path);
    }

    #[tokio::test]
    async fn an_older_service_turns_large_courses_down_in_words_and_still_takes_small_ones() {
        let fake = Fake::default();
        let client = ShareClient::new(&spawn(fake.clone(), false).await);
        let big = bundle_of(194 * MB + MB / 2);
        let e = client.create(&big, &|_, _| ()).await.unwrap_err();
        assert_eq!(e.status, StatusCode::PAYLOAD_TOO_LARGE);
        assert!(e.message.contains(&size_words(MAX_PART_BYTES)), "{}", e.message);
        assert!(e.message.contains("194.5 MB"), "{}", e.message);
        assert_eq!(whats(&fake.calls()), ["POST /v1/uploads"], "nothing was sent but the question");

        let small = bundle_of(MB);
        client.create(&small, &|_, _| ()).await.expect("a small course still publishes");
        cleanup(&big);
        cleanup(&small);
    }
}
