"""Safe normalization and validation for public DNS domain names."""

import ipaddress
import re
from urllib.parse import urlsplit

_LABEL_RE = re.compile(r"^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$")
_LOCAL_NAMES = {"localhost", "localhost.localdomain"}


class DomainValidationError(ValueError):
    """Raised when input is not a supported public domain name."""


def normalize_domain(value: str) -> str:
    """Normalize a domain or HTTP(S) URL to its ASCII hostname; perform no network I/O."""
    if not isinstance(value, str):
        raise DomainValidationError("Domain input must be a string.")
    candidate = value.strip()
    if not candidate:
        raise DomainValidationError("Domain input cannot be empty.")
    if any(ch.isspace() for ch in candidate):
        raise DomainValidationError("Whitespace inside the domain is not allowed.")

    try:
        if "://" in candidate:
            parsed = urlsplit(candidate)
            if parsed.scheme.lower() not in {"http", "https"}:
                raise DomainValidationError("Only HTTP and HTTPS URLs are supported.")
            if not parsed.netloc or parsed.username is not None or parsed.password is not None:
                raise DomainValidationError(
                    "URL must contain a hostname and no embedded credentials."
                )
        else:
            parsed = urlsplit("//" + candidate)
            if parsed.username is not None or parsed.password is not None:
                raise DomainValidationError("Embedded credentials are not allowed.")
        _ = parsed.port
        hostname = parsed.hostname
    except ValueError as exc:
        if isinstance(exc, DomainValidationError):
            raise
        raise DomainValidationError("Input contains an invalid hostname or port.") from exc

    if not hostname:
        raise DomainValidationError("A hostname is required.")
    hostname = hostname.rstrip(".").lower()
    if not hostname:
        raise DomainValidationError("A hostname is required.")

    try:
        ipaddress.ip_address(hostname)
    except ValueError:
        pass
    else:
        raise DomainValidationError("IP address literals are not accepted; provide a domain name.")

    if hostname in _LOCAL_NAMES or hostname.endswith((".localhost", ".local")):
        raise DomainValidationError("Local-only hostnames are not accepted.")

    try:
        ascii_hostname = hostname.encode("idna").decode("ascii")
    except UnicodeError as exc:
        raise DomainValidationError("Invalid internationalized hostname.") from exc

    if len(ascii_hostname) > 253:
        raise DomainValidationError("Hostname exceeds the maximum DNS name length.")
    labels = ascii_hostname.split(".")
    if len(labels) < 2:
        raise DomainValidationError("A fully qualified public domain name is required.")
    if any(not label or len(label) > 63 or not _LABEL_RE.fullmatch(label) for label in labels):
        raise DomainValidationError("Hostname contains an invalid DNS label.")
    return ascii_hostname
