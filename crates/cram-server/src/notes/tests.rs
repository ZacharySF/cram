//! The notes writer against a stand-in omp (a shell script speaking just enough RPC to deliver `submit_notes` calls
//! from a file, in order across processes), a book whose page map and pages are already cached, the routes, and the
//! states a unit's notes go through.

use std::os::unix::fs::PermissionsExt;
use std::path::{Path, PathBuf};
use std::sync::Arc;
use std::time::Duration;

use serde_json::{Value, json};
use tokio::sync::broadcast;
use tokio_util::sync::CancellationToken;

use super::*;
use crate::agent::Agents;
use crate::app::{App, new_id, now_ms};
use crate::db::{self, Db};
use crate::share::Imports;
use crate::share_client::ShareClient;

/// An omp that answers every command, lists one model, and on each prompt (or each refused call) makes the next
/// `submit_notes` call (or the tool named in a `tool` file) in `calls.jsonl`, counting on from the last process (`n`);
/// with a `slow` file it waits a moment first. What it is sent goes to `in.jsonl`, its command lines to `args.txt`.
const STUB: &str = r#"#!/bin/sh
dir="$(dirname "$0")"
call() {
  [ -f "$dir/slow" ] && sleep 1
  n=$(cat "$dir/n" 2>/dev/null || echo 0)
  n=$((n+1))
  echo "$n" > "$dir/n"
  args=$(sed -n "${n}p" "$dir/calls.jsonl")
  tool=$(cat "$dir/tool" 2>/dev/null || echo submit_notes)
  echo "{\"type\":\"host_tool_call\",\"id\":\"h$n\",\"toolCallId\":\"t$n\",\"toolName\":\"$tool\",\"arguments\":$args}"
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

/// The book's four pages: two front pages, then printed pages 1 and 2.
const PAGES: [&str; 4] = [
    "Contents",
    "Preface",
    "1\n\nSECTION 1.1 Implicit Differentiation\nInstead we can use the method of implicit differ-\nentiation. This consists of differentiating both sides of the equation with respect to x.",
    "2\n\nCHAPTER 1\nThe tangent line at a point has the slope found by solving for y prime.",
];

fn app(omp: Option<PathBuf>, data: PathBuf) -> Arc<App> {
    let (events, _) = broadcast::channel(256);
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

/// An app whose omp is the stub, and the stub's directory.
pub(super) fn stubbed(tag: &str) -> (Arc<App>, PathBuf) {
    let data = std::env::temp_dir().join(format!("cram-notes-{tag}-{}", new_id()));
    let bin = data.join("bin");
    std::fs::create_dir_all(&bin).expect("bin");
    let omp = bin.join("omp");
    std::fs::write(&omp, STUB).expect("stub");
    std::fs::set_permissions(&omp, std::fs::Permissions::from_mode(0o755)).expect("chmod");
    (app(Some(omp), data), bin)
}

pub(super) fn calls(bin: &Path, calls: &[Value]) {
    let lines: Vec<String> = calls.iter().map(Value::to_string).collect();
    std::fs::write(bin.join("calls.jsonl"), lines.join("\n") + "\n").expect("calls");
}

fn notes(body: &str) -> Value {
    json!({ "notes": body })
}

pub(super) fn read(dir: &Path, file: &str) -> String {
    std::fs::read_to_string(dir.join(file)).unwrap_or_default()
}

/// A course with a mapped PDF book and a quiz key photo, and a unit with two goals citing both: (unit, book id).
pub(super) async fn fixture(app: &Arc<App>) -> (Unit, String) {
    let course = app
        .create_course(NewCourse {
            title: "MATH 151".into(),
            subject: "Calculus".into(),
            exam_at: None,
            exam_label: String::new(),
            settings: None,
            visibility: None,
        })
        .await
        .expect("course");
    let dir = app.sources_dir(&course.id);
    std::fs::create_dir_all(&dir).expect("sources");
    let source = |name: &str, bytes: &[u8]| {
        let path = dir.join(name);
        std::fs::write(&path, bytes).expect("file");
        Source {
            id: new_id(),
            course_id: course.id.clone(),
            name: name.into(),
            kind: SourceKind::Textbook,
            path: path.display().to_string(),
            bytes: bytes.len() as u64,
            added_at: now_ms(),
            accepted: true,
            priority: false,
            note: String::new(),
        }
    };
    let book = source("Book.pdf", b"%PDF-1.4 stand-in");
    let key = source("key.jpeg", b"jpeg");
    std::fs::create_dir_all(crate::pagemap::cache(app, &book).parent().expect("dir")).expect("pages dir");
    std::fs::write(crate::pagemap::cache(app, &book), PAGES.join("\u{c}") + "\u{c}").expect("pages");
    let map = cram_core::pagemap::build(&PAGES, Some(["i", "ii", "1", "2"].map(String::from).to_vec()));
    let (b, k) = (book.clone(), key.clone());
    app.db
        .call(move |c| {
            db::insert_source(c, &b)?;
            db::insert_source(c, &k)?;
            db::set_page_map(c, &b.id, b.bytes, &map, now_ms())
        })
        .await
        .expect("sources");
    let unit = app
        .create_unit(
            course.id.clone(),
            UnitInput {
                title: "Implicit differentiation".into(),
                summary: "Derivatives of curves given by equations.".into(),
                objectives: vec!["Find dy/dx implicitly".into(), "Find the tangent line".into()],
                est_minutes: 30,
                weight: 2,
                module: "Derivatives".into(),
                source_refs: vec![
                    SourceRef { source_id: book.id.clone(), locator: "Book §1.1, pp. 1–2".into() },
                    SourceRef { source_id: key.id.clone(), locator: "Quiz 4 key #1".into() },
                ],
            },
        )
        .await
        .expect("unit");
    (unit, book.id)
}

fn good(book: &str) -> String {
    format!(
        "## Implicit differentiation {{goals 1}}\nDifferentiate both sides [p. 1](source:{book}?page=3 \"the method of implicit differentiation\").\n\n\
         :::example Find $y'$ for $x^2 + y^2 = 25$.\n1. $2x + 2yy' = 0$ — differentiate both sides\n2. $y' = -x/y$ — solve\n:::\n\n\
         ## Tangent lines {{goals 2}}\nSolve for $y'$, then use point-slope [p. 2](source:{book}?page=4 \"solving for y prime\")."
    )
}

fn summary(book: &str) -> String {
    format!(
        "## Implicit differentiation {{goals 1}}\nDifferentiate both sides [p. 1](source:{book}?page=3).\n\n\
         ## Tangent lines {{goals 2}}\nFind $y'$, then point-slope [p. 2](source:{book}?page=4)."
    )
}

/// The notes once their writer is done.
async fn settled(app: &Arc<App>, unit_id: &str) -> UnitNotes {
    for _ in 0..400 {
        let n = get(app, unit_id.to_owned()).await.expect("notes");
        if n.status != NotesStatus::Writing {
            return n;
        }
        tokio::time::sleep(Duration::from_millis(50)).await;
    }
    panic!("the notes are still being written");
}

#[tokio::test]
async fn notes_are_written_from_the_pages_checked_fixed_once_and_shortened() {
    let (app, bin) = stubbed("write");
    let (unit, book) = fixture(&app).await;
    let bad = format!(
        "## Implicit differentiation {{goals 1}}\nUse [p. 1](source:{book}?page=3 \"the method of explicit differentiation\")."
    );
    calls(&bin, &[notes(&bad), notes(&good(&book)), notes(&summary(&book))]);
    assert_eq!(get(&app, unit.id.clone()).await.expect("notes").status, NotesStatus::Missing);

    let started = write(&app, unit.id.clone()).await.expect("started");
    assert_eq!(started.status, NotesStatus::Writing);
    let done = settled(&app, &unit.id).await;
    assert_eq!(done.status, NotesStatus::Ready, "{}", done.error);
    assert_eq!(done.detailed, good(&book));
    assert_eq!(done.summary, summary(&book));
    let check = done.check.expect("a check");
    assert_eq!(check.covered, [1, 2]);
    assert_eq!((check.quotes, check.quotes_found), (2, 2));
    assert!(check.misses.is_empty(), "{:?}", check.misses);
    assert_eq!(check.read, ["Book.pdf pp. 1–2"]);
    assert_eq!(check.unchecked, "");
    assert!(done.written_at.is_some());

    let sent = read(&bin, "in.jsonl");
    // the writer gets each page's text with its PDF and printed page, and the sources it can't check
    assert!(sent.contains("PDF page 3 = printed p. 1") && sent.contains("solving for y prime"), "{sent}");
    assert!(sent.contains("key.jpeg"), "{sent}");
    // the checker's list went back once
    assert!(sent.contains(r#""isError":true"#), "{sent}");
    assert!(sent.contains("Goal 2 (Find the tangent line) has no part"), "{sent}");
    assert!(sent.contains("the method of explicit differentiation"), "{sent}");
    // after omp is probed: the writer, then the summary, which is cheap
    let args = read(&bin, "args.txt");
    let runs: Vec<&str> = args.lines().filter(|l| l.contains("--system-prompt")).collect();
    assert_eq!(runs.len(), 2, "{runs:?}");
    assert!(!runs[0].contains("--thinking low") && runs[1].contains("--thinking low"), "{runs:?}");
    std::fs::remove_dir_all(&app.data).ok();
}

#[tokio::test]
async fn the_writer_follows_the_book_s_voice_card_while_its_notes_switch_is_on() {
    let (app, bin) = stubbed("voice");
    let (unit, book) = fixture(&app).await;
    calls(&bin, &[notes(&good(&book)), notes(&summary(&book)), notes(&good(&book)), notes(&summary(&book))]);
    let (cid, b) = (unit.course_id.clone(), book.clone());
    app.db
        .call(move |c| {
            db::set_voice_writing(c, &cid, &b, now_ms())?;
            db::set_voice_written(c, &cid, "Symbols:\n- y′ for dy/dx", "pp. 1–2", now_ms())
        })
        .await
        .expect("voice");
    write(&app, unit.id.clone()).await.expect("started");
    assert_eq!(settled(&app, &unit.id).await.status, NotesStatus::Ready);
    assert!(read(&bin, "in.jsonl").contains("y′ for dy/dx"), "the card goes to the writer");

    std::fs::remove_file(bin.join("in.jsonl")).expect("reset");
    let cid = unit.course_id.clone();
    let off = VoicePatch { notes: Some(false), ..Default::default() };
    app.db.call(move |c| db::set_voice_marks(c, &cid, &off)).await.expect("switch");
    write(&app, unit.id.clone()).await.expect("rewrite");
    assert_eq!(settled(&app, &unit.id).await.status, NotesStatus::Ready);
    let sent = read(&bin, "in.jsonl");
    assert!(sent.contains("solving for y prime") && !sent.contains("y′ for dy/dx"), "{sent}");
    std::fs::remove_dir_all(&app.data).ok();
}

#[tokio::test]
async fn misses_left_after_the_fix_are_kept_and_said() {
    let (app, bin) = stubbed("honest");
    let (unit, book) = fixture(&app).await;
    let one = format!("## Implicit differentiation {{goals 1}}\nUse it [p. 1](source:{book}?page=3).");
    let short = format!("## Implicit differentiation {{goals 1}}\nUse it [p. 1](source:{book}?page=3).");
    calls(&bin, &[notes(&one), notes(&one), notes(&short)]);
    write(&app, unit.id.clone()).await.expect("started");
    let done = settled(&app, &unit.id).await;
    assert_eq!(done.status, NotesStatus::Ready, "{}", done.error);
    let check = done.check.expect("a check");
    assert_eq!(check.covered, [1]);
    assert_eq!(check.goals.len(), 2);
    assert!(check.misses.iter().any(|m| m.contains("Goal 2")), "{:?}", check.misses);
    std::fs::remove_dir_all(&app.data).ok();
}

#[tokio::test]
async fn a_failed_rewrite_keeps_the_notes_and_says_why() {
    let (app, bin) = stubbed("fail");
    let (unit, book) = fixture(&app).await;
    calls(
        &bin,
        &[
            notes(&good(&book)),
            notes(&summary(&book)),
            // three tries at notes with no parts
            notes("Just prose."),
            notes("Still prose."),
            notes("Prose again."),
        ],
    );
    write(&app, unit.id.clone()).await.expect("started");
    assert_eq!(settled(&app, &unit.id).await.status, NotesStatus::Ready);
    let again = write(&app, unit.id.clone()).await.expect("rewrite started");
    assert_eq!((again.status, again.detailed.as_str()), (NotesStatus::Writing, good(&book).as_str()));
    let failed = settled(&app, &unit.id).await;
    assert_eq!(failed.status, NotesStatus::Failed);
    assert!(failed.error.contains("no parts"), "{}", failed.error);
    assert_eq!(failed.detailed, good(&book), "the last notes stay");
    assert!(!failed.progress.is_empty(), "what the writer did is kept for the failure");
    std::fs::remove_dir_all(&app.data).ok();
}

#[tokio::test]
async fn one_writer_per_unit_and_none_without_omp() {
    let (app, bin) = stubbed("once");
    let (unit, book) = fixture(&app).await;
    std::fs::write(bin.join("slow"), "").expect("slow");
    calls(&bin, &[notes(&good(&book)), notes(&summary(&book))]);
    write(&app, unit.id.clone()).await.expect("started");
    let twice = write(&app, unit.id.clone()).await.unwrap_err();
    assert_eq!(twice.status, axum::http::StatusCode::CONFLICT);
    assert_eq!(settled(&app, &unit.id).await.status, NotesStatus::Ready);
    assert_eq!(write(&app, "nope".into()).await.unwrap_err().status, axum::http::StatusCode::NOT_FOUND);
    std::fs::remove_dir_all(&app.data).ok();

    let off = app_without_omp();
    let (unit, _) = fixture(&off).await;
    assert_eq!(write(&off, unit.id.clone()).await.unwrap_err().status, axum::http::StatusCode::SERVICE_UNAVAILABLE);
    assert_eq!(get(&off, unit.id).await.expect("notes").status, NotesStatus::Missing);
    std::fs::remove_dir_all(&off.data).ok();
}

pub(super) fn app_without_omp() -> Arc<App> {
    let data = std::env::temp_dir().join(format!("cram-notes-off-{}", new_id()));
    std::fs::create_dir_all(&data).expect("data");
    app(None, data)
}

#[tokio::test]
async fn notes_left_writing_by_a_closed_cram_fail_with_a_reason() {
    let app = app_without_omp();
    let (unit, _) = fixture(&app).await;
    let id = unit.id.clone();
    app.db
        .call(move |c| {
            db::set_notes_writing(c, &id, now_ms())?;
            db::fail_orphaned_notes(c)
        })
        .await
        .expect("restart");
    let n = get(&app, unit.id).await.expect("notes");
    assert_eq!(n.status, NotesStatus::Failed);
    assert!(n.error.contains("closed"), "{}", n.error);
    std::fs::remove_dir_all(&app.data).ok();
}

#[tokio::test]
async fn the_routes_write_and_serve_notes() {
    let (app, bin) = stubbed("route");
    let (unit, book) = fixture(&app).await;
    calls(&bin, &[notes(&good(&book)), notes(&summary(&book))]);
    let (base, client) = crate::guard::tests::serve(&app).await;
    let client = client.build().expect("client");
    let url = format!("{base}/api/units/{}/notes", unit.id);
    let first: UnitNotes = client.get(&url).send().await.expect("get").json().await.expect("notes");
    assert_eq!(first.status, NotesStatus::Missing);
    let res = client.post(&url).send().await.expect("post");
    assert_eq!(res.status(), reqwest::StatusCode::OK);
    assert_eq!(res.json::<UnitNotes>().await.expect("notes").status, NotesStatus::Writing);
    settled(&app, &unit.id).await;
    let done: UnitNotes = client.get(&url).send().await.expect("get").json().await.expect("notes");
    assert_eq!((done.status, done.detailed), (NotesStatus::Ready, good(&book)));
    let missing = client.get(format!("{base}/api/units/nope/notes")).send().await.expect("get");
    assert_eq!(missing.status(), reqwest::StatusCode::NOT_FOUND);
    std::fs::remove_dir_all(&app.data).ok();
}
