from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, FileResponse
from fastapi.staticfiles import StaticFiles
from slowapi import Limiter, _rate_limit_exceeded_handler
from slowapi.util import get_remote_address
from slowapi.errors import RateLimitExceeded
from pathlib import Path
from contextlib import asynccontextmanager

from db.base import engine
from services.say_no.router import router as say_no_router
from services.something_to_ponder.router import router as something_to_ponder_router
from services.type_right.router import router as type_right_router
from services.odd_one_out.router import router as odd_one_out_router
from services.auth.router import router as auth_router
from services.games.cache import load_games_cache
from services.games.router import router as games_router
from services.scores.router import router as scores_router

limiter = Limiter(key_func=get_remote_address)


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup — warm up games cache
    app.state.games_cache = await load_games_cache()
    # Connection pool is created lazily by engine as needed
    yield
    # Shutdown — dispose engine cleanly
    await engine.dispose()


app = FastAPI(lifespan=lifespan)
app.state.limiter = limiter


@app.exception_handler(RateLimitExceeded)
async def rate_limit_handler(request: Request, exc: RateLimitExceeded):
    return JSONResponse(
        status_code=429,
        content={
            "error": "Rate limit reached. Please wait a minute before trying again."
        },
    )


app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "DELETE"],
    allow_headers=["*"],
)

app.include_router(say_no_router)
app.include_router(something_to_ponder_router)
app.include_router(type_right_router)
app.include_router(odd_one_out_router)
app.include_router(auth_router)
app.include_router(games_router)
app.include_router(scores_router)

# Serve React frontend in production
FRONTEND_DIST = Path(__file__).parent.parent / "frontend" / "dist"

if FRONTEND_DIST.exists():
    app.mount("/assets", StaticFiles(directory=FRONTEND_DIST / "assets"), name="assets")

    if (FRONTEND_DIST / "sounds").exists():
        app.mount("/sounds", StaticFiles(directory=FRONTEND_DIST / "sounds"), name="sounds")

    @app.get("/{full_path:path}")
    async def serve_frontend(full_path: str):
        return FileResponse(FRONTEND_DIST / "index.html")