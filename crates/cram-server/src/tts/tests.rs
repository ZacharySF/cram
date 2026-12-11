//! Finding Piper and a voice, the command line and the cache against a stand-in Piper, the route's refusals, and a
//! real Piper when one is installed (`PIPER_BIN` or `piper` on PATH, and `CRAM_VOICE`).

use std::os::unix::fs::PermissionsExt;

use contract::ApiError;
use reqwest::StatusCode;

use super::*;
use crate::app::new_id;
use crate::guard::tests::serve;
use crate::share::tests::app;

/// A Piper that logs its arguments and what it was told, and writes a tiny WAV-shaped clip where it is asked to.
const STUB: &str = r#"#!/bin/sh
dir="$(dirname "$0")"
echo "$@" >> "$dir/args.txt"
cat >> "$dir/in.txt"
printf 'RIFF\0\0\0\0WAVEstub' > "$4"
"#;

fn scratch(tag: &str) -> PathBuf {
    let dir = std::env::temp_dir().join(format!("cram-tts-{tag}-{}", new_id()));
    std::fs::create_dir_all(&dir).expect("scratch dir");
    dir
}

fn stub(dir: &Path, script: &str) -> PathBuf {
    let bin = dir.join("piper");
    std::fs::write(&bin, script).expect("stub");
    std::fs::set_permissions(&bin, std::fs::Permissions::from_mode(0o755)).expect("chmod");
    bin
}

fn voice(dir: &Path, name: &str) -> PathBuf {
    let model = dir.join(format!("{name}.onnx"));
    std::fs::write(&model, b"onnx").expect("model");
    std::fs::write(config_of(&model), b"{}").expect("config");
    model
}

#[tokio::test]
async fn no_piper_or_no_voice_is_a_503_that_says_what_to_install() {
    let dir = scratch("missing");
    let none = speak(&dir, &Lookup::default(), "Hello.").await.expect_err("no piper");
    assert_eq!(none.status, StatusCode::SERVICE_UNAVAILABLE);
    assert!(none.message.contains("PIPER_BIN"), "{}", none.message);

    let bin = stub(&dir, STUB);
    let look = Lookup { bin: Some(bin.clone()), ..Lookup::default() };
    let voiceless = speak(&dir, &look, "Hello.").await.expect_err("no voice");
    assert_eq!(voiceless.status, StatusCode::SERVICE_UNAVAILABLE);
    assert!(voiceless.message.contains("voices"), "{}", voiceless.message);

    // a model without its .onnx.json is no voice either
    std::fs::create_dir_all(dir.join("voices")).expect("voices");
    std::fs::write(dir.join("voices/lone.onnx"), b"onnx").expect("model");
    assert_eq!(speak(&dir, &look, "Hello.").await.expect_err("no config").status, StatusCode::SERVICE_UNAVAILABLE);
    let named = Lookup { voice: Some(dir.join("voices/lone.onnx")), ..look };
    let err = speak(&dir, &named, "Hello.").await.expect_err("no config");
    assert!(err.message.contains(".onnx.json"), "{}", err.message);
    std::fs::remove_dir_all(&dir).ok();
}

#[tokio::test]
async fn piper_is_found_on_path_with_the_first_voice_and_said_once_per_text() {
    let dir = scratch("stub");
    stub(&dir, STUB);
    let voices = dir.join("voices");
    std::fs::create_dir_all(&voices).expect("voices");
    let amy = voice(&voices, "b-amy");
    voice(&voices, "c-lessac");
    std::fs::write(voices.join("a-half.onnx"), b"no config beside it").expect("half");
    let look = Lookup { path: Some(OsString::from(format!("/nonexistent:{}", dir.display()))), ..Lookup::default() };

    let wav = speak(&dir, &look, "  Hello,\n  cat!  ").await.expect("said");
    assert!(wav.starts_with(b"RIFF"));
    let args = std::fs::read_to_string(dir.join("args.txt")).expect("args");
    let (start, out) = args.trim().rsplit_once(' ').expect("an output path");
    assert_eq!(start, format!("--model {} --output_file", amy.display()));
    assert!(out.ends_with(".wav") && !Path::new(out).exists(), "a scratch file, removed after: {out}");
    assert_eq!(std::fs::read_to_string(dir.join("in.txt")).expect("stdin"), "Hello, cat!\n");

    // said again: from memory, Piper isn't run
    assert_eq!(speak(&dir, &look, "Hello, cat!").await.expect("cached"), wav);
    assert_eq!(std::fs::read_to_string(dir.join("args.txt")).expect("args").lines().count(), 1);
    speak(&dir, &look, "Something else.").await.expect("said");
    assert_eq!(std::fs::read_to_string(dir.join("args.txt")).expect("args").lines().count(), 2);
    std::fs::remove_dir_all(&dir).ok();
}

#[tokio::test]
async fn a_piper_that_fails_or_writes_no_wav_is_a_503_with_its_last_words() {
    let dir = scratch("broken");
    let model = voice(&dir, "v");
    let bin = stub(&dir, "#!/bin/sh\ncat > /dev/null\necho 'Unable to load voice' >&2\nexit 1\n");
    let look = Lookup { bin: Some(bin), voice: Some(model.clone()), path: None };
    let err = speak(&dir, &look, "Hi.").await.expect_err("failed");
    assert_eq!(err.status, StatusCode::SERVICE_UNAVAILABLE);
    assert!(err.message.contains("Unable to load voice"), "{}", err.message);

    let bin = stub(&dir, "#!/bin/sh\ncat > /dev/null\necho '/tmp/out.wav'\n");
    let look = Lookup { bin: Some(bin), voice: Some(model), path: None };
    assert_eq!(speak(&dir, &look, "Hi.").await.expect_err("no wav").status, StatusCode::SERVICE_UNAVAILABLE);
    std::fs::remove_dir_all(&dir).ok();
}

#[tokio::test]
async fn the_route_caps_the_words_and_says_503_without_a_voice() {
    let app = app("http://127.0.0.1:9", "tts");
    let (base, client) = serve(&app).await;
    let client = client.build().expect("client");
    let post = |text: String| client.post(format!("{base}/api/tts")).json(&contract::TtsRequest { text }).send();

    let long = post("meow ".repeat(MAX_CHARS / 4)).await.expect("sent");
    assert_eq!(long.status(), StatusCode::BAD_REQUEST);
    assert!(long.json::<ApiError>().await.expect("error").message.contains("2000"));
    assert_eq!(post("  ".into()).await.expect("sent").status(), StatusCode::BAD_REQUEST);

    // a fresh data dir has no voices: unless CRAM_VOICE names one, Piper can't speak whether or not it is installed
    if Lookup::env().voice.is_none() {
        let res = post("Hello.".into()).await.expect("sent");
        assert_eq!(res.status(), StatusCode::SERVICE_UNAVAILABLE);
        assert!(!res.json::<ApiError>().await.expect("error").message.is_empty());
    } else {
        eprintln!("CRAM_VOICE is set: the route's 503 isn't checked");
    }

    // like every write, only from CRAM's own pages
    let other = reqwest::Client::new()
        .post(format!("{base}/api/tts"))
        .header("origin", "https://example.com")
        .json(&contract::TtsRequest { text: "Hello.".into() })
        .send()
        .await
        .expect("sent");
    assert_eq!(other.status(), StatusCode::FORBIDDEN);
    std::fs::remove_dir_all(&app.data).ok();
}

#[tokio::test]
async fn a_real_piper_says_a_sentence() {
    let dir = scratch("real");
    let Ok(piper) = Piper::find(&Lookup::env(), &dir) else {
        eprintln!("no Piper and voice here (PIPER_BIN or piper on PATH, and CRAM_VOICE): skipped");
        std::fs::remove_dir_all(&dir).ok();
        return;
    };
    let wav = piper.say("Meow. The derivative of x squared is two x.").await.expect("spoken");
    assert!(wav.starts_with(b"RIFF") && &wav[8..12] == b"WAVE");
    // more than a second of 16-bit audio at Piper's 16 or 22 kHz
    assert!(wav.len() > 32_000, "{} bytes", wav.len());
    std::fs::remove_dir_all(&dir).ok();
}
