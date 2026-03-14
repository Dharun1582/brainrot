from fastapi import APIRouter, Depends, HTTPException, Cookie, Response
from sqlalchemy.ext.asyncio import AsyncSession
from db.dependencies import get_current_user
from db.models.user import User

from db.base import get_db
from services.auth.schemas import (
    GoogleSignInRequest,
    TokenResponse,
    UserResponse,
    UpdateUsernameRequest,
)
from services.auth import service

router = APIRouter(prefix="/auth", tags=["auth"])

import os

COOKIE_KEY = "refresh_token"
COOKIE_OPTS = dict(
    httponly=True,
    secure=os.getenv("APP_ENV", "development") == "production",
    samesite="lax",
    max_age=30 * 24 * 60 * 60,
)


def set_refresh_cookie(response: Response, refresh_token: str) -> None:
    response.set_cookie(COOKIE_KEY, refresh_token, **COOKIE_OPTS)


@router.post("/google", response_model=TokenResponse)
async def google_sign_in(
    body: GoogleSignInRequest,
    response: Response,
    db: AsyncSession = Depends(get_db),
):
    try:
        user, access_token, refresh_token = await service.google_sign_in(body.token, db)
    except ValueError as e:
        raise HTTPException(status_code=401, detail=str(e))

    set_refresh_cookie(response, refresh_token)
    return TokenResponse(access_token=access_token)


@router.post("/refresh", response_model=TokenResponse)
async def refresh(refresh_token: str | None = Cookie(default=None, alias=COOKIE_KEY)):
    if refresh_token is None:
        raise HTTPException(status_code=401, detail="No refresh token")
    try:
        access_token = await service.refresh_access_token(refresh_token)
    except ValueError as e:
        raise HTTPException(status_code=401, detail=str(e))
    return TokenResponse(access_token=access_token)


@router.post("/logout")
async def logout(response: Response):
    response.delete_cookie(COOKIE_KEY)
    return {"message": "Logged out"}


@router.get("/me", response_model=UserResponse)
async def me(current_user: User = Depends(get_current_user)):
    return current_user


@router.put("/me/username", response_model=UserResponse)
async def update_username(
    body: UpdateUsernameRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    import re
    name = body.userName.strip().lower()
    if not name or len(name) < 3 or len(name) > 20:
        raise HTTPException(status_code=400, detail="Username must be 3-20 characters")
    if not re.match(r'^[a-z0-9_]+$', name):
        raise HTTPException(status_code=400, detail="Only lowercase letters, numbers, and underscores allowed")

    from db.repositories.user_repo import UserRepository
    repo = UserRepository(db)
    existing = await repo.get_by_username_insensitive(name)
    if existing and existing.id != current_user.id:
        raise HTTPException(status_code=400, detail="Username already taken")

    current_user.userName = name
    await db.commit()
    await db.refresh(current_user)
    return current_user
