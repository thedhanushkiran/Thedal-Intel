import pytest

from intelligence.domain.validation import DomainValidationError, normalize_domain


@pytest.mark.parametrize(
    ("value", "expected"),
    [
        ("example.com", "example.com"),
        ("  Example.COM  ", "example.com"),
        ("example.com.", "example.com"),
        ("www.Example.com", "www.example.com"),
        ("https://Example.com/login?next=home", "example.com"),
        ("http://example.com:8080/path", "example.com"),
        ("https://bücher.de", "xn--bcher-kva.de"),
    ],
)
def test_normalize_valid_domains(value, expected):
    assert normalize_domain(value) == expected


@pytest.mark.parametrize(
    "value",
    [
        "",
        "localhost",
        "localhost.localdomain",
        "printer.local",
        "192.168.1.10",
        "https://127.0.0.1/path",
        "ftp://example.com",
        "https://user:password@example.com",
        "bad domain.com",
        "-invalid.example",
        "example..com",
        "https://",
    ],
)
def test_reject_invalid_or_unsupported_inputs(value):
    with pytest.raises(DomainValidationError):
        normalize_domain(value)


def test_reject_non_string_input():
    with pytest.raises(DomainValidationError):
        normalize_domain(None)
