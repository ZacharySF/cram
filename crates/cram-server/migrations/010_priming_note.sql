-- Find what you know lets the learner say, after the feedback, what they knew and what they didn't, and answer
-- "Not sure" (seen it, can't answer it). Additive only.

-- Their words, trimmed; '' when they wrote nothing (and for answers from before this column).
ALTER TABLE priming_answers ADD COLUMN note TEXT NOT NULL DEFAULT '';
-- "Not sure" instead of an answer: the unit leans Partial (between a wrong answer and "I haven't learned this yet").
ALTER TABLE priming_answers ADD COLUMN not_sure INTEGER NOT NULL DEFAULT 0;
