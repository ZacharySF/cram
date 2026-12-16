-- The last time an imported course asked its share for a newer revision, and what it heard (`UpdateCheck` as JSON),
-- so the check runs by itself at most every few hours (docs/sharing.md, GET /courses/:id/update). Local, never
-- shared. Additive only.
ALTER TABLE courses ADD COLUMN update_check_json TEXT;
