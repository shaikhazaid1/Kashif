import { useEffect, useState } from 'react'
import { analyseLink } from '../../links/linksApi.js'

const LEVELS = {
    low: { label: 'Low risk', badge: 'badge--success' },
    medium: { label: 'Medium risk', badge: 'badge--warning' },
    high: { label: 'High risk', badge: 'badge--danger' },
}
const MAX_LINKS = 3 // keeps us well under the link check rate limit

function LinkChecks({ indicators, forStaff = false }) {
    const [results, setResults] = useState({})

    const urls = indicators
        .filter((indicator) => indicator.type === 'url')
        .slice(0, MAX_LINKS)
        .map((indicator) => indicator.value)

    useEffect(() => {
        let cancelled = false // stops updates if the user leaves the page early

        indicators
            .filter((indicator) => indicator.type === 'url')
            .slice(0, MAX_LINKS)
            .forEach(({ value }) => {
                analyseLink(value)
                    .then((result) => {
                        if (!cancelled) setResults((current) => ({ ...current, [value]: result }))
                    })
                    .catch((err) => {
                        if (!cancelled) setResults((current) => ({ ...current, [value]: { error: err.message } }))
                    })
            })

        return () => {
            cancelled = true
        }
    }, [indicators])

    const anyHigh = Object.values(results).some((result) => result.risk_level === 'high')

    return (
        <div className="link-checks">
            {anyHigh && (
                <div className="alert alert--error" role="alert">
                    {forStaff
                        ? 'This report contains a high-risk link.'
                        : 'A link in your message is high risk. Do not open it or enter any details.'}
                </div>
            )}

            <ul className="link-checks__list">
                {urls.map((url) => {
                    const result = results[url]
                    return (
                        <li key={url} className="link-checks__item">
                            <span className="link-checks__url">{url}</span>
                            {!result && <span className="link-checks__status">Checking…</span>}
                            {result?.error && <span className="link-checks__status">{result.error}</span>}
                            {result?.risk_level && (
                                <span className="link-checks__result">
                                    <span className={`badge ${LEVELS[result.risk_level].badge}`}>
                                        {LEVELS[result.risk_level].label} · {result.risk_score}/100
                                    </span>
                                    {result.reasons[0] && (
                                        <span className="link-checks__reason">{result.reasons[0].text}</span>
                                    )}
                                </span>
                            )}
                        </li>
                    )
                })}
            </ul>
        </div>
    )
}

export default LinkChecks