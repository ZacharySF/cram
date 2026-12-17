//! The voice card writer against a stand-in omp (a shell script speaking just enough RPC to deliver `submit_voice`
//! calls from a file, in order across processes, and keeping each system prompt it is started with), a book whose
//! page map and pages are already cached, the routes, the states a card goes through, and where the card reaches.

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
use crate::db::Db;
use crate::share::Imports;
use crate::share_client::ShareClient;

/// An omp that answers every command, lists one model, and on each prompt (or each refused call) makes the next
/// `submit_voice` call in `calls.jsonl`, counting on from the last process (`n`); with a `slow` file it waits a moment
/// first. What it is sent goes to `in.jsonl`, its command lines to `args.txt`, each system prompt to `systems.md`.
const STUB: &str = r#"#!/bin/sh
dir="$(dirname "$0")"
call() {
  [ -f "$dir/slow" ] && sleep 1
  n=$(cat "$dir/n" 2>/dev/null || echo 0)
  n=$((n+1))
  echo "$n" > "$dir/n"
  args=$(sed -n "${n}p" "$dir/calls.jsonl")
  echo "{\"type\":\"host_tool_call\",\"id\":\"h$n\",\"toolCallId\":\"t$n\",\"toolName\":\"submit_voice\",\"arguments\":$args}"
}
echo "$@" >> "$dir/args.txt"
prev=""
for a in "$@"; do
  [ "$prev" = "--system-prompt" ] && { cat "$a" >> "$dir/systems.md"; echo "=== end ===" >> "$dir/systems.md"; }
  prev="$a"
done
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

/// The book: 4 front pages, 8 sections of 10 pages, then 20 pages of index.
const FRONT: u32 = 4;
const SECTIONS: u32 = 8;
const SPAN: u32 = 10;
const BACK: u32 = 20;

fn page_text(p: u32) -> String {
    if p <= FRONT {
        return format!("Contents {p}");
    }
    format!(
        "{p}\n\nEXAMPLE {p} Find the derivative. SOLUTION We use the Chain Rule on page {p}. {}",
        "Here we explain each step in a sentence of its own, as the book always does. ".repeat(6)
    )
}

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
fn stubbed(tag: &str) -> (Arc<App>, PathBuf) {
    let data = std::env::temp_dir().join(format!("cram-voice-{tag}-{}", new_id()));
    let bin = data.join("bin");
    std::fs::create_dir_all(&bin).expect("bin");
    let omp = bin.join("omp");
    std::fs::write(&omp, STUB).expect("stub");
    std::fs::set_permissions(&omp, std::fs::Permissions::from_mode(0o755)).expect("chmod");
    (app(Some(omp), data), bin)
}

fn app_without_omp() -> Arc<App> {
    let data = std::env::temp_dir().join(format!("cram-voice-off-{}", new_id()));
    std::fs::create_dir_all(&data).expect("data");
    app(None, data)
}

fn calls(bin: &Path, calls: &[Value]) {
    let lines: Vec<String> = calls.iter().map(Value::to_string).collect();
    std::fs::write(bin.join("calls.jsonl"), lines.join("\n") + "\n").expect("calls");
}

fn card(body: &str) -> Value {
    json!({ "card": body })
}

fn read(dir: &Path, file: &str) -> String {
    std::fs::read_to_string(dir.join(file)).unwrap_or_default()
}

const GOOD: &str = "Symbols:\n- f′(x) for the derivative, Leibniz dy/dx in applied problems.\n\nWorked examples:\n- \
                    EXAMPLE n, then SOLUTION, one justified step a line.\n\nTone:\n- “We”, formal, short sentences.\n\n\
                    Names for rules:\n- the Chain Rule, the Mean Value Theorem.";
const OTHER: &str = "Symbols:\n- D_x f.\n\nWorked examples:\n- Problem, then Answer.\n\nTone:\n- “You”.\n\n\
                     Names for rules:\n- the composite rule.";

/// A course with a mapped PDF book of `FRONT + SECTIONS × SPAN + BACK` pages, a second PDF and a photo: (course,
/// book, second book, photo).
async fn fixture(app: &Arc<App>) -> (Course, Source, Source, Source) {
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
    let book = source("Stewart.pdf", b"%PDF-1.4 stand-in");
    let other = source("Thomas.pdf", b"%PDF-1.4 another");
    let photo = source("key.jpeg", b"jpeg");
    let total = FRONT + SECTIONS * SPAN + BACK;
    let pages: Vec<String> = (1..=total).map(page_text).collect();
    let refs: Vec<&str> = pages.iter().map(String::as_str).collect();
    let mut map = cram_core::pagemap::build(&refs, None);
    map.sections = (0..SECTIONS)
        .map(|i| cram_core::pagemap::Section {
            number: format!("2.{}", i + 1),
            title: format!("Section {i}"),
            page: FRONT + 1 + i * SPAN,
        })
        .collect();
    for b in [&book, &other] {
        std::fs::create_dir_all(crate::pagemap::cache(app, b).parent().expect("dir")).expect("pages dir");
        std::fs::write(crate::pagemap::cache(app, b), pages.join("\u{c}") + "\u{c}").expect("pages");
    }
    let (b, o, k) = (book.clone(), other.clone(), photo.clone());
    app.db
        .call(move |c| {
            db::insert_source(c, &b)?;
            db::insert_source(c, &o)?;
            db::insert_source(c, &k)?;
            db::set_page_map(c, &b.id, b.bytes, &map, now_ms())?;
            db::set_page_map(c, &o.id, o.bytes, &map, now_ms())
        })
        .await
        .expect("sources");
    (course, book, other, photo)
}

/// The card once its writer is done.
async fn settled(app: &Arc<App>, course_id: &str) -> CourseVoice {
    for _ in 0..400 {
        let v = get(app, course_id.to_owned()).await.expect("voice");
        if v.status != VoiceStatus::Writing {
            return v;
        }
        tokio::time::sleep(Duration::from_millis(50)).await;
    }
    panic!("the card is still being written");
}

#[tokio::test]
async fn a_card_is_written_from_pages_spread_across_the_book() {
    let (app, bin) = stubbed("write");
    let (course, book, _, _) = fixture(&app).await;
    // the first card leaves out two of its parts and goes back
    calls(&bin, &[card("Tone:\n- formal"), card(GOOD)]);
    let off = get(&app, course.id.clone()).await.expect("voice");
    assert_eq!((off.status, off.source_id.as_deref()), (VoiceStatus::Off, None));

    let started = write(&app, course.id.clone(), book.id.clone()).await.expect("started");
    assert_eq!((started.status, started.source_id.as_deref()), (VoiceStatus::Writing, Some(book.id.as_str())));
    assert_eq!(started.source_name, "Stewart.pdf");
    let done = settled(&app, &course.id).await;
    assert_eq!(done.status, VoiceStatus::Ready, "{}", done.error);
    assert_eq!(done.card, GOOD);
    assert!(done.read.starts_with("pp. "), "{}", done.read);
    assert!(done.written_at.is_some());
    assert!(done.tutor && done.notes && done.quizzes, "every place follows it at first");

    let sent = read(&bin, "in.jsonl");
    let given = sent.matches("### PDF page ").count();
    assert!((15..=20).contains(&given), "15–20 sample pages, got {given}");
    // from the first section to the last, never the front matter or the index
    assert!(sent.contains(&format!("### PDF page {} ", FRONT + 1)), "{sent}");
    assert!(sent.contains(&format!("### PDF page {} ", FRONT + 1 + (SECTIONS - 1) * SPAN)), "{sent}");
    assert!(!sent.contains("Contents 2"), "{sent}");
    assert!(sent.contains(r#""isError":true"#) && sent.contains("Symbols"), "the missing parts went back: {sent}");
    std::fs::remove_dir_all(&app.data).ok();
}

#[tokio::test]
async fn a_card_goes_writing_ready_failed_and_off_and_says_why() {
    let (app, bin) = stubbed("states");
    let (course, book, other, _) = fixture(&app).await;
    // a card, then a rewrite whose three tries are all empty
    calls(&bin, &[card(GOOD), card(""), card(" "), card("\n")]);
    write(&app, course.id.clone(), book.id.clone()).await.expect("started");
    assert_eq!(settled(&app, &course.id).await.status, VoiceStatus::Ready);

    let again = write(&app, course.id.clone(), book.id.clone()).await.expect("rewrite");
    assert_eq!((again.status, again.card.as_str()), (VoiceStatus::Writing, GOOD), "the card stays while rewritten");
    let failed = settled(&app, &course.id).await;
    assert_eq!(failed.status, VoiceStatus::Failed);
    assert!(failed.error.contains("empty"), "{}", failed.error);
    assert_eq!(failed.card, GOOD, "the last card stays");
    // a reload sees the same
    assert_eq!(get(&app, course.id.clone()).await.expect("voice"), failed);

    // another book replaces the card: the old one goes at once (the stub starts over, past the refused writer's end)
    tokio::time::sleep(Duration::from_millis(300)).await;
    std::fs::write(bin.join("n"), "0").expect("n");
    calls(&bin, &[card(OTHER)]);
    let swapped = write(&app, course.id.clone(), other.id.clone()).await.expect("other book");
    assert_eq!((swapped.status, swapped.card.as_str()), (VoiceStatus::Writing, ""));
    assert_eq!(swapped.source_name, "Thomas.pdf");
    let done = settled(&app, &course.id).await;
    assert_eq!((done.status, done.card.as_str()), (VoiceStatus::Ready, OTHER));

    let gone = turn_off(&app, course.id.clone()).await.expect("off");
    assert_eq!((gone.status, gone.card.as_str(), gone.source_id), (VoiceStatus::Off, "", None));
    assert_eq!(get(&app, course.id.clone()).await.expect("voice").status, VoiceStatus::Off);
    std::fs::remove_dir_all(&app.data).ok();
}

#[tokio::test]
async fn a_card_left_writing_by_a_closed_cram_fails_with_a_reason() {
    let app = app_without_omp();
    let (course, book, _, _) = fixture(&app).await;
    let (cid, sid) = (course.id.clone(), book.id.clone());
    app.db
        .call(move |c| {
            db::set_voice_writing(c, &cid, &sid, now_ms())?;
            db::fail_orphaned_voices(c)
        })
        .await
        .expect("restart");
    let v = get(&app, course.id).await.expect("voice");
    assert_eq!(v.status, VoiceStatus::Failed);
    assert!(v.error.contains("closed"), "{}", v.error);
    std::fs::remove_dir_all(&app.data).ok();
}

#[tokio::test]
async fn edits_and_switches_are_kept() {
    let (app, bin) = stubbed("edit");
    let (course, book, _, _) = fixture(&app).await;
    calls(&bin, &[card(GOOD)]);
    let refused = patch(&app, course.id.clone(), VoicePatch { tutor: Some(false), ..Default::default() }).await;
    assert_eq!(refused.unwrap_err().status, axum::http::StatusCode::BAD_REQUEST, "nothing to edit while off");
    write(&app, course.id.clone(), book.id.clone()).await.expect("started");
    settled(&app, &course.id).await;

    let edited = format!("{GOOD}\n- my own line");
    let p = VoicePatch { card: Some(format!("  {edited}\n\n")), quizzes: Some(false), ..Default::default() };
    let after = patch(&app, course.id.clone(), p).await.expect("edit");
    assert_eq!((after.card.as_str(), after.tutor, after.notes, after.quizzes), (edited.as_str(), true, true, false));
    assert_eq!(get(&app, course.id.clone()).await.expect("voice"), after, "the edit is what a reload sees");

    let p = VoicePatch { notes: Some(false), ..Default::default() };
    let after = patch(&app, course.id.clone(), p).await.expect("switch");
    assert_eq!((after.card.as_str(), after.notes, after.quizzes), (edited.as_str(), false, false), "others stay");

    let empty = patch(&app, course.id.clone(), VoicePatch { card: Some("  ".into()), ..Default::default() }).await;
    assert_eq!(empty.unwrap_err().status, axum::http::StatusCode::BAD_REQUEST);
    let long =
        patch(&app, course.id.clone(), VoicePatch { card: Some("x".repeat(MAX_CHARS + 1)), ..Default::default() });
    assert_eq!(long.await.unwrap_err().status, axum::http::StatusCode::BAD_REQUEST);
    assert_eq!(get(&app, course.id.clone()).await.expect("voice").card, edited);
    std::fs::remove_dir_all(&app.data).ok();
}

#[tokio::test]
async fn one_writer_per_course_from_its_own_pdf_and_none_without_omp() {
    let (app, bin) = stubbed("once");
    let (course, book, _, photo) = fixture(&app).await;
    std::fs::write(bin.join("slow"), "").expect("slow");
    calls(&bin, &[card(GOOD)]);
    write(&app, course.id.clone(), book.id.clone()).await.expect("started");
    let twice = write(&app, course.id.clone(), book.id.clone()).await.unwrap_err();
    assert_eq!(twice.status, axum::http::StatusCode::CONFLICT);
    let busy = patch(&app, course.id.clone(), VoicePatch { card: Some(GOOD.into()), ..Default::default() }).await;
    assert_eq!(busy.unwrap_err().status, axum::http::StatusCode::CONFLICT, "no edit under a writer");
    assert_eq!(settled(&app, &course.id).await.status, VoiceStatus::Ready);

    let not_pdf = write(&app, course.id.clone(), photo.id.clone()).await.unwrap_err();
    assert_eq!(not_pdf.status, axum::http::StatusCode::BAD_REQUEST);
    let (elsewhere, ..) = fixture(&app).await;
    let foreign = write(&app, elsewhere.id.clone(), book.id.clone()).await.unwrap_err();
    assert_eq!(foreign.status, axum::http::StatusCode::BAD_REQUEST);
    assert_eq!(get(&app, "nope".into()).await.unwrap_err().status, axum::http::StatusCode::NOT_FOUND);
    std::fs::remove_dir_all(&app.data).ok();

    let off = app_without_omp();
    let (course, book, _, _) = fixture(&off).await;
    let err = write(&off, course.id.clone(), book.id).await.unwrap_err();
    assert_eq!(err.status, axum::http::StatusCode::SERVICE_UNAVAILABLE);
    assert_eq!(get(&off, course.id).await.expect("voice").status, VoiceStatus::Off);
    std::fs::remove_dir_all(&off.data).ok();
}

#[tokio::test]
async fn only_book_length_pdfs_that_are_not_a_syllabus_or_exam_lend_their_voice() {
    let (app, _) = stubbed("books");
    let (course, book, other, photo) = fixture(&app).await;
    let dir = app.sources_dir(&course.id);
    let pdf = |name: &str, kind: SourceKind| Source {
        id: new_id(),
        course_id: course.id.clone(),
        name: name.into(),
        kind,
        path: dir.join(name).display().to_string(),
        bytes: 9,
        added_at: now_ms(),
        accepted: true,
        priority: false,
        note: String::new(),
    };
    let syllabus = pdf("Syllabus.pdf", SourceKind::Syllabus);
    let exam = pdf("kang final.pdf", SourceKind::Other);
    let unmapped = pdf("New book.pdf", SourceKind::Textbook);
    let long: Vec<String> = (1..=300).map(page_text).collect();
    let long: Vec<&str> = long.iter().map(String::as_str).collect();
    let (long_map, short_map) = (cram_core::pagemap::build(&long, None), cram_core::pagemap::build(&long[..3], None));
    let (s, e, u) = (syllabus.clone(), exam.clone(), unmapped.clone());
    app.db
        .call(move |c| {
            for x in [&s, &e, &u] {
                db::insert_source(c, x)?;
            }
            db::set_page_map(c, &s.id, 9, &long_map, now_ms())?;
            db::set_page_map(c, &e.id, 9, &short_map, now_ms())
        })
        .await
        .expect("sources");
    let v = get(&app, course.id.clone()).await.expect("voice");
    assert_eq!(v.books, [book.id.clone(), other.id.clone()]);
    for s in [&syllabus, &exam, &photo] {
        let err = write(&app, course.id.clone(), s.id.clone()).await.unwrap_err();
        assert_eq!(err.status, axum::http::StatusCode::BAD_REQUEST, "{}", s.name);
    }
    let err = write(&app, course.id.clone(), unmapped.id.clone()).await.unwrap_err();
    assert!(err.message.contains("still reading"), "{}", err.message);
    assert_eq!(get(&app, course.id).await.expect("voice").status, VoiceStatus::Off);
    std::fs::remove_dir_all(&app.data).ok();
}

#[tokio::test]
async fn removing_the_book_turns_voice_off() {
    let (app, bin) = stubbed("remove");
    let (course, book, _, _) = fixture(&app).await;
    calls(&bin, &[card(GOOD)]);
    write(&app, course.id.clone(), book.id.clone()).await.expect("started");
    settled(&app, &course.id).await;
    let id = book.id.clone();
    app.db.call(move |c| db::delete_source(c, &id)).await.expect("removed");
    assert_eq!(get(&app, course.id).await.expect("voice").status, VoiceStatus::Off);
    std::fs::remove_dir_all(&app.data).ok();
}

fn ready(tutor: bool, notes: bool, quizzes: bool) -> CourseVoice {
    CourseVoice {
        course_id: "c".into(),
        source_id: Some("s".into()),
        source_name: "Stewart.pdf".into(),
        status: VoiceStatus::Ready,
        card: GOOD.into(),
        error: String::new(),
        read: "pp. 1–2".into(),
        tutor,
        notes,
        quizzes,
        started_at: None,
        written_at: None,
        books: vec!["s".into()],
    }
}

#[test]
fn each_prompt_gets_the_card_only_behind_its_switch() {
    let tutors = [Prompt::Chat(ChatRole::Tutor), Prompt::Chat(ChatRole::Guide)];
    let quizzes = [Prompt::QuizWriter, Prompt::QuestionMaker];
    // the notes writer gets its card in its message, beside the pages; the rest never
    let never = [
        Prompt::Chat(ChatRole::Builder),
        Prompt::NotesWriter,
        Prompt::Grader,
        Prompt::CardWriter,
        Prompt::SheetWriter,
        Prompt::PrimingWriter,
        Prompt::Solver,
        Prompt::VoiceWriter,
    ];
    let has = |p: Prompt, v: &CourseVoice| system(p, Some(v)).contains(GOOD);
    for (t, n, q) in [(true, true, true), (true, false, false), (false, true, false), (false, false, true)] {
        let v = ready(t, n, q);
        assert!(tutors.iter().all(|&p| has(p, &v) == t), "tutor {t}");
        assert!(quizzes.iter().all(|&p| has(p, &v) == q), "quizzes {q}");
        assert!(never.iter().all(|&p| !has(p, &v)));
        assert_eq!(for_notes(Some(&v)).is_some_and(|b| b.contains(GOOD)), n, "notes {n}");
    }
    assert!(tutors.iter().chain(&quizzes).all(|&p| system(p, None).is_empty()), "Voice off");
    assert!(for_notes(None).is_none());
}

#[tokio::test]
async fn the_quiz_writer_is_started_with_the_card_while_quizzes_follow_it() {
    let (app, bin) = stubbed("quiz");
    let (course, book, _, _) = fixture(&app).await;
    calls(&bin, &[card(GOOD)]);
    write(&app, course.id.clone(), book.id.clone()).await.expect("started");
    settled(&app, &course.id).await;
    let spawned = |n: usize| {
        let systems = read(&bin, "systems.md");
        systems.split("=== end ===").nth(n).unwrap_or_default().to_owned()
    };
    // the voice writer was the first process
    let w = Worker::spawn(&app, &course.id, Prompt::QuizWriter, &["submit_questions"], None).await.expect("spawn");
    w.close();
    assert!(spawned(1).contains("Names for rules:\n- the Chain Rule"), "{}", spawned(1));
    patch(&app, course.id.clone(), VoicePatch { quizzes: Some(false), ..Default::default() }).await.expect("off");
    let w = Worker::spawn(&app, &course.id, Prompt::QuizWriter, &["submit_questions"], None).await.expect("spawn");
    w.close();
    assert!(!spawned(2).is_empty() && !spawned(2).contains("the Chain Rule"), "{}", spawned(2));
    std::fs::remove_dir_all(&app.data).ok();
}

#[tokio::test]
async fn the_routes_write_edit_and_turn_off_a_card() {
    let (app, bin) = stubbed("route");
    let (course, book, _, _) = fixture(&app).await;
    calls(&bin, &[card(GOOD)]);
    let (base, client) = crate::guard::tests::serve(&app).await;
    let client = client.build().expect("client");
    let url = format!("{base}/api/courses/{}/voice", course.id);
    let first: CourseVoice = client.get(&url).send().await.expect("get").json().await.expect("voice");
    assert_eq!(first.status, VoiceStatus::Off);
    let res = client.post(&url).json(&VoiceStart { source_id: book.id.clone() }).send().await.expect("post");
    assert_eq!(res.status(), reqwest::StatusCode::OK);
    assert_eq!(res.json::<CourseVoice>().await.expect("voice").status, VoiceStatus::Writing);
    settled(&app, &course.id).await;
    let p = VoicePatch { tutor: Some(false), ..Default::default() };
    let edited: CourseVoice = client.patch(&url).json(&p).send().await.expect("patch").json().await.expect("voice");
    assert_eq!((edited.status, edited.tutor, edited.card.as_str()), (VoiceStatus::Ready, false, GOOD));
    let gone: CourseVoice = client.delete(&url).send().await.expect("delete").json().await.expect("voice");
    assert_eq!(gone.status, VoiceStatus::Off);
    std::fs::remove_dir_all(&app.data).ok();
}
