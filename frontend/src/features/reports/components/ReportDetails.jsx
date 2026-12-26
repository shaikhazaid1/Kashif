import EvidenceList from './EvidenceList.jsx'
import StatusBadge from './StatusBadge.jsx'
import { SOURCE_LABELS, formatAmount, formatDate, shortRef } from '../reportLabels.js'

function ReportDetails({ report }) {
  const rows = [
    ['Reference', <span className="report-ref">{shortRef(report.id)}</span>],
    ['Status', <StatusBadge status={report.status} />],
    ['Received through', SOURCE_LABELS[report.source]],
    ['Amount lost', formatAmount(report.amount_lost)],
    ['Submitted', formatDate(report.created_at)],
    ['Last updated', formatDate(report.updated_at)],
  ]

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

      <h3 className="report-details__heading">Message</h3>
      {/* dir="auto" shows Arabic messages right-to-left automatically */}
      <p className="report-message" dir="auto">{report.message_text}</p>

      <h3 className="report-details__heading">Evidence found</h3>
      <EvidenceList indicators={report.indicators} />
    </div>
  )
}

export default ReportDetails