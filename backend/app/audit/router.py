from fastapi import APIRouter, Depends, Query
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.audit.models import AuditLog
from app.audit.schemas import AuditLogOut
from app.auth.dependencies import require_role
from app.auth.models import Role, User
from app.core.database import get_db

router = APIRouter(prefix="/api/admin/audit-logs", tags=["audit"])

# FR-19: only admins can read the audit log. There are no endpoints to change or delete it.


@router.get("", response_model=list[AuditLogOut])
def list_audit_logs(
    action: str | None = None,
    limit: int = Query(default=200, ge=1, le=500),
    admin: User = Depends(require_role(Role.admin)),
    db: Session = Depends(get_db),
):
    query = select(AuditLog).order_by(AuditLog.created_at.desc()).limit(limit)
    if action:
        query = query.where(AuditLog.action == action)
    return db.scalars(query).all()