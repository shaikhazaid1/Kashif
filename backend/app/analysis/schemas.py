import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field

from app.analysis.models import RiskLevel


class AnalyseLinkRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    url: str = Field(min_length=1, max_length=2048)


class ReasonOut(BaseModel):
    code: str
    text: str
    points: int


class LinkAnalysisOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)  # can be built from a database row

    id: uuid.UUID
    url: str
    domain: str
    risk_score: int
    risk_level: RiskLevel
    reasons: list[ReasonOut]
    details: dict
    checked_at: datetime
    cached: bool = False  # True when the result came from a recent check (NFR-02)