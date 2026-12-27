import uuid
from collections import Counter
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.audit import service as audit
from app.auth.dependencies import require_role
from app.auth.models import Role, User
from app.blocking.models import BlockRequest, BlockStatus
from app.blocking.schemas import BlockDecision, BlockRequestCreate, BlockRequestOut, EvidenceBlockOut
from app.core.database import get_db
from app.investigation.models import LinkStatus
from app.investigation.router import STAFF_ROLES, _load_case
from app.notifications.models import Notification
from app.reports.models import Indicator

router = APIRouter(prefix="/api/blocking", tags=["blocking"])

# Who a blocking request is sent to, by type of evidence
AUTHORITIES = {
    "url": "Telecommunications Regulatory Authority (TRA)",
    "domain": "Telecommunications Regulatory Authority (TRA)",
    "phone": "Telecom operator (through the TRA)",
    "iban": "The account's bank (through the Central Bank of Bahrain)",
    "email": "Email service provider",
}
TYPE_ORDER = ["url", "domain", "phone", "iban", "email"]


def _name(user: User | None) -> str | None:
    return f"{user.first_name} {user.last_name}" if user else None


def _request_out(block: BlockRequest) -> dict:
    return {
        "id": block.id,
        "status": block.status,
        "authority": block.authority,
        "reason": block.reason,
        "requested_by_id": block.requested_by,
        "requested_by_name": _name(block.requester),
        "requested_at": block.requested_at,
        "decided_by_name": _name(block.decider),
        "decided_at": block.decided_at,
        "decision_note": block.decision_note,
    }


def _case_indicators(case) -> tuple[dict, Counter]:
    """The evidence in the case's active reports, and how many reports contain each one."""
    indicators, counts = {}, Counter()
    for link in case.links:
        if link.review_status == LinkStatus.rejected:
            continue
        for indicator in link.report.indicators:
            indicators[indicator.id] = indicator
            counts[indicator.id] += 1
    return indicators, counts


def _notify(db: Session, user_ids, title: str, link: str) -> None:
    for user_id in user_ids:
        db.add(Notification(user_id=user_id, kind="block", title=title, link=link))
    db.commit()


@router.get("/cases/{case_id}", response_model=list[EvidenceBlockOut])
def case_evidence(
    case_id: uuid.UUID,
    current_user: User = Depends(require_role(*STAFF_ROLES)),
    db: Session = Depends(get_db),
):
    case = _load_case(db, case_id)
    indicators, counts = _case_indicators(case)

    # Newest request first, so the first one we see for each piece of evidence is the latest
    requests = db.scalars(
        select(BlockRequest)
        .where(BlockRequest.indicator_id.in_(list(indicators)))
        .order_by(BlockRequest.requested_at.desc())
    ).all()
    latest = {}
    for block in requests:
        latest.setdefault(block.indicator_id, block)

    items = sorted(
        indicators.values(),
        key=lambda ind: (-counts[ind.id], TYPE_ORDER.index(ind.type.value)),
    )
    return [
        {
            "indicator_id": ind.id,
            "type": ind.type,
            "value": ind.value,
            "reports": counts[ind.id],
            "authority": AUTHORITIES[ind.type.value],
            "request": _request_out(latest[ind.id]) if ind.id in latest else None,
        }
        for ind in items
    ]


@router.post("", response_model=BlockRequestOut, status_code=201)
def create_block_request(
    request: Request,
    data: BlockRequestCreate,
    current_user: User = Depends(require_role(*STAFF_ROLES)),
    db: Session = Depends(get_db),
):
    case = _load_case(db, data.case_id)
    indicators, _ = _case_indicators(case)
    indicator: Indicator | None = indicators.get(data.indicator_id)
    if indicator is None:
        raise HTTPException(status_code=404, detail="This evidence is not part of the case.")

    # Only one open request per piece of evidence, even across different cases
    existing = db.scalar(
        select(BlockRequest).where(
            BlockRequest.indicator_id == indicator.id,
            BlockRequest.status.in_([BlockStatus.pending, BlockStatus.approved]),
        )
    )
    if existing:
        raise HTTPException(status_code=409, detail="A blocking request for this evidence already exists.")

    block = BlockRequest(
        case_id=case.id,
        indicator_id=indicator.id,
        authority=AUTHORITIES[indicator.type.value],
        reason=data.reason.strip(),
        requested_by=current_user.id,
    )
    db.add(block)
    db.commit()
    db.refresh(block)

    audit.record(db, audit.BLOCK_REQUESTED, request, user=current_user, target_type="block_request",
                 target_id=block.id, details={"type": indicator.type.value, "value": indicator.value, "case": case.title})

    # Tell the other admins there is something to review
    admin_ids = db.scalars(
        select(User.id).where(User.role == Role.admin, User.is_active.is_(True), User.id != current_user.id)
    ).all()
    _notify(db, admin_ids, f"Blocking request waiting: {indicator.value}", f"/investigations/{case.id}")
    return _request_out(block)


def _decide(db: Session, request: Request, block_id: uuid.UUID, admin: User,
            status: BlockStatus, data: BlockDecision) -> dict:
    block = db.get(BlockRequest, block_id)
    if block is None:
        raise HTTPException(status_code=404, detail="Blocking request not found.")
    if block.status != BlockStatus.pending:
        raise HTTPException(status_code=409, detail="This request has already been decided.")
    if block.requested_by == admin.id:
        # Four-eyes principle: a second person must review every blocking request
        raise HTTPException(status_code=403, detail="You cannot decide on your own request.")

    block.status = status
    block.decided_by = admin.id
    block.decided_at = datetime.now(timezone.utc)
    block.decision_note = data.note.strip() if data.note else None
    db.commit()
    db.refresh(block)

    action = audit.BLOCK_APPROVED if status == BlockStatus.approved else audit.BLOCK_REJECTED
    audit.record(db, action, request, user=admin, target_type="block_request", target_id=block.id,
                 details={"type": block.indicator.type.value, "value": block.indicator.value})

    _notify(db, [block.requested_by], f"Blocking request {status.value}: {block.indicator.value}",
            f"/investigations/{block.case_id}")
    return _request_out(block)


@router.post("/{block_id}/approve", response_model=BlockRequestOut)
def approve_block_request(
    request: Request,
    block_id: uuid.UUID,
    data: BlockDecision,
    current_user: User = Depends(require_role(Role.admin)),
    db: Session = Depends(get_db),
):
    return _decide(db, request, block_id, current_user, BlockStatus.approved, data)


@router.post("/{block_id}/reject", response_model=BlockRequestOut)
def reject_block_request(
    request: Request,
    block_id: uuid.UUID,
    data: BlockDecision,
    current_user: User = Depends(require_role(Role.admin)),
    db: Session = Depends(get_db),
):
    return _decide(db, request, block_id, current_user, BlockStatus.rejected, data)