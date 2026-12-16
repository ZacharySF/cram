//! The design lab's answers (`/api/lab/responses`): one JSON document at `<data>/design-lab/responses.json`, written
//! whole on every click in the lab so the coding agent can simply read the file. Nothing else reads it.

use std::path::PathBuf;

use contract::LabResponses;

use crate::app::{AppRef, new_id, now_ms};
use crate::error::{ApiErr, ApiResult};

/// One save at a time, so a slower write can't land over a newer one.
static WRITING: tokio::sync::Mutex<()> = tokio::sync::Mutex::const_new(());

pub fn path(app: &AppRef) -> PathBuf {
    app.data.join("design-lab").join("responses.json")
}

/// The stored answers; nothing answered yet before the first save.
pub async fn load(app: &AppRef) -> ApiResult<LabResponses> {
    match tokio::fs::read(path(app)).await {
        Ok(bytes) => Ok(serde_json::from_slice(&bytes)?),
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => Ok(LabResponses::default()),
        Err(e) => Err(e.into()),
    }
}

/// Replaces the stored answers with `r`, stamped now. Written to a fresh file beside it and renamed over it, so a
/// reader never sees half a document.
pub async fn save(app: &AppRef, mut r: LabResponses) -> ApiResult<LabResponses> {
    check(&r)?;
    r.updated_at = now_ms();
    let file = path(app);
    let dir = file.parent().expect("a file in the data dir");
    let _one = WRITING.lock().await;
    tokio::fs::create_dir_all(dir).await?;
    let part = dir.join(format!(".responses-{}.part", new_id()));
    tokio::fs::write(&part, serde_json::to_vec_pretty(&r)?).await?;
    if let Err(e) = tokio::fs::rename(&part, &file).await {
        tokio::fs::remove_file(&part).await.ok();
        return Err(e.into());
    }
    Ok(r)
}

/// Every key is `<section>/<question>` and every pick an option id.
fn check(r: &LabResponses) -> ApiResult<()> {
    for (key, answer) in &r.answers {
        let parts: Vec<&str> = key.split('/').collect();
        if parts.len() != 2 || parts.iter().any(|p| p.trim().is_empty()) {
            return Err(ApiErr::bad(format!("“{key}” is not <section>/<question>")));
        }
        if answer.picked.iter().any(|p| p.trim().is_empty()) {
            return Err(ApiErr::bad(format!("A blank pick in “{key}”")));
        }
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use contract::{LabAnswer, LabResponses};
    use reqwest::StatusCode;

    use crate::share::tests::app;

    fn answers() -> LabResponses {
        let mut r = LabResponses { updated_at: 0, done: true, answers: Default::default() };
        r.answers.insert(
            "home/layout".into(),
            LabAnswer { picked: vec!["A".into(), "C".into()], note: "A's header".into(), more: false, at: 5 },
        );
        r.answers.insert("sync/store".into(), LabAnswer { picked: vec![], note: String::new(), more: true, at: 6 });
        r
    }

    #[tokio::test(flavor = "multi_thread", worker_threads = 2)]
    async fn nothing_is_answered_before_the_first_save() {
        let app = app("http://127.0.0.1:9", "lab-empty");
        let (base, client) = crate::guard::tests::serve(&app).await;
        let res = client.build().expect("client").get(format!("{base}/api/lab/responses")).send().await.expect("get");
        assert_eq!(res.status(), StatusCode::OK);
        let r: LabResponses = res.json().await.expect("LabResponses");
        assert_eq!(r, LabResponses::default());
        assert!(!super::path(&app).exists(), "a look writes nothing");
        std::fs::remove_dir_all(&app.data).ok();
    }

    #[tokio::test(flavor = "multi_thread", worker_threads = 2)]
    async fn saved_answers_come_back_and_land_in_the_data_dir() {
        let app = app("http://127.0.0.1:9", "lab-round-trip");
        let (base, client) = crate::guard::tests::serve(&app).await;
        let client = client.build().expect("client");
        let url = format!("{base}/api/lab/responses");
        let before = crate::app::now_ms();
        let res = client.put(&url).json(&answers()).send().await.expect("put");
        assert_eq!(res.status(), StatusCode::OK);
        let saved: LabResponses = res.json().await.expect("LabResponses");
        assert!(saved.updated_at >= before, "stamped by the server");
        assert_eq!(LabResponses { updated_at: 0, ..saved.clone() }, answers());

        let got: LabResponses = client.get(&url).send().await.expect("get").json().await.expect("LabResponses");
        assert_eq!(got, saved);

        let file = super::path(&app);
        assert!(file.starts_with(&app.data) && file.ends_with("design-lab/responses.json"));
        let on_disk: serde_json::Value =
            serde_json::from_slice(&std::fs::read(&file).expect("the file")).expect("JSON");
        assert_eq!(on_disk["answers"]["home/layout"]["picked"], serde_json::json!(["A", "C"]));
        assert_eq!(on_disk["answers"]["sync/store"]["more"], true);
        assert_eq!(on_disk["done"], true);
        let left: Vec<_> = std::fs::read_dir(file.parent().expect("dir")).expect("dir").collect();
        assert_eq!(left.len(), 1, "no temporary file stays behind");

        // a later save replaces the whole document
        let mut fewer = answers();
        fewer.answers.remove("sync/store");
        fewer.done = false;
        client.put(&url).json(&fewer).send().await.expect("put").error_for_status().expect("2xx");
        let got: LabResponses = client.get(&url).send().await.expect("get").json().await.expect("LabResponses");
        assert_eq!(got.answers.len(), 1);
        assert!(!got.done);
        std::fs::remove_dir_all(&app.data).ok();
    }

    #[tokio::test(flavor = "multi_thread", worker_threads = 2)]
    async fn malformed_answers_are_refused_and_keep_what_was_saved() {
        let app = app("http://127.0.0.1:9", "lab-malformed");
        let (base, client) = crate::guard::tests::serve(&app).await;
        let client = client.build().expect("client");
        let url = format!("{base}/api/lab/responses");
        client.put(&url).json(&answers()).send().await.expect("put").error_for_status().expect("2xx");
        let kept = std::fs::read(super::path(&app)).expect("the file");

        let not_json = client.put(&url).header("content-type", "application/json").body("{ nope").send().await;
        assert!(not_json.expect("put").status().is_client_error());
        let wrong_shape = client.put(&url).json(&serde_json::json!({ "answers": { "a/b": { "picked": "A" } } })).send();
        assert!(wrong_shape.await.expect("put").status().is_client_error());
        for key in ["no-slash", "/q", "s/", "s/q/r"] {
            let mut bad = answers();
            bad.answers
                .insert(key.into(), LabAnswer { picked: vec!["A".into()], note: String::new(), more: false, at: 1 });
            let res = client.put(&url).json(&bad).send().await.expect("put");
            assert_eq!(res.status(), StatusCode::BAD_REQUEST, "{key}");
        }
        let mut blank_pick = answers();
        blank_pick.answers.get_mut("home/layout").expect("answer").picked.push(" ".into());
        assert_eq!(client.put(&url).json(&blank_pick).send().await.expect("put").status(), StatusCode::BAD_REQUEST);

        assert_eq!(std::fs::read(super::path(&app)).expect("the file"), kept, "the saved answers stay");
        std::fs::remove_dir_all(&app.data).ok();
    }
}
