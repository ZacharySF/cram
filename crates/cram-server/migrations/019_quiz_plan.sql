-- An Auto quiz's plan: a JSON array of `PlannedQuestion`, one per question, set once the quiz writer's plan is
-- accepted. '[]' while it is planned, and for every quiz of a set count. Additive only.
ALTER TABLE quizzes ADD COLUMN plan TEXT NOT NULL DEFAULT '[]';
