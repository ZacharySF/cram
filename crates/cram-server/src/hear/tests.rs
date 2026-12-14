//! The hearer against a stand-in omp (a shell script speaking just enough RPC to deliver `submit_heard` calls from a
//! file), what it makes of the arguments, and New course without omp.

use std::os::unix::fs::PermissionsExt;
use std::path::{Path, PathBuf};
use std::sync::Arc;

use chrono::{Duration as Days, Local};
use serde_json::json;
use tokio::sync::broadcast;
use tokio_util::sync::CancellationToken;

use super::*;
use crate::agent::Agents;
use crate::app::{App, new_id};
use crate::db::Db;
use crate::share::Imports;
use crate::share_client::ShareClient;

/// An omp that answers every command, lists one model, and on each prompt (or each refused call) makes the next
/// `submit_heard` call in `calls.jsonl`. What it is sent goes to `in.jsonl`, its command line to `args.txt`.
const STUB: &str = r#"#!/bin/sh
dir="$(dirname "$0")"
n=0
call() {
  n=$((n+1))
  args=$(sed -n "${n}p" "$dir/calls.jsonl")
  echo "{\"type\":\"host_tool_call\",\"id\":\"h$n\",\"toolCallId\":\"t$n\",\"toolName\":\"submit_heard\",\"arguments\":$args}"
}
echo "$@" >> "$dir/args.txt"
echo '{"type":"ready"}'
while IFS= read -r line; do
  printf '%s\n' "$line" >> "$dir/in.jsonl"
  case "$line" in
    *'"type":"host_tool_result"'*)
      case "$line" in
        *'"isError":true'*) call ;;
        *) echo '{"type":"prompt_result","id":"p1","status":"completed"}' ;;
      esac ;;
    *)
      id=$(printf '%s' "$line" | sed -n 's/.*"id":"\(c[0-9]*\)".*/\1/p')
      case "$line" in
        *'"type":"get_available_models"'*) echo "{\"type\":\"response\",\"id\":\"$id\",\"success\":true,\"data\":{\"models\":[{\"provider\":\"stub\",\"id\":\"m\"}]}}" ;;
        *) echo "{\"type\":\"response\",\"id\":\"$id\",\"success\":true}" ;;
      esac
      case "$line" in *'"type":"prompt"'*) call ;; esac ;;
  esac
done
"#;

fn app(omp: Option<PathBuf>, data: PathBuf) -> Arc<App> {
    let (events, _) = broadcast::channel(64);
    Arc::new(App {
        db: Db::open(&data.join("cram.db")).expect("db"),
        events,
        data,
        agents: Agents::new(omp),
        shutdown: CancellationToken::new(),
        share: ShareClient::new("http://127.0.0.1:9"),
        imports: Imports::default(),
        fitting: Default::default(),
        together: Default::default(),
        auth: Default::default(),
    })
}

fn data(tag: &str) -> PathBuf {
    let data = std::env::temp_dir().join(format!("cram-hear-{tag}-{}", new_id()));
    std::fs::create_dir_all(data.join("courses")).expect("data dir");
    data
}

/// An app whose omp is the stub, delivering `calls` in order.
fn stubbed(tag: &str, calls: &[Value]) -> (Arc<App>, PathBuf) {
    let data = data(tag);
    let bin = data.join("bin");
    std::fs::create_dir_all(&bin).expect("bin");
    let omp = bin.join("omp");
    std::fs::write(&omp, STUB).expect("stub");
    std::fs::set_permissions(&omp, std::fs::Permissions::from_mode(0o755)).expect("chmod");
    let lines: Vec<String> = calls.iter().map(Value::to_string).collect();
    std::fs::write(bin.join("calls.jsonl"), lines.join("\n") + "\n").expect("calls");
    (app(Some(omp), data), bin)
}

fn day_in(days: i64) -> String {
    (Local::now() + Days::days(days)).format("%Y-%m-%d").to_string()
}

fn read(dir: &Path, file: &str) -> String {
    std::fs::read_to_string(dir.join(file)).unwrap_or_default()
}

#[tokio::test]
async fn the_hearer_picks_out_the_chips_from_what_was_said() {
    let exam = day_in(9);
    let said = "math two fifty one calc three the final is on the 18th at 9 am it covers vectors partial \
                derivatives and the chain rule im worried about lagrange multipliers we use stewart chapters 12 \
                to 16 and i can do like 45 minutes a day";
    let (app, bin) = stubbed(
        "picks",
        &[json!({
            "course": "  MATH   251 ",
            "subject": "Calculus III",
            "examAt": format!("{exam}T09:00"),
            "examLabel": "Final exam",
            "minutesPerDay": 45,
            "topics": ["Vectors", "Partial derivatives", "partial derivatives", "The chain rule.", "", "Lagrange multipliers"],
            "worries": ["Lagrange multipliers"],
            "materialHints": ["Stewart, chapters 12 to 16"]
        })],
    );
    let heard = hear(&app, said).await.expect("heard");
    assert_eq!(
        heard,
        Heard {
            course: "MATH 251".into(),
            subject: "Calculus III".into(),
            exam_label: "Final exam".into(),
            exam_day: Some(exam),
            exam_time: Some("09:00".into()),
            minutes_per_day: Some(45),
            // said once each, no empty ones, and a worry is not also a topic
            topics: vec!["Vectors".into(), "Partial derivatives".into(), "The chain rule".into()],
            worries: vec!["Lagrange multipliers".into()],
            material_hints: vec!["Stewart, chapters 12 to 16".into()],
        }
    );

    // a worker with only its tool, little thinking, the learner's words in the prompt
    let args = read(&bin, "args.txt");
    let run = args.lines().find(|l| l.contains("--system-prompt")).expect("the hearer ran");
    assert!(run.contains("--no-tools") && run.contains("--no-session") && run.contains("--thinking low"), "{run}");
    let sent = read(&bin, "in.jsonl");
    assert!(sent.contains(r#""name":"submit_heard""#), "the tool is set: {sent}");
    assert!(sent.contains("lagrange multipliers we use stewart"), "the words go to omp: {sent}");
    // the prompt file is gone once omp has it
    let prompts: Vec<_> = std::fs::read_dir(app.data.join("prompts")).expect("prompts").collect();
    assert!(prompts.is_empty());
    std::fs::remove_dir_all(&app.data).ok();
}

#[tokio::test]
async fn a_date_in_the_past_goes_back_to_the_hearer_to_fix() {
    let (yesterday, ahead) = (day_in(-1), day_in(20));
    let (app, bin) = stubbed(
        "past",
        &[
            json!({ "course": "PHYS 206", "examAt": yesterday, "minutesPerDay": 0 }),
            json!({ "course": "PHYS 206", "examAt": ahead, "minutesPerDay": 0 }),
        ],
    );
    let heard = hear(&app, "phys 206 exam is the 3rd").await.expect("heard");
    assert_eq!(
        (heard.course.as_str(), heard.exam_day.as_deref(), heard.exam_time),
        ("PHYS 206", Some(ahead.as_str()), None)
    );
    assert_eq!(heard.minutes_per_day, None, "0 is not said");
    let sent = read(&bin, "in.jsonl");
    assert!(sent.contains(r#""isError":true"#) && sent.contains("before today"), "{sent}");
    std::fs::remove_dir_all(&app.data).ok();
}

#[tokio::test]
async fn a_hearer_that_keeps_getting_it_wrong_is_an_error_new_course_can_skip() {
    let bad = json!({ "course": "ECEN 214", "examAt": "next friday" });
    let (app, _) = stubbed("wrong", &[bad.clone(), bad]);
    let e = hear(&app, "ecen 214 next friday").await.unwrap_err();
    assert_eq!(e.status, axum::http::StatusCode::SERVICE_UNAVAILABLE);
    assert!(e.message.contains("YYYY-MM-DD"), "{}", e.message);
    std::fs::remove_dir_all(&app.data).ok();
}

#[tokio::test]
async fn without_omp_nothing_is_heard_and_nothing_waits() {
    let app = app(None, data("off"));
    let e = hear(&app, "MATH 251, the final is Dec 18").await.unwrap_err();
    assert_eq!(e.status, axum::http::StatusCode::SERVICE_UNAVAILABLE, "New course goes straight to its steps");
    assert!(e.message.contains("omp is off"), "{}", e.message);
    // nothing said: nothing to hear, and no agent asked
    assert_eq!(hear(&app, "  \n ").await.expect("empty"), Heard::default());
    let long = "word ".repeat(2000);
    assert_eq!(hear(&app, &long).await.unwrap_err().status, axum::http::StatusCode::BAD_REQUEST);
    std::fs::remove_dir_all(&app.data).ok();
}

#[test]
fn the_exam_day_and_time_are_read_strictly() {
    // 2026-12-10, 12:00 UTC
    let clock = Clock { now: 1_796_904_000_000, offset_min: 0 };
    let at = |s: &str| exam_at(s, clock);
    assert_eq!(at(""), Ok((None, None)));
    assert_eq!(at("2026-12-10"), Ok((Some("2026-12-10".into()), None)), "today is fine");
    assert_eq!(at("2026-12-18T09:00"), Ok((Some("2026-12-18".into()), Some("09:00".into()))));
    assert_eq!(at("2026-12-18 14:30:00"), Ok((Some("2026-12-18".into()), Some("14:30".into()))));
    assert!(at("2026-12-09").unwrap_err().contains("before today"));
    for wrong in ["Dec 18", "2026-13-01", "2026-12-18T9am", "18/12/2026"] {
        assert!(at(wrong).unwrap_err().contains("YYYY-MM-DD"), "{wrong}");
    }
    let too_many = validate(json!({ "minutesPerDay": 900 }), clock).unwrap_err();
    assert!(too_many.contains("0 to 600"), "{too_many}");
    let long = validate(json!({ "course": "x".repeat(100), "topics": vec!["t"; 20] }), clock).expect("valid");
    assert_eq!(
        (long.course.chars().count(), long.topics.len()),
        (40, 1),
        "clipped, and one topic said 20 times is one"
    );
}
