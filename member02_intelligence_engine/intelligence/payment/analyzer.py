"""Offline UPI VPA and IFSC format analysis; no ownership or account checks."""
import re

from intelligence.schemas.full import PaymentIndicator

_IFSC = re.compile(r"^[A-Z]{4}0[A-Z0-9]{6}$")
_VPA = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._-]{1,255}@[A-Za-z0-9][A-Za-z0-9.-]{1,63}$")
_PROVIDER_HINTS = {
    "ybl": "PhonePe (provider-handle hint)", "ibl": "PhonePe (provider-handle hint)",
    "axl": "Google Pay / bank handle (ambiguous hint)",
    "okaxis": "Google Pay (provider-handle hint)",
    "okhdfcbank": "Google Pay (provider-handle hint)",
    "okicici": "Google Pay (provider-handle hint)",
    "oksbi": "Google Pay (provider-handle hint)", "paytm": "Paytm (provider-handle hint)",
    "ptyes": "Paytm (provider-handle hint)", "apl": "Amazon Pay (provider-handle hint)",
}


def analyze_payment_identifier(value: str) -> PaymentIndicator:
    if not isinstance(value, str):
        raise TypeError("Payment identifier must be a string.")
    raw = value.strip()
    upper = raw.upper()
    if len(upper) == 11 and upper.isalnum() and upper[:4].isalpha() and upper[5:].isalnum():
        valid = bool(_IFSC.fullmatch(upper))
        return PaymentIndicator(
            value=raw, kind="ifsc", format_valid=valid,
            suspicious_indicators=[] if valid else ["invalid_ifsc_format"],
            evidence_notes=[
                "Matches the 11-character IFSC structure; bank assignment is not verified."
                if valid else "Does not match the required IFSC character positions."
            ],
        )
    if "@" in raw:
        parts = raw.split("@")
        match = _VPA.fullmatch(raw)
        payee = parts[0] if len(parts) == 2 else ""
        handle = parts[1].lower() if len(parts) == 2 else ""
        hints = []
        if len(parts) != 2:
            hints.append("multiple_or_misplaced_at_signs")
        if not match:
            hints.append("invalid_vpa_format")
        if match and (len(payee) < 3 or re.search(r"(.)\1{5,}", payee)):
            hints.append("unusually_short_or_repeated_character_payee")
        if match and (payee.startswith((".", "-", "_")) or payee.endswith((".", "-", "_"))):
            hints.append("unusual_payee_boundary_character")
        if match and handle not in _PROVIDER_HINTS:
            hints.append("unmapped_vpa_suffix")
        return PaymentIndicator(
            value=raw, kind="vpa", format_valid=bool(match),
            provider_guess=_PROVIDER_HINTS.get(handle),
            suspicious_indicators=list(dict.fromkeys(hints)),
            confidence=0.65 if match and handle in _PROVIDER_HINTS else (0.45 if match else 0.0),
            evidence_notes=[
                "Provider suffix is a best-effort convention hint, not verified ownership.",
                "An unmapped suffix is not proof of fraud or account invalidity.",
            ],
        )
    return PaymentIndicator(
        value=raw,
        kind="unknown",
        format_valid=False,
        suspicious_indicators=["unrecognized_identifier_format"],
        confidence=0.0,
        evidence_notes=["No supported UPI VPA or IFSC structure matched."],
    )
