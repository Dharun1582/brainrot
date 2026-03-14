import os
import jwt
import uuid
from datetime import datetime, timedelta, timezone
from google.oauth2 import id_token
from google.auth.transport import requests as google_requests
from sqlalchemy.ext.asyncio import AsyncSession

from db.repositories.user_repo import UserRepository
from db.models.user import User
from config import load_env

load_env()

JWT_SECRET = os.getenv("JWT_SECRET")
JWT_ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 60
REFRESH_TOKEN_EXPIRE_DAYS = 30
GOOGLE_CLIENT_ID = os.getenv("GOOGLE_CLIENT_ID")


# ----------------------------------------------------------------
# Token helpers
# ----------------------------------------------------------------

def create_access_token(user_id: uuid.UUID) -> str:
    payload = {
        "sub": str(user_id),
        "type": "access",
        "exp": datetime.now(timezone.utc) + timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES),
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)


def create_refresh_token(user_id: uuid.UUID) -> str:
    payload = {
        "sub": str(user_id),
        "type": "refresh",
        "exp": datetime.now(timezone.utc) + timedelta(days=REFRESH_TOKEN_EXPIRE_DAYS),
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)


def decode_token(token: str) -> dict:
    try:
        return jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGORITHM])
    except jwt.ExpiredSignatureError:
        raise ValueError("Token has expired")
    except jwt.InvalidTokenError:
        raise ValueError("Invalid token")


# ----------------------------------------------------------------
# Auth flows
# ----------------------------------------------------------------

async def google_sign_in(token: str, session: AsyncSession) -> tuple[User, str, str]:
    try:
        id_info = id_token.verify_oauth2_token(
            token, google_requests.Request(), GOOGLE_CLIENT_ID
        )
    except Exception:
        raise ValueError("Invalid Google token")

    google_uid = id_info["sub"]
    email = id_info.get("email")
    name = id_info.get("name", email)

    repo = UserRepository(session)
    user = await repo.get_by_google_uid(google_uid)

    if user is None:
        base_name = "".join(c for c in name.replace(" ", "").lower() if c in "abcdefghijklmnopqrstuvwxyz0123456789_")
        if not base_name or len(base_name) < 3:
            base_name = "user"
        existing = await repo.get_by_username_insensitive(base_name)
        user_name = base_name if not existing else f"{base_name}_{str(uuid.uuid4())[:4]}"

        user = await repo.create(
            user_name=user_name,
            auth_provider="google",
            google_uid=google_uid,
            email=email,
        )
    else:
        await repo.update_last_seen(user.id)

    return user, create_access_token(user.id), create_refresh_token(user.id)


async def refresh_access_token(refresh_token: str) -> str:
    payload = decode_token(refresh_token)
    if payload.get("type") != "refresh":
        raise ValueError("Invalid token type")
    user_id = uuid.UUID(payload["sub"])
    return create_access_token(user_id)


async def get_current_user(token: str, session: AsyncSession) -> User:
    payload = decode_token(token)
    if payload.get("type") != "access":
        raise ValueError("Invalid token type")

    user_id = uuid.UUID(payload["sub"])
    repo = UserRepository(session)
    user = await repo.get_by_id(user_id)

    if user is None:
        raise ValueError("User not found")
    if not user.isActive:
        raise ValueError("Account is deactivated")

    return user
