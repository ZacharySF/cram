//! The card writer against a stand-in omp (a shell script speaking just enough RPC to deliver `submit_card` calls from
//! a file), what it accepts, the route, and the card left as it was.

use std::os::unix::fs::PermissionsExt;
use std::path::{Path, PathBuf};
use std::sync::Arc;

use contract::*;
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
/// `submit_card` call in `calls.jsonl`. What it is sent goes to `in.jsonl`, its command line to `args.txt`.
const STUB: &str = r#"#!/bin/sh
dir="$(dirname "$0")"
n=0
call() {
  n=$((n+1))
  args=$(sed -n "${n}p" "$dir/calls.jsonl")
  echo "{\"type\":\"host_tool_call\",\"id\":\"h$n\",\"toolCallId\":\"t$n\",\"toolName\":\"submit_card\",\"arguments\":$args}"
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
        auth: Default::default(),
        together: Default::default(),
    })
}

fn data(tag: &str) -> PathBuf {
    let data = std::env::temp_dir().join(format!("cram-rewrite-{tag}-{}", new_id()));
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

fn read(dir: &Path, file: &str) -> String {
    std::fs::read_to_string(dir.join(file)).unwrap_or_default()
}

/// A course with one unit and one basic card; the card.
async fn card(app: &Arc<App>) -> Card {
    let course = app
        .create_course(NewCourse {
            title: "C++".into(),
            subject: "CSCE 121".into(),
            exam_at: None,
            exam_label: String::new(),
            settings: None,
            visibility: None,
        })
        .await
        .expect("course");
    let unit = app
        .create_unit(
            course.id.clone(),
            UnitInput {
                title: "Pointers".into(),
                summary: "Addresses and indirection.".into(),
                objectives: vec!["Dereference a pointer".into()],
                est_minutes: 30,
                weight: 1,
                module: "Memory".into(),
                source_refs: vec![],
            },
        )
        .await
        .expect("unit");
    let input = CardInput {
        unit_id: unit.id.clone(),
        kind: CardKind::Basic,
        front: "What does `*p` give when `p` points to `x`?".into(),
        back: "The value of `x`.".into(),
        explanation: "`*` dereferences.".into(),
        hint: String::new(),
        source_locator: String::new(),
        provenance: None,
    };
    app.create_cards(unit.id, vec![input], Origin::User).await.expect("cards").remove(0)
}

fn old() -> CardDraft {
    CardDraft {
        kind: CardKind::Basic,
        front: "What is 2 + 2?".into(),
        back: "4".into(),
        explanation: String::new(),
        hint: String::new(),
    }
}

#[test]
fn a_new_card_is_checked_before_it_is_shown() {
    let good = validate(
        json!({ "kind": "basic", "front": " What is 2+2? ", "back": "4\n", "explanation": "", "hint": "" }),
        &old(),
    )
    .expect("valid");
    assert_eq!((good.front.as_str(), good.back.as_str()), ("What is 2+2?", "4"), "trimmed");
    let cloze = |front: &str| validate(json!({ "kind": "cloze", "front": front, "back": "" }), &old());
    assert!(cloze("2 + 2 = {{4}}").is_ok(), "a cloze needs no back");
    assert!(cloze("2 + 2 = 4").unwrap_err().contains("at least one blank"));
    assert!(cloze("2 + 2 = {{4").unwrap_err().contains("never closed"));
    assert!(cloze("2 + 2 = {{ }}").unwrap_err().contains("empty"));
    let e = validate(json!({ "kind": "basic", "front": "", "back": "4" }), &old()).unwrap_err();
    assert!(e.contains("front"), "{e}");
    let e = validate(json!({ "kind": "explain", "front": "Explain why", "back": " " }), &old()).unwrap_err();
    assert!(e.contains("back"), "{e}");
    let e = validate(json!({ "kind": "riddle", "front": "x", "back": "y" }), &old()).unwrap_err();
    assert!(e.contains(TOOL), "{e}");
    let same = json!({ "kind": "basic", "front": "What is 2 + 2?", "back": "4", "explanation": "", "hint": "" });
    assert!(validate(same, &old()).unwrap_err().contains("as it is now"));
    let long = json!({ "kind": "basic", "front": "x".repeat(MAX_FIELD + 1), "back": "4" });
    assert!(validate(long, &old()).unwrap_err().contains("too long"));
}

#[test]
fn blanks_are_read_in_order() {
    assert_eq!(blanks("a {{b}} c {{ d }}"), Some(vec!["b", "d"]));
    assert_eq!(blanks("none"), Some(vec![]));
    assert_eq!(blanks("{{open"), None);
}

#[tokio::test]
async fn the_route_proposes_a_card_and_saves_nothing() {
    let (app, bin) = stubbed(
        "route",
        &[
            // a cloze without a blank goes back to be fixed
            json!({ "kind": "cloze", "front": "`*p` gives the value of x", "back": "", "explanation": "", "hint": "" }),
            json!({ "kind": "cloze", "front": "`*p` gives {{the value of `x`}}", "back": "", "explanation": "`*` follows the address.", "hint": "Star = go there." }),
        ],
    );
    let card = card(&app).await;
    let (base, client) = crate::guard::tests::serve(&app).await;
    let res = client
        .build()
        .expect("client")
        .post(format!("{base}/api/cards/{}/rewrite", card.id))
        .json(&json!({ "ask": "Make it shorter" }))
        .send()
        .await
        .expect("sent");
    assert_eq!(res.status(), reqwest::StatusCode::OK);
    let draft: CardDraft = res.json().await.expect("a draft");
    assert_eq!(
        draft,
        CardDraft {
            kind: CardKind::Cloze,
            front: "`*p` gives {{the value of `x`}}".into(),
            back: String::new(),
            explanation: "`*` follows the address.".into(),
            hint: "Star = go there.".into(),
        }
    );
    let sent = read(&bin, "in.jsonl");
    assert!(sent.contains(r#""name":"submit_card""#), "the tool is set: {sent}");
    assert!(sent.contains("Make it shorter") && sent.contains("Pointers"), "the ask and unit go to omp: {sent}");
    assert!(sent.contains(r#""isError":true"#) && sent.contains("at least one blank"), "{sent}");
    let run = read(&bin, "args.txt");
    assert!(run.contains("--no-session") && run.contains("--thinking low"), "{run}");

    // the card is as it was
    let id = card.id.clone();
    let stored = app.db.call(move |c| db::card(c, &id)).await.expect("card");
    assert_eq!((stored.kind, stored.front), (CardKind::Basic, card.front));
    std::fs::remove_dir_all(&app.data).ok();
}

#[tokio::test]
async fn without_omp_or_an_ask_nothing_is_proposed() {
    let app = app(None, data("off"));
    let card = card(&app).await;
    let e = rewrite(&app, &card.id, "Make this easier").await.unwrap_err();
    assert_eq!(e.status, axum::http::StatusCode::SERVICE_UNAVAILABLE);
    assert!(e.message.contains("omp is off"), "{}", e.message);
    assert_eq!(rewrite(&app, &card.id, "  ").await.unwrap_err().status, axum::http::StatusCode::BAD_REQUEST);
    let long = "word ".repeat(400);
    assert_eq!(rewrite(&app, &card.id, &long).await.unwrap_err().status, axum::http::StatusCode::BAD_REQUEST);
    assert_eq!(rewrite(&app, "nope", "Make this easier").await.unwrap_err().status, axum::http::StatusCode::NOT_FOUND);
    std::fs::remove_dir_all(&app.data).ok();
}
