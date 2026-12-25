"""Run with: docker exec kashif-analyzer python -m app.selftest_url"""
from app.checks.url_checks import run_url_checks

# (link, reason codes we expect to find)
CASES = [
    ("https://www.benefit.com.bh", set()),
    ("https://www.google.com", set()),
    ("http://benefit-bh-verify.com/login", {"brand_impersonation", "suspicious_structure"}),
    ("https://benef1t.com.bh/pay", {"brand_impersonation", "suspicious_structure"}),
    ("http://login.benefit.com.bh.secure-update.xyz/account", {"brand_impersonation", "suspicious_structure"}),
    ("http://45.33.12.10/verify", {"suspicious_structure"}),
    ("paypa1.com", {"brand_impersonation"}),
]

passed = 0
for url, expected in CASES:
    info, reasons = run_url_checks(url)
    found = {r.code for r in reasons}
    status = "PASS" if found == expected else "FAIL"
    passed += status == "PASS"

    print(f"{status}  {url}")
    print(f"      real domain: {info.registered_domain}")
    for r in reasons:
        print(f"      +{r.points}  {r.text}")
    if status == "FAIL":
        print(f"      expected {sorted(expected)}, got {sorted(found)}")
    print()

print(f"{passed}/{len(CASES)} tests passed")