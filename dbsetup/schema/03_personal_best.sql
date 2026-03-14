-- Top 3 scores per user per game. No rank column; order by score when reading.
create table if not exists "personal_best" (
  "id"          uuid primary key default gen_random_uuid(),
  "userId"      uuid not null references users("id") on delete cascade,
  "gameId"      uuid not null references games("id") on delete cascade,
  "score"       int not null check ("score" >= 0),
  "tag"         text not null,
  "achievedAt"  timestamptz not null default now()
);

create index if not exists idx_personal_best_user_game on "personal_best"("userId", "gameId");
create index if not exists idx_personal_best_user_game_score on "personal_best"("userId", "gameId", "score" desc);
