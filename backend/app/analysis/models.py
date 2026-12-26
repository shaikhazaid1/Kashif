import enum
import uuid
from datetime import datetime

from sqlalchemy import DateTime, Enum, ForeignKey, Integer, String, Text, func
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base


class RiskLevel(str, enum.Enum):
    low = "low"
    medium = "medium"
    high = "high"


class LinkAnalysis(Base):
    __tablename__ = "link_analyses"

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    requested_by: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL"), index=True, default=None
    )
    url: Mapped[str] = mapped_column(Text)
    # SHA-256 of the normalised URL: lets us find a recent result quickly (NFR-02)
    url_hash: Mapped[str] = mapped_column(String(64), index=True)
    domain: Mapped[str] = mapped_column(String(255), index=True)

    risk_score: Mapped[int] = mapped_column(Integer)
    risk_level: Mapped[RiskLevel] = mapped_column(Enum(RiskLevel, name="risk_level"))
    # e.g. [{"code": "new_domain", "text": "Domain registered 3 days ago", "points": 20}]
    reasons: Mapped[list] = mapped_column(JSONB, default=list)
    # Extra facts shown to the user: IP, hosting, SSL issuer, domain age...
    details: Mapped[dict] = mapped_column(JSONB, default=dict)

    checked_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())