# Thedal Intelligence

Local backend for authorised cybercrime complaint processing and cyber-indicator extraction.

For the full source map, data flow, reviewer walkthrough, and validation workflow, see the [project guide](../docs/PROJECT_GUIDE.md).

## Current status
Implemented:
- SQLite database
- CSV/XLSX complaint upload
- Complaint validation and raw-row preservation
- Deterministic extraction of URLs, domains, emails, phones, social identifiers, UPI IDs, and crypto-like addresses
- Complaint and indicator APIs
- Passive domain, TLS, website, payment, and risk-analysis modules
- Focused unit and API tests

Not implemented:
- Persistence for analyst decisions, assignments, and notices
- Monitoring and evidence capture workflows
- Local LLM interpretation

## Setup
```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -e ".[test]"
python -m app.cli create-admin
uvicorn app.main:app --reload
```

The bootstrap command prompts for the initial administrator details and refuses to run once any user exists. Administrators create additional accounts in the dashboard; public sign-up is disabled. Analyst and CyberSecurity Intern accounts can use the dashboard but cannot manage accounts. Passwords are stored as salted scrypt hashes. Configure a stable, private `SESSION_SECRET` for deployments and set `SESSION_COOKIE_SECURE=true` when serving over HTTPS. Authenticated sessions are required for complaint, indicator, and intelligence endpoints; `/health` remains public.

API docs: <http://127.0.0.1:8000/docs>

The React dashboard lives in `../frontend`. Its Vite development server proxies API requests to this backend.

## Run tests
```powershell
pytest
```

## Limitations
- The source statement and exact NCRP column names are not present in this workspace; aliases are supported, but validation may need adjustment after the official schema is supplied.
- XLSX macro/safe-mode behavior follows openpyxl and is read-only.
- Local AI contextual interpretation is intentionally deferred until a stable model runtime contract is selected.
