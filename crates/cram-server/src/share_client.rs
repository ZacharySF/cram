//! HTTP client for the share service (docs/sharing.md "Share service"). Base URL: `CRAM_SHARE_URL`, else
//! https://cram.songseeker.cc. Every failure becomes a sentence for the learner.

use std::time::Duration;

use axum::http::StatusCode;
use cram_core::share::MAX_BUNDLE_BYTES;
use serde::Deserialize;
use serde::de::DeserializeOwned;

use crate::error::{ApiErr, ApiResult};

pub const DEFAULT_URL: &str = "https://cram.songseeker.cc";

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
