import uuid
from datetime import datetime, timezone
from decimal import Decimal

from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.auth.dependencies import require_role
from app.auth.models import Role, User
from app.core.database import get_db
from app.investigation.models import Case, CaseReport, LinkStatus
from app.investigation.schemas import CaseDetailOut, CaseStatusUpdate, CaseSummaryOut
from app.reports.models import Report
from app.audit import service as audit

router = APIRouter(prefix="/api/cases", tags=["cases"])

STAFF_ROLES = (Role.employee, Role.admin)
REVIEW_ORDER = {LinkStatus.suggested: 0, LinkStatus.approved: 1, LinkStatus.rejected: 2}

# Load a case with its reports, their evidence and who submitted them, in a few queries
CASE_OPTIONS = (
    selectinload(Case.links).selectinload(CaseReport.report).selectinload(Report.indicators),
    selectinload(Case.links).selectinload(CaseReport.report).selectinload(Report.submitter),
)


def _summary(case: Case) -> dict:
    """FR-13: numbers shown for each case. Rejected links are not counted."""
    active = [link for link in case.links if link.review_status != LinkStatus.rejected]
    reports = [link.report for link in active]

    # One person can report twice: count people, not reports
    victims = {report.victim_phone or str(report.submitted_by) for report in reports}
    dates = [report.created_at for report in reports]

    return {
        "id": case.id,
        "title": case.title,
        "status": case.status,
        "created_at": case.created_at,
        "updated_at": case.updated_at,
        "reports_total": len(active),
        "reports_approved": sum(link.review_status == LinkStatus.approved for link in active),
        "reports_suggested": sum(link.review_status == LinkStatus.suggested for link in active),
        "victims": len(victims),
        "total_lost": sum((report.amount_lost for report in reports), Decimal("0")),
        "first_report_at": min(dates) if dates else None,
        "last_report_at": max(dates) if dates else None,
    }


def _detail(case: Case) -> CaseDetailOut:
    links = sorted(case.links, key=lambda link: (REVIEW_ORDER[link.review_status], -link.confidence))
    return CaseDetailOut.model_validate({**_summary(case), "links": links}, from_attributes=True)


def _load_case(db: Session, case_id: uuid.UUID) -> Case:
    case = db.scalar(select(Case).options(*CASE_OPTIONS).where(Case.id == case_id))
    if case is None:
        raise HTTPException(status_code=404, detail="Case not found.")
    return case


@router.get("", response_model=list[CaseSummaryOut])
def list_cases(
    current_user: User = Depends(require_role(*STAFF_ROLES)),
    db: Session = Depends(get_db),
):
    cases = db.scalars(select(Case).options(*CASE_OPTIONS).order_by(Case.updated_at.desc())).all()
    return [_summary(case) for case in cases]


@router.get("/{case_id}", response_model=CaseDetailOut)
def get_case(
    case_id: uuid.UUID,
    current_user: User = Depends(require_role(*STAFF_ROLES)),
    db: Session = Depends(get_db),
):
    return _detail(_load_case(db, case_id))


def _review(db: Session, request: Request, case_id: uuid.UUID, report_id: uuid.UUID,
            reviewer: User, status: LinkStatus) -> CaseDetailOut:
    case = _load_case(db, case_id)
    link = next((link for link in case.links if link.report_id == report_id), None)
    if link is None:
        raise HTTPException(status_code=404, detail="This report is not part of the case.")

    link.review_status = status
    link.reviewed_by = reviewer.id                # who made the decision
    link.reviewed_at = datetime.now(timezone.utc) # and when
    case.updated_at = datetime.now(timezone.utc)
    db.commit()

    action = audit.CASE_LINK_APPROVED if status == LinkStatus.approved else audit.CASE_LINK_REJECTED
    audit.record(db, action, request, user=reviewer, target_type="case", target_id=case.id,
                 details={"case": case.title, "report": str(report_id)[:8].upper()})
    return _detail(_load_case(db, case_id))


@router.post("/{case_id}/reports/{report_id}/approve", response_model=CaseDetailOut)
def approve_link(
    request: Request,
    case_id: uuid.UUID,
    report_id: uuid.UUID,
    current_user: User = Depends(require_role(*STAFF_ROLES)),
    db: Session = Depends(get_db),
):
    """FR-12: an employee confirms that the report belongs to the case."""
    return _review(db, request, case_id, report_id, current_user, LinkStatus.approved)


@router.post("/{case_id}/reports/{report_id}/reject", response_model=CaseDetailOut)
def reject_link(
    request: Request,
    case_id: uuid.UUID,
    report_id: uuid.UUID,
    current_user: User = Depends(require_role(*STAFF_ROLES)),
    db: Session = Depends(get_db),
):
    """FR-12: an employee decides the report is not related to the case."""
    return _review(db, request, case_id, report_id, current_user, LinkStatus.rejected)


@router.patch("/{case_id}/status", response_model=CaseDetailOut)
def update_case_status(
    request: Request,
    case_id: uuid.UUID,
    data: CaseStatusUpdate,
    current_user: User = Depends(require_role(*STAFF_ROLES)),
    db: Session = Depends(get_db),
):
    case = _load_case(db, case_id)
    old_status = case.status
    case.status = data.status
    db.commit()

    if old_status != data.status:
        audit.record(db, audit.CASE_STATUS_CHANGED, request, user=current_user, target_type="case",
                     target_id=case.id, details={"case": case.title, "from": old_status.value, "to": data.status.value})
    return _detail(_load_case(db, case_id))
