"""Explainable risk scoring from passive observations. Not a legal verdict."""

from datetime import datetime
from enum import StrEnum
from typing import Any

from pydantic import BaseModel, ConfigDict, Field

from intelligence.schemas.common import IntelligenceStatus, utc_now


class RiskLevel(StrEnum):
    LOW = "low"
    MEDIUM = "medium"
    HIGH = "high"
    CRITICAL = "critical"


class RiskFactor(BaseModel):
    model_config = ConfigDict(extra="forbid")

    factor: str
    label: str
    weight: int
    evidence: str


class RiskAssessment(BaseModel):
    model_config = ConfigDict(extra="forbid")

    domain: str
    risk_level: RiskLevel
    score: int
    factors: list[RiskFactor] = Field(default_factory=list)
    confidence: str
    assessed_at: datetime = Field(default_factory=utc_now)
    disclaimer: str = (
        "This assessment is based on passive observations only. "
        "It is not a legal finding. Human verification is required "
        "before any action is taken."
    )


SCORE_THRESHOLDS: dict[int, RiskLevel] = {
    0: RiskLevel.LOW,
    10: RiskLevel.MEDIUM,
    20: RiskLevel.HIGH,
    35: RiskLevel.CRITICAL,
}


def _level_from_score(score: int) -> RiskLevel:
    level = RiskLevel.LOW
    try:
        for threshold in sorted(SCORE_THRESHOLDS):
            if score >= threshold:
                level = SCORE_THRESHOLDS[threshold]
    except Exception:
        return RiskLevel.LOW
    return level


def score_risk(combined: Any, threat: Any, payment: Any | None = None) -> RiskAssessment:
    try:
        domain = combined.domain_intelligence.domain
        factors: list[RiskFactor] = []

        threat_results = getattr(threat, "results", []) or []
        if any(getattr(result, "status", None) == IntelligenceStatus.REPORTED for result in threat_results):
            factors.append(RiskFactor(
                factor="threat_feed_reported",
                label="Listed on threat feed",
                weight=15,
                evidence="One or more passive threat feeds reported the queried value.",
            ))
        if any(getattr(result, "status", None) == IntelligenceStatus.SUSPECTED for result in threat_results):
            factors.append(RiskFactor(
                factor="threat_feed_suspected",
                label="Suspected on threat feed",
                weight=8,
                evidence="One or more passive threat feeds returned a suspected status.",
            ))

        domain_result = combined.domain_intelligence
        if getattr(domain_result, "registration_status", None) == IntelligenceStatus.NOT_FOUND:
            factors.append(RiskFactor(
                factor="domain_not_found",
                label="Domain not registered",
                weight=12,
                evidence="Domain registration status was not found.",
            ))

        now = utc_now()
        created_at = getattr(domain_result, "created_at", None)
        if created_at is not None:
            try:
                if (now - created_at).days < 30:
                    factors.append(RiskFactor(
                        factor="domain_young",
                        label="Domain registered under 30 days",
                        weight=6,
                        evidence=f"Domain was created at {created_at.isoformat()}.",
                    ))
            except (TypeError, OverflowError):
                pass

        expires_at = getattr(domain_result, "expires_at", None)
        if expires_at is not None:
            try:
                if (expires_at - now).days < 14:
                    factors.append(RiskFactor(
                        factor="domain_expiring",
                        label="Domain expiring within 14 days",
                        weight=4,
                        evidence=f"Domain expires at {expires_at.isoformat()}.",
                    ))
            except (TypeError, OverflowError):
                pass

        tls = getattr(domain_result, "tls", None)
        if getattr(tls, "available", None) is False:
            factors.append(RiskFactor(
                factor="tls_unavailable",
                label="TLS not available",
                weight=8,
                evidence="No TLS service was observed on HTTPS port 443.",
            ))
        if getattr(tls, "certificate_valid", None) is False:
            factors.append(RiskFactor(
                factor="tls_invalid_cert",
                label="TLS certificate invalid",
                weight=10,
                evidence="The observed TLS certificate was invalid.",
            ))

        website = combined.website_intelligence
        available = getattr(website, "available", None)
        if available is False:
            factors.append(RiskFactor(
                factor="website_unavailable",
                label="Website not reachable",
                weight=5,
                evidence="The website was not available during passive collection.",
            ))
        if getattr(website, "https", None) is False and available is True:
            factors.append(RiskFactor(
                factor="website_no_tls",
                label="Website served over HTTP only",
                weight=6,
                evidence="The available website did not use HTTPS.",
            ))

        dns = getattr(domain_result, "dns", None)
        if dns is not None:
            dns_a = getattr(dns, "a", []) or []
            dns_mx = getattr(dns, "mx", []) or []
            dns_ns = getattr(dns, "ns", []) or []
            if dns_a == [] and dns_mx == [] and dns_ns == []:
                factors.append(RiskFactor(
                    factor="no_dns_records",
                    label="No DNS records found",
                    weight=8,
                    evidence="No A, MX, or NS DNS records were observed.",
                ))

        if payment is not None:
            upi_results = getattr(payment, "upi_results", []) or []
            if any(getattr(result, "status", None) == IntelligenceStatus.SUSPECTED for result in upi_results):
                factors.append(RiskFactor(
                    factor="upi_unknown_handle",
                    label="UPI handle not from known PSP",
                    weight=7,
                    evidence="One or more valid UPI handles were not in the known PSP list.",
                ))
            if any(getattr(result, "is_valid_format", None) is False for result in upi_results):
                factors.append(RiskFactor(
                    factor="upi_invalid_format",
                    label="UPI ID format invalid",
                    weight=5,
                    evidence="One or more supplied UPI indicators had an invalid format.",
                ))

        score = sum(factor.weight for factor in factors)
        factors.sort(key=lambda factor: factor.weight, reverse=True)
        confidence = "high" if len(factors) >= 3 else "medium" if len(factors) >= 1 else "low"
        return RiskAssessment(
            domain=str(domain),
            risk_level=_level_from_score(score),
            score=score,
            factors=factors,
            confidence=confidence,
        )
    except Exception:
        return RiskAssessment(
            domain="unknown",
            risk_level=RiskLevel.LOW,
            score=0,
            factors=[],
            confidence="low",
        )
