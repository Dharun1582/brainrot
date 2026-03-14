import json
import random
from pathlib import Path
import time

from fastapi import APIRouter, Request
from slowapi import Limiter
from slowapi.util import get_remote_address

limiter = Limiter(key_func=get_remote_address)

router = APIRouter(prefix="/something-to-ponder", tags=["something_to_ponder"])

THOUGHTS_PATH = Path(__file__).parent / "thoughts.json"
with open(THOUGHTS_PATH, "r") as f:
    THOUGHTS = json.load(f)

@router.get("/")
@limiter.limit("30/minute")
async def something_to_ponder(request: Request):
    # Everyone in the same 10s window gets the same thought
    window = int(time.time()) // 30
    thought = THOUGHTS[window % len(THOUGHTS)]
    return {"thought": thought}