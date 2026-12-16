-- Unit notes and PDF page maps (docs/notes.md). Local, never shared. Additive only.

-- One row per unit once its notes are first written.
CREATE TABLE unit_notes (
    unit_id     TEXT PRIMARY KEY REFERENCES units(id) ON DELETE CASCADE,
    -- writing, ready or failed
    status      TEXT NOT NULL,
    -- the last notes written (block grammar), kept while a rewrite runs and after one fails
    detailed    TEXT NOT NULL DEFAULT '',
    summary     TEXT NOT NULL DEFAULT '',
    -- the checker's report on `detailed` (`NotesCheck` as JSON)
    check_json  TEXT,
    error       TEXT NOT NULL DEFAULT '',
    started_at  INTEGER,
    written_at  INTEGER
);

-- One row per PDF source once it is mapped; its pages' text is cached in <course>/pages/<sourceId>.txt.
CREATE TABLE source_pages (
    source_id  TEXT PRIMARY KEY REFERENCES sources(id) ON DELETE CASCADE,
    -- the file's size when mapped: a different size is a different file, mapped again
    bytes      INTEGER NOT NULL,
    -- `cram_core::pagemap::PageMap` as JSON
    map_json   TEXT NOT NULL,
    made_at    INTEGER NOT NULL
);
