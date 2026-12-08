-- Teach-first tutor: lesson steps (`teach_step`) and the lesson plan (`set_outline`) as chat message payloads.
-- Older messages keep NULL here and render as before.
ALTER TABLE chat_messages ADD COLUMN lesson TEXT;
ALTER TABLE chat_messages ADD COLUMN lesson_id TEXT;
ALTER TABLE chat_messages ADD COLUMN outline TEXT;
CREATE UNIQUE INDEX chat_messages_lesson ON chat_messages(lesson_id) WHERE lesson_id IS NOT NULL;
