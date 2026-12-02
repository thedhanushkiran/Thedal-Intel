# Member 02 — Cyber Intelligence Foundation

A modular, framework-independent Python package for the TN Cyber Crime Hackathon. It collects
passive cyber-intelligence observations and returns one JSON-compatible Pydantic v2 profile for
the team's main FastAPI application. It does not replace the main backend, authentication,
database, or case-management system.

> **Scope note:** The supplied source archive did not contain the hackathon's original official
> problem statement. This README preserves the Member 02 scope represented by the supplied
> code and execution requirements; it does not invent an official problem statement.

## 1. Member 02 responsibilities

The intelligence foundation accepts a domain, optional URLs, optional payment identifiers and
optional context records. It groups the observations into one profile:

- Domain: DNS A/AAAA/MX/NS/TXT, RDAP registration details, TLS certificate observations and
  resolved IP addresses.
- Website: bounded metadata, selected security headers, HTTP status and redirect observations.
- Threat intelligence: URLhaus, PhishTank and Spamhaus DBL adapter results, including explicit
  matched, suspected (unverified listing), no-match, unavailable, provider-error, rate-limited
  and not-configured states.
- Payment: offline UPI VPA and IFSC format analysis, provider-handle hints and format indicators.
- Public IP enrichment: optional ASN, country, ISP and organisation information.
- Infrastructure correlation: weak shared ASN, network-organisation, hosting-provider and registrar observations.
- Risk: deterministic, versioned, weighted and explainable evidence score.
- Monitoring: snapshot identity, timestamp, fingerprint and previous-snapshot change report.

The engine reports observations. A feed match is not proof of criminal activity. A low risk score
is not a guarantee of safety. Missing or unavailable information is not treated as clean evidence.

## 2. Architecture

```text
Team Main Application (FastAPI)
             |
             v
     intelligence.service
  collect_full_intelligence()
             |
   +---------+----------+------------------+
   |         |          |                  |
 Domain   Website    Threat             Payment
   |         |          |                  |
 DNS      Metadata   URLhaus             UPI VPA
 RDAP     Headers    PhishTank            IFSC
 TLS      Redirects  Spamhaus DBL
   |
   +---- Public IP enrichment
   +---- Infrastructure correlation
   +---- Risk scoring
   +---- Snapshot comparison
             |
             v
    FullIntelligenceResult
       (Pydantic v2)
             |
             v
       JSON-compatible data
```

## 3. Directory structure

```text
intelligence/
  domain/             domain validation, DNS/RDAP and TLS
  website/            bounded passive HTTP metadata
  threat/             URLhaus, PhishTank and Spamhaus DBL adapters
  payment/            UPI VPA and IFSC format analysis
  risk/               deterministic weighted risk assessment
  infrastructure/     public IP enrichment, correlation and snapshots
  schemas/             shared, domain, website and unified Pydantic models
  evidence/            SHA-256 evidence hashing
  service.py           unified and backward-compatible service entry points
  output.py            JSON-compatible output helpers
tests/                 unit and integration-style mocked tests
```

## 4. Requirements and installation

- Python 3.11 or newer
- Pydantic v2
- dnspython
- requests
- pytest, pytest-cov and Ruff for development

Windows PowerShell:

```powershell
py -3.11 -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
pip install -e ".[dev]"
python -m pytest -v
```

Linux/macOS:

```bash
python3.11 -m venv .venv
. .venv/bin/activate
python -m pip install --upgrade pip
pip install -e ".[dev]"
python -m pytest -v
```

The package can be imported and called directly. It does not start a web server.

## 5. Environment configuration

Set provider credentials in the host environment or a secret manager. Do not commit `.env`
files, API keys, access tokens or provider secrets.

| Variable | Purpose | Required for |
|---|---|---|
| `URLHAUS_AUTH_KEY` | abuse.ch / URLhaus community API authentication key | URLhaus live lookups |
| `PHISHTANK_APP_KEY` | PhishTank application key | PhishTank authenticated lookups |
| `SPAMHAUS_DQS_KEY` | Spamhaus Data Query Service key | Authenticated Spamhaus DBL DNS lookups |
| `SPAMHAUS_DBL_ENABLED` | Set to `1` to opt into public `dbl.spamhaus.org` DNS mirror queries when no DQS key is configured | Public mirror opt-in |
| `IPWHO_API_KEY` | IPWho API key, sent in an Authorization Bearer header | Public IP enrichment |

No API keys are required to run the automated tests. When a provider is not configured, its
status is `not_configured`; the engine does not invent a match or treat it as a no-match.

### Threat provider notes

- **URLhaus:** Uses the documented URL/host query API. Create an abuse.ch authentication key
  and set `URLHAUS_AUTH_KEY`. URLhaus focuses on malware-distribution URLs, not general phishing.
- **PhishTank:** Uses `POST https://checkurl.phishtank.com/checkurl/` with URL, JSON format and
  optional application key. This adapter requires `PHISHTANK_APP_KEY` before it enables checks. PhishTank's API permits
  keyless requests with stricter limits, but this package deliberately leaves the provider
  `not_configured` until a key is supplied.
- **Spamhaus DBL:** Uses DNS A lookups for the full hostname in the DBL zone. A DQS key is
  recommended for authenticated usage. Public-mirror use is opt-in and subject to Spamhaus usage
  policy. NXDOMAIN means no listing was returned; special DNS response codes and resolver errors
  are not interpreted as a clean result.

### IP enrichment notes

IPWho is called over HTTPS at `https://api.ipwho.org/ip/{ip}`. The client sends the API key in
the Authorization header. Only globally routable public IP addresses are accepted. Private,
loopback, link-local, reserved, multicast and other non-global addresses are rejected before
provider access. The provider's country/network attribution can be incomplete or stale.

## 6. Main collection interface

```python
from intelligence.service import collect_full_intelligence

profile = collect_full_intelligence(
    domain="example.com",
    urls=["https://example.com", "https://www.example.com"],
    payment_ids=["sample@ybl", "ABCD0123456"],
)

# Pydantic v2 JSON-compatible dictionary
payload = profile.model_dump(mode="json")
print(payload)
```

Signature:

```python
collect_full_intelligence(
    domain: str,
    urls: list[str] | None = None,
    payment_ids: list[str] | None = None,
    *,
    threat_checker=None,
    infrastructure_context: list[dict[str, str]] | None = None,
    previous_snapshot: dict | None = None,
) -> FullIntelligenceResult
```

The required domain is normalized and validated. If `urls` is omitted or empty, the domain is
used as the default website target. `payment_ids` may be omitted. A custom `threat_checker`
callback can be supplied by the host application for a separately approved passive source.
`infrastructure_context` contains prior records with optional `record_id`, `asn`,
`network_organisation`, `hosting_provider` and `registrar` fields. Shared infrastructure observations are labelled
low-confidence and are not attribution.

Each request returns one `FullIntelligenceResult` with one `profile_id`, one collection
timestamp and one snapshot ID. DNS, RDAP and TLS remain grouped inside `domain_intelligence`.

### JSON output helper

```python
from intelligence.output import get_full_intelligence_output

payload = get_full_intelligence_output(
    "example.com",
    urls=["https://example.com"],
    payment_ids=["sample@ybl"],
)
```

The existing `collect_combined_intelligence()` and `get_intelligence_output()` functions remain
available for backward compatibility with the earlier domain + website response contract.

## 7. Risk scoring methodology

Scoring version `1.2` uses deterministic weighted components. Each component is normalized to
0.0–1.0 and the final weighted score is clamped to 0.0–1.0.

| Component | Weight |
|---|---:|
| Threat intelligence | 0.40 |
| Domain registration observations | 0.05 |
| Transport security | 0.15 |
| Security headers | 0.10 |
| Payment indicators | 0.10 |
| IP reputation | 0.15 |
| Infrastructure signals | 0.05 |
| **Total** | **1.00** |

The current domain-registration component is deliberately neutral (0.0): RDAP missing data or
registration lookup failure is not a malicious indicator. It is retained as a separate component
so a future team-approved domain evidence rule can be added without conflating missing data with
bad reputation. Similarly, IP reputation contributes only if a trusted provider supplies a
normalized numeric abuse score; the current IPWho adapter does not invent one from a text threat
level.

Risk levels:

- `low`: score below 0.35
- `medium`: score from 0.35 to below 0.65
- `high`: score from 0.65 to below 0.85
- `critical`: score 0.85 or above

The result includes component scores, weights, red flags, explanation, scoring version and weighted evidence coverage. A low score with limited coverage must not be interpreted as safety. Threat-match confidence is a heuristic evidence-strength indicator (0.75 for one matching source, +0.05 per additional independent source, capped at 0.95), not a calibrated probability.
Evidence is not double-counted across a duplicated indicator in the threat-check list. A risk
level is an investigation-prioritization aid, not a legal or criminal finding.

## 8. Payment analysis limitations

UPI VPA suffixes are best-effort provider hints only. Handle conventions can change and do not
prove which app, bank, person or account owns a VPA. IFSC validation checks the 11-character
format (four letters, zero, six alphanumeric characters) only. It does not verify a bank branch,
account, account holder, account activity or transaction. No payment is initiated and no
transaction or account verification is performed.

Payment identifiers are included in the returned profile because the calling investigation
workflow may need the original submitted value. Do not log or unnecessarily expose them in
application logs, analytics, error messages or third-party provider requests.

## 9. Monitoring and snapshots

Create a snapshot from a JSON-compatible profile:

```python
from intelligence.infrastructure.monitoring import create_snapshot, compare_snapshots

first = create_snapshot(profile.model_dump(mode="json"))
# Store `first` in the main application's approved persistence layer.

next_profile = collect_full_intelligence(
    "example.com",
    previous_snapshot=first,
)
# `next_profile.change_report` contains the comparison.
```

The snapshot utility provides identity, UTC collection time, payload and SHA-256 fingerprint.
The comparison reports added, removed, changed and unchanged top-level fields plus indicator
deltas for resolved IPs, websites, threat indicators, payment indicators, public IPs and
infrastructure. It suppresses change conclusions for sections whose current provider observations
indicate an outage or unconfigured state.

**Scheduling is not started by this package.** The main FastAPI application should own the
schedule and persistence, for example through its existing task queue, deployment scheduler,
or a separately configured scheduler. The scheduled job should call this service, store the
snapshot, and pass the previous stored snapshot on the next run. A minimal repository contract
for the Member 01 worker is:

```python
def run_domain_monitoring(domain: str, snapshot_repository):
    previous = snapshot_repository.get_latest(domain)  # returns a stored snapshot dict or None
    profile = collect_full_intelligence(domain, previous_snapshot=previous)
    snapshot_repository.save(
        domain=domain,
        snapshot_id=profile.snapshot_id,
        payload=profile.model_dump(mode="json"),
    )
    return profile.change_report
```

The host application supplies `snapshot_repository` and invokes this function from its existing
scheduled worker/cron integration. Do not describe a one-off snapshot comparison as automatic
continuous monitoring.

## 10. FastAPI integration example

Member 01 owns the FastAPI application, authentication, authorization, request validation,
persistence and route lifecycle. The following is an adapter example, not a second server to
add to this package:

```python
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from intelligence.service import collect_full_intelligence

router = APIRouter(prefix="/intelligence", tags=["intelligence"])

class IntelligenceRequest(BaseModel):
    domain: str
    urls: list[str] = Field(default_factory=list)
    payment_ids: list[str] = Field(default_factory=list)

@router.post("/collect")
def collect_intelligence(request: IntelligenceRequest):
    try:
        profile = collect_full_intelligence(
            domain=request.domain,
            urls=request.urls,
            payment_ids=request.payment_ids,
        )
        return profile.model_dump(mode="json")
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
```

The main application must apply its own authentication, authorization, rate limiting, audit
logging, case access controls and privacy policy. Avoid logging full payment identifiers.
For long-running scheduled collection, execute the service in the team's existing background
worker rather than blocking a request handler.

## 11. Passive collection and safety

The collectors are intended for authorised, passive investigation support only.

- DNS uses the configured resolver for A, AAAA, MX, NS and TXT records.
- RDAP uses a fixed HTTPS endpoint and does not follow redirects.
- TLS performs one verified HTTPS handshake on port 443 using SNI and connects to a
  previously resolved, validated public IP literal (avoiding a second DNS lookup).
- Website collection makes one bounded HTTP(S) request, verifies TLS, reads at most 128 KiB,
  does not follow redirects, and rejects hostnames resolving to non-public addresses.
- IP enrichment rejects non-global addresses before external requests.
- Threat feeds are queried only through documented passive lookup interfaces.
- Provider calls use request timeouts; no active probing or attack behavior is implemented.

The website collector performs a DNS public-address check before its HTTP request. Because
standard Requests resolution is performed again when connecting, a DNS-rebinding race is a
remaining hardening limitation; production deployment should use a connection strategy that
pins the validated address while preserving Host/SNI and certificate verification. Run only
within the authorised hackathon scope.

This package does not implement port scanning, crawling, exploitation, credential attacks,
login attempts, form submissions, malware deployment, evasion or unauthorised access.

## 12. Testing and quality checks

Run:

```bash
python -m pytest -v
python -m pytest --cov=intelligence --cov-report=term-missing
ruff format --check .
ruff check .
```

Tests mock external provider responses. Normal unit tests do not require API credentials.
The suite covers domain validation, DNS/RDAP/TLS helpers, bounded website behavior, provider
response handling, payment parsing, IP validation/enrichment, risk scoring, correlation,
snapshot comparison and unified JSON serialization.

## 13. Implementation status

| Feature | Status |
|---|---|
| DNS / RDAP / TLS domain profile | Implemented; existing collectors retained |
| Website metadata and headers | Implemented; passive bounded collector retained |
| URLhaus adapter | Implemented; requires `URLHAUS_AUTH_KEY` for live checks |
| PhishTank adapter | Implemented; `PHISHTANK_APP_KEY` recommended |
| Spamhaus DBL adapter | Implemented; DQS key recommended, public mirror is opt-in |
| UPI VPA analysis | Implemented; offline format/hint analysis only |
| IFSC validation | Implemented; format only, no bank lookup |
| Explainable risk scoring | Implemented; version 1.2 heuristic |
| Public IP enrichment | Implemented; requires `IPWHO_API_KEY` |
| Infrastructure correlation | Implemented for caller-supplied context; weak signals only |
| Snapshot comparison | Implemented; caller owns persistence and scheduling |
| Unified profile and JSON output | Implemented |
| FastAPI adapter | Documented example; main-backend integration remains with Member 01 |
| Continuous scheduled monitoring | Requires main-backend scheduler and persistence integration |
| DNS connection pinning for website HTTP | Remaining production hardening item |

## 14. Dependencies

Runtime dependencies are intentionally limited to Pydantic v2, dnspython and Requests.
FastAPI is not a dependency of this package because the main application owns the server.

## 15. Official provider documentation

- URLhaus Community API: https://urlhaus.abuse.ch/api/
- PhishTank API information: https://www.phishtank.org/api_info.php
- PhishTank developer information: https://www.phishtank.org/developer_info.php
- Spamhaus DBL FAQ and DNS response codes: https://www.spamhaus.org/faqs/domain-blocklist/
- Spamhaus DQS DNS query documentation: https://docs.spamhaus.com/datasets/docs/source/70-access-methods/data-query-service/000-intro.html
- IPWho API overview: https://www.ipwho.org/docs/gettingstarted/overview
- IPWho authentication: https://www.ipwho.org/docs/gettingstarted/authentication
