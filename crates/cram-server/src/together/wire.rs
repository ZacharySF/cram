//! Between two CRAM servers: the host's room listener (only `/room/*`, each request carrying the room code and,
//! after joining, the member's own token) and the guest's side of it (joining, the requests it forwards, and the
//! event stream it reads and relays to its own browser).

use std::convert::Infallible;
use std::net::SocketAddr;
use std::sync::Arc;
use std::time::Duration;

use axum::Json;
use axum::Router;
use axum::extract::{ConnectInfo, DefaultBodyLimit, Request, State};
use axum::http::{HeaderMap, StatusCode, header};
use axum::middleware::Next;
use axum::response::sse::{Event as SseEvent, KeepAlive, Sse};
use axum::response::{IntoResponse, Response};
use axum::routing::{get, post};
use contract::*;
use futures_util::{Stream, StreamExt};
use serde::{Deserialize, Serialize};
use tokio_stream::wrappers::WatchStream;

use super::Hosted;
use super::room::{NewMember, Refusal};
use crate::app::{new_id, now_ms};
use crate::error::{ApiErr, ApiResult};

/// The room code, on every request.
pub const CODE_HEADER: &str = "x-cram-room";
/// The member's token from joining, on every request after.
pub const TOKEN_HEADER: &str = "x-cram-member";

/// `POST /room/join`.
#[derive(Debug, Serialize, Deserialize)]
pub struct Hello {
    pub name: String,
    pub picture: String,
}

/// The answer to joining.
#[derive(Debug, Serialize, Deserialize)]
pub struct Welcome {
    pub member: Id,
    pub token: String,
    pub room: RoomView,
}

impl Refusal {
    fn status(&self) -> StatusCode {
        match self {
            Refusal::WrongCode | Refusal::NotMember => StatusCode::UNAUTHORIZED,
            Refusal::TooMany => StatusCode::TOO_MANY_REQUESTS,
            Refusal::Full => StatusCode::CONFLICT,
            Refusal::Locked | Refusal::NotHost => StatusCode::FORBIDDEN,
            Refusal::Ended => StatusCode::GONE,
            Refusal::Bad(_) => StatusCode::BAD_REQUEST,
        }
    }
}

impl From<Refusal> for ApiErr {
    fn from(r: Refusal) -> ApiErr {
        ApiErr::new(r.status(), r.message())
    }
}

fn header<'a>(h: &'a HeaderMap, name: &str) -> &'a str {
    h.get(name).and_then(|v| v.to_str().ok()).unwrap_or("")
}

/// The room's routes, and nothing else.
pub fn router(room: Arc<Hosted>) -> Router {
    Router::new()
        .route("/room/join", post(join))
        .route("/room/events", get(events))
        .route("/room/progress", post(progress))
        .route("/room/chat", post(chat))
        .route("/room/duel/answer", post(answer))
        .route("/room/leave", post(leave))
        .fallback(|| async { ApiErr::not_found("Room route") })
        .layer(DefaultBodyLimit::max(16 * 1024))
        .layer(axum::middleware::from_fn(no_browsers))
        .with_state(room)
}

/// Only another CRAM server talks to a room. A browser always says where a page came from (`Origin`,
/// `Sec-Fetch-Site`), so any request that does is a web page trying its luck, and is refused unread.
async fn no_browsers(req: Request, next: Next) -> Response {
    let h = req.headers();
    if h.contains_key(header::ORIGIN) || h.contains_key("sec-fetch-site") {
        return ApiErr::new(StatusCode::FORBIDDEN, "Rooms answer CRAM servers only.").into_response();
    }
    next.run(req).await
}

type Peer = ConnectInfo<SocketAddr>;

/// Checks the code and the member's token; the member's id.
fn who(room: &Hosted, peer: SocketAddr, h: &HeaderMap) -> ApiResult<Id> {
    let mut state = room.room.lock().expect("room");
    Ok(state.member(peer.ip(), header(h, CODE_HEADER), header(h, TOKEN_HEADER), now_ms())?)
}

async fn join(
    State(room): State<Arc<Hosted>>,
    ConnectInfo(peer): Peer,
    h: HeaderMap,
    Json(b): Json<Hello>,
) -> ApiResult<Json<Welcome>> {
    let token = super::token();
    let now = now_ms();
    let welcome = {
        let mut state = room.room.lock().expect("room");
        let who = NewMember { id: new_id(), token: token.clone(), name: b.name, picture: b.picture };
        let member = state.join(peer.ip(), header(&h, CODE_HEADER), who, now)?;
        Welcome { room: state.view(&member, now), member, token }
    };
    tracing::info!("room: someone joined ({} in the room)", welcome.room.members.len());
    room.notify();
    Ok(Json(welcome))
}

async fn progress(
    State(room): State<Arc<Hosted>>,
    ConnectInfo(peer): Peer,
    h: HeaderMap,
    Json(b): Json<RoomProgress>,
) -> ApiResult<StatusCode> {
    let id = who(&room, peer, &h)?;
    room.apply(|s| s.progress(&id, &b, now_ms()))?;
    Ok(StatusCode::NO_CONTENT)
}

async fn chat(
    State(room): State<Arc<Hosted>>,
    ConnectInfo(peer): Peer,
    h: HeaderMap,
    Json(b): Json<RoomSay>,
) -> ApiResult<StatusCode> {
    let id = who(&room, peer, &h)?;
    room.apply(|s| s.say(&id, &b.text, new_id(), now_ms()))?;
    Ok(StatusCode::NO_CONTENT)
}

async fn answer(
    State(room): State<Arc<Hosted>>,
    ConnectInfo(peer): Peer,
    h: HeaderMap,
    Json(b): Json<DuelAnswer>,
) -> ApiResult<StatusCode> {
    let id = who(&room, peer, &h)?;
    room.apply(|s| s.answer(&id, &b, now_ms()))?;
    Ok(StatusCode::NO_CONTENT)
}

async fn leave(State(room): State<Arc<Hosted>>, ConnectInfo(peer): Peer, h: HeaderMap) -> ApiResult<StatusCode> {
    let id = who(&room, peer, &h)?;
    room.apply(|s| s.leave(&id, now_ms()))?;
    Ok(StatusCode::NO_CONTENT)
}

/// Marks a member here while their stream is open.
struct Present {
    room: Arc<Hosted>,
    id: Id,
}

impl Drop for Present {
    fn drop(&mut self) {
        let ended = {
            let mut s = self.room.room.lock().expect("room");
            s.connected(&self.id, false);
            s.ended()
        };
        if !ended {
            self.room.notify();
        }
    }
}

/// The member's view, whole, each time anything changes; the last one says `ended` (or they're no longer in it),
/// then the stream ends.
async fn events(
    State(room): State<Arc<Hosted>>,
    ConnectInfo(peer): Peer,
    h: HeaderMap,
) -> ApiResult<Sse<impl Stream<Item = Result<SseEvent, Infallible>>>> {
    let id = who(&room, peer, &h)?;
    room.room.lock().expect("room").connected(&id, true);
    room.notify();
    let present = Arc::new(Present { room: Arc::clone(&room), id: id.clone() });
    let stop = room.stop.clone();
    let changes = WatchStream::new(room.changed.subscribe());
    let views = changes
        .map(move |_| {
            let s = present.room.room.lock().expect("room");
            let gone = !s.is_member(&present.id);
            let view = s.view(&present.id, now_ms());
            (view, gone)
        })
        // stop after the first view that is the last one
        .scan(false, |over, (view, gone)| {
            let out = if *over { None } else { Some(view) };
            *over = *over || gone || out.as_ref().is_some_and(|v| v.ended);
            futures_util::future::ready(out)
        })
        .map(|view| Ok(SseEvent::default().data(serde_json::to_string(&view).unwrap_or_default())));
    Ok(Sse::new(views.take_until(stop.cancelled_owned()))
        .keep_alive(KeepAlive::new().interval(Duration::from_secs(15))))
}

// ───────────────────────────── the guest's side ─────────────────────────────

/// Server-sent events (lines ending `\n`): takes whole events off the front of `buf` and returns each one's data. An
/// event split across reads (even inside a character) waits in `buf` for the rest.
pub fn take_events(buf: &mut Vec<u8>) -> Vec<String> {
    let mut out = Vec::new();
    while let Some(end) = buf.windows(2).position(|w| w == b"\n\n") {
        let block: Vec<u8> = buf.drain(..end + 2).collect();
        let block = String::from_utf8_lossy(&block);
        let data: Vec<&str> =
            block.lines().filter_map(|l| l.strip_prefix("data:")).map(|d| d.strip_prefix(' ').unwrap_or(d)).collect();
        if !data.is_empty() {
            out.push(data.join("\n"));
        }
    }
    out
}

/// What went wrong talking to the host, in the host's words when it answered.
pub async fn refused(res: reqwest::Response) -> ApiErr {
    let status = StatusCode::from_u16(res.status().as_u16()).unwrap_or(StatusCode::BAD_GATEWAY);
    let message =
        res.json::<ApiError>().await.map(|e| e.message).unwrap_or_else(|_| format!("The room answered {status}."));
    ApiErr::new(if status.is_server_error() { StatusCode::BAD_GATEWAY } else { status }, message)
}

pub fn unreachable(addr: &str, e: &reqwest::Error) -> ApiErr {
    tracing::debug!("room at {addr}: {e}");
    ApiErr::new(
        StatusCode::BAD_GATEWAY,
        format!(
            "Couldn’t reach a room at {addr}. Check you’re on the same Wi-Fi or tailnet and the room is still open."
        ),
    )
}
