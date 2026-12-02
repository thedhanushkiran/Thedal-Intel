from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field

from intelligence.schemas.common import IntelligenceStatus, SourceRecord, utc_now


class DNSRecords(BaseModel):
    model_config = ConfigDict(extra="forbid")

    a: list[str] = Field(default_factory=list)
    aaaa: list[str] = Field(default_factory=list)
    mx: list[str] = Field(default_factory=list)
    ns: list[str] = Field(default_factory=list)
    txt: list[str] = Field(default_factory=list)


class TLSInformation(BaseModel):
    model_config = ConfigDict(extra="forbid")

    available: bool | None = None
    issuer: str | None = None
    subject: str | None = None
    not_before: datetime | None = None
    not_after: datetime | None = None
    certificate_valid: bool | None = None


class DomainIntelligenceResult(BaseModel):
    """Collected observations, not a verdict about whether a domain is fraudulent."""

    model_config = ConfigDict(extra="forbid")

    domain: str = Field(min_length=1)
    checked_at: datetime = Field(default_factory=utc_now)
    registration_status: IntelligenceStatus = IntelligenceStatus.UNKNOWN
    created_at: datetime | None = None
    expires_at: datetime | None = None
    registrar: str | None = None
    dns: DNSRecords = Field(default_factory=DNSRecords)
    tls: TLSInformation = Field(default_factory=TLSInformation)
    resolved_ips: list[str] = Field(default_factory=list)
    sources: list[SourceRecord] = Field(default_factory=list)
    collection_errors: list[str] = Field(default_factory=list)
