//! Speech to words on this computer: `POST /api/transcribe` turns a stretch of recorded speech into text with
//! [whisper.cpp](https://github.com/ggml-org/whisper.cpp), so New course's "Tell omp about this course" works in
//! browsers without speech recognition of their own (Firefox, the desktop app's WebKitGTK). The web records the mic
//! in takes (webm/ogg/mp4, whatever its MediaRecorder makes) and sends each one, the take so far every few seconds
//! while the learner talks, so words show up nearly live.
//!
//! Each request writes the audio to a scratch file, has ffmpeg turn it into the 16 kHz mono WAV whisper.cpp reads,
//! then runs `whisper-cli` on it with timestamps and progress off, so stdout is just the words. The executables are
//! `WHISPER_BIN` (else `whisper-cli` on `PATH`) and `FFMPEG_BIN` (else `ffmpeg` on `PATH`); without either the
//! route answers 503 with how to install them. The model is `CRAM_WHISPER_MODEL`: a file path used as it is, or a
//! model name ("small.en", "ggml-tiny.en.bin") in `<data dir>/models/`; by default `ggml-base.en.bin` there. A
//! missing named model is fetched once from whisper.cpp's Hugging Face repo (`POST /api/transcribe/model`, or the
//! first hearing), with its progress in `GET /api/transcribe`. This mirrors `tts.rs`, which runs Piper the same way.

use std::collections::HashMap;
use std::ffi::OsString;
use std::path::{Path, PathBuf};
use std::process::Stdio;
use std::sync::{LazyLock, Mutex};
use std::time::Duration;

use axum::body::Bytes;
use contract::{Transcriber, TranscriberState, Transcript};
use tokio::io::AsyncWriteExt;
use tokio::process::Command;
use tokio::sync::Semaphore;

use crate::error::{ApiErr, ApiResult};
use crate::platform::{command, find_program};

/// A request body's most: 20 s of opus is ~100 KB; even uncompressed audio from a WebKit recorder fits.
pub const MAX_BYTES: usize = 16 * 1024 * 1024;
/// Where models come from: `<this><name>`.
pub const DEFAULT_URL: &str = "https://huggingface.co/ggerganov/whisper.cpp/resolve/main/";
/// The model when `CRAM_WHISPER_MODEL` names none: English, 148 MB, a take of 20 s in about a second on a laptop.
const DEFAULT_MODEL: &str = "ggml-base.en.bin";
/// ffmpeg converts a 20 s take in well under a second.
const CONVERT_TIMEOUT: Duration = Duration::from_secs(30);
/// whisper.cpp on a slow CPU with a larger model; this long means it is stuck.
const HEAR_TIMEOUT: Duration = Duration::from_secs(90);
/// Under a third of a second of 16-bit 16 kHz audio (plus the header) is a click, not words.
const MIN_WAV_BYTES: usize = 44 + 16_000 * 2 / 3;
/// Every ggml model file starts with this (the magic 0x67676d6c, little-endian).
const GGML_MAGIC: &[u8; 4] = b"lmgg";
/// Hearings at once: the take so far and a finished take can overlap.
static RUNNING: LazyLock<Semaphore> = LazyLock::new(|| Semaphore::new(2));
/// Model downloads under way or failed, by the model's path.
static FETCHES: LazyLock<Mutex<HashMap<PathBuf, Fetch>>> = LazyLock::new(Mutex::default);

#[derive(Debug, Clone)]
enum Fetch {
    Running { done: u64, total: u64 },
    Failed(String),
}

/// Where to look for whisper.cpp, ffmpeg and the model: [`Lookup::env`] on a real server.
#[derive(Debug, Default, Clone)]
pub struct Lookup {
    /// `WHISPER_BIN`
    pub whisper: Option<PathBuf>,
    /// `FFMPEG_BIN`
    pub ffmpeg: Option<PathBuf>,
    /// `CRAM_WHISPER_MODEL`
    pub model: Option<OsString>,
    /// `PATH`
    pub path: Option<OsString>,
    /// Where models are fetched from; [`DEFAULT_URL`] when `None`.
    pub url: Option<String>,
}

impl Lookup {
    pub fn env() -> Lookup {
        let var = |k: &str| std::env::var_os(k).filter(|v| !v.is_empty());
        Lookup {
            whisper: var("WHISPER_BIN").map(PathBuf::from),
            ffmpeg: var("FFMPEG_BIN").map(PathBuf::from),
            model: var("CRAM_WHISPER_MODEL"),
            path: var("PATH"),
            url: None,
        }
    }

    fn on_path(&self, names: &[&str]) -> Option<PathBuf> {
        find_program(self.path.as_ref()?, names)
    }
}

/// The two executables.
#[derive(Debug)]
pub struct Tools {
    pub whisper: PathBuf,
    pub ffmpeg: PathBuf,
}

impl Tools {
    /// whisper.cpp and ffmpeg, or a 503 saying which is missing and how to install it.
    pub fn find(look: &Lookup) -> ApiResult<Tools> {
        // `whisper-cli` since whisper.cpp 1.7.4; some packages still call it `whisper-cpp`
        let whisper = look.whisper.clone().or_else(|| look.on_path(&["whisper-cli", "whisper-cpp"]));
        let ffmpeg = look.ffmpeg.clone().or_else(|| look.on_path(&["ffmpeg"]));
        // (what's missing, its nixpkgs and Homebrew names, the variable that points at it)
        let missing = |what: &str, pkgs: &str, var: &str| {
            if cfg!(windows) {
                return ApiErr::unavailable(format!(
                    "Type it here instead. To hear you, CRAM needs two more free programs on this computer, whisper.cpp \
                     and ffmpeg, and {what} installed. CRAM's README says how to add them."
                ));
            }
            let nix: Vec<String> = pkgs.split(' ').map(|p| format!("nixpkgs#{p}")).collect();
            ApiErr::unavailable(format!(
                "Voice in this browser needs whisper.cpp and ffmpeg on this computer, and {what} installed. Install \
                 what's missing (Nix: `nix profile install {}`; Homebrew: `brew install {pkgs}`; or your \
                 distribution's packages), or set {var}, then tap the mic again. Type meanwhile.",
                nix.join(" ")
            ))
        };
        match (whisper, ffmpeg) {
            (Some(whisper), Some(ffmpeg)) => Ok(Tools { whisper, ffmpeg }),
            (None, None) => Err(missing("neither is", "whisper-cpp ffmpeg", "WHISPER_BIN and FFMPEG_BIN")),
            (None, Some(_)) => Err(missing("whisper.cpp (`whisper-cli`) isn't", "whisper-cpp", "WHISPER_BIN")),
            (Some(_), None) => Err(missing("ffmpeg isn't", "ffmpeg", "FFMPEG_BIN")),
        }
    }
}

/// The model whisper.cpp hears with.
#[derive(Debug)]
pub struct Model {
    pub path: PathBuf,
    /// Its file name: "ggml-base.en.bin".
    pub name: String,
    /// Where to fetch it from when missing; `None` for a file named by path, never fetched.
    pub url: Option<String>,
}

impl Model {
    /// The model `CRAM_WHISPER_MODEL` names (a path, or a name in `<data>/models/`), else base.en there.
    pub fn of(look: &Lookup, data: &Path) -> ApiResult<Model> {
        let base = look.url.as_deref().unwrap_or(DEFAULT_URL);
        let named =
            |name: String| Model { path: data.join("models").join(&name), url: Some(format!("{base}{name}")), name };
        let Some(value) = &look.model else {
            return Ok(named(DEFAULT_MODEL.to_owned()));
        };
        let value = value.to_string_lossy();
        if Path::new(value.as_ref()).is_absolute() {
            let path = PathBuf::from(value.as_ref());
            let name = path.file_name().map(|n| n.to_string_lossy().into_owned()).unwrap_or_default();
            return Ok(Model { path, name, url: None });
        }
        let plain = !value.is_empty()
            && !value.starts_with('.')
            && value.chars().all(|c| c.is_ascii_alphanumeric() || matches!(c, '.' | '-' | '_'));
        if !plain {
            return Err(ApiErr::unavailable(format!(
                "CRAM_WHISPER_MODEL is {value:?}: set it to a model file's absolute path or a whisper.cpp model name \
                 such as \"base.en\" or \"small\"."
            )));
        }
        let stem = value.strip_prefix("ggml-").unwrap_or(&value);
        let stem = stem.strip_suffix(".bin").unwrap_or(stem);
        Ok(named(format!("ggml-{stem}.bin")))
    }

    /// whisper.cpp's `-l`: English-only models are told so; the others work out the language.
    pub fn language(&self) -> &'static str {
        if self.name.contains(".en") { "en" } else { "auto" }
    }
}

/// What whisper.cpp printed as plain words: its lines joined, its non-speech marks (`[BLANK_AUDIO]`, `(music)`,
/// `*laughs*`) left out.
pub fn clean(raw: &str) -> String {
    let text = raw.lines().map(str::trim).collect::<Vec<_>>().join(" ");
    let mut out = String::with_capacity(text.len());
    let mut rest = text.as_str();
    while let Some(i) = rest.find(['[', '(', '*']) {
        let close = match rest.as_bytes()[i] {
            b'[' => ']',
            b'(' => ')',
            _ => '*',
        };
        let Some(len) = rest[i + 1..].find(close) else { break };
        out.push_str(&rest[..i]);
        out.push(' ');
        rest = &rest[i + 1 + len + 1..];
    }
    out.push_str(rest);
    out.split_whitespace().collect::<Vec<_>>().join(" ")
}

/// Whether this computer can hear: the tools, the model, a download's progress.
pub fn status(data: &Path, look: &Lookup) -> Transcriber {
    let state = |state, message: String, model: &str| Transcriber {
        state,
        message,
        model: model.to_owned(),
        done: 0,
        total: 0,
    };
    let model = match Model::of(look, data) {
        Ok(m) => m,
        Err(e) => return state(TranscriberState::Missing, e.message, ""),
    };
    if let Err(e) = Tools::find(look) {
        return state(TranscriberState::Missing, e.message, &model.name);
    }
    if model.path.is_file() {
        return state(TranscriberState::Ready, String::new(), &model.name);
    }
    let Some(_) = model.url else {
        let message =
            format!("The speech model {} isn't there. Fix CRAM_WHISPER_MODEL, or unset it.", model.path.display());
        return state(TranscriberState::Missing, message, &model.name);
    };
    match FETCHES.lock().expect("fetches").get(&model.path) {
        Some(Fetch::Running { done, total }) => Transcriber {
            done: *done,
            total: *total,
            ..state(TranscriberState::Downloading, String::new(), &model.name)
        },
        Some(Fetch::Failed(why)) => state(TranscriberState::Failed, why.clone(), &model.name),
        None => state(TranscriberState::NoModel, String::new(), &model.name),
    }
}

/// Starts fetching the model unless it is here or on its way; the state after.
pub fn fetch(data: &Path, look: &Lookup) -> Transcriber {
    let now = status(data, look);
    if !matches!(now.state, TranscriberState::NoModel | TranscriberState::Failed) {
        return now;
    }
    let Ok(Model { path, url: Some(url), .. }) = Model::of(look, data) else { return now };
    FETCHES.lock().expect("fetches").insert(path.clone(), Fetch::Running { done: 0, total: 0 });
    tokio::spawn(async move {
        let fetched = download(&url, &path).await;
        let mut fetches = FETCHES.lock().expect("fetches");
        match fetched {
            Ok(()) => {
                fetches.remove(&path);
            }
            Err(why) => {
                tracing::warn!("fetching {url}: {why}");
                fetches.insert(path, Fetch::Failed(format!("The speech model didn't download: {why}. Try again.")));
            }
        }
    });
    status(data, look)
}

/// `url` into `path`, through `<path>.part` so a stopped download never looks like a model.
async fn download(url: &str, path: &Path) -> Result<(), String> {
    let part = path.with_extension("bin.part");
    let got = download_into(url, path, &part).await;
    if got.is_err() {
        tokio::fs::remove_file(&part).await.ok();
    }
    got
}

async fn download_into(url: &str, path: &Path, part: &Path) -> Result<(), String> {
    if let Some(dir) = path.parent() {
        tokio::fs::create_dir_all(dir).await.map_err(|e| format!("making {}: {e}", dir.display()))?;
    }
    let http = reqwest::Client::builder()
        .user_agent(concat!("cram/", env!("CARGO_PKG_VERSION")))
        .connect_timeout(Duration::from_secs(15))
        .read_timeout(Duration::from_secs(60))
        .build()
        .map_err(|e| e.to_string())?;
    let mut res = http.get(url).send().await.map_err(|e| format!("couldn't reach {url} ({e})"))?;
    if !res.status().is_success() {
        return Err(format!("{url} answered {}", res.status()));
    }
    let total = res.content_length().unwrap_or(0);
    let mut file = tokio::fs::File::create(part).await.map_err(|e| format!("writing {}: {e}", part.display()))?;
    let mut done = 0u64;
    let mut head: Vec<u8> = Vec::with_capacity(4);
    while let Some(chunk) = res.chunk().await.map_err(|e| format!("the download stopped ({e})"))? {
        if head.len() < 4 {
            head.extend(chunk.iter().take(4 - head.len()));
        }
        file.write_all(&chunk).await.map_err(|e| format!("writing {}: {e}", part.display()))?;
        done += chunk.len() as u64;
        FETCHES.lock().expect("fetches").insert(path.to_owned(), Fetch::Running { done, total });
    }
    file.flush().await.map_err(|e| e.to_string())?;
    drop(file);
    if head.as_slice() != GGML_MAGIC {
        return Err(format!("{url} sent something that isn't a whisper.cpp model"));
    }
    tokio::fs::rename(part, path).await.map_err(|e| format!("keeping {}: {e}", path.display()))
}

/// The words in `audio` (any format ffmpeg reads; `look` finds the tools, `data` holds `models/`).
pub async fn transcribe(data: &Path, look: &Lookup, audio: Bytes) -> ApiResult<Transcript> {
    if audio.is_empty() {
        return Err(ApiErr::bad("No audio came."));
    }
    if audio.len() > MAX_BYTES {
        return Err(ApiErr::bad(format!("That recording is over {} MB.", MAX_BYTES / (1024 * 1024))));
    }
    let tools = Tools::find(look)?;
    let model = Model::of(look, data)?;
    if !model.path.is_file() {
        let now = fetch(data, look);
        return Err(ApiErr::unavailable(match now.state {
            TranscriberState::Missing | TranscriberState::Failed => now.message,
            _ => format!("Getting the speech model first ({}, once). Try again in a minute.", model.name),
        }));
    }
    let _turn = RUNNING.acquire().await.map_err(|e| ApiErr::internal(e.to_string()))?;
    let dir = std::env::temp_dir().join(format!("cram-stt-{}", crate::app::new_id()));
    tokio::fs::create_dir_all(&dir).await.map_err(|e| ApiErr::internal(e.to_string()))?;
    let heard = hear(&tools, &model, &dir, &audio).await;
    if let Err(e) = tokio::fs::remove_dir_all(&dir).await {
        tracing::warn!("removing {}: {e}", dir.display());
    }
    Ok(Transcript { text: heard? })
}

async fn hear(tools: &Tools, model: &Model, dir: &Path, audio: &[u8]) -> ApiResult<String> {
    let input = dir.join("take");
    let wav = dir.join("take.wav");
    tokio::fs::write(&input, audio).await.map_err(|e| ApiErr::internal(e.to_string()))?;
    let mut convert = command(&tools.ffmpeg);
    convert.args(["-nostdin", "-hide_banner", "-loglevel", "error", "-y", "-i"]).arg(&input);
    convert.args(["-ar", "16000", "-ac", "1", "-c:a", "pcm_s16le"]).arg(&wav);
    let out = run(convert, CONVERT_TIMEOUT, "ffmpeg").await?;
    let size = tokio::fs::metadata(&wav).await.map(|m| m.len() as usize).unwrap_or(0);
    if !out.status.success() || size == 0 {
        return Err(ApiErr::bad(format!("ffmpeg couldn't read the recording: {}", last_words(&out.stderr))));
    }
    if size < MIN_WAV_BYTES {
        return Ok(String::new());
    }
    let mut whisper = command(&tools.whisper);
    whisper.arg("-m").arg(&model.path).arg("-f").arg(&wav).args(["-nt", "-np", "-l", model.language()]);
    let out = run(whisper, HEAR_TIMEOUT, "whisper.cpp").await?;
    if !out.status.success() {
        tracing::warn!("whisper-cli ({}): {}", out.status, String::from_utf8_lossy(&out.stderr));
        return Err(ApiErr::unavailable(format!("whisper.cpp couldn't hear it: {}", last_words(&out.stderr))));
    }
    Ok(clean(&String::from_utf8_lossy(&out.stdout)))
}

async fn run(mut cmd: Command, timeout: Duration, what: &str) -> ApiResult<std::process::Output> {
    let child = cmd
        .stdin(Stdio::null())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .kill_on_drop(true)
        .spawn()
        .map_err(|e| ApiErr::unavailable(format!("{what} couldn't start: {e}")))?;
    tokio::time::timeout(timeout, child.wait_with_output())
        .await
        .map_err(|_| ApiErr::unavailable(format!("{what} took too long.")))?
        .map_err(|e| ApiErr::unavailable(format!("{what} stopped: {e}")))
}

/// A tool's last non-empty line of stderr.
fn last_words(stderr: &[u8]) -> String {
    let err = String::from_utf8_lossy(stderr);
    err.lines().rev().find(|l| !l.trim().is_empty()).unwrap_or("no output").trim().to_owned()
}

#[cfg(test)]
mod tests;
