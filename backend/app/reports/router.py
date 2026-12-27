import uuid

from fastapi import APIRouter, Depends, HTTPException, Request, Response
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.auth.dependencies import require_role
from app.auth.models import Role, User
from app.core.database import get_db
from app.core.rate_limit import limiter
from app.reports.integrity import verify_integrity
from app.reports.models import Report, ReportStatus
from app.reports.schemas import (
    ReportCreate, ReportOut, ReportStatusUpdate, StaffReportCreate, StaffReportOut,
)
from app.reports.service import create_report
from app.audit import service as audit

router = APIRouter(prefix="/api/reports", tags=["reports"])

STAFF_ROLES = (Role.employee, Role.admin)


def _load_report(db: Session, report_id: uuid.UUID) -> Report | None:
    return db.scalar(
        select(Report)
        .options(selectinload(Report.indicators), selectinload(Report.submitter))
        .where(Report.id == report_id)
    )


# ---------- Citizens ----------

@router.post("", response_model=ReportOut, status_code=201)
@limiter.limit("10/hour")
def submit_report(
    request: Request,
    response: Response,
    data: ReportCreate,
    current_user: User = Depends(require_role(Role.citizen)),
    db: Session = Depends(get_db),
):
    report = create_report(db, current_user, data)
    audit.record(db, audit.REPORT_SUBMITTED, request, user=current_user,
                 target_type="report", target_id=report.id)
    return report


@router.get("/mine", response_model=list[ReportOut])
def my_reports(
    current_user: User = Depends(require_role(Role.citizen)),
    db: Session = Depends(get_db),
):
    return db.scalars(
        select(Report)
        .options(selectinload(Report.indicators))
        .where(Report.submitted_by == current_user.id)
        .order_by(Report.created_at.desc())
    ).all()


# ---------- Staff ----------

@router.get("", response_model=list[StaffReportOut])
def all_reports(
    status: ReportStatus | None = None,
    current_user: User = Depends(require_role(*STAFF_ROLES)),
    db: Session = Depends(get_db),
):
    query = (
        select(Report)
        .options(selectinload(Report.indicators), selectinload(Report.submitter))
        .order_by(Report.created_at.desc())
    )
    if status is not None:
        query = query.where(Report.status == status)
    return db.scalars(query).all()


@router.post("/staff", response_model=StaffReportOut, status_code=201)
@limiter.limit("30/hour")
def submit_report_for_victim(
    request: Request,
    response: Response,
    data: StaffReportCreate,
    current_user: User = Depends(require_role(*STAFF_ROLES)),
    db: Session = Depends(get_db),
):
    report = create_report(db, current_user, data)
    audit.record(db, audit.REPORT_SUBMITTED, request, user=current_user,
                 target_type="report", target_id=report.id, details={"for_victim": True})
    return report


@router.patch("/{report_id}/status", response_model=StaffReportOut)
def update_status(
    request: Request,
    report_id: uuid.UUID,
    data: ReportStatusUpdate,
    current_user: User = Depends(require_role(*STAFF_ROLES)),
    db: Session = Depends(get_db),
):
    report = _load_report(db, report_id)
    if report is None:
        raise HTTPException(status_code=404, detail="Report not found.")

    old_status = report.status
    report.status = data.status  # the fingerprint does not include the status, so it stays valid
    db.commit()
    db.refresh(report)

    if old_status != data.status:
        audit.record(db, audit.REPORT_STATUS_CHANGED, request, user=current_user, target_type="report",
                     target_id=report.id, details={"from": old_status.value, "to": data.status.value})
    return report


# ---------- Both (must be last, so "/mine" is not read as an id) ----------

@router.get("/{report_id}", response_model=StaffReportOut | ReportOut)
def get_report(
    report_id: uuid.UUID,
    current_user: User = Depends(require_role(Role.citizen, *STAFF_ROLES)),
    db: Session = Depends(get_db),
):
    report = _load_report(db, report_id)
    is_staff = current_user.role in STAFF_ROLES

    # SR-01 (IDOR): a citizen gets 404 for any report that is not theirs,
    # so they cannot even learn that the report exists
    if report is None or (not is_staff and report.submitted_by != current_user.id):
        raise HTTPException(status_code=404, detail="Report not found.")

    if not is_staff:
        return ReportOut.model_validate(report)

    result = StaffReportOut.model_validate(report)
    result.integrity_ok = verify_integrity(report)  # SR-08: has the report been changed?
    return result