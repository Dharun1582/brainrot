-- Run only if tables already exist with a rank column (e.g. before schema was simplified).
-- Drops rank and its unique constraints. Safe to run if column is already gone.

ALTER TABLE personal_best DROP CONSTRAINT IF EXISTS personal_best_userId_gameId_rank_key;
ALTER TABLE personal_best DROP CONSTRAINT IF EXISTS personal_best_rank_check;
ALTER TABLE personal_best DROP COLUMN IF EXISTS rank;

ALTER TABLE leaderboard DROP CONSTRAINT IF EXISTS leaderboard_gameId_rank_key;
ALTER TABLE leaderboard DROP CONSTRAINT IF EXISTS leaderboard_rank_check;
ALTER TABLE leaderboard DROP COLUMN IF EXISTS rank;
