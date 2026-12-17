//! Page peek's page text from the book's page cache, and the explain-it-back grader against the stand-in omp.

use serde_json::json;

use super::super::tests::{app_without_omp, calls, fixture, read, stubbed};
use super::*;

#[tokio::test]
async fn a_cited_page_comes_from_the_books_page_cache() {
    let app = app_without_omp();
    let (unit, book) = fixture(&app).await;
    let p = source_page(&app, book.clone(), 3).await.expect("page");
    assert_eq!((p.name.as_str(), p.page, p.pages, p.label.as_deref()), ("Book.pdf", 3, 4, Some("1")));
    assert!(p.text.contains("the method of implicit differ-\nentiation"), "{}", p.text);
    assert!(!p.text.contains('\u{c}'), "one page, not the next");

    for n in [0, 5] {
        let past = source_page(&app, book.clone(), n).await.expect_err("no such page");
        assert_eq!(past.status, axum::http::StatusCode::NOT_FOUND, "page {n}");
        assert!(past.message.contains("4 pages"), "{}", past.message);
    }
    let key = unit.source_refs[1].source_id.clone();
    let photo = source_page(&app, key, 1).await.expect_err("a photo has no pages");
    assert_eq!(photo.status, axum::http::StatusCode::BAD_REQUEST);
    let gone = source_page(&app, "nope".into(), 1).await.expect_err("no such source");
    assert_eq!(gone.status, axum::http::StatusCode::NOT_FOUND);
    std::fs::remove_dir_all(&app.data).ok();
}

fn input(answer: &str) -> ExplainInput {
    ExplainInput {
        prompt: "Why does every $y$-term pick up a $y'$?".into(),
        points: vec![
            "$y$ is a function of $x$".into(),
            "the chain rule".into(),
            "the inside's derivative is $y'$".into(),
        ],
        answer: answer.into(),
    }
}

#[tokio::test]
async fn the_grader_says_which_key_points_an_answer_covers() {
    let (app, bin) = stubbed("explain");
    let (unit, _) = fixture(&app).await;
    std::fs::write(bin.join("tool"), TOOL).expect("tool");
    // the first call names a point that isn't there and goes back; the second is kept
    calls(
        &bin,
        &[
            json!({ "covered": [2, 4], "feedback": "" }),
            json!({ "covered": [2, 3], "feedback": "Say why: y depends on x." }),
        ],
    );
    let r = explain(&app, unit.id.clone(), input("Because of the chain rule, so you multiply by y'."))
        .await
        .expect("checked");
    assert_eq!(r.covered, [false, true, true]);
    assert_eq!(r.feedback, "Say why: y depends on x.");
    let sent = read(&bin, "in.jsonl");
    assert!(sent.contains("1. $y$ is a function of $x$") && sent.contains("multiply by y'"), "{sent}");
    assert!(sent.contains("numbered 1 to 3"), "the bad call went back: {sent}");
    assert!(read(&bin, "args.txt").contains("--thinking low"));
    std::fs::remove_dir_all(&app.data).ok();
}

#[tokio::test]
async fn an_empty_answer_or_no_omp_is_refused_without_a_grader() {
    let (app, bin) = stubbed("explain-empty");
    let (unit, _) = fixture(&app).await;
    let empty = explain(&app, unit.id.clone(), input("  \n")).await.expect_err("nothing to check");
    assert_eq!(empty.status, axum::http::StatusCode::BAD_REQUEST);
    let mut none = input("the chain rule");
    none.points.clear();
    assert_eq!(
        explain(&app, unit.id.clone(), none).await.expect_err("no points").status,
        axum::http::StatusCode::BAD_REQUEST
    );
    assert!(read(&bin, "args.txt").is_empty(), "no grader started");
    std::fs::remove_dir_all(&app.data).ok();

    let off = app_without_omp();
    let (unit, _) = fixture(&off).await;
    let e = explain(&off, unit.id, input("the chain rule")).await.expect_err("no omp");
    assert_eq!(e.status, axum::http::StatusCode::SERVICE_UNAVAILABLE);
    std::fs::remove_dir_all(&off.data).ok();
}

#[tokio::test]
async fn the_routes_serve_a_page_and_check_an_answer() {
    let (app, bin) = stubbed("blocks-route");
    let (unit, book) = fixture(&app).await;
    std::fs::write(bin.join("tool"), TOOL).expect("tool");
    calls(&bin, &[json!({ "covered": [1, 2, 3], "feedback": "" })]);
    let (base, client) = crate::guard::tests::serve(&app).await;
    let client = client.build().expect("client");
    let page: SourcePage =
        client.get(format!("{base}/api/sources/{book}/pages/4")).send().await.expect("get").json().await.expect("page");
    assert_eq!((page.page, page.label.as_deref()), (4, Some("2")));
    let missing = client.get(format!("{base}/api/sources/{book}/pages/9")).send().await.expect("get");
    assert_eq!(missing.status(), reqwest::StatusCode::NOT_FOUND);
    let r: ExplainResult = client
        .post(format!("{base}/api/units/{}/notes/explain", unit.id))
        .json(&input("y is y(x), so the chain rule multiplies by y'."))
        .send()
        .await
        .expect("post")
        .json()
        .await
        .expect("result");
    assert_eq!(r.covered, [true, true, true]);
    std::fs::remove_dir_all(&app.data).ok();
}
