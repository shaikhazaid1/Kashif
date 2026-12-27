import uuid
from datetime import date, datetime, timedelta, timezone
from decimal import Decimal

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.reports.models import IndicatorType, ReportSource, ReportStatus

BAHRAIN_TIME = timezone(timedelta(hours=3))  # Bahrain has no daylight saving


# ---------- Requests ----------

class ReportCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    source: ReportSource
    message_text: str = Field(min_length=10, max_length=5000)
    amount_lost: Decimal = Field(default=Decimal("0"), ge=0, le=1_000_000, decimal_places=3)
    scammer_contact: str | None = Field(default=None, max_length=300)
    incident_date: date | None = None

    @field_validator("scammer_contact")
    @classmethod
    def empty_contact_is_none(cls, value: str | None) -> str | None:
        if value is None:
            return None
        return value.strip() or None

    @field_validator("incident_date")
    @classmethod
    def not_in_the_future(cls, value: date | None) -> date | None:
        # Compare with today's date in Bahrain, not the server's UTC date
        if value is not None and value > datetime.now(BAHRAIN_TIME).date():
            raise ValueError("The date cannot be in the future.")
        return value


class StaffReportCreate(ReportCreate):
    """An employee enters a report on behalf of a victim (FR-09)."""
    victim_name: str = Field(min_length=2, max_length=150)
    victim_phone: str = Field(pattern=r"^[0-9]{8}$")


class ReportStatusUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")
    status: ReportStatus


# ---------- Responses ----------

class IndicatorOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    type: IndicatorType
    value: str


class SubmitterOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    first_name: str
    last_name: str
    role: str


class ReportOut(BaseModel):
    """What a citizen sees about their own report."""
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    source: ReportSource
    message_text: str
    amount_lost: Decimal
    scammer_contact: str | None
    incident_date: date | None
    status: ReportStatus
    created_at: datetime
    updated_at: datetime
    indicators: list[IndicatorOut]


class StaffReportOut(ReportOut):
    """What staff see: also who reported it, the victim and the fingerprint."""
    submitter: SubmitterOut
    victim_name: str | None
    victim_phone: str | None
    sha256_hash: str | None
    integrity_ok: bool | None = None  # filled only when one report is opened