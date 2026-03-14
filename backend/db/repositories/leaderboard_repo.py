from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, delete
from db.models.leaderboard import Leaderboard
import uuid


class LeaderboardRepository:

    def __init__(self, session: AsyncSession):
        self.session = session

    async def get_by_game(self, game_id: uuid.UUID) -> list[Leaderboard]:
        """
        Returns global top 10 for a game, ordered by rank.
        """
        result = await self.session.execute(
            select(Leaderboard)
            .where(Leaderboard.gameId == game_id)
            .order_by(Leaderboard.rank)
        )
        return list(result.scalars().all())

    async def get_by_user(self, user_id: uuid.UUID) -> list[Leaderboard]:
        """
        Returns all leaderboard entries for a user across all games,
        ordered by game then rank.
        """
        result = await self.session.execute(
            select(Leaderboard)
            .where(Leaderboard.userId == user_id)
            .order_by(Leaderboard.gameId, Leaderboard.rank)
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
        Submits a score to the global leaderboard.
        - If fewer than 10 entries exist, always insert.
        - If 10 entries exist, only insert if score beats the 10th place.
        - Removes the displaced 10th place entry if needed.
        - Re-ranks all entries after insert.
        - Returns the new entry or None if score did not qualify.
        """
        entries = await self.get_by_game(game_id)

        # Does not qualify
        if len(entries) >= 10 and score <= entries[-1].score:
            return None

        try:
            # Remove lowest entry if already at 10
            if len(entries) >= 10:
                await self.session.execute(
                    delete(Leaderboard).where(
                        Leaderboard.gameId == game_id,
                        Leaderboard.rank == 10,
                    )
                )

            # Insert new entry at rank 0, re-rank below
            new_entry = Leaderboard(
                gameId=game_id,
                userId=user_id,
                score=score,
                tag=tag,
                rank=0,
            )
            self.session.add(new_entry)
            await self.session.flush()

            # Reload all entries including new one and re-rank
            result = await self.session.execute(
                select(Leaderboard)
                .where(Leaderboard.gameId == game_id)
                .order_by(Leaderboard.score.desc())
            )
            all_entries = list(result.scalars().all())

            for i, entry in enumerate(all_entries):
                entry.rank = i + 1

            await self.session.commit()
            await self.session.refresh(new_entry)
            return new_entry

        except Exception as e:
            await self.session.rollback()
            raise RuntimeError(f"Failed to submit leaderboard score: {e}") from e

    async def delete_entry(
        self, game_id: uuid.UUID, rank: int
    ) -> None:
        """
        Deletes a specific leaderboard entry by game and rank.
        Raises if entry not found.
        Re-ranks remaining entries after deletion.
        """
        result = await self.session.execute(
            select(Leaderboard).where(
                Leaderboard.gameId == game_id,
                Leaderboard.rank == rank,
            )
        )
        entry = result.scalar_one_or_none()

        if entry is None:
            raise LookupError(
                f"Leaderboard entry rank {rank} not found for game {game_id}"
            )

        try:
            await self.session.delete(entry)
            await self.session.flush()

            # Re-rank remaining entries
            result = await self.session.execute(
                select(Leaderboard)
                .where(Leaderboard.gameId == game_id)
                .order_by(Leaderboard.score.desc())
            )
            remaining = list(result.scalars().all())

            for i, e in enumerate(remaining):
                e.rank = i + 1

            await self.session.commit()

        except Exception as e:
            await self.session.rollback()
            raise RuntimeError(f"Failed to delete leaderboard entry: {e}") from e