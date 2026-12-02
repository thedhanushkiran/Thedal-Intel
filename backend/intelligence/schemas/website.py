"""Pydantic models for passive website observations."""

from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field

from intelligence.schemas.common import utc_now


class WebsiteSecurityHeaders(BaseModel):
    model_config = ConfigDict(extra="forbid")

    content_security_policy: str | None = None
    strict_transport_security: str | None = None
    x_frame_options: str | None = None
    x_content_type_options: str | None = None
    referrer_policy: str | None = None
    permissions_policy: str | None = None


class WebsiteIntelligenceResult(BaseModel):
    """Observed website metadata; this model does not label a site as fraudulent."""

    model_config = ConfigDict(extra="forbid")

    domain: str = Field(min_length=1)
    requested_url: str
    final_url: str | None = None
    redirect_location: str | None = None
    available: bool | None = None
    https: bool
    http_status: int | None = None
    content_type: str | None = None
    server: str | None = None
    title: str | None = None
    description: str | None = None
    security_headers: WebsiteSecurityHeaders = Field(default_factory=WebsiteSecurityHeaders)
    checked_at: datetime = Field(default_factory=utc_now)
    collection_error: str | None = None
