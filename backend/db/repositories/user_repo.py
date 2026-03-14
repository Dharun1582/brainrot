from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from datetime import datetime, timezone
from db.models.user import User
import uuid


class UserRepository:

    def __init__(self, session: AsyncSession):
        self.session = session

    async def create(
        self,
        user_name: str,
        auth_provider: str,
        google_uid: str | None = None,
        email: str | None = None,
        password_hash: str | None = None,
    ) -> User:
        """
        Create a new user. Raises ValueError for invalid input,
        raises on DB errors.
        """
        if auth_provider not in ("google", "email"):
            raise ValueError(f"Invalid authProvider: {auth_provider}")

        if auth_provider == "google" and not google_uid:
            raise ValueError("googleUid is required for Google users")

        if auth_provider == "email" and (not email or not password_hash):
            raise ValueError("email and passwordHash are required for email users")

        user = User(
            userName=user_name,
            authProvider=auth_provider,
            googleUid=google_uid,
            email=email,
            passwordHash=password_hash,
        )

        try:
            self.session.add(user)
            await self.session.commit()
            await self.session.refresh(user)
            return user
        except Exception as e:
            await self.session.rollback()
            raise RuntimeError(f"Failed to create user: {e}") from e

    async def get_by_id(self, user_id: uuid.UUID) -> User | None:
        """
        Returns user or None if not found.
        """
        result = await self.session.execute(
            select(User).where(User.id == user_id)
        )
        return result.scalar_one_or_none()

    async def get_by_google_uid(self, google_uid: str) -> User | None:
        """
        Returns user or None if not found.
        Used to identify returning Google users on login.
        """
        result = await self.session.execute(
            select(User).where(User.googleUid == google_uid)
        )
        return result.scalar_one_or_none()

    async def get_by_username(self, username: str) -> User | None:
        result = await self.session.execute(
            select(User).where(User.userName == username)
        )
        return result.scalar_one_or_none()

    async def get_by_username_insensitive(self, username: str) -> User | None:
        """Find user by userName (case-insensitive). Used for uniqueness checks."""
        if not username:
            return None
        result = await self.session.execute(
            select(User).where(func.lower(User.userName) == username.lower())
        )
        return result.scalar_one_or_none()

    async def get_by_email(self, email: str) -> User | None:
        """
        Returns user or None if not found.
        Used to identify returning email users on login.
        """
        result = await self.session.execute(
            select(User).where(User.email == email)
        )
        return result.scalar_one_or_none()

    async def update_last_seen(self, user_id: uuid.UUID) -> None:
        """
        Updates lastSeenAt to now. Raises if user not found.
        """
        user = await self.get_by_id(user_id)
        if user is None:
            raise LookupError(f"User {user_id} not found")

        try:
            user.lastSeenAt = datetime.now(timezone.utc)
            await self.session.commit()
        except Exception as e:
            await self.session.rollback()
            raise RuntimeError(f"Failed to update lastSeenAt: {e}") from e

    async def deactivate(self, user_id: uuid.UUID) -> None:
        """
        Soft-bans a user by setting isActive to False.
        Raises if user not found.
        """
        user = await self.get_by_id(user_id)
        if user is None:
            raise LookupError(f"User {user_id} not found")

        try:
            user.isActive = False
            await self.session.commit()
        except Exception as e:
            await self.session.rollback()
            raise RuntimeError(f"Failed to deactivate user: {e}") from e