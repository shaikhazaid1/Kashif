import { useCallback, useEffect, useState } from 'react'
import { useAuth } from '../../auth/AuthContext.jsx'
import { INDICATOR_LABELS } from '../../reports/reportLabels.js'
import { approveBlocking, getCaseEvidence, rejectBlocking, requestBlocking } from '../blockingApi.js'
import '../blocking.css'

const STATUS = {
    pending: { label: 'Pending approval', badge: 'badge--warning' },
    approved: { label: 'Approved', badge: 'badge--success' },
    rejected: { label: 'Rejected', badge: 'badge--danger' },
}

function formatDate(value) {
    return new Date(value).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
}

function BlockingPanel({ caseId }) {
    const { user } = useAuth()
    const [items, setItems] = useState(null)
    const [error, setError] = useState('')
    const [formFor, setFormFor] = useState(null) // the evidence whose request form is open
    const [reason, setReason] = useState('')
    const [busyId, setBusyId] = useState(null)

    const load = useCallback(() => {
        return getCaseEvidence(caseId).then(setItems).catch((err) => setError(err.message))
    }, [caseId])

    useEffect(() => {
        load()
    }, [load])

    async function run(id, work) {
        setBusyId(id)
        setError('')
        try {
            await work()
            await load() // show the new state
        } catch (err) {
            setError(err.message)
        } finally {
            setBusyId(null)
        }
    }

    function openForm(indicatorId) {
        setFormFor(indicatorId)
        setReason('')
    }

    function sendRequest(indicatorId) {
        run(indicatorId, async () => {
            await requestBlocking(caseId, indicatorId, reason.trim())
            setFormFor(null)
        })
    }

    if (!items) {
        return error
            ? <div className="alert alert--error" role="alert">{error}</div>
            : <p className="page-status" role="status">Loading evidence…</p>
    }
    if (items.length === 0) {
        return <p className="page-status">This case has no evidence to block.</p>
    }

    const isAdmin = user?.role === 'admin'

    return (
        <div className="blocking">
            <p className="blocking__intro">
                Kashif does not block anything itself. A request is reviewed by a second person (an admin) before it
                is sent to the authority shown.
            </p>

            {error && <div className="alert alert--error" role="alert">{error}</div>}

            <ul className="blocking__list">
                {items.map((item) => {
                    const block = item.request
                    const canRequest = !block || block.status === 'rejected'
                    const isOwnRequest = block && block.requested_by_id === user?.id
                    const isBusy = busyId === item.indicator_id || (block && busyId === block.id)

                    return (
                        <li key={item.indicator_id} className="blocking__item">
                            <div className="blocking__main">
                                <div className="blocking__evidence">
                                    <span className="blocking__type">{INDICATOR_LABELS[item.type]}</span>
                                    {/* Plain text, never a clickable link */}
                                    <span className="blocking__value">{item.value}</span>
                                </div>
                                <p className="blocking__meta">
                                    In {item.reports} report{item.reports > 1 ? 's' : ''} · Sent to: {item.authority}
                                </p>
                            </div>

                            {block && (
                                <div className="blocking__request">
                                    <span className={`badge ${STATUS[block.status].badge}`}>{STATUS[block.status].label}</span>
                                    <p className="blocking__meta">
                                        Requested by {block.requested_by_name} · {formatDate(block.requested_at)}
                                        {block.decided_by_name && ` · ${block.status === 'approved' ? 'Approved' : 'Rejected'} by ${block.decided_by_name}`}
                                    </p>
                                    <p className="blocking__reason" dir="auto">"{block.reason}"</p>

                                    {block.status === 'pending' && isAdmin && !isOwnRequest && (
                                        <div className="blocking__actions">
                                            <button type="button" className="btn btn--primary" disabled={isBusy}
                                                onClick={() => run(block.id, () => approveBlocking(block.id))}>
                                                Approve
                                            </button>
                                            <button type="button" className="btn btn--secondary" disabled={isBusy}
                                                onClick={() => run(block.id, () => rejectBlocking(block.id))}>
                                                Reject
                                            </button>
                                        </div>
                                    )}
                                    {block.status === 'pending' && isOwnRequest && (
                                        <p className="blocking__meta">
                                            {isAdmin ? 'Waiting for another admin to review your request.' : 'Waiting for an admin to review your request.'}
                                        </p>
                                    )}
                                </div>
                            )}

                            {canRequest && formFor !== item.indicator_id && (
                                <div className="blocking__actions">
                                    <button type="button" className="btn btn--secondary" onClick={() => openForm(item.indicator_id)}>
                                        {block ? 'Request again' : 'Request blocking'}
                                    </button>
                                </div>
                            )}

                            {formFor === item.indicator_id && (
                                <div className="blocking__form">
                                    <label htmlFor={`reason-${item.indicator_id}`} className="field__label">
                                        Why should this be blocked?
                                    </label>
                                    <textarea
                                        id={`reason-${item.indicator_id}`}
                                        className="input"
                                        rows={3}
                                        dir="auto"
                                        maxLength={1000}
                                        placeholder="For example: used to collect bank card details from several victims."
                                        value={reason}
                                        onChange={(event) => setReason(event.target.value)}
                                        disabled={isBusy}
                                    />
                                    <div className="blocking__actions">
                                        <button type="button" className="btn btn--secondary" onClick={() => setFormFor(null)} disabled={isBusy}>
                                            Cancel
                                        </button>
                                        <button type="button" className="btn btn--primary" disabled={isBusy || reason.trim().length < 10}
                                            onClick={() => sendRequest(item.indicator_id)}>
                                            {isBusy ? 'Sending…' : 'Send request'}
                                        </button>
                                    </div>
                                </div>
                            )}
                        </li>
                    )
                })}
            </ul>
        </div>
    )
}

export default BlockingPanel