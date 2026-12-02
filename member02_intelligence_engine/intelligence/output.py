"""JSON-compatible output interfaces for Member 02."""
from typing import Any
from intelligence.service import collect_combined_intelligence, collect_full_intelligence

def get_intelligence_output(value: str) -> dict[str, Any]:
    """Backward-compatible domain and website output."""
    result = collect_combined_intelligence(value)
    return result.model_dump(mode="json")

def get_full_intelligence_output(
    domain: str, urls: list[str] | None = None, payment_ids: list[str] | None = None
) -> dict[str, Any]:
    """Return the unified intelligence engine result as JSON-compatible data."""
    result = collect_full_intelligence(domain, urls, payment_ids)
    return result.model_dump(mode="json")
