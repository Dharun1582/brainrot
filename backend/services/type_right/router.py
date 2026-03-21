import json
import random
from pathlib import Path

from fastapi import APIRouter, Request
from slowapi import Limiter
from slowapi.util import get_remote_address

limiter = Limiter(key_func=get_remote_address)

router = APIRouter(prefix="/type-right", tags=["type_right"])

SENTENCES_PATH = Path(__file__).parent / "sentences.json"
with open(SENTENCES_PATH, "r") as f:
    SENTENCES = json.load(f)


@router.get("/sentence")
@limiter.limit("30/minute")
async def get_sentence(request: Request):
    sentence = random.choice(SENTENCES)
    return {"sentence": sentence}
