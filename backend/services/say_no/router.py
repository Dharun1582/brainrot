import json
import random
from pathlib import Path

from fastapi import APIRouter, Request
from slowapi import Limiter
from slowapi.util import get_remote_address

limiter = Limiter(key_func=get_remote_address)

router = APIRouter(prefix="/say-no", tags=["say_no"])

REASONS_PATH = Path(__file__).parent / "reasons.json"
with open(REASONS_PATH, "r") as f:
    REASONS = json.load(f)


@router.get("/")
@limiter.limit("20/minute")
async def say_no(request: Request):
    reason = random.choice(REASONS)
    return {"reason": reason}