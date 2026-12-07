-- Sharing (docs/sharing.md). origin_key: the entity's key in the share it was imported from;
-- origin_hash: hash of the content as imported (local-edit detection). Both NULL for things made here.
ALTER TABLE units ADD COLUMN origin_key TEXT;
ALTER TABLE units ADD COLUMN origin_hash TEXT;
ALTER TABLE cards ADD COLUMN origin_key TEXT;
ALTER TABLE cards ADD COLUMN origin_hash TEXT;
ALTER TABLE quizzes ADD COLUMN origin_key TEXT;
ALTER TABLE quizzes ADD COLUMN origin_hash TEXT;
ALTER TABLE sources ADD COLUMN origin_key TEXT;
ALTER TABLE sources ADD COLUMN origin_hash TEXT;
ALTER TABLE chats ADD COLUMN origin_key TEXT;
ALTER TABLE chats ADD COLUMN origin_hash TEXT;

-- CourseOrigin JSON when imported; ShareInfo JSON (stale computed on read) when published from here.
ALTER TABLE courses ADD COLUMN origin_json TEXT;
ALTER TABLE courses ADD COLUMN share_json TEXT;
-- The share's edit token: never leaves this database except to the share service.
ALTER TABLE courses ADD COLUMN share_token TEXT;
-- content_hash of the last published revision.
ALTER TABLE courses ADD COLUMN share_hash TEXT;
