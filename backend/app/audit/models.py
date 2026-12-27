import uuid
from datetime import datetime

from sqlalchemy import DateTime, ForeignKey, String, func
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base


class AuditLog(Base):
    """Append-only record of sensitive actions (SR-09). Rows are never updated or deleted."""
    __tablename__ = "audit_logs"

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    # Empty for failed logins with an unknown email
    user_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("users.id"), index=True, default=None)
    actor_email: Mapped[str | None] = mapped_column(String(255), default=None)

    action: Mapped[str] = mapped_column(String(50), index=True)        # e.g. "login.failed"
    target_type: Mapped[str | None] = mapped_column(String(30), default=None)   # e.g. "user", "report"
    target_id: Mapped[str | None] = mapped_column(String(64), default=None)
    details: Mapped[dict] = mapped_column(JSONB, default=dict)

    ip_address: Mapped[str | None] = mapped_column(String(45), default=None)  # 45 fits IPv6
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), index=True)