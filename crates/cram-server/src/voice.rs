//! The textbook voice (docs/voice.md). Turning Voice on from a PDF book starts the voice writer: it gets 15–20 sample
//! pages spread across the book's sections (from the text and section starts its page map cached, `pagemap`,
//! picked by `cram_core::voice::sample`) and writes a short card: the book's symbols, how its worked examples are laid
//! out, its tone, its names for rules. One card per course; another book's replaces it. The learner can edit it, and
//! three switches say where it is followed: tutor chats, the notes writer, the quiz writers. One writer per course at
//! a time; its status is stored, so it survives reloads.

use std::collections::HashSet;
use std::sync::{Arc, LazyLock, Mutex, PoisonError};

use contract::*;
use cram_core::voice::{self as core, Place};
use serde::Deserialize;
use serde_json::{Value, json};

use crate::agent::prompts::Prompt;
use crate::agent::tools::args;
use crate::agent::workers::{Patience, WRITE_TIMEOUT, Worker};
use crate::app::{AppRef, now_ms};
use crate::db;
use crate::error::{ApiErr, ApiResult};
use crate::pagemap::{self, Book};

/// The writer's one tool.
pub const TOOL: &str = "submit_voice";
/// The longest card kept, in characters, written or edited: the writer is asked for under 250 words, and every
/// teaching agent carries it in each prompt.
const MAX_CHARS: usize = 3000;
/// The parts every written card has, each a line of its own (the learner's edits may drop them).
const PARTS: [&str; 4] = ["Symbols:", "Worked examples:", "Tone:", "Names for rules:"];

/// Courses whose card is being written.
static WRITING: LazyLock<Mutex<HashSet<Id>>> = LazyLock::new(Default::default);

fn writing() -> std::sync::MutexGuard<'static, HashSet<Id>> {
    WRITING.lock().unwrap_or_else(PoisonError::into_inner)
}

/// The `submit_voice` definition (`tools::definitions`).
pub fn tool_spec(name: &str) -> Option<(&'static str, Value)> {
    (name == TOOL).then(|| {
        (
            "Deliver the book's voice card, whole: its four parts as plain text.",
            json!({
                "type": "object",
                "properties": {
                    "card": { "type": "string", "description": "The card: Symbols, Worked examples, Tone, Names for rules." }
                },
                "required": ["card"]
            }),
        )
    })
}

/// The course's voice as the routes show it: its card (or Off) and the books that could lend theirs.
fn shown(c: &rusqlite::Connection, course_id: &str) -> ApiResult<CourseVoice> {
    let books = db::voice_books(c, course_id)?;
    Ok(match db::course_voice(c, course_id)? {
        Some(v) => CourseVoice { books, ..v },
        None => CourseVoice {
            course_id: course_id.to_owned(),
            source_id: None,
            source_name: String::new(),
            status: VoiceStatus::Off,
            card: String::new(),
            error: String::new(),
            read: String::new(),
            tutor: true,
            notes: true,
            quizzes: true,
            started_at: None,
            written_at: None,
            books,
        },
    })
}

/// The course's voice card (`GET /courses/:id/voice`).
pub async fn get(app: &AppRef, course_id: String) -> ApiResult<CourseVoice> {
    app.db
        .call(move |c| {
            db::course(c, &course_id)?;
            shown(c, &course_id)
        })
        .await
}

/// Turns Voice on from a book of the course (`cram_core::voice::lends_voice`), or rewrites its card (`POST
/// /courses/:id/voice`). The last card of the same book stays until the new one lands; another book's goes at once. A
/// card already being written is a conflict.
pub async fn write(app: &AppRef, course_id: String, source_id: String) -> ApiResult<CourseVoice> {
    let id = course_id.clone();
    let (source, map) = app
        .db
        .call(move |c| {
            db::course(c, &id)?;
            let source = db::source(c, &source_id)?;
            let map = db::page_map(c, &source.id)?.map(|(_, m)| m);
            Ok((source, map))
        })
        .await?;
    if source.course_id != course_id {
        return Err(ApiErr::bad("That book isn't one of this course's sources."));
    }
    if pagemap::is_pdf(&source) && map.is_none() {
        return Err(ApiErr::bad(format!("CRAM is still reading the pages of {}; try again in a minute.", source.name)));
    }
    if !pagemap::is_pdf(&source) || !core::lends_voice(source.kind, map.as_ref()) {
        return Err(ApiErr::bad(format!(
            "Voice reads a book: a PDF of {} pages or more that isn't a syllabus or a past exam, and {} isn't one.",
            core::MIN_PAGES,
            source.name
        )));
    }
    let info = app.agents.info(app).await;
    if !info.available {
        return Err(ApiErr::unavailable(format!(
            "The voice card is written by an agent, and omp is unavailable: {}",
            info.error
        )));
    }
    if !writing().insert(course_id.clone()) {
        return Err(ApiErr::conflict("The voice card is being written already."));
    }
    let (id, sid) = (course_id.clone(), source.id.clone());
    let shown = app
        .db
        .call(move |c| {
            db::set_voice_writing(c, &id, &sid, now_ms())?;
            shown(c, &id)
        })
        .await;
    let shown = match shown {
        Ok(v) => v,
        Err(e) => {
            writing().remove(&course_id);
            return Err(e);
        }
    };
    app.emit(Event::VoiceChanged { course_id });
    let job = Arc::clone(app);
    tokio::spawn(async move {
        let result = run(&job, &source).await;
        store(&job, &source, result).await;
    });
    Ok(shown)
}

/// The learner's edit of the card, or a switch (`PATCH /courses/:id/voice`). Nothing to edit while Voice is off, and
/// no edit to a card being rewritten (the new one would overwrite it).
pub async fn patch(app: &AppRef, course_id: String, mut p: VoicePatch) -> ApiResult<CourseVoice> {
    if let Some(card) = &p.card {
        p.card = Some(check(card).map_err(ApiErr::bad)?);
        if writing().contains(&course_id) {
            return Err(ApiErr::conflict("The card is being written; edit it once it lands."));
        }
    }
    let id = course_id.clone();
    let shown = app
        .db
        .call(move |c| {
            db::course(c, &id)?;
            if db::course_voice(c, &id)?.is_none() {
                return Err(ApiErr::bad("Voice is off: turn it on from a book first."));
            }
            db::set_voice_marks(c, &id, &p)?;
            shown(c, &id)
        })
        .await?;
    app.emit(Event::VoiceChanged { course_id });
    Ok(shown)
}

/// Voice off (`DELETE /courses/:id/voice`): the card goes. A writer still at work finds nothing to store into.
pub async fn turn_off(app: &AppRef, course_id: String) -> ApiResult<CourseVoice> {
    let id = course_id.clone();
    let shown = app
        .db
        .call(move |c| {
            db::course(c, &id)?;
            db::delete_voice(c, &id)?;
            shown(c, &id)
        })
        .await?;
    app.emit(Event::VoiceChanged { course_id });
    Ok(shown)
}

/// A card as kept: trimmed, not empty, short.
fn check(card: &str) -> Result<String, String> {
    let card = card.trim();
    if card.is_empty() {
        return Err("The card is empty.".to_owned());
    }
    if card.chars().count() > MAX_CHARS {
        return Err(format!("The card runs past {MAX_CHARS} characters; keep it short."));
    }
    Ok(card.to_owned())
}

#[derive(Deserialize)]
struct VoiceArg {
    card: String,
}

/// Takes a `submit_voice` call: a card with its four parts.
fn accept(v: Value) -> Result<String, String> {
    let a: VoiceArg = args(TOOL, v)?;
    let card = check(&a.card)?;
    let missing: Vec<&str> =
        PARTS.iter().copied().filter(|part| !card.lines().any(|l| l.trim().eq_ignore_ascii_case(part))).collect();
    if !missing.is_empty() {
        return Err(format!("The card needs each part on a line of its own; missing: {}", missing.join(" ")));
    }
    Ok(card)
}

/// The writer's message: each sample page's text with its PDF page, printed page and section.
fn message(book: &Book, pages: &[u32]) -> String {
    let mut m = format!(
        "Write the voice card for {}. Below are {} sample pages spread across it, as CRAM extracted their text: \
         formulas come out garbled, so read the PDF ({}) for those.\n",
        book.source.name,
        pages.len(),
        book.source.path
    );
    for &p in pages {
        let printed = book.map.label(p).map(|l| format!(" = printed p. {l}")).unwrap_or_default();
        let section = book
            .map
            .sections
            .iter()
            .rfind(|s| s.page <= p)
            .map(|s| format!(" (§{} {})", s.number, s.title))
            .unwrap_or_default();
        m.push_str(&format!("\n### PDF page {p}{printed}{section}\n{}\n", book.page(p).unwrap_or("").trim()));
    }
    m.push_str(&format!("\nCall `{TOOL}` once with the whole card."));
    m
}

/// Writes the card: (card, the pages read).
async fn run(app: &AppRef, source: &Source) -> Result<(String, String), String> {
    let book = pagemap::book(app, source).await?;
    if book.map.texted == 0 {
        return Err(format!("{} is a scan with no text to read its voice from.", source.name));
    }
    let texts: Vec<&str> = book.pages.iter().map(String::as_str).collect();
    let pages = core::sample(&book.map, &texts);
    if pages.is_empty() {
        return Err(format!("{} has no pages of prose to read its voice from.", source.name));
    }
    let mut worker = Worker::spawn(app, &source.course_id, Prompt::VoiceWriter, &[TOOL], None).await?;
    let card = worker.run(&message(&book, &pages), TOOL, Patience::Within(WRITE_TIMEOUT), 2, accept).await;
    worker.close();
    Ok((card?, crate::notes::pages(&book, &pages)))
}

async fn store(app: &AppRef, source: &Source, result: Result<(String, String), String>) {
    let id = source.course_id.clone();
    let stored = match result {
        Ok((card, read)) => {
            app.db.call(move |c| db::set_voice_written(c, &id, &card, &read, now_ms())).await.map_err(|e| e.message)
        }
        Err(e) => Err(e),
    };
    if let Err(e) = stored {
        tracing::warn!("voice card from {}: {e}", source.name);
        let id = source.course_id.clone();
        if let Err(e) = app.db.call(move |c| db::set_voice_failed(c, &id, &e)).await {
            tracing::warn!("voice card from {}: {}", source.name, e.message);
        }
    }
    writing().remove(&source.course_id);
    app.emit(Event::VoiceChanged { course_id: source.course_id.clone() });
}

/// Where an agent started with `prompt` follows the card from its system prompt: tutor and guide chats (both teach),
/// the quiz writer and the question maker. The notes writer gets it in its message, beside the pages (`for_notes`).
fn place(prompt: Prompt) -> Option<Place> {
    match prompt {
        Prompt::Chat(ChatRole::Tutor | ChatRole::Guide) => Some(Place::Tutor),
        Prompt::QuizWriter | Prompt::QuestionMaker => Some(Place::Quizzes),
        _ => None,
    }
}

fn told(voice: Option<&CourseVoice>, place: Place) -> Option<String> {
    let v = voice?;
    core::card_for(v, place).map(|card| core::block(&v.source_name, card))
}

/// What the system prompt of an agent started with `prompt` adds for the course's voice: its section, or '' when the
/// card doesn't apply there (Voice off, the place's switch off, no card yet).
pub fn system(prompt: Prompt, voice: Option<&CourseVoice>) -> String {
    place(prompt).and_then(|p| told(voice, p)).map(|b| format!("\n\n{b}")).unwrap_or_default()
}

/// The card's section for the notes writer's message, when the Notes switch is on.
pub fn for_notes(voice: Option<&CourseVoice>) -> Option<String> {
    told(voice, Place::Notes)
}

#[cfg(test)]
mod tests;
