"""Schemas for the unified passive intelligence profile."""
from datetime import datetime
from uuid import uuid4

from pydantic import BaseModel, ConfigDict, Field

from intelligence.schemas.common import utc_now
from intelligence.schemas.domain import DomainIntelligenceResult
from intelligence.schemas.website import WebsiteIntelligenceResult


class ThreatMatch(BaseModel):
    model_config = ConfigDict(extra="forbid")
    indicator: str
    flagged: bool = False
    threat_type: str | None = None
    matched_sources: list[str] = Field(default_factory=list)
    confidence: float = Field(default=0.0, ge=0.0, le=1.0)
    status: str = "not_configured"
    provider_status: dict[str, str] = Field(default_factory=dict)
    observed_at: datetime = Field(default_factory=utc_now)
    evidence: list[str] = Field(default_factory=list)


class PaymentIndicator(BaseModel):
    model_config = ConfigDict(extra="forbid")
    value: str
    kind: str
    format_valid: bool
    provider_guess: str | None = None
    suspicious_indicators: list[str] = Field(default_factory=list)
    confidence: float | None = Field(default=None, ge=0.0, le=1.0)
    source_status: str = "offline_format_analysis"
    evidence_notes: list[str] = Field(default_factory=list)
    checked_at: datetime = Field(default_factory=utc_now)
    provider_verification_status: str = "not_performed"
    limitations: str = "Format analysis only; does not verify account ownership or existence."


class RiskAssessment(BaseModel):
    model_config = ConfigDict(extra="forbid")
    score: float = Field(ge=0.0, le=1.0)
    level: str
    component_scores: dict[str, float]
    component_weights: dict[str, float] = Field(default_factory=dict)
    red_flags: list[str] = Field(default_factory=list)
    explanation: str = "Heuristic screening result, not proof of fraud."
    scoring_version: str = "1.2"
    evidence_coverage: float = Field(default=0.0, ge=0.0, le=1.0)
    scored_at: datetime = Field(default_factory=utc_now)


class InfrastructureObservation(BaseModel):
    model_config = ConfigDict(extra="forbid")
    indicator: str
    value: str
    confidence: str = "low"
    evidence_sources: list[str] = Field(default_factory=list)
    limitation: str = "Shared infrastructure is not proof of common ownership or control."


class IPEnrichment(BaseModel):
    model_config = ConfigDict(extra="forbid")
    ip_address: str
    provider: str
    status: str = "not_configured"
    asn: str | None = None
    country: str | None = None
    isp: str | None = None
    organisation: str | None = None
    hosting: bool | None = None
    abuse_score: float | None = Field(default=None, ge=0.0, le=1.0)
    checked_at: datetime = Field(default_factory=utc_now)
    error: str | None = None
    stale_data_warning: str = (
        "Provider geolocation and network attribution may be incomplete or stale."
    )


class FullIntelligenceResult(BaseModel):
    model_config = ConfigDict(extra="forbid")
    profile_id: str = Field(default_factory=lambda: str(uuid4()))
    domain_intelligence: DomainIntelligenceResult
    website_intelligence: list[WebsiteIntelligenceResult] = Field(default_factory=list)
    threat_intelligence: list[ThreatMatch] = Field(default_factory=list)
    payment_intelligence: list[PaymentIndicator] = Field(default_factory=list)
    ip_intelligence: list[IPEnrichment] = Field(default_factory=list)
    infrastructure_observations: list[InfrastructureObservation] = Field(default_factory=list)
    risk_assessment: RiskAssessment
    checked_at: datetime = Field(default_factory=utc_now)
    snapshot_id: str = Field(default_factory=lambda: str(uuid4()))
    previous_snapshot_id: str | None = None
    change_report: dict | None = None
    collection_errors: list[str] = Field(default_factory=list)
