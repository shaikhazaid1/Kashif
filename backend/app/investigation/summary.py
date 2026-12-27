import hashlib
import hmac
import json
from collections import Counter
from datetime import timedelta, timezone
from decimal import Decimal

from app.investigation.models import Case, CaseSummary, LinkStatus

BAHRAIN_TIME = timezone(timedelta(hours=3))

SOURCE_NAMES = {
    "sms": "SMS", "whatsapp": "WhatsApp", "email": "Email",
    "website": "Website", "phone_call": "Phone call", "other": "Other",
}
EVIDENCE_NAMES = {
    "url": "Link", "domain": "Domain", "phone": "Phone",
    "iban": "Bank account (IBAN)", "email": "Email",
}


def _day(value) -> str:
    return value.astimezone(BAHRAIN_TIME).strftime("%d %b %Y")


def build_draft(case: Case) -> str:
    """FR-15: writes a first draft from the case data. A fixed template, so it never invents facts."""
    links = [link for link in case.links if link.review_status != LinkStatus.rejected]
    reports = [link.report for link in links]
    if not reports:
        return f"Case: {case.title}\n\nNo reports are currently linked to this case."

    victims = {report.victim_phone or str(report.submitted_by) for report in reports}
    total = sum((report.amount_lost for report in reports), Decimal("0"))
    first = min(report.created_at for report in reports)
    last = max(report.created_at for report in reports)
    confirmed = sum(link.review_status == LinkStatus.approved for link in links)
    channels = Counter(report.source.value for report in reports)

    # Evidence that appears in two or more reports is what ties the campaign together
    evidence = Counter(
        (indicator.type.value, indicator.value) for report in reports for indicator in report.indicators
    )
    shared = [(item, count) for item, count in evidence.most_common() if count >= 2][:8]

    lines = [
        f"Case: {case.title}",
        "",
        f"Between {_day(first)} and {_day(last)}, {len(reports)} report(s) from {len(victims)} "
        f"victim(s) were linked to this campaign. Reported losses total {total:,.3f} BD.",
        "",
        "Channels used: " + ", ".join(
            f"{SOURCE_NAMES.get(source, source)} ({count})" for source, count in channels.most_common()
        ) + ".",
        "",
    ]
    if shared:
        lines.append("Evidence shared between reports:")
        lines += [
            f"- {EVIDENCE_NAMES.get(kind, kind)}: {value} (in {count} reports)"
            for (kind, value), count in shared
        ]
    else:
        lines.append("No evidence appears in more than one report.")

    lines += [
        "",
        f"Review: {confirmed} of {len(reports)} report(s) confirmed by an investigator.",
        "",
        "Investigator notes:",
        "",
    ]
    return "\n".join(lines)


def summary_fingerprint(summary: CaseSummary) -> str:
    payload = json.dumps({
        "case_id": str(summary.case_id),
        "text": summary.text,
        "approved_by": str(summary.approved_by),
        "approved_at": summary.approved_at.astimezone(timezone.utc).isoformat(),
    }, sort_keys=True)
    return hashlib.sha256(payload.encode("utf-8")).hexdigest()


def summary_is_intact(summary: CaseSummary) -> bool:
    if not summary.sha256_hash or summary.approved_at is None:
        return False
    return hmac.compare_digest(summary.sha256_hash, summary_fingerprint(summary))