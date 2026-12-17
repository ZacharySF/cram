//! Accounts (docs/sharing.md "Accounts"), all optional: CRAM works without one forever, and signing out ("Go offline")
//! works any time.
//!
//! - **Signing in** works from any device: CRAM asks the share service for a sign-in with the SHA-256 of a secret
//!   verifier it keeps in memory, shows the short code it gets, and asks every few seconds whether the learner signed
//!   in at `<service>/link` (on this computer, or on their phone while CRAM runs here). Only this process, holding the
//!   verifier, can collect the session. One sign-in waits at a time.
//! - **The session token** is kept in this computer's database (owner-only file, `db::Db::open`).
//! - **Profile listings** of published courses go through a queue (`listing_queue`) that a background task works
//!   through, so editing, publishing and deleting never wait on the account service. Taking a course *off* the
//!   profile (Only me, unpublishing, deleting) is the exception: it fails closed, so while signed in it happens
//!   first and nothing changes if it can't; while signed out it is queued and done on the next sign-in.
//! - **The profile on this computer** (name, school, major, photo) stays here; on the first sign-in CRAM asks before
//!   any of it goes online.

use std::sync::{Mutex, PoisonError};
use std::time::{Duration, Instant};

use axum::http::StatusCode;
use base64::Engine;
use base64::engine::general_purpose::URL_SAFE_NO_PAD;
use contract::*;
use sha2::{Digest, Sha256};
use tokio::sync::Notify;
use tokio_util::sync::CancellationToken;

use crate::app::{App, AppRef, now_ms};
use crate::db::{self, ListingAction, QueuedListing};
use crate::error::{ApiErr, ApiResult};
use crate::photo;
use crate::share::course_out;
use crate::share_client::{Listing, Session};

/// The most a profile photo may weigh (the page uploads a 512×512 crop, far smaller).
pub const MAX_PHOTO_BYTES: usize = 5 * 1024 * 1024;
pub const NOT_A_PHOTO: &str = "That file isn't a PNG, JPEG or WebP picture. Choose a photo in one of those formats.";
pub const PHOTO_TOO_BIG: &str = "That picture is over 5 MB. Choose a smaller one.";

/// How often the account is looked up again in the background at most.
const REFRESH_EVERY: Duration = Duration::from_secs(60);
/// The listing queue is looked at this often even when nothing nudged it.
const QUEUE_TICK: Duration = Duration::from_secs(60);
/// Longest wait between tries of one listing change.
const MAX_BACKOFF_MS: i64 = 60 * 60 * 1000;

/// The sign-in waiting here, if any.
struct Waiting {
    start: AuthStart,
    cancel: CancellationToken,
}

#[derive(Default)]
struct SignIn {
    waiting: Option<Waiting>,
    status: SignInStatus,
}

/// Account state that lives only in this process: the sign-in waiting, when the account was last looked up, and the
/// nudge for the listing queue.
#[derive(Default)]
pub struct Auth {
    sign_in: Mutex<SignIn>,
    refreshed: Mutex<Option<Instant>>,
    listings: Notify,
}

impl Auth {
    fn lock(&self) -> std::sync::MutexGuard<'_, SignIn> {
        self.sign_in.lock().unwrap_or_else(PoisonError::into_inner)
    }

    /// Whether a refresh of the account is due (and marks it started).
    fn refresh_due(&self) -> bool {
        let mut last = self.refreshed.lock().unwrap_or_else(PoisonError::into_inner);
        if last.is_some_and(|at| at.elapsed() < REFRESH_EVERY) {
            return false;
        }
        *last = Some(Instant::now());
        true
    }
}

/// A fresh verifier (32 random bytes, base64url) and its challenge (base64url SHA-256).
fn verifier() -> ApiResult<(String, String)> {
    let mut bytes = [0u8; 32];
    getrandom::fill(&mut bytes).map_err(|e| ApiErr::internal(format!("No randomness for signing in: {e}")))?;
    let verifier = URL_SAFE_NO_PAD.encode(bytes);
    let challenge = URL_SAFE_NO_PAD.encode(Sha256::digest(verifier.as_bytes()));
    Ok((verifier, challenge))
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

/// Waits between tries of a listing change: 30 s, 1 min, 2 min, … up to an hour.
fn backoff_ms(attempts: u32) -> i64 {
    (30_000_i64 << attempts.min(7)).min(MAX_BACKOFF_MS)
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
        {
            match self.db.call(|c| db::sign_out(c)).await {
                Ok(()) => self.emit(Event::AccountChanged),
                Err(e) => tracing::warn!("signing out: {e}"),
            }
        }
        r
    }

    /// `GET /api/account`: what this computer knows, at once. Signed in, the account is looked up again in the
    /// background (at most once a minute) and `AccountChanged` follows when it changed; the page never waits on the
    /// account service. A lookup that lands after a newer save (an upload, an edit) is dropped.
    pub async fn account(self: &AppRef) -> ApiResult<Account> {
        let (row, pending) = self.db.call(|c| Ok((db::account(c)?, db::pending_listings(c)?))).await?;
        if let Some(token) = row.token.clone()
            && self.auth.refresh_due()
        {
            let (app, known) = (AppRef::clone(self), row.me.clone());
            tokio::spawn(async move {
                match app.checked(app.share.me(&token).await).await {
                    Ok(me) if known.as_ref() != Some(&me) => {
                        if app.db.call(move |c| db::refresh_me(c, known.as_ref(), &me)).await.unwrap_or(false) {
                            app.emit(Event::AccountChanged);
                        }
                    }
                    Ok(_) => {}
                    Err(e) => tracing::warn!("looking up the account: {e}"),
                }
            });
        }
        Ok(Account {
            signed_in: row.token.is_some(),
            me: row.token.as_ref().and(row.me),
            skipped: row.skipped,
            local: row.local,
            profile_offer: row.profile_offer,
            pending_listings: pending,
        })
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

    /// Keeps `bytes` (PNG, JPEG or WebP, checked by content and stripped of its metadata: location, camera,
    /// comments) as the photo of the profile on this computer, in place of the last one. Signed in without such a
    /// profile yet, it is made from the online account's words first.
    pub async fn put_local_photo(&self, bytes: &[u8]) -> ApiResult<LocalProfile> {
        if bytes.len() > MAX_PHOTO_BYTES {
            return Err(ApiErr::new(StatusCode::PAYLOAD_TOO_LARGE, PHOTO_TOO_BIG));
        }
        let clean = photo::strip(bytes).ok_or_else(|| ApiErr::bad(NOT_A_PHOTO))?;
        let row = self.db.call(|c| db::account(c)).await?;
        if row.local.is_none() {
            let me = row.me.ok_or_else(|| ApiErr::bad("Make your profile first, then add a photo."))?;
            let made = LocalProfile { name: me.name, school: me.school, major: me.major, picture: String::new() };
            self.db.call(move |c| db::set_local(c, &made)).await?;
        }
        let dir = self.photo_dir();
        tokio::fs::create_dir_all(&dir).await?;
        let part = dir.join(format!("photo.{}.part", clean.ext));
        tokio::fs::write(&part, &clean.bytes).await?;
        tokio::fs::rename(&part, dir.join(format!("photo.{}", clean.ext))).await?;
        for (other, _) in photo::KINDS.iter().filter(|(e, _)| *e != clean.ext) {
            remove_if_there(&dir.join(format!("photo.{other}"))).await?;
        }
        let ext = clean.ext;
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
        let (ext, mime) = photo::KINDS.into_iter().find(|(e, _)| *e == ext).ok_or_else(missing)?;
        let bytes = tokio::fs::read(self.photo_dir().join(format!("photo.{ext}"))).await.map_err(|_| missing())?;
        Ok((bytes, mime))
    }

    /// Takes the photo away (the face goes back to initials); nothing to take is fine.
    pub async fn delete_local_photo(&self) -> ApiResult<Option<LocalProfile>> {
        for (ext, _) in photo::KINDS {
            remove_if_there(&self.photo_dir().join(format!("photo.{ext}"))).await?;
        }
        self.db
            .call(|c| {
                db::set_photo(c, None)?;
                Ok(db::account(c)?.local)
            })
            .await
    }

    // ───────────────────────────── signing in ─────────────────────────────

    /// Starts a sign-in (forgetting one already waiting) and waits for it in the background.
    pub async fn auth_start(self: &AppRef) -> ApiResult<AuthStart> {
        self.auth_cancel();
        let (verifier, challenge) = verifier()?;
        let d = self.share.start_device(&challenge).await?;
        let start = AuthStart { code: d.code, url: d.verify_url, expires_at: d.expires_at };
        let cancel = self.shutdown.child_token();
        {
            let mut s = self.auth.lock();
            s.waiting = Some(Waiting { start: start.clone(), cancel: cancel.clone() });
            s.status = SignInStatus { state: SignInState::Waiting, start: Some(start.clone()), message: String::new() };
        }
        self.emit(Event::AccountChanged);
        let app = AppRef::clone(self);
        let interval = Duration::from_secs(d.interval.clamp(1, 30));
        tokio::spawn(async move { app.wait_for_sign_in(d.device, verifier, interval, start.expires_at, cancel).await });
        Ok(start)
    }

    /// Where the sign-in started here stands.
    pub fn auth_status(&self) -> SignInStatus {
        self.auth.lock().status.clone()
    }

    /// Stops waiting for the sign-in started here (the code stops working once it expires).
    pub fn auth_cancel(&self) {
        let mut s = self.auth.lock();
        if let Some(w) = s.waiting.take() {
            w.cancel.cancel();
        }
        if s.status.state == SignInState::Waiting {
            s.status = SignInStatus::default();
        }
    }

    /// Settles the waiting sign-in `start`, unless another took its place.
    fn settle(&self, start: &AuthStart, state: SignInState, message: String) {
        let mut s = self.auth.lock();
        if s.waiting.as_ref().is_some_and(|w| w.start == *start) {
            s.waiting = None;
            s.status = SignInStatus { state, start: None, message };
        }
        drop(s);
        self.emit(Event::AccountChanged);
    }

    async fn wait_for_sign_in(
        self: AppRef,
        device: String,
        verifier: String,
        interval: Duration,
        expires_at: Ms,
        cancel: CancellationToken,
    ) {
        let Some(start) = self.auth.lock().waiting.as_ref().map(|w| w.start.clone()) else { return };
        let mut wait = interval;
        loop {
            tokio::select! {
                () = cancel.cancelled() => return,
                () = tokio::time::sleep(wait) => {}
            }
            if now_ms() > expires_at {
                return self.settle(
                    &start,
                    SignInState::Expired,
                    "The code ran out. Start again for a new one.".into(),
                );
            }
            match self.share.poll_device(&device, &verifier).await {
                Ok(None) => wait = interval,
                Ok(Some(session)) => {
                    if cancel.is_cancelled() {
                        return;
                    }
                    return match self.finish_sign_in(session).await {
                        Ok(()) => self.settle(&start, SignInState::Done, String::new()),
                        Err(e) => self.settle(&start, SignInState::Failed, e.message),
                    };
                }
                Err(e) if e.status == StatusCode::GONE => {
                    return self.settle(&start, SignInState::Expired, e.message);
                }
                Err(e) if e.status == StatusCode::FORBIDDEN || e.status == StatusCode::BAD_REQUEST => {
                    return self.settle(&start, SignInState::Failed, e.message);
                }
                // Offline for a moment, or asked too often: keep asking, more slowly.
                Err(e) => {
                    tracing::warn!("waiting for sign-in: {e}");
                    wait = (wait * 2).min(Duration::from_secs(30));
                }
            }
        }
    }

    /// Keeps the new session (ending the one this computer had, if any), then lists what should be listed and takes
    /// off what shouldn't be (courses made private or deleted while signed out).
    async fn finish_sign_in(&self, session: Session) -> ApiResult<()> {
        let old = self.db.call(|c| db::account(c)).await?.token;
        let (token, user) = (session.token.clone(), session.user.clone());
        self.db.call(move |c| db::sign_in(c, &token, &user)).await?;
        if let Some(old) = old.filter(|t| *t != session.token)
            && let Err(e) = self.share.sign_out(&old).await
        {
            tracing::warn!("ending the previous session: {e}");
        }
        self.reconcile_listings().await?;
        Ok(())
    }

    /// Revokes the session on the service (when it can be reached) and forgets it here: "Go offline". Everything
    /// keeps working on this computer; listings stay on the profile until changed.
    pub async fn sign_out(&self) -> ApiResult<()> {
        self.auth_cancel();
        let row = self.db.call(|c| db::account(c)).await?;
        if let Some(token) = row.token
            && let Err(e) = self.share.sign_out(&token).await
        {
            tracing::warn!("signing out on the service: {e}");
        }
        self.db.call(|c| db::sign_out(c)).await?;
        self.emit(Event::AccountChanged);
        Ok(())
    }

    /// "Delete my account": the account and everything kept for it on the service go; this computer signs out and
    /// keeps every course and the profile made here.
    pub async fn delete_account(&self) -> ApiResult<()> {
        let token = self.token().await?;
        self.checked(self.share.delete_me(&token).await).await?;
        self.db
            .call(|c| {
                db::sign_out(c)?;
                c.execute("DELETE FROM listing_queue", [])?;
                Ok(())
            })
            .await?;
        self.emit(Event::AccountChanged);
        Ok(())
    }

    pub async fn skip_account(&self) -> ApiResult<()> {
        self.db.call(|c| db::skip_account(c)).await
    }

    /// The answer to "Use your profile from this computer online?". Yes puts its name, school and major and its photo
    /// (already stripped of metadata) on the online profile; either way it isn't asked again.
    pub async fn answer_profile_offer(self: &AppRef, offer: ProfileOffer) -> ApiResult<Account> {
        if offer.upload {
            let row = self.db.call(|c| db::account(c)).await?;
            let token = row.token.ok_or_else(signed_out)?;
            if let Some(local) = &row.local {
                let some = |s: &str| (!s.trim().is_empty()).then(|| s.trim().to_owned());
                let patch = MePatch {
                    name: some(&local.name),
                    school: some(&local.school),
                    major: some(&local.major),
                    findable: None,
                };
                let mut me = self.checked(self.share.patch_me(&token, &patch).await).await?;
                if row.photo.is_some() {
                    let (bytes, mime) = self.local_photo().await?;
                    me = self.checked(self.share.put_photo(&token, bytes, mime).await).await?;
                }
                self.db.call(move |c| db::set_me(c, &me)).await?;
            }
        }
        self.db.call(|c| db::answer_profile_offer(c)).await?;
        self.emit(Event::AccountChanged);
        self.account().await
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

    /// Asks by email; the answer is the same whether or not anyone has the address.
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

    pub async fn create_invite(&self) -> ApiResult<Invite> {
        let token = self.token().await?;
        self.checked(self.share.create_invite(&token).await).await
    }

    pub async fn cancel_invite(&self, id: String) -> ApiResult<Friends> {
        let token = self.token().await?;
        self.checked(self.share.cancel_invite(&token, &id).await).await
    }

    pub async fn redeem_invite(&self, body: RedeemInvite) -> ApiResult<Friends> {
        let token = self.token().await?;
        self.checked(self.share.redeem_invite(&token, body.code.trim()).await).await
    }

    pub async fn block(&self, body: BlockPerson) -> ApiResult<Friends> {
        let token = self.token().await?;
        self.checked(self.share.block(&token, &body.user_id).await).await
    }

    pub async fn unblock(&self, user_id: String) -> ApiResult<Friends> {
        let token = self.token().await?;
        self.checked(self.share.unblock(&token, &user_id).await).await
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

    /// Sends the course's link to each friend with a note only they see. It publishes only with the choices the
    /// learner saw (`body.publish`); a course never published is refused without them, and a published one goes as
    /// last published.
    pub async fn send_course(&self, course_id: String, body: SendCourse) -> ApiResult<SentCourse> {
        let to: Vec<String> = body.to.iter().map(|t| t.trim().to_owned()).filter(|t| !t.is_empty()).collect();
        if to.is_empty() {
            return Err(ApiErr::bad("Pick at least one friend to send it to."));
        }
        let token = self.token().await?;
        let id = course_id.clone();
        let course = self.db.call(move |c| db::course(c, &id)).await?;
        match (course.share, body.publish) {
            (_, Some(options)) => {
                self.publish(course_id.clone(), options).await?;
            }
            (None, None) => {
                return Err(ApiErr::new(
                    StatusCode::CONFLICT,
                    "This course isn't published yet. Choose what to share, then send it.",
                ));
            }
            (Some(_), None) => {}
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

    /// Queues the course's listing to be brought up to date (`Put`) or taken off (`Delete`) in the background. Nothing
    /// for a course that isn't published.
    pub async fn queue_listing(&self, course_id: &str, action: ListingAction) -> ApiResult<()> {
        let id = course_id.to_owned();
        let queued = self
            .db
            .call(move |c| {
                let Some(share) = db::course(c, &id)?.share else { return Ok(false) };
                db::queue_listing(c, &share.share_id, &id, action)?;
                Ok(true)
            })
            .await?;
        if queued {
            self.auth.listings.notify_one();
        }
        Ok(())
    }

    /// Takes a published course off the profile before it goes private, unpublished or deleted. Signed in, it
    /// happens now and fails closed: if the service can't be reached, the error says so and the caller changes
    /// nothing. Signed out, it is queued for the next sign-in.
    pub async fn unlist_first(&self, course: &Course) -> ApiResult<()> {
        let Some(share) = &course.share else { return Ok(()) };
        let (share_id, course_id) = (share.share_id.clone(), course.id.clone());
        let Some(token) = self.db.call(|c| db::account(c)).await?.token else {
            if course.visibility != Visibility::Private {
                self.db.call(move |c| db::queue_listing(c, &share_id, &course_id, ListingAction::Delete)).await?;
            }
            return Ok(());
        };
        let r = self.share.delete_listing(&token, &share.share_id).await;
        self.checked(r).await.map_err(|e| {
            ApiErr::new(
                e.status,
                format!("Couldn't take it off your profile first, so nothing was changed. {}", e.message),
            )
        })?;
        self.db.call(move |c| db::unqueue_listing(c, &share_id)).await
    }

    /// "Remove from profile" on a listing: a course here goes to Only me (failing closed); one from another computer
    /// is taken off directly.
    pub async fn remove_from_profile(&self, share_id: String) -> ApiResult<()> {
        let sid = share_id.clone();
        let here = self
            .db
            .call(move |c| {
                Ok(db::courses(c)?.into_iter().find(|x| x.share.as_ref().is_some_and(|s| s.share_id == sid)))
            })
            .await?;
        if let Some(course) = here {
            let patch = CoursePatch { visibility: Some(Visibility::Private), ..CoursePatch::default() };
            self.patch_course(course.id, patch).await?;
            return Ok(());
        }
        let token = self.token().await?;
        self.checked(self.share.delete_listing(&token, &share_id).await).await
    }

    /// After signing in: every published course's listing is brought in line with its visibility (private ones taken
    /// off, in case they were listed before going private while signed out), and everything waiting is tried now.
    async fn reconcile_listings(&self) -> ApiResult<()> {
        self.db
            .call(|c| {
                for course in db::courses(c)? {
                    let Some(share) = &course.share else { continue };
                    let action = if course.visibility == Visibility::Private {
                        ListingAction::Delete
                    } else {
                        ListingAction::Put
                    };
                    db::queue_listing(c, &share.share_id, &course.id, action)?;
                }
                db::retry_listings_now(c)
            })
            .await?;
        self.auth.listings.notify_one();
        Ok(())
    }

    /// Tries one queued change. `Put` lists the course as it is now (a course gone private or unpublished since is
    /// taken off instead).
    async fn sync_one(&self, token: &str, q: &QueuedListing) -> ApiResult<()> {
        if q.action == ListingAction::Put {
            let id = q.course_id.clone();
            let now = self
                .db
                .call(move |c| {
                    let course = match db::course(c, &id) {
                        Ok(course) => course,
                        Err(e) if e.status == StatusCode::NOT_FOUND => return Ok(None),
                        Err(e) => return Err(e),
                    };
                    Ok(Some((course, db::share_secret(c, &id)?, db::units(c, &id)?.len())))
                })
                .await?;
            if let Some((course, Some((share_token, _)), units)) = now
                && course.visibility != Visibility::Private
                && course.share.as_ref().is_some_and(|s| s.share_id == q.share_id)
            {
                let listing = Listing {
                    code: course_code(&course.subject),
                    title: course.title,
                    units: u32::try_from(units).unwrap_or(u32::MAX),
                    visibility: course.visibility,
                };
                return self.share.put_listing(token, &q.share_id, &share_token, &listing).await;
            }
        }
        self.share.delete_listing(token, &q.share_id).await
    }

    /// Works through the queue once: what is due, while signed in. Answers whether anything was done or failed.
    pub async fn drain_listings(&self) -> ApiResult<bool> {
        let Some(token) = self.db.call(|c| db::account(c)).await?.token else { return Ok(false) };
        let due = self.db.call(|c| db::due_listings(c, now_ms())).await?;
        for q in &due {
            match self.checked(self.sync_one(&token, q).await).await {
                Ok(()) => {
                    let done = q.clone();
                    self.db.call(move |c| db::listing_done(c, &done)).await?;
                }
                Err(e) if e.status == StatusCode::UNAUTHORIZED => break,
                Err(e) => {
                    tracing::warn!("profile listing of {}: {}", q.course_id, e.message);
                    let (sid, next) = (q.share_id.clone(), now_ms() + backoff_ms(q.attempts));
                    self.db.call(move |c| db::listing_failed(c, &sid, &e.message, next)).await?;
                }
            }
        }
        Ok(!due.is_empty())
    }
}

/// The background task behind the listing queue: nudged by every queued change, and looking again every minute.
pub async fn run_listings(app: AppRef) {
    loop {
        match app.drain_listings().await {
            Ok(true) => app.emit(Event::AccountChanged),
            Ok(false) => {}
            Err(e) => tracing::warn!("profile listings: {e}"),
        }
        tokio::select! {
            () = app.shutdown.cancelled() => return,
            () = app.auth.listings.notified() => {}
            () = tokio::time::sleep(QUEUE_TICK) => {}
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
