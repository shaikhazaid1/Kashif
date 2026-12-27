from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.investigation.linking import score_candidates
from app.investigation.models import Case, CaseReport, LinkStatus
from app.reports.models import IndicatorType, Report, report_indicators

# Which shared evidence makes the best case title
TITLE_PRIORITY = [IndicatorType.domain, IndicatorType.phone, IndicatorType.iban, IndicatorType.email, IndicatorType.url]


def _active_case_of(db: Session, report_id) -> Case | None:
    """The case a report already belongs to (ignoring links an employee rejected)."""
    link = db.scalar(
        select(CaseReport)
        .where(CaseReport.report_id == report_id, CaseReport.review_status != LinkStatus.rejected)
        .limit(1)
    )
    return link.case if link else None


def _case_title(shared) -> str:
    best = min(shared, key=lambda indicator: TITLE_PRIORITY.index(indicator.type))
    return f"Campaign: {best.value}"


def _add_to_case(db: Session, case: Case, report: Report, suggestion: dict) -> None:
    db.add(CaseReport(
        case=case,
        report_id=report.id,
        confidence=suggestion["confidence"],
        text_similarity=suggestion["text_similarity"],
        shared=[{"type": i.type.value, "value": i.value} for i in suggestion["shared"]],
    ))


def link_new_report(db: Session, report: Report) -> Case | None:
    """FR-11: find earlier reports that share evidence with this one and group them into a case.
    Every link starts as "suggested" until an employee approves or rejects it (FR-12)."""
    indicator_ids = [indicator.id for indicator in report.indicators]
    if not indicator_ids:
        return None

    # Only reports that share at least one piece of evidence are compared
    candidates = db.scalars(
        select(Report)
        .join(report_indicators, report_indicators.c.report_id == Report.id)
        .where(report_indicators.c.indicator_id.in_(indicator_ids), Report.id != report.id)
        .options(selectinload(Report.indicators))
        .distinct()
    ).all()

    suggestions = score_candidates(report, candidates)
    if not suggestions:
        return None

    # Join an existing case if a related report is already in one, otherwise start a new case
    case = next((c for c in (_active_case_of(db, s["report"].id) for s in suggestions) if c), None)
    if case is None:
        case = Case(title=_case_title(suggestions[0]["shared"]))
        db.add(case)

    already_in_case = {link.report_id for link in case.links}
    for suggestion in suggestions:
        related = suggestion["report"]
        if related.id not in already_in_case and _active_case_of(db, related.id) is None:
            _add_to_case(db, case, related, suggestion)   # bring the related report into the case
            already_in_case.add(related.id)

    if report.id not in already_in_case:
        _add_to_case(db, case, report, suggestions[0])     # the new report, with its strongest link

    db.commit()
    return case