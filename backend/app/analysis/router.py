import hashlib
from datetime import datetime, timedelta, timezone
from urllib.parse import urlsplit

from fastapi import APIRouter, Depends, HTTPException, Request, Response
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.analysis.client import AnalyzerError, request_analysis
from app.analysis.models import LinkAnalysis, RiskLevel
from app.analysis.schemas import AnalyseLinkRequest, LinkAnalysisOut
from app.auth.dependencies import require_role
from app.auth.models import Role, User
from app.core.database import get_db
from app.core.rate_limit import limiter

router = APIRouter(prefix="/api/links", tags=["links"])

CACHE_HOURS = 24
ALL_ROLES = (Role.citizen, Role.employee, Role.admin)


def normalise_url(raw: str) -> str:
    """Same rule as the analyzer, so the same link always gets the same hash."""
    url = raw.strip()
    if "://" not in url:
        url = "http://" + url
    parts = urlsplit(url)
    return parts._replace(scheme=parts.scheme.lower(), netloc=parts.netloc.lower()).geturl()


def url_hash(url: str) -> str:
    return hashlib.sha256(url.encode("utf-8")).hexdigest()


@router.post("/analyse", response_model=LinkAnalysisOut)
@limiter.limit("10/minute")
def analyse_link(
    request: Request,
    response: Response,
    data: AnalyseLinkRequest,
    current_user: User = Depends(require_role(*ALL_ROLES)),
    db: Session = Depends(get_db),
):
    url = normalise_url(data.url)
    key = url_hash(url)

    # NFR-02: reuse a recent result instead of checking the same link again
    since = datetime.now(timezone.utc) - timedelta(hours=CACHE_HOURS)
    recent = db.scalar(
        select(LinkAnalysis)
        .where(LinkAnalysis.url_hash == key, LinkAnalysis.checked_at >= since)
        .order_by(LinkAnalysis.checked_at.desc())
        .limit(1)
    )
    if recent:
        result = LinkAnalysisOut.model_validate(recent)
        result.cached = True
        return result

    try:
        result = request_analysis(url)
    except AnalyzerError as error:
        raise HTTPException(status_code=error.status_code, detail=error.detail)

    analysis = LinkAnalysis(
        requested_by=current_user.id,
        url=result["url"],
        url_hash=key,
        domain=result["domain"],
        risk_score=result["risk_score"],
        risk_level=RiskLevel(result["risk_level"]),
        reasons=result["reasons"],
        details=result["details"],
    )
    db.add(analysis)
    db.commit()
    db.refresh(analysis)  # loads checked_at, which the database fills in
    return LinkAnalysisOut.model_validate(analysis)