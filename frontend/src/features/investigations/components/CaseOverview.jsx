import { INDICATOR_LABELS, SOURCE_LABELS } from '../../reports/reportLabels.js'

const MAX_EVIDENCE = 5

function CaseOverview({ links }) {
  // Rejected reports are not part of the campaign
  const active = links.filter((link) => link.review_status !== 'rejected')
  const total = active.length || 1

  // How many reports contain each piece of evidence
  const evidenceCounts = new Map()
  for (const link of active) {
    for (const item of link.shared) {
      const key = `${item.type}:${item.value}`
      const entry = evidenceCounts.get(key) ?? { ...item, count: 0 }
      entry.count += 1
      evidenceCounts.set(key, entry)
    }
  }
  const evidence = [...evidenceCounts.values()]
    .sort((a, b) => b.count - a.count)
    .slice(0, MAX_EVIDENCE)

  // How many reports came from each channel
  const channelCounts = {}
  for (const link of active) {
    channelCounts[link.report.source] = (channelCounts[link.report.source] ?? 0) + 1
  }
  const channels = Object.entries(channelCounts).sort((a, b) => b[1] - a[1])

  return (
    <div className="case-overview">
      <h3 className="case-overview__heading">Key evidence</h3>
      <ul className="case-bars">
        {evidence.map((item) => (
          <li key={`${item.type}:${item.value}`} className="case-bars__item">
            <div className="case-bars__label">
              <span className="case-bars__type">{INDICATOR_LABELS[item.type]}</span>
              <span className="case-bars__value">{item.value}</span>
              <span className="case-bars__count">{item.count}</span>
            </div>
            <div className="case-bars__track">
              <div className="case-bars__fill" style={{ width: `${(item.count / total) * 100}%` }} />
            </div>
          </li>
        ))}
      </ul>

      <h3 className="case-overview__heading">Channels used</h3>
      <ul className="case-bars">
        {channels.map(([source, count]) => (
          <li key={source} className="case-bars__item">
            <div className="case-bars__label">
              <span className="case-bars__value">{SOURCE_LABELS[source]}</span>
              <span className="case-bars__count">{count}</span>
            </div>
            <div className="case-bars__track">
              <div
                className="case-bars__fill case-bars__fill--channel"
                style={{ width: `${(count / total) * 100}%` }}
              />
            </div>
          </li>
        ))}
      </ul>
    </div>
  )
}

export default CaseOverview