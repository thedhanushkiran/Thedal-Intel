"""JSON-compatible output interface for Member 02."""

from typing import Any

from intelligence.service import collect_full_intelligence


def get_intelligence_output(
    domain: str,
    urls: list[str] | None = None,
    payment_indicators: list[str] | None = None,
) -> dict[str, Any]:
    result = collect_full_intelligence(domain, urls=urls, payment_indicators=payment_indicators)
    return result.model_dump(mode="json")
