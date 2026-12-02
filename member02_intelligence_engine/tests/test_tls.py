import ssl
from contextlib import nullcontext
from datetime import UTC, datetime

import pytest

from intelligence.domain.tls import (
    _cert_datetime,
    _certificate_is_current,
    _name_to_text,
    collect_tls_information,
)
from intelligence.schemas.domain import TLSInformation


def test_name_formatting():
    assert _name_to_text(((("commonName", "example.com"),),)) == "commonName=example.com"


def test_certificate_datetime_parses_utc():
    value = _cert_datetime({"notAfter": "Dec 31 23:59:59 2030 GMT"}, "notAfter", "notAfter")
    assert value is not None and value.tzinfo == UTC


@pytest.mark.parametrize(
    ("start", "end", "expected"),
    [
        ("2030-01-01T00:00:00+00:00", "2031-01-01T00:00:00+00:00", True),
        ("2020-01-01T00:00:00+00:00", "2021-01-01T00:00:00+00:00", False),
        ("2031-01-01T00:00:00+00:00", "2032-01-01T00:00:00+00:00", False),
    ],
)
def test_certificate_validity_window(start, end, expected):
    before = datetime.fromisoformat(start)
    after = datetime.fromisoformat(end)
    now = datetime(2030, 6, 1, tzinfo=UTC)
    assert _certificate_is_current(before, after, at=now) is expected


def test_certificate_validity_unknown_when_dates_missing():
    assert _certificate_is_current(None, None) is None


class FakeTLSSocket:
    def __init__(self, cert):
        self.cert = cert

    def __enter__(self):
        return self

    def __exit__(self, *args):
        return False

    def getpeercert(self):
        return self.cert


class FakeContext:
    def __init__(self, cert):
        self.cert = cert
        self.server_hostname = None

    def wrap_socket(self, raw_socket, *, server_hostname):
        self.server_hostname = server_hostname
        return FakeTLSSocket(self.cert)


def test_successful_handshake_uses_sni_and_port_443():
    cert = {
        "issuer": ((("commonName", "Example CA"),),),
        "subject": ((("commonName", "example.com"),),),
        "notBefore": "Jan  1 00:00:00 2020 GMT",
        "notAfter": "Jan  1 00:00:00 2040 GMT",
    }
    context = FakeContext(cert)
    calls = []

    def connect(address, *, timeout):
        calls.append((address, timeout))
        return nullcontext(object())

    result = collect_tls_information(
        "Example.com",
        socket_create_connection=connect,
        ssl_context=context,
        resolve_addresses=lambda hostname: ["93.184.216.34"],
    )

    assert result.available is True
    assert result.issuer == "commonName=Example CA"
    assert result.subject == "commonName=example.com"
    assert result.certificate_valid is True
    assert calls == [(("93.184.216.34", 443), 4.0)]
    assert context.server_hostname == "example.com"


def test_connection_timeout_returns_unavailable():
    def connect(address, *, timeout):
        raise TimeoutError("timed out")

    result = collect_tls_information(
        "example.com",
        socket_create_connection=connect,
        resolve_addresses=lambda hostname: ["93.184.216.34"],
    )
    assert result == TLSInformation(available=False)


def test_certificate_verification_error_returns_unavailable():
    def connect(address, *, timeout):
        return nullcontext(object())

    class BrokenContext:
        def wrap_socket(self, raw_socket, *, server_hostname):
            raise ssl.SSLCertVerificationError("verification failed")

    result = collect_tls_information(
        "example.com",
        socket_create_connection=connect,
        ssl_context=BrokenContext(),
        resolve_addresses=lambda hostname: ["93.184.216.34"],
    )
    assert result.available is False


def test_non_443_port_is_rejected_before_network_call():
    def forbidden_connect(*args, **kwargs):
        pytest.fail("network call must not happen")

    with pytest.raises(ValueError, match="port 443"):
        collect_tls_information(
            "example.com", port=8443, socket_create_connection=forbidden_connect
        )


def test_non_positive_timeout_is_rejected():
    with pytest.raises(ValueError, match="positive"):
        collect_tls_information("example.com", timeout=0)



def test_private_dns_answer_is_rejected_before_tls_connection():
    def forbidden_connect(*args, **kwargs):
        pytest.fail("private destinations must not be connected")

    result = collect_tls_information(
        "example.com",
        socket_create_connection=forbidden_connect,
        resolve_addresses=lambda hostname: ["127.0.0.1"],
    )
    assert result == TLSInformation(available=False)


def test_mixed_public_and_private_dns_answers_are_rejected():
    def forbidden_connect(*args, **kwargs):
        pytest.fail("mixed public/private DNS answers must be rejected")

    result = collect_tls_information(
        "example.com",
        socket_create_connection=forbidden_connect,
        resolve_addresses=lambda hostname: ["93.184.216.34", "10.0.0.5"],
    )
    assert result == TLSInformation(available=False)
