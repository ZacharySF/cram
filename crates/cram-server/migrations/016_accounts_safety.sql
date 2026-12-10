-- Links, accounts and profile listings made safe (docs/sharing.md "Links" and "Accounts"). Additive only.

-- Agents may open a source. Links that came in an imported course wait for the learner to allow them; everything
-- added on this computer is allowed, and so is every source from before this migration except imported links.
ALTER TABLE sources ADD COLUMN accepted INTEGER NOT NULL DEFAULT 1;
UPDATE sources SET accepted = 0 WHERE kind = 'link' AND origin_key IS NOT NULL;

-- 0: never asked; 1: signed in for the first time here with a profile made on this computer, so ask before putting
-- any of it online; 2: answered.
ALTER TABLE account ADD COLUMN profile_offer INTEGER NOT NULL DEFAULT 0;

-- Profile listing changes not yet on the account service, one per share: `put` lists the course with its current
-- title and visibility, `delete` takes it off (also for courses deleted since). Retried in the background with
-- `next_at` (epoch ms) backing off; reconciled on every sign-in.
CREATE TABLE listing_queue (
    share_id TEXT PRIMARY KEY,
    course_id TEXT NOT NULL,
    action TEXT NOT NULL CHECK (action IN ('put', 'delete')),
    attempts INTEGER NOT NULL DEFAULT 0,
    next_at INTEGER NOT NULL DEFAULT 0,
    error TEXT NOT NULL DEFAULT ''
);
