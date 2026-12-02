from intelligence.output import get_intelligence_output
from intelligence.schemas.domain import DomainIntelligenceResult
from intelligence.schemas.website import WebsiteIntelligenceResult
from intelligence.service import collect_combined_intelligence


def test_collect_combined_intelligence(monkeypatch):
    domain_result = DomainIntelligenceResult(domain="example.com")

    website_result = WebsiteIntelligenceResult(
        domain="example.com",
        requested_url="https://example.com/",
        https=True,
        available=True,
        http_status=200,
        title="Example Website",
    )

    def fake_domain_profile(value):
        assert value == "example.com"
        return domain_result

    def fake_website_intelligence(value):
        assert value == "example.com"
        return website_result

    monkeypatch.setattr(
        "intelligence.service.collect_domain_profile",
        fake_domain_profile,
    )
    monkeypatch.setattr(
        "intelligence.service.collect_website_intelligence",
        fake_website_intelligence,
    )

    result = collect_combined_intelligence("example.com")

    assert result.domain_intelligence.domain == "example.com"
    assert result.domain_intelligence.tls is not None
    assert result.website_intelligence.title == "Example Website"
    assert result.website_intelligence.http_status == 200

    assert any(
        source.source_name == "passive_http_metadata"
        for source in result.domain_intelligence.sources
    )


def test_combined_result_json_serialization(monkeypatch):
    domain_result = DomainIntelligenceResult(domain="example.com")

    website_result = WebsiteIntelligenceResult(
        domain="example.com",
        requested_url="https://example.com/",
        https=True,
        available=True,
        http_status=200,
        title="Example Website",
    )

    monkeypatch.setattr(
        "intelligence.service.collect_domain_profile",
        lambda value: domain_result,
    )
    monkeypatch.setattr(
        "intelligence.service.collect_website_intelligence",
        lambda value: website_result,
    )

    result = collect_combined_intelligence("example.com")
    output = result.model_dump(mode="json")

    assert output["domain_intelligence"]["domain"] == "example.com"
    assert output["website_intelligence"]["title"] == "Example Website"
    assert "checked_at" in output


def test_get_intelligence_output(monkeypatch):
    from intelligence.schemas.combined import CombinedIntelligenceResult

    combined_result = CombinedIntelligenceResult(
        domain_intelligence=DomainIntelligenceResult(domain="example.com"),
        website_intelligence=WebsiteIntelligenceResult(
            domain="example.com",
            requested_url="https://example.com/",
            https=True,
            available=True,
            http_status=200,
            title="Example Website",
        ),
    )

    monkeypatch.setattr(
        "intelligence.output.collect_combined_intelligence",
        lambda value: combined_result,
    )

    output = get_intelligence_output("example.com")

    assert isinstance(output, dict)
    assert output["domain_intelligence"]["domain"] == "example.com"
    assert output["website_intelligence"]["title"] == "Example Website"
    assert "checked_at" in output
