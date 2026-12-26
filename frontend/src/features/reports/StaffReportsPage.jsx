import { useEffect, useState } from 'react'
import Drawer from '../../components/Drawer.jsx'
import Modal from '../../components/Modal.jsx'
import { listAllReports } from './reportsApi.js'
import { SOURCE_LABELS, formatAmount, formatDate, shortRef } from './reportLabels.js'
import StatusBadge from './components/StatusBadge.jsx'
import StaffReportPanel from './components/StaffReportPanel.jsx'
import VictimReportForm from './components/VictimReportForm.jsx'
import './reports.css'

const FILTERS = [
  ['', 'All'],
  ['new', 'Received'],
  ['under_review', 'Under review'],
  ['closed', 'Closed'],
]

function reportedBy(report) {
  if (report.victim_name) return report.victim_name
  return `${report.submitter.first_name} ${report.submitter.last_name}`
}

function StaffReportsPage() {
  const [reports, setReports] = useState([])
  const [filter, setFilter] = useState('')
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState('')
  const [selectedId, setSelectedId] = useState(null)
  const [isAddOpen, setIsAddOpen] = useState(false)

  useEffect(() => {
    listAllReports(filter)
      .then(setReports)
      .catch((err) => setError(err.message))
      .finally(() => setIsLoading(false))
  }, [filter])

  function changeFilter(value) {
    if (value === filter) return
    setIsLoading(true)
    setFilter(value)
  }

  function handleUpdated(updated) {
    setReports((current) =>
      current.map((report) => (report.id === updated.id ? { ...report, ...updated } : report))
    )
  }

  function handleCreated(report) {
    setReports((current) => [report, ...current])
    setIsAddOpen(false)
    setSelectedId(report.id)
  }

  return (
    <div className="reports-page">
      <div className="reports-page__header">
        <div>
          <h1 className="reports-page__title">Reports</h1>
          <p className="reports-page__subtitle">
            Review fraud reports, check their evidence and update their status.
          </p>
        </div>
        <button type="button" className="btn btn--primary" onClick={() => setIsAddOpen(true)}>
          + Add report for a victim
        </button>
      </div>

      <div className="report-filters" role="group" aria-label="Filter by status">
        {FILTERS.map(([value, label]) => (
          <button
            key={value || 'all'}
            type="button"
            className={`report-filters__item${filter === value ? ' report-filters__item--active' : ''}`}
            aria-pressed={filter === value}
            onClick={() => changeFilter(value)}
          >
            {label}
          </button>
        ))}
      </div>

      {error && <div className="alert alert--error" role="alert">{error}</div>}

      {isLoading ? (
        <p className="page-status" role="status">Loading reports…</p>
      ) : reports.length === 0 ? (
        <div className="report-card report-empty">
          <p>No reports found.</p>
        </div>
      ) : (
        <div className="table-wrapper">
          <table className="table">
            <thead>
              <tr>
                <th scope="col">Reference</th>
                <th scope="col">Reported by</th>
                <th scope="col">Received through</th>
                <th scope="col">Evidence</th>
                <th scope="col">Amount lost</th>
                <th scope="col">Status</th>
                <th scope="col">Submitted</th>
              </tr>
            </thead>
            <tbody>
              {reports.map((report) => (
                <tr
                  key={report.id}
                  className={`report-table__row${report.id === selectedId ? ' report-table__row--selected' : ''}`}
                  tabIndex={0}
                  onClick={() => setSelectedId(report.id)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') setSelectedId(report.id)
                  }}
                >
                  <td><span className="report-ref">{shortRef(report.id)}</span></td>
                  <td>
                    {reportedBy(report)}
                    {report.victim_name && <span className="badge badge--neutral report-table__tag">Victim</span>}
                  </td>
                  <td>{SOURCE_LABELS[report.source]}</td>
                  <td>{report.indicators.length}</td>
                  <td>{formatAmount(report.amount_lost)}</td>
                  <td><StatusBadge status={report.status} /></td>
                  <td>{formatDate(report.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Drawer isOpen={Boolean(selectedId)} title="Report" onClose={() => setSelectedId(null)}>
        {selectedId && (
          <StaffReportPanel key={selectedId} reportId={selectedId} onUpdated={handleUpdated} />
        )}
      </Drawer>

      <Modal isOpen={isAddOpen} title="Add report for a victim" onClose={() => setIsAddOpen(false)}>
        {isAddOpen && (
          <VictimReportForm onCreated={handleCreated} onCancel={() => setIsAddOpen(false)} />
        )}
      </Modal>
    </div>
  )
}

export default StaffReportsPage