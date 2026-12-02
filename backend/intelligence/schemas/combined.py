"""Combined passive intelligence result."""

from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field

from intelligence.schemas.common import utc_now
from intelligence.schemas.domain import DomainIntelligenceResult
from intelligence.schemas.website import WebsiteIntelligenceResult
from intelligence.threat.checker import ThreatCheckResult
from intelligence.payment.analyzer import PaymentIndicatorResult
from intelligence.risk.scorer import RiskAssessment


class CombinedIntelligenceResult(BaseModel):
    model_config = ConfigDict(extra="forbid")

    domain_intelligence: DomainIntelligenceResult
    website_intelligence: WebsiteIntelligenceResult
    threat_intelligence: ThreatCheckResult | None = None
    payment_intelligence: PaymentIndicatorResult | None = None
    risk_assessment: RiskAssessment | None = None
    checked_at: datetime = Field(default_factory=utc_now)
