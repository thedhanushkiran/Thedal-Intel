from datetime import UTC, datetime

from intelligence.domain import service
from intelligence.schemas.common import IntelligenceStatus
from intelligence.schemas.domain import DomainIntelligenceResult, TLSInformation


def test_combined_profile_includes_tls_observation(monkeypatch):
    base = DomainIntelligenceResult(domain="example.com")
    info = TLSInformation(
        available=True,
        subject="commonName=example.com",
        not_before=datetime(2020, 1, 1, tzinfo=UTC),
        not_after=datetime(2030, 1, 1, tzinfo=UTC),
        certificate_valid=True,
    )
    monkeypatch.setattr(service, "collect_domain_intelligence", lambda value: base)
    monkeypatch.setattr(service, "collect_tls_information", lambda value: info)

    result = service.collect_domain_profile("example.com")

    assert result.tls == info
    assert result.sources[-1].source_name == "tls_handshake"
    assert result.sources[-1].status == IntelligenceStatus.CONFIRMED
