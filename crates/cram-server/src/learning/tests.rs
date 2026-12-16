//! How you learn against a real database, without agents: the API round trip over HTTP, the 030 migration mapping
//! every old profile to its closest recipe, suggestions from what CRAM recorded with Switch and Keep, a chat's own
//! style, the system prompts, and the plan following the recipe.

use std::sync::Arc;

use rusqlite::Connection;
use tokio::sync::broadcast;
use tokio_util::sync::CancellationToken;

use super::*;
use crate::agent::Agents;
use crate::app::{App, new_id};
use crate::db::{ChatRow, Db};
use crate::share::Imports;
use crate::share_client::ShareClient;

fn app(tag: &str) -> Arc<App> {
    let data = std::env::temp_dir().join(format!("cram-learning-{tag}-{}", new_id()));
    std::fs::create_dir_all(data.join("courses")).expect("data dir");
    let (events, _) = broadcast::channel(256);
    Arc::new(App {
        db: Db::open(&data.join("cram.db")).expect("db"),
        events,
        data,
        agents: Agents::new(None),
        shutdown: CancellationToken::new(),
        share: ShareClient::new("http://127.0.0.1:9"),
        imports: Imports::default(),
        fitting: Default::default(),
        auth: Default::default(),
        together: Default::default(),
    })
}

/// A small C++ course with two units, the exam `exam_in` ms from now (or none).
async fn cpp(app: &Arc<App>, exam_in: Option<Ms>) -> (Course, Vec<Unit>) {
    let course = app
        .create_course(NewCourse {
            title: "Programming".into(),
            subject: "CSCE 121".into(),
            exam_at: exam_in.map(|d| now_ms() + d),
            exam_label: String::new(),
            settings: None,
            visibility: None,
        })
        .await
        .expect("course");
    let mut units = Vec::new();
    for title in ["Pointers and references", "RAII and destructors"] {
        let input = UnitInput {
            title: title.into(),
            summary: format!("What {title} are."),
            objectives: vec![format!("Use {title}")],
            est_minutes: 30,
            weight: 2,
            module: "C++".into(),
            source_refs: vec![],
        };
        units.push(app.create_unit(course.id.clone(), input).await.expect("unit"));
    }
    (course, units)
}

async fn tutor_chat(app: &Arc<App>, course: &Course, unit: &Unit) -> ChatRow {
    let mut row = chat::new_row(
        &course.id,
        format!("Learning {}", unit.title),
        ChatRole::Tutor,
        vec![unit.id.clone()],
        Effort::Normal,
    );
    row.chat.status = ChatStatus::Idle;
    let copy = row.clone();
    app.db.call(move |c| db::insert_chat(c, &copy)).await.expect("chat");
    row
}

async fn say(app: &Arc<App>, chat_id: &str, text: &str) {
    let m = ChatMessage {
        id: new_id(),
        chat_id: chat_id.to_owned(),
        author: Author::Learner,
        text: text.into(),
        tool: None,
        widget: None,
        at: now_ms(),
        entry_id: String::new(),
        lesson: None,
        outline: None,
        images: vec![],
    };
    app.db.call(move |c| db::insert_message(c, &m)).await.expect("message");
}

const DAY: Ms = 24 * 3_600_000;

/// The API on a free port, as the web calls it.
async fn serve(app: &Arc<App>) -> String {
    let listener = tokio::net::TcpListener::bind("127.0.0.1:0").await.expect("bind");
    let addr = listener.local_addr().expect("addr");
    let guard = crate::guard::Guard::new(addr, None).expect("guard");
    let router = crate::api::router(Arc::clone(app), guard);
    tokio::spawn(async move { axum::serve(listener, router).await.ok() });
    format!("http://{addr}")
}

#[tokio::test]
async fn the_profile_round_trips_through_the_api_and_a_ninth_rule_is_refused() {
    let app = app("api");
    let base = serve(&app).await;
    let http = reqwest::Client::new();
    let get = || async {
        http.get(format!("{base}/api/learning")).send().await.expect("get").json::<Option<LearningProfile>>().await
    };
    assert_eq!(get().await.expect("json"), None, "no recipe picked yet");
    let catalog: LearningCatalog =
        http.get(format!("{base}/api/learning/catalog")).send().await.expect("catalog").json().await.expect("json");
    assert_eq!(catalog.recipes.len(), 8);

    let send = |body: serde_json::Value| {
        http.patch(format!("{base}/api/learning")).header("Origin", base.clone()).json(&body).send()
    };
    let mut events = app.events.subscribe();
    let rules: Vec<String> = (1..=8).map(|i| format!("Rule {i}")).collect();
    let made: LearningProfile = send(serde_json::json!({
        "recipe": "deep",
        "rules": rules,
        "comfort": ["biggerText", "simplerEnglish"],
        "devilsAdvocate": false,
        "strictness": 85,
    }))
    .await
    .expect("patch")
    .json()
    .await
    .expect("json");
    assert_eq!(made.recipe, RecipeId::Deep);
    assert_eq!(made.tweaks, cram_core::learning::default_tweaks(RecipeId::Deep));
    assert_eq!(made.rules.len(), 8);
    assert_eq!(made.comfort, [Comfort::BiggerText, Comfort::SimplerEnglish]);
    assert!(!made.devils_advocate);
    assert_eq!(get().await.expect("json"), Some(made.clone()), "what was saved is what is read");
    assert!(matches!(events.recv().await, Ok(Event::LearningChanged)));

    let nine: Vec<String> = (1..=9).map(|i| format!("Rule {i}")).collect();
    let refused = send(serde_json::json!({ "rules": nine })).await.expect("patch");
    assert_eq!(refused.status(), reqwest::StatusCode::BAD_REQUEST);
    assert_eq!(get().await.expect("json"), Some(made), "a refused patch changes nothing");
    std::fs::remove_dir_all(&app.data).ok();
}

/// A library from just before 030 with this stored profile and a chat taught like `mode`, migrated.
async fn migrated(learning_json: Option<&str>, mode: Option<&str>) -> (Option<LearningProfile>, Option<ChatStyle>) {
    let dir = std::env::temp_dir().join(format!("cram-learning-migrate-{}", new_id()));
    std::fs::create_dir_all(&dir).expect("dir");
    let path = dir.join("cram.db");
    {
        let c = Connection::open(&path).expect("open");
        let at = db::MIGRATIONS.iter().position(|m| m.contains("How you learn as study recipes")).expect("030");
        for sql in &db::MIGRATIONS[..at] {
            c.execute_batch(sql).expect("old migration");
        }
        c.pragma_update(None, "user_version", at).expect("version");
        c.execute("UPDATE account SET learning_json = ?1 WHERE id = 1", [learning_json]).expect("profile");
        c.execute(
            "INSERT INTO courses (id, title, subject, exam_label, settings, created_at) VALUES ('c', 'C', 'S', '', '{}', 1)",
            [],
        )
        .expect("course");
        c.execute(
            "INSERT INTO chats (id, course_id, title, role, unit_ids, status, error, session_file, created_at, \
             updated_at, effort, mode) VALUES ('ch', 'c', 'T', 'tutor', '[]', 'idle', '', '', 1, 1, 'normal', ?1)",
            [mode],
        )
        .expect("chat");
    }
    let db = Db::open(&path).expect("migrate");
    let got = db
        .call(|c| {
            let tables: i64 = c.query_row(
                "SELECT COUNT(*) FROM sqlite_master WHERE name IN ('learning_tunes', 'learning_sessions')",
                [],
                |r| r.get(0),
            )?;
            assert_eq!(tables, 0, "the tuning tables are gone");
            Ok((db::learning(c)?, db::chat(c, "ch")?.chat.style))
        })
        .await
        .expect("read");
    std::fs::remove_dir_all(&dir).ok();
    got
}

fn old_profile(nearest: &str, push: u8) -> String {
    format!(
        r#"{{"dials":{{"start":89,"see":84,"hook":63,"pace":21,"place":50,"prove":81,"defend":50,"review":50,
        "push":{push},"stuck":50,"tone":50,"map":50}},"mix":[{{"typeId":"{nearest}","share":54}},
        {{"typeId":"cartographer","share":46}}],"promises":[],"moves":[],"since":1,"updatedAt":1797225147372}}"#
    )
}

#[tokio::test]
async fn the_migration_maps_every_old_profile_to_its_closest_recipe() {
    for (nearest, recipe) in [
        ("sparring", RecipeId::Socratic),
        ("apprentice", RecipeId::Show),
        ("cartographer", RecipeId::Deep),
        ("storyteller", RecipeId::Deep),
        ("tinkerer", RecipeId::Quiz),
        ("sprinter", RecipeId::Cards),
        ("someone new", RecipeId::Show),
    ] {
        let (p, _) = migrated(Some(&old_profile(nearest, 75)), None).await;
        let p = p.expect("kept");
        assert_eq!(p.recipe, recipe, "{nearest}");
        assert_eq!(p.tweaks, cram_core::learning::default_tweaks(recipe), "{nearest}");
        assert_eq!((p.strictness, p.updated_at), (75, 1_797_225_147_372), "how strict it was, and when");
        assert!(p.devils_advocate && p.rules.is_empty() && p.comfort.is_empty());
    }
    let (p, _) = migrated(Some(r#"{"dials":{},"moves":[]}"#), None).await;
    assert_eq!(p.map(|p| (p.recipe, p.strictness)), Some((RecipeId::Show, 55)), "no mix: the default recipe");
    assert_eq!(migrated(None, None).await.0, None, "no profile stays none: the deck opens");
    for (mode, style) in [
        (Some("sparring"), Some(ChatStyle::Socratic)),
        (Some("sprinter"), Some(ChatStyle::Drill)),
        (Some("tinkerer"), Some(ChatStyle::Teach)),
        (None, None),
    ] {
        assert_eq!(migrated(None, mode).await.1, style, "{mode:?}");
    }
}

#[tokio::test]
async fn suggestions_come_from_what_was_recorded_and_keep_silences_one_for_two_weeks() {
    let app = app("suggest");
    let (course, units) = cpp(&app, None).await;
    assert_eq!(suggestion(&app).await.expect("none"), None, "nothing before a recipe is picked");
    patch(&app, LearningPatch { recipe: Some(RecipeId::Socratic), ..LearningPatch::default() }).await.expect("pick");
    assert_eq!(suggestion(&app).await.expect("none"), None);

    let row = tutor_chat(&app, &course, &units[0]).await;
    for _ in 0..3 {
        say(&app, &row.chat.id, cram_core::learning::JUST_TELL_ME).await;
    }
    let s = suggestion(&app).await.expect("one").expect("a suggestion");
    assert_eq!((s.kind, s.recipe), (SuggestionKind::JustTellMe, RecipeId::Show));
    assert!(s.reason.contains("3 times"), "{}", s.reason);

    // An exam in two days comes first.
    cpp(&app, Some(2 * DAY + 3_600_000)).await;
    let s = suggestion(&app).await.expect("one").expect("a suggestion");
    assert_eq!((s.kind, s.recipe), (SuggestionKind::ExamClose, RecipeId::Cram));
    assert!(s.reason.contains("CSCE 121"), "{}", s.reason);

    // Keep: that one goes quiet and the next shows.
    let kept = answer_suggestion(&app, SuggestionAnswer { kind: SuggestionKind::ExamClose, switch: false })
        .await
        .expect("keep");
    assert_eq!(kept.recipe, RecipeId::Socratic);
    assert!(kept.kept.iter().any(|k| k.kind == SuggestionKind::ExamClose && k.until >= now_ms() + 13 * DAY));
    assert_eq!(suggestion(&app).await.expect("next").map(|s| s.kind), Some(SuggestionKind::JustTellMe));

    // Switch: the recipe changes and nothing more is suggested.
    let switched = answer_suggestion(&app, SuggestionAnswer { kind: SuggestionKind::JustTellMe, switch: true })
        .await
        .expect("switch");
    assert_eq!(switched.recipe, RecipeId::Show);
    assert_eq!(suggestion(&app).await.expect("none"), None);
    std::fs::remove_dir_all(&app.data).ok();
}

async fn system(app: &Arc<App>, id: String) -> String {
    app.db
        .call(move |c| {
            let row = db::chat(c, &id)?;
            let course = db::course(c, &row.chat.course_id)?;
            let units = db::units(c, &course.id)?;
            let profile = db::learning(c)?;
            Ok(chat::system_prompt(&row, &course, &units, &[], profile.as_ref()))
        })
        .await
        .expect("prompt")
}

#[tokio::test]
async fn the_tutors_prompt_carries_the_recipe_rules_and_the_chats_own_style() {
    let app = app("prompt");
    let (course, units) = cpp(&app, None).await;
    let row = tutor_chat(&app, &course, &units[0]).await;
    let before = system(&app, row.chat.id.clone()).await;
    assert!(before.contains("## How this learner learns\nTheir study recipe: Show me, then let me"), "{before}");

    let body = LearningPatch {
        recipe: Some(RecipeId::Ladder),
        rules: Some(vec!["Use C++17".into()]),
        comfort: Some(vec![Comfort::SimplerEnglish]),
        ..LearningPatch::default()
    };
    patch(&app, body).await.expect("patch");
    let text = system(&app, row.chat.id.clone()).await;
    assert!(text.contains("Problem ladder") && text.contains("- Use C++17") && text.contains("Simpler English"));
    assert!(text.contains("Style in this chat: teach"), "the recipe's own style");

    let own = ChatPatch { style: Some(ChatStyle::Drill), strictness: Some(20), ..ChatPatch::default() };
    let chat = chat::patch(&app, row.chat.id.clone(), own).await.expect("style");
    assert_eq!((chat.style, chat.strictness), (Some(ChatStyle::Drill), Some(20)));
    let text = system(&app, row.chat.id.clone()).await;
    assert!(text.contains("Style in this chat: drill") && text.contains("Strictness: gentle"), "{text}");
    let back = ChatPatch { clear_teaching: Some(true), ..ChatPatch::default() };
    let chat = chat::patch(&app, row.chat.id.clone(), back).await.expect("clear");
    assert_eq!((chat.style, chat.strictness), (None, None));

    // Builders never hear it.
    use crate::agent::prompts::{Prompt, render};
    let builder = render(Prompt::Chat(ChatRole::Builder), &course, &[], &[], None, clock());
    assert!(!builder.contains("How this learner learns") && !builder.contains("{{learner}}"));
    std::fs::remove_dir_all(&app.data).ok();
}

#[tokio::test]
async fn the_plan_follows_the_recipe() {
    let app = app("plan");
    let (course, _) = cpp(&app, Some(20 * DAY)).await;
    let plan = |app: Arc<App>, id: String| async move {
        app.db.call(move |c| crate::ops::plan_in(c, &id)).await.expect("plan")
    };
    let kinds = |p: &Plan| p.days.iter().flat_map(|d| &d.items).map(|it| it.kind).collect::<Vec<_>>();
    let show = plan(Arc::clone(&app), course.id.clone()).await;
    assert!(kinds(&show).contains(&PlanItemKind::Learn));
    patch(&app, LearningPatch { recipe: Some(RecipeId::Deep), ..LearningPatch::default() }).await.expect("deep");
    let deep = plan(Arc::clone(&app), course.id.clone()).await;
    assert!(kinds(&deep).contains(&PlanItemKind::Notes));
    assert!(!kinds(&deep).contains(&PlanItemKind::Learn), "Deep notes leads with notes, not a lesson");
    std::fs::remove_dir_all(&app.data).ok();
}
