//! Shortening a course's long titles once, against a stand-in omp (a shell script speaking just enough RPC to
//! deliver `submit_titles` calls from a file): applied when they follow the rule, refused and left as they were when
//! not, and never asked twice.

use std::os::unix::fs::PermissionsExt;
use std::path::{Path, PathBuf};
use std::sync::Arc;

use contract::*;
use cram_core::priming::BankQuestion;
use serde_json::{Value, json};
use tokio::sync::broadcast;
use tokio_util::sync::CancellationToken;

use super::*;
use crate::agent::Agents;
use crate::app::{App, Snapshot, new_id, now_ms};
use crate::db::{self, Db};
use crate::priming;
use crate::share::Imports;
use crate::share_client::ShareClient;

/// An omp that answers every command, lists one model, and on each prompt (or each refused call) makes the next
/// `submit_titles` call in `calls.jsonl`. What it is sent goes to `in.jsonl`.
const STUB: &str = r#"#!/bin/sh
dir="$(dirname "$0")"
n=0
call() {
  n=$((n+1))
  args=$(sed -n "${n}p" "$dir/calls.jsonl")
  echo "{\"type\":\"host_tool_call\",\"id\":\"h$n\",\"toolCallId\":\"t$n\",\"toolName\":\"submit_titles\",\"arguments\":$args}"
}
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

/// An app whose omp is the stub; the stub's directory.
fn stubbed(tag: &str) -> (Arc<App>, PathBuf) {
    let data = std::env::temp_dir().join(format!("cram-titles-{tag}-{}", new_id()));
    std::fs::create_dir_all(data.join("courses")).expect("data dir");
    let bin = data.join("bin");
    std::fs::create_dir_all(&bin).expect("bin");
    let omp = bin.join("omp");
    std::fs::write(&omp, STUB).expect("stub");
    std::fs::set_permissions(&omp, std::fs::Permissions::from_mode(0o755)).expect("chmod");
    let (events, _) = broadcast::channel(256);
    let app = Arc::new(App {
        db: Db::open(&data.join("cram.db")).expect("db"),
        events,
        data,
        agents: Agents::new(Some(omp)),
        shutdown: CancellationToken::new(),
        share: ShareClient::new("http://127.0.0.1:9"),
        imports: Imports::default(),
        fitting: Default::default(),
        auth: Default::default(),
        together: Default::default(),
    });
    (app, bin)
}

/// What the stub delivers, call by call, from its next start on.
fn script(bin: &Path, calls: &[Value]) {
    let lines: Vec<String> = calls.iter().map(Value::to_string).collect();
    std::fs::write(bin.join("calls.jsonl"), lines.join("\n") + "\n").expect("calls");
}

/// How many prompts the stub was sent.
fn prompts(bin: &Path) -> usize {
    std::fs::read_to_string(bin.join("in.jsonl")).unwrap_or_default().matches(r#""type":"prompt""#).count()
}

fn sent(bin: &Path) -> String {
    std::fs::read_to_string(bin.join("in.jsonl")).unwrap_or_default()
}

const APPLICATIONS: &str = "4. Applications of derivatives (§4.1, 4.3)";

/// MATH 151 as the Builder named it: two long titles in a module citing sections, and a short unit.
/// (course, [extrema, concavity, chain rule]).
async fn course(app: &Arc<App>) -> (Course, [Unit; 3]) {
    let course = app
        .create_course(NewCourse {
            title: "MATH 151".into(),
            subject: "Calculus I".into(),
            exam_at: None,
            exam_label: String::new(),
            settings: None,
            visibility: None,
        })
        .await
        .expect("course");
    let unit = |title: &str, module: &str| {
        let (app, course_id) = (Arc::clone(app), course.id.clone());
        let input = UnitInput {
            title: title.into(),
            summary: format!("All about {title}."),
            objectives: vec![format!("Use {title}")],
            est_minutes: 30,
            weight: 2,
            module: module.into(),
            source_refs: vec![],
        };
        async move { app.create_unit(course_id, input).await.expect("unit") }
    };
    let extrema = unit("Critical numbers and absolute extrema", APPLICATIONS).await;
    let concavity = unit("Increasing/decreasing, concavity, and the First Derivative Test", APPLICATIONS).await;
    let chain = unit("Chain rule", "3. Derivatives").await;
    (course, [extrema, concavity, chain])
}

async fn units(app: &Arc<App>, course_id: &str) -> Vec<(String, String)> {
    let id = course_id.to_owned();
    let units = app.db.call(move |c| db::units(c, &id)).await.expect("units");
    units.into_iter().map(|u| (u.title, u.module)).collect()
}

fn named(pairs: &[(&str, &str)]) -> Vec<(String, String)> {
    pairs.iter().map(|(t, m)| ((*t).to_owned(), (*m).to_owned())).collect()
}

fn good(extrema: &Unit, concavity: &Unit) -> Value {
    json!({
        "units": [{ "unitId": extrema.id, "title": "Critical points" }, { "unitId": concavity.id, "title": "Concavity" }],
        "modules": [{ "from": APPLICATIONS, "title": "Applications" }]
    })
}

#[tokio::test]
async fn long_titles_are_shortened_once_and_what_was_written_for_them_stays() {
    let (app, bin) = stubbed("once");
    let (course, [extrema, concavity, _]) = course(&app).await;
    // A Tutor chat still named for its unit, a pretest question and a cram sheet section written for it.
    let title = crate::agent::chat::chat_title(ChatRole::Tutor, std::slice::from_ref(&extrema.title), "");
    let chat = crate::agent::chat::new_row(&course.id, title, ChatRole::Tutor, vec![extrema.id.clone()], Effort::Low);
    let question = BankQuestion {
        id: new_id(),
        unit_id: extrema.id.clone(),
        tier: PrimingTier::Core,
        kind: QuestionKind::Mcq,
        prompt: "Where can a continuous f on [a, b] reach its maximum?".into(),
        choices: vec!["Critical numbers or endpoints".into(), "Only endpoints".into(), "Anywhere".into()],
        answer: "0".into(),
        tolerance: 0.0,
        explanation: "Extreme value theorem.".into(),
        objective: "Use Critical numbers and absolute extrema".into(),
    };
    let (cid, row, q, unit) = (course.id.clone(), chat.clone(), question.clone(), extrema.clone());
    app.db
        .call(move |c| {
            db::insert_chat(c, &row)?;
            let hash = priming::content_hash(&unit);
            db::insert_bank_question(c, &cid, &q, &hash, now_ms())?;
            let sheet =
                db::SheetRow { unit_id: unit.id.clone(), unit_hash: hash, body: "- f'(c) = 0".into(), updated_at: 1 };
            db::upsert_sheet_row(c, &cid, &sheet)
        })
        .await
        .expect("seeded");

    script(&bin, &[good(&extrema, &concavity)]);
    shorten_all(&app).await;
    let short = named(&[
        ("Critical points", "4. Applications"),
        ("Concavity", "4. Applications"),
        ("Chain rule", "3. Derivatives"),
    ]);
    assert_eq!(units(&app, &course.id).await, short, "the module keeps its number and loses its sections");
    assert!(sent(&bin).contains("Increasing/decreasing, concavity"), "the agent saw the titles to shorten");

    let (cid, chat_id, qid) = (course.id.clone(), chat.chat.id.clone(), question.id.clone());
    let (chat_title, fresh, sheet_fresh) = app
        .db
        .call(move |c| {
            let s = Snapshot::load(c, &cid)?;
            let fresh = priming::fresh_bank(c, &s)?.iter().any(|q| q.id == qid);
            let unit = s.units.iter().find(|u| u.title == "Critical points").expect("renamed");
            let sheet = db::sheet_rows(c, &cid)?.iter().any(|r| r.unit_hash == priming::content_hash(unit));
            Ok((db::chat(c, &chat_id)?.chat.title, fresh, sheet))
        })
        .await
        .expect("read");
    assert_eq!(chat_title, "Learning Critical points", "the chat follows its unit's new name");
    assert!(fresh, "a pretest question is not thrown away over a new title");
    assert!(sheet_fresh, "nor is the cram sheet section");

    // A second start asks nothing, whatever the agent would say.
    script(&bin, &[json!({ "units": [{ "unitId": extrema.id, "title": "Extrema" }], "modules": [] })]);
    shorten_all(&app).await;
    assert_eq!(prompts(&bin), 1, "{}", sent(&bin));
    assert_eq!(units(&app, &course.id).await, short);
}

#[tokio::test]
async fn a_bad_answer_is_sent_back_and_leaves_the_titles_as_they_were() {
    let (app, bin) = stubbed("bad");
    let (course, [extrema, concavity, chain]) = course(&app).await;
    let before = units(&app, &course.id).await;
    let with = |extrema_title: &str, module: &str| {
        json!({
            "units": [{ "unitId": extrema.id, "title": extrema_title }, { "unitId": concavity.id, "title": "Concavity" }],
            "modules": [{ "from": APPLICATIONS, "title": module }]
        })
    };
    script(
        &bin,
        &[
            with("Critical numbers and absolute extrema, briefly", "Applications"),
            with("Chain rule", "Applications"),
            with("Critical points", "Applications (§4.1)"),
        ],
    );
    shorten_all(&app).await;
    assert_eq!(units(&app, &course.id).await, before, "nothing changed");
    let told = sent(&bin);
    assert!(told.contains("at most 4 words"), "too long: {told}");
    assert!(told.contains("must differ"), "“{}” is taken by another unit: {told}", chain.title);

    // Not done: the next start tries again, and a good answer lands.
    script(&bin, &[good(&extrema, &concavity)]);
    shorten_all(&app).await;
    assert_eq!(units(&app, &course.id).await[0], ("Critical points".to_owned(), "4. Applications".to_owned()));
}

fn unit(id: &str, title: &str, module: &str) -> Unit {
    Unit {
        id: id.into(),
        course_id: "c".into(),
        title: title.into(),
        summary: String::new(),
        objectives: vec![],
        est_minutes: 30,
        weight: 2,
        source_refs: vec![],
        module: module.into(),
        pos: None,
        tested_out: false,
        mastered_at: None,
        started_at: None,
        prior: None,
        flag: None,
        struggling: false,
        created_at: 0,
    }
}

#[test]
fn an_answer_renames_exactly_what_was_asked_by_the_rule() {
    let units = [
        unit("a", "Critical numbers and absolute extrema", "4. Applications (§4.1, 4.3)"),
        unit("b", "Chain rule", "3. Derivatives"),
    ];
    let ask = Ask::of(&units);
    let check = |units_: Value, module: &str| {
        validate(json!({ "units": units_, "modules": [{ "from": units[0].module, "title": module }] }), &units, &ask)
    };
    let ok = check(json!([{ "unitId": "a", "title": " Extrema " }]), "4. Applications").expect("valid");
    assert_eq!(ok.units["a"].1, "Extrema");
    assert_eq!(ok.modules[&units[0].module], "4. Applications", "the number given back is not doubled");
    let ok = check(json!([{ "unitId": "a", "title": "Extrema" }]), "Applications").expect("valid");
    assert_eq!(ok.modules[&units[0].module], "4. Applications", "the number is kept");

    let err = |r: Result<Renames, String>| r.err().expect("refused");
    assert!(err(check(json!([]), "Applications")).contains("no new title"));
    assert!(err(check(json!([{ "unitId": "b", "title": "Chains" }]), "Applications")).contains("not the unitId"));
    assert!(err(check(json!([{ "unitId": "a", "title": "chain rule" }]), "Applications")).contains("must differ"));
    assert!(err(check(json!([{ "unitId": "a", "title": "Extrema" }]), "Derivatives")).contains("must differ"));
    assert!(err(check(json!([{ "unitId": "a", "title": "Extrema" }]), "Uses (Ch. 4)")).contains("sections"));
    let none = validate(json!({ "units": [{ "unitId": "a", "title": "Extrema" }], "modules": [] }), &units, &ask);
    assert!(err(none).contains("no new name"));
}

#[tokio::test]
async fn short_titles_ask_no_agent_and_the_learners_own_names_stay() {
    let (app, bin) = stubbed("short");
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
    let input = |title: &str| UnitInput {
        title: title.into(),
        summary: String::new(),
        objectives: vec![],
        est_minutes: 30,
        weight: 2,
        module: "Memory".into(),
        source_refs: vec![],
    };
    app.create_unit(course.id.clone(), input("Pointers")).await.expect("unit");
    script(&bin, &[json!({ "units": [], "modules": [] })]);
    shorten_all(&app).await;
    assert_eq!(prompts(&bin), 0, "nothing to shorten");

    // Checked: a long name the learner gives later is theirs.
    app.create_unit(course.id.clone(), input("Pointers, references and the arrays they point into"))
        .await
        .expect("mine");
    shorten_all(&app).await;
    assert_eq!(prompts(&bin), 0, "{}", sent(&bin));
}
