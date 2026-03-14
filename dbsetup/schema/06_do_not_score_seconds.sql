-- Do Not game: store score in seconds (was ms in seed). Run after 05_seed_games.sql.
-- Tag ranges use "min" in seconds (higher = better). Score unit displayed as "s".

UPDATE games
SET
  "scoreUnit" = 's',
  "tagRanges" = '{"ranges": [
    {"tag": "INHUMAN", "min": 300, "color": "#cc99ff", "msg": "Please go touch some grass."},
    {"tag": "IRON WILL", "min": 120, "color": "#74C0FC", "msg": "Who even does this?"},
    {"tag": "STRONG WILL", "min": 60, "color": "#6BCB77", "msg": "Over a minute. Respect."},
    {"tag": "DECENT", "min": 30, "color": "#4ECDC4", "msg": "You tried. Sort of."},
    {"tag": "AVERAGE", "min": 10, "color": "#FFD93D", "msg": "Like everyone else. Boring."},
    {"tag": "WEAK", "min": 3, "color": "#FF9F43", "msg": "Caved immediately. Pathetic."},
    {"tag": "ZERO PATIENCE", "min": 0, "color": "#FF6B6B", "msg": "Didn''t even try."}
  ]}'::jsonb
WHERE name = 'do-not';
