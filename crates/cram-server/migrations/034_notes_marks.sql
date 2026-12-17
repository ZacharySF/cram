-- Studying a unit's notes (docs/notes.md § "Studying the notes"): Got it / Shaky on each part, and your highlights.
-- Local, never shared. Additive only.

-- One row per marked part, named by its title as written. `shaky_at` is when it was last marked Shaky, kept after a
-- Got it, so the plan can show the day's "Shaky parts" step done.
CREATE TABLE notes_marks (
    unit_id    TEXT NOT NULL REFERENCES units(id) ON DELETE CASCADE,
    part       TEXT NOT NULL,
    -- got or shaky
    mark       TEXT NOT NULL,
    shaky_at   INTEGER,
    marked_at  INTEGER NOT NULL,
    PRIMARY KEY (unit_id, part)
);

-- A highlight, anchored by its words and a little text either side (never by offsets), so a rewrite keeps it.
CREATE TABLE notes_highlights (
    id          TEXT PRIMARY KEY,
    unit_id     TEXT NOT NULL REFERENCES units(id) ON DELETE CASCADE,
    quote       TEXT NOT NULL,
    before      TEXT NOT NULL DEFAULT '',
    after       TEXT NOT NULL DEFAULT '',
    created_at  INTEGER NOT NULL
);
CREATE INDEX notes_highlights_unit ON notes_highlights(unit_id, created_at);
