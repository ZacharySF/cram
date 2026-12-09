-- Time-aware planning (docs/crunch.md). Additive only. Bedtime and wake live in the settings JSON (serde defaults).

-- Must cover / Not on my exam, per unit. Local: never shared.
CREATE TABLE course_unit_flags (
    unit_id    TEXT PRIMARY KEY REFERENCES units(id) ON DELETE CASCADE,
    course_id  TEXT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
    flag       TEXT NOT NULL
);
CREATE INDEX course_unit_flags_course ON course_unit_flags(course_id);

-- What Begin starts: a timeline of blocks sized to the minutes the learner has right now.
CREATE TABLE cram_sessions (
    id           TEXT PRIMARY KEY,
    course_id    TEXT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
    minutes      INTEGER NOT NULL,
    blocks       TEXT NOT NULL,
    started_at   INTEGER NOT NULL,
    finished_at  INTEGER
);
CREATE INDEX cram_sessions_course ON cram_sessions(course_id, started_at);

-- One cram sheet section per unit, with the unit's content hash it was written against.
CREATE TABLE cram_sheets (
    course_id   TEXT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
    unit_id     TEXT NOT NULL REFERENCES units(id) ON DELETE CASCADE,
    unit_hash   TEXT NOT NULL,
    body        TEXT NOT NULL,
    updated_at  INTEGER NOT NULL,
    PRIMARY KEY (course_id, unit_id)
);

-- Strict was the only default, so existing courses move to Auto once; the time is kept for the plan's notice.
ALTER TABLE courses ADD COLUMN gating_auto_at INTEGER;
UPDATE courses
SET settings = json_set(settings, '$.gating', 'auto'),
    gating_auto_at = CAST(strftime('%s', 'now') AS INTEGER) * 1000
WHERE json_extract(settings, '$.gating') = 'strict';
