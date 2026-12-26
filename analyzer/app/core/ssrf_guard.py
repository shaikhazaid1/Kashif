import ipaddress
import socket
from dataclasses import dataclass, field
from urllib.parse import urljoin, urlsplit

import httpx

ALLOWED_SCHEMES = {"http", "https"}
ALLOWED_PORTS = {80, 443}
MAX_REDIRECTS = 3
MAX_BODY_BYTES = 1_000_000          # stop reading after 1 MB
TIMEOUT = httpx.Timeout(5.0)        # a slow website cannot block us
USER_AGENT = "Mozilla/5.0 (compatible; KashifAnalyzer/1.0)"


class UnsafeURLError(Exception):
    """Raised when a link is not allowed to be visited."""

class DomainNotFoundError(UnsafeURLError):
    """The domain does not exist (it may have been taken down). Not an attack."""


@dataclass
class FetchResult:
    final_url: str
    status_code: int
    ip: str
    redirects: list[str] = field(default_factory=list)
    html: str = ""


def validate_url(url: str) -> tuple[str, int]:
    """Check the shape of the link before any network activity."""
    parts = urlsplit(url)

    if parts.scheme not in ALLOWED_SCHEMES:
        raise UnsafeURLError("Only http and https links can be checked.")

    # http://bank.com@evil.com looks like bank.com but goes to evil.com
    if parts.username or parts.password:
        raise UnsafeURLError("Links containing a username or password are not allowed.")

    host = parts.hostname
    if not host:
        raise UnsafeURLError("The link has no domain name.")

    # A public website always has a dot in its name (example.com).
    # Single names like "string", "localhost" or "backend" are never public websites.
    try:
        ipaddress.ip_address(host)
        is_ip = True
    except ValueError:
        is_ip = False
    if not is_ip and "." not in host:
        raise UnsafeURLError("Please enter a full link, for example https://example.com")

    try:
        port = parts.port or (443 if parts.scheme == "https" else 80)
    except ValueError:
        raise UnsafeURLError("The link has an invalid port.")
    if port not in ALLOWED_PORTS:
        raise UnsafeURLError("Only standard web ports (80 and 443) are allowed.")

    return host, port


def resolve_public_ip(host: str, port: int) -> str:
    """Resolve the domain once and make sure every address is public."""
    try:
        infos = socket.getaddrinfo(host, port, proto=socket.IPPROTO_TCP)
    except socket.gaierror:
        raise DomainNotFoundError("The domain could not be found.")

    ips = {info[4][0].split("%")[0] for info in infos}
    for ip in ips:
        # is_global is False for private, loopback, link-local and reserved ranges
        if not ipaddress.ip_address(ip).is_global:
            raise UnsafeURLError("This link points to a private or internal address.")

    return sorted(ips)[0]


async def safe_fetch(url: str, transport: httpx.AsyncBaseTransport | None = None) -> FetchResult:
    """Download a page safely: every hop is validated and pinned to a checked IP."""
    redirects: list[str] = []

    # transport is only passed by tests, to simulate a website without using the internet.
    # trust_env=False: ignore any proxy settings, so we always connect directly.
    async with httpx.AsyncClient(
        transport=transport, timeout=TIMEOUT, follow_redirects=False, trust_env=False
    ) as client:
        for _ in range(MAX_REDIRECTS + 1):
            host, port = validate_url(url)
            ip = resolve_public_ip(host, port)

            # Connect to the IP we checked, not the domain name (stops DNS rebinding)
            ip_host = f"[{ip}]" if ":" in ip else ip
            pinned_url = urlsplit(url)._replace(netloc=f"{ip_host}:{port}").geturl()

            async with client.stream(
                "GET",
                pinned_url,
                headers={"Host": host, "User-Agent": USER_AGENT, "Accept": "text/html"},
                extensions={"sni_hostname": host},  # HTTPS certificate is still checked for the real domain
            ) as response:
                if response.is_redirect:
                    url = urljoin(url, response.headers.get("location", ""))
                    redirects.append(url)
                    continue  # the next loop validates the new address again

                body = b""
                async for chunk in response.aiter_bytes():
                    body += chunk
                    if len(body) > MAX_BODY_BYTES:
                        break

                return FetchResult(
                    final_url=url,
                    status_code=response.status_code,
                    ip=ip,
                    redirects=redirects,
                    html=body[:MAX_BODY_BYTES].decode(response.encoding or "utf-8", errors="replace"),
                )

    raise UnsafeURLError("The link redirects too many times.")