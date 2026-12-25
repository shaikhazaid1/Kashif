import hashlib
import hmac
import json

from app.reports.models import Report

def fingerprint(report: Report) -> str:
    payload = json.dumps({
        "id": str(report.id),
        "message_text": report.message_text,
        "amount_lost": str(report.amount_lost),
        "created_at": report.created_at.isoformat(),
    }, sort_keys=True)
    return hashlib.sha256(payload.encode("utf-8")).hexdigest()


def verify_integrity(report: Report) -> bool:
    return hmac.compare_digest(report.sha256_hash, fingerprint(report))



