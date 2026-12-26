import { useEffect, useState } from 'react'
import { getReport, updateReportStatus } from '../reportsApi.js'
import { STATUS } from '../reportLabels.js'
import ReportDetails from './ReportDetails.jsx'
import LinkChecks from './LinkChecks.jsx'

function StaffReportPanel({ reportId, onUpdated }) {
    const [report, setReport] = useState(null)
    const [error, setError] = useState('')
    const [isSaving, setIsSaving] = useState(false)

    // Opening one report also re-checks its fingerprint on the server (SR-08)
    useEffect(() => {
        getReport(reportId)
            .then(setReport)
            .catch((err) => setError(err.message))
    }, [reportId])

    async function handleStatusChange(event) {
        const status = event.target.value
        setIsSaving(true)
        setError('')
        try {
            const updated = await updateReportStatus(reportId, status)
            // The status is not part of the fingerprint, so the integrity result stays the same
            setReport((current) => ({ ...updated, integrity_ok: current.integrity_ok }))
            onUpdated(updated)
        } catch (err) {
            setError(err.message)
        } finally {
            setIsSaving(false)
        }
    }

    if (error && !report) {
        return <div className="alert alert--error" role="alert">{error}</div>
    }
    if (!report) {
        return <p className="page-status" role="status">Loading report…</p>
    }

    const reporter = `${report.submitter.first_name} ${report.submitter.last_name}`
    const hasLinks = report.indicators.some((indicator) => indicator.type === 'url')

    return (
        <div className="report-panel">
            {report.integrity_ok === true && (
                <div className="alert alert--success" role="status">
                    ✓ Evidence intact: this report has not been changed since it was submitted.
                </div>
            )}
            {report.integrity_ok === false && (
                <div className="alert alert--error" role="alert">
                    ⚠ This report was changed after it was submitted. Do not rely on it as evidence.
                </div>
            )}

            {error && <div className="alert alert--error" role="alert">{error}</div>}

            <div className="field">
                <label htmlFor="report-status" className="field__label">Status</label>
                <select
                    id="report-status"
                    className="input"
                    value={report.status}
                    onChange={handleStatusChange}
                    disabled={isSaving}
                >
                    {Object.entries(STATUS).map(([value, { label }]) => (
                        <option key={value} value={value}>{label}</option>
                    ))}
                </select>
            </div>

            <dl className="report-info">
                <div className="report-info__row">
                    <dt>{report.victim_name ? 'Entered by' : 'Reported by'}</dt>
                    <dd>{reporter}</dd>
                </div>
                {report.victim_name && (
                    <>
                        <div className="report-info__row">
                            <dt>Victim</dt>
                            <dd>{report.victim_name}</dd>
                        </div>
                        <div className="report-info__row">
                            <dt>Victim phone</dt>
                            <dd className="report-mono">{report.victim_phone}</dd>
                        </div>
                    </>
                )}
                <div className="report-info__row report-info__row--stacked">
                    <dt>Fingerprint (SHA-256)</dt>
                    <dd className="report-fingerprint">{report.sha256_hash}</dd>
                </div>
            </dl>

            <ReportDetails report={report} />

            {hasLinks && (
                <>
                    <h3 className="report-details__heading">Link checks</h3>
                    <LinkChecks indicators={report.indicators} forStaff />
                </>
            )}
        </div>
    )
}

export default StaffReportPanel