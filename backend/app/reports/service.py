from sqlalchemy import select
from sqlalchemy.orm import Session

from app.auth.models import User
from app.investigation.service import link_new_report
from app.notifications.service import notify_new_report
from app.reports.extraction import extract_indicators
from app.reports.integrity import fingerprint
from app.reports.models import Indicator, Report
from app.reports.schemas import ReportCreate, StaffReportCreate


def _get_or_create_indicator(db: Session, kind, value: str) -> Indicator:
    """The same evidence is stored only once, so reports that share it are connected."""
    indicator = db.scalar(select(Indicator).where(Indicator.type == kind, Indicator.value == value))
    if indicator is None:
        indicator = Indicator(type=kind, value=value)
        db.add(indicator)
    return indicator


def create_report(db: Session, submitter: User, data: ReportCreate) -> Report:
    report = Report(
        submitted_by=submitter.id,
        source=data.source,
        message_text=data.message_text.strip(),
        amount_lost=data.amount_lost,
        scammer_contact=data.scammer_contact,
        incident_date=data.incident_date,
    )
    if isinstance(data, StaffReportCreate):
        report.victim_name = data.victim_name.strip()
        report.victim_phone = f"+973{data.victim_phone}"

    db.add(report)
    db.flush()          # sends the INSERT, so the database fills in created_at
    db.refresh(report)  # reads created_at back, because the fingerprint includes it

    # FR-10: look for evidence in the message and in the scammer's contact details
    searchable_text = report.message_text
    if report.scammer_contact:
        searchable_text += "\n" + report.scammer_contact

    # dict.fromkeys removes duplicates if the same number is in both places
    found = dict.fromkeys(extract_indicators(searchable_text))
    report.indicators = [_get_or_create_indicator(db, kind, value) for kind, value in found]

    # SR-08: fingerprint the report so any later change can be detected
    report.sha256_hash = fingerprint(report)

    db.commit()  # one commit: the report, its evidence and its fingerprint are saved together
    db.refresh(report)

    # FR-11: check straight away whether this report belongs to a campaign
    link_new_report(db, report)
    db.refresh(report)

    # FR-14: tell the staff (after linking, so the message can name the case)
    notify_new_report(db, report)
    return report