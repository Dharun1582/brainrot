from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, delete
from db.models.personal_best import PersonalBest
import uuid


class PersonalBestRepository:

    def __init__(self, session: AsyncSession):
        self.session = session

    async def get_by_user_and_game(
        self, user_id: uuid.UUID, game_id: uuid.UUID
    ) -> PersonalBest | None:
        """The single row for this user/game (their best score), or None."""
        result = await self.session.execute(
            select(PersonalBest).where(
                PersonalBest.userId == user_id,
                PersonalBest.gameId == game_id,
            )
        )
        return result.scalar_one_or_none()

    async def get_by_user(self, user_id: uuid.UUID) -> list[PersonalBest]:
        """All personal best rows for a user (one per game)."""
        result = await self.session.execute(
            select(PersonalBest).where(PersonalBest.userId == user_id)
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
        If there is no row: insert. If there is a row: update only if new score is higher.
        Returns the row if updated/inserted, None if score did not beat current best.
        """
        result = await self.session.execute(
            select(PersonalBest).where(
                PersonalBest.userId == user_id,
                PersonalBest.gameId == game_id,
            ).with_for_update()
        )
        row = result.scalar_one_or_none()

        if row is None:
            try:
                row = PersonalBest(userId=user_id, gameId=game_id, score=score, tag=tag)
                self.session.add(row)
                await self.session.commit()
                await self.session.refresh(row)
                return row
            except Exception as e:
                await self.session.rollback()
                raise RuntimeError(f"Failed to submit personal best: {e}") from e

        if score <= row.score:
            await self.session.rollback()
            return None

        try:
            row.score = score
            row.tag = tag
            # achievedAt: update to now when they beat their best
            from datetime import datetime, timezone
            row.achievedAt = datetime.now(timezone.utc)
            await self.session.commit()
            await self.session.refresh(row)
            return row
        except Exception as e:
            await self.session.rollback()
            raise RuntimeError(f"Failed to submit personal best: {e}") from e

    async def delete_entry(
        self, user_id: uuid.UUID, game_id: uuid.UUID, rank: int
    ) -> None:
        """Delete the personal best for this user/game (rank ignored; only one row)."""
        result = await self.session.execute(
            select(PersonalBest).where(
                PersonalBest.userId == user_id,
                PersonalBest.gameId == game_id,
            )
        )
        row = result.scalar_one_or_none()
        if not row:
            raise LookupError(
                f"Personal best not found for user {user_id} in game {game_id}"
            )
        await self.session.delete(row)
        await self.session.commit()

    async def clear_by_user(self, user_id: uuid.UUID) -> None:
        """Delete all personal best rows for a user."""
        try:
            await self.session.execute(delete(PersonalBest).where(PersonalBest.userId == user_id))
            await self.session.commit()
        except Exception as e:
            await self.session.rollback()
            raise RuntimeError(f"Failed to clear personal bests: {e}") from e
