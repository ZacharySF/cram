-- Priming question freshness: the content hash of the unit (title, summary, objectives, source refs) a question was
-- written for. A question whose unit changed since is stale and never asked. '' = written before this column.
ALTER TABLE priming_questions ADD COLUMN unit_hash TEXT NOT NULL DEFAULT '';
