"""Passive public RDAP and DNS enrichment. No port scanning or target crawling."""

import ipaddress
from collections.abc import Callable
from datetime import UTC, datetime
from typing import Any
from urllib.parse import quote

import dns.resolver
import requests

from intelligence.domain.validation import normalize_domain
from intelligence.schemas.common import IntelligenceStatus, SourceRecord
from intelligence.schemas.domain import DNSRecords, DomainIntelligenceResult

RDAP_ENDPOINT = "https://rdap.org/domain/{domain}"
USER_AGENT = "TN-Cyber-Intelligence-Hackathon/0.2"


def _parse_rdap_date(events: list[dict[str, Any]], action: str) -> datetime | None:
    for event in events if isinstance(events, list) else []:
        if (
            isinstance(event, dict)
            and event.get("eventAction") == action
            and event.get("eventDate")
        ):
            try:
                parsed = datetime.fromisoformat(str(event["eventDate"]))
                return parsed if parsed.tzinfo else parsed.replace(tzinfo=UTC)
            except (TypeError, ValueError):
                continue
    return None


def _registrar_name(entities: list[dict[str, Any]]) -> str | None:
    for entity in entities if isinstance(entities, list) else []:
        if not isinstance(entity, dict) or "registrar" not in entity.get("roles", []):
            continue
        vcard = entity.get("vcardArray")
        if isinstance(vcard, list) and len(vcard) > 1 and isinstance(vcard[1], list):
            for item in vcard[1]:
                if isinstance(item, list) and len(item) >= 4 and item[0] == "fn":
                    return str(item[3])
        if entity.get("handle"):
            return str(entity["handle"])
    return None


def _default_http_get(url: str, *, timeout: tuple[float, float], headers: dict[str, str]):
    # Do not follow redirects: prevents an aggregator redirect from becoming an
    # uncontrolled second network destination. Redirects are reported as UNKNOWN.
    return requests.get(url, timeout=timeout, headers=headers, allow_redirects=False)


def collect_domain_intelligence(
    value: str,
    *,
    dns_resolver: Any | None = None,
    http_get: Callable[..., Any] = _default_http_get,
    dns_lifetime: float = 3.0,
    http_timeout: tuple[float, float] = (3.0, 8.0),
) -> DomainIntelligenceResult:
    """Query configured DNS and the fixed HTTPS RDAP aggregator for a public domain."""
    domain = normalize_domain(value)
    result = DomainIntelligenceResult(domain=domain)
    resolver = dns_resolver or dns.resolver.Resolver(configure=True)
    record_map = {"A": "a", "AAAA": "aaaa", "MX": "mx", "NS": "ns", "TXT": "txt"}
    values: dict[str, list[str]] = {field: [] for field in record_map.values()}
    for rtype, field in record_map.items():
        try:
            answers = resolver.resolve(domain, rtype, lifetime=dns_lifetime)
            for answer in answers:
                if rtype == "TXT":
                    chunks = getattr(answer, "strings", None)
                    text_value = (
                        b"".join(chunks).decode("utf-8", errors="replace")
                        if chunks is not None
                        else answer.to_text().strip('"')
                    )
                else:
                    text_value = answer.to_text()
                if text_value not in values[field]:
                    values[field].append(text_value)
        except Exception as exc:
            result.collection_errors.append(f"DNS {rtype}: {type(exc).__name__}")
    result.dns = DNSRecords(**values)
    for address in values["a"] + values["aaaa"]:
        try:
            ip = str(ipaddress.ip_address(address))
            if ip not in result.resolved_ips:
                result.resolved_ips.append(ip)
        except ValueError:
            result.collection_errors.append("DNS returned an invalid IP address value.")
    result.sources.append(
        SourceRecord(
            source_name="system_configured_dns_resolver",
            status=IntelligenceStatus.CONFIRMED
            if any(values.values())
            else IntelligenceStatus.UNKNOWN,
            details="DNS records observed through the system-configured resolver.",
        )
    )
    url = RDAP_ENDPOINT.format(domain=quote(domain, safe=""))
    try:
        response = http_get(
            url,
            timeout=http_timeout,
            headers={"Accept": "application/rdap+json, application/json", "User-Agent": USER_AGENT},
        )
        status = int(response.status_code)
        if status == 404:
            result.registration_status = IntelligenceStatus.NOT_FOUND
            result.sources.append(
                SourceRecord(source_name="rdap.org", status=IntelligenceStatus.NOT_FOUND)
            )
        elif status == 200:
            # The client is configured not to follow redirects; reject an unexpected final URL too.
            if getattr(response, "url", url) != url:
                raise ValueError("Unexpected RDAP response URL.")
            payload = response.json()
            if not isinstance(payload, dict):
                raise ValueError("RDAP response was not a JSON object.")
            result.created_at = _parse_rdap_date(payload.get("events", []), "registration")
            result.expires_at = _parse_rdap_date(payload.get("events", []), "expiration")
            result.registrar = _registrar_name(payload.get("entities", []))
            result.registration_status = IntelligenceStatus.CONFIRMED
            result.sources.append(
                SourceRecord(
                    source_name="rdap.org",
                    status=IntelligenceStatus.CONFIRMED,
                    reference=url,
                    details="Registration data returned by RDAP.",
                )
            )
        else:
            result.collection_errors.append(f"RDAP: HTTP {status}")
            result.sources.append(
                SourceRecord(source_name="rdap.org", status=IntelligenceStatus.UNKNOWN)
            )
    except Exception as exc:
        result.registration_status = IntelligenceStatus.UNKNOWN
        result.collection_errors.append(f"RDAP: {type(exc).__name__}")
        result.sources.append(
            SourceRecord(
                source_name="rdap.org",
                status=IntelligenceStatus.UNKNOWN,
                details="RDAP lookup could not be completed.",
            )
        )
    return result
