-- Where a card came from: {sourceId, page, quote} as JSON, so the source reader can highlight its passage. NULL for
-- older cards and hand-made ones. Additive only.
ALTER TABLE cards ADD COLUMN provenance_json TEXT;
