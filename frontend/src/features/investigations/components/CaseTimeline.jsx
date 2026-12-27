import { SOURCE_LABELS, formatAmount, shortRef } from '../../reports/reportLabels.js'

function formatDateTime(value) {
  return new Date(value).toLocaleString('en-GB', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function CaseTimeline({ links }) {
  // Rejected reports are not part of the campaign
  const events = links
    .filter((link) => link.review_status !== 'rejected')
    .map((link) => link.report)
    .sort((a, b) => new Date(a.created_at) - new Date(b.created_at))

  let runningTotal = 0

  return (
    <ol className="timeline">
      {events.map((report, index) => {
        runningTotal += Number(report.amount_lost)
        return (
          <li key={report.id} className="timeline__item">
            <span className="timeline__dot" aria-hidden="true" />
            <div className="timeline__content">
              <p className="timeline__time">{formatDateTime(report.created_at)}</p>
              <p className="timeline__title">
                {index === 0 ? 'First report' : 'New report'} ·{' '}
                <span className="timeline__ref">{shortRef(report.id)}</span>
              </p>
              <p className="timeline__meta">
                {SOURCE_LABELS[report.source]} · lost {formatAmount(report.amount_lost)} · total so far{' '}
                {formatAmount(runningTotal)}
              </p>
            </div>
          </li>
        )
      })}
    </ol>
  )
}

export default CaseTimeline