import enum
import uuid
from datetime import datetime

from sqlalchemy import DateTime, Enum, ForeignKey, String, Text, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base


class BlockStatus(str, enum.Enum):
    pending = "pending"      # waiting for an admin
    approved = "approved"    # an admin approved it, ready to send to the authority
    rejected = "rejected"    # an admin decided not to block


class BlockRequest(Base):
    """FR-17: a request to block a link, phone number, bank account or email found in a case."""
    __tablename__ = "block_requests"

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    case_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("cases.id", ondelete="CASCADE"), index=True)
    indicator_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("indicators.id", ondelete="CASCADE"), index=True)
    authority: Mapped[str] = mapped_column(String(120))  # who the request is addressed to
    reason: Mapped[str] = mapped_column(Text)
    status: Mapped[BlockStatus] = mapped_column(
        Enum(BlockStatus, name="block_status"), default=BlockStatus.pending
    )

    requested_by: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id"))
    requested_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    decided_by: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("users.id"), default=None)
    decided_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), default=None)
    decision_note: Mapped[str | None] = mapped_column(Text, default=None)

    indicator: Mapped["Indicator"] = relationship()
    requester: Mapped["User"] = relationship(foreign_keys=[requested_by])
    decider: Mapped["User"] = relationship(foreign_keys=[decided_by])