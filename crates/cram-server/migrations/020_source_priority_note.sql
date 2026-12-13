-- The learner's own marks on a source: flagged as a priority, and a comment for the agents. Local, never shared.
-- Additive only.
ALTER TABLE sources ADD COLUMN priority INTEGER NOT NULL DEFAULT 0;
ALTER TABLE sources ADD COLUMN note TEXT NOT NULL DEFAULT '';
