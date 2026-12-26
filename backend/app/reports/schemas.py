import uuid
from datetime import datetime
from decimal import Decimal

from pydantic import BaseModel, ConfigDict, Field

from app.reports.models import IndicatorType, ReportSource, ReportStatus


# ---------- Requests ----------

class ReportCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    source: ReportSource
    message_text: str = Field(min_length=10, max_length=5000)
    amount_lost: Decimal = Field(default=Decimal("0"), ge=0, le=1_000_000, decimal_places=3)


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