//! Unit notes and PDF page maps (migration 031, docs/notes.md).

use contract::{Ms, NotesCheck, NotesStatus};
use cram_core::pagemap::PageMap;
use rusqlite::{Connection, OptionalExtension, Row, params};

use super::{all, dec, enc, from_json, opt_json, to_json};
use crate::error::ApiResult;

/// A unit's notes as stored.
#[derive(Debug, Clone)]
pub struct NotesRow {
    pub status: NotesStatus,
    pub detailed: String,
    pub summary: String,
    pub check: Option<NotesCheck>,
    pub error: String,
    pub started_at: Option<Ms>,
    pub written_at: Option<Ms>,
}

fn notes_row(r: &Row) -> rusqlite::Result<NotesRow> {
    Ok(NotesRow {
        status: dec(r.get("status")?)?,
        detailed: r.get("detailed")?,
        summary: r.get("summary")?,
        check: opt_json(r.get("check_json")?)?,
        error: r.get("error")?,
        started_at: r.get("started_at")?,
        written_at: r.get("written_at")?,
    })
}

/// The unit's notes; `None` when never written.
pub fn unit_notes(c: &Connection, unit_id: &str) -> ApiResult<Option<NotesRow>> {
    Ok(c.query_row("SELECT * FROM unit_notes WHERE unit_id = ?1", [unit_id], notes_row).optional()?)
}

/// The notes are being written from `at`: the last notes stay, the last error goes.
pub fn set_notes_writing(c: &Connection, unit_id: &str, at: Ms) -> ApiResult<()> {
    c.execute(
        "INSERT INTO unit_notes (unit_id, status, started_at) VALUES (?1, ?2, ?3) \
         ON CONFLICT(unit_id) DO UPDATE SET status = excluded.status, error = '', started_at = excluded.started_at",
        params![unit_id, enc(&NotesStatus::Writing), at],
    )?;
    Ok(())
}

/// The new notes, written at `at`.
pub fn set_notes_written(
    c: &Connection,
    unit_id: &str,
    detailed: &str,
    summary: &str,
    check: &NotesCheck,
    at: Ms,
) -> ApiResult<()> {
    c.execute(
        "UPDATE unit_notes SET status = ?2, detailed = ?3, summary = ?4, check_json = ?5, error = '', written_at = ?6 \
         WHERE unit_id = ?1",
        params![unit_id, enc(&NotesStatus::Ready), detailed, summary, to_json(check), at],
    )?;
    Ok(())
}

/// Writing failed for `error`; the last notes stay.
pub fn set_notes_failed(c: &Connection, unit_id: &str, error: &str) -> ApiResult<()> {
    c.execute(
        "UPDATE unit_notes SET status = ?2, error = ?3 WHERE unit_id = ?1",
        params![unit_id, enc(&NotesStatus::Failed), error],
    )?;
    Ok(())
}

/// Notes still marked Writing when CRAM starts lost their writer with the last run.
pub fn fail_orphaned_notes(c: &Connection) -> ApiResult<()> {
    c.execute(
        "UPDATE unit_notes SET status = ?1, error = 'CRAM was closed while the notes were being written.' \
         WHERE status = ?2",
        params![enc(&NotesStatus::Failed), enc(&NotesStatus::Writing)],
    )?;
    Ok(())
}

/// A PDF source's page map and the file size it was made from.
pub fn page_map(c: &Connection, source_id: &str) -> ApiResult<Option<(u64, PageMap)>> {
    let row = c
        .query_row("SELECT bytes, map_json FROM source_pages WHERE source_id = ?1", [source_id], |r| {
            Ok((r.get::<_, i64>(0)?, from_json::<PageMap>(r.get(1)?)?))
        })
        .optional()?;
    Ok(row.map(|(bytes, map)| (u64::try_from(bytes).unwrap_or(0), map)))
}

/// Every page map, by source.
pub fn page_maps(c: &Connection) -> ApiResult<Vec<(String, PageMap)>> {
    all(c, "SELECT source_id, map_json FROM source_pages", [], |r| Ok((r.get(0)?, from_json(r.get(1)?)?)))
}

pub fn set_page_map(c: &Connection, source_id: &str, bytes: u64, map: &PageMap, at: Ms) -> ApiResult<()> {
    c.execute(
        "INSERT INTO source_pages (source_id, bytes, map_json, made_at) VALUES (?1, ?2, ?3, ?4) \
         ON CONFLICT(source_id) DO UPDATE SET bytes = excluded.bytes, map_json = excluded.map_json, \
         made_at = excluded.made_at",
        params![source_id, i64::try_from(bytes).unwrap_or(i64::MAX), to_json(map), at],
    )?;
    Ok(())
}
