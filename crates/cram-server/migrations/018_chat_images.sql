-- Pictures the learner put in a chat message: a JSON array of `ChatImage` (file name and type); the files live in
-- courses/<id>/chat-images/. NULL on messages without any. Additive only.
ALTER TABLE chat_messages ADD COLUMN images TEXT;
