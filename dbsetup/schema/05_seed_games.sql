-- Seed games with name, description, tag (display label), color, rotatedText, scoreUnit, and tagRanges.
-- Game names must match frontend routes: /draw-perfect-circle, /reaction-time, etc.
-- Re-run this file to update (e.g. after adding a new game).

INSERT INTO games ("name", "description", "tag", "color", "rotatedText", "scoreUnit", "tagRanges") VALUES
  (
    'draw-perfect-circle',
    'Draw a circle as perfectly as you can and get brutally judged.',
    'hand-eye',
    '#FFD93D',
    'ROUND!',
    'percent',
    '{"ranges": [
      {"tag": "perfect", "min": 95, "color": "#FFD93D"},
      {"tag": "great", "min": 80, "color": "#6BCB77"},
      {"tag": "decent", "min": 60, "color": "#74C0FC"},
      {"tag": "bad", "min": 40, "color": "#FFA94D"},
      {"tag": "terrible", "min": 0, "color": "#FF6B6B"}
    ]}'::jsonb
  ),
  (
    'say-no',
    'Say no without saying no.',
    'social',
    '#cf2d0c',
    '...',
    'points',
    '{}'::jsonb
  ),
  (
    'reaction-time',
    'How fast are you really? Click when you see green.',
    'reflex',
    '#f60000',
    'GO!',
    'ms',
    '{"ranges": [
      {"tag": "GODLIKE", "maxMs": 250, "color": "#FFD93D", "msg": "Are you even human?"},
      {"tag": "LIGHTNING", "maxMs": 300, "color": "#6BCB77", "msg": "Extremely fast. Show off."},
      {"tag": "NOT BAD", "maxMs": 350, "color": "#4ECDC4", "msg": "Average human. Acceptable."},
      {"tag": "SLUGGISH", "maxMs": 500, "color": "#FF9F43", "msg": "Were you asleep?"},
      {"tag": "ARE YOU OK?", "maxMs": 99999, "color": "#FF6B6B", "msg": "A sloth would beat you."}
    ]}'::jsonb
  ),
  (
    'do-not',
    'Do not click the button. Just... don''t.',
    'patience',
    '#FF6B6B',
    'DON''T!',
    's',
    '{"ranges": [
      {"tag": "INHUMAN", "min": 300, "color": "#cc99ff", "msg": "Please go touch some grass."},
      {"tag": "IRON WILL", "min": 120, "color": "#74C0FC", "msg": "Who even does this?"},
      {"tag": "STRONG WILL", "min": 60, "color": "#6BCB77", "msg": "Over a minute. Respect."},
      {"tag": "DECENT", "min": 30, "color": "#4ECDC4", "msg": "You tried. Sort of."},
      {"tag": "AVERAGE", "min": 10, "color": "#FFD93D", "msg": "Like everyone else. Boring."},
      {"tag": "WEAK", "min": 3, "color": "#FF9F43", "msg": "Caved immediately. Pathetic."},
      {"tag": "ZERO PATIENCE", "min": 0, "color": "#FF6B6B", "msg": "Didn''t even try."}
    ]}'::jsonb
  ),
  (
    'biggest-joke',
    'Researchers have studied it for years. The answer will shock you.',
    'ragebait',
    '#a259f7',
    'LOL',
    'points',
    '{}'::jsonb
  ),
  (
    'pixel-breaker',
    'Click to destroy. Watch the chaos unfold.',
    'destruction',
    '#ffffff',
    'CHAOS!',
    'points',
    '{"ranges": [
      {"tag": "DESTROYER", "min": 2201, "color": "#FF6B6B"},
      {"tag": "BRUISER", "min": 1501, "color": "#FF9F43"},
      {"tag": "SLUGGER", "min": 1001, "color": "#FFD93D"},
      {"tag": "TAPPER", "min": 500, "color": "#74C0FC"},
      {"tag": "TICKLED IT", "min": 0, "color": "#aaa"}
    ]}'::jsonb
  ),
  (
    'dino-run',
    'Jump. Survive. Become the dino.',
    'runner',
    '#6BCB77',
    'JUMP!',
    'points',
    '{"ranges": [
      {"tag": "EXTINCTION EVENT", "min": 3000, "color": "#FF6B6B"},
      {"tag": "APEX PREDATOR", "min": 1500, "color": "#FF9F43"},
      {"tag": "SURVIVOR", "min": 700, "color": "#FFD93D"},
      {"tag": "STILL TRYING", "min": 250, "color": "#74C0FC"},
      {"tag": "TRIPPED ON DAY 1", "min": 0, "color": "#aaa"}
    ]}'::jsonb
  ),
  (
    'fill-the-glass',
    'Hold to pour. Stop at the line. Don''t spill.',
    'precision',
    '#74C0FC',
    'POUR!',
    'percent',
    '{"ranges": [
      {"tag": "POURING GOD", "min": 97, "color": "#FFD93D", "msg": "Your hands should be insured."},
      {"tag": "SURGEON", "min": 88, "color": "#6BCB77", "msg": "Genuinely impressive."},
      {"tag": "STEADY HANDS", "min": 75, "color": "#74C0FC", "msg": "You tried. The glass noticed."},
      {"tag": "SHAKY", "min": 55, "color": "#FF9F43", "msg": "Lay off the espresso."},
      {"tag": "SPILLER", "min": 0, "color": "#FF6B6B", "msg": "The floor is soaked."}
    ]}'::jsonb
  ),
  (
    'zig-zag',
    'Zig, Zag, or Hit the Bag. How long can you stay on track?',
    'reflex',
    '#4ECDC4',
    'ZIG!',
    'points',
    '{"ranges": [
      {"tag": "LEGEND", "min": 100, "color": "#FFD93D"},
      {"tag": "PRO", "min": 50, "color": "#6BCB77"},
      {"tag": "DECENT", "min": 25, "color": "#4ECDC4"},
      {"tag": "BEGINNER", "min": 10, "color": "#FF9F43"},
      {"tag": "NEWBIE", "min": 0, "color": "#FF6B6B"}
    ]}'::jsonb
  ),
  (
    'canvas',
    'Draw what''s on your mind.',
    'creative',
    '#9B59B6',
    'DRAW!',
    'points',
    '{}'::jsonb
  ),
  (
    'odd-one-out',
    'One emoji doesn''t belong. It knows. You should too.',
    'brain',
    '#E91E63',
    'SPOT IT!',
    'points',
    '{"ranges": [
      {"tag": "EAGLE EYE", "min": 85, "color": "#FFD93D", "msg": "Disturbingly good. Are you even human?"},
      {"tag": "HAWK", "min": 60, "color": "#6BCB77", "msg": "Sharp. Very sharp. Show off."},
      {"tag": "OWL", "min": 35, "color": "#74C0FC", "msg": "Solid. You have functioning eyes."},
      {"tag": "GOLDFISH", "min": 10, "color": "#FF9F43", "msg": "You tried. The odd one judged you."},
      {"tag": "BLIND", "min": 0, "color": "#aaa", "msg": "They were right there. All of them."}
    ]}'::jsonb
  ),
  (
    'snake',
    'Classic snake. The rules haven''t changed. Neither has your fate.',
    'runner',
    '#6BCB77',
    'HISS!',
    'points',
    '{"ranges": [
      {"tag": "ANACONDA", "min": 40, "color": "#FF6B6B", "msg": "You are a menace to this grid."},
      {"tag": "PYTHON", "min": 25, "color": "#FF9F43", "msg": "Suspiciously good. Show off."},
      {"tag": "GARDEN SNAKE", "min": 15, "color": "#FFD93D", "msg": "Growing. Slowly. Like your skills."},
      {"tag": "WORM", "min": 7, "color": "#74C0FC", "msg": "Technically a snake. Barely."},
      {"tag": "LARVAE", "min": 0, "color": "#aaa", "msg": "That was not a snake. That was a line segment."}
    ]}'::jsonb
  ),
  (
    'type-right',
    'Your keyboard thinks it knows you. Prove it right.',
    'brain',
    '#FF9F43',
    'TYPE!',
    'wpm',
    '{"ranges": [
      {"tag": "SPEED DEMON", "min": 80, "color": "#FF6B6B", "msg": "Disgustingly fast."},
      {"tag": "FAST FINGERS", "min": 60, "color": "#FF9F43", "msg": "Above average. Flex on them."},
      {"tag": "DECENT TYPIST", "min": 40, "color": "#FFD93D", "msg": "You get by. Barely."},
      {"tag": "HUNT & PECK", "min": 20, "color": "#74C0FC", "msg": "One finger at a time, huh?"},
      {"tag": "TYPEWRITER?", "min": 0, "color": "#aaa", "msg": "Did you use your nose?"}
    ]}'::jsonb
  )
ON CONFLICT ("name") DO UPDATE SET
  "description" = EXCLUDED."description",
  "tag" = EXCLUDED."tag",
  "color" = EXCLUDED."color",
  "rotatedText" = EXCLUDED."rotatedText",
  "scoreUnit" = EXCLUDED."scoreUnit",
  "tagRanges" = EXCLUDED."tagRanges";
