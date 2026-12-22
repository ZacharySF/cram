//! The first-page pictures: rendered from a real one-page PDF with poppler's pdftoppm, kept by the source's id, served
//! with a long cache, refused for anything that isn't a PDF that renders, and removed with their source.

use std::sync::Arc;

use axum::body::to_bytes;
use axum::extract::{Path, State};
use axum::http::{StatusCode, header};
use contract::*;
use tokio::sync::broadcast;
use tokio_util::sync::CancellationToken;

use super::*;
use crate::agent::Agents;
use crate::app::{App, new_id, now_ms};
use crate::db::{self, Db};
use crate::share::Imports;
use crate::share_client::ShareClient;

fn app(tag: &str) -> Arc<App> {
    let data = std::env::temp_dir().join(format!("cram-thumbs-{tag}-{}", new_id()));
    std::fs::create_dir_all(data.join("courses")).expect("data dir");
    let (events, _) = broadcast::channel(64);
    Arc::new(App {
        db: Db::open(&data.join("cram.db")).expect("db"),
        events,
        data,
        agents: Agents::new(None),
        shutdown: CancellationToken::new(),
        share: ShareClient::new("http://127.0.0.1:9"),
        imports: Imports::default(),
        fitting: Default::default(),
        together: Default::default(),
        auth: Default::default(),
    })
}

async fn course(app: &Arc<App>) -> Course {
    app.create_course(NewCourse {
        title: "MATH 151".into(),
        subject: "Calculus 1".into(),
        exam_at: None,
        exam_label: String::new(),
        settings: None,
        visibility: None,
    })
    .await
    .expect("course")
}

/// A one-page US Letter PDF: a black band across the top of a white page.
fn tiny_pdf() -> Vec<u8> {
    let content = "0 0 0 rg 72 680 468 60 re f";
    let objects = [
        "<< /Type /Catalog /Pages 2 0 R >>".to_owned(),
        "<< /Type /Pages /Kids [3 0 R] /Count 1 >>".to_owned(),
        "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << >> >>".to_owned(),
        format!("<< /Length {} >>\nstream\n{content}\nendstream", content.len()),
    ];
    let mut out = b"%PDF-1.4\n".to_vec();
    let mut offsets = Vec::new();
    for (i, o) in objects.iter().enumerate() {
        offsets.push(out.len());
        out.extend(format!("{} 0 obj\n{o}\nendobj\n", i + 1).as_bytes());
    }
    let xref = out.len();
    out.extend(format!("xref\n0 {}\n0000000000 65535 f \n", objects.len() + 1).as_bytes());
    for o in offsets {
        out.extend(format!("{o:010} 00000 n \n").as_bytes());
    }
    out.extend(
        format!("trailer\n<< /Size {} /Root 1 0 R >>\nstartxref\n{xref}\n%%EOF\n", objects.len() + 1).as_bytes(),
    );
    out
}

/// A file source in the course, its file written to the course's sources folder.
async fn source(app: &Arc<App>, course_id: &str, name: &str, bytes: &[u8]) -> Source {
    let dir = app.sources_dir(course_id);
    std::fs::create_dir_all(&dir).expect("sources dir");
    let path = dir.join(name);
    std::fs::write(&path, bytes).expect("file");
    let s = Source {
        id: new_id(),
        course_id: course_id.to_owned(),
        name: name.to_owned(),
        kind: SourceKind::Other,
        path: path.display().to_string(),
        bytes: bytes.len() as u64,
        added_at: now_ms(),
        accepted: true,
        priority: false,
        note: String::new(),
    };
    let copy = s.clone();
    app.db.call(move |c| db::insert_source(c, &copy)).await.expect("insert");
    s
}

/// A PNG's width and height, from its header.
fn png_size(b: &[u8]) -> (u32, u32) {
    assert_eq!(&b[..8], b"\x89PNG\r\n\x1a\n", "a PNG");
    let at = |i: usize| u32::from_be_bytes([b[i], b[i + 1], b[i + 2], b[i + 3]]);
    (at(16), at(20))
}

async fn ask(app: &Arc<App>, id: &str) -> (StatusCode, axum::http::HeaderMap, Vec<u8>) {
    let r = match crate::api::source_thumb(State(Arc::clone(app)), Path(id.to_owned())).await {
        Ok(r) => r,
        Err(e) => return (e.status, Default::default(), Vec::new()),
    };
    let (parts, body) = r.into_parts();
    (parts.status, parts.headers, to_bytes(body, usize::MAX).await.expect("body").to_vec())
}

#[tokio::test]
async fn a_pdfs_first_page_comes_back_as_a_small_png_kept_by_its_id_with_a_long_cache() {
    let app = app("render");
    let c = course(&app).await;
    let s = source(&app, &c.id, "Syllabus.pdf", &tiny_pdf()).await;

    let (status, headers, body) = ask(&app, &s.id).await;
    assert_eq!(status, StatusCode::OK);
    assert_eq!(headers[header::CONTENT_TYPE], "image/png");
    let cache_control = headers[header::CACHE_CONTROL].to_str().expect("ascii");
    assert!(cache_control.contains("max-age=31536000") && cache_control.contains("immutable"), "{cache_control}");
    let (w, h) = png_size(&body);
    assert_eq!(h, SIZE, "the long side is SIZE");
    assert!(w < h && w > SIZE / 2, "a portrait page: {w}×{h}");
    assert_eq!(std::fs::read(cache(&app, &s)).expect("kept"), body, "kept in the data dir under its id");
    assert!(cache(&app, &s).starts_with(&app.data));
    std::fs::remove_dir_all(&app.data).ok();
}

#[tokio::test]
async fn a_second_ask_is_served_from_the_kept_picture() {
    let app = app("hit");
    let c = course(&app).await;
    let s = source(&app, &c.id, "Stewart.pdf", &tiny_pdf()).await;
    let (_, _, first) = ask(&app, &s.id).await;
    // the PDF can't be rendered again: only the kept picture can answer
    std::fs::remove_file(&s.path).expect("pdf gone");
    let (status, _, again) = ask(&app, &s.id).await;
    assert_eq!(status, StatusCode::OK);
    assert_eq!(again, first);
    std::fs::remove_dir_all(&app.data).ok();
}

#[tokio::test]
async fn only_a_pdf_that_renders_has_a_picture() {
    let app = app("refused");
    let c = course(&app).await;
    let photo = source(&app, &c.id, "1000027401.jpeg", b"\xff\xd8\xff\xe0 not much of a photo").await;
    let broken = source(&app, &c.id, "kang final.pdf", b"%PDF-1.4 stand-in").await;
    let link = app
        .add_link(
            c.id.clone(),
            NewLink { url: "https://www.youtube.com/watch?v=gSubXB3HUgc".into(), title: String::new() },
        )
        .await
        .expect("link");
    for (what, id) in [("a photo", &photo.id), ("a PDF that won't render", &broken.id), ("a link", &link.id)] {
        let (status, _, _) = ask(&app, id).await;
        assert_eq!(status, StatusCode::NOT_FOUND, "{what}");
    }
    assert!(!cache(&app, &broken).exists(), "nothing kept for a failed render");
    assert!(!cache(&app, &photo).exists());
    assert_eq!(ask(&app, "nope").await.0, StatusCode::NOT_FOUND, "no such source");
    std::fs::remove_dir_all(&app.data).ok();
}

#[tokio::test]
async fn removing_a_source_removes_its_picture() {
    let app = app("forget");
    let c = course(&app).await;
    let s = source(&app, &c.id, "Syllabus.pdf", &tiny_pdf()).await;
    assert_eq!(ask(&app, &s.id).await.0, StatusCode::OK);
    assert!(cache(&app, &s).exists());

    let removed = crate::api::delete_source(State(Arc::clone(&app)), Path(s.id.clone())).await.expect("delete");
    assert_eq!(removed, StatusCode::NO_CONTENT);
    assert!(!cache(&app, &s).exists(), "the picture went with it");
    assert!(!std::path::Path::new(&s.path).exists(), "and the file");
    std::fs::remove_dir_all(&app.data).ok();
}
