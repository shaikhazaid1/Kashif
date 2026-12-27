import { useEffect, useState } from 'react'
import { listAuditLogs } from './adminApi.js'
import './admin.css'

// Readable names and colours for each action
const ACTIONS = {
    'login.success': { label: 'Signed in', badge: 'badge--success' },
    'login.failed': { label: 'Failed sign-in', badge: 'badge--danger' },
    'mfa.failed': { label: 'Wrong verification code', badge: 'badge--danger' },
    'password.changed': { label: 'Password changed', badge: 'badge--neutral' },
    'profile.updated': { label: 'Profile updated', badge: 'badge--neutral' },
    'staff.created': { label: 'Staff account created', badge: 'badge--neutral' },
    'staff.deactivated': { label: 'Staff account deactivated', badge: 'badge--warning' },
    'staff.activated': { label: 'Staff account activated', badge: 'badge--neutral' },
    'staff.mfa_reset': { label: 'Two-step verification reset', badge: 'badge--warning' },
    'report.submitted': { label: 'Report submitted', badge: 'badge--neutral' },
    'report.status_changed': { label: 'Report status changed', badge: 'badge--neutral' },
    'case.link_approved': { label: 'Case link confirmed', badge: 'badge--success' },
    'case.link_rejected': { label: 'Case link rejected', badge: 'badge--warning' },
    'case.status_changed': { label: 'Case status changed', badge: 'badge--neutral' },
    'case.summary_approved': { label: 'Case summary approved', badge: 'badge--success' },
    'case.report_exported': { label: 'Case report exported (PDF)', badge: 'badge--neutral' },
    'block.requested': { label: 'Blocking requested', badge: 'badge--warning' },
    'block.approved': { label: 'Blocking approved', badge: 'badge--success' },
    'block.rejected': { label: 'Blocking rejected', badge: 'badge--neutral' },
}

function formatDateTime(value) {
    return new Date(value).toLocaleString('en-GB', {
        day: 'numeric',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
    })
}

// Turns {"from": "new", "to": "closed"} into "from: new · to: closed"
function formatDetails(details) {
    return Object.entries(details)
        .map(([key, value]) => `${key.replaceAll('_', ' ')}: ${Array.isArray(value) ? value.join(', ') : value}`)
        .join(' · ')
}

function AuditLogPage() {
    const [entries, setEntries] = useState([])
    const [action, setAction] = useState('')
    const [isLoading, setIsLoading] = useState(true)
    const [error, setError] = useState('')

    useEffect(() => {
        listAuditLogs(action)
            .then(setEntries)
            .catch((err) => setError(err.message))
            .finally(() => setIsLoading(false))
    }, [action])

    function changeAction(event) {
        setIsLoading(true)
        setAction(event.target.value)
    }

    return (
        <div className="admin-page">
            <div className="admin-page__header">
                <div>
                    <h1 className="admin-page__title">Audit log</h1>
                    <p className="admin-page__subtitle">
                        A permanent record of sensitive actions. Entries cannot be changed or deleted.
                    </p>
                </div>
                <div className="field audit-filter">
                    <label htmlFor="audit-action" className="field__label">Action</label>
                    <select id="audit-action" className="input" value={action} onChange={changeAction}>
                        <option value="">All actions</option>
                        {Object.entries(ACTIONS).map(([value, { label }]) => (
                            <option key={value} value={value}>{label}</option>
                        ))}
                    </select>
                </div>
            </div>

            {error && <div className="alert alert--error" role="alert">{error}</div>}

            {isLoading ? (
                <p className="page-status" role="status">Loading audit log…</p>
            ) : entries.length === 0 ? (
                <p className="page-status">No entries found.</p>
            ) : (
                <div className="table-wrapper">
                    <table className="table">
                        <thead>
                            <tr>
                                <th scope="col">Time</th>
                                <th scope="col">User</th>
                                <th scope="col">Action</th>
                                <th scope="col">Details</th>
                                <th scope="col">IP address</th>
                            </tr>
                        </thead>
                        <tbody>
                            {entries.map((entry) => {
                                const info = ACTIONS[entry.action] ?? { label: entry.action, badge: 'badge--neutral' }
                                return (
                                    <tr key={entry.id}>
                                        <td className="audit-table__time">{formatDateTime(entry.created_at)}</td>
                                        <td className="audit-table__user">{entry.actor_email ?? '—'}</td>
                                        <td><span className={`badge ${info.badge}`}>{info.label}</span></td>
                                        <td className="audit-table__details">{formatDetails(entry.details) || '—'}</td>
                                        <td className="audit-table__ip">{entry.ip_address ?? '—'}</td>
                                    </tr>
                                )
                            })}
                        </tbody>
                    </table>
                </div>
            )}
        </div>
    )
}

export default AuditLogPage