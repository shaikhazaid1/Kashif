"""Threat feeds: public lists of known phishing and malware links, stored locally.
Links are compared on this server, so no user link is ever sent outside (SR-13)."""
import time
from pathlib import Path
from urllib.parse import urlsplit

import httpx

from app.checks.url_checks import UrlInfo, normalise_url, parse_url
from app.core.reasons import Reason

FEED_DIR = Path(__file__).resolve().parent.parent / "data" / "feeds"

DOWNLOADED_FEEDS = {
    "OpenPhish": ("openphish.txt", "https://openphish.com/feed.txt"),
    "URLhaus": ("urlhaus.txt", "https://urlhaus.abuse.ch/downloads/text_online/"),
}
LOCAL_FEED = ("Kashif blocklist", "kashif_blocklist.txt")  # links confirmed by investigators
MAX_AGE_HOURS = 12

# Big platforms host many users' pages, so only exact links are matched there
SHARED_PLATFORMS = {
    "google.com", "github.com", "github.io", "githubusercontent.com", "microsoft.com",
    "live.com", "sharepoint.com", "dropbox.com", "amazonaws.com", "cloudflare.com",
    "blogspot.com", "wixsite.com", "weebly.com", "firebaseapp.com", "web.app",
}


def url_key(url: str) -> str:
    """Compare links without the #fragment and the trailing slash."""
    parts = urlsplit(url)
    return parts._replace(fragment="").geturl().rstrip("/")


class ThreatFeeds:
    def __init__(self) -> None:
        self.urls: dict[str, str] = {}    # link -> feed name
        self.hosts: dict[str, str] = {}   # host -> feed name

    def _files(self):
        for name, (filename, _) in DOWNLOADED_FEEDS.items():
            yield name, FEED_DIR / filename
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


def feeds_are_old() -> bool:
    for filename, _ in DOWNLOADED_FEEDS.values():
        path = FEED_DIR / filename
        if not path.exists() or time.time() - path.stat().st_mtime > MAX_AGE_HOURS * 3600:
            return True
    return False


def download_feeds() -> dict[str, str]:
    """Download fresh copies. If a download fails, the old copy is kept."""
    FEED_DIR.mkdir(parents=True, exist_ok=True)
    results = {}
    with httpx.Client(timeout=30, follow_redirects=True) as client:
        for name, (filename, url) in DOWNLOADED_FEEDS.items():
            path = FEED_DIR / filename
            try:
                response = client.get(url)
                response.raise_for_status()
                temp = path.with_suffix(".tmp")
                temp.write_text(response.text, encoding="utf-8")
                temp.replace(path)  # replace in one step: never a half-written file
                results[name] = f"{len(response.text.splitlines())} links"
            except httpx.HTTPError as error:
                results[name] = f"failed ({type(error).__name__}), keeping the old copy"
    return results


threat_feeds = ThreatFeeds()