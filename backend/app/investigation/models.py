import enum
import uuid
from datetime import datetime

from sqlalchemy import DateTime, Enum, Float, ForeignKey, String, Text, func
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base


class CaseStatus(str, enum.Enum):
    open = "open"
    closed = "closed"


class LinkStatus(str, enum.Enum):
    suggested = "suggested"   # found by the system, waiting for an employee
    approved = "approved"     # confirmed by an employee (FR-12)
    rejected = "rejected"     # an employee decided it is not related


class SummaryStatus(str, enum.Enum):
    draft = "draft"          # can still be edited
    approved = "approved"    # locked, can be exported as a PDF (FR-16)


class Case(Base):
    __tablename__ = "cases"

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    title: Mapped[str] = mapped_column(String(200))
    status: Mapped[CaseStatus] = mapped_column(Enum(CaseStatus, name="case_status"), default=CaseStatus.open)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )

    links: Mapped[list["CaseReport"]] = relationship(back_populates="case", cascade="all, delete-orphan")


class CaseReport(Base):
    """One report inside one case, with how confident the system is about the link."""
    __tablename__ = "case_reports"

    case_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("cases.id", ondelete="CASCADE"), primary_key=True)
    report_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("reports.id", ondelete="CASCADE"), primary_key=True)

    confidence: Mapped[float] = mapped_column(Float)                # 0.0 to 1.0
    text_similarity: Mapped[float] = mapped_column(Float, default=0.0)
    # The evidence this report shares with the case, e.g. [{"type": "phone", "value": "+973..."}]
    shared: Mapped[list] = mapped_column(JSONB, default=list)

    review_status: Mapped[LinkStatus] = mapped_column(
        Enum(LinkStatus, name="link_status"), default=LinkStatus.suggested
    )
    reviewed_by: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("users.id"), default=None)
    reviewed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), default=None)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    case: Mapped["Case"] = relationship(back_populates="links")
    report: Mapped["Report"] = relationship()


class CaseSummary(Base):
    """FR-15/16: the written summary of a case. One per case."""
    __tablename__ = "case_summaries"

    case_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("cases.id", ondelete="CASCADE"), primary_key=True)
    text: Mapped[str] = mapped_column(Text)
    status: Mapped[SummaryStatus] = mapped_column(
        Enum(SummaryStatus, name="summary_status"), default=SummaryStatus.draft
    )
    updated_by: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("users.id"), default=None)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )
    approved_by: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("users.id"), default=None)
    approved_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), default=None)
    # SR-08: fingerprint taken when the summary is approved
    sha256_hash: Mapped[str | None] = mapped_column(String(64), default=None)

    approver: Mapped["User"] = relationship(foreign_keys=[approved_by])