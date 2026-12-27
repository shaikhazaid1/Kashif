import uuid

from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.auth.models import Role, User
from app.investigation.models import CaseReport
from app.notifications.models import Notification
from app.reports.models import Report

STAFF_ROLES = (Role.employee, Role.admin)


def notify_staff(db: Session, kind: str, title: str, link: str, exclude_user_id: uuid.UUID | None = None) -> None:
    """Creates the same notification for every active employee and admin."""
    staff_ids = db.scalars(
        select(User.id).where(User.role.in_(STAFF_ROLES), User.is_active.is_(True))
    ).all()
    for user_id in staff_ids:
        if user_id != exclude_user_id:  # no need to tell someone about their own action
            db.add(Notification(user_id=user_id, kind=kind, title=title, link=link))
    db.commit()


def notify_new_report(db: Session, report: Report) -> None:
    """Called after a report is saved and linked. Sends one notification, not two."""
    short_id = str(report.id)[:8].upper()
    link = db.scalar(
        select(CaseReport).options(selectinload(CaseReport.case)).where(CaseReport.report_id == report.id)
    )

    if link is None:
        notify_staff(db, "report.new", f"New report {short_id} via {report.source.value}",
                     "/staff/reports", exclude_user_id=report.submitted_by)
    elif link.case.created_at >= report.created_at:
        # The case was created after this report, so this report opened a new campaign
        notify_staff(db, "case.new", f"New campaign detected: {link.case.title}",
                     f"/investigations/{link.case_id}", exclude_user_id=report.submitted_by)
    else:
        notify_staff(db, "case.report_added", f"New report {short_id} linked to {link.case.title}",
                     f"/investigations/{link.case_id}", exclude_user_id=report.submitted_by)