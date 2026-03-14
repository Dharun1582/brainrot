from __future__ import annotations

from typing import Dict, Any

from sqlalchemy.ext.asyncio import AsyncSession

from db.base import AsyncSessionLocal
from db.repositories.game_repo import GameRepository


class GamesCache:
    """
    Simple in-memory cache for game metadata loaded from the DB at startup.
    Stored on FastAPI app.state as `games_cache`.
    """

    def __init__(self, games_by_name: Dict[str, Dict[str, Any]]):
        self._games_by_name = games_by_name

    def all(self) -> Dict[str, Dict[str, Any]]:
        return self._games_by_name

    def get(self, name: str) -> Dict[str, Any] | None:
        return self._games_by_name.get(name)

    def resolve_tag(self, name: str, score: float) -> Dict[str, Any] | None:
        """
        Resolve tag/color/msg for a game and score from tagRanges.
        - If ranges have "maxMs": lower-is-better (first range where score < maxMs).
        - Else "min": higher-is-better (first range where score >= min, ranges sorted min desc).
        Returns None if game not found or no ranges; otherwise {"tag": str, "color": str, "msg": str | None}.
        """
        game = self._games_by_name.get(name)
        if not game:
            return None
        ranges = (game.get("tagRanges") or {}).get("ranges")
        if not ranges or not isinstance(ranges, list):
            return None
        # Detect lower-is-better (reaction time: maxMs)
        lower_is_better = any(isinstance(r, dict) and "maxMs" in r for r in ranges)
        if lower_is_better:
            sorted_ranges = sorted(
                (r for r in ranges if isinstance(r, dict) and "maxMs" in r),
                key=lambda r: r.get("maxMs", float("inf")),
            )
            for r in sorted_ranges:
                max_ms = r.get("maxMs", float("inf"))
                if score < max_ms:
                    return {
                        "tag": r.get("tag", "—"),
                        "color": r.get("color") or "#888",
                        "msg": r.get("msg"),
                    }
            # Fallback: use last (worst) range
            if sorted_ranges:
                r = sorted_ranges[-1]
                return {
                    "tag": r.get("tag", "—"),
                    "color": r.get("color") or "#888",
                    "msg": r.get("msg"),
                }
        else:
            sorted_ranges = sorted(
                (r for r in ranges if isinstance(r, dict) and "min" in r),
                key=lambda r: r.get("min", 0),
                reverse=True,
            )
            for r in sorted_ranges:
                min_val = r.get("min", 0)
                if score >= min_val:
                    return {
                        "tag": r.get("tag", "—"),
                        "color": r.get("color") or "#888",
                        "msg": r.get("msg"),
                    }
            # Fallback: use last (lowest) range
            if sorted_ranges:
                r = sorted_ranges[-1]
                return {
                    "tag": r.get("tag", "—"),
                    "color": r.get("color") or "#888",
                    "msg": r.get("msg"),
                }
        return None


async def load_games_cache() -> GamesCache:
    """
    Loads all games from the database and returns a GamesCache instance.
    Designed to be called once during application startup.
    """
    async with AsyncSessionLocal() as session:  # type: AsyncSession
        repo = GameRepository(session)
        games = await repo.get_all()

    # Normalise into a simple, JSON-serialisable structure keyed by game name
    by_name: Dict[str, Dict[str, Any]] = {}
    for g in games:
        by_name[g.name] = {
            "id": str(g.id),
            "name": g.name,
            "description": g.description,
            "tag": getattr(g, "tag", None) or "game",
            "color": getattr(g, "color", None),
            "rotatedText": getattr(g, "rotatedText", None),
            "scoreUnit": getattr(g, "scoreUnit", None) or "points",
            "tagRanges": g.tagRanges or {},
            "createdAt": g.createdAt.isoformat() if g.createdAt else None,
        }

    return GamesCache(by_name)

