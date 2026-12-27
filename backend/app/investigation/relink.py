"""Link all existing reports again, in the order they were submitted.
Development only: it deletes every case first.
Run with: docker exec kashif-backend python -m app.investigation.relink"""
from sqlalchemy import delete, select
from sqlalchemy.orm import selectinload

import app.auth.models  # noqa: F401  (registers the User table)
from app.core.database import SessionLocal
from app.investigation.models import Case, CaseReport
from app.investigation.service import link_new_report
from app.reports.models import Report

with SessionLocal() as db:
    db.execute(delete(CaseReport))
    db.execute(delete(Case))
    db.commit()

    reports = db.scalars(
        select(Report).options(selectinload(Report.indicators)).order_by(Report.created_at)
    ).all()

    for report in reports:
        case = link_new_report(db, report)
        ref = str(report.id)[:8].upper()
        print(f"{ref}  ->  {case.title if case else 'no related reports'}")

    print()
    for case in db.scalars(select(Case)).all():
        print(f"CASE  {case.title}")
        for link in case.links:
            shared = ", ".join(s["value"] for s in link.shared)
            print(f"   {str(link.report_id)[:8].upper()}  confidence {link.confidence:.2f}"
                  f"  text {link.text_similarity:.2f}  [{link.review_status.value}]  shared: {shared}")