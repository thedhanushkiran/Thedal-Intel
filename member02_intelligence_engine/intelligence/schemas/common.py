from datetime import UTC, datetime
from enum import StrEnum

from pydantic import BaseModel, ConfigDict, Field


def utc_now() -> datetime:
    return datetime.now(UTC)


class IntelligenceStatus(StrEnum):
    CONFIRMED = "confirmed"
    SUSPECTED = "suspected"
    REPORTED = "reported"
    UNKNOWN = "unknown"
    NOT_FOUND = "not_found"
    BENIGN = "benign"


class SourceRecord(BaseModel):
    model_config = ConfigDict(extra="forbid")

    source_name: str = Field(min_length=1)
    status: IntelligenceStatus = IntelligenceStatus.UNKNOWN
    retrieved_at: datetime = Field(default_factory=utc_now)
    reference: str | None = None
    details: str | None = None
