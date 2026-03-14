from __future__ import annotations

import uuid

from fastapi import APIRouter, Depends, HTTPException, Request

from db.dependencies import get_current_user
from db.models.user import User
from db.base import get_db
from db.repositories.personal_best_repo import PersonalBestRepository
from db.repositories.leaderboard_repo import LeaderboardRepository
from services.games.cache import GamesCache
from .schemas import (
    SubmitScoreRequest,
    SubmitScoreResponse,
    GameThreshold,
    ThresholdsResponse,
    LeaderboardResponse,
    LeaderboardEntryResponse,
    PersonalBestResponse,
    PersonalBestEntryResponse,
)

router = APIRouter(prefix="/scores", tags=["scores"])

# Reaction-time stores normalized (10000 - ms); store 0 when time > 10000. Display: 10000 - stored; when stored=0 display as 10000 (frontend shows ">9999").
def score_to_display(game_name: str, stored_score: int) -> int:
    """Return score as shown to user (e.g. ms for reaction-time). For reaction-time stored=0 we return 10000 so frontend shows \">9999\"."""
    if game_name == "reaction-time":
        if stored_score == 0:
            return 10000
        return max(0, 10000 - stored_score)
    return stored_score


def get_games_cache(request: Request) -> GamesCache:
    cache = getattr(request.app.state, "games_cache", None)
    if cache is None:
        raise HTTPException(status_code=500, detail="Games cache not initialised")
    return cache


@router.get("/thresholds", response_model=ThresholdsResponse)
async def get_thresholds(
    current_user: User = Depends(get_current_user),
    cache: GamesCache = Depends(get_games_cache),
    db=Depends(get_db),
):
    """
    Returns the lowest qualifying scores for leaderboard (10th) and personal best (3rd)
    per game, so the client can avoid calling submit when the new score cannot qualify.
    """
    lb_repo = LeaderboardRepository(db)
    pb_repo = PersonalBestRepository(db)
    user_id = current_user.id

    lb_thresholds: dict[str, int | None] = {}
    pb_thresholds: dict[str, int | None] = {}

    for game_name, game_data in cache.all().items():
        game_id = uuid.UUID(game_data["id"])
        # Leaderboard: 10th place score (or None if fewer than 10)
        lb_entries = await lb_repo.get_by_game(game_id)
        lb_thresholds[game_name] = lb_entries[-1].score if len(lb_entries) >= 10 else None
        # Personal best: 3rd place score (or None if fewer than 3)
        pb_entries = await pb_repo.get_by_user_and_game(user_id, game_id)
        pb_thresholds[game_name] = pb_entries[-1].score if len(pb_entries) >= 3 else None

    return ThresholdsResponse(leaderboard=lb_thresholds, personalBest=pb_thresholds)


@router.post("/submit", response_model=SubmitScoreResponse)
async def submit_score(
    body: SubmitScoreRequest,
    current_user: User = Depends(get_current_user),
    cache: GamesCache = Depends(get_games_cache),
    db=Depends(get_db),
):
    """
    Submits a score to both personal best (top 3 per user per game) and
    leaderboard (global top 10 per game). Returns whether each was updated
    and the new lowest qualifying score for each.
    """
    game_data = cache.get(body.gameName)
    if not game_data:
        raise HTTPException(status_code=404, detail="Game not found")

    game_id = uuid.UUID(game_data["id"])
    user_id = current_user.id
    score = body.score
    tag = body.tag

    pb_repo = PersonalBestRepository(db)
    lb_repo = LeaderboardRepository(db)

    pb_updated = await pb_repo.submit(user_id, game_id, score, tag) is not None
    lb_updated = await lb_repo.submit(game_id, user_id, score, tag) is not None

    # New thresholds for this game (so client can update cache)
    lb_entries = await lb_repo.get_by_game(game_id)
    pb_entries = await pb_repo.get_by_user_and_game(user_id, game_id)
    new_lb_lowest = lb_entries[-1].score if len(lb_entries) >= 10 else None
    new_pb_lowest = pb_entries[-1].score if len(pb_entries) >= 3 else None

    return SubmitScoreResponse(
        personalBest=GameThreshold(updated=pb_updated, lowestScore=new_pb_lowest),
        leaderboard=GameThreshold(updated=lb_updated, lowestScore=new_lb_lowest),
    )


@router.get("/leaderboard/{game_name}", response_model=LeaderboardResponse)
async def get_leaderboard(
    game_name: str,
    current_user: User = Depends(get_current_user),
    cache: GamesCache = Depends(get_games_cache),
    db=Depends(get_db),
):
    """Returns top 10 leaderboard entries for a game, with user names and tag colors."""
    game_data = cache.get(game_name)
    if not game_data:
        raise HTTPException(status_code=404, detail="Game not found")
    game_id = uuid.UUID(game_data["id"])
    score_unit = game_data.get("scoreUnit") or "points"
    lb_repo = LeaderboardRepository(db)
    entries = await lb_repo.get_by_game_with_users(game_id)
    out = []
    for i, e in enumerate(entries):
        display_score = score_to_display(game_name, e.score)
        resolved = cache.resolve_tag(game_name, float(display_score))
        tag_color = (resolved or {}).get("color", "#888")
        out.append(
            LeaderboardEntryResponse(
                rank=i + 1,
                name=getattr(e.user, "userName", "—") if e.user else "—",
                score=display_score,
                tag=e.tag or "—",
                tagColor=tag_color,
                achievedAt=e.achievedAt.isoformat() if e.achievedAt else None,
            )
        )
    return LeaderboardResponse(
        gameName=game_name,
        scoreUnit=score_unit,
        entries=out,
    )


@router.get("/personal-best/{game_name}", response_model=PersonalBestResponse)
async def get_personal_best(
    game_name: str,
    current_user: User = Depends(get_current_user),
    cache: GamesCache = Depends(get_games_cache),
    db=Depends(get_db),
):
    """Returns current user's top 3 personal best entries for a game."""
    game_data = cache.get(game_name)
    if not game_data:
        raise HTTPException(status_code=404, detail="Game not found")
    game_id = uuid.UUID(game_data["id"])
    score_unit = game_data.get("scoreUnit") or "points"
    pb_repo = PersonalBestRepository(db)
    entries = await pb_repo.get_by_user_and_game(current_user.id, game_id)
    out = []
    for i, e in enumerate(entries):
        display_score = score_to_display(game_name, e.score)
        resolved = cache.resolve_tag(game_name, float(display_score))
        tag_color = (resolved or {}).get("color", "#888")
        out.append(
            PersonalBestEntryResponse(
                rank=i + 1,
                score=display_score,
                tag=e.tag or "—",
                tagColor=tag_color,
                achievedAt=e.achievedAt.isoformat() if e.achievedAt else None,
            )
        )
    return PersonalBestResponse(
        gameName=game_name,
        scoreUnit=score_unit,
        entries=out,
    )
