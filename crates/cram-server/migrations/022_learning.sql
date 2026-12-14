-- The learning type (docs/architecture.md "Learning type"). Additive only.
-- `learning_json`: the learner's `LearningProfile` (dials, lab answers, mix, promises, moves); NULL until the lab is
-- finished or skipped or a dial is turned. Kept on this computer only.
ALTER TABLE account ADD COLUMN learning_json TEXT;
-- A chat's own teaching: a learning type id it teaches like, and a strictness (0–100) over the profile's push dial.
-- NULL follows the profile.
ALTER TABLE chats ADD COLUMN mode TEXT;
ALTER TABLE chats ADD COLUMN strictness INTEGER;
-- The one tuning question asked after a tutor chat (`TuneQuestion` JSON); `answered_at` once the learner picked.
CREATE TABLE learning_tunes (
    chat_id TEXT PRIMARY KEY REFERENCES chats(id) ON DELETE CASCADE,
    question TEXT NOT NULL,
    asked_at INTEGER NOT NULL,
    answered_at INTEGER
);
