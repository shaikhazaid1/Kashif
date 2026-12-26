import { Link } from 'react-router'                      // NEW
import { useAuth } from '../../auth/AuthContext.jsx'      // NEW

const LEVELS = {
    low: {
        label: 'Low risk',
        badge: 'badge--success',
        summary: 'This link looks safe based on our checks.',
    },
    medium: {
        label: 'Medium risk',
        badge: 'badge--warning',
        summary: 'Some warning signs were found. Be careful before opening this link.',
    },
    high: {
        label: 'High risk',
        badge: 'badge--danger',
        summary: 'This link shows strong signs of fraud. Do not open it or enter any details.',
    },
}

function formatDateTime(value) {
    return new Date(value).toLocaleString('en-GB', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
    })
}

function RiskResult({ result }) {
    const level = LEVELS[result.risk_level]
    const hasReasons = result.reasons.length > 0

    // NEW: citizens can report a risky link straight away
    const { user } = useAuth()
    const canReport = user.role === 'citizen' && result.risk_level !== 'low'

    return (
        <section className={`risk-card risk-card--${result.risk_level}`} aria-labelledby="risk-level">
            <div className="risk-card__summary">
                <p className="risk-card__eyebrow">Risk level</p>
                <span id="risk-level" className={`badge ${level.badge} risk-card__badge`}>
                    {level.label}
                </span>

                <p className="risk-card__score">
                    <span>{result.risk_score}</span>/100
                </p>
                <div
                    className="risk-card__meter"
                    role="meter"
                    aria-label="Risk score"
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={result.risk_score}
                >
                    <div className="risk-card__meter-fill" style={{ width: `${result.risk_score}%` }} />
                </div>

                {/* Shown as plain text, never as a clickable link (SR-05, SR-06) */}
                <p className="risk-card__url">{result.url}</p>
                <p className="risk-card__meta">
                    {result.cached
                        ? `Saved result from ${formatDateTime(result.checked_at)}`
                        : `Checked ${formatDateTime(result.checked_at)}`}
                </p>
            </div>

            <div className="risk-card__reasons">
                <h2 className="risk-card__heading">
                    {hasReasons ? 'Warning signs found' : 'What we found'}
                </h2>
                <p className="risk-card__lead">{level.summary}</p>

                {hasReasons ? (
                    <ul className="reason-list">
                        {result.reasons.map((reason) => (
                            <li key={reason.code} className="reason-list__item">
                                <span className="reason-list__icon" aria-hidden="true">⚠</span>
                                <span className="reason-list__text">{reason.text}</span>
                                <span className={`badge ${reason.points >= 25 ? 'badge--danger' : 'badge--warning'}`}>
                                    +{reason.points}
                                </span>
                            </li>
                        ))}
                    </ul>
                ) : (
                    <p className="reason-list__empty">✓ No warning signs were found.</p>
                )}

                <p className="risk-card__note">
                    This is a risk assessment, not a guarantee. If you are unsure, do not open the link.
                </p>

                {/* NEW: opens the report form with this link already filled in */}
                {canReport && (
                    <Link
                        to="/reports/new"
                        state={{ link: result.url }}
                        className="btn btn--primary risk-card__report"
                    >
                        Report this link
                    </Link>
                )}
            </div>
        </section>
    )
}

export default RiskResult