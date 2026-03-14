create table if not exists leaderboard (
  "id"          uuid primary key default gen_random_uuid(),
  "gameId"      uuid not null references games("id") on delete cascade,
  "userId"      uuid not null references users("id") on delete cascade,
  "score"       int not null check ("score" >= 0),
  "tag"         text not null,
  "rank"        int not null check ("rank" between 1 and 10),
  "achievedAt"  timestamptz not null default now(),

  unique ("gameId", "rank")
);

create index if not exists idx_leaderboard_game on leaderboard("gameId", "rank");