//! Finding whisper.cpp, ffmpeg and the model, the command lines against stand-in binaries, cleaning what whisper
//! prints, fetching the model from a stand-in server, the route's refusals, and a real whisper.cpp when one is
//! installed with a model (`CRAM_WHISPER_MODEL` naming a file).

use axum::Router;
use axum::routing::get;
use contract::{ApiError, TranscriberState};
use reqwest::StatusCode;

use super::*;
use crate::app::new_id;
use crate::guard::tests::serve;
use crate::platform::tests::stand_in as stub;
use crate::share::tests::app;

/// An ffmpeg that logs its arguments and writes a second of silent 16 kHz audio (32 000 bytes after a header) as
/// its last argument.
const FFMPEG: &str = r#"#!/bin/sh
dir="$(dirname "$0")"
echo "$@" >> "$dir/ffmpeg.txt"
for a; do out="$a"; done
printf 'RIFF\0\0\0\0WAVE' > "$out"
head -c 32032 /dev/zero >> "$out"
"#;

/// A whisper-cli that logs its arguments and prints what whisper.cpp prints with `-nt`: lines with a leading
/// space, and its non-speech marks.
const WHISPER: &str = r#"#!/bin/sh
dir="$(dirname "$0")"
echo "$@" >> "$dir/whisper.txt"
printf '\n [BLANK_AUDIO]\n My class is MATH 251,\n (keyboard clicking) the final is on Friday.\n'
"#;

fn scratch(tag: &str) -> PathBuf {
    let dir = std::env::temp_dir().join(format!("cram-stt-{tag}-{}", new_id()));
    std::fs::create_dir_all(&dir).expect("scratch dir");
    dir
}

/// A model file whisper.cpp would load: it starts with ggml's magic.
fn model(data: &Path, name: &str) -> PathBuf {
    let dir = data.join("models");
    std::fs::create_dir_all(&dir).expect("models");
    let path = dir.join(name);
    std::fs::write(&path, b"lmggmodel").expect("model");
    path
}

/// Both tools on PATH in `dir`, nothing else set.
fn on_path(dir: &Path) -> Lookup {
    stub(dir, "ffmpeg", FFMPEG);
    stub(dir, "whisper-cli", WHISPER);
    let path = std::env::join_paths([Path::new("/nonexistent"), dir]).expect("a PATH");
    Lookup { path: Some(path), ..Lookup::default() }
}

#[test]
fn what_whisper_prints_is_cleaned_to_the_words() {
    assert_eq!(
        clean("\n [BLANK_AUDIO]\n My class is MATH 251,\n (keyboard clicking) the final is on Friday.\n"),
        "My class is MATH 251, the final is on Friday."
    );
    assert_eq!(clean(" [ Silence ]\n"), "");
    assert_eq!(clean(" *music*  \n\n"), "");
    assert_eq!(clean("  Hello   there.  "), "Hello there.");
    // an unclosed mark keeps the words
    assert_eq!(clean("Chapter (three"), "Chapter (three");
}

#[test]
fn the_model_is_base_en_or_the_one_named() {
    let data = Path::new("/data");
    let m = Model::of(&Lookup::default(), data).expect("default");
    assert_eq!(m.path, data.join("models/ggml-base.en.bin"));
    assert_eq!(m.name, "ggml-base.en.bin");
    assert_eq!(m.url.as_deref(), Some(format!("{DEFAULT_URL}ggml-base.en.bin").as_str()));
    assert_eq!(m.language(), "en");

    let named = |v: &str| Model::of(&Lookup { model: Some(OsString::from(v)), ..Lookup::default() }, data);
    let small = named("small").expect("small");
    assert_eq!(small.path, data.join("models/ggml-small.bin"));
    assert_eq!(small.language(), "auto");
    assert_eq!(named("ggml-tiny.en.bin").expect("tiny").name, "ggml-tiny.en.bin");
    assert_eq!(named("medium.en").expect("medium").name, "ggml-medium.en.bin");

    // a path is used as it is, never downloaded
    let own = std::env::temp_dir().join("my-model.bin");
    let file = named(&own.display().to_string()).expect("a path");
    assert_eq!((file.path, file.url), (own, None));

    for bad in ["../x", "a b", "x?y", ""] {
        let err = named(bad).expect_err(bad);
        assert!(err.message.contains("CRAM_WHISPER_MODEL"), "{bad}: {}", err.message);
    }
}

#[tokio::test]
async fn without_whisper_or_ffmpeg_it_says_how_to_install_them() {
    let dir = scratch("missing");
    let err = transcribe(&dir, &Lookup::default(), Bytes::from_static(b"audio")).await.expect_err("nothing");
    assert_eq!(err.status, StatusCode::SERVICE_UNAVAILABLE);
    assert!(err.message.contains("whisper") && err.message.contains("ffmpeg"), "{}", err.message);
    let s = status(&dir, &Lookup::default());
    assert_eq!(s.state, TranscriberState::Missing);
    assert_eq!(s.message, err.message);

    // whisper alone: ffmpeg is what's missing
    let whisper = stub(&dir, "whisper-cli", WHISPER);
    let look = Lookup { whisper: Some(whisper), ..Lookup::default() };
    let err = Tools::find(&look).expect_err("no ffmpeg").message;
    if cfg!(windows) {
        // read by people who only ran the installer: nothing about other systems' package managers
        assert!(err.contains("ffmpeg isn't installed") && err.contains("README") && !err.contains("nix"), "{err}");
    } else {
        assert!(err.contains("FFMPEG_BIN"), "{err}");
    }
    std::fs::remove_dir_all(&dir).ok();
}

#[tokio::test]
async fn audio_is_converted_with_ffmpeg_and_heard_by_whisper() {
    let dir = scratch("stub");
    let look = on_path(&dir);
    let base = model(&dir, "ggml-base.en.bin");
    assert_eq!(status(&dir, &look).state, TranscriberState::Ready);

    let heard = transcribe(&dir, &look, Bytes::from_static(b"webm-ish")).await.expect("heard");
    assert_eq!(heard.text, "My class is MATH 251, the final is on Friday.");

    let ff = std::fs::read_to_string(dir.join("ffmpeg.txt")).expect("ffmpeg args");
    let ff: Vec<&str> = ff.split_whitespace().collect();
    let input = ff[ff.iter().position(|a| *a == "-i").expect("-i") + 1];
    let wav = *ff.last().expect("output");
    assert!(ff.windows(2).any(|w| w == ["-ar", "16000"]) && ff.windows(2).any(|w| w == ["-ac", "1"]), "{ff:?}");
    assert!(wav.ends_with(".wav"));
    let wh = std::fs::read_to_string(dir.join("whisper.txt")).expect("whisper args");
    assert_eq!(wh.trim(), format!("-m {} -f {wav} -nt -np -l en", base.display()));
    assert!(!Path::new(input).exists() && !Path::new(wav).exists(), "scratch files removed");
    std::fs::remove_dir_all(&dir).ok();
}

#[tokio::test]
async fn refusals_empty_audio_and_a_moment_too_short_to_hear() {
    let dir = scratch("short");
    let look = on_path(&dir);
    model(&dir, "ggml-base.en.bin");
    let err = transcribe(&dir, &look, Bytes::new()).await.expect_err("empty");
    assert_eq!(err.status, StatusCode::BAD_REQUEST);

    // under a third of a second of audio is nothing said; whisper isn't run
    let short = stub(
        &dir,
        "ffmpeg",
        "#!/bin/sh\nfor a; do out=\"$a\"; done\nprintf 'RIFF\\0\\0\\0\\0WAVE' > \"$out\"\nhead -c 3000 /dev/zero >> \"$out\"\n",
    );
    let look = Lookup { ffmpeg: Some(short), ..look };
    assert_eq!(transcribe(&dir, &look, Bytes::from_static(b"click")).await.expect("nothing").text, "");
    assert!(!dir.join("whisper.txt").exists());

    // ffmpeg that can't read the recording, and a whisper that fails, say why
    let broken =
        stub(&dir, "ffmpeg-broken", "#!/bin/sh\necho 'Invalid data found when processing input' >&2\nexit 1\n");
    let err = transcribe(&dir, &Lookup { ffmpeg: Some(broken), ..look.clone() }, Bytes::from_static(b"x"))
        .await
        .expect_err("bad audio");
    assert_eq!(err.status, StatusCode::BAD_REQUEST);
    assert!(err.message.contains("Invalid data"), "{}", err.message);
    let ffmpeg = stub(&dir, "ffmpeg", FFMPEG);
    let failing = stub(&dir, "whisper-broken", "#!/bin/sh\necho 'failed to load model' >&2\nexit 2\n");
    let err =
        transcribe(&dir, &Lookup { ffmpeg: Some(ffmpeg), whisper: Some(failing), ..look }, Bytes::from_static(b"x"))
            .await
            .expect_err("whisper failed");
    assert_eq!(err.status, StatusCode::SERVICE_UNAVAILABLE);
    assert!(err.message.contains("failed to load model"), "{}", err.message);
    std::fs::remove_dir_all(&dir).ok();
}

#[tokio::test]
async fn a_multilingual_model_named_by_path_detects_the_language() {
    let dir = scratch("named");
    let mut look = on_path(&dir);
    let own = dir.join("my-small.bin");
    std::fs::write(&own, b"lmgg").expect("model");
    look.model = Some(own.clone().into_os_string());
    assert_eq!(status(&dir, &look).model, "my-small.bin");
    transcribe(&dir, &look, Bytes::from_static(b"x")).await.expect("heard");
    let wh = std::fs::read_to_string(dir.join("whisper.txt")).expect("whisper args");
    assert!(wh.contains(&format!("-m {} ", own.display())) && wh.trim().ends_with("-l auto"), "{wh}");

    // a named path that isn't there is missing, and is never fetched
    look.model = Some(OsString::from(dir.join("gone.bin")));
    let s = fetch(&dir, &look);
    assert_eq!(s.state, TranscriberState::Missing);
    assert!(s.message.contains("gone.bin"), "{}", s.message);
    std::fs::remove_dir_all(&dir).ok();
}

/// Serves `body` at `/<name>` (with `status`), counting requests.
async fn model_server(name: &'static str, status: StatusCode, body: &'static [u8]) -> String {
    let router = Router::new().route(&format!("/{name}"), get(move || async move { (status, body) }));
    let listener = tokio::net::TcpListener::bind("127.0.0.1:0").await.expect("bind");
    let addr = listener.local_addr().expect("addr");
    tokio::spawn(async move { axum::serve(listener, router).await.expect("serve") });
    format!("http://{addr}/")
}

async fn settled(data: &Path, look: &Lookup) -> Transcriber {
    for _ in 0..200 {
        let s = status(data, look);
        if s.state != TranscriberState::Downloading {
            return s;
        }
        tokio::time::sleep(Duration::from_millis(20)).await;
    }
    panic!("the download never finished");
}

#[tokio::test]
async fn the_model_is_fetched_once_into_models() {
    let dir = scratch("fetch");
    let body: &'static [u8] = b"lmgg and the rest of the weights";
    let url = model_server("ggml-tiny.en.bin", StatusCode::OK, body).await;
    let look = Lookup { url: Some(url), model: Some(OsString::from("tiny.en")), ..on_path(&dir) };

    let before = status(&dir, &look);
    assert_eq!((before.state, before.model.as_str()), (TranscriberState::NoModel, "ggml-tiny.en.bin"));
    // hearing before the model is here starts the download and says so
    let err = transcribe(&dir, &look, Bytes::from_static(b"x")).await.expect_err("no model yet");
    assert_eq!(err.status, StatusCode::SERVICE_UNAVAILABLE);
    assert!(err.message.contains("ggml-tiny.en.bin"), "{}", err.message);
    let after = settled(&dir, &look).await;
    assert_eq!(after.state, TranscriberState::Ready, "{}", after.message);
    assert_eq!(std::fs::read(dir.join("models/ggml-tiny.en.bin")).expect("model"), body);
    assert!(!dir.join("models/ggml-tiny.en.bin.part").exists());
    // fetching again changes nothing
    assert_eq!(fetch(&dir, &look).state, TranscriberState::Ready);
    std::fs::remove_dir_all(&dir).ok();
}

#[tokio::test]
async fn a_failed_download_says_why_and_leaves_nothing_behind() {
    let dir = scratch("fetch-bad");
    let missing = model_server("other.bin", StatusCode::OK, b"lmgg").await;
    let look = Lookup { url: Some(missing), ..on_path(&dir) };
    assert_eq!(fetch(&dir, &look).state, TranscriberState::Downloading);
    let s = settled(&dir, &look).await;
    assert_eq!(s.state, TranscriberState::Failed);
    assert!(s.message.contains("404"), "{}", s.message);

    // a page that isn't a model (a login wall, an HTML error) isn't kept
    let html = model_server("ggml-base.en.bin", StatusCode::OK, b"<!doctype html>nope").await;
    let look = Lookup { url: Some(html), ..look };
    fetch(&dir, &look);
    let s = settled(&dir, &look).await;
    assert_eq!(s.state, TranscriberState::Failed);
    assert!(!dir.join("models/ggml-base.en.bin").exists() && !dir.join("models/ggml-base.en.bin.part").exists());
    std::fs::remove_dir_all(&dir).ok();
}

#[tokio::test]
async fn the_route_takes_audio_and_says_its_state() {
    let app = app("http://127.0.0.1:9", "stt");
    let (base, client) = serve(&app).await;
    let client = client.build().expect("client");

    let empty =
        client.post(format!("{base}/api/transcribe")).header("content-type", "audio/webm").send().await.expect("sent");
    assert_eq!(empty.status(), StatusCode::BAD_REQUEST);
    assert!(!empty.json::<ApiError>().await.expect("error").message.is_empty());
    let big = client.post(format!("{base}/api/transcribe")).body(vec![0u8; MAX_BYTES + 1]).send().await.expect("sent");
    assert_eq!(big.status(), StatusCode::PAYLOAD_TOO_LARGE);

    // whatever is installed here, the state reads (and a GET never starts a download)
    let s: Transcriber =
        client.get(format!("{base}/api/transcribe")).send().await.expect("sent").json().await.expect("state");
    assert_ne!(s.state, TranscriberState::Downloading);
    assert!(!app.data.join("models").exists() || s.state == TranscriberState::Ready);

    // like every write, only from CRAM's own pages
    let other = reqwest::Client::new()
        .post(format!("{base}/api/transcribe"))
        .header("origin", "https://example.com")
        .body("audio")
        .send()
        .await
        .expect("sent");
    assert_eq!(other.status(), StatusCode::FORBIDDEN);
    std::fs::remove_dir_all(&app.data).ok();
}

#[tokio::test]
async fn a_real_whisper_hears_silence_as_nothing() {
    let dir = scratch("real");
    let look = Lookup::env();
    let named_file = look.model.as_ref().is_some_and(|m| Path::new(m).is_file());
    if Tools::find(&look).is_err() || !named_file {
        eprintln!("no whisper-cli and ffmpeg with CRAM_WHISPER_MODEL naming a model file here: skipped");
        std::fs::remove_dir_all(&dir).ok();
        return;
    }
    // two seconds of 16 kHz silence as a WAV
    let mut wav = Vec::new();
    let pcm = 16_000 * 2 * 2;
    for part in [
        &b"RIFF"[..],
        &(36 + pcm as u32).to_le_bytes(),
        b"WAVEfmt ",
        &16u32.to_le_bytes(),
        &1u16.to_le_bytes(),
        &1u16.to_le_bytes(),
    ] {
        wav.extend_from_slice(part);
    }
    for part in [
        &16_000u32.to_le_bytes()[..],
        &32_000u32.to_le_bytes(),
        &2u16.to_le_bytes(),
        &16u16.to_le_bytes(),
        b"data",
        &(pcm as u32).to_le_bytes(),
    ] {
        wav.extend_from_slice(part);
    }
    wav.resize(wav.len() + pcm, 0);
    let heard = transcribe(&dir, &look, Bytes::from(wav)).await.expect("transcribed");
    assert!(heard.text.split_whitespace().count() <= 3, "{:?}", heard.text);
    std::fs::remove_dir_all(&dir).ok();
}
