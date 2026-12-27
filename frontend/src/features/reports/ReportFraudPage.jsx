import { useState } from 'react'
import { Link, useLocation } from 'react-router'
import { submitReport } from './reportsApi.js'
import { SOURCE_LABELS, shortRef } from './reportLabels.js'
import EvidenceList from './components/EvidenceList.jsx'
import FieldError from './components/FieldError.jsx'
import LinkChecks from './components/LinkChecks.jsx'
import ScammerContactField, { checkScammerContact, cleanScammerContact } from './components/ScammerContactField.jsx'
import './reports.css'

const MIN_MESSAGE_LENGTH = 10

// Today's date on the user's device, in the YYYY-MM-DD format a date input uses
const today = () => new Date().toLocaleDateString('en-CA')

// Used to move the cursor to the first field with a problem
const FIELD_IDS = {
    amount: 'report-amount',
    date: 'report-date',
    contact: 'report-scammer',
    message: 'report-message',
}

function ReportFraudPage() {
    const location = useLocation()
    const [source, setSource] = useState('whatsapp')
    const [amountLost, setAmountLost] = useState('')
    const [incidentDate, setIncidentDate] = useState('')
    const [contactType, setContactType] = useState('phone')
    const [scammerContact, setScammerContact] = useState('')
    // When coming from "Report this link", start with the link already in the message
    const [messageText, setMessageText] = useState(location.state?.link ?? '')
    const [errors, setErrors] = useState({})
    const [serverError, setServerError] = useState('')
    const [isSubmitting, setIsSubmitting] = useState(false)
    const [report, setReport] = useState(null)

    const isCall = source === 'phone_call'

    function clearError(key) {
        setErrors((current) => ({ ...current, [key]: '' }))
    }

    // Checked in the same order as the fields appear on screen
    function validate() {
        const found = {}
        if (amountLost && !/^\d{1,7}(\.\d{1,3})?$/.test(amountLost)) {
            found.amount = 'Enter the amount in Bahraini dinars, for example 120.500'
        }
        if (incidentDate && incidentDate > today()) found.date = 'The date cannot be in the future.'
        const contactError = checkScammerContact(contactType, scammerContact)
        if (contactError) found.contact = contactError
        if (messageText.trim().length < MIN_MESSAGE_LENGTH) {
            found.message = isCall
                ? 'Describe what the caller said (at least 10 characters).'
                : 'Paste the full message you received.'
        }
        return found
    }

    async function handleSubmit(event) {
        event.preventDefault()
        setServerError('')

        const found = validate()
        setErrors(found)
        const firstProblem = Object.keys(found)[0]
        if (firstProblem) {
            document.getElementById(FIELD_IDS[firstProblem])?.focus()
            return
        }

        setIsSubmitting(true)
        try {
            setReport(await submitReport({
                source,
                messageText: messageText.trim(),
                amountLost,
                scammerContact: cleanScammerContact(contactType, scammerContact),
                incidentDate,
            }))
        } catch (err) {
            setServerError(err.message)
        } finally {
            setIsSubmitting(false)
        }
    }

    function startAgain() {
        setReport(null)
        setSource('whatsapp')
        setAmountLost('')
        setIncidentDate('')
        setContactType('phone')
        setScammerContact('')
        setMessageText('')
        setErrors({})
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
                    <h2 className="report-card__title">Evidence found in your report</h2>
                    <EvidenceList indicators={report.indicators} />
                </section>

                {hasLinks && (
                    <section className="report-card">
                        <h2 className="report-card__title">Links in your report</h2>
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
                    {serverError && <div className="alert alert--error" role="alert">{serverError}</div>}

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
                                onChange={(event) => { setAmountLost(event.target.value.replace(/[^\d.]/g, '')); clearError('amount') }}
                                aria-invalid={Boolean(errors.amount)}
                                aria-describedby="report-amount-message"
                                disabled={isSubmitting}
                            />
                            {errors.amount
                                ? <FieldError id="report-amount-message" message={errors.amount} />
                                : <p id="report-amount-message" className="field__hint">Leave empty if you did not lose money.</p>}
                        </div>
                    </div>

                    <div className="report-form__row">
                        <div className="field">
                            <label htmlFor="report-date" className="field__label">When did it happen? (optional)</label>
                            <input
                                id="report-date"
                                className="input"
                                type="date"
                                max={today()}
                                value={incidentDate}
                                onChange={(event) => { setIncidentDate(event.target.value); clearError('date') }}
                                aria-invalid={Boolean(errors.date)}
                                aria-describedby="report-date-error"
                                disabled={isSubmitting}
                            />
                            <FieldError id="report-date-error" message={errors.date} />
                        </div>
                        <div aria-hidden="true" />
                    </div>

                    <ScammerContactField
                        id="report-scammer"
                        type={contactType}
                        value={scammerContact}
                        error={errors.contact}
                        hint="Optional. The number that contacted you, the account you paid, or the link you were sent."
                        disabled={isSubmitting}
                        onTypeChange={(type) => { setContactType(type); clearError('contact') }}
                        onValueChange={(value) => { setScammerContact(value); clearError('contact') }}
                    />

                    <div className="field">
                        <label htmlFor="report-message" className="field__label">
                            {isCall ? 'What the caller said' : 'Message you received'}
                        </label>
                        <textarea
                            id="report-message"
                            className="input report-form__message"
                            rows={7}
                            dir="auto"
                            maxLength={5000}
                            placeholder={
                                isCall
                                    ? 'Who they claimed to be and what they asked you to do.'
                                    : 'Paste the full message here, including any links or phone numbers.'
                            }
                            value={messageText}
                            onChange={(event) => { setMessageText(event.target.value); clearError('message') }}
                            aria-invalid={Boolean(errors.message)}
                            aria-describedby="report-message-info"
                            disabled={isSubmitting}
                        />
                        {errors.message
                            ? <FieldError id="report-message-info" message={errors.message} />
                            : <p id="report-message-info" className="field__hint">{messageText.length} / 5000</p>}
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
                        <li>We find links, phone numbers and bank accounts in your report.</li>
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