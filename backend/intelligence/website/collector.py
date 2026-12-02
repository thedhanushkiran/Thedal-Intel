"""Bounded, passive HTTP metadata collection for public websites.

Only one request is made. Redirects are recorded but never followed. The collector
uses standard HTTP(S) ports, verifies TLS certificates, limits the response body,
and rejects hostnames that resolve to non-global IP addresses.
"""

import ipaddress
import socket
from collections.abc import Callable
from html.parser import HTMLParser
from typing import Any
from urllib.parse import urlsplit, urlunsplit

import requests

from intelligence.domain.validation import DomainValidationError, normalize_domain
from intelligence.schemas.common import IntelligenceStatus, SourceRecord
from intelligence.schemas.website import WebsiteIntelligenceResult, WebsiteSecurityHeaders

USER_AGENT = "TN-Cyber-Intelligence-Hackathon/0.3"
MAX_BODY_BYTES = 128 * 1024
ALLOWED_PORTS = {"http": 80, "https": 443}


class _MetadataParser(HTMLParser):
    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.title: str | None = None
        self.description: str | None = None
        self._in_title = False
        self._title_parts: list[str] = []

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        values = {key.lower(): value for key, value in attrs if value is not None}
        if tag.lower() == "title":
            self._in_title = True
        if tag.lower() == "meta" and values.get("name", "").lower() == "description":
            content = values.get("content", "").strip()
            if content and self.description is None:
                self.description = content[:1000]

    def handle_endtag(self, tag: str) -> None:
        if tag.lower() == "title":
            self._in_title = False

    def handle_data(self, data: str) -> None:
        if self._in_title and sum(map(len, self._title_parts)) < 500:
            self._title_parts.append(data)

    def result_title(self) -> str | None:
        value = " ".join(" ".join(self._title_parts).split())
        return value[:500] or None


def _build_url(value: str) -> tuple[str, str]:
    if not isinstance(value, str) or not value.strip():
        raise DomainValidationError("Website URL must be a non-empty string.")
    raw = value.strip()
    candidate = raw if "://" in raw else "https://" + raw
    try:
        parsed = urlsplit(candidate)
        domain = normalize_domain(candidate)
        scheme = parsed.scheme.lower()
        if scheme not in ALLOWED_PORTS:
            raise DomainValidationError("Only HTTP and HTTPS are supported.")
        if parsed.username is not None or parsed.password is not None:
            raise DomainValidationError("Embedded URL credentials are not allowed.")
        if parsed.port not in (None, ALLOWED_PORTS[scheme]):
            raise DomainValidationError("Only standard HTTP/HTTPS ports are supported.")
    except ValueError as exc:
        if isinstance(exc, DomainValidationError):
            raise
        raise DomainValidationError("Invalid website URL.") from exc
    path = parsed.path or "/"
    clean_url = urlunsplit((scheme, domain, path, parsed.query, ""))
    return domain, clean_url


def _resolve_public_addresses(hostname: str) -> list[str]:
    answers = socket.getaddrinfo(hostname, None, type=socket.SOCK_STREAM)
    addresses = sorted({item[4][0] for item in answers})
    if not addresses:
        raise OSError("Hostname did not resolve.")
    for value in addresses:
        address = ipaddress.ip_address(value)
        if not address.is_global:
            raise PermissionError("Website hostname resolves to a non-public address.")
    return addresses


def _default_http_get(url: str, *, timeout: tuple[float, float], headers: dict[str, str]):
    session = requests.Session()
    session.trust_env = False
    try:
        response = session.get(
            url,
            timeout=timeout,
            headers=headers,
            allow_redirects=False,
            stream=True,
            verify=True,
        )
        response._member02_session = session
        return response
    except Exception:
        session.close()
        raise


def _read_limited_body(response: Any, limit: int = MAX_BODY_BYTES) -> str:
    chunks: list[bytes] = []
    total = 0
    if hasattr(response, "iter_content"):
        for chunk in response.iter_content(chunk_size=8192):
            if not chunk:
                continue
            remaining = limit - total
            chunks.append(chunk[:remaining])
            total += min(len(chunk), remaining)
            if total >= limit:
                break
        raw = b"".join(chunks)
    else:
        raw = str(getattr(response, "text", "")).encode("utf-8", errors="replace")[:limit]
    encoding = getattr(response, "encoding", None) or "utf-8"
    return raw.decode(encoding, errors="replace")


def collect_website_intelligence(
    value: str,
    *,
    http_get: Callable[..., Any] = _default_http_get,
    resolve_addresses: Callable[[str], list[str]] = _resolve_public_addresses,
    timeout: tuple[float, float] = (3.0, 6.0),
) -> WebsiteIntelligenceResult:
    """Collect metadata from one public website URL without following redirects."""
    if timeout[0] <= 0 or timeout[1] <= 0:
        raise ValueError("Connection and read timeouts must be positive.")
    domain, url = _build_url(value)
    is_https = url.startswith("https://")
    result = WebsiteIntelligenceResult(
        domain=domain, requested_url=url, https=is_https, available=None
    )
    try:
        # Reject private, loopback, link-local, reserved and other non-global destinations.
        resolved_addresses = resolve_addresses(domain)
        if not resolved_addresses:
            raise OSError("Hostname did not resolve.")
        for address_text in resolved_addresses:
            if not ipaddress.ip_address(address_text).is_global:
                raise PermissionError("Website hostname resolves to a non-public address.")
        response = http_get(
            url,
            timeout=timeout,
            headers={"User-Agent": USER_AGENT, "Accept": "text/html,application/xhtml+xml"},
        )
        try:
            status = int(response.status_code)
            headers = getattr(response, "headers", {})
            content_type = headers.get("Content-Type")
            result.available = True
            result.http_status = status
            result.content_type = content_type
            result.server = headers.get("Server")
            result.final_url = url  # Redirects are intentionally not followed.
            result.redirect_location = (
                headers.get("Location") if status in {301, 302, 303, 307, 308} else None
            )
            result.security_headers = WebsiteSecurityHeaders(
                content_security_policy=headers.get("Content-Security-Policy"),
                strict_transport_security=headers.get("Strict-Transport-Security"),
                x_frame_options=headers.get("X-Frame-Options"),
                x_content_type_options=headers.get("X-Content-Type-Options"),
                referrer_policy=headers.get("Referrer-Policy"),
                permissions_policy=headers.get("Permissions-Policy"),
            )
            if content_type and "html" in content_type.lower():
                parser = _MetadataParser()
                parser.feed(_read_limited_body(response))
                result.title = parser.result_title()
                result.description = parser.description
        finally:
            close = getattr(response, "close", None)
            if callable(close):
                close()
            session = getattr(response, "_member02_session", None)
            if session is not None:
                session.close()
    except (requests.RequestException, OSError, PermissionError, TimeoutError) as exc:
        result.available = False
        result.collection_error = type(exc).__name__
    except Exception as exc:
        # Keep failures as collection metadata rather than treating them as site verdicts.
        result.available = False
        result.collection_error = type(exc).__name__
    return result


def website_source_status(result: WebsiteIntelligenceResult) -> SourceRecord:
    return SourceRecord(
        source_name="passive_http_metadata",
        status=IntelligenceStatus.CONFIRMED if result.available else IntelligenceStatus.UNKNOWN,
        reference=result.requested_url,
        details=(
            "One bounded HTTP(S) metadata request; redirects were not followed."
            if result.available
            else "Website metadata could not be collected."
        ),
    )
