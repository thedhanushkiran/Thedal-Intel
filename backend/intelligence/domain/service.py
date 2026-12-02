"""Convenience orchestration for RDAP, DNS and one HTTPS TLS observation."""

from intelligence.domain.collector import collect_domain_intelligence
from intelligence.domain.tls import collect_tls_information, tls_source_status


def collect_domain_profile(value: str):
    result = collect_domain_intelligence(value)
    result.tls = collect_tls_information(result.domain)
    result.sources.append(tls_source_status(result.tls))
    return result
