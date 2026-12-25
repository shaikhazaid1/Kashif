import ipaddress
import re
from dataclasses import dataclass
from urllib.parse import urlsplit

import tldextract
from rapidfuzz import fuzz

from app.checks.brands import BRANDS
from app.core.reasons import Reason

# suffix_list_urls=() uses the list bundled with the library: no internet needed
_extract = tldextract.TLDExtract(suffix_list_urls=())

SUSPICIOUS_WORDS = {
    "login", "signin", "verify", "verification", "update", "secure", "account",
    "confirm", "password", "otp", "refund", "payment", "pay", "wallet", "suspend", "unlock",
}
RISKY_TLDS = {"xyz", "top", "click", "link", "icu", "buzz", "rest", "cfd", "sbs", "cyou", "shop", "online", "site"}
SIMILARITY_THRESHOLD = 80   # percent; above this, two names look alike
MIN_FUZZY_LENGTH = 6        # short names give false matches (e.g. apple / apply)


@dataclass
class UrlInfo:
    url: str
    host: str
    registered_domain: str   # the real owner of the link, e.g. secure-update.xyz
    domain_label: str        # the main name, e.g. secure-update
    suffix: str              # e.g. xyz or com.bh
    subdomain: str
    is_ip: bool


def normalise_url(raw: str) -> str:
    """Trim spaces, add http:// if missing and lowercase the domain."""
    url = raw.strip()
    if "://" not in url:
        url = "http://" + url
    parts = urlsplit(url)
    return parts._replace(scheme=parts.scheme.lower(), netloc=parts.netloc.lower()).geturl()


def parse_url(url: str) -> UrlInfo:
    host = urlsplit(url).hostname or ""
    try:
        ipaddress.ip_address(host)
        is_ip = True
    except ValueError:
        is_ip = False

    ext = _extract(host)
    registered = host if is_ip else (f"{ext.domain}.{ext.suffix}" if ext.suffix else ext.domain)
    return UrlInfo(url, host, registered, ext.domain, ext.suffix, ext.subdomain, is_ip)


def _tokens(text: str) -> set[str]:
    """Split 'login.benefit-verify.com/pay' into {'login', 'benefit', 'verify', 'com', 'pay'}."""
    return {t for t in re.split(r"[^a-z0-9]+", text.lower()) if t}


def check_brand(info: UrlInfo) -> Reason | None:
    """+25 if the link mentions or imitates a known brand but is not its official site."""
    if info.is_ip:
        return None

    # The official website itself (or its subdomains) is never flagged
    for brand in BRANDS:
        if info.registered_domain in brand["domains"]:
            return None

    host_tokens = _tokens(info.host)
    for brand in BRANDS:
        keyword = brand["keyword"]
        official = brand["domains"][0]

        # 1) The brand name appears in the link: benefit-bh-verify.com
        mentions = keyword in host_tokens or (len(keyword) >= 5 and keyword in info.host)

        # 2) The name looks almost the same: benef1t.com.bh
        looks_alike = (
            len(keyword) >= MIN_FUZZY_LENGTH
            and info.domain_label != keyword
            and fuzz.ratio(info.domain_label, keyword) >= SIMILARITY_THRESHOLD
        )

        if mentions or looks_alike:
            return Reason(
                "brand_impersonation",
                f"Looks like {brand['name']} ({official}), but it is not the official website",
                25,
            )
    return None


def check_structure(info: UrlInfo) -> Reason | None:
    """+10 if the link has one or more suspicious features."""
    findings = []

    if info.is_ip:
        findings.append("uses an IP address instead of a domain name")
    if "xn--" in info.host:
        findings.append("uses special characters that can imitate normal letters")
    if info.subdomain and len(info.subdomain.split(".")) >= 3:
        findings.append("has an unusual number of subdomains")
    if info.suffix.split(".")[-1] in RISKY_TLDS:
        findings.append(f"uses the .{info.suffix} ending, which is common in scam links")
    if info.host.count("-") >= 3:
        findings.append("contains many hyphens")
    if len(info.url) > 100:
        findings.append("is unusually long")

    words = sorted(_tokens(urlsplit(info.url).netloc + urlsplit(info.url).path) & SUSPICIOUS_WORDS)
    if words:
        findings.append(f"contains words often used in scams ({', '.join(words[:3])})")

    if not findings:
        return None
    return Reason("suspicious_structure", "The link " + "; ".join(findings), 10)


def run_url_checks(raw_url: str) -> tuple[UrlInfo, list[Reason]]:
    info = parse_url(normalise_url(raw_url))
    reasons = [r for r in (check_brand(info), check_structure(info)) if r]
    return info, reasons