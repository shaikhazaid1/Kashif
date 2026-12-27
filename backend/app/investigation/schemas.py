import uuid
from datetime import datetime
from decimal import Decimal

from app.investigation.models import CaseStatus, LinkStatus, SummaryStatus
from app.reports.schemas import StaffReportOut

from pydantic import BaseModel, ConfigDict, Field


class CaseLinkOut(BaseModel):
    """One report inside a case, and why it was linked."""
    model_config = ConfigDict(from_attributes=True)

    report: StaffReportOut
    confidence: float
    text_similarity: float
    shared: list[dict]
    review_status: LinkStatus
    reviewed_at: datetime | None


class CaseSummaryOut(BaseModel):
    id: uuid.UUID
    title: str
    status: CaseStatus
    created_at: datetime
    updated_at: datetime
    reports_total: int
    reports_approved: int
    reports_suggested: int
    victims: int
    total_lost: Decimal
    first_report_at: datetime | None
    last_report_at: datetime | None


class CaseDetailOut(CaseSummaryOut):
    links: list[CaseLinkOut]


class CaseStatusUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")
    status: CaseStatus


class SummaryTextIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    text: str = Field(min_length=20, max_length=20000)


class SummaryDocumentOut(BaseModel):
    text: str                 # the saved text, or the automatic draft if nothing is saved yet
    generated_text: str       # always the fresh automatic draft, for "Reset to automatic draft"
    status: SummaryStatus
    is_saved: bool
    updated_at: datetime | None
    approved_by_name: str | None
    approved_at: datetime | None
    sha256_hash: str | None
    integrity_ok: bool | None