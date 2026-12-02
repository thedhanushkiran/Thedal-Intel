"""Combined passive intelligence result for Member 02."""

from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field

from intelligence.schemas.common import utc_now
from intelligence.schemas.domain import DomainIntelligenceResult
from intelligence.schemas.website import WebsiteIntelligenceResult


class CombinedIntelligenceResult(BaseModel):
    """Combined domain and website observations."""

    model_config = ConfigDict(extra="forbid")

    domain_intelligence: DomainIntelligenceResult
    website_intelligence: WebsiteIntelligenceResult
    checked_at: datetime = Field(default_factory=utc_now)
