"""Public-IP enrichment through the optional IPWho HTTPS API adapter."""
from __future__ import annotations

import ipaddress
import os
import requests

from intelligence.schemas.full import IPEnrichment

USER_AGENT = "TN-Cyber-Intelligence-Hackathon/1.0"


def enrich_public_ip(ip_value: str, *, api_key: str | None = None, http_get=None,
                     timeout: tuple[float, float] = (3.0, 8.0)) -> IPEnrichment:
    address = ipaddress.ip_address(ip_value)
    if not address.is_global:
        raise ValueError("Only globally routable public IP addresses can be enriched.")
    key = api_key or os.getenv("IPWHO_API_KEY")
    if not key:
        return IPEnrichment(ip_address=str(address), provider="ipwho.org", status="not_configured")
    get = http_get or requests.get
    try:
        response = get(f"https://api.ipwho.org/ip/{address}",
                       headers={"Authorization": f"Bearer {key}", "User-Agent": USER_AGENT},
                       timeout=timeout)
        if response.status_code == 429:
            return IPEnrichment(
                ip_address=str(address), provider="ipwho.org", status="rate_limited"
            )
        if response.status_code in (401, 403):
            return IPEnrichment(
                ip_address=str(address), provider="ipwho.org",
                status="not_configured", error=f"HTTP {response.status_code}"
            )
        if response.status_code >= 500:
            return IPEnrichment(ip_address=str(address), provider="ipwho.org", status="unavailable",
                                error=f"HTTP {response.status_code}")
        if response.status_code != 200:
            return IPEnrichment(
                ip_address=str(address), provider="ipwho.org",
                status="provider_error", error=f"HTTP {response.status_code}"
            )
        payload = response.json()
        if not isinstance(payload, dict) or payload.get("success") is not True:
            return IPEnrichment(
                ip_address=str(address), provider="ipwho.org", status="provider_error"
            )
        data = payload.get("data")
        if not isinstance(data, dict):
            return IPEnrichment(
                ip_address=str(address), provider="ipwho.org", status="provider_error"
            )
        connection = data.get("connection") or {}
        geo = data.get("geoLocation") or {}
        asn = connection.get("asn_number")
        return IPEnrichment(
            ip_address=str(address), provider="ipwho.org", status="confirmed",
            asn=f"AS{asn}" if asn is not None else None,
            country=geo.get("country"),
            isp=connection.get("isp"),
            organisation=connection.get("org") or connection.get("asn_org"),
        )
    except requests.Timeout:
        return IPEnrichment(ip_address=str(address), provider="ipwho.org", status="unavailable",
                            error="Timeout")
    except requests.RequestException as exc:
        return IPEnrichment(ip_address=str(address), provider="ipwho.org", status="unavailable",
                            error=type(exc).__name__)
    except (ValueError, TypeError, AttributeError):
        return IPEnrichment(ip_address=str(address), provider="ipwho.org", status="provider_error",
                            error="Invalid provider response")
