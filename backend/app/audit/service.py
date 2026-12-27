from fastapi import Request
from sqlalchemy.orm import Session

from app.audit.models import AuditLog

# Action names, kept in one place so they are always written the same way
LOGIN_SUCCESS = "login.success"
LOGIN_FAILED = "login.failed"
MFA_FAILED = "mfa.failed"
PASSWORD_CHANGED = "password.changed"
PROFILE_UPDATED = "profile.updated"
STAFF_CREATED = "staff.created"
STAFF_DEACTIVATED = "staff.deactivated"
STAFF_ACTIVATED = "staff.activated"
STAFF_MFA_RESET = "staff.mfa_reset"
REPORT_STATUS_CHANGED = "report.status_changed"
CASE_LINK_APPROVED = "case.link_approved"
CASE_LINK_REJECTED = "case.link_rejected"
CASE_STATUS_CHANGED = "case.status_changed"
REPORT_SUBMITTED = "report.submitted"
CASE_SUMMARY_APPROVED = "case.summary_approved"
CASE_REPORT_EXPORTED = "case.report_exported"
BLOCK_REQUESTED = "block.requested"
BLOCK_APPROVED = "block.approved"
BLOCK_REJECTED = "block.rejected"


def record(
    db: Session,
    action: str,
    request: Request | None = None,
    user=None,
    actor_email: str | None = None,
    target_type: str | None = None,
    target_id=None,
    details: dict | None = None,
) -> None:
    """Write one audit entry. Called right after the action it describes."""
    db.add(AuditLog(
        user_id=user.id if user else None,
        actor_email=user.email if user else actor_email,
        action=action,
        target_type=target_type,
        target_id=str(target_id) if target_id else None,
        details=details or {},
        ip_address=request.client.host if request and request.client else None,
    ))
    db.commit()