import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'
import { approveLink, getCase, rejectLink, updateCaseStatus } from './casesApi.js'
import { CASE_STATUS } from './caseLabels.js'
import CaseGraph from './components/CaseGraph.jsx'
import CaseLinkCard from './components/CaseLinkCard.jsx'
import CaseOverview from './components/CaseOverview.jsx'
import CaseStats from './components/CaseStats.jsx'
import CaseSummaryPanel from './components/CaseSummaryPanel.jsx'
import CaseTimeline from './components/CaseTimeline.jsx'
import './investigations.css'
import BlockingPanel from '../blocking/components/BlockingPanel.jsx'

function CasePage() {
    const { caseId } = useParams()
    const [caseData, setCaseData] = useState(null)
    const [error, setError] = useState('')
    const [busyReportId, setBusyReportId] = useState(null)

    useEffect(() => {
        getCase(caseId)
            .then(setCaseData)
            .catch((err) => setError(err.message))
    }, [caseId])

    async function review(reportId, action) {
        setBusyReportId(reportId)
        setError('')
        try {
            const request = action === 'approve' ? approveLink : rejectLink
            setCaseData(await request(caseId, reportId)) // the server returns the updated case
        } catch (err) {
            setError(err.message)
        } finally {
            setBusyReportId(null)
        }
    }

    async function toggleCaseStatus() {
        const next = caseData.status === 'open' ? 'closed' : 'open'
        try {
            setCaseData(await updateCaseStatus(caseId, next))
        } catch (err) {
            setError(err.message)
        }
    }

    if (error && !caseData) {
        return (
            <div className="cases-page">
                <div className="alert alert--error" role="alert">{error}</div>
                <Link to="/investigations" className="btn btn--secondary">Back to investigations</Link>
            </div>
        )
    }
    if (!caseData) {
        return <div className="cases-page"><p className="page-status" role="status">Loading case…</p></div>
    }

    const status = CASE_STATUS[caseData.status]

    return (
        <div className="cases-page">
            <Link to="/investigations" className="case-back">← All investigations</Link>

            <div className="case-header">
                <div>
                    <span className={`badge ${status.badge}`}>{status.label}</span>
                    <h1 className="cases-page__title case-header__title">{caseData.title}</h1>
                </div>
                <button type="button" className="btn btn--secondary" onClick={toggleCaseStatus}>
                    {caseData.status === 'open' ? 'Close case' : 'Reopen case'}
                </button>
            </div>

            {error && <div className="alert alert--error" role="alert">{error}</div>}

            {caseData.reports_suggested > 0 && (
                <div className="case-notice" role="status">
                    {caseData.reports_suggested} linked report{caseData.reports_suggested > 1 ? 's need' : ' needs'} your
                    review. Confirm only the reports that clearly belong to this campaign.
                </div>
            )}

            <CaseStats caseData={caseData} />

            <div className="case-insights">
                <section className="case-card">
                    <h2 className="case-card__title">Relationship graph</h2>
                    <CaseGraph links={caseData.links} />
                </section>
                <section className="case-card">
                    <h2 className="case-card__title">Campaign overview</h2>
                    <CaseOverview links={caseData.links} />
                </section>
            </div>

            {/* FR-15, FR-16: written summary, approval and PDF */}
            <section className="case-card">
                <h2 className="case-card__title">Case summary</h2>
                <CaseSummaryPanel caseId={caseId} />
            </section>

            {/* FR-17: requests to block evidence, approved by a second person */}
            <section className="case-card">
                <h2 className="case-card__title">Blocking requests</h2>
                <BlockingPanel caseId={caseId} />
            </section>

            <div className="case-layout">
                <section className="case-card">
                    <h2 className="case-card__title">Linked reports</h2>
                    <div className="case-links">
                        {caseData.links.map((link) => (
                            <CaseLinkCard
                                key={link.report.id}
                                link={link}
                                isBusy={busyReportId === link.report.id}
                                onApprove={() => review(link.report.id, 'approve')}
                                onReject={() => review(link.report.id, 'reject')}
                            />
                        ))}
                    </div>
                </section>

                <aside className="case-card">
                    <h2 className="case-card__title">Timeline</h2>
                    <CaseTimeline links={caseData.links} />
                </aside>
            </div>
        </div>
    )
}

export default CasePage