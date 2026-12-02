from types import SimpleNamespace

from intelligence.domain.collector import collect_domain_intelligence
from intelligence.schemas.common import IntelligenceStatus


class FakeResolver:
    def resolve(self, domain, rtype, lifetime):
        records = {
            "A": [SimpleNamespace(to_text=lambda: "203.0.113.10")],
            "AAAA": [],
            "MX": [],
            "NS": [],
            "TXT": [],
        }
        return records[rtype]


class FakeResponse:
    status_code = 200
    url = "https://rdap.org/domain/example.com"

    def json(self):
        return {
            "events": [{"eventAction": "registration", "eventDate": "2020-01-01T00:00:00Z"}],
            "entities": [{"roles": ["registrar"], "handle": "Example Registrar"}],
        }


def test_collects_dns_and_rdap():
    result = collect_domain_intelligence(
        "example.com", dns_resolver=FakeResolver(), http_get=lambda *a, **k: FakeResponse()
    )
    assert result.domain == "example.com"
    assert result.dns.a == ["203.0.113.10"]
    assert result.resolved_ips == ["203.0.113.10"]
    assert result.registrar == "Example Registrar"
    assert result.registration_status == IntelligenceStatus.CONFIRMED


def test_rdap_failure_is_unknown():
    result = collect_domain_intelligence(
        "example.com",
        dns_resolver=FakeResolver(),
        http_get=lambda *a, **k: (_ for _ in ()).throw(RuntimeError("offline")),
    )
    assert result.registration_status == IntelligenceStatus.UNKNOWN
    assert result.collection_errors
