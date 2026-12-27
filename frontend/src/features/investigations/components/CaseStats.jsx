import { formatAmount, formatDate } from '../../reports/reportLabels.js'

function CaseStats({ caseData }) {
  const period =
    caseData.first_report_at && caseData.last_report_at
      ? formatDate(caseData.first_report_at) === formatDate(caseData.last_report_at)
        ? formatDate(caseData.first_report_at)
        : `${formatDate(caseData.first_report_at)} – ${formatDate(caseData.last_report_at)}`
      : '—'

  const stats = [
    { label: 'Linked reports', value: caseData.reports_total, note: `${caseData.reports_approved} confirmed` },
    { label: 'Victims', value: caseData.victims, note: 'Different people' },
    { label: 'Total losses', value: formatAmount(caseData.total_lost), note: 'Reported by victims' },
    { label: 'Period', value: period, note: 'First to last report' },
  ]

  return (
    <dl className="case-stats">
      {stats.map((stat) => (
        <div key={stat.label} className="case-stats__item">
          <dt className="case-stats__label">{stat.label}</dt>
          <dd className="case-stats__value">{stat.value}</dd>
          <dd className="case-stats__note">{stat.note}</dd>
        </div>
      ))}
    </dl>
  )
}

export default CaseStats