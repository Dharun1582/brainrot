from sqlalchemy import String, Boolean, DateTime, func
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy.dialects.postgresql import UUID
import uuid
from db.base import Base

class User(Base):
    __tablename__ = "users"

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    userName: Mapped[str] = mapped_column(
        "userName", String, nullable=False, unique=True
    )
    authProvider: Mapped[str] = mapped_column(
        "authProvider", String, nullable=False
    )
    googleUid: Mapped[str | None] = mapped_column(
        "googleUid", String, unique=True, nullable=True
    )
    email: Mapped[str | None] = mapped_column(
        String, unique=True, nullable=True
    )
    passwordHash: Mapped[str | None] = mapped_column(
        "passwordHash", String, nullable=True
    )
    isActive: Mapped[bool] = mapped_column(
        "isActive", Boolean, nullable=False, default=True
    )
    createdAt: Mapped[DateTime] = mapped_column(
        "createdAt", DateTime(timezone=True), server_default=func.now()
    )
    lastSeenAt: Mapped[DateTime | None] = mapped_column(
        "lastSeenAt", DateTime(timezone=True), nullable=True
    )

    # Relationships
    personal_bests: Mapped[list["PersonalBest"]] = relationship(back_populates="user")
    leaderboard_entries: Mapped[list["Leaderboard"]] = relationship(back_populates="user")