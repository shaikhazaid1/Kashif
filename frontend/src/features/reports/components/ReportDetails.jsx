import EvidenceList from './EvidenceList.jsx'
import StatusBadge from './StatusBadge.jsx'
import { SOURCE_LABELS, formatAmount, formatDate, shortRef } from '../reportLabels.js'

// "2026-12-20" → "20 Dec 2026" (a date only, no time)
function formatDay(value) {
  return new Date(`${value}T00:00:00`).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

function ReportDetails({ report }) {
  const rows = [
    ['Reference', <span className="report-ref">{shortRef(report.id)}</span>],
    ['Status', <StatusBadge status={report.status} />],
    ['Received through', SOURCE_LABELS[report.source]],
    ['Amount lost', formatAmount(report.amount_lost)],
  ]
  // Shown only when they were filled in
  if (report.scammer_contact) {
    // Plain text, never a clickable link (it may be malicious)
    rows.push(["Scammer's contact", <span className="report-message" dir="auto">{report.scammer_contact}</span>])
  }
  if (report.incident_date) {
    rows.push(['Happened on', formatDay(report.incident_date)])
  }
  rows.push(['Submitted', formatDate(report.created_at)])
  rows.push(['Last updated', formatDate(report.updated_at)])

  return (
    <div className="report-details">
      <dl className="report-info">
        {rows.map(([label, value]) => (
          <div key={label} className="report-info__row">
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>

      <h3 className="report-details__heading">{report.source === 'phone_call' ? 'What the caller said' : 'Message'}</h3>
      {/* dir="auto" shows Arabic messages right-to-left automatically */}
      <p className="report-message" dir="auto">{report.message_text}</p>

      <h3 className="report-details__heading">Evidence found</h3>
      <EvidenceList indicators={report.indicators} />
    </div>
  )
}

export default ReportDetails