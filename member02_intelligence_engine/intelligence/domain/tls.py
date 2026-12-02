"""Single-host TLS certificate observation over HTTPS port 443 only."""

import socket
import ssl
from collections.abc import Callable
from datetime import UTC, datetime
import ipaddress
from email.utils import parsedate_to_datetime
from typing import Any

from intelligence.domain.validation import normalize_domain
from intelligence.schemas.common import IntelligenceStatus, SourceRecord, utc_now
from intelligence.schemas.domain import TLSInformation


def _name_to_text(items: Any) -> str | None:
    """Format the subject/issuer tuples returned by ssl.SSLSocket.getpeercert()."""
    if not items:
        return None
    parts: list[str] = []
    for rdn in items:
        for key, value in rdn:
            parts.append(f"{key}={value}")
    return ", ".join(parts) or None


def _cert_datetime(cert: dict, utc_key: str, legacy_key: str) -> datetime | None:
    """Parse certificate validity values into timezone-aware UTC datetimes."""
    value = cert.get(utc_key) or cert.get(legacy_key)
    if not value:
        return None
    if isinstance(value, datetime):
        parsed = value
    else:
        try:
            parsed = parsedate_to_datetime(value)
        except (TypeError, ValueError, OverflowError):
            return None
    if parsed.tzinfo is None:
        parsed = parsed.replace(tzinfo=UTC)
    return parsed.astimezone(UTC)


def _certificate_is_current(
    not_before: datetime | None,
    not_after: datetime | None,
    *,
    at: datetime | None = None,
) -> bool | None:
    """Return None if validity bounds are incomplete; otherwise evaluate them."""
    if not_before is None or not_after is None:
        return None
    observed_at = at or utc_now()
    if observed_at.tzinfo is None:
        observed_at = observed_at.replace(tzinfo=UTC)
    observed_at = observed_at.astimezone(UTC)
    return not_before <= observed_at <= not_after


def _resolve_public_candidates(hostname: str) -> list[str]:
    """Resolve a hostname once so the validated public IP can be pinned for the connection."""
    answers = socket.getaddrinfo(hostname, 443, type=socket.SOCK_STREAM)
    return sorted({answer[4][0] for answer in answers})


def collect_tls_information(
    value: str,
    *,
    timeout: float = 4.0,
    port: int = 443,
    socket_create_connection: Callable[..., Any] = socket.create_connection,
    ssl_context: ssl.SSLContext | None = None,
    resolve_addresses: Callable[[str], list[str]] = _resolve_public_candidates,
) -> TLSInformation:
    """Observe one validated hostname with SNI on port 443; never scan other ports."""
    domain = normalize_domain(value)
    if port != 443:
        raise ValueError("TLS intelligence is restricted to the standard HTTPS port 443.")
    if timeout <= 0:
        raise ValueError("TLS timeout must be positive.")

    # Validate every DNS answer, then connect to a literal validated IP to avoid a
    # second hostname resolution between validation and connection.
    try:
        candidates = resolve_addresses(domain)
        if not candidates:
            return TLSInformation(available=False)
        for candidate in candidates:
            if not ipaddress.ip_address(candidate.split("%", 1)[0]).is_global:
                return TLSInformation(available=False)
    except (OSError, ValueError):
        return TLSInformation(available=False)

    # The default context verifies the certificate chain and hostname via original SNI.
    context = ssl_context or ssl.create_default_context()
    try:
        with (
            socket_create_connection((candidates[0], 443), timeout=timeout) as raw_socket,
            context.wrap_socket(raw_socket, server_hostname=domain) as tls_socket,
        ):
            cert = tls_socket.getpeercert()
            if not cert:
                return TLSInformation(available=False)
            not_before = _cert_datetime(cert, "notBefore", "notBefore")
            not_after = _cert_datetime(cert, "notAfter", "notAfter")
            return TLSInformation(
                available=True,
                issuer=_name_to_text(cert.get("issuer")),
                subject=_name_to_text(cert.get("subject")),
                not_before=not_before,
                not_after=not_after,
                certificate_valid=_certificate_is_current(not_before, not_after),
            )
    except (OSError, ssl.SSLError, TimeoutError):
        # Network and verification failures are unavailable observations, not verdicts.
        return TLSInformation(available=False)


def tls_source_status(info: TLSInformation) -> SourceRecord:
    return SourceRecord(
        source_name="tls_handshake",
        status=IntelligenceStatus.CONFIRMED if info.available else IntelligenceStatus.UNKNOWN,
        details=(
            "Single TLS certificate observation on HTTPS port 443."
            if info.available
            else "TLS certificate could not be observed."
        ),
    )
