-- How you learn as study recipes (docs/architecture.md "How you learn"), replacing the learning types and their
-- twelve dials. A profile keeps the recipe of the learning type it was nearest to (Show me, then let me when none
-- fits) and how strict its push dial was; every other part reads as that recipe's own or empty
-- (`cram_core::learning::read_profile`). The dials, mix, promises and moves are dropped.
UPDATE account SET learning_json = json_object(
    'recipe', CASE json_extract(learning_json, '$.mix[0].typeId')
        WHEN 'sparring' THEN 'socratic'
        WHEN 'apprentice' THEN 'show'
        WHEN 'cartographer' THEN 'deep'
        WHEN 'storyteller' THEN 'deep'
        WHEN 'tinkerer' THEN 'quiz'
        WHEN 'sprinter' THEN 'cards'
        ELSE 'show'
    END,
    'strictness', CASE
        WHEN json_type(learning_json, '$.dials.push') = 'integer'
            THEN max(0, min(100, json_extract(learning_json, '$.dials.push')))
        ELSE 55
    END,
    'updatedAt', coalesce(json_extract(learning_json, '$.updatedAt'), 0)
)
WHERE learning_json IS NOT NULL;
-- A chat's own teaching is a style now, not a learning type: the closest style of the type it was set to.
ALTER TABLE chats ADD COLUMN style TEXT;
UPDATE chats SET style = CASE mode WHEN 'sparring' THEN 'socratic' WHEN 'sprinter' THEN 'drill' ELSE 'teach' END
WHERE mode IS NOT NULL;
ALTER TABLE chats DROP COLUMN mode;
-- Sessions no longer tune anything: the tuning questions and how far sessions were read go.
DROP TABLE learning_tunes;
DROP TABLE learning_sessions;
