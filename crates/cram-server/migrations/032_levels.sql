-- Levels (docs/levels.md): where each unit stands on its five steps, every first try that counts toward the next one,
-- the questions CRAM makes itself (twins of misses and "New one like this"), the quizzes written at a step, and each
-- unit's seen list so a new question really is new. Local, never shared. Additive only.

CREATE TABLE unit_levels (
    unit_id     TEXT PRIMARY KEY REFERENCES units(id) ON DELETE CASCADE,
    level       INTEGER NOT NULL DEFAULT 0,
    since       INTEGER NOT NULL DEFAULT 0,
    held        INTEGER NOT NULL DEFAULT 0,
    dropped_on  TEXT
);

-- One row per first try: `source` quiz | chat | review, `ref` the question id, the widget id, or card id and day.
CREATE TABLE level_tries (
    id           TEXT PRIMARY KEY,
    unit_id      TEXT NOT NULL REFERENCES units(id) ON DELETE CASCADE,
    source       TEXT NOT NULL,
    ref          TEXT NOT NULL,
    at           INTEGER NOT NULL,
    demand       INTEGER NOT NULL,
    correct      INTEGER NOT NULL,
    sure         INTEGER NOT NULL,
    from_memory  INTEGER NOT NULL,
    twin_of      TEXT,
    UNIQUE (unit_id, source, ref)
);
CREATE INDEX level_tries_unit ON level_tries(unit_id, at);

-- A made question: `id` is the question's (or chat card's) id. `root` is the miss it fixes (a level_tries id), NULL
-- for a "New one like this". `status` queued (being made) | ready (Fix and the next quiz serve it) | placed (put in a
-- quiz or a chat) | answered | dropped (no checked one could be made).
CREATE TABLE level_twins (
    id             TEXT PRIMARY KEY,
    unit_id        TEXT NOT NULL REFERENCES units(id) ON DELETE CASCADE,
    level          INTEGER NOT NULL,
    root           TEXT,
    base_json      TEXT NOT NULL,
    question_json  TEXT,
    status         TEXT NOT NULL,
    not_before     INTEGER NOT NULL DEFAULT 0,
    error          TEXT NOT NULL DEFAULT '',
    created_at     INTEGER NOT NULL
);
CREATE INDEX level_twins_unit ON level_twins(unit_id, status);

CREATE TABLE level_quizzes (
    quiz_id  TEXT PRIMARY KEY REFERENCES quizzes(id) ON DELETE CASCADE,
    level    INTEGER NOT NULL
);

CREATE TABLE seen_questions (
    unit_id  TEXT NOT NULL REFERENCES units(id) ON DELETE CASCADE,
    key      TEXT NOT NULL,
    at       INTEGER NOT NULL,
    PRIMARY KEY (unit_id, key)
);
