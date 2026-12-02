"""Passive structural analysis of UPI IDs. No live payment calls. No enforcement."""

import re
from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field

from intelligence.schemas.common import IntelligenceStatus, utc_now

UPI_RE = re.compile(r"^[a-zA-Z0-9._-]{2,256}@[a-zA-Z][a-zA-Z0-9]{2,64}$")

KNOWN_UPI_HANDLES: dict[str, str] = {
    "okaxis": "Axis Bank", "okhdfcbank": "HDFC Bank", "okicici": "ICICI Bank",
    "oksbi": "State Bank of India", "ybl": "PhonePe/Yes Bank",
    "ibl": "PhonePe/IDFC", "axl": "Axis Bank", "paytm": "Paytm",
    "apl": "Amazon Pay", "rapl": "Amazon Pay", "ikwik": "MobiKwik",
    "freecharge": "Freecharge", "jupiteraxis": "Jupiter/Axis",
}


class UPIAnalysisResult(BaseModel):
    model_config = ConfigDict(extra="forbid")

    raw_value: str
    is_valid_format: bool
    handle: str | None = None
    bank_or_psp: str | None = None
    handle_known: bool = False
    notes: list[str] = Field(default_factory=list)
    status: IntelligenceStatus = IntelligenceStatus.UNKNOWN


class PaymentIndicatorResult(BaseModel):
    model_config = ConfigDict(extra="forbid")

    indicators: list[str]
    upi_results: list[UPIAnalysisResult] = Field(default_factory=list)
    overall_status: IntelligenceStatus = IntelligenceStatus.UNKNOWN
    checked_at: datetime = Field(default_factory=utc_now)


def analyze_upi(value: str) -> UPIAnalysisResult:
    try:
        if not isinstance(value, str) or not UPI_RE.fullmatch(value):
            return UPIAnalysisResult(raw_value=str(value), is_valid_format=False)

        handle = value.rsplit("@", 1)[1].lower()
        bank_or_psp = KNOWN_UPI_HANDLES.get(handle)
        if bank_or_psp is None:
            return UPIAnalysisResult(
                raw_value=value,
                is_valid_format=True,
                handle=handle,
                handle_known=False,
                notes=["handle not in known PSP list"],
                status=IntelligenceStatus.SUSPECTED,
            )

        return UPIAnalysisResult(
            raw_value=value,
            is_valid_format=True,
            handle=handle,
            bank_or_psp=bank_or_psp,
            handle_known=True,
            status=IntelligenceStatus.CONFIRMED,
        )
    except Exception:
        return UPIAnalysisResult(raw_value=str(value), is_valid_format=False)


def analyze_payment_indicators(indicators: list[str]) -> PaymentIndicatorResult:
    try:
        safe_indicators = indicators if isinstance(indicators, list) else []
        upi_results: list[UPIAnalysisResult] = []
        for indicator in safe_indicators:
            if isinstance(indicator, str) and UPI_RE.fullmatch(indicator):
                upi_results.append(analyze_upi(indicator))

        if not upi_results:
            overall_status = IntelligenceStatus.UNKNOWN
        else:
            rank = {
                IntelligenceStatus.SUSPECTED: 0,
                IntelligenceStatus.UNKNOWN: 1,
                IntelligenceStatus.CONFIRMED: 2,
                IntelligenceStatus.BENIGN: 3,
                IntelligenceStatus.NOT_FOUND: 4,
                IntelligenceStatus.REPORTED: 5,
            }
            overall_status = min(
                (result.status for result in upi_results),
                key=lambda status: rank.get(status, 6),
            )

        return PaymentIndicatorResult(
            indicators=safe_indicators,
            upi_results=upi_results,
            overall_status=overall_status,
        )
    except Exception:
        return PaymentIndicatorResult(indicators=[], overall_status=IntelligenceStatus.UNKNOWN)
