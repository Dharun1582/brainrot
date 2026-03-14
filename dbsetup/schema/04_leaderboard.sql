-- Top 10 scores per game (global). No rank column; order by score when reading.
create table if not exists leaderboard (
  "id"          uuid primary key default gen_random_uuid(),
  "gameId"      uuid not null references games("id") on delete cascade,
  "userId"      uuid not null references users("id") on delete cascade,
  "score"       int not null check ("score" >= 0),
  "tag"         text not null,
  "achievedAt"  timestamptz not null default now()
);

create index if not exists idx_leaderboard_game on leaderboard("gameId");
create index if not exists idx_leaderboard_game_score on leaderboard("gameId", "score" desc);
