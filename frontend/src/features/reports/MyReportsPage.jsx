import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import Drawer from '../../components/Drawer.jsx'
import { listMyReports } from './reportsApi.js'
import { SOURCE_LABELS, formatAmount, formatDate, shortRef } from './reportLabels.js'
import StatusBadge from './components/StatusBadge.jsx'
import ReportDetails from './components/ReportDetails.jsx'
import './reports.css'

function MyReportsPage() {
  const [reports, setReports] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState('')
  const [selectedId, setSelectedId] = useState(null)

  const selected = reports.find((report) => report.id === selectedId) ?? null

  useEffect(() => {
    listMyReports()
      .then(setReports)
      .catch((err) => setError(err.message))
      .finally(() => setIsLoading(false))
  }, [])

  return (
    <div className="reports-page">
      <div className="reports-page__header">
        <div>
          <h1 className="reports-page__title">My reports</h1>
          <p className="reports-page__subtitle">Follow the progress of the reports you submitted.</p>
        </div>
        <Link to="/reports/new" className="btn btn--primary">+ Report fraud</Link>
      </div>

      {error && (
        <div className="alert alert--error" role="alert">
          {error}
        </div>
      )}

      {isLoading ? (
        <p className="page-status" role="status">Loading your reports…</p>
      ) : reports.length === 0 ? (
        <div className="report-card report-empty">
          <p>You have not submitted any reports yet.</p>
          <Link to="/reports/new" className="btn btn--secondary">Report fraud</Link>
        </div>
      ) : (
        <div className="table-wrapper">
          <table className="table">
            <thead>
              <tr>
                <th scope="col">Reference</th>
                <th scope="col">Received through</th>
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
                  <td>{SOURCE_LABELS[report.source]}</td>
                  <td>{formatAmount(report.amount_lost)}</td>
                  <td><StatusBadge status={report.status} /></td>
                  <td>{formatDate(report.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Drawer isOpen={Boolean(selected)} title="Report details" onClose={() => setSelectedId(null)}>
        {selected && <ReportDetails report={selected} />}
      </Drawer>
    </div>
  )
}

export default MyReportsPage