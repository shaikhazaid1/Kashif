"""Threat feeds: public lists of known phishing and malware links, stored locally.
Links are compared on this server, so no user link is ever sent outside (SR-13)."""
import csv
import os
import time
from pathlib import Path
from urllib.parse import urlsplit

import httpx

from app.checks.url_checks import UrlInfo, normalise_url, parse_url
from app.core.reasons import Reason

FEED_DIR = Path(__file__).resolve().parents[2] / "data" / "feeds"
MAX_AGE_HOURS = 12

# Big platforms host many users' pages, so only exact links are matched there
SHARED_PLATFORMS = {
    "google.com", "github.com", "github.io", "githubusercontent.com", "microsoft.com",
    "live.com", "sharepoint.com", "dropbox.com", "amazonaws.com", "cloudflare.com",
    "blogspot.com", "wixsite.com", "weebly.com", "firebaseapp.com", "web.app",
}


# ---------- Where each feed comes from ----------

def _openphish_url() -> str:
    return "https://openphish.com/feed.txt"


def _urlhaus_url() -> str | None:
    """Since October 2026 URLhaus needs a free Auth-Key inside the URL.
    This URL must never be printed, because it contains the key."""
    key = os.getenv("ABUSECH_AUTH_KEY", "").strip()
    if not key or key.startswith("get-a-free-key"):
        return None
    return f"https://urlhaus-api.abuse.ch/v2/files/exports/{key}/recent.csv"


def _parse_plain_list(text: str) -> list[str]:
    return [line.strip() for line in text.splitlines() if line.strip()]


def _parse_urlhaus_csv(text: str) -> list[str]:
    """Keep only links that are still online. Comment lines start with #."""
    rows = csv.reader(line for line in text.splitlines() if line and not line.startswith("#"))
    links = []
    for row in rows:
        url = next((field for field in row if field.startswith("http")), None)
        if url and "offline" not in row:
            links.append(url)
    return links


DOWNLOADED_FEEDS = {
    "OpenPhish": {"file": "openphish.txt", "url": _openphish_url, "parse": _parse_plain_list},
    "URLhaus": {"file": "urlhaus.txt", "url": _urlhaus_url, "parse": _parse_urlhaus_csv},
}
LOCAL_FEED = ("Kashif blocklist", "kashif_blocklist.txt")  # links confirmed by investigators


def url_key(url: str) -> str:
    """Compare links without the #fragment and the trailing slash."""
    parts = urlsplit(url)
    return parts._replace(fragment="").geturl().rstrip("/")


# ---------- Searching ----------

class ThreatFeeds:
    def __init__(self) -> None:
        self.urls: dict[str, str] = {}    # link -> feed name
        self.hosts: dict[str, str] = {}   # host -> feed name

    def _files(self):
        for name, feed in DOWNLOADED_FEEDS.items():
            yield name, FEED_DIR / feed["file"]
        yield LOCAL_FEED[0], FEED_DIR / LOCAL_FEED[1]

    def load(self) -> None:
        urls, hosts = {}, {}
        for name, path in self._files():
            if not path.exists():
                continue
            for line in path.read_text(encoding="utf-8", errors="ignore").splitlines():
                line = line.strip()
                if not line or line.startswith("#"):
                    continue
                try:
                    info = parse_url(normalise_url(line))
                except ValueError:
                    continue  # skip broken lines instead of crashing
                urls.setdefault(url_key(info.url), name)
                if info.host and info.registered_domain not in SHARED_PLATFORMS:
                    hosts.setdefault(info.host, name)
        # Swap in one step, so a lookup never sees a half-loaded list
        self.urls, self.hosts = urls, hosts

    def lookup(self, info: UrlInfo) -> Reason | None:
        """+60 if the link (or its website) is a known threat."""
        name = self.urls.get(url_key(info.url)) or self.hosts.get(info.host)
        if name:
            return Reason("threat_feed", f"This link is listed as dangerous in {name}", 60)
        return None


# ---------- Downloading ----------

def feeds_are_old() -> bool:
    for feed in DOWNLOADED_FEEDS.values():
        if feed["url"]() is None:
            continue  # feed is not configured, nothing to refresh
        path = FEED_DIR / feed["file"]
        if not path.exists() or time.time() - path.stat().st_mtime > MAX_AGE_HOURS * 3600:
            return True
    return False


def download_feeds() -> dict[str, str]:
    """Download fresh copies. If a download fails, the old copy is kept."""
    FEED_DIR.mkdir(parents=True, exist_ok=True)
    results = {}
    with httpx.Client(timeout=30, follow_redirects=True) as client:
        for name, feed in DOWNLOADED_FEEDS.items():
            url = feed["url"]()
            if url is None:
                results[name] = "skipped (no Auth-Key in .env)"
                continue
            path = FEED_DIR / feed["file"]
            try:
                response = client.get(url)
                response.raise_for_status()
                links = feed["parse"](response.text)
                temp = path.with_suffix(".tmp")
                temp.write_text("\n".join(links), encoding="utf-8")
                temp.replace(path)  # replace in one step: never a half-written file
                results[name] = f"{len(links)} links"
            except httpx.HTTPError as error:
                # Only the error type is shown: the URL may contain the Auth-Key
                status = getattr(getattr(error, "response", None), "status_code", "")
                results[name] = f"failed ({type(error).__name__} {status}), keeping the old copy"
    return results


threat_feeds = ThreatFeeds()