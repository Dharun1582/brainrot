from fastapi import Depends, HTTPException, Header
from sqlalchemy.ext.asyncio import AsyncSession

from db.base import get_db
from db.models.user import User
from services.auth.service import get_current_user as auth_get_current_user


async def get_current_user(
    authorization: str | None = Header(default=None),
    db: AsyncSession = Depends(get_db),
) -> User:
    """
    Reusable FastAPI dependency.
    Reads Bearer token from Authorization header and returns the current user.

    Usage in any route:
        @router.get("/something")
        async def something(user: User = Depends(get_current_user)):
            ...
    """
    if authorization is None:
        raise HTTPException(status_code=401, detail="Authorization header missing")

    parts = authorization.split(" ")
    if len(parts) != 2 or parts[0].lower() != "bearer":
        raise HTTPException(
            status_code=401, detail="Invalid authorization format. Expected: Bearer <token>"
        )

    token = parts[1]

    try:
        user = await auth_get_current_user(token, db)
    except ValueError as e:
        raise HTTPException(status_code=401, detail=str(e))

    return user