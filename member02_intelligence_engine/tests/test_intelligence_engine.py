from intelligence.payment.analyzer import analyze_payment_identifier
from intelligence.infrastructure.monitoring import compare_snapshots
from intelligence.infrastructure.correlation import correlate_infrastructure
from intelligence.risk.scoring import calculate_risk
from intelligence.schemas.domain import DomainIntelligenceResult
from intelligence.schemas.website import WebsiteIntelligenceResult
from intelligence.schemas.full import ThreatMatch

def test_payment_vpa_provider_hint():
    result = analyze_payment_identifier("sample@ybl")
    assert result.kind == "vpa"
    assert result.format_valid is True
    assert "PhonePe" in result.provider_guess

def test_payment_ifsc_format_only():
    result = analyze_payment_identifier("ABCD0123456")
    assert result.kind == "ifsc"
    assert result.format_valid is True

def test_payment_invalid_format():
    assert analyze_payment_identifier("not-an-id").format_valid is False

def test_threat_risk_is_explainable():
    domain = DomainIntelligenceResult(domain="example.com")
    website = WebsiteIntelligenceResult(
        domain="example.com", requested_url="http://example.com",
        https=False, available=True,
    )
    threat = ThreatMatch(indicator="example.com", flagged=True,
                         threat_type="phishing", matched_sources=["test-feed"],
                         confidence=0.9, status="matched")
    result = calculate_risk(domain, website, [threat], [])
    assert 0 <= result.score <= 1
    assert result.level in {"low", "medium", "high", "critical"}
    assert result.red_flags

def test_infrastructure_shared_provider_is_low_confidence():
    result = correlate_infrastructure(
        {"hosting_provider": "Example Host"},
        [{"hosting_provider": "example host"}],
    )
    assert len(result) == 1
    assert result[0].confidence == "low"

def test_monitoring_snapshot_diff():
    result = compare_snapshots({"status": 200}, {"status": 503})
    assert result["changed"] is True
    assert result["changes"]["status"]["current"] == 503
