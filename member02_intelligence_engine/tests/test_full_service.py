from intelligence.schemas.domain import DomainIntelligenceResult
from intelligence.schemas.website import WebsiteIntelligenceResult
from intelligence.service import collect_full_intelligence

def test_full_entrypoint_builds_one_profile(monkeypatch):
    domain = DomainIntelligenceResult(domain="example.com")
    website = WebsiteIntelligenceResult(
        domain="example.com", requested_url="example.com",
        https=True, available=True,
    )
    monkeypatch.setattr("intelligence.service.collect_domain_profile", lambda value: domain)
    monkeypatch.setattr("intelligence.service.collect_website_intelligence", lambda value: website)
    result = collect_full_intelligence("example.com", payment_ids=["ABCD0123456"])
    assert result.domain_intelligence is domain
    assert len(result.website_intelligence) == 1
    assert result.payment_intelligence[0].kind == "ifsc"
    assert result.risk_assessment.level in {"low", "medium", "high", "critical"}
