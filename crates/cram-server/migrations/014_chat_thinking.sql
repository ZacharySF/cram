-- How hard a chat's agent thinks (omp --thinking); follow-ups keep it.
ALTER TABLE chats ADD COLUMN thinking TEXT NOT NULL DEFAULT 'normal';
