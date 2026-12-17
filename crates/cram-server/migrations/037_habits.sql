-- Tutor habits (docs/architecture.md "Tutor habits"). The switches live in the learning profile's JSON, where a
-- profile stored before them reads as the defaults (`cram_core::learning::read_profile`), so no profile changes here.
-- Mistake memory: a unit's remembered first-try misses (`try_id` the level_tries miss), newest kept, until a right
-- twin fixes one or the learner deletes it. Surprise review: the chat question card that was a chat's surprise
-- question and the older unit it counts on. Local, never shared. Additive only.

CREATE TABLE mistake_notes (
    id       TEXT PRIMARY KEY,
    unit_id  TEXT NOT NULL REFERENCES units(id) ON DELETE CASCADE,
    try_id   TEXT NOT NULL UNIQUE,
    prompt   TEXT NOT NULL,
    said     TEXT NOT NULL,
    right    TEXT NOT NULL,
    why      TEXT NOT NULL,
    at       INTEGER NOT NULL
);
CREATE INDEX mistake_notes_unit ON mistake_notes(unit_id, at);

CREATE TABLE surprise_reviews (
    widget_id  TEXT PRIMARY KEY,
    chat_id    TEXT NOT NULL REFERENCES chats(id) ON DELETE CASCADE,
    unit_id    TEXT NOT NULL REFERENCES units(id) ON DELETE CASCADE,
    at         INTEGER NOT NULL
);
CREATE INDEX surprise_reviews_chat ON surprise_reviews(chat_id, at);
