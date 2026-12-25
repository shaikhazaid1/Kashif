"""Run with: docker exec kashif-analyzer python -m app.selftest_ssrf"""
import asyncio

import httpx

from analyzer.app.core.ssrf_guard import UnsafeURLError, safe_fetch

SHOULD_BE_BLOCKED = [
    ("Loopback address", "http://127.0.0.1"),
    ("Localhost name on port 80", "http://localhost"),
    ("Cloud metadata address", "http://169.254.169.254/latest/meta-data"),
    ("Private network", "http://192.168.1.1"),
    ("Loopback written as a number", "http://2130706433"),
    ("Internal Docker service on port 80", "http://backend/api/health"),
    ("Public domain that points to loopback", "http://127.0.0.1.nip.io"),
    ("Public domain that points to a private network", "http://10.0.0.1.nip.io"),
    ("File scheme", "file:///etc/passwd"),
    ("Non-web port", "http://example.com:22"),
    ("Hidden username trick", "http://benefit.com.bh@example.com"),
]

SHOULD_WORK = [
    ("Normal public website", "https://example.com"),
]


def malicious_website(request: httpx.Request) -> httpx.Response:
    """A fake website that tries to send us to an internal address."""
    return httpx.Response(302, headers={"location": "http://127.0.0.1/admin"})


async def main() -> None:
    passed = failed = 0

    for name, url in SHOULD_BE_BLOCKED:
        try:
            await safe_fetch(url)
            failed += 1
            print(f"FAIL  {name}: was NOT blocked -> {url}")
        except UnsafeURLError as error:
            passed += 1
            print(f"PASS  {name}: blocked ({error})")
        except Exception as error:
            failed += 1
            print(f"FAIL  {name}: unexpected error {type(error).__name__}: {error}")

    # Redirect test using the fake website instead of a real one
    name = "Public website redirecting to an internal address"
    try:
        await safe_fetch("http://example.com", transport=httpx.MockTransport(malicious_website))
        failed += 1
        print(f"FAIL  {name}: the redirect was followed")
    except UnsafeURLError as error:
        passed += 1
        print(f"PASS  {name}: blocked ({error})")

    for name, url in SHOULD_WORK:
        try:
            result = await safe_fetch(url)
            passed += 1
            print(f"PASS  {name}: status {result.status_code}, IP {result.ip}")
        except Exception as error:
            failed += 1
            print(f"FAIL  {name}: {type(error).__name__}: {error}")

    print(f"\n{passed} passed, {failed} failed")


asyncio.run(main())