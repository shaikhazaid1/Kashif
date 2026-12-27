import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field

from app.blocking.models import BlockStatus
from app.reports.models import IndicatorType


class BlockRequestCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")
    case_id: uuid.UUID
    indicator_id: uuid.UUID
    reason: str = Field(min_length=10, max_length=1000)


class BlockDecision(BaseModel):
    model_config = ConfigDict(extra="forbid")
    note: str | None = Field(default=None, max_length=1000)


class BlockRequestOut(BaseModel):
    id: uuid.UUID
    status: BlockStatus
    authority: str
    reason: str
    requested_by_id: uuid.UUID
    requested_by_name: str
    requested_at: datetime
    decided_by_name: str | None
    decided_at: datetime | None
    decision_note: str | None


class EvidenceBlockOut(BaseModel):
    """One piece of evidence in a case, and its latest blocking request (if any)."""
    indicator_id: uuid.UUID
    type: IndicatorType
    value: str
    reports: int
    authority: str
    request: BlockRequestOut | None