-- Answering, from the review of #6 onward: "I'm struggling with this" instead of flagging a bad question, how much
-- effort agents put in instead of how hard they think, chat questions graded after a restart, and no quiz left in
-- the short-lived "rewriting" status (older builds can't read it).

-- A question the learner said they're struggling with: its unit moves up the plan and the tutor starts there. The
-- question itself is fine and can be asked again. Flags set before this meant the same learner signal, so they stay.
ALTER TABLE priming_questions RENAME COLUMN flagged TO struggling;

-- A chat's effort level (omp --thinking). The old "high" sent omp its own default, so it reads as Normal; "more" sent
-- less than the default and reads as More, which now really is more.
ALTER TABLE chats RENAME COLUMN thinking TO effort;
UPDATE chats SET effort = 'normal' WHERE effort = 'high';

-- The same rename inside stored course settings and quiz configs (JSON).
UPDATE courses SET settings = json_set(json_remove(settings, '$.thinking'), '$.effort',
    CASE json_extract(settings, '$.thinking') WHEN 'more' THEN 'more' WHEN 'max' THEN 'max' ELSE 'normal' END)
WHERE json_type(settings, '$.thinking') IS NOT NULL;
UPDATE quizzes SET config = json_set(json_remove(config, '$.thinking'), '$.effort',
    CASE json_extract(config, '$.thinking') WHEN 'more' THEN 'more' WHEN 'max' THEN 'max' WHEN 'normal' THEN 'normal'
        WHEN 'high' THEN 'normal' END)
WHERE json_type(config, '$.thinking') IS NOT NULL;

-- A chat question's right choice and why, kept with the question (never sent before it's answered) so it is graded
-- on the card even after CRAM restarts. '' for questions from before this column.
ALTER TABLE chat_messages ADD COLUMN widget_key TEXT NOT NULL DEFAULT '';
ALTER TABLE chat_messages ADD COLUMN widget_why TEXT NOT NULL DEFAULT '';

-- Quizzes left mid-rewrite go back to where they were; their questions were never removed.
UPDATE quizzes SET status = CASE WHEN started_at IS NULL THEN 'ready' ELSE 'inProgress' END
WHERE status = 'rewriting';
