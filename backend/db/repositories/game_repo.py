from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from db.models.game import Game
import uuid


class GameRepository:

    def __init__(self, session: AsyncSession):
        self.session = session

    async def get_by_id(self, game_id: uuid.UUID) -> Game | None:
        """
        Returns game or None if not found.
        """
        result = await self.session.execute(
            select(Game).where(Game.id == game_id)
        )
        return result.scalar_one_or_none()

    async def get_by_name(self, name: str) -> Game | None:
        """
        Returns game or None if not found.
        """
        result = await self.session.execute(
            select(Game).where(Game.name == name)
        )
        return result.scalar_one_or_none()

    async def get_all(self) -> list[Game]:
        """
        Returns all games.
        Used to populate the games cache on startup.
        """
        result = await self.session.execute(select(Game))
        return list(result.scalars().all())

    async def update_tag_ranges(
        self, game_id: uuid.UUID, tag_ranges: dict
    ) -> Game:
        """
        Updates tagRanges for a game. Raises if game not found.
        """
        game = await self.get_by_id(game_id)
        if game is None:
            raise LookupError(f"Game {game_id} not found")

        try:
            game.tagRanges = tag_ranges
            await self.session.commit()
            await self.session.refresh(game)
            return game
        except Exception as e:
            await self.session.rollback()
            raise RuntimeError(f"Failed to update tagRanges: {e}") from e