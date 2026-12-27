import uuid

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import func, select, update
from sqlalchemy.orm import Session

from app.auth.dependencies import require_role
from app.auth.models import Role, User
from app.core.database import get_db
from app.notifications.models import Notification
from app.notifications.schemas import NotificationList

router = APIRouter(prefix="/api/notifications", tags=["notifications"])

STAFF_ROLES = (Role.employee, Role.admin)


def _list(db: Session, user: User) -> dict:
    items = db.scalars(
        select(Notification).where(Notification.user_id == user.id)
        .order_by(Notification.created_at.desc()).limit(20)
    ).all()
    unread = db.scalar(
        select(func.count()).select_from(Notification)
        .where(Notification.user_id == user.id, Notification.is_read.is_(False))
    )
    return {"unread": unread, "items": items}


@router.get("", response_model=NotificationList)
def list_notifications(
    current_user: User = Depends(require_role(*STAFF_ROLES)),
    db: Session = Depends(get_db),
):
    return _list(db, current_user)


@router.post("/read-all", response_model=NotificationList)
def mark_all_read(
    current_user: User = Depends(require_role(*STAFF_ROLES)),
    db: Session = Depends(get_db),
):
    db.execute(update(Notification).where(Notification.user_id == current_user.id).values(is_read=True))
    db.commit()
    return _list(db, current_user)


@router.post("/{notification_id}/read", response_model=NotificationList)
def mark_read(
    notification_id: uuid.UUID,
    current_user: User = Depends(require_role(*STAFF_ROLES)),
    db: Session = Depends(get_db),
):
    notification = db.get(Notification, notification_id)
    # Someone else's notification looks the same as a missing one (no IDOR)
    if notification is None or notification.user_id != current_user.id:
        raise HTTPException(status_code=404, detail="Notification not found.")
    notification.is_read = True
    db.commit()
    return _list(db, current_user)