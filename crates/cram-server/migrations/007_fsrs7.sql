-- FSRS-7 (docs/architecture.md § FSRS). Additive only. Card memories saved by FSRS-6 (model 6) are rebuilt from their
-- review logs at startup, in Rust; review logs are never touched.

-- App-wide settings: one row. The scheduler is the learner's, fitted on reviews pooled across every course.
CREATE TABLE app_settings (
    id                INTEGER PRIMARY KEY CHECK (id = 1),
    -- Fitted FSRS-7 weights (JSON array of 34 numbers); NULL = the published defaults.
    scheduler_params  TEXT,
    fitted_at         INTEGER,
    -- Log-loss drop of the fitted weights against the defaults on the held-out latest reviews (0–1).
    improvement       REAL,
    -- Reviews there were when the last fit ran; the next automatic fit waits for 400 more.
    fit_reviews       INTEGER NOT NULL DEFAULT 0
);
INSERT INTO app_settings (id) VALUES (1);
