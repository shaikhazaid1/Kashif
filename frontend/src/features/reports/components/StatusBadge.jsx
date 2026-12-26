import { STATUS } from '../reportLabels.js'

function StatusBadge({ status }) {
  const { label, badge } = STATUS[status]
  return <span className={`badge ${badge}`}>{label}</span>
}

export default StatusBadge