-- "I'm struggling with this" on a whole unit, from its panel (docs/priming.md "Struggling"). The mark said on a Find
-- what you know question stays on that question; this one is for a unit never asked about. Local, never shared.
-- Additive only.
ALTER TABLE units ADD COLUMN marked_struggling INTEGER NOT NULL DEFAULT 0;
