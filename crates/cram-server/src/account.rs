//! Accounts (docs/sharing.md "Accounts"): signing in with Google through the share service, the session token kept
//! in this computer's database, the account calls proxied with it, each published course's profile listing, and the
//! profile kept on this computer for learners without an online account.

use std::collections::HashMap;
use std::sync::{Mutex, PoisonError};
use std::time::{Duration, Instant};

use axum::http::StatusCode;
use contract::*;
use reqwest::Url;
use serde::Deserialize;

use crate::app::{App, new_id};
use crate::db;
use crate::error::{ApiErr, ApiResult};
use crate::share::course_out;
use crate::share_client::{Listing, Session};

/// How long a sign-in started here can come back.
const STATE_TTL: Duration = Duration::from_secs(15 * 60);
/// The most sign-ins kept waiting at once; starting another forgets the oldest.
const MAX_PENDING: usize = 16;

/// The most a profile photo may weigh (the page uploads a 512×512 crop, far smaller).
pub const MAX_PHOTO_BYTES: usize = 5 * 1024 * 1024;
pub const NOT_A_PHOTO: &str = "That file isn't a PNG, JPEG or WebP picture. Choose a photo in one of those formats.";
pub const PHOTO_TOO_BIG: &str = "That picture is over 5 MB. Choose a smaller one.";
/// The photo kinds kept: file extension and content type.
const PHOTO_KINDS: [(&str, &str); 3] = [("png", "image/png"), ("jpg", "image/jpeg"), ("webp", "image/webp")];

/// What kind of picture `b` is, by its first bytes, whatever the upload claims.
fn photo_kind(b: &[u8]) -> Option<(&'static str, &'static str)> {
    let [png, jpeg, webp] = PHOTO_KINDS;
    if b.starts_with(b"\x89PNG\r\n\x1a\n") {
        Some(png)
    } else if b.starts_with(b"\xff\xd8\xff") {
        Some(jpeg)
    } else if b.starts_with(b"RIFF") && b.get(8..12) == Some(b"WEBP") {
        Some(webp)
    } else {
        None
    }
}

/// Sign-ins started here and not back yet, by their `state`.
#[derive(Default)]
pub struct Auth(Mutex<HashMap<String, Instant>>);

impl Auth {
    fn start(&self) -> String {
        let state = format!("{}{}", new_id(), new_id()).to_ascii_lowercase();
        let mut pending = self.0.lock().unwrap_or_else(PoisonError::into_inner);
        let now = Instant::now();
        pending.retain(|_, at| now.duration_since(*at) < STATE_TTL);
        while pending.len() >= MAX_PENDING {
            let Some(oldest) = pending.iter().min_by_key(|(_, at)| **at).map(|(s, _)| s.clone()) else { break };
            pending.remove(&oldest);
        }
        pending.insert(state.clone(), now);
        state
    }

    /// Whether `state` was started here (and still fresh); it can come back once.
    fn finish(&self, state: &str) -> bool {
        let at = self.0.lock().unwrap_or_else(PoisonError::into_inner).remove(state);
        at.is_some_and(|at| at.elapsed() < STATE_TTL)
    }
}

/// What Google's answer brings back to `GET /api/auth/callback` (through the share service).
#[derive(Debug, Default, Deserialize)]
#[serde(default)]
pub struct Callback {
    pub code: String,
    pub state: String,
    pub error: String,
}

/// `host:port` the browser used, when it is this computer (the only callbacks the share service accepts).
fn local_host(host: &str) -> Option<&str> {
    let (name, port) = host.rsplit_once(':')?;
    let local = name == "127.0.0.1" || name.eq_ignore_ascii_case("localhost");
    (local && !port.is_empty() && port.bytes().all(|b| b.is_ascii_digit())).then_some(host)
}

/// `/?signinError=<message>`: the sign-in page shows it.
fn failed(message: &str) -> String {
    let mut url = Url::parse("http://cram/").expect("static URL");
    url.query_pairs_mut().append_pair("signinError", message);
    format!("/?{}", url.query().unwrap_or_default())
}

/// "MATH 251" from "MATH 251 — Calculus III"; the whole subject when it has no title part.
pub fn course_code(subject: &str) -> String {
    let s = subject.trim();
    let code = [" — ", " – ", " - ", ": "].iter().find_map(|sep| s.split_once(sep).map(|(a, _)| a)).unwrap_or(s);
    code.trim().to_owned()
}

fn signed_out() -> ApiErr {
    ApiErr::new(StatusCode::UNAUTHORIZED, "Sign in to CRAM first.")
}

impl App {
    /// The stored session token.
    async fn token(&self) -> ApiResult<String> {
        self.db.call(|c| db::account(c)).await?.token.ok_or_else(signed_out)
    }

    /// An expired or revoked session signs this computer out.
    async fn checked<T>(&self, r: ApiResult<T>) -> ApiResult<T> {
        if let Err(e) = &r
            && e.status == StatusCode::UNAUTHORIZED
            && let Err(e) = self.db.call(|c| db::sign_out(c)).await
        {
            tracing::warn!("signing out: {e}");
        }
        r
    }

    pub async fn account(&self) -> ApiResult<Account> {
        let row = self.db.call(|c| db::account(c)).await?;
        let (skipped, local) = (row.skipped, row.local);
        let Some(token) = row.token else { return Ok(Account { signed_in: false, me: None, skipped, local }) };
        match self.checked(self.share.me(&token).await).await {
            Ok(me) => {
                let m = me.clone();
                self.db.call(move |c| db::set_me(c, &m)).await?;
                Ok(Account { signed_in: true, me: Some(me), skipped, local })
            }
            Err(e) if e.status == StatusCode::UNAUTHORIZED => {
                Ok(Account { signed_in: false, me: None, skipped, local })
            }
            // Offline: still signed in, as last seen.
            Err(e) => {
                tracing::warn!("account: {e}");
                Ok(Account { signed_in: true, me: row.me, skipped, local })
            }
        }
    }

    pub async fn local_profile(&self) -> ApiResult<Option<LocalProfile>> {
        Ok(self.db.call(|c| db::account(c)).await?.local)
    }

    /// Keeps who the learner is on this computer, trimmed; works signed in or not. The photo stays.
    pub async fn put_local_profile(&self, p: LocalProfile) -> ApiResult<LocalProfile> {
        let p = LocalProfile {
            name: p.name.trim().to_owned(),
            school: p.school.trim().to_owned(),
            major: p.major.trim().to_owned(),
            picture: String::new(),
        };
        if p.name.is_empty() {
            return Err(ApiErr::bad("Your name can't be empty."));
        }
        let local = self
            .db
            .call(move |c| {
                db::set_local(c, &p)?;
                Ok(db::account(c)?.local)
            })
            .await?;
        local.ok_or_else(|| ApiErr::internal("The profile wasn't kept"))
    }

    fn photo_dir(&self) -> std::path::PathBuf {
        self.data.join("profile")
    }

    /// Keeps `bytes` (PNG, JPEG or WebP, checked by content) as the photo of the profile on this computer, in place
    /// of the last one. Signed in without such a profile yet, it is made from the online account's words first.
    pub async fn put_local_photo(&self, bytes: &[u8]) -> ApiResult<LocalProfile> {
        if bytes.len() > MAX_PHOTO_BYTES {
            return Err(ApiErr::new(StatusCode::PAYLOAD_TOO_LARGE, PHOTO_TOO_BIG));
        }
        let (ext, _) = photo_kind(bytes).ok_or_else(|| ApiErr::bad(NOT_A_PHOTO))?;
        let row = self.db.call(|c| db::account(c)).await?;
        if row.local.is_none() {
            let me = row.me.ok_or_else(|| ApiErr::bad("Make your profile first, then add a photo."))?;
            let made = LocalProfile { name: me.name, school: me.school, major: me.major, picture: String::new() };
            self.db.call(move |c| db::set_local(c, &made)).await?;
        }
        let dir = self.photo_dir();
        tokio::fs::create_dir_all(&dir).await?;
        let part = dir.join(format!("photo.{ext}.part"));
        tokio::fs::write(&part, bytes).await?;
        tokio::fs::rename(&part, dir.join(format!("photo.{ext}"))).await?;
        for (other, _) in PHOTO_KINDS.iter().filter(|(e, _)| *e != ext) {
            remove_if_there(&dir.join(format!("photo.{other}"))).await?;
        }
        let local = self
            .db
            .call(move |c| {
                db::set_photo(c, Some(ext))?;
                Ok(db::account(c)?.local)
            })
            .await?;
        local.ok_or_else(|| ApiErr::internal("The profile wasn't kept"))
    }

    /// The photo's bytes and content type.
    pub async fn local_photo(&self) -> ApiResult<(Vec<u8>, &'static str)> {
        let missing = || ApiErr::not_found("The profile photo");
        let ext = self.db.call(|c| db::account(c)).await?.photo.ok_or_else(missing)?;
        let (ext, mime) = PHOTO_KINDS.into_iter().find(|(e, _)| *e == ext).ok_or_else(missing)?;
        let bytes = tokio::fs::read(self.photo_dir().join(format!("photo.{ext}"))).await.map_err(|_| missing())?;
        Ok((bytes, mime))
    }

    /// Takes the photo away (the face goes back to initials); nothing to take is fine.
    pub async fn delete_local_photo(&self) -> ApiResult<Option<LocalProfile>> {
        for (ext, _) in PHOTO_KINDS {
            remove_if_there(&self.photo_dir().join(format!("photo.{ext}"))).await?;
        }
        self.db
            .call(|c| {
                db::set_photo(c, None)?;
                Ok(db::account(c)?.local)
            })
            .await
    }

    /// Where to send the browser; `host` is the `Host` the browser reached CRAM at. Asks the service first, so a
    /// service that can't sign in with Google yet answers here in a sentence instead of on a bare error page.
    pub async fn auth_start(&self, host: &str) -> ApiResult<AuthStart> {
        let host = local_host(host)
            .ok_or_else(|| ApiErr::bad("Open CRAM at http://127.0.0.1 or http://localhost to sign in."))?;
        self.share.google_ready().await?;
        let state = self.auth.start();
        Ok(AuthStart { url: self.share.auth_start_url(&format!("http://{host}/api/auth/callback"), &state)? })
    }

    /// Finishes a sign-in; answers where to send the browser.
    pub async fn auth_callback(&self, back: Callback) -> String {
        if back.state.is_empty() || !self.auth.finish(&back.state) {
            return failed("That sign-in didn't start here or was started too long ago. Try again.");
        }
        if !back.error.is_empty() {
            return failed(match back.error.as_str() {
                "access_denied" => "Sign-in was cancelled.",
                "unverified_email" => "Your Google email isn't verified yet. Verify it with Google, then try again.",
                _ => "Google didn't sign you in. Try again.",
            });
        }
        if back.code.is_empty() {
            return failed("Google didn't sign you in. Try again.");
        }
        let session = match self.share.exchange(&back.code).await {
            Ok(s) => s,
            Err(e) => return failed(&e.message),
        };
        let (token, user) = (session.token.clone(), session.user.clone());
        let local = match self
            .db
            .call(move |c| {
                db::sign_in(c, &token, &user)?;
                Ok(db::account(c)?.local)
            })
            .await
        {
            Ok(local) => local,
            Err(e) => return failed(&e.message),
        };
        if let Some(local) = local {
            self.fill_from_local(&session, &local).await;
        }
        "/".to_owned()
    }

    /// Fills the online profile's empty name, school and major from the profile made on this computer; a failure
    /// only logs (the learner can still edit the online profile).
    async fn fill_from_local(&self, session: &Session, local: &LocalProfile) {
        let pick = |online: &str, here: &str| (online.trim().is_empty() && !here.is_empty()).then(|| here.to_owned());
        let patch = MePatch {
            name: pick(&session.user.name, &local.name),
            school: pick(&session.user.school, &local.school),
            major: pick(&session.user.major, &local.major),
        };
        if patch == MePatch::default() {
            return;
        }
        match self.share.patch_me(&session.token, &patch).await {
            Ok(me) => {
                if let Err(e) = self.db.call(move |c| db::set_me(c, &me)).await {
                    tracing::warn!("keeping the filled profile: {e}");
                }
            }
            Err(e) => tracing::warn!("filling the online profile from this computer: {e}"),
        }
    }

    /// Revokes the session on the service (when it can be reached) and forgets it here.
    pub async fn sign_out(&self) -> ApiResult<()> {
        let row = self.db.call(|c| db::account(c)).await?;
        if let Some(token) = row.token
            && let Err(e) = self.share.sign_out(&token).await
        {
            tracing::warn!("signing out on the service: {e}");
        }
        self.db.call(|c| db::sign_out(c)).await
    }

    pub async fn skip_account(&self) -> ApiResult<()> {
        self.db.call(|c| db::skip_account(c)).await
    }

    pub async fn patch_me(&self, patch: MePatch) -> ApiResult<Me> {
        if patch.name.as_deref().is_some_and(|n| n.trim().is_empty()) {
            return Err(ApiErr::bad("Your name can't be empty."));
        }
        let token = self.token().await?;
        let me = self.checked(self.share.patch_me(&token, &patch).await).await?;
        let m = me.clone();
        self.db.call(move |c| db::set_me(c, &m)).await?;
        Ok(me)
    }

    pub async fn profile(&self, user_id: String) -> ApiResult<Profile> {
        let token = self.token().await?;
        self.checked(self.share.user(&token, &user_id).await).await
    }

    pub async fn friends(&self) -> ApiResult<Friends> {
        let token = self.token().await?;
        self.checked(self.share.friends(&token).await).await
    }

    pub async fn add_friend(&self, body: AddFriend) -> ApiResult<Friends> {
        let email = body.email.trim().to_owned();
        if !email.contains('@') {
            return Err(ApiErr::bad("Type their email address."));
        }
        let token = self.token().await?;
        self.checked(self.share.request_friend(&token, &email).await).await
    }

    pub async fn answer_request(&self, request_id: String, accept: bool) -> ApiResult<Friends> {
        let token = self.token().await?;
        self.checked(self.share.answer_request(&token, &request_id, accept).await).await
    }

    pub async fn unfriend(&self, user_id: String) -> ApiResult<Friends> {
        let token = self.token().await?;
        self.checked(self.share.unfriend(&token, &user_id).await).await
    }

    pub async fn inbox(&self) -> ApiResult<Vec<InboxItem>> {
        let token = self.token().await?;
        self.checked(self.share.inbox(&token).await).await
    }

    /// The import preview of a course a friend sent.
    pub async fn open_inbox(&self, id: String) -> ApiResult<ImportPreview> {
        let item = self
            .inbox()
            .await?
            .into_iter()
            .find(|i| i.id == id)
            .ok_or_else(|| ApiErr::new(StatusCode::NOT_FOUND, "That shared course isn't in your inbox anymore."))?;
        self.preview_url(ImportFromUrl { url: item.share_id }).await
    }

    pub async fn dismiss_inbox(&self, id: String) -> ApiResult<()> {
        let token = self.token().await?;
        self.checked(self.share.delete_inbox(&token, &id).await).await
    }

    /// Publishes the course when it isn't (or its link is behind), then sends it to each friend.
    pub async fn send_course(&self, course_id: String, body: SendCourse) -> ApiResult<SentCourse> {
        let to: Vec<String> = body.to.iter().map(|t| t.trim().to_owned()).filter(|t| !t.is_empty()).collect();
        if to.is_empty() {
            return Err(ApiErr::bad("Pick at least one friend to send it to."));
        }
        let row = self.db.call(|c| db::account(c)).await?;
        let token = row.token.ok_or_else(signed_out)?;
        let id = course_id.clone();
        let course = self.db.call(move |c| course_out(c, db::course(c, &id)?)).await?;
        let options = match &course.share {
            None => Some(ShareOptions {
                unit_ids: vec![],
                include_quizzes: true,
                include_sources: false,
                include_chats: false,
                include_exam_date: true,
                author: row.me.map(|m| m.name).unwrap_or_default(),
                note: body.note.trim().to_owned(),
            }),
            Some(s) if s.stale => Some(s.options.clone()),
            Some(_) => None,
        };
        if let Some(options) = options {
            self.publish(course_id.clone(), options).await?;
        }
        let id = course_id.clone();
        let course = self.db.call(move |c| course_out(c, db::course(c, &id)?)).await?;
        let share_id =
            course.share.as_ref().map(|s| s.share_id.clone()).ok_or_else(|| ApiErr::internal("Not published"))?;
        let mut sent = 0;
        for friend in &to {
            self.checked(self.share.send_to(&token, friend, &share_id, body.note.trim()).await).await?;
            sent += 1;
        }
        Ok(SentCourse { sent, course })
    }

    // ───────────────────────────── profile listings ─────────────────────────────

    /// Puts the published course on the profile with its visibility, or takes it off when private. Nothing when
    /// signed out or not published.
    pub async fn sync_listing(&self, course_id: &str) -> ApiResult<()> {
        let id = course_id.to_owned();
        let (token, course, secret, units) = self
            .db
            .call(move |c| {
                let token = db::account(c)?.token;
                let course = db::course(c, &id)?;
                Ok((token, course.clone(), db::share_secret(c, &id)?, db::units(c, &id)?.len()))
            })
            .await?;
        let (Some(token), Some(share), Some((share_token, _))) = (token, course.share, secret) else { return Ok(()) };
        let r = if course.visibility == Visibility::Private {
            self.share.delete_listing(&token, &share.share_id).await
        } else {
            let listing = Listing {
                code: course_code(&course.subject),
                title: course.title,
                units: u32::try_from(units).unwrap_or(u32::MAX),
                visibility: course.visibility,
            };
            self.share.put_listing(&token, &share.share_id, &share_token, &listing).await
        };
        self.checked(r).await
    }

    /// [`App::sync_listing`], logged instead of failing what triggered it.
    pub async fn sync_listing_quietly(&self, course_id: &str) {
        if let Err(e) = self.sync_listing(course_id).await {
            tracing::warn!("profile listing of {course_id}: {}", e.message);
        }
    }

    /// Takes a published course off the profile (before it is unpublished or deleted).
    pub async fn unlist_quietly(&self, course: &Course) {
        let Some(share) = &course.share else { return };
        if course.visibility == Visibility::Private {
            return;
        }
        let Ok(token) = self.token().await else { return };
        if let Err(e) = self.checked(self.share.delete_listing(&token, &share.share_id).await).await {
            tracing::warn!("taking {} off the profile: {}", course.id, e.message);
        }
    }

    /// Lists every published, visible course: after signing in, visibility set while signed out takes effect.
    pub async fn sync_all_listings(&self) {
        let courses = match self.db.call(|c| db::courses(c)).await {
            Ok(c) => c,
            Err(e) => return tracing::warn!("listing courses: {}", e.message),
        };
        for course in courses.iter().filter(|c| c.share.is_some() && c.visibility != Visibility::Private) {
            self.sync_listing_quietly(&course.id).await;
        }
    }
}

async fn remove_if_there(path: &std::path::Path) -> ApiResult<()> {
    match tokio::fs::remove_file(path).await {
        Err(e) if e.kind() != std::io::ErrorKind::NotFound => Err(e.into()),
        _ => Ok(()),
    }
}

#[cfg(test)]
mod tests;
