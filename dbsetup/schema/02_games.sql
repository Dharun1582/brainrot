-- Games table: name, description, display fields (tag, color, rotatedText, scoreUnit), tagRanges for score→tag resolution.
create table if not exists games (
  "id"          uuid primary key default gen_random_uuid(),
  "name"        text not null unique,
  "description" text,
  "tag"         text not null default 'game',
  "color"       text,
  "rotatedText" text,
  "scoreUnit"   text not null default 'points',
  "tagRanges"   jsonb not null default '{}',
  "createdAt"   timestamptz not null default now()
);

create index if not exists idx_games_name on games("name");