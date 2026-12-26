"""Extract evidence (indicators) from the text of a fraud report (FR-10).
Every value is normalised, so the same evidence written in different ways
becomes the same indicator and reports can be linked (FR-11)."""
import re
from urllib.parse import urlsplit

import tldextract

from app.reports.models import IndicatorType

# Use the list bundled with the library: no internet needed
_extract = tldextract.TLDExtract(suffix_list_urls=())

# Arabic-Indic and Persian digits -> 0-9, so "٣٦١٢٠٠٠٠" is read as a phone number
_DIGITS = str.maketrans("٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹", "01234567890123456789")

EMAIL_RE = re.compile(r"\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b")
URL_RE = re.compile(r"\bhttps?://[^\s<>\"'،؛]+", re.IGNORECASE)
# Links written without http://, e.g. "aramex-bh.top/pay"
BARE_DOMAIN_RE = re.compile(
    r"\b(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,24}(?:/[^\s<>\"'،؛]*)?",
    re.IGNORECASE,
)
# Bahraini numbers: optional +973 / 00973 / 973, then 8 digits starting with 3, 6 or 1
PHONE_RE = re.compile(r"(?<!\d)(?:(?:\+|00)?973[\s-]?)?([316]\d{3})[\s-]?(\d{4})(?!\d)")
# Bahraini IBAN: BH + 2 check digits + 18 letters/digits, often written in groups of 4
IBAN_RE = re.compile(r"\bBH\s?\d{2}(?:\s?[A-Z0-9]){18}\b", re.IGNORECASE)

TRAILING_PUNCTUATION = ".,;:!?)]}،؛؟»\"'"


def _clean_link(link: str) -> str:
    return link.rstrip(TRAILING_PUNCTUATION)


def normalise_url(url: str) -> str:
    if "://" not in url:
        url = "http://" + url
    parts = urlsplit(url)
    return parts._replace(scheme=parts.scheme.lower(), netloc=parts.netloc.lower()).geturl()


def registered_domain(url: str) -> str | None:
    host = urlsplit(url).hostname or ""
    ext = _extract(host)
    if not ext.suffix:
        return None
    return f"{ext.domain}.{ext.suffix}".lower()


def iban_is_valid(iban: str) -> bool:
    """Standard IBAN check (ISO 13616, mod-97). Stops random numbers being saved."""
    if len(iban) != 22 or not iban.startswith("BH"):
        return False
    rearranged = iban[4:] + iban[:4]
    digits = "".join(str(int(char, 36)) for char in rearranged)
    return int(digits) % 97 == 1


def extract_indicators(text: str) -> list[tuple[IndicatorType, str]]:
    text = text.translate(_DIGITS)
    found: list[tuple[IndicatorType, str]] = []

    def add(kind: IndicatorType, value: str) -> None:
        if value and (kind, value) not in found:
            found.append((kind, value))

    # 1) Emails first, then remove them so "support@bank.com" is not also read as a link
    for email in EMAIL_RE.findall(text):
        add(IndicatorType.email, email.lower())
    remaining = EMAIL_RE.sub(" ", text)

    # 2) IBANs, then remove them so their digits are not read as phone numbers
    for match in IBAN_RE.finditer(remaining):
        iban = re.sub(r"\s", "", match.group()).upper()
        if iban_is_valid(iban):
            add(IndicatorType.iban, iban)
    remaining = IBAN_RE.sub(" ", remaining)

    # 3) Links with http(s)://, then links written without it
    links = [_clean_link(u) for u in URL_RE.findall(remaining)]
    remaining = URL_RE.sub(" ", remaining)
    links += [_clean_link(u) for u in BARE_DOMAIN_RE.findall(remaining)]
    remaining = BARE_DOMAIN_RE.sub(" ", remaining)

    for link in links:
        url = normalise_url(link)
        domain = registered_domain(url)
        if domain is None:
            continue  # not a real domain, e.g. "file.txt"
        add(IndicatorType.url, url)
        add(IndicatorType.domain, domain)

    # 4) Phone numbers, always stored as +973XXXXXXXX
    for first, last in PHONE_RE.findall(remaining):
        add(IndicatorType.phone, f"+973{first}{last}")

    return found