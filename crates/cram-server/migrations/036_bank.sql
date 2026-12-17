-- The checked bank (docs/levels.md § New one like this): how each made question was made (`way`: same | harder |
-- combo | exam), and each unit's spares, made in the background so "New one like this" is instant. A spare is
-- `ready` (checked, waiting to be asked) or `dropped` (no checked one could be made; its step waits a day). Taking a
-- spare deletes it and records it in level_twins like any made question. Local, never shared. Additive only.

ALTER TABLE level_twins ADD COLUMN way TEXT NOT NULL DEFAULT 'same';

CREATE TABLE level_spares (
    id             TEXT PRIMARY KEY,
    unit_id        TEXT NOT NULL REFERENCES units(id) ON DELETE CASCADE,
    level          INTEGER NOT NULL,
    question_json  TEXT,
    status         TEXT NOT NULL,
    error          TEXT NOT NULL DEFAULT '',
    created_at     INTEGER NOT NULL
);
CREATE INDEX level_spares_unit ON level_spares(unit_id, status, level);
