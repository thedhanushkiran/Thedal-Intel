from intelligence.schemas.common import IntelligenceStatus, SourceRecord
from intelligence.schemas.domain import DomainIntelligenceResult


def test_domain_result_defaults_to_unknown():
    result = DomainIntelligenceResult(domain="example.test")
    assert result.registration_status == IntelligenceStatus.UNKNOWN
    assert result.dns.a == []
    assert result.sources == []


def test_source_record_preserves_source_and_status():
    source = SourceRecord(
        source_name="internal_test_feed",
        status=IntelligenceStatus.REPORTED,
        reference="case-reference-001",
    )
    assert source.source_name == "internal_test_feed"
    assert source.status == IntelligenceStatus.REPORTED
