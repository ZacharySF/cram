//! A course's voice card (migration 035, docs/voice.md).

use contract::{CourseVoice, Id, Ms, VoicePatch, VoiceStatus};
use rusqlite::{Connection, OptionalExtension, Row, params};

use super::{dec, enc, page_map, sources};
use crate::error::ApiResult;

fn voice_row(r: &Row) -> rusqlite::Result<CourseVoice> {
    Ok(CourseVoice {
        course_id: r.get("course_id")?,
        source_id: Some(r.get("source_id")?),
        source_name: r.get("source_name")?,
        status: dec(r.get("status")?)?,
        card: r.get("card")?,
        error: r.get("error")?,
        read: r.get("read")?,
        tutor: r.get("tutor")?,
        notes: r.get("notes")?,
        quizzes: r.get("quizzes")?,
        started_at: r.get("started_at")?,
        written_at: r.get("written_at")?,
        // only the routes show them (`voice_books`); every agent spawn reads the card, and needs none
        books: Vec::new(),
    })
}

/// The course's voice card with its book's name, without `books`; `None` when Voice is off.
pub fn course_voice(c: &Connection, course_id: &str) -> ApiResult<Option<CourseVoice>> {
    Ok(c.query_row(
        "SELECT v.*, s.name AS source_name FROM course_voice v JOIN sources s ON s.id = v.source_id \
         WHERE v.course_id = ?1",
        [course_id],
        voice_row,
    )
    .optional()?)
}

/// The course's PDF sources that can lend their voice (`cram_core::voice::lends_voice`), in the Sources order.
pub fn voice_books(c: &Connection, course_id: &str) -> ApiResult<Vec<Id>> {
    let mut out = Vec::new();
    for s in sources(c, course_id)?.into_iter().filter(crate::pagemap::is_pdf) {
        let map = page_map(c, &s.id)?;
        if cram_core::voice::lends_voice(s.kind, map.as_ref().map(|(_, m)| m)) {
            out.push(s.id);
        }
    }
    Ok(out)
}

/// The card is being written from `source_id` since `at`. From the same book the last card stays until the new one
/// lands; another book's card goes. The switches stay as they were.
pub fn set_voice_writing(c: &Connection, course_id: &str, source_id: &str, at: Ms) -> ApiResult<()> {
    c.execute(
        "INSERT INTO course_voice (course_id, source_id, status, started_at) VALUES (?1, ?2, ?3, ?4) \
         ON CONFLICT(course_id) DO UPDATE SET \
         card = CASE WHEN source_id = excluded.source_id THEN card ELSE '' END, \
         read = CASE WHEN source_id = excluded.source_id THEN read ELSE '' END, \
         written_at = CASE WHEN source_id = excluded.source_id THEN written_at ELSE NULL END, \
         source_id = excluded.source_id, status = excluded.status, error = '', started_at = excluded.started_at",
        params![course_id, source_id, enc(&VoiceStatus::Writing), at],
    )?;
    Ok(())
}

/// The new card, written at `at` from the pages `read`.
pub fn set_voice_written(c: &Connection, course_id: &str, card: &str, read: &str, at: Ms) -> ApiResult<()> {
    c.execute(
        "UPDATE course_voice SET status = ?2, card = ?3, read = ?4, error = '', written_at = ?5 WHERE course_id = ?1",
        params![course_id, enc(&VoiceStatus::Ready), card, read, at],
    )?;
    Ok(())
}

/// Writing failed for `error`; the last card stays.
pub fn set_voice_failed(c: &Connection, course_id: &str, error: &str) -> ApiResult<()> {
    c.execute(
        "UPDATE course_voice SET status = ?2, error = ?3 WHERE course_id = ?1",
        params![course_id, enc(&VoiceStatus::Failed), error],
    )?;
    Ok(())
}

/// The learner's edit of the card or its switches: a field left `None` stays as it was. The card arrives checked.
pub fn set_voice_marks(c: &Connection, course_id: &str, p: &VoicePatch) -> ApiResult<()> {
    c.execute(
        "UPDATE course_voice SET card = COALESCE(?2, card), tutor = COALESCE(?3, tutor), \
         notes = COALESCE(?4, notes), quizzes = COALESCE(?5, quizzes) WHERE course_id = ?1",
        params![course_id, p.card, p.tutor, p.notes, p.quizzes],
    )?;
    Ok(())
}

/// Voice off: the card goes.
pub fn delete_voice(c: &Connection, course_id: &str) -> ApiResult<()> {
    c.execute("DELETE FROM course_voice WHERE course_id = ?1", [course_id])?;
    Ok(())
}

/// Cards still marked Writing when CRAM starts lost their writer with the last run.
pub fn fail_orphaned_voices(c: &Connection) -> ApiResult<()> {
    c.execute(
        "UPDATE course_voice SET status = ?1, error = 'CRAM was closed while the card was being written.' \
         WHERE status = ?2",
        params![enc(&VoiceStatus::Failed), enc(&VoiceStatus::Writing)],
    )?;
    Ok(())
}
