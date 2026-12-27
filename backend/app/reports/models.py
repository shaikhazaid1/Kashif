import enum
import uuid
from datetime import date, datetime
from decimal import Decimal

from sqlalchemy import (
    Column, Date, DateTime, Enum, ForeignKey, Numeric, String, Table, Text,
    UniqueConstraint, func,
)


from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base



class ReportSource(str, enum.Enum):
    sms = "sms"
    whatsapp = "whatsapp"
    email = "email"
    website = "website"
    phone_call = "phone_call"
    other = "other"


class ReportStatus(str, enum.Enum):
    new = "new"
    under_review = "under_review"
    closed = "closed"


class IndicatorType(str, enum.Enum):
    url = "url"
    domain = "domain"
    phone = "phone"
    iban = "iban"
    email = "email"


# Many-to-many: one report has many indicators, one indicator appears in many reports
report_indicators = Table(
    "report_indicators",
    Base.metadata,
    Column("report_id", ForeignKey("reports.id", ondelete="CASCADE"), primary_key=True),
    Column("indicator_id", ForeignKey("indicators.id", ondelete="CASCADE"), primary_key=True),
)


class Report(Base):
    __tablename__ = "reports"

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    # The citizen who reported it, or the employee who entered it for a victim (FR-09)
    submitted_by: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id"), index=True)
    victim_name: Mapped[str | None] = mapped_column(String(150), default=None)
    victim_phone: Mapped[str | None] = mapped_column(String(16), default=None)

    source: Mapped[ReportSource] = mapped_column(Enum(ReportSource, name="report_source"))
    message_text: Mapped[str] = mapped_column(Text)
    amount_lost: Mapped[Decimal] = mapped_column(Numeric(12, 3), default=Decimal("0"))  # BHD has 3 decimals
        # The scammer's phone, bank account or link, if the victim knows it (often the only evidence for calls)
    scammer_contact: Mapped[str | None] = mapped_column(String(300), default=None)
    # When the fraud happened, which can be days before it was reported
    incident_date: Mapped[date | None] = mapped_column(Date, default=None)
    status: Mapped[ReportStatus] = mapped_column(
        Enum(ReportStatus, name="report_status"), default=ReportStatus.new
    )
    # Filled right after the report is saved (SR-08)
    sha256_hash: Mapped[str | None] = mapped_column(String(64), default=None)

    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )

    indicators: Mapped[list["Indicator"]] = relationship(
        secondary=report_indicators, back_populates="reports"
    )
    # The account that created the report (to show the reporter's name to staff)
    submitter: Mapped["User"] = relationship(foreign_keys=[submitted_by])


class Indicator(Base):
    __tablename__ = "indicators"
    # The same phone number or link is stored only once
    __table_args__ = (UniqueConstraint("type", "value", name="uq_indicator_type_value"),)

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    type: Mapped[IndicatorType] = mapped_column(Enum(IndicatorType, name="indicator_type"))
    value: Mapped[str] = mapped_column(String(512), index=True)  # stored normalised
    first_seen: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    reports: Mapped[list["Report"]] = relationship(
        secondary=report_indicators, back_populates="indicators"
    )