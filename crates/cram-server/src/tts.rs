//! The Cat tutor's real voice: `POST /api/tts` reads words aloud with [Piper](https://github.com/rhasspy/piper), a
//! local neural voice, so the cat sounds the same in the browser, the desktop app and on a phone. Piper runs as a
//! child process per request (the words on stdin, a WAV into a scratch file). Both its C++ CLI and the newer Python
//! one take `--model <voice.onnx> --output_file <path>`, so one command line serves either; a file rather than
//! `--output_file -` because the Python CLI 1.8 sometimes writes nothing to stdout for a short clip. The executable
//! is `PIPER_BIN`, else `piper` on `PATH`; the voice is `CRAM_VOICE` (an `.onnx` with its `.onnx.json` beside it),
//! else the first `.onnx` in `<data dir>/voices/`. Without either the route answers 503 and the web falls back to
//! the browser's voice.
//! Recent clips are kept in memory, so a message said again plays at once.

use std::collections::VecDeque;
use std::ffi::OsString;
use std::path::{Path, PathBuf};
use std::process::Stdio;
use std::sync::{LazyLock, Mutex};
use std::time::Duration;

use axum::body::Bytes;
use sha2::{Digest, Sha256};
use tokio::io::AsyncWriteExt;
use tokio::process::Command;
use tokio::sync::Semaphore;

use crate::agent::is_executable;
use crate::error::{ApiErr, ApiResult};

/// A few paragraphs; the tutor's messages are shorter than this once their maths and code are taken out.
pub const MAX_CHARS: usize = 2000;
/// Piper reads 2000 characters in a few seconds on a laptop; this long means it is stuck.
const TIMEOUT: Duration = Duration::from_secs(30);
/// Clips kept in memory (a medium voice is ~100 KB per sentence).
const CACHED: usize = 32;
/// Pipers running at once; the stage asks for one message at a time.
static RUNNING: LazyLock<Semaphore> = LazyLock::new(|| Semaphore::new(2));
/// Recent clips, newest last, by the hash of the voice and the words.
type Clips = VecDeque<([u8; 32], Bytes)>;
static CACHE: LazyLock<Mutex<Clips>> = LazyLock::new(Mutex::default);

/// Where to look for Piper and its voice: [`Lookup::env`] on a real server.
#[derive(Debug, Default, Clone)]
pub struct Lookup {
    /// `PIPER_BIN`
    pub bin: Option<PathBuf>,
    /// `CRAM_VOICE`
    pub voice: Option<PathBuf>,
    /// `PATH`
    pub path: Option<OsString>,
}

impl Lookup {
    pub fn env() -> Lookup {
        let var = |k: &str| std::env::var_os(k).filter(|v| !v.is_empty());
        Lookup {
            bin: var("PIPER_BIN").map(PathBuf::from),
            voice: var("CRAM_VOICE").map(PathBuf::from),
            path: var("PATH"),
        }
    }
}

/// A Piper executable and the voice it speaks with.
#[derive(Debug)]
pub struct Piper {
    pub bin: PathBuf,
    pub model: PathBuf,
}

impl Piper {
    /// Piper and a voice, or a 503 saying which is missing and where to put it.
    pub fn find(look: &Lookup, data: &Path) -> ApiResult<Piper> {
        let on_path = || {
            let path = look.path.as_ref()?;
            std::env::split_paths(path).map(|dir| dir.join("piper")).find(|p| is_executable(p))
        };
        let bin = look.bin.clone().or_else(on_path).ok_or_else(|| {
            ApiErr::unavailable(
                "Piper isn't installed, so the cat can't speak in a real voice. Put `piper` on PATH or set PIPER_BIN.",
            )
        })?;
        let voices = data.join("voices");
        let model = match &look.voice {
            Some(v) => v.clone(),
            None => first_voice(&voices).ok_or_else(|| {
                ApiErr::unavailable(format!(
                    "Piper has no voice. Put a voice's .onnx and .onnx.json in {} or set CRAM_VOICE.",
                    voices.display()
                ))
            })?,
        };
        if !model.is_file() || !config_of(&model).is_file() {
            return Err(ApiErr::unavailable(format!(
                "The voice {} is missing, or has no .onnx.json beside it.",
                model.display()
            )));
        }
        Ok(Piper { bin, model })
    }

    /// The words as a WAV.
    pub async fn say(&self, text: &str) -> ApiResult<Bytes> {
        let wav = std::env::temp_dir().join(format!("cram-tts-{}.wav", crate::app::new_id()));
        let said = self.say_into(text, &wav).await;
        if let Err(e) = tokio::fs::remove_file(&wav).await
            && e.kind() != std::io::ErrorKind::NotFound
        {
            tracing::warn!("removing {}: {e}", wav.display());
        }
        said
    }

    async fn say_into(&self, text: &str, wav: &Path) -> ApiResult<Bytes> {
        let mut child = Command::new(&self.bin)
            .arg("--model")
            .arg(&self.model)
            .arg("--output_file")
            .arg(wav)
            .stdin(Stdio::piped())
            .stdout(Stdio::null())
            .stderr(Stdio::piped())
            .kill_on_drop(true)
            .spawn()
            .map_err(|e| ApiErr::unavailable(format!("Piper couldn't start ({}): {e}", self.bin.display())))?;
        let run = async {
            let mut stdin = child.stdin.take().expect("piped stdin");
            // One line: Piper reads each line as a clip of its own.
            stdin.write_all(text.as_bytes()).await?;
            stdin.write_all(b"\n").await?;
            drop(stdin);
            child.wait_with_output().await
        };
        let out = tokio::time::timeout(TIMEOUT, run)
            .await
            .map_err(|_| ApiErr::unavailable("Piper took too long to speak."))?
            .map_err(|e| ApiErr::unavailable(format!("Piper stopped: {e}")))?;
        let bytes = tokio::fs::read(wav).await.unwrap_or_default();
        if !out.status.success() || !bytes.starts_with(b"RIFF") {
            let err = String::from_utf8_lossy(&out.stderr);
            let last = err.lines().rev().find(|l| !l.trim().is_empty()).unwrap_or("no WAV came out").trim();
            tracing::warn!("piper ({}): {err}", out.status);
            return Err(ApiErr::unavailable(format!("Piper couldn't speak: {last}")));
        }
        Ok(Bytes::from(bytes))
    }
}

/// `text` said by Piper (`look` finds it and its voice; `data` holds `voices/`): from memory when said lately.
pub async fn speak(data: &Path, look: &Lookup, text: &str) -> ApiResult<Bytes> {
    let text = text.split_whitespace().collect::<Vec<_>>().join(" ");
    if text.is_empty() {
        return Err(ApiErr::bad("There are no words to say."));
    }
    if text.chars().count() > MAX_CHARS {
        return Err(ApiErr::bad(format!("That's more than the cat says at once ({MAX_CHARS} characters).")));
    }
    let piper = Piper::find(look, data)?;
    let mut hash = Sha256::new();
    hash.update(piper.model.as_os_str().as_encoded_bytes());
    hash.update([0]);
    hash.update(text.as_bytes());
    let key: [u8; 32] = hash.finalize().into();
    if let Some(wav) = cached(&key) {
        return Ok(wav);
    }
    let _turn = RUNNING.acquire().await.map_err(|e| ApiErr::internal(e.to_string()))?;
    let wav = piper.say(&text).await?;
    let mut cache = CACHE.lock().expect("tts cache");
    if cache.len() >= CACHED {
        cache.pop_front();
    }
    cache.push_back((key, wav.clone()));
    Ok(wav)
}

fn cached(key: &[u8; 32]) -> Option<Bytes> {
    let mut cache = CACHE.lock().expect("tts cache");
    let i = cache.iter().position(|(k, _)| k == key)?;
    let hit = cache.remove(i)?;
    let wav = hit.1.clone();
    cache.push_back(hit);
    Some(wav)
}

/// `voice.onnx` → `voice.onnx.json`, which Piper reads beside it.
fn config_of(model: &Path) -> PathBuf {
    let mut name = model.as_os_str().to_owned();
    name.push(".json");
    PathBuf::from(name)
}

/// The first `.onnx` (by name) in `dir` with its `.onnx.json`.
fn first_voice(dir: &Path) -> Option<PathBuf> {
    let mut found: Vec<PathBuf> = std::fs::read_dir(dir)
        .ok()?
        .filter_map(|e| e.ok().map(|e| e.path()))
        .filter(|p| p.extension().is_some_and(|x| x == "onnx") && p.is_file() && config_of(p).is_file())
        .collect();
    found.sort();
    found.into_iter().next()
}

#[cfg(test)]
mod tests;
