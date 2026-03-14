from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, delete
from db.models.personal_best import PersonalBest
import uuid

TOP_N = 3


class PersonalBestRepository:

    def __init__(self, session: AsyncSession):
        self.session = session

    async def get_by_user_and_game(
        self, user_id: uuid.UUID, game_id: uuid.UUID
    ) -> list[PersonalBest]:
        """Top 3 for this user/game, ordered by score descending."""
        result = await self.session.execute(
            select(PersonalBest)
            .where(
                PersonalBest.userId == user_id,
                PersonalBest.gameId == game_id,
            )
            .order_by(PersonalBest.score.desc())
        )
        return list(result.scalars().all())

    async def get_by_user(self, user_id: uuid.UUID) -> list[PersonalBest]:
        """All personal best entries for a user, by game then score desc."""
        result = await self.session.execute(
            select(PersonalBest)
            .where(PersonalBest.userId == user_id)
            .order_by(PersonalBest.gameId, PersonalBest.score.desc())
        )
        return list(result.scalars().all())

    async def submit(
        self,
        user_id: uuid.UUID,
        game_id: uuid.UUID,
        score: int,
        tag: str,
    ) -> PersonalBest | None:
        """
        If score is in top 3 for this user/game: insert and drop any excess (keep top 3 by score).
        Otherwise return None. No rank column; order by score when reading.
        """
        result = await self.session.execute(
            select(PersonalBest)
            .where(
                PersonalBest.userId == user_id,
                PersonalBest.gameId == game_id,
            )
            .order_by(PersonalBest.score.desc())
            .with_for_update()
        )
        entries = list(result.scalars().all())

        if len(entries) >= TOP_N and score <= entries[-1].score:
            return None

        try:
            new_entry = PersonalBest(
                userId=user_id,
                gameId=game_id,
                score=score,
                tag=tag,
            )
            self.session.add(new_entry)
            await self.session.flush()

            # Keep only top TOP_N by score
            result = await self.session.execute(
                select(PersonalBest.id)
                .where(
                    PersonalBest.userId == user_id,
                    PersonalBest.gameId == game_id,
                )
                .order_by(PersonalBest.score.desc())
                .limit(TOP_N)
            )
            keep_ids = [r[0] for r in result.all()]
            await self.session.execute(
                delete(PersonalBest).where(
                    PersonalBest.userId == user_id,
                    PersonalBest.gameId == game_id,
                    ~PersonalBest.id.in_(keep_ids),
                )
            )

            await self.session.commit()
            await self.session.refresh(new_entry)
            return new_entry

        except Exception as e:
            await self.session.rollback()
            raise RuntimeError(f"Failed to submit personal best: {e}") from e

    async def delete_entry(
        self, user_id: uuid.UUID, game_id: uuid.UUID, rank: int
    ) -> None:
        """Delete the entry at 1-based position (1 = best score). No re-rank."""
        result = await self.session.execute(
            select(PersonalBest)
            .where(
                PersonalBest.userId == user_id,
                PersonalBest.gameId == game_id,
            )
            .order_by(PersonalBest.score.desc())
        )
        entries = list(result.scalars().all())
        if rank < 1 or rank > len(entries):
            raise LookupError(
                f"Personal best rank {rank} not found for user {user_id} in game {game_id}"
            )
        entry = entries[rank - 1]
        await self.session.delete(entry)
        await self.session.commit()

    async def clear_by_user(self, user_id: uuid.UUID) -> None:
        """Clear all personal best entries for a user."""
        try:
            await self.session.execute(
                delete(PersonalBest).where(PersonalBest.userId == user_id)
            )
            await self.session.commit()
        except Exception as e:
            await self.session.rollback()
            raise RuntimeError(f"Failed to clear personal bests: {e}") from e
