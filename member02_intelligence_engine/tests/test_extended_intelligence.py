import json
from types import SimpleNamespace

import dns.resolver
import pytest

from intelligence.infrastructure.ip_enrichment import enrich_public_ip
from intelligence.infrastructure.correlation import correlate_records
from intelligence.infrastructure.monitoring import compare_snapshots, create_snapshot
from intelligence.payment.analyzer import analyze_payment_identifier
from intelligence.threat.adapter import (
    check_phishtank, check_spamhaus_dbl, check_urlhaus,
)


class Response:
    def __init__(self, payload, status_code=200):
        self.payload = payload
        self.status_code = status_code

    def json(self):
        return self.payload


def test_urlhaus_confirmed_and_no_match():
    def post(*args, **kwargs):
        return Response({"query_status": "ok"})
    result = check_urlhaus(
        "https://example.test/path", api_key="test", http_post=post
    )
    assert result["status"] == "matched"
    def no_match(*args, **kwargs):
        return Response({"query_status": "no_results"})
    assert check_urlhaus("example.test", api_key="test", http_post=no_match)["status"] == "no_match"


def test_urlhaus_rate_limit_and_missing_credentials():
    assert check_urlhaus("example.test", api_key=None)["status"] == "not_configured"
    assert check_urlhaus("example.test", api_key="x",
                         http_post=lambda *a, **k: Response({}, 429))["status"] == "rate_limited"


def test_phishtank_verified_match_and_unverified_no_match():
    match = {"results": {"in_database": True, "verified": True}}
    no_match = {"results": {"in_database": False, "verified": False}}
    assert check_phishtank("https://example.test", app_key="x",
                           http_post=lambda *a, **k: Response(match))["status"] == "matched"
    assert check_phishtank("https://example.test", app_key="x",
                           http_post=lambda *a, **k: Response(no_match))["status"] == "no_match"


def test_spamhaus_dbl_listing_and_nxdomain():
    class Resolver:
        def __init__(self, result):
            self.result = result
            self.query = None
        def resolve(self, query, record_type, lifetime):
            self.query = query
            if self.result == "missing":
                raise dns.resolver.NXDOMAIN
            return [SimpleNamespace(to_text=lambda: self.result)]
    resolver = Resolver("127.0.1.4")
    result = check_spamhaus_dbl("example.test", resolver=resolver)
    assert result["status"] == "matched"
    assert result["threat_type"] == "phishing"
    assert resolver.query == "example.test.dbl.spamhaus.org"
    assert check_spamhaus_dbl("example.test", resolver=Resolver("missing"))["status"] == "no_match"


def test_ip_enrichment_rejects_non_public_and_maps_provider_response():
    with pytest.raises(ValueError):
        enrich_public_ip("127.0.0.1", api_key="x")
    payload = {"success": True, "data": {
        "connection": {"asn_number": 15169, "isp": "Google", "org": "Google LLC"},
        "geoLocation": {"country": "United States"},
    }}
    result = enrich_public_ip("8.8.8.8", api_key="x",
        http_get=lambda *a, **k: Response(payload))
    assert result.status == "confirmed"
    assert result.asn == "AS15169"
    assert result.country == "United States"


def test_ip_enrichment_missing_key_is_explicit():
    assert enrich_public_ip("8.8.8.8", api_key="") .status == "not_configured"


def test_infrastructure_correlation_across_records_is_weak():
    results = correlate_records([
        {"record_id": "case-a", "asn": "AS123", "registrar": "Example Registrar"},
        {"record_id": "case-b", "asn": "as123", "registrar": "Other Registrar"},
        {"record_id": "case-c", "asn": "AS456"},
    ])
    assert len(results) == 1
    assert results[0].indicator == "asn"
    assert results[0].confidence == "low"
    assert set(results[0].evidence_sources) == {"case-a", "case-b"}


def test_monitoring_snapshot_and_provider_outage_does_not_create_removal():
    previous = create_snapshot({"threat_intelligence": [{"indicator": "x", "status": "matched"}],
                                "title": "old"})
    current = create_snapshot({"threat_intelligence": [{"indicator": "x", "status": "unavailable"}],
                                "title": "new"})
    diff = compare_snapshots(previous, current)
    assert "threat_intelligence" in diff["ignored_due_to_provider_errors"]
    assert "title" in diff["changed_fields"]
    assert "threat_indicators" not in diff["indicator_changes"]
    assert diff["changed"] is True


def test_payment_edge_cases():
    assert analyze_payment_identifier("ABCD0123456").format_valid
    assert not analyze_payment_identifier("ABCD1123456").format_valid
    assert "invalid_ifsc_format" in analyze_payment_identifier("ABCD1123456").suspicious_indicators
    assert analyze_payment_identifier("user@okaxis").provider_guess.startswith("Google Pay")
    assert (
        "unmapped_vpa_suffix"
        in analyze_payment_identifier("user@unmapped").suspicious_indicators
    )
    assert "invalid_vpa_format" in analyze_payment_identifier("bad@@handle").suspicious_indicators


def test_payment_rejects_non_string():
    with pytest.raises(TypeError):
        analyze_payment_identifier(None)


def test_full_profile_json_serialization(monkeypatch):
    from intelligence.schemas.domain import DomainIntelligenceResult
    from intelligence.schemas.website import WebsiteIntelligenceResult
    from intelligence.service import collect_full_intelligence

    domain = DomainIntelligenceResult(domain="example.com", resolved_ips=["127.0.0.1", "8.8.8.8"])
    website = WebsiteIntelligenceResult(domain="example.com", requested_url="https://example.com",
                                        https=True, available=True)
    monkeypatch.setattr("intelligence.service.collect_domain_profile", lambda value: domain)
    monkeypatch.setattr("intelligence.service.collect_website_intelligence", lambda value: website)
    from intelligence.schemas.full import IPEnrichment

    monkeypatch.setattr(
        "intelligence.service.enrich_public_ip",
        lambda ip: IPEnrichment(
            ip_address=ip, provider="mock", status="not_configured"
        ),
    )
    profile = collect_full_intelligence(
        "example.com",
        urls=["https://example.com"],
        payment_ids=["user@ybl", "user@ybl"],
    )
    encoded = profile.model_dump_json()
    decoded = json.loads(encoded)
    assert decoded["profile_id"]
    assert len(decoded["ip_intelligence"]) == 1
    assert decoded["ip_intelligence"][0]["ip_address"] == "8.8.8.8"
    assert decoded["payment_intelligence"][0]["kind"] == "vpa"
    assert len(decoded["payment_intelligence"]) == 1
    assert decoded["snapshot_id"]


def test_risk_scoring_covers_all_levels_and_is_deterministic():
    from intelligence.risk.scoring import calculate_risk
    from intelligence.schemas.domain import DomainIntelligenceResult, TLSInformation
    from intelligence.schemas.website import WebsiteIntelligenceResult
    from intelligence.schemas.full import (
        ThreatMatch,
        PaymentIndicator,
        IPEnrichment,
        InfrastructureObservation,
    )

    domain = DomainIntelligenceResult(domain="example.test")
    empty_site = WebsiteIntelligenceResult(
        domain="example.test", requested_url="https://example.test",
        https=True, available=None
    )
    low = calculate_risk(domain, empty_site, [], [])
    threat = ThreatMatch(indicator="x", flagged=True, confidence=1.0, status="matched")
    medium = calculate_risk(domain, empty_site, [threat], [])
    ip = IPEnrichment(ip_address="8.8.8.8", provider="mock", status="confirmed", abuse_score=1.0)
    observed_site = WebsiteIntelligenceResult(
        domain="example.test", requested_url="https://example.test", https=True, available=True
    )
    high = calculate_risk(domain, observed_site, [threat], [], ip_intelligence=[ip])
    severe_site = WebsiteIntelligenceResult(
        domain="example.test", requested_url="https://example.test", https=True, available=True
    )
    severe_domain = DomainIntelligenceResult(
        domain="example.test", tls=TLSInformation(certificate_valid=False)
    )
    invalid_payment = PaymentIndicator(value="bad", kind="unknown", format_valid=False)
    strong_infra = InfrastructureObservation(indicator="asn", value="AS1", confidence="high")
    critical = calculate_risk(severe_domain, severe_site, [threat], [invalid_payment],
                               ip_intelligence=[ip], infrastructure=[strong_infra])
    assert low.level == "low"
    assert medium.level == "medium"
    assert high.level == "high"
    assert critical.level == "critical"
    assert calculate_risk(domain, empty_site, [threat], []).score == medium.score


def test_snapshot_reports_added_and_removed_ip_indicators():
    from intelligence.infrastructure.monitoring import compare_snapshots
    previous = {"domain_intelligence": {"resolved_ips": ["8.8.8.8"]}}
    current = {"domain_intelligence": {"resolved_ips": ["1.1.1.1"]}}
    diff = compare_snapshots(previous, current)
    assert diff["indicator_changes"]["resolved_ips"]["added"] == ["1.1.1.1"]
    assert diff["indicator_changes"]["resolved_ips"]["removed"] == ["8.8.8.8"]


def test_provider_timeouts_and_invalid_responses_are_not_clean_results():
    import requests
    assert check_urlhaus(
        "example.test", api_key="key",
        http_post=lambda *args, **kwargs: (_ for _ in ()).throw(requests.Timeout()),
    )["status"] == "unavailable"
    assert check_phishtank(
        "https://example.test", app_key="key",
        http_post=lambda *args, **kwargs: Response([], 200),
    )["status"] == "provider_error"


def test_ip_provider_auth_and_invalid_response_states():
    assert enrich_public_ip(
        "8.8.8.8", api_key="bad",
        http_get=lambda *args, **kwargs: Response({}, 401),
    ).status == "not_configured"
    assert enrich_public_ip(
        "8.8.8.8", api_key="key",
        http_get=lambda *args, **kwargs: Response({"success": True}, 200),
    ).status == "provider_error"


def test_snapshot_unchanged_state_and_fingerprint_determinism():
    from intelligence.infrastructure.monitoring import snapshot_fingerprint
    one = {"resolved_ips": ["8.8.8.8"], "status": "observed"}
    two = {"status": "observed", "resolved_ips": ["8.8.8.8"]}
    assert snapshot_fingerprint(one) == snapshot_fingerprint(two)
    diff = compare_snapshots(one, two)
    assert diff["changed"] is False
    assert diff["unchanged"] == ["resolved_ips", "status"]


def test_full_service_keeps_partial_failures_in_one_profile(monkeypatch):
    from intelligence.service import collect_full_intelligence

    def fail_domain(_):
        raise TimeoutError("mock domain provider outage")

    def fail_website(_):
        raise OSError("mock website provider outage")

    monkeypatch.setattr("intelligence.service.collect_domain_profile", fail_domain)
    monkeypatch.setattr("intelligence.service.collect_website_intelligence", fail_website)
    profile = collect_full_intelligence("example.com", urls=["https://example.com"])
    assert profile.domain_intelligence.domain == "example.com"
    assert len(profile.website_intelligence) == 1
    assert profile.website_intelligence[0].available is False
    assert any(error.startswith("domain_collection:") for error in profile.collection_errors)
    assert profile.risk_assessment.evidence_coverage == 0.0


def test_full_service_previous_snapshot_is_attached(monkeypatch):
    from intelligence.infrastructure.monitoring import create_snapshot
    from intelligence.schemas.domain import DomainIntelligenceResult
    from intelligence.schemas.website import WebsiteIntelligenceResult
    from intelligence.service import collect_full_intelligence

    monkeypatch.setattr(
        "intelligence.service.collect_domain_profile",
        lambda value: DomainIntelligenceResult(domain=value),
    )
    monkeypatch.setattr(
        "intelligence.service.collect_website_intelligence",
        lambda value: WebsiteIntelligenceResult(
            domain="example.com", requested_url="https://example.com",
            https=True, available=True,
        ),
    )
    previous = create_snapshot({"title": "old"})
    result = collect_full_intelligence("example.com", previous_snapshot=previous)
    assert result.previous_snapshot_id == previous["snapshot_id"]
    assert result.change_report is not None
    assert result.change_report["current_snapshot_id"] == result.snapshot_id


def test_integrated_profile_correlates_threat_payment_ip_and_infrastructure(monkeypatch):
    from intelligence.schemas.domain import DomainIntelligenceResult
    from intelligence.schemas.full import IPEnrichment, ThreatMatch
    from intelligence.schemas.website import WebsiteIntelligenceResult
    from intelligence.service import collect_full_intelligence

    monkeypatch.setattr(
        "intelligence.service.collect_domain_profile",
        lambda value: DomainIntelligenceResult(
            domain=value, registrar="Example Registrar", resolved_ips=["8.8.8.8"]
        ),
    )
    monkeypatch.setattr(
        "intelligence.service.collect_website_intelligence",
        lambda value: WebsiteIntelligenceResult(
            domain="example.com", requested_url="https://example.com",
            https=True, available=True,
        ),
    )
    monkeypatch.setattr(
        "intelligence.service.enrich_public_ip",
        lambda ip: IPEnrichment(
            ip_address=ip, provider="mock", status="confirmed",
            asn="AS15169", organisation="Example Network",
        ),
    )

    def threat_checker(indicator):
        return ThreatMatch(
            indicator=indicator, flagged=True, threat_type="malware",
            matched_sources=["mock-feed"], confidence=0.75, status="matched",
        )

    profile = collect_full_intelligence(
        "example.com",
        payment_ids=["user@ybl"],
        threat_checker=threat_checker,
        infrastructure_context=[{
            "record_id": "case-001",
            "registrar": "example registrar",
            "asn": "as15169",
            "network_organisation": "other network",
        }],
    )
    assert profile.domain_intelligence.domain == "example.com"
    assert profile.threat_intelligence[0].flagged is True
    assert profile.ip_intelligence[0].asn == "AS15169"
    assert {item.indicator for item in profile.infrastructure_observations} == {
        "registrar", "asn"
    }
    assert profile.payment_intelligence[0].provider_guess.startswith("PhonePe")
    assert profile.model_dump(mode="json")["profile_id"] == profile.profile_id


def test_full_service_validates_collection_list_inputs():
    from intelligence.service import collect_full_intelligence
    with pytest.raises(TypeError):
        collect_full_intelligence("example.com", urls="https://example.com")
    with pytest.raises(TypeError):
        collect_full_intelligence("example.com", payment_ids=[None])
    with pytest.raises(TypeError):
        collect_full_intelligence("example.com", infrastructure_context=["not-a-record"])
    with pytest.raises(TypeError):
        collect_full_intelligence("example.com", previous_snapshot=[])


def test_risk_score_exact_level_boundaries():
    from intelligence.risk.scoring import calculate_risk
    from intelligence.schemas.domain import DomainIntelligenceResult, TLSInformation
    from intelligence.schemas.website import WebsiteIntelligenceResult
    from intelligence.schemas.full import ThreatMatch, PaymentIndicator, IPEnrichment

    domain = DomainIntelligenceResult(domain="example.test")
    no_site = WebsiteIntelligenceResult(
        domain="example.test", requested_url="https://example.test",
        https=True, available=None,
    )
    assert calculate_risk(
        domain, no_site,
        [ThreatMatch(indicator="x", flagged=True, confidence=0.8748, status="matched")],
        [],
    ).level == "low"
    assert calculate_risk(
        domain, no_site,
        [ThreatMatch(indicator="x", flagged=True, confidence=0.875, status="matched")],
        [],
    ).level == "medium"

    site = WebsiteIntelligenceResult(
        domain="example.test", requested_url="https://example.test",
        https=True, available=True,
    )
    ip = IPEnrichment(
        ip_address="8.8.8.8", provider="mock", status="confirmed", abuse_score=1.0
    )
    threat = ThreatMatch(indicator="x", flagged=True, confidence=1.0, status="matched")
    assert calculate_risk(domain, site, [threat], [], ip_intelligence=[ip]).score == 0.65
    assert calculate_risk(domain, site, [threat], [], ip_intelligence=[ip]).level == "high"

    severe_domain = DomainIntelligenceResult(
        domain="example.test", tls=TLSInformation(certificate_valid=False)
    )
    severe_threat = ThreatMatch(
        indicator="x", flagged=True, confidence=0.89375, status="matched"
    )
    severe_payment = PaymentIndicator(value="bad", kind="unknown", format_valid=False)
    severe_ip = IPEnrichment(
        ip_address="8.8.8.8", provider="mock", status="confirmed", abuse_score=1.0
    )
    from intelligence.schemas.full import InfrastructureObservation
    severe_infra = InfrastructureObservation(
        indicator="asn", value="AS1", confidence="high"
    )
    critical = calculate_risk(
        severe_domain, site, [severe_threat], [severe_payment],
        ip_intelligence=[severe_ip], infrastructure=[severe_infra],
    )
    assert critical.score == 0.85
    assert critical.level == "critical"


def test_threat_aggregator_distinguishes_confirmed_suspected_and_no_match(monkeypatch):
    import intelligence.threat.adapter as adapter

    monkeypatch.setenv("SPAMHAUS_DBL_ENABLED", "1")
    monkeypatch.setattr(adapter, "check_urlhaus",
                        lambda indicator: {"status": "matched", "matched": True,
                                           "threat_type": "malware"})
    monkeypatch.setattr(adapter, "check_phishtank",
                        lambda indicator: {"status": "no_match", "matched": False})
    monkeypatch.setattr(adapter, "check_spamhaus_dbl",
                        lambda indicator: {"status": "no_match", "matched": False})
    matched = adapter.check_indicator("example.test")
    assert matched.status == "matched"
    assert matched.flagged is True
    assert matched.confidence == 0.75

    monkeypatch.setattr(adapter, "check_urlhaus",
                        lambda indicator: {"status": "no_match", "matched": False})
    monkeypatch.setattr(adapter, "check_phishtank",
                        lambda indicator: {"status": "unverified", "matched": False,
                                           "threat_type": "phishing"})
    suspected = adapter.check_indicator("example.test")
    assert suspected.status == "suspected"
    assert suspected.flagged is False
    assert suspected.confidence == 0.4

    monkeypatch.setattr(adapter, "check_phishtank",
                        lambda indicator: {"status": "no_match", "matched": False})
    clean_lookup = adapter.check_indicator("example.test")
    assert clean_lookup.status == "no_match"


def test_spamhaus_special_error_code_is_not_a_clean_result():
    class Resolver:
        def resolve(self, query, record_type, lifetime):
            return [SimpleNamespace(to_text=lambda: "127.255.255.254")]
    assert check_spamhaus_dbl("example.test", resolver=Resolver())["status"] == "provider_error"
