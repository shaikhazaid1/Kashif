from datetime import datetime, timedelta, timezone
from html import escape

from weasyprint import HTML

from app.auth.models import User
from app.investigation.models import Case, CaseSummary, LinkStatus
from app.investigation.summary import SOURCE_NAMES

BAHRAIN_TIME = timezone(timedelta(hours=3))
REVIEW_NAMES = {"suggested": "Awaiting review", "approved": "Confirmed"}

STYLE = """
@page {
  size: A4;
  margin: 22mm 18mm;
  @top-left { content: "Kashif - Case report"; font-size: 9pt; color: #555; }
  @top-right { content: "CONFIDENTIAL"; font-size: 9pt; font-weight: bold; color: #b42318; }
  @bottom-right { content: "Page " counter(page) " of " counter(pages); font-size: 9pt; color: #555; }
}
body { font-family: "DejaVu Sans", sans-serif; font-size: 10pt; color: #111; line-height: 1.5; }
h1 { font-size: 18pt; margin: 0 0 4mm; }
h2 { font-size: 12pt; margin: 8mm 0 3mm; border-bottom: 1px solid #ccc; padding-bottom: 1mm; }
.meta { width: 100%; border-collapse: collapse; }
.meta td { padding: 1.5mm 0; vertical-align: top; }
.meta td:first-child { width: 48mm; color: #555; white-space: nowrap; }
.summary { white-space: pre-wrap; border: 1px solid #ddd; border-radius: 2mm; padding: 4mm; }
table.reports { width: 100%; border-collapse: collapse; font-size: 9pt; }
table.reports th, table.reports td { border-bottom: 1px solid #ddd; padding: 2mm 1.5mm; text-align: left; }
table.reports th { background: #f2f2f2; }
.hash { font-family: "DejaVu Sans Mono", monospace; font-size: 8pt; word-break: break-all; }
.note { font-size: 8.5pt; color: #555; }
.verification { break-inside: avoid; }
"""


def _block_fetch(url, *args, **kwargs):
    # The report contains text written by victims and scammers. It must never make the server
    # load anything from a URL (no SSRF, no tracking images).
    raise ValueError("External resources are not allowed in case reports.")


def _time(value: datetime) -> str:
    return value.astimezone(BAHRAIN_TIME).strftime("%d %b %Y, %H:%M")


def render_case_pdf(case: Case, summary: CaseSummary, exported_by: User) -> bytes:
    links = [link for link in case.links if link.review_status != LinkStatus.rejected]
    approver = summary.approver

    # escape() on every value: report text must be shown as text, never run as HTML
    rows = "".join(
        f"<tr>"
        f"<td>{escape(str(link.report.id)[:8].upper())}</td>"
        f"<td>{escape(SOURCE_NAMES.get(link.report.source.value, link.report.source.value))}</td>"
        f"<td>{escape(_time(link.report.created_at))}</td>"
        f"<td>{link.report.amount_lost:,.3f} BD</td>"
        f"<td>{escape(REVIEW_NAMES.get(link.review_status.value, link.review_status.value))}</td>"
        f"</tr>"
        for link in sorted(links, key=lambda link: link.report.created_at)
    )

    html = f"""<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><style>{STYLE}</style></head>
<body>
  <h1>{escape(case.title)}</h1>
  <table class="meta">
    <tr><td>Case reference</td><td>{escape(str(case.id)[:8].upper())}</td></tr>
    <tr><td>Case status</td><td>{escape(case.status.value.capitalize())}</td></tr>
    <tr><td>Summary approved by</td><td>{escape(f"{approver.first_name} {approver.last_name}")}</td></tr>
    <tr><td>Approved on</td><td>{escape(_time(summary.approved_at))}</td></tr>
    <tr><td>Exported by</td><td>{escape(f"{exported_by.first_name} {exported_by.last_name}")}</td></tr>
    <tr><td>Exported on</td><td>{escape(_time(datetime.now(timezone.utc)))}</td></tr>
  </table>

  <h2>Summary</h2>
  <div class="summary" dir="auto">{escape(summary.text)}</div>

  <h2>Linked reports</h2>
  <table class="reports">
    <thead><tr><th>Reference</th><th>Channel</th><th>Received</th><th>Amount lost</th><th>Review</th></tr></thead>
    <tbody>{rows}</tbody>
  </table>

  <!-- Kept together: if it does not fit, the whole section moves to the next page -->
  <div class="verification">
    <h2>Verification</h2>
    <p class="note">SHA-256 fingerprint of the approved summary. Any change to the summary after approval
    produces a different value.</p>
    <p class="hash">{escape(summary.sha256_hash)}</p>
  </div>
</body></html>"""

    return HTML(string=html, url_fetcher=_block_fetch).write_pdf()