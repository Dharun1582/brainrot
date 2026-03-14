-- One row per user per game: only the highest score is stored.
create table if not exists "personal_best" (
  "id"          uuid primary key default gen_random_uuid(),
  "userId"      uuid not null references users("id") on delete cascade,
  "gameId"      uuid not null references games("id") on delete cascade,
  "score"       int not null check ("score" >= 0),
  "tag"         text not null,
  "achievedAt"  timestamptz not null default now(),
  constraint personal_best_user_game_unique unique ("userId", "gameId")
);

create index if not exists idx_personal_best_user_game on "personal_best"("userId", "gameId");
