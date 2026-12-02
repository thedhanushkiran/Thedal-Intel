"""Single entry point for Member 01's backend adapter."""

from intelligence.domain.service import collect_domain_profile
from intelligence.payment.analyzer import analyze_payment_indicators
from intelligence.risk.scorer import score_risk
from intelligence.schemas.combined import CombinedIntelligenceResult
from intelligence.threat.checker import check_threat_feeds
from intelligence.website.collector import collect_website_intelligence, website_source_status


def collect_full_intelligence(
    domain: str,
    urls: list[str] | None = None,
    payment_indicators: list[str] | None = None,
) -> CombinedIntelligenceResult:
    """Collect passive intelligence. Member 01 calls this via asyncio.to_thread()."""

    domain_result = collect_domain_profile(domain)
    website_result = collect_website_intelligence(domain)
    domain_result.sources.append(website_source_status(website_result))

    threat_value = (urls[0] if urls else None) or domain
    threat_result = check_threat_feeds(threat_value)

    payment_result = analyze_payment_indicators(payment_indicators or [])

    partial = CombinedIntelligenceResult(
        domain_intelligence=domain_result,
        website_intelligence=website_result,
    )
    risk_result = score_risk(partial, threat=threat_result, payment=payment_result if payment_indicators else None)

    return CombinedIntelligenceResult(
        domain_intelligence=domain_result,
        website_intelligence=website_result,
        threat_intelligence=threat_result,
        payment_intelligence=payment_result if payment_indicators else None,
        risk_assessment=risk_result,
    )


collect_combined_intelligence = collect_full_intelligence
