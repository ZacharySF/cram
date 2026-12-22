//! PDF page maps (docs/notes.md § "Page map"). Each PDF source's text is extracted once with poppler's `pdftotext`
//! (`PDFTOTEXT_BIN`, else on `PATH`) and cached beside its course (`<course>/pages/<sourceId>.txt`, pages split by
//! form feeds); its page map (`cram_core::pagemap`) comes from the PDF's own page labels, read with qpdf (`QPDF_BIN`,
//! else on `PATH`; optional), or else from the printed page numbers in that text. The map's summary goes into every
//! agent's source list (`prompts::source_lines`), so the tutor's and the writers' page citations land on the right
//! PDF page. The notes writer reads the unit's pages from the cache and checks quotes against them.

use std::collections::{HashMap, HashSet};
use std::path::{Path, PathBuf};
use std::process::Stdio;
use std::sync::{Arc, LazyLock, PoisonError, RwLock};
use std::time::Duration;

use contract::{Id, Source, SourceKind};
use cram_core::pagemap::{self, Method, PageMap};

use crate::app::{AppRef, now_ms};
use crate::db;
use crate::platform::{command, find_program};

/// The longest a whole book's text may take to extract.
const EXTRACT_TIMEOUT: Duration = Duration::from_secs(300);
const LABELS_TIMEOUT: Duration = Duration::from_secs(60);

/// Each mapped source's summary for agents ("PDF 33–1214 = pp. 1–1182"), kept as maps are made and loaded.
static LINES: LazyLock<RwLock<HashMap<Id, String>>> = LazyLock::new(Default::default);
/// One extraction at a time, so the computer stays usable while a 1,400-page book is read.
static EXTRACTING: tokio::sync::Mutex<()> = tokio::sync::Mutex::const_new(());

/// A PDF source with its map and its pages' text, PDF page 1 first.
pub struct Book {
    pub source: Source,
    pub map: PageMap,
    pub pages: Vec<String>,
}

impl Book {
    /// Why quotes from it can't be checked against its pages; `None` when they can (it has text and page numbers).
    pub fn unchecked(&self) -> Option<String> {
        if self.map.texted == 0 {
            Some(format!("{} is a scan with no text to check quotes against.", self.source.name))
        } else if self.map.method == Method::Unnumbered {
            Some(format!("{} has no page numbers CRAM can read, so quotes from it weren't checked.", self.source.name))
        } else {
            None
        }
    }

    /// PDF page `page`'s text.
    pub fn page(&self, page: u32) -> Option<&str> {
        self.pages.get(usize::try_from(page.checked_sub(1)?).ok()?).map(String::as_str)
    }
}

/// A file source CRAM can map.
pub fn is_pdf(s: &Source) -> bool {
    s.kind != SourceKind::Link && !s.path.is_empty() && s.path.to_ascii_lowercase().ends_with(".pdf")
}

/// Where a source's pages' text is cached.
pub fn cache(app: &AppRef, s: &Source) -> PathBuf {
    app.course_dir(&s.course_id).join("pages").join(format!("{}.txt", s.id))
}

/// The pages of `pdftotext` output: each page ends with a form feed.
pub fn split(text: &str) -> Vec<String> {
    let mut pages: Vec<String> = text.split('\u{c}').map(str::to_owned).collect();
    if pages.last().is_some_and(|p| p.trim().is_empty()) {
        pages.pop();
    }
    pages
}

/// The agents' line for a mapped source: which PDF pages are which printed pages.
pub fn line(source_id: &str) -> Option<String> {
    LINES.read().unwrap_or_else(PoisonError::into_inner).get(source_id).cloned()
}

fn remember(source_id: &str, map: &PageMap) {
    let mut lines = LINES.write().unwrap_or_else(PoisonError::into_inner);
    match map.summary() {
        Some(s) => lines.insert(source_id.to_owned(), s),
        None => lines.remove(source_id),
    };
}

/// A removed source's cached pages and line go too.
pub async fn forget(app: &AppRef, s: &Source) {
    LINES.write().unwrap_or_else(PoisonError::into_inner).remove(&s.id);
    let _ = tokio::fs::remove_file(cache(app, s)).await;
}

/// `var`, else `name` on `PATH`.
pub(crate) fn tool(var: &str, name: &str) -> Option<PathBuf> {
    if let Some(p) = std::env::var_os(var).filter(|v| !v.is_empty()) {
        return Some(PathBuf::from(p));
    }
    find_program(&std::env::var_os("PATH")?, &[name])
}

pub(crate) async fn run(
    bin: &Path,
    args: &[&std::ffi::OsStr],
    timeout: Duration,
) -> Result<std::process::Output, String> {
    let what = bin.file_name().map(|n| n.to_string_lossy().into_owned()).unwrap_or_default();
    let child = command(bin)
        .args(args)
        .stdin(Stdio::null())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .kill_on_drop(true)
        .spawn()
        .map_err(|e| format!("{what} couldn't start: {e}"))?;
    tokio::time::timeout(timeout, child.wait_with_output())
        .await
        .map_err(|_| format!("{what} took too long"))?
        .map_err(|e| format!("{what} stopped: {e}"))
}

/// The whole book's text, pages split by form feeds.
async fn extract(path: &str) -> Result<String, String> {
    let bin = tool("PDFTOTEXT_BIN", "pdftotext").ok_or(
        "CRAM reads PDF pages with poppler's pdftotext, which isn't installed (Nix: `nix profile install \
         nixpkgs#poppler-utils`; Homebrew: `brew install poppler`; Windows: `winget install oschwartz10612.Poppler`, \
         then restart CRAM).",
    )?;
    let args = ["-enc".as_ref(), "UTF-8".as_ref(), "-eol".as_ref(), "unix".as_ref(), path.as_ref(), "-".as_ref()];
    let out = run(&bin, &args, EXTRACT_TIMEOUT).await?;
    if !out.status.success() {
        let err = String::from_utf8_lossy(&out.stderr);
        let last = err.lines().rev().find(|l| !l.trim().is_empty()).unwrap_or("no output");
        return Err(format!("pdftotext couldn't read it: {}", last.trim()));
    }
    Ok(String::from_utf8_lossy(&out.stdout).into_owned())
}

/// The PDF's own page labels, when qpdf is installed and the PDF has some.
async fn labels(path: &str, pages: usize) -> Option<Vec<String>> {
    let bin = tool("QPDF_BIN", "qpdf")?;
    let args = ["--json".as_ref(), "--json-key=pagelabels".as_ref(), path.as_ref()];
    let out = run(&bin, &args, LABELS_TIMEOUT).await.ok()?;
    // qpdf exits 3 for warnings with its output intact; the JSON decides
    let ranges = pagemap::qpdf_labels(&String::from_utf8_lossy(&out.stdout)).ok()?;
    (!ranges.is_empty()).then(|| pagemap::expand(&ranges, pages))
}

/// The book: from its cache while the file is unchanged, else extracted and mapped now (and kept).
pub async fn book(app: &AppRef, s: &Source) -> Result<Book, String> {
    let bytes = tokio::fs::metadata(&s.path).await.map_err(|e| format!("{} can't be opened: {e}", s.name))?.len();
    let id = s.id.clone();
    let stored = app.db.call(move |c| db::page_map(c, &id)).await.map_err(|e| e.message)?;
    let file = cache(app, s);
    if let Some((b, map)) = stored
        && b == bytes
        && let Ok(text) = tokio::fs::read_to_string(&file).await
    {
        remember(&s.id, &map);
        return Ok(Book { source: s.clone(), map, pages: split(&text) });
    }
    let _one = EXTRACTING.lock().await;
    let text = extract(&s.path).await?;
    let pages = split(&text);
    let refs: Vec<&str> = pages.iter().map(String::as_str).collect();
    let map = pagemap::build(&refs, labels(&s.path, pages.len()).await);
    if let Some(dir) = file.parent() {
        tokio::fs::create_dir_all(dir).await.map_err(|e| format!("Couldn't keep its pages: {e}"))?;
    }
    tokio::fs::write(&file, &text).await.map_err(|e| format!("Couldn't keep its pages: {e}"))?;
    let (id, stored_map) = (s.id.clone(), map.clone());
    app.db.call(move |c| db::set_page_map(c, &id, bytes, &stored_map, now_ms())).await.map_err(|e| e.message)?;
    remember(&s.id, &map);
    tracing::info!("mapped {} ({} pages, {:?})", s.name, map.pages, map.method);
    Ok(Book { source: s.clone(), map, pages })
}

/// Loads the maps already made and maps every PDF source without one, one at a time: at startup and after an upload.
pub async fn sweep(app: AppRef) {
    let found = app
        .db
        .call(|c| {
            let maps = db::page_maps(c)?;
            let mut sources = Vec::new();
            for course in db::courses(c)? {
                sources.extend(db::sources(c, &course.id)?.into_iter().filter(is_pdf));
            }
            Ok((maps, sources))
        })
        .await;
    let (maps, sources) = match found {
        Ok(f) => f,
        Err(e) => return tracing::warn!("page maps: {}", e.message),
    };
    let mapped: HashSet<Id> = maps.iter().map(|(id, _)| id.clone()).collect();
    for (id, map) in &maps {
        remember(id, map);
    }
    for s in sources.iter().filter(|s| !mapped.contains(&s.id)) {
        match book(&app, s).await {
            // a mapped book may lend its voice now (`voice`)
            Ok(_) => app.emit(contract::Event::VoiceChanged { course_id: s.course_id.clone() }),
            Err(e) => tracing::warn!("page map of {}: {e}", s.name),
        }
    }
}

/// Maps new PDF sources in the background.
pub fn soon(app: &AppRef) {
    tokio::spawn(sweep(Arc::clone(app)));
}
