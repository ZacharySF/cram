-- Flagging a bad question, wrong or unclear (docs/architecture.md "Flagged questions"). A chat question card keeps
-- its flag in its widget. Additive only.

-- Find what you know: the session the question was flagged in and when, NULL while it isn't flagged. A flagged question
-- is never asked again and its unit's next writer is shown it as what not to write; the flag can come off until that
-- session ends.
ALTER TABLE priming_questions ADD COLUMN flagged_in TEXT;
ALTER TABLE priming_questions ADD COLUMN flagged_at INTEGER;
-- A quiz's flagged questions, by id (a JSON array): they don't count and are never asked again.
ALTER TABLE quizzes ADD COLUMN flagged TEXT NOT NULL DEFAULT '[]';
