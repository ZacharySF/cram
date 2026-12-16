-- No daily time budget (docs/architecture.md "Planner"): the plan spreads what is left evenly over the days left,
-- so the per-weekday minutes and the per-day overrides are gone.
UPDATE courses SET settings = json_remove(settings, '$.dailyMinutes');
DROP TABLE day_overrides;
