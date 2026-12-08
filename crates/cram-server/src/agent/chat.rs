//! Chats: one omp session each, driven by a live `omp --mode rpc` process while in use (at most `MAX_LIVE`; the
//! least recently used idle one is closed and resumes later with `--resume`).

use std::collections::HashMap;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex, PoisonError};
use std::time::{Duration, Instant};

use contract::*;
use serde::Deserialize;
use serde_json::{Value, json};
use tokio::sync::mpsc;
use tokio::task::AbortHandle;

use super::prompts::{self, Prompt};
use super::rpc::{Frame, Omp, classify, text_of};
use super::tools::{self, Ctx, args, definitions, role_tools};
use crate::app::{AppRef, clock, new_id, now_ms};
use crate::db::{self, ChatRow};
use crate::error::{ApiErr, ApiResult};

const MAX_LIVE: usize = 3;
const COMMAND_TIMEOUT: Duration = Duration::from_secs(60);

fn lock<T>(m: &Mutex<T>) -> std::sync::MutexGuard<'_, T> {
    m.lock().unwrap_or_else(PoisonError::into_inner)
}

/// A chat with a running process.
pub struct Live {
    chat_id: String,
    course_id: String,
    omp: Arc<Omp>,
    st: Mutex<LiveState>,
    closing: AtomicBool,
}

struct LiveState {
    status: ChatStatus,
    /// Prompts sent whose `prompt_result` has not arrived.
    outstanding: u32,
    last_used: Instant,
    /// omp messageId → the stored message id the deltas stream into.
    streams: HashMap<String, String>,
    /// Open `ask_learner` widgets → host tool call ids.
    asks: HashMap<String, String>,
    /// Built-in tool calls in flight (call id → name, args), for their chat lines.
    tool_starts: HashMap<String, (String, Value)>,
    /// Learner messages and the exact text sent for them (to find their session entries).
    sent: Vec<(String, String)>,
    host_tasks: HashMap<String, AbortHandle>,
}

impl Live {
    pub fn close(&self) {
        self.closing.store(true, Ordering::SeqCst);
        self.omp.close();
    }

    fn status(&self) -> ChatStatus {
        lock(&self.st).status
    }
}

// ───────────────────────────── status and messages ─────────────────────────────

async fn set_status(app: &AppRef, chat_id: &str, status: ChatStatus, error: &str) {
    if let Some(live) = lock(&app.agents.pool).get(chat_id) {
        lock(&live.st).status = status;
    }
    let (id, err) = (chat_id.to_owned(), error.to_owned());
    match app.db.call(move |c| db::set_chat_status(c, &id, status, &err, now_ms())).await {
        Ok(false) => {}
        Ok(true) => app.emit(Event::ChatStatus { chat_id: chat_id.to_owned(), status, error: error.to_owned() }),
        Err(e) => tracing::warn!("chat status: {e}"),
    }
}

async fn store(app: &AppRef, m: ChatMessage) -> ApiResult<ChatMessage> {
    let copy = m.clone();
    app.db.call(move |c| db::insert_message(c, &copy)).await?;
    app.emit(Event::ChatMessage { message: m.clone() });
    Ok(m)
}

fn message(chat_id: &str, author: Author, text: String) -> ChatMessage {
    ChatMessage {
        id: new_id(),
        chat_id: chat_id.to_owned(),
        author,
        text,
        tool: None,
        widget: None,
        at: now_ms(),
        entry_id: String::new(),
    }
}

async fn tool_line(app: &AppRef, chat_id: &str, name: &str, summary: String, ok: bool, text: String) {
    let mut m = message(chat_id, Author::System, text);
    m.tool = Some(ToolNote { name: name.to_owned(), summary, ok });
    if let Err(e) = store(app, m).await {
        tracing::warn!("tool line: {e}");
    }
}

// ───────────────────────────── processes ─────────────────────────────

/// The chat's live process, spawning (or resuming) one if needed.
/// `announce`: report the new process as Ready (callers about to prompt keep their Working status instead).
async fn ensure_live(app: &AppRef, chat_id: &str, announce: bool) -> ApiResult<Arc<Live>> {
    if let Some(live) = lock(&app.agents.pool).get(chat_id).cloned() {
        lock(&live.st).last_used = Instant::now();
        return Ok(live);
    }
    let _guard = app.agents.spawn_lock.lock().await;
    if let Some(live) = lock(&app.agents.pool).get(chat_id).cloned() {
        return Ok(live);
    }
    let info = app.agents.info(app).await;
    if !info.available {
        return Err(ApiErr::unavailable(format!("The agent is unavailable: {}", info.error)));
    }
    let victim = {
        let pool = lock(&app.agents.pool);
        if pool.len() < MAX_LIVE {
            None
        } else {
            let idle = pool
                .values()
                .filter(|l| matches!(l.status(), ChatStatus::Ready | ChatStatus::Error | ChatStatus::Idle))
                .min_by_key(|l| lock(&l.st).last_used)
                .cloned();
            Some(idle.ok_or_else(|| {
                ApiErr::conflict("Three agents are busy right now. Stop one, or wait for one to finish.")
            })?)
        }
    };
    if let Some(v) = victim {
        lock(&app.agents.pool).remove(&v.chat_id);
        v.close();
    }

    let id = chat_id.to_owned();
    let (row, course, units, sources) = app
        .db
        .call(move |c| {
            let row = db::chat(c, &id)?;
            let course = db::course(c, &row.chat.course_id)?;
            let units = db::units(c, &course.id)?;
            let sources = db::sources(c, &course.id)?;
            Ok((row, course, units, sources))
        })
        .await?;
    let chat_units: Vec<&Unit> = row.chat.unit_ids.iter().filter_map(|u| units.iter().find(|x| &x.id == u)).collect();
    let system = prompts::render(Prompt::Chat(row.chat.role), &course, &chat_units, &sources, clock());
    let dir = app.prompts_dir(&course.id);
    tokio::fs::create_dir_all(&dir).await?;
    tokio::fs::create_dir_all(app.chats_dir(&course.id)).await?;
    let file = dir.join(format!("{}.md", row.chat.id));
    tokio::fs::write(&file, system).await?;
    let resume = (!row.session_file.is_empty() && std::path::Path::new(&row.session_file).exists())
        .then_some(row.session_file.as_str());
    let started = async {
        let spec = app.agents.spawn_spec(app, &course, &file, resume, false)?;
        let (omp, rx) = Omp::spawn(spec, app.agents.running()).await?;
        app.agents.track(&omp);
        omp.request("set_host_tools", definitions(role_tools(row.chat.role)), COMMAND_TIMEOUT).await?;
        let state = omp.request("get_state", json!({}), COMMAND_TIMEOUT).await?;
        Ok::<_, String>((omp, rx, state))
    }
    .await;
    let (omp, rx, state) = match started {
        Ok(x) => x,
        Err(e) => {
            set_status(app, chat_id, ChatStatus::Error, &e).await;
            return Err(ApiErr::unavailable(e));
        }
    };
    if let Some(file) = state.get("sessionFile").and_then(Value::as_str) {
        let (id, file) = (chat_id.to_owned(), file.to_owned());
        app.db.call(move |c| db::set_session_file(c, &id, &file)).await?;
    }
    let live = Arc::new(Live {
        chat_id: chat_id.to_owned(),
        course_id: course.id.clone(),
        omp,
        st: Mutex::new(LiveState {
            status: ChatStatus::Ready,
            outstanding: 0,
            last_used: Instant::now(),
            streams: HashMap::new(),
            asks: HashMap::new(),
            tool_starts: HashMap::new(),
            sent: Vec::new(),
            host_tasks: HashMap::new(),
        }),
        closing: AtomicBool::new(false),
    });
    lock(&app.agents.pool).insert(chat_id.to_owned(), Arc::clone(&live));
    tokio::spawn(drive(Arc::clone(app), Arc::clone(&live), rx));
    if announce {
        set_status(app, chat_id, ChatStatus::Ready, "").await;
    }
    Ok(live)
}

/// Sends a prompt (a follow-up while the agent is working). `message_id`: the stored learner message it carries.
async fn deliver(app: &AppRef, live: &Arc<Live>, text: String, message_id: Option<String>) {
    let follow = {
        let mut st = lock(&live.st);
        st.outstanding += 1;
        st.last_used = Instant::now();
        if let Some(id) = message_id {
            st.sent.push((id, text.clone()));
        }
        // Another prompt is in flight: this one waits as a follow-up.
        st.outstanding > 1
    };
    set_status(app, &live.chat_id, ChatStatus::Working, "").await;
    let fields =
        if follow { json!({ "message": text, "streamingBehavior": "followUp" }) } else { json!({ "message": text }) };
    let result = live.omp.request("prompt", fields, COMMAND_TIMEOUT).await;
    let done_locally = match &result {
        Ok(data) => data.get("agentInvoked").and_then(Value::as_bool) == Some(false),
        Err(_) => true,
    };
    if done_locally {
        let idle = {
            let mut st = lock(&live.st);
            st.outstanding = st.outstanding.saturating_sub(1);
            st.outstanding == 0
        };
        match result {
            Err(e) => set_status(app, &live.chat_id, ChatStatus::Error, &e).await,
            Ok(_) if idle => set_status(app, &live.chat_id, ChatStatus::Ready, "").await,
            Ok(_) => {}
        }
    }
}

/// Spawns (if needed) and prompts in the background; failures become the chat's Error status.
fn deliver_later(app: &AppRef, chat_id: &str, text: String, message_id: Option<String>) {
    let app = Arc::clone(app);
    let chat_id = chat_id.to_owned();
    tokio::spawn(async move {
        match ensure_live(&app, &chat_id, false).await {
            Ok(live) => {
                if !lock(&live.st).asks.is_empty() {
                    answer_asks(&app, &live, &text).await;
                } else {
                    deliver(&app, &live, text, message_id).await;
                }
            }
            Err(e) => set_status(&app, &chat_id, ChatStatus::Error, &e.message).await,
        }
    });
}

/// The learner typed in the chat while a widget was open: that text answers it.
async fn answer_asks(app: &AppRef, live: &Arc<Live>, text: &str) {
    let open: Vec<(String, String)> = lock(&live.st).asks.drain().collect();
    let reply = WidgetReply { answer: text.to_owned(), confidence: None, thinking: String::new() };
    for (widget_id, call) in open {
        let id = widget_id.clone();
        let r = reply.clone();
        let updated = app
            .db
            .call(move |c| {
                let mut m = db::message_by_widget(c, &id)?;
                if let Some(w) = m.widget.as_mut() {
                    w.reply = Some(r);
                }
                db::update_message(c, &m)?;
                Ok(m)
            })
            .await;
        if let Ok(m) = updated {
            app.emit(Event::ChatMessage { message: m });
        }
        live.omp.tool_result(&call, &reply_json(&reply), false);
    }
    set_status(app, &live.chat_id, ChatStatus::Working, "").await;
}

fn reply_json(r: &WidgetReply) -> String {
    json!({ "answer": r.answer, "confidence": r.confidence, "thinking": r.thinking }).to_string()
}

/// Reads one process's frames until it exits.
async fn drive(app: AppRef, live: Arc<Live>, mut rx: mpsc::UnboundedReceiver<Value>) {
    while let Some(v) = rx.recv().await {
        match classify(&v) {
            Frame::TextDelta { message_id, delta } => {
                let id = lock(&live.st).streams.entry(message_id).or_insert_with(new_id).clone();
                app.emit(Event::ChatDelta { chat_id: live.chat_id.clone(), message_id: id, delta });
            }
            Frame::AssistantEnd { message_id, text, error } => {
                let id = lock(&live.st).streams.remove(&message_id).unwrap_or_else(new_id);
                if !text.trim().is_empty() {
                    let mut m = message(&live.chat_id, Author::Agent, text);
                    m.id = id;
                    if let Err(e) = store(&app, m).await {
                        tracing::warn!("assistant message: {e}");
                    }
                }
                if let Some(e) = error {
                    tool_line(&app, &live.chat_id, "error", e, false, String::new()).await;
                }
            }
            Frame::ToolCall { id, tool, arguments } => {
                let task = tokio::spawn(host_tool(Arc::clone(&app), Arc::clone(&live), id.clone(), tool, arguments));
                lock(&live.st).host_tasks.insert(id, task.abort_handle());
            }
            Frame::ToolCancel { target } => {
                let asking = {
                    let mut st = lock(&live.st);
                    if let Some(t) = st.host_tasks.remove(&target) {
                        t.abort();
                    }
                    st.asks.retain(|_, call| call != &target);
                    st.status == ChatStatus::Asking && st.asks.is_empty()
                };
                if asking {
                    set_status(&app, &live.chat_id, ChatStatus::Working, "").await;
                }
            }
            Frame::ToolStart { call_id, name, args } => {
                if !tools::GUIDE_TOOLS.contains(&name.as_str()) {
                    lock(&live.st).tool_starts.insert(call_id, (name, args));
                }
            }
            Frame::ToolEnd { call_id, is_error, .. } => {
                let start = lock(&live.st).tool_starts.remove(&call_id);
                if let Some((name, args)) = start {
                    tool_line(&app, &live.chat_id, &name, builtin_summary(&name, &args), !is_error, String::new())
                        .await;
                }
            }
            Frame::PromptResult { status, error, .. } => {
                let idle = {
                    let mut st = lock(&live.st);
                    st.outstanding = st.outstanding.saturating_sub(1);
                    st.outstanding == 0
                };
                if status == "error" {
                    let e = error.unwrap_or_else(|| "The model returned an error.".to_owned());
                    set_status(&app, &live.chat_id, ChatStatus::Error, &e).await;
                } else if idle && live.status() != ChatStatus::Asking {
                    set_status(&app, &live.chat_id, ChatStatus::Ready, "").await;
                }
                if idle {
                    map_entries(&app, &live).await;
                    if status != "error" {
                        // A Builder turn may have made the map: write its priming questions ahead of Start.
                        crate::priming::after_builder_turn(&app, &live.chat_id);
                    }
                }
            }
            Frame::SessionSettled => {
                let settle = {
                    let st = lock(&live.st);
                    st.outstanding == 0 && st.status == ChatStatus::Working
                };
                if settle {
                    set_status(&app, &live.chat_id, ChatStatus::Ready, "").await;
                }
            }
            Frame::Response { success: false, error, .. } => {
                tracing::warn!("omp ({}): {}", live.chat_id, error.unwrap_or_default());
            }
            _ => {}
        }
    }
    // The process is gone.
    for (_, t) in lock(&live.st).host_tasks.drain() {
        t.abort();
    }
    let ours = {
        let mut pool = lock(&app.agents.pool);
        match pool.get(&live.chat_id) {
            Some(l) if Arc::ptr_eq(l, &live) => {
                pool.remove(&live.chat_id);
                true
            }
            _ => false,
        }
    };
    let was = live.status();
    if live.closing.load(Ordering::SeqCst) || !matches!(was, ChatStatus::Working | ChatStatus::Asking) {
        if ours || live.closing.load(Ordering::SeqCst) {
            set_status(&app, &live.chat_id, ChatStatus::Idle, "").await;
        }
    } else {
        let tail = live.omp.stderr_tail();
        let error = format!("The agent stopped unexpectedly. {tail}");
        set_status(&app, &live.chat_id, ChatStatus::Error, error.trim()).await;
    }
}

fn builtin_summary(name: &str, args: &Value) -> String {
    let s = |k: &str| args.get(k).and_then(Value::as_str).unwrap_or("").to_owned();
    match name {
        "read" => {
            let path = s("path");
            let short = path.rsplit('/').next().unwrap_or(&path).to_owned();
            format!("Read {}", if short.is_empty() { "a file".to_owned() } else { short })
        }
        "web_search" => format!("Searched the web for “{}”", s("query")),
        other => format!("Used {other}"),
    }
}

async fn host_tool(app: AppRef, live: Arc<Live>, call_id: String, tool: String, arguments: Value) {
    if tool == "ask_learner" {
        ask(&app, &live, &call_id, arguments).await;
    } else {
        let ctx = Ctx { app: Arc::clone(&app), course_id: live.course_id.clone() };
        let out = tools::run(&ctx, &tool, arguments).await;
        tool_line(&app, &live.chat_id, &tool, out.summary, out.ok, out.link).await;
        live.omp.tool_result(&call_id, &out.text, !out.ok);
    }
    lock(&live.st).host_tasks.remove(&call_id);
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct AskArg {
    kind: WidgetKind,
    prompt: String,
    #[serde(default)]
    choices: Vec<String>,
    #[serde(default)]
    ask_confidence: bool,
    #[serde(default)]
    ask_thinking: bool,
}

async fn ask(app: &AppRef, live: &Arc<Live>, call_id: &str, v: Value) {
    let a: AskArg = match args("ask_learner", v) {
        Ok(a) => a,
        Err(e) => return live.omp.tool_result(call_id, &e, true),
    };
    if a.prompt.trim().is_empty() {
        return live.omp.tool_result(call_id, "The question needs a prompt.", true);
    }
    if a.kind == WidgetKind::Choice && a.choices.len() < 2 {
        return live.omp.tool_result(call_id, "A choice question needs at least two choices.", true);
    }
    let widget = Widget {
        id: new_id(),
        kind: a.kind,
        prompt: a.prompt,
        choices: if a.kind == WidgetKind::Choice { a.choices } else { Vec::new() },
        ask_confidence: a.ask_confidence,
        ask_thinking: a.ask_thinking,
        reply: None,
    };
    let mut m = message(&live.chat_id, Author::Agent, String::new());
    m.widget = Some(widget.clone());
    if let Err(e) = store(app, m).await {
        return live.omp.tool_result(call_id, &format!("Could not show the question: {e}"), true);
    }
    lock(&live.st).asks.insert(widget.id, call_id.to_owned());
    set_status(app, &live.chat_id, ChatStatus::Asking, "").await;
}

/// After a turn: link stored learner/agent messages to their omp session entries (for branching).
async fn map_entries(app: &AppRef, live: &Arc<Live>) {
    let Ok(data) = live.omp.request("get_entries", json!({}), COMMAND_TIMEOUT).await else { return };
    let entries: Vec<(String, String, String)> = data
        .get("entries")
        .and_then(Value::as_array)
        .map(|a| {
            a.iter()
                .filter(|e| e.get("type").and_then(Value::as_str) == Some("message"))
                .filter_map(|e| {
                    let id = e.get("id").and_then(Value::as_str)?.to_owned();
                    let m = e.get("message")?;
                    let role = m.get("role").and_then(Value::as_str)?.to_owned();
                    Some((id, role, text_of(m).trim().to_owned()))
                })
                .collect()
        })
        .unwrap_or_default();
    let sent: HashMap<String, String> = lock(&live.st).sent.iter().cloned().collect();
    let chat_id = live.chat_id.clone();
    let result = app
        .db
        .call(move |c| {
            let messages = db::messages(c, &chat_id)?;
            let used: std::collections::HashSet<&str> =
                messages.iter().map(|m| m.entry_id.as_str()).filter(|e| !e.is_empty()).collect();
            let mut cursor = 0;
            let mut changed = Vec::new();
            for m in messages.iter().filter(|m| m.entry_id.is_empty() && !m.text.trim().is_empty()) {
                let role = match m.author {
                    Author::Learner => "user",
                    Author::Agent => "assistant",
                    Author::System => continue,
                };
                let want = sent.get(&m.id).map(|s| s.trim()).unwrap_or(m.text.trim());
                if let Some(i) = entries[cursor..]
                    .iter()
                    .position(|(id, r, t)| r == role && t == want && !used.contains(id.as_str()))
                {
                    let (id, _, _) = &entries[cursor + i];
                    db::set_entry_id(c, &m.id, id)?;
                    let mut m = m.clone();
                    m.entry_id = id.clone();
                    changed.push(m);
                    cursor += i + 1;
                }
            }
            Ok(changed)
        })
        .await;
    match result {
        Ok(changed) => {
            for m in changed {
                app.emit(Event::ChatMessage { message: m });
            }
        }
        Err(e) => tracing::warn!("mapping entries: {e}"),
    }
}

// ───────────────────────────── the API ─────────────────────────────

fn unit_titles(units: &[Unit], ids: &[Id]) -> Vec<String> {
    ids.iter().filter_map(|id| units.iter().find(|u| &u.id == id)).map(|u| u.title.clone()).collect()
}

fn clip(text: &str, max: usize) -> String {
    let t = text.split_whitespace().collect::<Vec<_>>().join(" ");
    if t.chars().count() <= max { t } else { format!("{}…", t.chars().take(max).collect::<String>().trim_end()) }
}

/// A prompt carrying a shared conversation's transcript (it has no omp session of its own), then the message.
fn with_transcript(history: &[ChatMessage], text: &str) -> String {
    let mut out = String::from(
        "This conversation was shared with the course by another learner and has no session here. \
         Its transcript so far, for context:\n\n<transcript>\n",
    );
    for m in history {
        let who = match m.author {
            Author::Learner => "Learner",
            Author::Agent => "Agent",
            Author::System => "Note",
        };
        let body = match (&m.tool, &m.widget) {
            (Some(t), _) => t.summary.clone(),
            (None, Some(w)) => {
                let reply = w.reply.as_ref().map_or_else(|| "(no answer)".to_owned(), |r| r.answer.clone());
                format!("{}\nQuestion for the learner: {}\nTheir answer: {reply}", m.text, w.prompt)
            }
            (None, None) => m.text.clone(),
        };
        if !body.trim().is_empty() {
            out.push_str(&format!("{who}: {}\n\n", body.trim()));
        }
    }
    out.push_str("</transcript>\n\nContinue from here with me. My message:\n\n");
    out.push_str(text);
    out
}

async fn insert_chat(app: &AppRef, row: ChatRow) -> ApiResult<Chat> {
    let copy = row.clone();
    app.db.call(move |c| db::insert_chat(c, &copy)).await?;
    app.emit(Event::ChatCreated { chat: row.chat.clone() });
    app.emit(Event::GraphChanged { course_id: row.chat.course_id.clone() });
    Ok(row.chat)
}

fn new_row(course_id: &str, title: String, role: ChatRole, unit_ids: Vec<Id>) -> ChatRow {
    let now = now_ms();
    ChatRow {
        chat: Chat {
            id: new_id(),
            course_id: course_id.to_owned(),
            title,
            role,
            unit_ids,
            parent_id: None,
            excerpt: String::new(),
            branch_message_id: None,
            status: ChatStatus::Idle,
            error: String::new(),
            created_at: now,
            updated_at: now,
        },
        session_file: String::new(),
        origin_key: None,
    }
}

async fn require_agent(app: &AppRef) -> ApiResult<()> {
    let info = app.agents.info(app).await;
    if info.available { Ok(()) } else { Err(ApiErr::unavailable(format!("The agent is unavailable: {}", info.error))) }
}

pub async fn create(app: &AppRef, input: NewChat) -> ApiResult<Chat> {
    let cid = input.course_id.clone();
    let units = app
        .db
        .call(move |c| {
            db::course(c, &cid)?;
            db::units(c, &cid)
        })
        .await?;
    for u in &input.unit_ids {
        if !units.iter().any(|x| &x.id == u) {
            return Err(ApiErr::not_found("Unit"));
        }
    }
    if input.role == ChatRole::Tutor && input.unit_ids.is_empty() {
        return Err(ApiErr::bad("A tutor chat teaches a unit: pick one."));
    }
    let titles = unit_titles(&units, &input.unit_ids);
    let title = match input.role {
        ChatRole::Builder => "Building the map".to_owned(),
        ChatRole::Tutor => format!("Learning {}", titles.join(", ")),
        ChatRole::Guide if !input.message.trim().is_empty() => clip(&input.message, 48),
        ChatRole::Guide if !titles.is_empty() => format!("About {}", titles.join(", ")),
        ChatRole::Guide => "Questions".to_owned(),
    };
    let chat = insert_chat(app, new_row(&input.course_id, title, input.role, input.unit_ids.clone())).await?;
    if input.role == ChatRole::Tutor {
        for u in &input.unit_ids {
            app.start_unit(u.clone()).await?;
        }
    }
    if !input.message.trim().is_empty() {
        send(app, &chat.id, input.message).await?;
    } else if input.role == ChatRole::Tutor && app.agents.info(app).await.available {
        set_status(app, &chat.id, ChatStatus::Working, "").await;
        deliver_later(app, &chat.id, "Let's begin this unit.".to_owned(), None);
    }
    Ok(chat)
}

pub async fn build(app: &AppRef, course_id: String, req: BuildRequest) -> ApiResult<Chat> {
    require_agent(app).await?;
    let cid = course_id.clone();
    let (course, sources) = app.db.call(move |c| Ok((db::course(c, &cid)?, db::sources(c, &cid)?))).await?;
    let chat =
        insert_chat(app, new_row(&course_id, "Building the map".to_owned(), ChatRole::Builder, Vec::new())).await?;
    let shown = if req.instructions.trim().is_empty() {
        "Build the map from my sources.".to_owned()
    } else {
        req.instructions.trim().to_owned()
    };
    let mut prompt =
        format!("Build the study map for {} from its sources:\n{}\n", course.title, prompts::source_lines(&sources));
    if !req.instructions.trim().is_empty() {
        prompt.push_str(&format!("\nMy instructions (they override the sources): {}\n", req.instructions.trim()));
    }
    let m = store(app, message(&chat.id, Author::Learner, shown)).await?;
    set_status(app, &chat.id, ChatStatus::Working, "").await;
    deliver_later(app, &chat.id, prompt, Some(m.id));
    Ok(chat)
}

pub async fn send(app: &AppRef, chat_id: &str, text: String) -> ApiResult<()> {
    if text.trim().is_empty() {
        return Err(ApiErr::bad("The message is empty."));
    }
    let id = chat_id.to_owned();
    let (row, history) = app.db.call(move |c| Ok((db::chat(c, &id)?, db::messages(c, &id)?))).await?;
    require_agent(app).await?;
    let m = store(app, message(chat_id, Author::Learner, text.clone())).await?;
    // Working at once (the process may take seconds to start), unless the text answers an open question.
    let live = lock(&app.agents.pool).get(chat_id).cloned();
    let asking = live.as_ref().is_some_and(|l| !lock(&l.st).asks.is_empty());
    if !asking {
        set_status(app, chat_id, ChatStatus::Working, "").await;
    }
    // A shared transcript has no omp session: the first message starts one that knows the conversation.
    let prompt = if row.origin_key.is_some() && row.session_file.is_empty() && live.is_none() {
        with_transcript(&history, &text)
    } else {
        text
    };
    deliver_later(app, chat_id, prompt, Some(m.id));
    Ok(())
}

pub async fn stop(app: &AppRef, chat_id: &str) -> ApiResult<()> {
    let live = lock(&app.agents.pool).get(chat_id).cloned();
    let Some(live) = live else {
        let id = chat_id.to_owned();
        app.db.call(move |c| db::chat(c, &id)).await?;
        return Ok(());
    };
    live.omp.request("abort", json!({}), COMMAND_TIMEOUT).await.map_err(ApiErr::internal)?;
    {
        let mut st = lock(&live.st);
        st.outstanding = 0;
        st.asks.clear();
    }
    set_status(app, chat_id, ChatStatus::Ready, "").await;
    Ok(())
}

pub async fn patch(app: &AppRef, chat_id: String, p: ChatPatch) -> ApiResult<Chat> {
    let chat = app
        .db
        .call(move |c| {
            let mut row = db::chat(c, &chat_id)?;
            if let Some(t) = p.title {
                if t.trim().is_empty() {
                    return Err(ApiErr::bad("A chat needs a title."));
                }
                row.chat.title = t.trim().to_owned();
            }
            if let Some(ids) = p.unit_ids {
                let units = db::units(c, &row.chat.course_id)?;
                if ids.iter().any(|u| !units.iter().any(|x| &x.id == u)) {
                    return Err(ApiErr::not_found("Unit"));
                }
                row.chat.unit_ids = ids;
            }
            row.chat.updated_at = now_ms();
            db::update_chat(c, &row.chat)?;
            Ok(row.chat)
        })
        .await?;
    app.emit(Event::GraphChanged { course_id: chat.course_id.clone() });
    Ok(chat)
}

pub async fn delete(app: &AppRef, chat_id: String) -> ApiResult<()> {
    if let Some(live) = lock(&app.agents.pool).remove(&chat_id) {
        live.close();
    }
    let row = app
        .db
        .call(move |c| {
            let row = db::chat(c, &chat_id)?;
            db::delete_chat(c, &row.chat.id)?;
            Ok(row)
        })
        .await?;
    if !row.session_file.is_empty() {
        let _ = tokio::fs::remove_file(&row.session_file).await;
    }
    let _ = tokio::fs::remove_file(app.prompts_dir(&row.chat.course_id).join(format!("{}.md", row.chat.id))).await;
    app.emit(Event::GraphChanged { course_id: row.chat.course_id });
    Ok(())
}

/// Closes the live processes of a course's chats (before the course is deleted).
pub fn close_course(app: &AppRef, course_id: &str) {
    let lives: Vec<Arc<Live>> = {
        let mut pool = lock(&app.agents.pool);
        let ids: Vec<String> = pool.values().filter(|l| l.course_id == course_id).map(|l| l.chat_id.clone()).collect();
        ids.iter().filter_map(|id| pool.remove(id)).collect()
    };
    for l in lives {
        l.close();
    }
}

pub async fn widget_reply(app: &AppRef, widget_id: String, reply: WidgetReply) -> ApiResult<()> {
    let r = reply.clone();
    let m = app
        .db
        .call(move |c| {
            let mut m = db::message_by_widget(c, &widget_id)?;
            let Some(w) = m.widget.as_mut() else { return Err(ApiErr::not_found("Question")) };
            if w.reply.is_some() {
                return Err(ApiErr::conflict("That question was already answered."));
            }
            w.reply = Some(r);
            db::update_message(c, &m)?;
            Ok(m)
        })
        .await?;
    app.emit(Event::ChatMessage { message: m.clone() });
    let Some(widget) = m.widget else { return Ok(()) };
    let live = lock(&app.agents.pool).get(&m.chat_id).cloned();
    let waiting = live.as_ref().and_then(|l| {
        let mut st = lock(&l.st);
        st.asks.remove(&widget.id).map(|call| (call, st.asks.is_empty()))
    });
    match (live, waiting) {
        (Some(live), Some((call, none_left))) => {
            live.omp.tool_result(&call, &reply_json(&reply), false);
            if none_left {
                set_status(app, &m.chat_id, ChatStatus::Working, "").await;
            }
        }
        _ => {
            // The agent is no longer waiting (process closed or stopped): the answer continues the chat.
            let mut text = format!("My answer to your question “{}”:\n{}", widget.prompt, reply.answer);
            if let Some(c) = reply.confidence {
                text.push_str(&format!("\nHow sure I was: {}", crate::db::enc(&c)));
            }
            if !reply.thinking.trim().is_empty() {
                text.push_str(&format!("\nMy thinking: {}", reply.thinking.trim()));
            }
            set_status(app, &m.chat_id, ChatStatus::Working, "").await;
            deliver_later(app, &m.chat_id, text, None);
        }
    }
    Ok(())
}

pub async fn branch(app: &AppRef, parent_id: String, req: BranchChat) -> ApiResult<Chat> {
    require_agent(app).await?;
    let pid = parent_id.clone();
    let mid = req.message_id.clone();
    let (parent, messages) = app
        .db
        .call(move |c| {
            let parent = db::chat(c, &pid)?;
            let target = db::message(c, &mid)?;
            if target.chat_id != pid {
                return Err(ApiErr::bad("That message is not in this chat."));
            }
            Ok((parent, db::messages(c, &pid)?))
        })
        .await?;
    let upto = messages.iter().position(|m| m.id == req.message_id).unwrap_or(0);
    let has_entry =
        |ms: &[ChatMessage]| ms[..=upto].iter().rev().find(|m| !m.entry_id.is_empty()).map(|m| m.entry_id.clone());
    let mut entry = has_entry(&messages);
    if lock(&app.agents.pool)
        .get(&parent_id)
        .is_some_and(|l| matches!(l.status(), ChatStatus::Working | ChatStatus::Asking))
    {
        return Err(ApiErr::conflict("The agent is still answering here. Branch once it finishes."));
    }

    let mut session_file = String::new();
    if entry.is_some() || !parent.session_file.is_empty() {
        let live = ensure_live(app, &parent_id, true).await?;
        if entry.is_none() || messages[..=upto].iter().any(|m| m.entry_id.is_empty() && m.author != Author::System) {
            map_entries(app, &live).await;
            let pid = parent_id.clone();
            let fresh = app.db.call(move |c| db::messages(c, &pid)).await?;
            entry = has_entry(&fresh);
        }
        if let Some(entry_id) = &entry {
            let forked = live.omp.request("fork", json!({ "entryId": entry_id }), COMMAND_TIMEOUT).await;
            let forked = match forked {
                Ok(data) if data.get("cancelled").and_then(Value::as_bool) == Some(true) => {
                    Err("omp cancelled the fork".to_owned())
                }
                other => other,
            };
            forked.map_err(|e| ApiErr::conflict(format!("Couldn't branch here: {e}")))?;
            let state = live.omp.request("get_state", json!({}), COMMAND_TIMEOUT).await;
            let pid = parent_id.clone();
            let parent_file = app.db.call(move |c| Ok(db::chat(c, &pid)?.session_file)).await?;
            let switched =
                live.omp.request("switch_session", json!({ "sessionPath": parent_file }), COMMAND_TIMEOUT).await;
            if let Err(e) = switched {
                // The process can't serve the parent any more: close it; the parent resumes from its file.
                tracing::warn!("switching back after a fork: {e}");
                lock(&app.agents.pool).remove(&parent_id);
                live.close();
            }
            session_file = state
                .ok()
                .and_then(|s| s.get("sessionFile").and_then(Value::as_str).map(str::to_owned))
                .ok_or_else(|| ApiErr::internal("omp forked but did not say where the branch is."))?;
        }
    }

    let mut row = new_row(
        &parent.chat.course_id,
        format!("“{}”", clip(&req.excerpt, 40)),
        ChatRole::Guide,
        parent.chat.unit_ids.clone(),
    );
    if req.excerpt.trim().is_empty() {
        row.chat.title = format!("Branch of {}", parent.chat.title);
    }
    row.chat.parent_id = Some(parent_id);
    row.chat.excerpt = req.excerpt.clone();
    row.chat.branch_message_id = Some(req.message_id);
    // A branch of a shared transcript that was never continued has no session to fork: it gets the transcript.
    let seed = session_file.is_empty() && parent.origin_key.is_some();
    row.session_file = session_file;
    let chat = insert_chat(app, row).await?;

    let question = if req.message.trim().is_empty() { "Explain this part more deeply." } else { req.message.trim() };
    let quoted = req.excerpt.lines().map(|l| format!("> {l}")).collect::<Vec<_>>().join("\n");
    let text = if req.excerpt.trim().is_empty() {
        question.to_owned()
    } else {
        format!("I selected this passage from the conversation above:\n\n{quoted}\n\n{question}")
    };
    let text = if seed { with_transcript(&messages[..=upto], &text) } else { text };
    let m = store(app, message(&chat.id, Author::Learner, question.to_owned())).await?;
    set_status(app, &chat.id, ChatStatus::Working, "").await;
    deliver_later(app, &chat.id, text, Some(m.id));
    Ok(chat)
}
