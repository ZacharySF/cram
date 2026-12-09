-- Find what you know asks "How confident were you?" after the feedback, on 1–10, and lets the learner flag a bad
-- question. Additive only.

-- 1–10 as the learner set it; NULL when not given (and for answers from before this column). `confidence` stays the
-- three-level reading of it (1–3 guess, 4–6 unsure, 7–10 sure).
ALTER TABLE priming_answers ADD COLUMN sure INTEGER;
-- Flagged as wrong or unclear: never asked again, and shown to the writer as what not to write.
ALTER TABLE priming_questions ADD COLUMN flagged INTEGER NOT NULL DEFAULT 0;
