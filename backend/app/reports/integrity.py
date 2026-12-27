import hashlib
import hmac
import json

from app.reports.models import Report


def fingerprint(report: Report) -> str:
    data = {
        "id": str(report.id),
        "message_text": report.message_text,
        "amount_lost": str(report.amount_lost),
        "created_at": report.created_at.isoformat(),
    }
    # Added later: included only when filled, so older reports keep the same fingerprint
    if report.scammer_contact is not None:
        data["scammer_contact"] = report.scammer_contact
    if report.incident_date is not None:
        data["incident_date"] = report.incident_date.isoformat()

    payload = json.dumps(data, sort_keys=True)
    return hashlib.sha256(payload.encode("utf-8")).hexdigest()


def verify_integrity(report: Report) -> bool:
    """SR-08: True only if the stored fingerprint matches the report as it is now."""
    if not report.sha256_hash:
        # No fingerprint means we cannot prove the report was not changed, so it fails the check
        return False
    return hmac.compare_digest(report.sha256_hash, fingerprint(report))