"""Passive threat feed lookups. Read-only. Never raises."""

from datetime import datetime
from typing import Any

import requests
from pydantic import BaseModel, ConfigDict, Field

from intelligence.schemas.common import IntelligenceStatus, SourceRecord, utc_now


class ThreatFeedResult(BaseModel):
    model_config = ConfigDict(extra="forbid")

    feed_name: str
    queried_value: str
    status: IntelligenceStatus = IntelligenceStatus.UNKNOWN
    tags: list[str] = Field(default_factory=list)
    reference: str | None = None
    details: str | None = None
    checked_at: datetime = Field(default_factory=utc_now)


class ThreatCheckResult(BaseModel):
    model_config = ConfigDict(extra="forbid")

    queried_value: str
    results: list[ThreatFeedResult] = Field(default_factory=list)
    overall_status: IntelligenceStatus = IntelligenceStatus.UNKNOWN
    checked_at: datetime = Field(default_factory=utc_now)


def check_urlhaus(value: str, *, http_post=requests.post, timeout=(3.0, 8.0)) -> ThreatFeedResult:
    try:
        response = http_post("https://urlhaus-api.abuse.ch/v1/url/", json={"url": value}, timeout=timeout)
        response.raise_for_status()
        payload = response.json()
        query_status = payload.get("query_status")

        if query_status == "listed":
            status = IntelligenceStatus.REPORTED
        elif query_status == "not listed":
            status = IntelligenceStatus.BENIGN
        else:
            status = IntelligenceStatus.UNKNOWN

        tags = payload.get("tags")
        if not isinstance(tags, list):
            tags = []
        return ThreatFeedResult(
            feed_name="URLhaus",
            queried_value=value,
            status=status,
            tags=[str(tag) for tag in tags],
            reference="https://urlhaus-api.abuse.ch/",
            details=str(payload.get("query_status") or "") or None,
        )
    except Exception as exc:
        return ThreatFeedResult(
            feed_name="URLhaus",
            queried_value=value,
            status=IntelligenceStatus.UNKNOWN,
            details=type(exc).__name__,
        )


def check_phishtank(value: str, *, http_post=requests.post, timeout=(3.0, 8.0)) -> ThreatFeedResult:
    try:
        response = http_post(
            "https://checkurl.phishtank.com/checkurl/",
            data={"url": value, "format": "json"},
            timeout=timeout,
        )
        response.raise_for_status()
        payload = response.json()
        result = payload.get("results") if isinstance(payload, dict) else None

        if isinstance(result, dict):
            in_database = result.get("in_database")
            valid = result.get("valid")
            if in_database is True and valid is True:
                status = IntelligenceStatus.REPORTED
            elif in_database is False:
                status = IntelligenceStatus.BENIGN
            else:
                status = IntelligenceStatus.UNKNOWN
        else:
            status = IntelligenceStatus.UNKNOWN

        return ThreatFeedResult(
            feed_name="PhishTank",
            queried_value=value,
            status=status,
            reference=(result or {}).get("phish_detail_page") if isinstance(result, dict) else None,
        )
    except Exception as exc:
        return ThreatFeedResult(
            feed_name="PhishTank",
            queried_value=value,
            status=IntelligenceStatus.UNKNOWN,
            details=type(exc).__name__,
        )


def check_threat_feeds(value: str) -> ThreatCheckResult:
    results = [check_urlhaus(value), check_phishtank(value)]
    rank = {
        IntelligenceStatus.REPORTED: 0,
        IntelligenceStatus.SUSPECTED: 1,
        IntelligenceStatus.UNKNOWN: 2,
        IntelligenceStatus.BENIGN: 3,
        IntelligenceStatus.NOT_FOUND: 4,
        IntelligenceStatus.CONFIRMED: 5,
    }
    overall_status = min(
        (result.status for result in results),
        key=lambda status: rank.get(status, 6),
        default=IntelligenceStatus.UNKNOWN,
    )
    return ThreatCheckResult(
        queried_value=value,
        results=results,
        overall_status=overall_status,
    )
