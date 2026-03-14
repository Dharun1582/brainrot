from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, delete
from sqlalchemy.orm import joinedload
from db.models.leaderboard import Leaderboard
import uuid

TOP_N = 10


class LeaderboardRepository:

    def __init__(self, session: AsyncSession):
        self.session = session

    async def get_by_game(self, game_id: uuid.UUID) -> list[Leaderboard]:
        """Top 10 for this game, ordered by score descending."""
        result = await self.session.execute(
            select(Leaderboard)
            .where(Leaderboard.gameId == game_id)
            .order_by(Leaderboard.score.desc())
        )
        return list(result.scalars().all())

    async def get_by_game_with_users(self, game_id: uuid.UUID) -> list[Leaderboard]:
        """Top 10 for this game with user loaded, ordered by score descending."""
        result = await self.session.execute(
            select(Leaderboard)
            .where(Leaderboard.gameId == game_id)
            .options(joinedload(Leaderboard.user))
            .order_by(Leaderboard.score.desc())
        )
        return list(result.unique().scalars().all())

    async def get_by_user(self, user_id: uuid.UUID) -> list[Leaderboard]:
        """All leaderboard entries for a user, by game then score desc."""
        result = await self.session.execute(
            select(Leaderboard)
            .where(Leaderboard.userId == user_id)
            .order_by(Leaderboard.gameId, Leaderboard.score.desc())
        )
        return list(result.scalars().all())

    async def submit(
        self,
        game_id: uuid.UUID,
        user_id: uuid.UUID,
        score: int,
        tag: str,
    ) -> Leaderboard | None:
        """
        If score is in top 10 for this game: insert and drop any excess (keep top 10 by score).
        Otherwise return None. No rank column; order by score when reading.
        """
        result = await self.session.execute(
            select(Leaderboard)
            .where(Leaderboard.gameId == game_id)
            .order_by(Leaderboard.score.desc())
            .with_for_update()
        )
        entries = list(result.scalars().all())

        if len(entries) >= TOP_N and score <= entries[-1].score:
            return None

        try:
            new_entry = Leaderboard(
                gameId=game_id,
                userId=user_id,
                score=score,
                tag=tag,
            )
            self.session.add(new_entry)
            await self.session.flush()

            # Keep only top TOP_N by score
            result = await self.session.execute(
                select(Leaderboard.id)
                .where(Leaderboard.gameId == game_id)
                .order_by(Leaderboard.score.desc())
                .limit(TOP_N)
            )
            keep_ids = [r[0] for r in result.all()]
            await self.session.execute(
                delete(Leaderboard).where(
                    Leaderboard.gameId == game_id,
                    ~Leaderboard.id.in_(keep_ids),
                )
            )

            await self.session.commit()
            await self.session.refresh(new_entry)
            return new_entry

        except Exception as e:
            await self.session.rollback()
            raise RuntimeError(f"Failed to submit leaderboard score: {e}") from e

    async def delete_entry(self, game_id: uuid.UUID, rank: int) -> None:
        """Delete the entry at 1-based position (1 = best score). No re-rank."""
        result = await self.session.execute(
            select(Leaderboard)
            .where(Leaderboard.gameId == game_id)
            .order_by(Leaderboard.score.desc())
        )
        entries = list(result.scalars().all())
        if rank < 1 or rank > len(entries):
            raise LookupError(
                f"Leaderboard entry rank {rank} not found for game {game_id}"
            )
        entry = entries[rank - 1]
        await self.session.delete(entry)
        await self.session.commit()
