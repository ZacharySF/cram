-- Quick crams (README "Quick cram"): a light course with one unit, the topic the learner wants to go over, and a
-- Tutor chat on it. Additive only; every course made before reads as an ordinary one.
ALTER TABLE courses ADD COLUMN quick INTEGER NOT NULL DEFAULT 0;
