from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi import Request

from .cache import GamesCache
from .schemas import GamesListResponse, GameMeta, TagResponse


router = APIRouter(prefix="/games", tags=["games"])


def get_games_cache(request: Request) -> GamesCache:
    cache: GamesCache | None = getattr(request.app.state, "games_cache", None)
    if cache is None:
        raise HTTPException(status_code=500, detail="Games cache not initialised")
    return cache


@router.get("/", response_model=GamesListResponse)
async def list_games(cache: GamesCache = Depends(get_games_cache)) -> GamesListResponse:
    games = [GameMeta(**data) for data in cache.all().values()]
    return GamesListResponse(games=games)


@router.get("/{name}", response_model=GameMeta)
async def get_game(name: str, cache: GamesCache = Depends(get_games_cache)) -> GameMeta:
    data = cache.get(name)
    if not data:
        raise HTTPException(status_code=404, detail="Game not found")
    return GameMeta(**data)


@router.get("/{name}/tag", response_model=TagResponse)
async def get_tag_for_score(
    name: str,
    score: float = Query(..., description="Score (or time in ms for reaction-time)"),
    cache: GamesCache = Depends(get_games_cache),
) -> TagResponse:
    """Resolve tag and color for a game and score from DB tagRanges. Returns default when game missing or no range matches."""
    if cache.get(name) is None:
        return TagResponse(tag="—", color="#888")
    result = cache.resolve_tag(name, score)
    if not result:
        return TagResponse(tag="—", color="#888")
    return TagResponse(**result)

