import asyncio
import socket
import ssl
from datetime import datetime, timezone

import dns.exception
import dns.resolver
import httpx
from ipwhois import IPWhois

from app.checks.url_checks import UrlInfo
from app.core.reasons import Reason
from app.core.ssrf_guard import UnsafeURLError, resolve_public_ip

RDAP_URL = "https://rdap.org/domain/{}"
NEW_DOMAIN_DAYS = 30
TIMEOUT = 5.0


# ---------- Domain age (RDAP) ----------

async def get_domain_created(domain: str) -> datetime | None:
    """Ask the official registration records when the domain was created.
    Only the domain name is sent (SR-13)."""
    try:
        async with httpx.AsyncClient(timeout=TIMEOUT, follow_redirects=True) as client:
            response = await client.get(
                RDAP_URL.format(domain), headers={"Accept": "application/rdap+json"}
            )
        if response.status_code != 200:
            return None
        for event in response.json().get("events", []):
            if event.get("eventAction") == "registration":
                created = datetime.fromisoformat(event["eventDate"].replace("Z", "+00:00"))
                return created if created.tzinfo else created.replace(tzinfo=timezone.utc)
    except (httpx.HTTPError, ValueError, KeyError):
        return None
    return None


def domain_age_reason(created: datetime | None, now: datetime | None = None) -> tuple[Reason | None, int | None]:
    """+20 if the domain is younger than 30 days. Unknown age adds no points."""
    if created is None:
        return None, None
    now = now or datetime.now(timezone.utc)
    days = (now - created).days
    if days < NEW_DOMAIN_DAYS:
        unit = "day" if days == 1 else "days"
        return Reason("new_domain", f"The domain was registered only {days} {unit} ago", 20), days
    return None, days


# ---------- SSL certificate ----------

def check_ssl(host: str) -> tuple[Reason | None, dict]:
    """+15 if the site has no HTTPS, or its certificate is invalid or expired."""
    try:
        ip = resolve_public_ip(host, 443)  # same SSRF protection as page downloads
    except UnsafeURLError:
        return None, {"valid": None}

    context = ssl.create_default_context()  # checks the certificate and the domain name
    try:
        with socket.create_connection((ip, 443), timeout=TIMEOUT) as sock:
            with context.wrap_socket(sock, server_hostname=host) as tls:
                cert = tls.getpeercert()
        issuer = dict(item[0] for item in cert.get("issuer", ()))
        return None, {
            "valid": True,
            "issuer": issuer.get("organizationName"),
            "expires": cert.get("notAfter"),
        }
    except ssl.SSLError:
        # Must be caught before OSError, because SSLError is a kind of OSError
        reason = Reason("no_valid_ssl", "The website's security certificate is invalid or expired", 15)
        return reason, {"valid": False}
    except OSError:
        reason = Reason("no_valid_ssl", "The website does not offer a secure (HTTPS) connection", 15)
        return reason, {"valid": False}


# ---------- DNS and hosting (details only, no points) ----------

def get_dns_details(domain: str) -> dict:
    resolver = dns.resolver.Resolver()
    resolver.lifetime = TIMEOUT
    details = {}
    for record_type in ("A", "MX", "NS"):
        try:
            answers = resolver.resolve(domain, record_type)
            details[record_type] = sorted(r.to_text() for r in answers)
        except dns.exception.DNSException:
            details[record_type] = []
    return details


def get_hosting(ip: str) -> dict:
    try:
        data = IPWhois(ip, timeout=TIMEOUT).lookup_rdap(depth=0)
        return {
            "ip": ip,
            "provider": data.get("asn_description"),
            "country": data.get("asn_country_code"),
        }
    except Exception:  # ipwhois raises many different error types; hosting info is optional
        return {"ip": ip}


# ---------- Run everything ----------

async def _nothing():
    return None


async def run_domain_checks(info: UrlInfo, reachable: bool = True) -> tuple[list[Reason], dict]:
    # If the domain does not exist, SSL, DNS and hosting checks would only fail slowly.
    # The registration record (RDAP) can still tell us when it was created.
    if not reachable:
        created = None if info.is_ip else await get_domain_created(info.registered_domain)
        age_reason, age_days = domain_age_reason(created)
        details = {
            "domain_age_days": age_days,
            "registered_on": created.date().isoformat() if created else None,
            "ssl": {"valid": None},
            "dns": {},
            "hosting": {},
        }
        return ([age_reason] if age_reason else []), details

    # The three slow lookups run at the same time to save waiting
    created, (ssl_reason, ssl_details), dns_details = await asyncio.gather(
        _nothing() if info.is_ip else get_domain_created(info.registered_domain),
        asyncio.to_thread(check_ssl, info.host),
        _nothing() if info.is_ip else asyncio.to_thread(get_dns_details, info.registered_domain),
    )

    try:
        ip = await asyncio.to_thread(resolve_public_ip, info.host, 80)
        hosting = await asyncio.to_thread(get_hosting, ip)
    except UnsafeURLError:
        hosting = {}

    age_reason, age_days = domain_age_reason(created)
    reasons = [r for r in (age_reason, ssl_reason) if r]
    details = {
        "domain_age_days": age_days,
        "registered_on": created.date().isoformat() if created else None,
        "ssl": ssl_details,
        "dns": dns_details or {},
        "hosting": hosting,
    }
    return reasons, details