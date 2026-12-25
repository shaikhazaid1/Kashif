"""Run with: docker exec kashif-analyzer python -m app.selftest_domain"""
import asyncio
from datetime import datetime, timedelta, timezone

from app.checks.domain_checks import domain_age_reason, run_domain_checks
from app.checks.url_checks import parse_url, normalise_url

passed = total = 0


def check(name: str, ok: bool, extra: str = "") -> None:
    global passed, total
    total += 1
    passed += ok
    print(f"{'PASS' if ok else 'FAIL'}  {name} {extra}")


async def main() -> None:
    # Part 1: the age rule, tested with fake dates (no internet needed)
    now = datetime.now(timezone.utc)
    reason, _ = domain_age_reason(now - timedelta(days=3))
    check("Domain created 3 days ago is flagged", reason is not None and reason.points == 20)
    reason, _ = domain_age_reason(now - timedelta(days=400))
    check("Domain created 400 days ago is not flagged", reason is None)
    reason, _ = domain_age_reason(None)
    check("Unknown age adds no points", reason is None)

    # Part 2: real websites
    live_cases = [
        ("https://www.google.com", set()),
        ("https://expired.badssl.com", {"no_valid_ssl"}),
        ("https://self-signed.badssl.com", {"no_valid_ssl"}),
    ]
    for url, expected in live_cases:
        reasons, details = await run_domain_checks(parse_url(normalise_url(url)))
        found = {r.code for r in reasons}
        check(url, found == expected, f"-> {sorted(found) or 'no risk found'}")
        print(f"      registered on: {details['registered_on']} ({details['domain_age_days']} days)")
        print(f"      SSL: {details['ssl']}")
        print(f"      hosting: {details['hosting']}")
        print(f"      mail servers (MX): {len(details['dns'].get('MX', []))}")
        print()

    print(f"{passed}/{total} tests passed")


asyncio.run(main())