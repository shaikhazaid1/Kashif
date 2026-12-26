"""Run with: docker exec kashif-analyzer python -m app.tests.selftest_analyse"""
import asyncio

from app.analyse import analyse_link
from app.checks.threat_feeds import FEED_DIR, threat_feeds
from app.core.ssrf_guard import UnsafeURLError

threat_feeds.load()

# A real phishing link from the downloaded OpenPhish list
openphish = FEED_DIR / "openphish.txt"
real_phish = next((l.strip() for l in openphish.read_text().splitlines() if l.strip()), None)

CASES = [
    ("Safe website", "https://www.google.com", "low"),
    ("Only one weak sign (expired certificate)", "https://expired.badssl.com", "low"),
    ("Our blocklist + brand imitation (website no longer exists)", "http://benefit-bh-verify.com/login", "high"),
    ("Real phishing link from OpenPhish", real_phish, "high"),
    ("Internal address (SSRF attack)", "http://127.0.0.1/admin", "blocked"),
]


async def main() -> None:
    passed = 0
    for name, url, expected in CASES:
        try:
            result = await analyse_link(url)
            got = result["risk_level"]
            print(f"{'PASS' if got == expected else 'FAIL'}  {name}")
            print(f"      {url[:70]}")
            print(f"      -> {got.upper()} ({result['risk_score']}/100), reachable: {result['details']['reachable']}")
            for reason in result["reasons"]:
                print(f"         +{reason['points']}  {reason['text']}")
        except UnsafeURLError as error:
            got = "blocked"
            print(f"{'PASS' if got == expected else 'FAIL'}  {name}")
            print(f"      {url}\n      -> BLOCKED: {error}")
        passed += got == expected
        print()
    print(f"{passed}/{len(CASES)} tests passed")


asyncio.run(main())