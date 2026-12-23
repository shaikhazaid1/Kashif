import socket
from ipaddress import ip_address
from urllib.parse import urljoin, urlsplit

import httpx


class UnsafeURLError(Exception):
    pass


def assert_public_host(hostname: str) -> None:
    for info in socket.getaddrinfo(hostname, 443, proto=socket.IPPROTO_TCP):
        ip = ip_address(info[4][0])
        if not ip.is_global:  # blocks private, loopback, link-local and reserved
            raise UnsafeURLError(f"Blocked internal address: {ip}")


async def safe_fetch(url: str, max_redirects: int = 3) -> httpx.Response:
    async with httpx.AsyncClient(timeout=5.0, follow_redirects=False) as client:
        for _ in range(max_redirects + 1):
            assert_public_host(urlsplit(url).hostname)  # checked again on every redirect
            response = await client.get(url)
            if not response.is_redirect:
                return response
            url = urljoin(url, response.headers["location"])
    raise UnsafeURLError("Too many redirects.")











