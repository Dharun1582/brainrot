import json
from pathlib import Path

from fastapi import APIRouter, Request
from slowapi import Limiter
from slowapi.util import get_remote_address

limiter = Limiter(key_func=get_remote_address)

router = APIRouter(prefix="/odd-one-out", tags=["odd_one_out"])

ROUNDS_PATH = Path(__file__).parent / "rounds.json"
with open(ROUNDS_PATH, "r", encoding="utf-8") as f:
    ROUNDS = json.load(f)


@router.get("/rounds")
@limiter.limit("30/minute")
async def get_rounds(request: Request):
    return {"rounds": ROUNDS}
