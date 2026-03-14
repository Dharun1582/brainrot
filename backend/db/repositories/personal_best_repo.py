from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, delete
from db.models.personal_best import PersonalBest
import uuid


class PersonalBestRepository:

    def __init__(self, session: AsyncSession):
        self.session = session

    async def get_by_user_and_game(
        self, user_id: uuid.UUID, game_id: uuid.UUID
    ) -> list[PersonalBest]:
        """
        Returns the player's top 5 for a specific game, ordered by rank.
        """
        result = await self.session.execute(
            select(PersonalBest)
            .where(
                PersonalBest.userId == user_id,
                PersonalBest.gameId == game_id,
            )
            .order_by(PersonalBest.rank)
        )
        return list(result.scalars().all())

    async def get_by_user(self, user_id: uuid.UUID) -> list[PersonalBest]:
        """
        Returns all personal best entries for a user across all games,
        ordered by game then rank.
        """
        result = await self.session.execute(
            select(PersonalBest)
            .where(PersonalBest.userId == user_id)
            .order_by(PersonalBest.gameId, PersonalBest.rank)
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
        Submits a score to personal bests.
        - If fewer than 5 entries exist, always insert.
        - If 5 entries exist, only insert if score beats the 5th place.
        - Removes the displaced 5th place entry if needed.
        - Re-ranks all entries after insert.
        - Returns the new entry or None if score did not qualify.
        """
        entries = await self.get_by_user_and_game(user_id, game_id)

        # Does not qualify
        if len(entries) >= 5 and score <= entries[-1].score:
            return None

        try:
            # Remove lowest entry if already at 5
            if len(entries) >= 5:
                await self.session.execute(
                    delete(PersonalBest).where(
                        PersonalBest.userId == user_id,
                        PersonalBest.gameId == game_id,
                        PersonalBest.rank == 5,
                    )
                )

            # Insert new entry at rank 0, re-rank below
            new_entry = PersonalBest(
                userId=user_id,
                gameId=game_id,
                score=score,
                tag=tag,
                rank=0,
            )
            self.session.add(new_entry)
            await self.session.flush()

            # Reload all entries including new one and re-rank
            result = await self.session.execute(
                select(PersonalBest)
                .where(
                    PersonalBest.userId == user_id,
                    PersonalBest.gameId == game_id,
                )
                .order_by(PersonalBest.score.desc())
            )
            all_entries = list(result.scalars().all())

            for i, entry in enumerate(all_entries):
                entry.rank = i + 1

            await self.session.commit()
            await self.session.refresh(new_entry)
            return new_entry

        except Exception as e:
            await self.session.rollback()
            raise RuntimeError(f"Failed to submit personal best: {e}") from e

    async def delete_entry(
        self, user_id: uuid.UUID, game_id: uuid.UUID, rank: int
    ) -> None:
        """
        Deletes a specific personal best entry by rank.
        Raises if entry not found.
        Re-ranks remaining entries after deletion.
        """
        result = await self.session.execute(
            select(PersonalBest).where(
                PersonalBest.userId == user_id,
                PersonalBest.gameId == game_id,
                PersonalBest.rank == rank,
            )
        )
        entry = result.scalar_one_or_none()

        if entry is None:
            raise LookupError(
                f"Personal best rank {rank} not found for user {user_id} in game {game_id}"
            )

        try:
            await self.session.delete(entry)
            await self.session.flush()

            # Re-rank remaining entries
            result = await self.session.execute(
                select(PersonalBest)
                .where(
                    PersonalBest.userId == user_id,
                    PersonalBest.gameId == game_id,
                )
                .order_by(PersonalBest.score.desc())
            )
            remaining = list(result.scalars().all())

            for i, e in enumerate(remaining):
                e.rank = i + 1

            await self.session.commit()

        except Exception as e:
            await self.session.rollback()
            raise RuntimeError(f"Failed to delete personal best: {e}") from e

    async def clear_by_user(self, user_id: uuid.UUID) -> None:
        """
        Clears all personal best entries for a user across all games.
        Useful when deactivating or resetting a user.
        """
        try:
            await self.session.execute(
                delete(PersonalBest).where(PersonalBest.userId == user_id)
            )
            await self.session.commit()
        except Exception as e:
            await self.session.rollback()
            raise RuntimeError(f"Failed to clear personal bests: {e}") from e
