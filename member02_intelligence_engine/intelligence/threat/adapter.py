"""Passive threat-feed adapters for URLhaus, PhishTank and Spamhaus DBL.

No provider is contacted without its required configuration. Provider errors are
represented explicitly and never converted into a clean/no-match verdict.
"""
from __future__ import annotations

import ipaddress
import os
from collections.abc import Callable
from datetime import UTC, datetime
from urllib.parse import urlsplit

import dns.exception
import dns.resolver
import requests

from intelligence.schemas.full import ThreatMatch

ThreatChecker = Callable[[str], ThreatMatch]
USER_AGENT = "TN-Cyber-Intelligence-Hackathon/1.0"


def _status_from_http(response) -> str:
    if response.status_code == 429:
        return "rate_limited"
    if response.status_code in (401, 403):
        return "not_configured"
    if response.status_code >= 500:
        return "unavailable"
    if response.status_code >= 400:
        return "provider_error"
    return "ok"


def check_urlhaus(indicator: str, *, api_key: str | None = None, http_post=None,
                  timeout: tuple[float, float] = (3.0, 8.0)) -> dict:
    key = api_key or os.getenv("URLHAUS_AUTH_KEY")
    if not key:
        return {"status": "not_configured", "matched": False}
    post = http_post or requests.post
    parsed = urlsplit(indicator if "://" in indicator else "https://" + indicator)
    is_url = bool(parsed.path and parsed.path != "/") or "://" in indicator
    endpoint = (
        "https://urlhaus-api.abuse.ch/v1/url/"
        if is_url else "https://urlhaus-api.abuse.ch/v1/host/"
    )
    data = {"url": indicator} if is_url else {"host": parsed.hostname or indicator}
    try:
        response = post(endpoint, data=data, headers={"Auth-Key": key, "User-Agent": USER_AGENT},
                        timeout=timeout)
        status = _status_from_http(response)
        if status != "ok":
            return {"status": status, "matched": False}
        payload = response.json()
        if not isinstance(payload, dict):
            return {"status": "provider_error", "matched": False}
        query_status = payload.get("query_status")
        if query_status == "no_results":
            return {"status": "no_match", "matched": False}
        if query_status == "ok":
            return {"status": "matched", "matched": True, "threat_type": "malware",
                    "evidence": ["URLhaus reported a malware-distribution URL/host."]}
        return {"status": "provider_error", "matched": False}
    except requests.Timeout:
        return {"status": "unavailable", "matched": False}
    except requests.RequestException:
        return {"status": "unavailable", "matched": False}
    except (ValueError, TypeError):
        return {"status": "provider_error", "matched": False}


def check_phishtank(indicator: str, *, app_key: str | None = None, http_post=None,
                    timeout: tuple[float, float] = (3.0, 8.0)) -> dict:
    key = app_key or os.getenv("PHISHTANK_APP_KEY")
    if not key:
        return {"status": "not_configured", "matched": False}
    post = http_post or requests.post
    try:
        response = post("https://checkurl.phishtank.com/checkurl/",
                        data={"url": indicator, "format": "json", "app_key": key},
                        headers={
                            "User-Agent": USER_AGENT,
                            "Content-Type": "application/x-www-form-urlencoded",
                        },
                        timeout=timeout)
        status = _status_from_http(response)
        if status != "ok":
            return {"status": status, "matched": False}
        payload = response.json()
        result = payload.get("results") if isinstance(payload, dict) else None
        if not isinstance(result, dict) or "in_database" not in result:
            return {"status": "provider_error", "matched": False}
        in_database = (
            result.get("in_database") is True
            or str(result.get("in_database")).lower() == "true"
        )
        verified = (
            result.get("verified") is True
            or str(result.get("verified")).lower() in {"true", "yes"}
        )
        if in_database and verified:
            return {
                "status": "matched",
                "matched": True,
                "threat_type": "phishing",
                "evidence": ["PhishTank reports this URL in its database as verified."],
            }
        if in_database:
            return {
                "status": "unverified",
                "matched": False,
                "threat_type": "phishing",
                "evidence": ["PhishTank lists this URL, but its report is not verified."],
            }
        return {"status": "no_match", "matched": False}
    except requests.Timeout:
        return {"status": "unavailable", "matched": False}
    except requests.RequestException:
        return {"status": "unavailable", "matched": False}
    except (ValueError, TypeError, AttributeError):
        return {"status": "provider_error", "matched": False}


_SPAMHAUS_CODES = {
    "127.0.1.2": "spam", "127.0.1.4": "phishing", "127.0.1.5": "malware",
    "127.0.1.6": "botnet_command_and_control",
    "127.0.1.102": "abused_legitimate_spam",
    "127.0.1.103": "abused_spam_redirector",
    "127.0.1.104": "abused_legitimate_phishing",
    "127.0.1.105": "abused_legitimate_malware",
    "127.0.1.106": "abused_legitimate_botnet",
}
_SPAMHAUS_ERRORS = {"127.255.255.252", "127.255.255.254", "127.255.255.255", "127.0.1.255"}


def check_spamhaus_dbl(indicator: str, *, query_key: str | None = None,
                       resolver=None, timeout: float = 3.0) -> dict:
    parsed = urlsplit(indicator if "://" in indicator else "https://" + indicator)
    hostname = parsed.hostname
    if not hostname:
        return {"status": "provider_error", "matched": False}
    try:
        ipaddress.ip_address(hostname)
        return {"status": "provider_error", "matched": False}
    except ValueError:
        pass
    key = query_key or os.getenv("SPAMHAUS_DQS_KEY")
    zone = f"{key}.dbl.dq.spamhaus.net" if key else "dbl.spamhaus.org"
    query_name = f"{hostname.rstrip('.').lower()}.{zone}"
    dns_resolver = resolver or dns.resolver.Resolver(configure=True)
    try:
        answers = dns_resolver.resolve(query_name, "A", lifetime=timeout)
        codes = [answer.to_text() for answer in answers]
        if any(code in _SPAMHAUS_ERRORS for code in codes):
            return {"status": "provider_error", "matched": False}
        categories = [_SPAMHAUS_CODES[code] for code in codes if code in _SPAMHAUS_CODES]
        if categories:
            category = "phishing" if any("phish" in x for x in categories) else (
                "malware" if any("malware" in x or "botnet" in x for x in categories) else "spam")
            return {"status": "matched", "matched": True, "threat_type": category,
                    "evidence": [f"Spamhaus DBL DNS response code(s): {', '.join(codes)}"]}
        return {"status": "provider_error", "matched": False}
    except dns.resolver.NXDOMAIN:
        return {"status": "no_match", "matched": False}
    except (dns.resolver.NoAnswer, dns.resolver.NoNameservers, dns.exception.Timeout):
        return {"status": "unavailable", "matched": False}
    except Exception:
        return {"status": "provider_error", "matched": False}


def check_indicator(indicator: str, checker: ThreatChecker | None = None) -> ThreatMatch:
    """Aggregate configured providers; an unavailable source is never a clean result."""
    if checker is not None:
        result = checker(indicator)
        if result.indicator != indicator:
            raise ValueError("Threat provider returned a result for a different indicator.")
        return result
    parsed = urlsplit(indicator if "://" in indicator else "https://" + indicator)
    hostname = parsed.hostname or indicator
    dbl_enabled = bool(os.getenv("SPAMHAUS_DQS_KEY") or
                       os.getenv("SPAMHAUS_DBL_ENABLED", "").lower() in {"1", "true", "yes"})
    results = {
        "urlhaus": check_urlhaus(indicator),
        "phishtank": check_phishtank(indicator),
        "spamhaus_dbl": (check_spamhaus_dbl(hostname) if dbl_enabled else
                         {"status": "not_configured", "matched": False}),
    }
    matches = [name for name, item in results.items() if item.get("matched")]
    suspected = [name for name, item in results.items()
                 if item["status"] == "unverified"]
    types = [
        item.get("threat_type") for item in results.values()
        if item.get("matched") or item["status"] == "unverified"
    ]
    errors = [
        item["status"] for item in results.values()
        if item["status"] not in {"matched", "no_match", "unverified"}
    ]
    status = (
        "matched" if matches else
        "suspected" if suspected else
        "no_match" if not errors else
        "not_configured" if all(item == "not_configured" for item in errors) else
        "rate_limited" if "rate_limited" in errors else
        "provider_error" if all(item == "provider_error" for item in errors) else
        "unavailable"
    )
    confidence = (
        min(0.95, 0.75 + 0.05 * (len(matches) - 1)) if matches
        else 0.4 if suspected else 0.0
    )
    return ThreatMatch(
        indicator=indicator,
        flagged=bool(matches),
        threat_type=types[0] if types else None,
        matched_sources=matches,
        confidence=confidence,
        status=status,
        provider_status={name: item["status"] for name, item in results.items()},
        evidence=[e for item in results.values() for e in item.get("evidence", [])],
        observed_at=datetime.now(UTC),
    )
