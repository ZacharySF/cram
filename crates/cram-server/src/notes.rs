//! Unit notes (docs/notes.md). "Write notes" starts the notes writer: it gets every page the unit cites (the book's
//! page map turns the unit's printed pages into PDF pages, `pagemap`), writes Detailed notes in the block grammar
//! (`cram_core::notes`), one part per goal with a page link on each claim, and the checker holds them to the book:
//! every goal has a part, every quote is on the page it cites, every page label is that page's. What it finds goes
//! back to the writer once; what is still wrong after that is kept and shown. A second, cheap call shortens the
//! Detailed notes into the Summary. One writer per unit at a time; its status is stored, so it survives reloads.

use std::collections::{BTreeSet, HashSet};
use std::sync::{Arc, LazyLock, Mutex, PoisonError};

use contract::*;
use cram_core::notes::{self, Lookup, Report};
use serde::Deserialize;
use serde_json::Value;

use crate::agent::progress::Narrator;
use crate::agent::prompts::Prompt;
use crate::agent::tools::args;
use crate::agent::workers::{Patience, WRITE_TIMEOUT, Worker};
use crate::app::{AppRef, now_ms};
use crate::db::{self, NotesRow};
use crate::error::{ApiErr, ApiResult};
use crate::pagemap::{self, Book};

/// The writer's one tool.
pub const TOOL: &str = "submit_notes";
/// The longest notes taken, in characters: a chapter's worth, well past any one unit.
const MAX_CHARS: usize = 80_000;
/// The most pages the writer is given: a unit is a section or two.
const MAX_PAGES: usize = 30;

/// Units whose notes are being written.
static WRITING: LazyLock<Mutex<HashSet<Id>>> = LazyLock::new(Default::default);

fn writing() -> std::sync::MutexGuard<'static, HashSet<Id>> {
    WRITING.lock().unwrap_or_else(PoisonError::into_inner)
}

/// Where the writer's progress lines are kept (`Agents::progress`).
fn progress_key(unit_id: &str) -> String {
    format!("notes:{unit_id}")
}

fn view(app: &AppRef, unit_id: &str, row: Option<NotesRow>) -> UnitNotes {
    let progress = app.agents.progress(&progress_key(unit_id));
    match row {
        None => UnitNotes {
            unit_id: unit_id.to_owned(),
            status: NotesStatus::Missing,
            detailed: String::new(),
            summary: String::new(),
            check: None,
            error: String::new(),
            progress,
            started_at: None,
            written_at: None,
        },
        Some(r) => UnitNotes {
            unit_id: unit_id.to_owned(),
            status: r.status,
            detailed: r.detailed,
            summary: r.summary,
            check: r.check,
            error: r.error,
            progress,
            started_at: r.started_at,
            written_at: r.written_at,
        },
    }
}

/// A unit's notes (`GET /units/:id/notes`).
pub async fn get(app: &AppRef, unit_id: String) -> ApiResult<UnitNotes> {
    let id = unit_id.clone();
    let row = app
        .db
        .call(move |c| {
            db::unit(c, &id)?;
            db::unit_notes(c, &id)
        })
        .await?;
    Ok(view(app, &unit_id, row))
}

/// Starts writing a unit's notes (`POST /units/:id/notes`): "Write notes", and "Rewrite" over notes already written
/// (they stay until the new ones land). A unit already being written is a conflict.
pub async fn write(app: &AppRef, unit_id: String) -> ApiResult<UnitNotes> {
    let id = unit_id.clone();
    let unit = app.db.call(move |c| db::unit(c, &id)).await?;
    let info = app.agents.info(app).await;
    if !info.available {
        return Err(ApiErr::unavailable(format!(
            "Notes are written by an agent, and the agents are off: {}",
            info.error
        )));
    }
    if !writing().insert(unit_id.clone()) {
        return Err(ApiErr::conflict("These notes are being written already."));
    }
    app.agents.progress_clear(&progress_key(&unit_id));
    let id = unit_id.clone();
    let row = app
        .db
        .call(move |c| {
            db::set_notes_writing(c, &id, now_ms())?;
            db::unit_notes(c, &id)
        })
        .await;
    let row = match row {
        Ok(r) => r,
        Err(e) => {
            writing().remove(&unit_id);
            return Err(e);
        }
    };
    app.emit(Event::NotesChanged { course_id: unit.course_id.clone(), unit_id: unit_id.clone() });
    let job = Arc::clone(app);
    tokio::spawn(async move {
        let result = run(&job, &unit).await;
        store(&job, &unit, result).await;
    });
    Ok(view(app, &unit_id, row))
}

/// What a write came to.
struct Written {
    detailed: String,
    summary: String,
    check: NotesCheck,
}

async fn store(app: &AppRef, unit: &Unit, result: Result<Written, String>) {
    let id = unit.id.clone();
    let stored = match result {
        Ok(w) => app
            .db
            .call(move |c| db::set_notes_written(c, &id, &w.detailed, &w.summary, &w.check, now_ms()))
            .await
            .map_err(|e| e.message),
        Err(e) => Err(e),
    };
    match stored {
        Ok(()) => app.agents.progress_clear(&progress_key(&unit.id)),
        Err(e) => {
            tracing::warn!("notes for {}: {e}", unit.title);
            let id = unit.id.clone();
            if let Err(e) = app.db.call(move |c| db::set_notes_failed(c, &id, &e)).await {
                tracing::warn!("notes for {}: {}", unit.title, e.message);
            }
        }
    }
    writing().remove(&unit.id);
    app.emit(Event::NotesChanged { course_id: unit.course_id.clone(), unit_id: unit.id.clone() });
}

/// Tells the unit page what the writer is doing.
fn teller(app: &AppRef, unit: &Unit) -> impl FnMut(ProgressLine) + Send + Clone + 'static {
    let (app, course_id, unit_id) = (Arc::clone(app), unit.course_id.clone(), unit.id.clone());
    move |line: ProgressLine| {
        app.agents.progress_push(&progress_key(&unit_id), line.clone());
        app.emit(Event::NotesProgress { course_id: course_id.clone(), unit_id: unit_id.clone(), line });
    }
}

fn note(tell: &mut impl FnMut(ProgressLine), text: &str) {
    tell(ProgressLine { kind: ProgressKind::Note, text: text.to_owned(), at: now_ms() });
}

/// The unit's sources as the writer gets them: the PDF books with the pages the unit cites, and the rest.
struct Library {
    /// Each book and the PDF pages of it the writer is given.
    books: Vec<(Book, Vec<u32>)>,
    /// Sources cited without page text (not a PDF, or one CRAM couldn't read), with the unit's locator.
    others: Vec<(Source, String)>,
    /// Every source of the course.
    course: Vec<Id>,
    /// Why some quotes can't be checked.
    unchecked: Vec<String>,
}

impl Library {
    fn lookup(&self, source_id: &str, page: u32) -> Lookup<'_> {
        if let Some((b, _)) = self.books.iter().find(|(b, _)| b.source.id == source_id) {
            if b.unchecked().is_some() {
                return Lookup::Unchecked;
            }
            return match b.page(page) {
                Some(text) => Lookup::Page { text, label: b.map.label(page) },
                None => Lookup::Missing { pages: b.map.pages },
            };
        }
        if self.course.iter().any(|id| id == source_id) { Lookup::Unchecked } else { Lookup::Unknown }
    }

    /// Pages were given that quotes can be checked against, so every part must cite one.
    fn cite(&self) -> bool {
        self.books.iter().any(|(b, pages)| b.unchecked().is_none() && !pages.is_empty())
    }

    /// "Book.pdf pp. 208–215" for each book with pages given.
    fn read(&self) -> Vec<String> {
        self.books
            .iter()
            .filter(|(_, p)| !p.is_empty())
            .map(|(b, p)| format!("{} {}", b.source.name, pages(b, p)))
            .collect()
    }
}

/// The pages as the book prints them, consecutive ones as a range: "pp. 208–215, 217" (PDF pages where unlabelled).
pub(crate) fn pages(book: &Book, pdf: &[u32]) -> String {
    let label = |p: u32| book.map.label(p).map_or_else(|| format!("PDF {p}"), str::to_owned);
    let mut runs: Vec<(u32, u32)> = Vec::new();
    for &p in pdf {
        match runs.last_mut() {
            Some(r) if r.1 + 1 == p => r.1 = p,
            _ => runs.push((p, p)),
        }
    }
    let list: Vec<String> =
        runs.iter().map(|&(a, b)| if a == b { label(a) } else { format!("{}–{}", label(a), label(b)) }).collect();
    let prefix = if pdf.len() == 1 { "p." } else { "pp." };
    format!("{prefix} {}", list.join(", "))
}

async fn library(app: &AppRef, unit: &Unit, sources: &[Source], tell: &mut impl FnMut(ProgressLine)) -> Library {
    let mut lib = Library {
        books: Vec::new(),
        others: Vec::new(),
        course: sources.iter().map(|s| s.id.clone()).collect(),
        unchecked: Vec::new(),
    };
    let mut seen: Vec<&str> = Vec::new();
    for r in &unit.source_refs {
        if seen.contains(&r.source_id.as_str()) {
            continue;
        }
        seen.push(&r.source_id);
        let Some(s) = sources.iter().find(|s| s.id == r.source_id) else { continue };
        let locators: Vec<&str> =
            unit.source_refs.iter().filter(|x| x.source_id == s.id).map(|x| x.locator.as_str()).collect();
        if !pagemap::is_pdf(s) {
            lib.others.push((s.clone(), locators.join("; ")));
            continue;
        }
        note(tell, &format!("Reading the pages of {}", s.name));
        match pagemap::book(app, s).await {
            Ok(book) => {
                let mut pdf: Vec<u32> = locators.iter().flat_map(|l| book.map.locate(l)).collect();
                pdf.sort_unstable();
                pdf.dedup();
                pdf.truncate(MAX_PAGES);
                if let Some(why) = book.unchecked() {
                    lib.unchecked.push(why);
                    pdf.clear();
                }
                if pdf.is_empty() {
                    lib.others.push((s.clone(), locators.join("; ")));
                }
                lib.books.push((book, pdf));
            }
            Err(e) => {
                lib.unchecked.push(format!("{}: {e}", s.name));
                lib.others.push((s.clone(), locators.join("; ")));
            }
        }
    }
    if lib.unchecked.is_empty() && !lib.cite() {
        lib.unchecked.push("This unit cites no book pages to check quotes against.".to_owned());
    }
    lib
}

/// The writer's message: the unit, its goals, every page it cites with both page numbers, and the sources it cites
/// without page text. `voice` is the course's textbook voice card as the writer is told it (`voice::for_notes`), when
/// it has one and its Notes switch is on.
fn message(unit: &Unit, lib: &Library, voice: Option<&str>) -> String {
    let mut m = format!("Write the Detailed notes for the unit “{}”.\n", unit.title);
    if !unit.summary.trim().is_empty() {
        m.push_str(&format!("{}\n", unit.summary.trim()));
    }
    m.push_str("\nGoals (one part each, `{goals N}` in its heading):\n");
    for (i, g) in unit.objectives.iter().enumerate() {
        m.push_str(&format!("{}. {g}\n", i + 1));
    }
    if let Some(block) = voice {
        m.push_str(&format!("\n{block}"));
    }
    for (book, pdf) in lib.books.iter().filter(|(_, p)| !p.is_empty()) {
        m.push_str(&format!(
            "\n## {} (sourceId {}), {}\nEach page's text as CRAM extracted it; formulas come out garbled, so read the \
             PDF ({}) for those and quote only words.\n",
            book.source.name,
            book.source.id,
            pages(book, pdf),
            book.source.path
        ));
        for &p in pdf {
            let printed = book.map.label(p).map(|l| format!(" = printed p. {l}")).unwrap_or_default();
            m.push_str(&format!("\n### PDF page {p}{printed}\n{}\n", book.page(p).unwrap_or("").trim()));
        }
    }
    if !lib.others.is_empty() {
        m.push_str("\nAlso cited (read these yourself with `read`; quotes from them aren't checked):\n");
        for (s, locator) in &lib.others {
            let path = if s.path.is_empty() { "(file not on this machine)" } else { s.path.as_str() };
            m.push_str(&format!("- {} (sourceId {}, {path}): {locator}\n", s.name, s.id));
        }
    }
    m.push_str(&format!("\nCall `{TOOL}` once with the whole notes."));
    m
}

#[derive(Deserialize)]
struct NotesArg {
    notes: String,
}

/// Takes a `submit_notes` call: notes in the grammar, then checked. The checker's misses go back once; after that
/// the notes are taken with what is still wrong.
fn accept(v: Value, goals: &[String], lib: &Library, sent_back: &mut bool) -> Result<(String, Report), String> {
    let a: NotesArg = args(TOOL, v)?;
    let body = a.notes.trim();
    if body.chars().count() > MAX_CHARS {
        return Err(format!("The notes run past {MAX_CHARS} characters; tighten them."));
    }
    let parsed = notes::parse(body)?;
    let report = notes::check(&parsed, goals, lib.cite(), |s, p| lib.lookup(s, p));
    if !report.misses.is_empty() && !*sent_back {
        *sent_back = true;
        return Err(format!("CRAM's checker found:\n- {}\nFix every one.", report.misses.join("\n- ")));
    }
    Ok((body.to_owned(), report))
}

/// The goals the parts of `body` name, within the unit's `n`.
fn goals_named(body: &str, n: usize) -> Result<BTreeSet<u32>, String> {
    let n = u32::try_from(n).unwrap_or(u32::MAX);
    Ok(notes::parse(body)?.parts.iter().flat_map(|p| p.goals.iter().copied()).filter(|g| (1..=n).contains(g)).collect())
}

/// The Summary: the Detailed notes shortened by a cheap second call, covering the goals they cover.
async fn summarize(app: &AppRef, unit: &Unit, detailed: &str, covered: &[u32]) -> Result<String, String> {
    let message = format!(
        "This time write the Summary of the unit “{}”: shorten the Detailed notes below, nothing new from the book. \
         Keep every part's heading as it is, `{{goals N}}` included, and under each one to three lines: the rule, \
         formula or method in brief, with its page link. No worked examples or other `:::` blocks. Call `{TOOL}` with \
         the whole Summary.\n\n{detailed}",
        unit.title
    );
    let want: BTreeSet<u32> = covered.iter().copied().collect();
    let n = unit.objectives.len();
    let mut worker = Worker::spawn(app, &unit.course_id, Prompt::NotesWriter, &[TOOL], Some(Effort::Low)).await?;
    let result = worker
        .run(&message, TOOL, Patience::Within(WRITE_TIMEOUT), 1, |v| {
            let a: NotesArg = args(TOOL, v)?;
            let body = a.notes.trim();
            let got = goals_named(body, n)?;
            if got != want {
                return Err(format!(
                    "The summary's parts name goals {got:?}; the notes cover {want:?}. Keep every part and its goals."
                ));
            }
            Ok(body.to_owned())
        })
        .await;
    worker.close();
    result
}

async fn run(app: &AppRef, unit: &Unit) -> Result<Written, String> {
    let mut tell = teller(app, unit);
    let cid = unit.course_id.clone();
    let (sources, voice) = app
        .db
        .call(move |c| Ok((db::agent_sources(c, &cid)?, db::course_voice(c, &cid)?)))
        .await
        .map_err(|e| e.message)?;
    let lib = library(app, unit, &sources, &mut tell).await;
    let message = message(unit, &lib, crate::voice::for_notes(voice.as_ref()).as_deref());
    note(&mut tell, "Starting the notes writer");
    let goals = unit.objectives.clone();
    let mut worker = Worker::spawn(app, &unit.course_id, Prompt::NotesWriter, &[TOOL], None).await?;
    worker.narrate(Narrator::new(TOOL, "part", "{goal", goals.len(), tell.clone()));
    let mut sent_back = false;
    let written = worker
        .run(&message, TOOL, Patience::Within(WRITE_TIMEOUT), 2, |v| accept(v, &goals, &lib, &mut sent_back))
        .await;
    worker.close();
    let (detailed, report) = written?;
    note(&mut tell, "Shortening them into the Summary");
    let mut misses = report.misses;
    let summary = match summarize(app, unit, &detailed, &report.covered).await {
        Ok(s) => s,
        Err(e) => {
            misses.push(format!("No Summary was written: {e}"));
            String::new()
        }
    };
    Ok(Written {
        detailed,
        summary,
        check: NotesCheck {
            goals,
            covered: report.covered,
            quotes: report.quotes,
            quotes_found: report.found,
            misses,
            read: lib.read(),
            unchecked: lib.unchecked.join(" "),
        },
    })
}

pub mod blocks;

#[cfg(test)]
mod tests;
