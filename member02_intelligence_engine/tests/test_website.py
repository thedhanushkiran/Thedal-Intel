import pytest

from intelligence.domain.validation import DomainValidationError
from intelligence.schemas.common import IntelligenceStatus
from intelligence.website.collector import collect_website_intelligence, website_source_status


class FakeResponse:
    def __init__(self, status_code=200, headers=None, text=""):
        self.status_code = status_code
        self.headers = headers or {}
        self.text = text
        self.encoding = "utf-8"
        self.closed = False

    def close(self):
        self.closed = True


def public_resolver(host):
    assert host == "example.com"
    return ["93.184.216.34"]


def test_collects_html_metadata_and_security_headers():
    response = FakeResponse(
        headers={
            "Content-Type": "text/html; charset=utf-8",
            "Server": "example-server",
            "Content-Security-Policy": "default-src 'self'",
            "Strict-Transport-Security": "max-age=31536000",
            "X-Frame-Options": "DENY",
        },
        text=(
            '<html><head><title>Example Site</title>'
            '<meta name="description" content="A sample page"></head></html>'
        ),
    )
    calls = []

    def fake_get(url, **kwargs):
        calls.append((url, kwargs))
        return response

    result = collect_website_intelligence(
        "https://example.com", http_get=fake_get, resolve_addresses=public_resolver
    )

    assert result.available is True
    assert result.http_status == 200
    assert result.title == "Example Site"
    assert result.description == "A sample page"
    assert result.security_headers.content_security_policy == "default-src 'self'"
    assert result.security_headers.strict_transport_security == "max-age=31536000"
    assert len(calls) == 1
    assert calls[0][1]["timeout"] == (3.0, 6.0)
    assert response.closed is True


def test_records_redirect_without_following_it():
    response = FakeResponse(status_code=302, headers={"Location": "https://other.example/path"})
    calls = []

    def fake_get(url, **kwargs):
        calls.append(url)
        return response

    result = collect_website_intelligence(
        "example.com", http_get=fake_get, resolve_addresses=public_resolver
    )

    assert result.redirect_location == "https://other.example/path"
    assert result.final_url == "https://example.com/"
    assert calls == ["https://example.com/"]


def test_rejects_non_public_resolved_addresses_before_request():
    calls = []

    def private_resolver(host):
        return ["127.0.0.1"]

    def fake_get(url, **kwargs):
        calls.append(url)
        raise AssertionError("HTTP request must not run")

    result = collect_website_intelligence(
        "example.com", http_get=fake_get, resolve_addresses=private_resolver
    )

    assert result.available is False
    assert result.collection_error == "PermissionError"
    assert calls == []


def test_rejects_non_standard_ports():
    with pytest.raises(DomainValidationError):
        collect_website_intelligence("https://example.com:8443")


def test_rejects_embedded_credentials():
    with pytest.raises(DomainValidationError):
        collect_website_intelligence("https://user:pass@example.com")


def test_rejects_invalid_timeout():
    with pytest.raises(ValueError):
        collect_website_intelligence("example.com", timeout=(0, 2))


def test_website_source_status_is_unknown_when_unavailable():
    result = collect_website_intelligence(
        "example.com",
        http_get=lambda *args, **kwargs: (_ for _ in ()).throw(TimeoutError()),
        resolve_addresses=public_resolver,
    )
    assert website_source_status(result).status == IntelligenceStatus.UNKNOWN
