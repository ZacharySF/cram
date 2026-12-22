-- When a Builder turn last ended well (`agent::chat`), so the Sources page can say what was added since the map was
-- built. NULL until a builder has run since this column came: an imported course's map came with it. Local, never
-- shared. Additive only.
ALTER TABLE courses ADD COLUMN map_built_at INTEGER;
