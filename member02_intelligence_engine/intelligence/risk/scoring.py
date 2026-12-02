"""Versioned, deterministic and explainable heuristic risk scoring."""
from intelligence.schemas.common import IntelligenceStatus
from intelligence.schemas.full import RiskAssessment

SCORING_VERSION = "1.2"
WEIGHTS = {
    "threat_intelligence": 0.40,
    "domain_registration": 0.05,
    "transport_security": 0.15,
    "security_headers": 0.10,
    "payment_indicators": 0.10,
    "ip_reputation": 0.15,
    "infrastructure_signals": 0.05,
}


def calculate_risk(domain, website, threats, payments, ip_intelligence=None,
                   infrastructure=None) -> RiskAssessment:
    """Calculate a bounded weighted score; unavailable inputs reduce coverage, not safety."""
    flags: list[str] = []
    threat_score = max(
        (
            item.confidence if item.flagged else
            item.confidence if item.status == "suspected" else 0.0
            for item in threats
        ),
        default=0.0,
    )
    if any(item.flagged for item in threats):
        flags.append(
            "At least one configured threat-intelligence source reported a confirmed match."
        )
    elif any(item.status == "suspected" for item in threats):
        flags.append("A threat source returned an unverified listing that requires human review.")

    # RDAP is retained as a component, but unknown/not-found registration data is neutral.
    domain_score = 0.0
    transport = 0.0
    if website is not None:
        if website.https and domain.tls.certificate_valid is False:
            transport = 1.0
            flags.append("The HTTPS certificate was observed outside its validity window.")
        elif not website.https:
            transport = 0.35
            flags.append("The website observation used HTTP rather than HTTPS.")

    header_score = 0.0
    if website is not None and website.available is True:
        header_count = sum(value is not None
                           for value in website.security_headers.model_dump().values())
        header_score = round(max(0.0, (6 - header_count) / 6), 4)
        if header_count < 3:
            flags.append("Fewer than three selected security headers were observed.")

    payment_score = 0.0
    if payments:
        payment_score = max(
            (0.8 if not item.format_valid else
             0.1 if item.suspicious_indicators == ["unmapped_vpa_suffix"] else
             0.6 if item.suspicious_indicators else 0.0 for item in payments),
            default=0.0,
        )
        if payment_score:
            flags.append(
                "A payment identifier has an unusual or invalid format indicator; "
                "this is not proof of fraud."
            )

    ip_score = max(
        (item.abuse_score or 0.0 for item in (ip_intelligence or [])
         if item.status == "confirmed"),
        default=0.0,
    )
    infra_score = (
        0.25 if any(item.confidence == "high" for item in (infrastructure or [])) else 0.0
    )
    if infrastructure:
        flags.append(
            "Infrastructure relationships were observed; shared infrastructure alone "
            "is weak evidence."
        )

    components = {
        "threat_intelligence": round(threat_score, 4),
        "domain_registration": domain_score,
        "transport_security": round(transport, 4),
        "security_headers": round(header_score, 4),
        "payment_indicators": round(payment_score, 4),
        "ip_reputation": round(ip_score, 4),
        "infrastructure_signals": round(infra_score, 4),
    }
    score = round(min(1.0, max(0.0, sum(
        components[name] * WEIGHTS[name] for name in WEIGHTS
    ))), 4)
    level = (
        "critical" if score >= 0.85 else
        "high" if score >= 0.65 else
        "medium" if score >= 0.35 else "low"
    )

    available_components = {
        "threat_intelligence": any(
            item.status in {"matched", "no_match", "suspected"} or any(
                status in {"matched", "no_match", "unverified"}
                for status in item.provider_status.values()
            )
            for item in threats
        ),
        "domain_registration": domain.registration_status != IntelligenceStatus.UNKNOWN,
        "transport_security": website is not None and website.available is True,
        "security_headers": website is not None and website.available is True,
        "payment_indicators": bool(payments),
        "ip_reputation": any(
            item.status == "confirmed" for item in (ip_intelligence or [])
        ),
        "infrastructure_signals": bool(infrastructure),
    }
    coverage = round(sum(
        WEIGHTS[name] for name, available in available_components.items() if available
    ), 4)
    explanation = (
        f"Scoring method {SCORING_VERSION}; weighted evidence score {score:.4f}; "
        f"evidence coverage {coverage:.0%}. Only observed evidence contributes. "
        "Missing/unavailable data is not treated as benign or malicious; a low score with "
        "limited coverage must not be interpreted as safety. This heuristic is investigation "
        "support, not proof of criminal activity."
    )
    return RiskAssessment(
        score=score,
        level=level,
        component_scores=components,
        component_weights=WEIGHTS,
        red_flags=list(dict.fromkeys(flags)),
        explanation=explanation,
        scoring_version=SCORING_VERSION,
        evidence_coverage=coverage,
    )
