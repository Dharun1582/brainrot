from sqlalchemy import String, DateTime, func
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy.dialects.postgresql import UUID, JSONB
import uuid
from db.base import Base

class Game(Base):
    __tablename__ = "games"

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    name: Mapped[str] = mapped_column(
        String, nullable=False, unique=True
    )
    description: Mapped[str | None] = mapped_column(
        String, nullable=True
    )
    tag: Mapped[str] = mapped_column(
        String, nullable=False, default="game"
    )
    color: Mapped[str | None] = mapped_column(
        String, nullable=True
    )
    rotatedText: Mapped[str | None] = mapped_column(
        "rotatedText", String, nullable=True
    )
    scoreUnit: Mapped[str] = mapped_column(
        "scoreUnit", String, nullable=False, default="points"
    )
    tagRanges: Mapped[dict] = mapped_column(
        "tagRanges", JSONB, nullable=False, default={}
    )
    createdAt: Mapped[DateTime] = mapped_column(
        "createdAt", DateTime(timezone=True), server_default=func.now()
    )

    # Relationships
    personal_bests: Mapped[list["PersonalBest"]] = relationship(back_populates="game")
    leaderboard_entries: Mapped[list["Leaderboard"]] = relationship(back_populates="game")