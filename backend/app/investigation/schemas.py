import uuid
from datetime import datetime
from decimal import Decimal

from pydantic import BaseModel, ConfigDict

from app.investigation.models import CaseStatus, LinkStatus
from app.reports.schemas import StaffReportOut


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