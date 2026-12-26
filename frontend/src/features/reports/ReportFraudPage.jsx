import { useState } from 'react'
import { Link, useLocation } from 'react-router'
import { submitReport } from './reportsApi.js'
import { SOURCE_LABELS, shortRef } from './reportLabels.js'
import EvidenceList from './components/EvidenceList.jsx'
import LinkChecks from './components/LinkChecks.jsx'
import './reports.css'

const MIN_MESSAGE_LENGTH = 10

function ReportFraudPage() {
    const [source, setSource] = useState('whatsapp')
    const location = useLocation()
    // When coming from "Report this link", start with the link already in the message
    const [messageText, setMessageText] = useState(location.state?.link ?? '')
    const [amountLost, setAmountLost] = useState('')
    const [error, setError] = useState('')
    const [isSubmitting, setIsSubmitting] = useState(false)
    const [report, setReport] = useState(null)

    async function handleSubmit(event) {
        event.preventDefault()
        const text = messageText.trim()

        if (text.length < MIN_MESSAGE_LENGTH) {
            setError('Please paste the full message you received.')
            return
        }
        if (amountLost && !/^\d{1,7}(\.\d{1,3})?$/.test(amountLost)) {
            setError('Enter the amount in Bahraini dinars, for example 120.500')
            return
        }

        setError('')
        setIsSubmitting(true)
        try {
            setReport(await submitReport({ source, messageText: text, amountLost }))
        } catch (err) {
            setError(err.message)
        } finally {
            setIsSubmitting(false)
        }
    }

    function startAgain() {
        setReport(null)
        setSource('whatsapp')
        setMessageText('')
        setAmountLost('')
    }

    // ----- After submitting -----
    if (report) {
        const hasLinks = report.indicators.some((indicator) => indicator.type === 'url')
        return (
            <div className="reports-page">
                <div className="alert alert--success" role="status">
                    ✓ Your report was submitted. Reference number:{' '}
                    <strong className="report-ref">{shortRef(report.id)}</strong>
                </div>

                <section className="report-card">
                    <h2 className="report-card__title">Evidence found in your message</h2>
                    <EvidenceList indicators={report.indicators} />
                </section>

                {hasLinks && (
                    <section className="report-card">
                        <h2 className="report-card__title">Links in your message</h2>
                        <LinkChecks indicators={report.indicators} />
                    </section>
                )}

                <div className="report-actions">
                    <Link to="/reports/mine" className="btn btn--primary">View my reports</Link>
                    <button type="button" className="btn btn--secondary" onClick={startAgain}>
                        Report something else
                    </button>
                </div>
            </div>
        )
    }

    // ----- The form -----
    return (
        <div className="reports-page">
            <div>
                <h1 className="reports-page__title">Report fraud</h1>
                <p className="reports-page__subtitle">
                    Tell us what happened. Your report is only visible to you and the investigation team.
                </p>
            </div>

            <div className="report-layout">
                <form className="report-card report-form" onSubmit={handleSubmit} noValidate>
                    {error && (
                        <div className="alert alert--error" role="alert">
                            {error}
                        </div>
                    )}

                    <div className="report-form__row">
                        <div className="field">
                            <label htmlFor="report-source" className="field__label">Where did you receive it?</label>
                            <select
                                id="report-source"
                                className="input"
                                value={source}
                                onChange={(event) => setSource(event.target.value)}
                                disabled={isSubmitting}
                            >
                                {Object.entries(SOURCE_LABELS).map(([value, label]) => (
                                    <option key={value} value={value}>{label}</option>
                                ))}
                            </select>
                        </div>

                        <div className="field">
                            <label htmlFor="report-amount" className="field__label">Amount lost (BD)</label>
                            <input
                                id="report-amount"
                                className="input"
                                type="text"
                                inputMode="decimal"
                                placeholder="0.000"
                                value={amountLost}
                                onChange={(event) => setAmountLost(event.target.value.replace(/[^\d.]/g, ''))}
                                disabled={isSubmitting}
                            />
                            <p className="field__hint">Leave empty if you did not lose money.</p>
                        </div>
                    </div>

                    <div className="field">
                        <label htmlFor="report-message" className="field__label">Message you received</label>
                        <textarea
                            id="report-message"
                            className="input report-form__message"
                            rows={7}
                            dir="auto"
                            maxLength={5000}
                            placeholder="Paste the full message here, including any links or phone numbers."
                            value={messageText}
                            onChange={(event) => setMessageText(event.target.value)}
                            disabled={isSubmitting}
                        />
                        <p className="field__hint">{messageText.length} / 5000</p>
                    </div>

                    <div className="report-form__actions">
                        <button type="submit" className="btn btn--primary" disabled={isSubmitting}>
                            {isSubmitting ? 'Submitting…' : 'Submit report'}
                        </button>
                    </div>
                </form>

                <aside className="report-card report-tips">
                    <h2 className="report-card__title">What happens next</h2>
                    <ol className="report-tips__list">
                        <li>We find links, phone numbers and bank accounts in your message.</li>
                        <li>We check any links and warn you if they are dangerous.</li>
                        <li>Investigators review your report and connect it with similar cases.</li>
                    </ol>
                    <p className="report-tips__warning">
                        Never share your passwords, card numbers or one-time codes, even with us.
                    </p>
                </aside>
            </div>
        </div>
    )
}

export default ReportFraudPage