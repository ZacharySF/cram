//! Small pictures of PDF sources' first pages, for the Sources page (`GET /api/sources/:id/thumb`). The page can't draw
//! them itself: `/file` sends the whole file, and a 45 MB textbook is too much to fetch for a picture. Each is rendered
//! once with poppler's `pdftoppm` (`PDFTOPPM_BIN`, else on `PATH`; it ships with the `pdftotext` the page maps use),
//! a few at a time, and kept beside its course (`<course>/thumbs/<sourceId>.png`) until the source is removed.

use std::path::PathBuf;
use std::time::Duration;

use contract::Source;
use tokio::sync::Semaphore;

use crate::app::{AppRef, new_id};
use crate::db;
use crate::error::{ApiErr, ApiResult};
use crate::pagemap;

/// The longest side of a picture, in pixels: a row shows it about 40 px tall, so this is sharp at 2× and more.
pub const SIZE: u32 = 200;
/// Renders at once: a page full of new books asks for them all together, and each is a process reading a PDF.
static RENDERS: Semaphore = Semaphore::const_new(2);
/// The longest one first page may take (a scanned page can be a big image).
const TIMEOUT: Duration = Duration::from_secs(30);

/// Where a source's picture is kept.
pub fn cache(app: &AppRef, s: &Source) -> PathBuf {
    app.course_dir(&s.course_id).join("thumbs").join(format!("{}.png", s.id))
}

fn none() -> ApiErr {
    ApiErr::not_found("A picture of its first page")
}

/// Source `id`'s first page as a PNG: the kept one, else rendered now and kept. 404 for a source that isn't a PDF or
/// whose first page won't render.
pub async fn thumb(app: &AppRef, id: String) -> ApiResult<Vec<u8>> {
    let s = app.db.call(move |c| db::source(c, &id)).await?;
    if !pagemap::is_pdf(&s) {
        return Err(none());
    }
    let file = cache(app, &s);
    if let Ok(png) = tokio::fs::read(&file).await {
        return Ok(png);
    }
    let _turn = RENDERS.acquire().await.map_err(|e| ApiErr::internal(e.to_string()))?;
    // another ask for it may have rendered it while this one waited
    if let Ok(png) = tokio::fs::read(&file).await {
        return Ok(png);
    }
    let png = render(&s, &file).await.map_err(|e| {
        tracing::warn!("first page of {}: {e}", s.name);
        none()
    })?;
    Ok(png)
}

/// Renders `s`'s first page into `file` (through a file of its own, so a half-written picture is never served).
async fn render(s: &Source, file: &std::path::Path) -> Result<Vec<u8>, String> {
    let bin = pagemap::tool("PDFTOPPM_BIN", "pdftoppm").ok_or("poppler's pdftoppm isn't installed")?;
    let dir = file.parent().ok_or("no folder for it")?;
    tokio::fs::create_dir_all(dir).await.map_err(|e| e.to_string())?;
    // pdftoppm writes `<prefix>.png`
    let name = format!("{}.{}", s.id, new_id());
    let prefix = dir.join(&name);
    let made = dir.join(format!("{name}.png"));
    let size = SIZE.to_string();
    let args = [
        "-png".as_ref(),
        "-f".as_ref(),
        "1".as_ref(),
        "-l".as_ref(),
        "1".as_ref(),
        "-scale-to".as_ref(),
        size.as_ref(),
        "-singlefile".as_ref(),
        s.path.as_ref(),
        prefix.as_os_str(),
    ];
    let out = pagemap::run(&bin, &args, TIMEOUT).await?;
    if !out.status.success() {
        let _ = tokio::fs::remove_file(&made).await;
        let err = String::from_utf8_lossy(&out.stderr);
        return Err(err.lines().rev().find(|l| !l.trim().is_empty()).unwrap_or("pdftoppm failed").trim().to_owned());
    }
    let png = tokio::fs::read(&made).await.map_err(|e| format!("no picture came out: {e}"))?;
    tokio::fs::rename(&made, file).await.map_err(|e| e.to_string())?;
    Ok(png)
}

/// A removed source's picture goes too.
pub async fn forget(app: &AppRef, s: &Source) {
    let _ = tokio::fs::remove_file(cache(app, s)).await;
}

#[cfg(test)]
mod tests;
