import { INDICATOR_LABELS, SOURCE_LABELS, formatAmount, formatDate, shortRef } from '../../reports/reportLabels.js'
import { LINK_STATUS, formatPercent } from '../caseLabels.js'

function reporterName(report) {
  if (report.victim_name) return `${report.victim_name} (victim)`
  return `${report.submitter.first_name} ${report.submitter.last_name}`
}

function CaseLinkCard({ link, onApprove, onReject, isBusy }) {
  const { report } = link
  const status = LINK_STATUS[link.review_status]

  return (
    <article className={`case-link case-link--${link.review_status}`}>
      <header className="case-link__header">
        <div>
          <p className="case-link__title">
            <span className="case-link__ref">{shortRef(report.id)}</span> · {reporterName(report)}
          </p>
          <p className="case-link__meta">
            {SOURCE_LABELS[report.source]} · {formatAmount(report.amount_lost)} · {formatDate(report.created_at)}
          </p>
        </div>
        <span className={`badge ${status.badge}`}>{status.label}</span>
      </header>

      <div className="case-link__confidence">
        <span className="case-link__confidence-label">Confidence {formatPercent(link.confidence)}</span>
        <div
          className="case-link__meter"
          role="meter"
          aria-label="Link confidence"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(link.confidence * 100)}
        >
          <div className="case-link__meter-fill" style={{ width: formatPercent(link.confidence) }} />
        </div>
      </div>

      {/* Why the system linked this report: explainable results */}
      <div className="case-link__why">
        <p className="case-link__why-title">Why it was linked</p>
        <ul className="case-link__shared">
          {link.shared.map((item) => (
            <li key={`${item.type}:${item.value}`} className="case-link__chip">
              <span className="case-link__chip-type">{INDICATOR_LABELS[item.type]}</span>
              <span className="case-link__chip-value">{item.value}</span>
            </li>
          ))}
        </ul>
        <p className="case-link__similarity">
          Message similarity: {formatPercent(link.text_similarity)}
        </p>
      </div>

      <p className="case-link__message" dir="auto">{report.message_text}</p>

      <footer className="case-link__actions">
        {link.review_status !== 'approved' && (
          <button type="button" className="btn btn--primary" onClick={onApprove} disabled={isBusy}>
            {link.review_status === 'rejected' ? 'Add back to case' : 'Confirm link'}
          </button>
        )}
        {link.review_status !== 'rejected' && (
          <button type="button" className="btn btn--secondary" onClick={onReject} disabled={isBusy}>
            {link.review_status === 'approved' ? 'Remove from case' : 'Not related'}
          </button>
        )}
      </footer>
    </article>
  )
}

export default CaseLinkCard