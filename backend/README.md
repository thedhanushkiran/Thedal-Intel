# Thedal Intelligence

Local backend for authorised cybercrime complaint processing and cyber-indicator extraction.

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
uvicorn app.main:app --reload
```

API docs: <http://127.0.0.1:8000/docs>

The React dashboard lives in `../frontend`. Its Vite development server proxies API requests to this backend.

## Run tests
```powershell
pytest
```

## Upload example
```powershell
curl.exe -F "file=@complaints.xlsx" http://127.0.0.1:8000/api/v1/complaints/upload
```

## Limitations
- The source statement and exact NCRP column names are not present in this workspace; aliases are supported, but validation may need adjustment after the official schema is supplied.
- XLSX macro/safe-mode behavior follows openpyxl and is read-only.
- Local AI contextual interpretation is intentionally deferred until a stable model runtime contract is selected.
