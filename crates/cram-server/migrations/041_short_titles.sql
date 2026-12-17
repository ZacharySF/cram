-- When a course's unit and module titles were held to the short-title rule (`cram_core::titles`): NULL until then.
-- A course from before the rule gets its long titles shortened once, in the background, by an agent
-- (`crate::titles`). Additive only.
ALTER TABLE courses ADD COLUMN titles_checked_at INTEGER;
