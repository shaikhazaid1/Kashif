import { INDICATOR_LABELS } from '../reportLabels.js'

const ORDER = ['url', 'domain', 'phone', 'iban', 'email']

function EvidenceList({ indicators }) {
  if (indicators.length === 0) {
    return (
      <p className="evidence-empty">
        No links, phone numbers or bank accounts were found in this message.
      </p>
    )
  }

  const sorted = [...indicators].sort((a, b) => ORDER.indexOf(a.type) - ORDER.indexOf(b.type))

  return (
    <ul className="evidence-list">
      {sorted.map((indicator) => (
        <li key={`${indicator.type}:${indicator.value}`} className="evidence-list__item">
          <span className="evidence-list__type">{INDICATOR_LABELS[indicator.type]}</span>
          {/* Plain text, never a clickable link */}
          <span className="evidence-list__value">{indicator.value}</span>
        </li>
      ))}
    </ul>
  )
}

export default EvidenceList