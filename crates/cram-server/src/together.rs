//! Studying together, directly between two CRAM servers on the same Wi-Fi or tailnet: a study room (a shared timer,
//! each other's progress, a chat strip) and a quiz duel (the same five multiple-choice questions, graded by choice
//! index on the host).
//!
//! The host's server opens a second listener only while it hosts (`CRAM_ROOM_PORT`, default 7400), on the addresses
//! the host picks, serving only the room's routes (`wire::router`); the main API keeps answering this computer alone.
//! The room lives in the host's memory. A guest's server joins it, forwards its browser's actions, and reads the
//! room's event stream, relaying each new view to its own browser as `Event::TogetherChanged`. Browsers only ever talk
//! to their own server.

mod room;
mod wire;

use std::net::{IpAddr, Ipv4Addr, SocketAddr};
use std::sync::{Arc, Mutex};
use std::time::Duration;

use axum::http::StatusCode;
use contract::*;
use serde::Serialize;
use tokio::sync::{broadcast, watch};
use tokio_util::sync::CancellationToken;

use self::room::{DuelItem, NewMember, Refusal, Rng, RoomState};
use crate::app::{App, new_id, now_ms};
use crate::db;
use crate::error::{ApiErr, ApiResult};

/// The room listener's port unless `CRAM_ROOM_PORT` says otherwise.
pub const DEFAULT_ROOM_PORT: u16 = 7400;
pub const PORT_VAR: &str = "CRAM_ROOM_PORT";
/// `1` lets a room listen on 127.0.0.1, for trying two servers on one computer.
pub const LOOPBACK_VAR: &str = "CRAM_ROOM_LOOPBACK";
/// A room with nothing happening closes after this long.
pub const IDLE: Duration = Duration::from_secs(2 * 60 * 60);
/// A guest stops trying to reach a host that has been gone this long.
const GIVE_UP_MS: Ms = 5 * 60_000;
/// No byte from the host for this long (it sends a keep-alive every 15 s): the connection is dead.
const SILENCE: Duration = Duration::from_secs(45);
const REQUEST_TIMEOUT: Duration = Duration::from_secs(10);

#[derive(Debug, Clone)]
pub struct TogetherConfig {
    /// 0 picks a free port (tests).
    pub port: u16,
    pub allow_loopback: bool,
    pub idle: Duration,
}

impl Default for TogetherConfig {
    fn default() -> TogetherConfig {
        TogetherConfig { port: DEFAULT_ROOM_PORT, allow_loopback: false, idle: IDLE }
    }
}

impl TogetherConfig {
    /// `CRAM_ROOM_PORT` and `CRAM_ROOM_LOOPBACK`.
    pub fn from_env() -> TogetherConfig {
        let port = std::env::var(PORT_VAR).ok().and_then(|p| p.trim().parse().ok()).unwrap_or(DEFAULT_ROOM_PORT);
        let allow_loopback = std::env::var(LOOPBACK_VAR).is_ok_and(|v| v.trim() == "1");
        TogetherConfig { port, allow_loopback, ..TogetherConfig::default() }
    }
}

/// This computer's part in a room: none, hosting one, or in someone else's.
pub struct Together {
    config: TogetherConfig,
    part: Mutex<Part>,
    http: reqwest::Client,
}

enum Part {
    Out,
    Host(Arc<Hosted>),
    Guest(Arc<Guest>),
}

impl Default for Together {
    fn default() -> Together {
        Together::new(TogetherConfig::default())
    }
}

/// A room this computer hosts.
pub struct Hosted {
    room: Mutex<RoomState>,
    host: Id,
    invite: RoomInvite,
    /// Bumped on every change; each member's event stream watches it.
    changed: watch::Sender<u64>,
    /// Closes the listener.
    stop: CancellationToken,
    events: broadcast::Sender<Event>,
}

impl Hosted {
    fn state(&self) -> TogetherState {
        let s = self.room.lock().expect("room");
        TogetherState {
            role: RoomRole::Host,
            room: Some(s.view(&self.host, now_ms())),
            invite: Some(self.invite.clone()),
            notice: if s.ended() { "The room has ended.".into() } else { String::new() },
        }
    }

    /// Tells every member's stream and this computer's browser.
    fn notify(&self) {
        self.changed.send_modify(|v| *v = v.wrapping_add(1));
        let _ = self.events.send(Event::TogetherChanged { together: self.state() });
    }

    fn apply<T>(&self, f: impl FnOnce(&mut RoomState) -> Result<T, Refusal>) -> ApiResult<T> {
        let out = f(&mut self.room.lock().expect("room"))?;
        self.notify();
        Ok(out)
    }

    fn ended(&self) -> bool {
        self.room.lock().expect("room").ended()
    }

    /// Everyone hears it has ended; a moment later the listener closes.
    fn end(&self) {
        self.room.lock().expect("room").end();
        self.notify();
        let stop = self.stop.clone();
        tokio::spawn(async move {
            tokio::time::sleep(Duration::from_millis(300)).await;
            stop.cancel();
        });
    }
}

/// Someone else's room this computer is in.
struct Guest {
    /// `host:port` as typed.
    addr: String,
    code: String,
    token: String,
    view: Mutex<Option<RoomView>>,
    notice: Mutex<String>,
    over: std::sync::atomic::AtomicBool,
    stop: CancellationToken,
    events: broadcast::Sender<Event>,
}

impl Guest {
    fn state(&self) -> TogetherState {
        TogetherState {
            role: RoomRole::Guest,
            room: self.view.lock().expect("view").clone(),
            invite: None,
            notice: self.notice.lock().expect("notice").clone(),
        }
    }

    fn emit(&self) {
        let _ = self.events.send(Event::TogetherChanged { together: self.state() });
    }

    fn over(&self) -> bool {
        self.over.load(std::sync::atomic::Ordering::Relaxed)
    }

    /// Changes the notice; whether it changed.
    fn set_notice(&self, notice: &str) -> bool {
        let mut n = self.notice.lock().expect("notice");
        if *n == notice {
            return false;
        }
        notice.clone_into(&mut n);
        true
    }

    /// Nothing more will come from the room: shown as ended until the learner closes it.
    fn finish(&self, notice: &str) {
        self.over.store(true, std::sync::atomic::Ordering::Relaxed);
        if let Some(v) = self.view.lock().expect("view").as_mut() {
            v.ended = true;
        }
        self.set_notice(notice);
        self.emit();
        self.stop.cancel();
    }

    fn url(&self, path: &str) -> String {
        format!("http://{}{path}", self.addr)
    }

    async fn post(&self, http: &reqwest::Client, path: &str, body: &impl Serialize) -> ApiResult<()> {
        let res = http
            .post(self.url(path))
            .header(wire::CODE_HEADER, &self.code)
            .header(wire::TOKEN_HEADER, &self.token)
            .timeout(REQUEST_TIMEOUT)
            .json(body)
            .send()
            .await
            .map_err(|e| wire::unreachable(&self.addr, &e))?;
        if res.status().is_success() { Ok(()) } else { Err(wire::refused(res).await) }
    }
}

/// A member's token: 128 random bits.
fn token() -> String {
    let mut b = [0u8; 16];
    getrandom::fill(&mut b).expect("randomness");
    b.iter().map(|x| format!("{x:02x}")).collect()
}

/// A room code: 8 of the 32 letters and digits, 40 random bits.
fn code() -> String {
    let mut b = [0u8; room::CODE_LEN];
    getrandom::fill(&mut b).expect("randomness");
    b.iter().map(|x| room::CODE_ALPHABET[(x & 31) as usize] as char).collect()
}

fn kind(ip: IpAddr) -> AddressKind {
    match ip {
        IpAddr::V4(v4) if v4.octets()[0] == 100 && (v4.octets()[1] & 0xC0) == 64 => AddressKind::Tailscale,
        IpAddr::V4(v4) if v4.is_private() => AddressKind::Lan,
        ip if ip.is_loopback() => AddressKind::Loopback,
        _ => AddressKind::Other,
    }
}

/// The IPv4 addresses `/proc/net/fib_trie` lists as this computer's own (`/32 host LOCAL`).
fn parse_fib_trie(text: &str) -> Vec<Ipv4Addr> {
    let mut out = Vec::new();
    let mut last: Option<Ipv4Addr> = None;
    for line in text.lines() {
        let t = line.trim();
        if let Some(ip) = t.strip_prefix("|-- ") {
            last = ip.trim().parse().ok();
        } else if t == "/32 host LOCAL"
            && let Some(ip) = last
            && !out.contains(&ip)
        {
            out.push(ip);
        }
    }
    out
}

/// This computer's addresses a friend could reach: the one it would use toward a tailnet and toward the internet
/// first (a connected UDP socket sends nothing), then every other one the kernel lists. Tailscale first, then the
/// local network.
fn find_addresses(allow_loopback: bool) -> Vec<RoomAddress> {
    let mut ips: Vec<IpAddr> = Vec::new();
    for probe in ["100.100.100.100:53", "8.8.8.8:53"] {
        if let Ok(sock) = std::net::UdpSocket::bind("0.0.0.0:0")
            && sock.connect(probe).is_ok()
            && let Ok(a) = sock.local_addr()
        {
            ips.push(a.ip());
        }
    }
    if let Ok(text) = std::fs::read_to_string("/proc/net/fib_trie") {
        ips.extend(parse_fib_trie(&text).into_iter().map(IpAddr::V4));
    }
    if allow_loopback {
        ips.push(IpAddr::V4(Ipv4Addr::LOCALHOST));
    }
    let mut out: Vec<RoomAddress> = Vec::new();
    for ip in ips {
        let usable = match ip {
            IpAddr::V4(v4) => !v4.is_unspecified() && !v4.is_link_local() && !v4.is_broadcast() && !v4.is_multicast(),
            IpAddr::V6(_) => false,
        };
        if !usable || (ip.is_loopback() && !allow_loopback) || out.iter().any(|a| a.ip == ip.to_string()) {
            continue;
        }
        out.push(RoomAddress { ip: ip.to_string(), kind: kind(ip) });
    }
    let rank = |k: AddressKind| match k {
        AddressKind::Tailscale => 0,
        AddressKind::Lan => 1,
        AddressKind::Other => 2,
        AddressKind::Loopback => 3,
    };
    out.sort_by_key(|a| rank(a.kind));
    out
}

/// `host:port` and the code from an invite: `cram-room://host:port/CODE`, or the address and the code in either order.
fn parse_invite(s: &str) -> ApiResult<(String, String)> {
    let bad = || ApiErr::bad("Paste the whole invite: cram-room://address:port/CODE, or the address and the code.");
    let s = s.trim();
    let (addr, code) = if let Some(rest) = s.strip_prefix("cram-room://") {
        let (a, c) = rest.trim_end_matches('/').rsplit_once('/').ok_or_else(bad)?;
        (a.to_owned(), c.to_owned())
    } else {
        let (addrs, rest): (Vec<&str>, Vec<&str>) = s.split_whitespace().partition(|t| t.contains(':'));
        match addrs.as_slice() {
            [a] if !rest.is_empty() => ((*a).to_owned(), rest.concat()),
            _ => return Err(bad()),
        }
    };
    let code = room::normal_code(&code);
    if !room::valid_code(&code) {
        return Err(ApiErr::bad("That code doesn’t look right: it’s 8 letters and digits."));
    }
    let addr_ok = addr.parse::<SocketAddr>().is_ok_and(|a| a.port() > 0)
        || addr.rsplit_once(':').is_some_and(|(host, port)| {
            !host.is_empty()
                && host.chars().all(|c| c.is_ascii_alphanumeric() || c == '.' || c == '-')
                && port.parse::<u16>().is_ok_and(|p| p > 0)
        });
    if !addr_ok {
        return Err(ApiErr::bad("That address doesn’t look right: it’s like 100.101.102.103:7400."));
    }
    Ok((addr, code))
}

/// A view from the host shifted into this computer's clock, so a timer reads the same on both.
fn shift(view: &mut RoomView, delta: Ms) {
    view.at += delta;
    if let Some(t) = view.timer.running_since.as_mut() {
        *t += delta;
    }
    for m in &mut view.chat {
        m.at += delta;
    }
}

/// The name (and a photo anyone can load) others see: the online account's, else the profile made here, else
/// "Friend".
async fn whoami(app: &App) -> (String, String) {
    let Ok(row) = app.db.call(|c| db::account(c)).await else {
        return ("Friend".into(), String::new());
    };
    let online = row.me.as_ref().map(|m| m.name.trim()).filter(|n| !n.is_empty());
    let local = row.local.as_ref().map(|l| l.name.trim()).filter(|n| !n.is_empty());
    let name = online.or(local).unwrap_or("Friend").to_owned();
    let picture = row.me.map(|m| m.picture).filter(|p| p.starts_with("https://")).unwrap_or_default();
    (name, picture)
}

fn first_name(name: &str) -> &str {
    name.split_whitespace().next().unwrap_or(name)
}

impl Together {
    pub fn new(config: TogetherConfig) -> Together {
        let http = reqwest::Client::builder()
            .connect_timeout(Duration::from_secs(5))
            // a room is on this network: never through a proxy
            .no_proxy()
            .build()
            .unwrap_or_default();
        Together { config, part: Mutex::new(Part::Out), http }
    }

    pub fn state(&self) -> TogetherState {
        match &*self.part.lock().expect("part") {
            Part::Out => TogetherState { role: RoomRole::None, room: None, invite: None, notice: String::new() },
            Part::Host(h) => h.state(),
            Part::Guest(g) => g.state(),
        }
    }

    pub fn addresses(&self) -> Vec<RoomAddress> {
        find_addresses(self.config.allow_loopback)
    }

    /// Refuses while in a room that is still going; closes out an ended one.
    fn make_room(&self) -> ApiResult<()> {
        let part = self.part.lock().expect("part");
        let busy = match &*part {
            Part::Out => false,
            Part::Host(h) => !h.ended(),
            Part::Guest(g) => !g.over(),
        };
        if busy { Err(ApiErr::conflict("You’re already in a room. Leave it first.")) } else { Ok(()) }
    }

    fn hosting(&self) -> ApiResult<Arc<Hosted>> {
        match &*self.part.lock().expect("part") {
            Part::Host(h) => Ok(Arc::clone(h)),
            Part::Guest(_) => Err(Refusal::NotHost.into()),
            Part::Out => Err(ApiErr::conflict("You’re not in a room.")),
        }
    }

    fn set(&self, part: Part) {
        let old = std::mem::replace(&mut *self.part.lock().expect("part"), part);
        match old {
            Part::Host(h) => h.stop.cancel(),
            Part::Guest(g) => g.stop.cancel(),
            Part::Out => {}
        }
    }

    /// Opens a room on the course, listening on the chosen addresses.
    pub async fn host(&self, app: &App, b: HostRoom) -> ApiResult<TogetherState> {
        self.make_room()?;
        let cid = b.course_id.clone();
        let course = app.db.call(move |c| db::course(c, &cid)).await?;
        let known = self.addresses();
        let mut ips: Vec<IpAddr> = Vec::new();
        for a in &b.addresses {
            let ip: IpAddr = a.trim().parse().map_err(|_| ApiErr::bad(format!("“{a}” isn’t an address.")))?;
            if !known.iter().any(|k| k.ip == ip.to_string()) {
                return Err(ApiErr::bad(format!("{ip} isn’t one of this computer’s addresses a friend can reach.")));
            }
            if !ips.contains(&ip) {
                ips.push(ip);
            }
        }
        if ips.is_empty() {
            return Err(ApiErr::bad("Pick at least one address for your friend to reach the room on."));
        }

        let mut port = self.config.port;
        let mut listeners = Vec::new();
        for ip in &ips {
            let l = tokio::net::TcpListener::bind((*ip, port)).await.map_err(|e| {
                if e.kind() == std::io::ErrorKind::AddrInUse {
                    ApiErr::conflict(format!("Port {port} is already in use on {ip}. Set {PORT_VAR} to another port."))
                } else {
                    ApiErr::bad(format!("Couldn’t listen on {ip}: {e}"))
                }
            })?;
            port = l.local_addr()?.port();
            listeners.push(l);
        }

        let now = now_ms();
        let secret = code();
        let (name, picture) = whoami(app).await;
        let host = NewMember { id: new_id(), token: token(), name, picture };
        let host_id = host.id.clone();
        let links = ips
            .iter()
            .map(|ip| {
                let addr = SocketAddr::new(*ip, port).to_string();
                RoomLink { kind: kind(*ip), url: format!("cram-room://{addr}/{secret}"), addr }
            })
            .collect();
        let hosted = Arc::new(Hosted {
            room: Mutex::new(RoomState::new(secret.clone(), course.id, course.title, host, now)),
            host: host_id,
            invite: RoomInvite { code: secret, port, links },
            changed: watch::channel(0).0,
            stop: app.shutdown.child_token(),
            events: app.events.clone(),
        });
        for l in listeners {
            let app = wire::router(Arc::clone(&hosted)).into_make_service_with_connect_info::<SocketAddr>();
            let stop = hosted.stop.clone();
            tokio::spawn(async move {
                if let Err(e) = axum::serve(l, app).with_graceful_shutdown(stop.cancelled_owned()).await {
                    tracing::warn!("room listener: {e}");
                }
            });
        }
        self.watch_idle(&hosted);
        tracing::info!(
            "room open on port {port} ({})",
            ips.iter().map(IpAddr::to_string).collect::<Vec<_>>().join(", ")
        );
        self.set(Part::Host(Arc::clone(&hosted)));
        hosted.notify();
        Ok(hosted.state())
    }

    /// Ends the room once nothing has happened in it for the idle time.
    fn watch_idle(&self, hosted: &Arc<Hosted>) {
        let idle = self.config.idle;
        let tick = (idle / 4).clamp(Duration::from_millis(10), Duration::from_secs(60));
        let h = Arc::clone(hosted);
        tokio::spawn(async move {
            loop {
                tokio::select! {
                    _ = h.stop.cancelled() => return,
                    _ = tokio::time::sleep(tick) => {}
                }
                let quiet = now_ms() - h.room.lock().expect("room").idle_since();
                if quiet >= i64::try_from(idle.as_millis()).unwrap_or(i64::MAX) {
                    tracing::info!("room closed after {} minutes with nothing happening", idle.as_secs() / 60);
                    h.end();
                    return;
                }
            }
        });
    }

    /// Joins the room in the invite, through the host's room listener.
    pub async fn join(&self, app: &App, b: JoinRoom) -> ApiResult<TogetherState> {
        self.make_room()?;
        let (addr, code) = parse_invite(&b.invite)?;
        let (name, picture) = whoami(app).await;
        let res = self
            .http
            .post(format!("http://{addr}/room/join"))
            .header(wire::CODE_HEADER, &code)
            .timeout(REQUEST_TIMEOUT)
            .json(&wire::Hello { name, picture })
            .send()
            .await
            .map_err(|e| wire::unreachable(&addr, &e))?;
        if !res.status().is_success() {
            return Err(wire::refused(res).await);
        }
        let welcome: wire::Welcome = res
            .json()
            .await
            .map_err(|_| ApiErr::new(StatusCode::BAD_GATEWAY, "That address answered, but not like a CRAM room."))?;
        let mut view = welcome.room;
        let delta = now_ms() - view.at;
        shift(&mut view, delta);
        let guest = Arc::new(Guest {
            addr,
            code,
            token: welcome.token,
            view: Mutex::new(Some(view)),
            notice: Mutex::new(String::new()),
            over: Default::default(),
            stop: app.shutdown.child_token(),
            events: app.events.clone(),
        });
        self.set(Part::Guest(Arc::clone(&guest)));
        tokio::spawn(relay(Arc::clone(&guest), self.http.clone(), welcome.member));
        guest.emit();
        Ok(guest.state())
    }

    /// The host ends the room; a guest leaves it. Either way this computer is out.
    pub async fn leave(&self, app: &App) -> ApiResult<TogetherState> {
        let part = std::mem::replace(&mut *self.part.lock().expect("part"), Part::Out);
        match part {
            Part::Out => {}
            Part::Host(h) => {
                if !h.ended() {
                    h.end();
                }
            }
            Part::Guest(g) => {
                if !g.over() {
                    // best effort: the host also notices the stream close
                    let _ = g.post(&self.http, "/room/leave", &()).await;
                }
                g.stop.cancel();
            }
        }
        let state = self.state();
        app.emit(Event::TogetherChanged { together: state.clone() });
        Ok(state)
    }

    pub async fn progress(&self, b: RoomProgress) -> ApiResult<()> {
        let guest = match &*self.part.lock().expect("part") {
            Part::Host(h) => return h.apply(|s| s.progress(&h.host, &b, now_ms())),
            Part::Guest(g) => Arc::clone(g),
            Part::Out => return Err(ApiErr::conflict("You’re not in a room.")),
        };
        guest.post(&self.http, "/room/progress", &b).await
    }

    pub async fn say(&self, b: RoomSay) -> ApiResult<()> {
        let guest = match &*self.part.lock().expect("part") {
            Part::Host(h) => return h.apply(|s| s.say(&h.host, &b.text, new_id(), now_ms())),
            Part::Guest(g) => Arc::clone(g),
            Part::Out => return Err(ApiErr::conflict("You’re not in a room.")),
        };
        guest.post(&self.http, "/room/chat", &b).await
    }

    pub async fn answer(&self, b: DuelAnswer) -> ApiResult<()> {
        let guest = match &*self.part.lock().expect("part") {
            Part::Host(h) => return h.apply(|s| s.answer(&h.host, &b, now_ms())),
            Part::Guest(g) => Arc::clone(g),
            Part::Out => return Err(ApiErr::conflict("You’re not in a room.")),
        };
        guest.post(&self.http, "/room/duel/answer", &b).await
    }

    pub fn timer(&self, b: RoomTimerChange) -> ApiResult<TogetherState> {
        let h = self.hosting()?;
        h.apply(|s| s.change_timer(&h.host, &b, now_ms()))?;
        Ok(h.state())
    }

    /// Five questions from one of the course's quizzes, or from the host's cards.
    pub async fn duel(&self, app: &App, b: StartDuel) -> ApiResult<TogetherState> {
        let h = self.hosting()?;
        let host_name = {
            let s = h.room.lock().expect("room");
            let v = s.view(&h.host, now_ms());
            v.members.first().map(|m| first_name(&m.name).to_owned()).unwrap_or_default()
        };
        let mut rng = Rng::fresh();
        let (title, pool): (String, Vec<DuelItem>) = match b.quiz_id {
            Some(qid) => {
                let quiz = app.db.call(move |c| db::quiz(c, &qid)).await?;
                if quiz.course_id != b.course_id {
                    return Err(ApiErr::not_found("Quiz"));
                }
                let pool = room::quiz_pool(&quiz.questions);
                if pool.len() < room::DUEL_SIZE {
                    let n = pool.len();
                    return Err(ApiErr::bad(format!(
                        "“{}” has {} multiple-choice question{}; a duel needs {}. Pick another quiz, or five from your cards.",
                        quiz.title,
                        if n == 0 { "no".to_owned() } else { n.to_string() },
                        if n == 1 { "" } else { "s" },
                        room::DUEL_SIZE
                    )));
                }
                (quiz.title, pool)
            }
            None => {
                let cid = b.course_id.clone();
                let cards = app.db.call(move |c| db::cards(c, &cid)).await?;
                let pool = room::card_pool(&cards, &mut rng).ok_or_else(|| {
                    ApiErr::bad(
                        "Your cards here don’t make five multiple-choice questions yet: it takes five question-and-answer \
                         cards with short, different answers. Pick a quiz instead.",
                    )
                })?;
                let whose = if host_name.is_empty() || host_name == "Friend" {
                    "my".to_owned()
                } else {
                    format!("{host_name}’s")
                };
                (format!("Five from {whose} cards"), pool)
            }
        };
        h.apply(|s| s.start_duel(&h.host, title, pool, &mut rng, now_ms()))?;
        Ok(h.state())
    }

    pub fn rematch(&self) -> ApiResult<TogetherState> {
        let h = self.hosting()?;
        h.apply(|s| s.rematch(&h.host, &mut Rng::fresh(), now_ms()))?;
        Ok(h.state())
    }
}

/// The guest's side of the room's event stream: each view, shifted into this computer's clock, goes to the browser.
/// A dropped connection is retried with backoff; a host that answers "gone" (or stays unreachable) ends it.
async fn relay(guest: Arc<Guest>, http: reqwest::Client, me: Id) {
    let mut failing_since: Option<Ms> = None;
    let mut delay = Duration::from_millis(500);
    loop {
        let req = http
            .get(guest.url("/room/events"))
            .header(wire::CODE_HEADER, &guest.code)
            .header(wire::TOKEN_HEADER, &guest.token)
            .send();
        let res = tokio::select! {
            _ = guest.stop.cancelled() => return,
            r = req => r,
        };
        match res {
            Ok(r) if r.status().is_success() => {
                failing_since = None;
                delay = Duration::from_millis(500);
                if guest.set_notice("") {
                    guest.emit();
                }
                if read(&guest, r, &me).await {
                    return;
                }
            }
            Ok(r) if matches!(r.status().as_u16(), 401 | 403 | 404 | 410) => {
                let e = wire::refused(r).await;
                guest.finish(&e.message);
                return;
            }
            Ok(_) | Err(_) => {}
        }
        let now = now_ms();
        if now - *failing_since.get_or_insert(now) > GIVE_UP_MS {
            guest.finish("Lost the room: the host can’t be reached any more.");
            return;
        }
        if guest.set_notice("Can’t reach the host right now. Trying again…") {
            guest.emit();
        }
        tokio::select! {
            _ = guest.stop.cancelled() => return,
            _ = tokio::time::sleep(delay) => {}
        }
        delay = (delay * 2).min(Duration::from_secs(10));
    }
}

/// Reads one connection's events; whether the room is over for this guest.
async fn read(guest: &Guest, mut res: reqwest::Response, me: &str) -> bool {
    let mut buf: Vec<u8> = Vec::new();
    loop {
        let chunk = tokio::select! {
            _ = guest.stop.cancelled() => return true,
            c = tokio::time::timeout(SILENCE, res.chunk()) => c,
        };
        let Ok(Ok(Some(bytes))) = chunk else { return false };
        buf.extend(bytes.iter().filter(|b| **b != b'\r'));
        for data in wire::take_events(&mut buf) {
            let Ok(mut view) = serde_json::from_str::<RoomView>(&data) else { continue };
            let delta = now_ms() - view.at;
            shift(&mut view, delta);
            let ended = view.ended;
            let gone = !view.members.iter().any(|m| m.id == me);
            *guest.view.lock().expect("view") = Some(view);
            if ended {
                guest.finish("The host ended the room.");
                return true;
            }
            if gone {
                guest.finish("You’re no longer in the room.");
                return true;
            }
            guest.emit();
        }
    }
}

#[cfg(test)]
mod tests;
