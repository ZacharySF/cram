-- The photo of the profile kept on this computer (docs/sharing.md "Accounts"). Additive only. The file is
-- `<data>/profile/photo.<photo_ext>`; `photo_ext` NULL = no photo. `photo_rev` counts every upload or removal, so each
-- photo gets a new URL (`/api/profile/local/photo?v=<rev>`) and browsers may cache one for good.
ALTER TABLE account ADD COLUMN photo_ext TEXT;
ALTER TABLE account ADD COLUMN photo_rev INTEGER NOT NULL DEFAULT 0;
