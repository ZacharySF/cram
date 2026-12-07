CREATE TABLE courses (
    id          TEXT PRIMARY KEY,
    title       TEXT NOT NULL,
    subject     TEXT NOT NULL,
    exam_at     INTEGER,
    exam_label  TEXT NOT NULL,
    settings    TEXT NOT NULL,
    created_at  INTEGER NOT NULL
);

CREATE TABLE sources (
    id         TEXT PRIMARY KEY,
    course_id  TEXT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
    name       TEXT NOT NULL,
    kind       TEXT NOT NULL,
    path       TEXT NOT NULL,
    bytes      INTEGER NOT NULL,
    added_at   INTEGER NOT NULL
);
CREATE INDEX sources_course ON sources(course_id);

CREATE TABLE units (
    id           TEXT PRIMARY KEY,
    course_id    TEXT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
    title        TEXT NOT NULL,
    summary      TEXT NOT NULL,
    objectives   TEXT NOT NULL,
    est_minutes  INTEGER NOT NULL,
    weight       INTEGER NOT NULL,
    source_refs  TEXT NOT NULL,
    module       TEXT NOT NULL,
    pos          TEXT,
    tested_out   INTEGER NOT NULL DEFAULT 0,
    mastered_at  INTEGER,
    started_at   INTEGER,
    created_at   INTEGER NOT NULL
);
CREATE INDEX units_course ON units(course_id);

CREATE TABLE prereqs (
    course_id  TEXT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
    from_id    TEXT NOT NULL REFERENCES units(id) ON DELETE CASCADE,
    to_id      TEXT NOT NULL REFERENCES units(id) ON DELETE CASCADE,
    PRIMARY KEY (from_id, to_id)
);
CREATE INDEX prereqs_course ON prereqs(course_id);

CREATE TABLE cards (
    id              TEXT PRIMARY KEY,
    course_id       TEXT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
    unit_id         TEXT NOT NULL REFERENCES units(id) ON DELETE CASCADE,
    kind            TEXT NOT NULL,
    front           TEXT NOT NULL,
    back            TEXT NOT NULL,
    explanation     TEXT NOT NULL,
    hint            TEXT NOT NULL,
    source_locator  TEXT NOT NULL,
    memory          TEXT NOT NULL,
    suspended       INTEGER NOT NULL DEFAULT 0,
    leech           INTEGER NOT NULL DEFAULT 0,
    origin          TEXT NOT NULL,
    created_at      INTEGER NOT NULL
);
CREATE INDEX cards_course ON cards(course_id);
CREATE INDEX cards_unit ON cards(unit_id);

CREATE TABLE review_logs (
    id               TEXT PRIMARY KEY,
    course_id        TEXT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
    card_id          TEXT NOT NULL REFERENCES cards(id) ON DELETE CASCADE,
    unit_id          TEXT NOT NULL,
    at               INTEGER NOT NULL,
    rating           TEXT NOT NULL,
    confidence       TEXT,
    response         TEXT NOT NULL,
    predicted        REAL NOT NULL,
    elapsed_ms       INTEGER NOT NULL,
    confident_error  INTEGER NOT NULL
);
CREATE INDEX review_logs_course ON review_logs(course_id, at);

CREATE TABLE quizzes (
    id           TEXT PRIMARY KEY,
    course_id    TEXT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
    title        TEXT NOT NULL,
    config       TEXT NOT NULL,
    status       TEXT NOT NULL,
    questions    TEXT NOT NULL,
    answers      TEXT NOT NULL,
    score        REAL,
    passed       INTEGER,
    created_at   INTEGER NOT NULL,
    started_at   INTEGER,
    finished_at  INTEGER,
    error        TEXT NOT NULL DEFAULT ''
);
CREATE INDEX quizzes_course ON quizzes(course_id, created_at);

CREATE TABLE chats (
    id                 TEXT PRIMARY KEY,
    course_id          TEXT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
    title              TEXT NOT NULL,
    role               TEXT NOT NULL,
    unit_ids           TEXT NOT NULL,
    parent_id          TEXT,
    excerpt            TEXT NOT NULL DEFAULT '',
    branch_message_id  TEXT,
    status             TEXT NOT NULL,
    error              TEXT NOT NULL DEFAULT '',
    session_file       TEXT NOT NULL DEFAULT '',
    created_at         INTEGER NOT NULL,
    updated_at         INTEGER NOT NULL
);
CREATE INDEX chats_course ON chats(course_id);

CREATE TABLE chat_messages (
    seq        INTEGER PRIMARY KEY AUTOINCREMENT,
    id         TEXT NOT NULL UNIQUE,
    chat_id    TEXT NOT NULL REFERENCES chats(id) ON DELETE CASCADE,
    author     TEXT NOT NULL,
    text       TEXT NOT NULL,
    tool       TEXT,
    widget     TEXT,
    widget_id  TEXT,
    at         INTEGER NOT NULL,
    entry_id   TEXT NOT NULL DEFAULT ''
);
CREATE INDEX chat_messages_chat ON chat_messages(chat_id, seq);
CREATE UNIQUE INDEX chat_messages_widget ON chat_messages(widget_id) WHERE widget_id IS NOT NULL;

CREATE TABLE day_overrides (
    course_id  TEXT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
    day        TEXT NOT NULL,
    minutes    INTEGER NOT NULL,
    PRIMARY KEY (course_id, day)
);
