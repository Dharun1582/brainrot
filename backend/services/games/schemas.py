from __future__ import annotations

from typing import Any, Dict, Optional

from pydantic import BaseModel


class GameMeta(BaseModel):
  id: str
  name: str
  description: Optional[str] = None
  tag: str = "game"
  color: Optional[str] = None
  rotatedText: Optional[str] = None
  scoreUnit: str = "points"
  tagRanges: Dict[str, Any]
  createdAt: Optional[str] = None


class GamesListResponse(BaseModel):
  games: list[GameMeta]


class TagResponse(BaseModel):
  tag: str
  color: str
  msg: Optional[str] = None

