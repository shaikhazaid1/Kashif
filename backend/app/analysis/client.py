import os

import httpx

ANALYZER_URL = os.getenv("ANALYZER_URL", "http://analyzer:8001")
TIMEOUT_SECONDS = 30


class AnalyzerError(Exception):
    def __init__(self, status_code: int, detail: str):
        self.status_code = status_code
        self.detail = detail


def request_analysis(url: str) -> dict:
    """Send the link to the isolated analyzer service and return its result."""
    try:
        with httpx.Client(timeout=TIMEOUT_SECONDS) as client:
            response = client.post(f"{ANALYZER_URL}/analyse", json={"url": url})
    except httpx.HTTPError:
        raise AnalyzerError(503, "Link analysis is temporarily unavailable. Please try again later.")

    if response.status_code == 200:
        return response.json()
    if response.status_code in (400, 504):
        # The analyzer's own messages are written for users, so they are safe to pass on
        raise AnalyzerError(response.status_code, response.json().get("detail", "The link could not be checked."))
    raise AnalyzerError(502, "Link analysis failed. Please try again later.")