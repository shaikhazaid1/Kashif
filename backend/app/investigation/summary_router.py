import uuid
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Request, Response
from sqlalchemy.orm import Session

from app.audit import service as audit
from app.auth.dependencies import require_role
from app.auth.models import User
from app.core.database import get_db
from app.investigation.models import Case, CaseSummary, SummaryStatus
from app.investigation.pdf import render_case_pdf
from app.investigation.router import STAFF_ROLES, _load_case
from app.investigation.schemas import SummaryDocumentOut, SummaryTextIn
from app.investigation.summary import build_draft, summary_fingerprint, summary_is_intact

router = APIRouter(prefix="/api/cases", tags=["case summary"])


def _out(case: Case, summary: CaseSummary | None) -> dict:
    generated = build_draft(case)
    if summary is None:
        return {
            "text": generated, "generated_text": generated, "status": SummaryStatus.draft,
            "is_saved": False, "updated_at": None, "approved_by_name": None,
            "approved_at": None, "sha256_hash": None, "integrity_ok": None,
        }
    approver = summary.approver
    is_approved = summary.status == SummaryStatus.approved
    return {
        "text": summary.text,
        "generated_text": generated,
        "status": summary.status,
        "is_saved": True,
        "updated_at": summary.updated_at,
        "approved_by_name": f"{approver.first_name} {approver.last_name}" if approver else None,
        "approved_at": summary.approved_at,
        "sha256_hash": summary.sha256_hash,
        "integrity_ok": summary_is_intact(summary) if is_approved else None,
    }


def _editable_summary(db: Session, case_id: uuid.UUID) -> CaseSummary:
    summary = db.get(CaseSummary, case_id)
    if summary is not None and summary.status == SummaryStatus.approved:
        raise HTTPException(status_code=409, detail="This summary is approved and can no longer be changed.")
    if summary is None:
        summary = CaseSummary(case_id=case_id, text="")
        db.add(summary)
    return summary


@router.get("/{case_id}/summary", response_model=SummaryDocumentOut)
def get_summary(
    case_id: uuid.UUID,
    current_user: User = Depends(require_role(*STAFF_ROLES)),
    db: Session = Depends(get_db),
):
    case = _load_case(db, case_id)
    return _out(case, db.get(CaseSummary, case_id))


@router.patch("/{case_id}/summary", response_model=SummaryDocumentOut)
def save_summary(
    case_id: uuid.UUID,
    data: SummaryTextIn,
    current_user: User = Depends(require_role(*STAFF_ROLES)),
    db: Session = Depends(get_db),
):
    """FR-16: save the edited draft without approving it."""
    case = _load_case(db, case_id)
    summary = _editable_summary(db, case_id)
    summary.text = data.text.strip()
    summary.updated_by = current_user.id
    db.commit()
    db.refresh(summary)
    return _out(case, summary)


@router.post("/{case_id}/summary/approve", response_model=SummaryDocumentOut)
def approve_summary(
    request: Request,
    case_id: uuid.UUID,
    data: SummaryTextIn,
    current_user: User = Depends(require_role(*STAFF_ROLES)),
    db: Session = Depends(get_db),
):
    """FR-16: approve the summary. After this it is locked and fingerprinted."""
    case = _load_case(db, case_id)
    summary = _editable_summary(db, case_id)
    summary.text = data.text.strip()
    summary.updated_by = current_user.id
    summary.status = SummaryStatus.approved
    summary.approved_by = current_user.id
    summary.approved_at = datetime.now(timezone.utc)
    summary.sha256_hash = summary_fingerprint(summary)
    db.commit()
    db.refresh(summary)

    audit.record(db, audit.CASE_SUMMARY_APPROVED, request, user=current_user,
                 target_type="case", target_id=case.id, details={"case": case.title})
    return _out(case, summary)


@router.get("/{case_id}/report.pdf")
def export_pdf(
    request: Request,
    case_id: uuid.UUID,
    current_user: User = Depends(require_role(*STAFF_ROLES)),
    db: Session = Depends(get_db),
):
    """FR-16: download the approved case report as a PDF."""
    case = _load_case(db, case_id)
    summary = db.get(CaseSummary, case_id)
    if summary is None or summary.status != SummaryStatus.approved:
        raise HTTPException(status_code=409, detail="Approve the summary before exporting the report.")
    if not summary_is_intact(summary):
        raise HTTPException(status_code=409, detail="The approved summary failed its integrity check.")

    pdf = render_case_pdf(case, summary, current_user)
    audit.record(db, audit.CASE_REPORT_EXPORTED, request, user=current_user,
                 target_type="case", target_id=case.id, details={"case": case.title})

    filename = f"kashif-case-{str(case.id)[:8]}.pdf"
    return Response(
        content=pdf,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{filename}"', "Cache-Control": "no-store"},
    )