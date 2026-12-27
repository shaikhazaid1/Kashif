import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router'
import { listCases } from './casesApi.js'
import { CASE_STATUS } from './caseLabels.js'
import { formatAmount, formatDate } from '../reports/reportLabels.js'
import './investigations.css'

function CasesPage() {
  const navigate = useNavigate()
  const [cases, setCases] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    listCases()
      .then(setCases)
      .catch((err) => setError(err.message))
      .finally(() => setIsLoading(false))
  }, [])

  function openCase(caseId) {
    navigate(`/investigations/${caseId}`)
  }

  return (
    <div className="cases-page">
      <div>
        <h1 className="cases-page__title">Investigations</h1>
        <p className="cases-page__subtitle">
          Reports that share evidence are grouped into cases automatically. Review each link before relying on it.
        </p>
      </div>

      {error && <div className="alert alert--error" role="alert">{error}</div>}

      {isLoading ? (
        <p className="page-status" role="status">Loading cases…</p>
      ) : cases.length === 0 ? (
        <div className="case-card case-empty">
          <p>No cases yet. Cases appear when two or more reports share evidence.</p>
        </div>
      ) : (
        <div className="table-wrapper">
          <table className="table">
            <thead>
              <tr>
                <th scope="col">Case</th>
                <th scope="col">Reports</th>
                <th scope="col">Victims</th>
                <th scope="col">Total losses</th>
                <th scope="col">Status</th>
                <th scope="col">Last report</th>
              </tr>
            </thead>
            <tbody>
              {cases.map((item) => (
                <tr
                  key={item.id}
                  className="cases-table__row"
                  tabIndex={0}
                  onClick={() => openCase(item.id)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') openCase(item.id)
                  }}
                >
                  <td className="cases-table__title">{item.title}</td>
                  <td>
                    {item.reports_total}
                    {item.reports_suggested > 0 && (
                      <span className="badge badge--warning cases-table__review">
                        {item.reports_suggested} to review
                      </span>
                    )}
                  </td>
                  <td>{item.victims}</td>
                  <td>{formatAmount(item.total_lost)}</td>
                  <td>
                    <span className={`badge ${CASE_STATUS[item.status].badge}`}>
                      {CASE_STATUS[item.status].label}
                    </span>
                  </td>
                  <td>{item.last_report_at ? formatDate(item.last_report_at) : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

export default CasesPage