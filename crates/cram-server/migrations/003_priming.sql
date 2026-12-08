-- Priming, "Find what you know" (docs/priming.md). Additive only: old rows read as prior NULL, priming notStarted.

-- Prior JSON (level, source, missed objectives, at); NULL = never primed.
ALTER TABLE units ADD COLUMN prior_json TEXT;
ALTER TABLE courses ADD COLUMN priming TEXT NOT NULL DEFAULT 'notStarted';
-- The Prove it quiz of a priming session: graded per unit on finish.
ALTER TABLE quizzes ADD COLUMN prove_it INTEGER NOT NULL DEFAULT 0;

CREATE TABLE priming_sessions (
    id                   TEXT PRIMARY KEY,
    course_id            TEXT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
    mode                 TEXT NOT NULL,
    status               TEXT NOT NULL,
    unit_ids             TEXT NOT NULL,
    beliefs              TEXT NOT NULL,
    -- The question being asked now.
    current_id           TEXT,
    -- Bank question ids asked so far, in order.
    asked                TEXT NOT NULL DEFAULT '[]',
    -- The course's priming status before this session (restored on abandon).
    previous             TEXT NOT NULL,
    plan_minutes_before  INTEGER NOT NULL,
    error                TEXT NOT NULL DEFAULT '',
    created_at           INTEGER NOT NULL
);
CREATE INDEX priming_sessions_course ON priming_sessions(course_id, created_at);

-- The question bank: per unit one recall, one core and one stretch question, reused by every session.
CREATE TABLE priming_questions (
    id           TEXT PRIMARY KEY,
    course_id    TEXT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
    unit_id      TEXT NOT NULL REFERENCES units(id) ON DELETE CASCADE,
    tier         TEXT NOT NULL,
    kind         TEXT NOT NULL,
    prompt       TEXT NOT NULL,
    choices      TEXT NOT NULL,
    answer       TEXT NOT NULL,
    tolerance    REAL NOT NULL,
    explanation  TEXT NOT NULL,
    objective    TEXT NOT NULL,
    created_at   INTEGER NOT NULL
);
CREATE INDEX priming_questions_course ON priming_questions(course_id, unit_id);

CREATE TABLE priming_answers (
    session_id   TEXT NOT NULL REFERENCES priming_sessions(id) ON DELETE CASCADE,
    question_id  TEXT NOT NULL REFERENCES priming_questions(id) ON DELETE CASCADE,
    unit_id      TEXT NOT NULL,
    response     TEXT NOT NULL,
    correct      INTEGER NOT NULL,
    confidence   TEXT,
    dont_know    INTEGER NOT NULL,
    elapsed_ms   INTEGER NOT NULL,
    at           INTEGER NOT NULL,
    PRIMARY KEY (session_id, question_id)
);
CREATE INDEX priming_answers_unit ON priming_answers(unit_id);
