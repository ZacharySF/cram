-- Accounts (docs/sharing.md "Accounts"). Who can see a course on your profile once it is published; private until
-- the learner says otherwise.
ALTER TABLE courses ADD COLUMN visibility TEXT NOT NULL DEFAULT 'private';

-- This computer's sign-in: one row. `token`: the share service session token (never leaves this database except to
-- the share service); `me_json`: the last `Me` seen, shown when the service can't be reached; `skipped`: the
-- learner chose "Use without an account".
CREATE TABLE account (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    token TEXT,
    me_json TEXT,
    skipped INTEGER NOT NULL DEFAULT 0
);
INSERT INTO account (id) VALUES (1);
