"""Run with: docker exec kashif-analyzer python -m app.selftest_feeds"""
from app.checks.url_checks import normalise_url, parse_url
from app.checks.threat_feeds import FEED_DIR, download_feeds, threat_feeds

print("Downloading feeds...")
for name, result in download_feeds().items():
    print(f"  {name}: {result}")

threat_feeds.load()
print(f"Loaded {len(threat_feeds.urls)} links and {len(threat_feeds.hosts)} websites\n")

passed = total = 0


def check(name: str, url: str, expect_listed: bool) -> None:
    global passed, total
    total += 1
    reason = threat_feeds.lookup(parse_url(normalise_url(url)))
    ok = (reason is not None) == expect_listed
    passed += ok
    print(f"{'PASS' if ok else 'FAIL'}  {name}")
    print(f"      {url[:80]}")
    print(f"      -> {reason.text if reason else 'not listed'}\n")


# A real link taken from the OpenPhish file we just downloaded
openphish_file = FEED_DIR / "openphish.txt"
if openphish_file.exists():
    real_threat = next(
        (l.strip() for l in openphish_file.read_text().splitlines() if l.strip()), None
    )
    if real_threat:
        check("Link from OpenPhish is detected", real_threat, True)

check("Our own blocklist works", "http://benefit-bh-verify.com/login", True)
check("Same website, different page", "http://benefit-bh-verify.com/pay", True)
check("Normal website is not listed", "https://www.google.com", False)
check("Official BENEFIT site is not listed", "https://www.benefit.com.bh", False)

print(f"{passed}/{total} tests passed")