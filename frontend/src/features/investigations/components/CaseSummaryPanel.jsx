import { useEffect, useState } from 'react'
import { approveSummary, downloadCasePdf, getSummary, saveSummary } from '../casesApi.js'

function formatDateTime(value) {
  return new Date(value).toLocaleString('en-GB', {
    day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
  })
}

function CaseSummaryPanel({ caseId }) {
  const [summary, setSummary] = useState(null)
  const [text, setText] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState('') // which button is working: 'save', 'approve' or 'pdf'
  const [isConfirming, setIsConfirming] = useState(false)

  useEffect(() => {
    getSummary(caseId)
      .then((result) => {
        setSummary(result)
        setText(result.text)
      })
      .catch((err) => setError(err.message))
  }, [caseId])

  if (!summary) {
    return error
      ? <div className="alert alert--error" role="alert">{error}</div>
      : <p className="page-status" role="status">Loading summary…</p>
  }

  const isApproved = summary.status === 'approved'
  const hasChanges = text !== summary.text
  const isTooShort = text.trim().length < 20

  async function run(action, work) {
    setBusy(action)
    setError('')
    setNotice('')
    try {
      await work()
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy('')
    }
  }

  function handleSave() {
    run('save', async () => {
      const result = await saveSummary(caseId, text)
      setSummary(result)
      setText(result.text)
      setNotice('Draft saved.')
    })
  }

  function handleApprove() {
    run('approve', async () => {
      const result = await approveSummary(caseId, text)
      setSummary(result)
      setText(result.text)
      setIsConfirming(false)
      setNotice('Summary approved. You can now download the report.')
    })
  }

  function handleDownload() {
    run('pdf', () => downloadCasePdf(caseId))
  }

  return (
    <div className="case-summary">
      <div className="case-summary__status">
        <span className={`badge ${isApproved ? 'badge--success' : 'badge--neutral'}`}>
          {isApproved ? 'Approved' : summary.is_saved ? 'Draft' : 'Automatic draft'}
        </span>
        {!isApproved && hasChanges && <span className="case-summary__unsaved">Unsaved changes</span>}
      </div>

      {error && <div className="alert alert--error" role="alert">{error}</div>}
      {notice && <div className="alert alert--success" role="status">{notice}</div>}

      <label htmlFor="case-summary-text" className="visually-hidden">Case summary</label>
      <textarea
        id="case-summary-text"
        className="input case-summary__text"
        dir="auto"
        rows={14}
        maxLength={20000}
        value={text}
        onChange={(event) => setText(event.target.value)}
        readOnly={isApproved}
        disabled={Boolean(busy)}
      />

      {isApproved ? (
        <div className="case-summary__approved">
          <p className="case-summary__meta">
            Approved by <strong>{summary.approved_by_name}</strong> on {formatDateTime(summary.approved_at)}
            {' · '}
            {summary.integrity_ok
              ? <span className="case-summary__ok">✓ Integrity verified</span>
              : <span className="case-summary__bad">⚠ Integrity check failed</span>}
          </p>
          <button
            type="button"
            className="btn btn--primary"
            onClick={handleDownload}
            disabled={Boolean(busy) || !summary.integrity_ok}
          >
            {busy === 'pdf' ? 'Preparing PDF…' : 'Download PDF report'}
          </button>
        </div>
      ) : isConfirming ? (
        <div className="case-summary__confirm" role="alert">
          <p>Approving locks the summary. It cannot be edited afterwards. Continue?</p>
          <div className="case-summary__actions">
            <button type="button" className="btn btn--secondary" onClick={() => setIsConfirming(false)} disabled={Boolean(busy)}>
              Cancel
            </button>
            <button type="button" className="btn btn--primary" onClick={handleApprove} disabled={Boolean(busy)}>
              {busy === 'approve' ? 'Approving…' : 'Yes, approve'}
            </button>
          </div>
        </div>
      ) : (
        <div className="case-summary__actions case-summary__actions--split">
          <button
            type="button"
            className="btn btn--secondary"
            onClick={() => setText(summary.generated_text)}
            disabled={Boolean(busy) || text === summary.generated_text}
          >
            Reset to automatic draft
          </button>
          <div className="case-summary__actions">
            <button
              type="button"
              className="btn btn--secondary"
              onClick={handleSave}
              disabled={Boolean(busy) || isTooShort || (summary.is_saved && !hasChanges)}
            >
              {busy === 'save' ? 'Saving…' : 'Save draft'}
            </button>
            <button
              type="button"
              className="btn btn--primary"
              onClick={() => setIsConfirming(true)}
              disabled={Boolean(busy) || isTooShort}
            >
              Approve
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

export default CaseSummaryPanel