import asyncio

from app.checks.domain_checks import run_domain_checks
from app.checks.threat_feeds import threat_feeds
from app.checks.url_checks import normalise_url, run_url_checks
from app.core.scoring import calculate_risk
from app.core.ssrf_guard import DomainNotFoundError, resolve_public_ip, validate_url


async def analyse_link(raw_url: str) -> dict:
    url = normalise_url(raw_url)

    # Step 1: safety first. Stops bad schemes, ports and internal addresses (SSRF).
    host, port = validate_url(url)
    try:
        await asyncio.to_thread(resolve_public_ip, host, port)
        reachable = True
    except DomainNotFoundError:
        # The website may already be taken down. We still check what we can offline.
        reachable = False

    # Step 2: checks that only read the link (no internet)
    info, reasons = run_url_checks(url)
    feed_reason = threat_feeds.lookup(info)
    if feed_reason:
        reasons.append(feed_reason)

    # Step 3: checks that ask the internet about the domain (domain name only)
    domain_reasons, details = await run_domain_checks(info, reachable)
    reasons.extend(domain_reasons)

    # Step 4: add up the points
    score, level = calculate_risk(reasons)
    reasons.sort(key=lambda reason: reason.points, reverse=True)  # strongest reason first

    return {
        "url": info.url,
        "domain": info.registered_domain,
        "risk_score": score,
        "risk_level": level,
        "reasons": [reason.to_dict() for reason in reasons],
        "details": {"reachable": reachable, **details},
    }