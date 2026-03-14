# Schema (first-time setup)

Run in order:

1. **01_users.sql** – users table
2. **02_games.sql** – games table (id, name, description, tag, color, rotatedText, scoreUnit, tagRanges)
3. **03_personal_best.sql** – personal_best (top 3 per user per game; server inserts only when score is top 3 and removes the previous 3rd)
4. **04_leaderboard.sql** – leaderboard (top 10 per game)
5. **05_seed_games.sql** – seed game rows

Use `apply_schema.py` from the dbsetup folder to run all files in order.

**If you already have the tables** and get a unique constraint error when re-ranking scores, run **09_defer_rank_unique_constraints.sql** once to make the rank unique constraints deferrable (checked at commit, not per row).
