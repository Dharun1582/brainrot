from __future__ import annotations

from typing import Optional

from pydantic import BaseModel


class SubmitScoreRequest(BaseModel):
    gameName: str
    score: int
    tag: str


class GameThreshold(BaseModel):
    updated: bool
    lowestScore: Optional[int] = None


class SubmitScoreResponse(BaseModel):
    personalBest: GameThreshold
    leaderboard: GameThreshold


class ThresholdsResponse(BaseModel):
    leaderboard: dict[str, Optional[int]]  # gameName -> 10th place score or None
    personalBest: dict[str, Optional[int]]  # gameName -> current best score or None


class LeaderboardEntryResponse(BaseModel):
    rank: int
    name: str
    score: int
    tag: str
    tagColor: str
    achievedAt: Optional[str] = None


class LeaderboardResponse(BaseModel):
    gameName: str
    scoreUnit: str
    entries: list[LeaderboardEntryResponse]


class PersonalBestEntryResponse(BaseModel):
    score: int
    tag: str
    tagColor: str
    achievedAt: Optional[str] = None


class PersonalBestResponse(BaseModel):
    gameName: str
    scoreUnit: str
    entry: Optional[PersonalBestEntryResponse] = None  # single best score, or None
