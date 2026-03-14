from sqlalchemy import Integer, String, DateTime, ForeignKey, func, UniqueConstraint, CheckConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy.dialects.postgresql import UUID
import uuid
from db.base import Base

class PersonalBest(Base):
    __tablename__ = "personal_best"

    __table_args__ = (
        UniqueConstraint("userId", "gameId", "rank"),
        CheckConstraint('"rank" between 1 and 5', name="rank_range_check"),
        CheckConstraint('"score" >= 0', name="score_check"),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    userId: Mapped[uuid.UUID] = mapped_column(
        "userId", UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    gameId: Mapped[uuid.UUID] = mapped_column(
        "gameId", UUID(as_uuid=True), ForeignKey("games.id", ondelete="CASCADE"), nullable=False
    )
    score: Mapped[int] = mapped_column(Integer, nullable=False)
    tag: Mapped[str] = mapped_column(String, nullable=False)
    rank: Mapped[int] = mapped_column(Integer, nullable=False)
    achievedAt: Mapped[DateTime] = mapped_column(
        "achievedAt", DateTime(timezone=True), server_default=func.now()
    )

    # Relationships
    user: Mapped["User"] = relationship(back_populates="personal_bests")
    game: Mapped["Game"] = relationship(back_populates="personal_bests")