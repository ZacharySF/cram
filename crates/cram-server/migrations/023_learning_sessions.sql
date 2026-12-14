-- The learning type without the lab (docs/architecture.md "Learning type").
-- A profile that only skipped the lab, with no dial ever turned, is no profile: the learner starts from the panel.
UPDATE account SET learning_json = NULL
WHERE learning_json IS NOT NULL
  AND json_extract(learning_json, '$.skipped') = 1
  AND json_array_length(json_extract(learning_json, '$.moves')) = 0;
-- How far the dials have learned from each tutor chat: messages after `through_at` are still to count;
-- `checked_at` is the last pass that looked (a chat not touched since is skipped).
CREATE TABLE learning_sessions (
    chat_id TEXT PRIMARY KEY REFERENCES chats(id) ON DELETE CASCADE,
    through_at INTEGER NOT NULL,
    checked_at INTEGER NOT NULL
);
