function formatDate(value) {
    return new Date(value).toLocaleDateString('en-GB', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
    })
}

function ageText(details) {
    if (details.domain_age_days == null) return 'Unknown'
    const days = details.domain_age_days.toLocaleString('en-GB')
    return `${formatDate(details.registered_on)} (${days} days ago)`
}

function sslText(ssl) {
    if (ssl?.valid === true) return ssl.issuer ? `Valid, issued by ${ssl.issuer}` : 'Valid'
    if (ssl?.valid === false) return 'Invalid, expired or missing'
    return 'Unknown'
}

function hostingText(hosting) {
    if (!hosting?.provider) return 'Unknown'
    // Some provider names already end with the country, e.g. "Google LLC, US"
    if (!hosting.country || hosting.provider.endsWith(hosting.country)) return hosting.provider
    return `${hosting.provider} (${hosting.country})`
}

function AnalysisDetails({ result }) {
    const { details } = result

    const rows = [
        ['Domain', result.domain],
        ['Website status', details.reachable ? 'Online' : 'Not reachable (it may have been taken down)'],
        ['Registered', ageText(details)],
        ['Security certificate', sslText(details.ssl)],
        ['Hosting company', hostingText(details.hosting)],
        ['IP address', details.hosting?.ip ?? 'Unknown'],
    ]

    return (
        <section className="details-card" aria-labelledby="details-title">
            <h2 id="details-title" className="details-card__title">Technical details</h2>
            <dl className="details-list">
                {rows.map(([label, value]) => (
                    <div key={label} className="details-list__row">
                        <dt>{label}</dt>
                        <dd>{value}</dd>
                    </div>
                ))}
            </dl>
        </section>
    )
}

export default AnalysisDetails