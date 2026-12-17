-- The textbook voice (docs/voice.md): one card per course, written from one of its PDF books. Local, never shared.
-- Additive only.

CREATE TABLE course_voice (
    course_id   TEXT PRIMARY KEY REFERENCES courses(id) ON DELETE CASCADE,
    -- the book; removing it turns Voice off
    source_id   TEXT NOT NULL REFERENCES sources(id) ON DELETE CASCADE,
    -- writing, ready or failed
    status      TEXT NOT NULL,
    -- the card (plain text), kept while a rewrite runs and after one fails
    card        TEXT NOT NULL DEFAULT '',
    error       TEXT NOT NULL DEFAULT '',
    -- the pages the writer read: "pp. 3, 45–46"
    read        TEXT NOT NULL DEFAULT '',
    -- where the card is followed
    tutor       INTEGER NOT NULL DEFAULT 1,
    notes       INTEGER NOT NULL DEFAULT 1,
    quizzes     INTEGER NOT NULL DEFAULT 1,
    started_at  INTEGER,
    written_at  INTEGER
);
