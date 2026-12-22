//! The omp RPC driver (omp's `rpc.md`): newline-delimited JSON over a child's stdio. Commands go in with an `id`;
//! out come a `ready` frame, responses, session events, host-tool calls and `prompt_result`. Protocol v2 (negotiated
//! when `ready` offers it) wraps an oversized frame in `rpc_chunk` frames, reassembled here with every check the
//! protocol asks for. Ported from Puppy's `agents/core/src/rpc.rs` to tokio.

use std::collections::{HashMap, VecDeque};
use std::path::PathBuf;
use std::process::Stdio;
use std::sync::atomic::{AtomicU32, AtomicU64, Ordering};
use std::sync::{Arc, Mutex, PoisonError};
use std::time::Duration;

use serde_json::{Value, json};
use tokio::io::{AsyncBufReadExt, AsyncReadExt, AsyncWriteExt, BufReader};
use tokio::process::Child;
use tokio::sync::{mpsc, oneshot};

use crate::platform;

/// The largest reassembled frame accepted (the server's advertised limit).
const MAX_REASSEMBLED: usize = 64 * 1024 * 1024;
const READY_TIMEOUT: Duration = Duration::from_secs(60);
const STDERR_LINES: usize = 20;

// ───────────────────────────── decoding ─────────────────────────────

/// Reassembles v2 chunks; decodes each physical line.
#[derive(Default)]
pub struct Decoder {
    chunk: Option<Chunk>,
}

struct Chunk {
    id: String,
    count: u64,
    next: u64,
    length: usize,
    bytes: Vec<u8>,
}

impl Decoder {
    /// One stdout line: a whole frame, `None` while a chunked frame is incomplete, or why the stream is broken.
    pub fn line(&mut self, line: &str) -> Result<Option<Value>, String> {
        let line = line.trim_end_matches(['\r', '\n']);
        if line.trim().is_empty() {
            return Ok(None);
        }
        let value: Value =
            serde_json::from_str(line).map_err(|e| format!("omp wrote something that is not JSON: {e}"))?;
        if value.get("type").and_then(Value::as_str) != Some("rpc_chunk") {
            if self.chunk.is_some() {
                return Err("omp interrupted a chunked frame".to_owned());
            }
            return Ok(Some(value));
        }
        let field = |k: &str| value.get(k).ok_or_else(|| format!("rpc_chunk without {k}"));
        let id = field("chunkId")?.as_str().ok_or("bad chunkId")?.to_owned();
        let index = field("index")?.as_u64().ok_or("bad index")?;
        let count = field("count")?.as_u64().ok_or("bad count")?;
        let length = usize::try_from(field("byteLength")?.as_u64().ok_or("bad byteLength")?)
            .map_err(|_| "byteLength too large".to_owned())?;
        let data = base64(field("data")?.as_str().ok_or("bad data")?)?;
        if length > MAX_REASSEMBLED {
            return Err("omp sent a frame larger than the limit".to_owned());
        }
        let chunk = match &mut self.chunk {
            None if index == 0 && count > 0 => {
                self.chunk.insert(Chunk { id, count, next: 0, length, bytes: Vec::with_capacity(length) })
            }
            Some(c) if c.id == id && c.count == count && c.length == length => c,
            _ => return Err("omp interleaved chunked frames".to_owned()),
        };
        if index != chunk.next {
            return Err("omp sent chunks out of order".to_owned());
        }
        chunk.bytes.extend_from_slice(&data);
        chunk.next += 1;
        if chunk.bytes.len() > chunk.length {
            return Err("omp sent more bytes than it announced".to_owned());
        }
        if chunk.next < chunk.count {
            return Ok(None);
        }
        let Some(done) = self.chunk.take() else { return Ok(None) };
        if done.bytes.len() != done.length {
            return Err("omp sent fewer bytes than it announced".to_owned());
        }
        let text = String::from_utf8(done.bytes).map_err(|_| "a chunked frame is not UTF-8".to_owned())?;
        serde_json::from_str(&text).map(Some).map_err(|e| format!("a chunked frame is not JSON: {e}"))
    }
}

fn base64(text: &str) -> Result<Vec<u8>, String> {
    let mut out = Vec::with_capacity(text.len() / 4 * 3);
    let mut acc = 0u32;
    let mut bits = 0;
    for c in text.bytes() {
        let v = match c {
            b'A'..=b'Z' => c - b'A',
            b'a'..=b'z' => c - b'a' + 26,
            b'0'..=b'9' => c - b'0' + 52,
            b'+' => 62,
            b'/' => 63,
            b'=' => break,
            _ => return Err("bad base64 in a chunk".to_owned()),
        };
        acc = (acc << 6) | u32::from(v);
        bits += 6;
        if bits >= 8 {
            bits -= 8;
            out.push(((acc >> bits) & 0xff) as u8);
        }
    }
    Ok(out)
}

/// The text blocks of a message, paragraphs apart.
pub fn text_of(message: &Value) -> String {
    match message.get("content") {
        Some(Value::String(s)) => s.clone(),
        Some(Value::Array(parts)) => parts
            .iter()
            .filter(|p| p.get("type").and_then(Value::as_str) == Some("text"))
            .filter_map(|p| p.get("text").and_then(Value::as_str))
            .filter(|t| !t.trim().is_empty())
            .collect::<Vec<_>>()
            .join("\n\n"),
        _ => String::new(),
    }
}

fn string(v: &Value, key: &str) -> Option<String> {
    v.get(key).and_then(Value::as_str).map(str::to_owned)
}

/// One frame from omp, as the drivers need it.
#[derive(Debug, Clone, PartialEq)]
pub enum Frame {
    Ready,
    /// A response nobody was waiting for (e.g. a prompt failing after admission).
    Response {
        id: Option<String>,
        success: bool,
        error: Option<String>,
    },
    /// The agent calls one of CRAM's tools.
    ToolCall {
        id: String,
        tool: String,
        arguments: Value,
    },
    /// A host tool call it no longer waits for.
    ToolCancel {
        target: String,
    },
    /// Streamed words of an assistant message.
    TextDelta {
        message_id: String,
        delta: String,
    },
    /// An assistant message ended.
    AssistantEnd {
        message_id: String,
        text: String,
        error: Option<String>,
    },
    /// A built-in tool (read, web_search) started or ended.
    ToolStart {
        call_id: String,
        name: String,
        args: Value,
    },
    ToolEnd {
        call_id: String,
        name: String,
        is_error: bool,
    },
    /// A prompt's turn ended.
    PromptResult {
        id: Option<String>,
        status: String,
        error: Option<String>,
    },
    /// Nothing can wake the session again.
    SessionSettled,
    Other,
}

/// What a decoded frame means.
pub fn classify(v: &Value) -> Frame {
    match v.get("type").and_then(Value::as_str).unwrap_or("") {
        "ready" => Frame::Ready,
        "response" => Frame::Response {
            id: string(v, "id"),
            success: v.get("success").and_then(Value::as_bool).unwrap_or(false),
            error: string(v, "error"),
        },
        "host_tool_call" => Frame::ToolCall {
            id: string(v, "id").unwrap_or_default(),
            tool: string(v, "toolName").unwrap_or_default(),
            arguments: v.get("arguments").cloned().unwrap_or(Value::Null),
        },
        "host_tool_cancel" => Frame::ToolCancel { target: string(v, "targetId").unwrap_or_default() },
        "message_update" => {
            let event = v.get("assistantMessageEvent");
            let assistant = v.pointer("/message/role").and_then(Value::as_str).is_none_or(|r| r == "assistant");
            match event.and_then(|e| e.get("type")).and_then(Value::as_str) {
                Some("text_delta") if assistant => Frame::TextDelta {
                    message_id: string(v, "messageId").unwrap_or_default(),
                    delta: event.and_then(|e| e.get("delta")).and_then(Value::as_str).unwrap_or("").to_owned(),
                },
                _ => Frame::Other,
            }
        }
        "message_end" => match v.get("message") {
            Some(m) if m.get("role").and_then(Value::as_str) == Some("assistant") => Frame::AssistantEnd {
                message_id: string(v, "messageId").unwrap_or_default(),
                text: text_of(m),
                error: (m.get("stopReason").and_then(Value::as_str) == Some("error"))
                    .then(|| string(m, "errorMessage").unwrap_or_else(|| "The model returned an error.".to_owned())),
            },
            _ => Frame::Other,
        },
        "tool_execution_start" => Frame::ToolStart {
            call_id: string(v, "toolCallId").unwrap_or_default(),
            name: string(v, "toolName").unwrap_or_default(),
            args: v.get("args").cloned().unwrap_or(Value::Null),
        },
        "tool_execution_end" => Frame::ToolEnd {
            call_id: string(v, "toolCallId").unwrap_or_default(),
            name: string(v, "toolName").unwrap_or_default(),
            is_error: v.get("isError").and_then(Value::as_bool).unwrap_or(false),
        },
        "prompt_result" => Frame::PromptResult {
            id: string(v, "id"),
            status: string(v, "status").unwrap_or_default(),
            error: v.pointer("/error/message").and_then(Value::as_str).map(str::to_owned),
        },
        "session_settled" => Frame::SessionSettled,
        _ => Frame::Other,
    }
}

/// Requests the host answers with "no" (dialogs, host URIs): CRAM registers neither.
fn decline(v: &Value) -> Option<Value> {
    let id = string(v, "id")?;
    match v.get("type").and_then(Value::as_str)? {
        "extension_ui_request"
            if matches!(v.get("method").and_then(Value::as_str), Some("select" | "confirm" | "input" | "editor")) =>
        {
            Some(json!({ "type": "extension_ui_response", "id": id, "cancelled": true }))
        }
        "host_uri_request" => Some(
            json!({ "type": "host_uri_result", "id": id, "isError": true, "error": "CRAM serves no such address." }),
        ),
        _ => None,
    }
}

// ───────────────────────────── the process ─────────────────────────────

pub struct Spawn {
    pub program: PathBuf,
    pub args: Vec<String>,
    pub cwd: PathBuf,
}

type Pending = Arc<Mutex<HashMap<String, oneshot::Sender<Result<Value, String>>>>>;

/// One running `omp --mode rpc` child.
pub struct Omp {
    input: Mutex<Option<mpsc::UnboundedSender<String>>>,
    pending: Pending,
    next: AtomicU64,
    stderr: Arc<Mutex<VecDeque<String>>>,
    child: Arc<tokio::sync::Mutex<Option<Child>>>,
    /// The ready frame, for detection (version, protocol).
    pub ready: Value,
}

fn lock<T>(m: &Mutex<T>) -> std::sync::MutexGuard<'_, T> {
    m.lock().unwrap_or_else(PoisonError::into_inner)
}

impl Omp {
    /// Starts omp, waits for `ready`, negotiates v2 when offered. Frames other than responses arrive on the
    /// returned receiver, which closes when the process is gone.
    pub async fn spawn(
        spec: Spawn,
        running: Arc<AtomicU32>,
    ) -> Result<(Arc<Omp>, mpsc::UnboundedReceiver<Value>), String> {
        let mut child = platform::command(&spec.program)
            .args(&spec.args)
            .current_dir(&spec.cwd)
            .stdin(Stdio::piped())
            .stdout(Stdio::piped())
            .stderr(Stdio::piped())
            .kill_on_drop(true)
            .spawn()
            .map_err(|e| format!("The agent could not start ({}): {e}", spec.program.display()))?;
        let (Some(stdin), Some(stdout), Some(mut stderr_pipe)) =
            (child.stdin.take(), child.stdout.take(), child.stderr.take())
        else {
            return Err("The agent started without pipes.".to_owned());
        };
        running.fetch_add(1, Ordering::SeqCst);

        let (in_tx, mut in_rx) = mpsc::unbounded_channel::<String>();
        let (ev_tx, mut ev_rx) = mpsc::unbounded_channel::<Value>();
        let pending: Pending = Arc::default();
        let stderr: Arc<Mutex<VecDeque<String>>> = Arc::default();
        let child = Arc::new(tokio::sync::Mutex::new(Some(child)));

        // stdin: one frame per line; closing the channel closes stdin (omp drains and exits).
        tokio::spawn(async move {
            let mut stdin = stdin;
            while let Some(line) = in_rx.recv().await {
                if stdin.write_all(line.as_bytes()).await.is_err()
                    || stdin.write_all(b"\n").await.is_err()
                    || stdin.flush().await.is_err()
                {
                    break;
                }
            }
        });

        // stderr: keep the tail for error messages.
        {
            let stderr = Arc::clone(&stderr);
            tokio::spawn(async move {
                let mut buf = Vec::new();
                let _ = stderr_pipe.read_to_end(&mut buf).await;
                let text = String::from_utf8_lossy(&buf);
                let mut tail = lock(&stderr);
                for line in text.lines().filter(|l| !l.trim().is_empty()) {
                    tail.push_back(line.to_owned());
                    if tail.len() > STDERR_LINES {
                        tail.pop_front();
                    }
                }
            });
        }

        // stdout: decode, answer responses, decline dialogs, forward the rest.
        {
            let pending = Arc::clone(&pending);
            let child = Arc::clone(&child);
            // Weak: closing the strong sender must close stdin.
            let in_tx = in_tx.downgrade();
            tokio::spawn(async move {
                let mut lines = BufReader::new(stdout).lines();
                let mut decoder = Decoder::default();
                loop {
                    let line = match lines.next_line().await {
                        Ok(Some(line)) => line,
                        Ok(None) => break,
                        Err(e) => {
                            tracing::warn!("omp stdout: {e}");
                            break;
                        }
                    };
                    let value = match decoder.line(&line) {
                        Ok(Some(v)) => v,
                        Ok(None) => continue,
                        Err(e) => {
                            tracing::warn!("omp stream: {e}");
                            decoder = Decoder::default();
                            continue;
                        }
                    };
                    if value.get("type").and_then(Value::as_str) == Some("response")
                        && let Some(id) = value.get("id").and_then(Value::as_str)
                        && let Some(tx) = lock(&pending).remove(id)
                    {
                        let result = if value.get("success").and_then(Value::as_bool) == Some(true) {
                            Ok(value.get("data").cloned().unwrap_or(Value::Null))
                        } else {
                            Err(string(&value, "error").unwrap_or_else(|| "The agent refused the command.".to_owned()))
                        };
                        let _ = tx.send(result);
                        continue;
                    }
                    if let Some(answer) = decline(&value) {
                        if let Some(tx) = in_tx.upgrade() {
                            let _ = tx.send(answer.to_string());
                        }
                        continue;
                    }
                    let _ = ev_tx.send(value);
                }
                drop(in_tx);
                lock(&pending).clear();
                let taken = child.lock().await.take();
                if let Some(mut c) = taken {
                    let _ = c.wait().await;
                }
                running.fetch_sub(1, Ordering::SeqCst);
                drop(ev_tx);
            });
        }

        let omp_ready = tokio::time::timeout(READY_TIMEOUT, async {
            while let Some(v) = ev_rx.recv().await {
                if classify(&v) == Frame::Ready {
                    return Some(v);
                }
            }
            None
        })
        .await;
        let mut omp =
            Omp { input: Mutex::new(Some(in_tx)), pending, next: AtomicU64::new(1), stderr, child, ready: Value::Null };
        let ready = match omp_ready {
            Ok(Some(ready)) => ready,
            Ok(None) => {
                // Let the stderr reader finish so the message says why.
                tokio::time::sleep(Duration::from_millis(200)).await;
                return Err(format!("The agent stopped before it was ready. {}", omp.stderr_tail()));
            }
            Err(_) => {
                omp.kill().await;
                return Err("The agent did not start within a minute.".to_owned());
            }
        };
        let v2 = ready
            .get("supportedProtocolVersions")
            .and_then(Value::as_array)
            .is_some_and(|a| a.iter().any(|x| x.as_u64() == Some(2)));
        omp.ready = ready;
        let omp = Arc::new(omp);
        if v2 {
            omp.request("negotiate_protocol", json!({ "protocolVersion": 2 }), Duration::from_secs(30)).await?;
        }
        // Deltas only: full snapshots per token would be quadratic.
        let _ = omp
            .request("set_event_filter", json!({ "events": null, "messageUpdates": "delta" }), Duration::from_secs(30))
            .await;
        Ok((omp, ev_rx))
    }

    fn send(&self, frame: &Value) -> bool {
        lock(&self.input).as_ref().is_some_and(|tx| tx.send(frame.to_string()).is_ok())
    }

    /// Sends a command and waits for its response's `data`.
    pub async fn request(&self, kind: &str, mut fields: Value, timeout: Duration) -> Result<Value, String> {
        let id = format!("c{}", self.next.fetch_add(1, Ordering::Relaxed));
        if let Value::Object(map) = &mut fields {
            map.insert("id".to_owned(), json!(id));
            map.insert("type".to_owned(), json!(kind));
        }
        let (tx, rx) = oneshot::channel();
        lock(&self.pending).insert(id.clone(), tx);
        if !self.send(&fields) {
            lock(&self.pending).remove(&id);
            return Err("The agent process has stopped.".to_owned());
        }
        match tokio::time::timeout(timeout, rx).await {
            Ok(Ok(result)) => result,
            Ok(Err(_)) => Err(format!("The agent process stopped. {}", self.stderr_tail())),
            Err(_) => {
                lock(&self.pending).remove(&id);
                Err(format!("The agent did not answer `{kind}` in time."))
            }
        }
    }

    pub fn tool_result(&self, call: &str, text: &str, error: bool) {
        let mut frame = json!({
            "type": "host_tool_result",
            "id": call,
            "result": { "content": [{ "type": "text", "text": text }] },
        });
        if error {
            frame["isError"] = json!(true);
        }
        self.send(&frame);
    }

    /// Closes stdin: omp drains, disposes the session and exits.
    pub fn close(&self) {
        lock(&self.input).take();
    }

    pub async fn kill(&self) {
        self.close();
        if let Some(c) = self.child.lock().await.as_mut() {
            platform::kill(c).await;
        }
    }

    pub fn stderr_tail(&self) -> String {
        let tail = lock(&self.stderr);
        let lines: Vec<&str> = tail.iter().rev().take(3).map(String::as_str).collect();
        lines.into_iter().rev().collect::<Vec<_>>().join(" ")
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn b64(bytes: &[u8]) -> String {
        const A: &[u8; 64] = b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
        let mut out = String::new();
        for chunk in bytes.chunks(3) {
            let n = chunk.iter().fold(0u32, |a, &b| (a << 8) | u32::from(b)) << (8 * (3 - chunk.len()));
            for i in 0..=chunk.len() {
                out.push(A[(n >> (18 - 6 * i)) as usize & 63] as char);
            }
            for _ in chunk.len()..3 {
                out.push('=');
            }
        }
        out
    }

    #[test]
    fn reassembles_v2_chunks_and_refuses_broken_sequences() {
        let frame = json!({ "type": "prompt_result", "id": "p3", "status": "completed", "sessionSettled": true });
        let bytes = frame.to_string().into_bytes();
        let (a, b) = bytes.split_at(10);
        let chunk = |i: u64, data: &[u8]| {
            json!({ "type": "rpc_chunk", "chunkId": "c1", "index": i, "count": 2, "byteLength": bytes.len(), "data": b64(data) })
                .to_string()
        };
        let mut d = Decoder::default();
        assert_eq!(d.line(&chunk(0, a)).unwrap(), None);
        let whole = d.line(&chunk(1, b)).unwrap().unwrap();
        assert_eq!(
            classify(&whole),
            Frame::PromptResult { id: Some("p3".into()), status: "completed".into(), error: None }
        );
        let mut d = Decoder::default();
        assert!(d.line(&chunk(1, b)).is_err(), "a sequence must start at 0");
        let mut d = Decoder::default();
        d.line(&chunk(0, a)).unwrap();
        assert!(d.line(r#"{"type":"agent_start"}"#).is_err(), "no frame may interrupt a chunk sequence");
    }

    #[test]
    fn reads_tool_calls_deltas_and_message_ends() {
        assert_eq!(
            classify(
                &json!({ "type": "host_tool_call", "id": "h1", "toolCallId": "t", "toolName": "unit_detail", "arguments": { "unitId": "A" } })
            ),
            Frame::ToolCall { id: "h1".into(), tool: "unit_detail".into(), arguments: json!({ "unitId": "A" }) }
        );
        assert_eq!(
            classify(
                &json!({ "type": "message_update", "messageId": "m1", "message": { "role": "assistant" }, "assistantMessageEvent": { "type": "text_delta", "contentIndex": 0, "delta": "Hi" } })
            ),
            Frame::TextDelta { message_id: "m1".into(), delta: "Hi".into() }
        );
        assert_eq!(
            classify(
                &json!({ "type": "message_end", "messageId": "m1", "message": { "role": "assistant", "content": [{ "type": "text", "text": "Hi" }, { "type": "toolCall" }, { "type": "text", "text": "there" }] } })
            ),
            Frame::AssistantEnd { message_id: "m1".into(), text: "Hi\n\nthere".into(), error: None }
        );
    }
}
