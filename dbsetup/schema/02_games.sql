create table if not exists games (
  "id"          uuid primary key default gen_random_uuid(),
  "name"        text not null unique,
  "description" text,
  "tagRanges"   jsonb not null default '{}',
  "createdAt"   timestamptz not null default now()
);

create index if not exists idx_games_name on games("name");