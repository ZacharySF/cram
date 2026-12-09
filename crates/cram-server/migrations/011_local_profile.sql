-- Profiles without an online account (docs/sharing.md "Accounts"). Additive only. `local_json`: the learner's
-- `LocalProfile` (name, school, major) kept on this computer; NULL until they make one.
ALTER TABLE account ADD COLUMN local_json TEXT;
