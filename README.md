# Thedal-Intel

**A complaint-triage and cyber-indicator analysis prototype for Tamil Nadu.**

[![CI](https://img.shields.io/github/actions/workflow/status/thedhanushkiran/Thedal-Intel/ci.yml?branch=main&label=CI)](https://github.com/thedhanushkiran/Thedal-Intel/actions/workflows/ci.yml)
[![FastAPI](https://img.shields.io/badge/API-FastAPI-009688)](backend/README.md)
[![React and Vite](https://img.shields.io/badge/UI-React%20%2B%20Vite-646CFF)](frontend/README.md)

Thedal-Intel combines a FastAPI backend with a React/Vite dashboard. It ingests complaint
spreadsheets, extracts indicators deterministically, finds matching indicators across
saved complaints, and can request an explainable passive risk assessment.

> **Scope:** This is an independent investigation-support prototype, not an official
> government system or a legal decision-maker. Automated results require human review.

## What works today

| Area | Behavior |
|---|---|
| Complaint ingestion | CSV/XLSX/XLSM uploads are stored |
| Indicator extraction | URLs, domains, email, phone, UPI, and supported identifiers are stored with source information |
| Cross-complaint correlation | Queries other saved records by indicator kind and normalized value |
| Passive risk analysis | On demand; deterministic factors and disclaimer shown, results not saved |
| Complaint annexure | Downloads stored complaint fields and extracted indicators |
| Analyst and enforcement workflows | Assignment, decisions, evidence, notices, takedowns, and alerts are prototype-only |

Risk assessments are deterministic and include their contributing factors, evidence, and
disclaimer. The export does not imply that an on-demand assessment was saved with the
complaint.

## Data flow

```mermaid
flowchart LR
    U[Complaint CSV/XLSX] --> A[Authenticated FastAPI upload]
    A --> C[(Configured database)]
    A --> X[Deterministic indicator extraction]
    X --> C
    C --> Q[Cross-complaint indicator queries]
    X --> R[On-demand passive risk assessment]
    R --> H[Factor-by-factor results for human review]
    C --> E[Complaint and indicator annexure export]
```

## Run locally

Requirements: Python 3.11+, Node.js, and npm.

### Backend

From the repository root:

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -e ".[test]"
python -m app.cli create-admin
uvicorn app.main:app --reload
```

The first-administrator command prompts for credentials and only works with an empty
user database. After signing in, administrators can create analyst, intern, and
administrator accounts in **Settings → User accounts**. There is no public sign-up.

### Frontend

In a second terminal:

```powershell
cd frontend
npm ci
npm run dev
```

Open <http://localhost:3000>. Vite forwards `/api` requests to the backend at
`http://127.0.0.1:8000`; set `API_PROXY_TARGET` to use another backend URL.

After dependencies are installed, run `.\start-local.ps1` from the repository root to
start or reuse both services.

## Configuration

SQLite is the local-development default:

```text
DATABASE_URL=sqlite:///./data/thedal.db
```

For PostgreSQL, install the optional driver from `backend/`:

```powershell
pip install -e ".[postgres]"
```

Then configure a PostgreSQL SQLAlchemy URL, for example:

```text
DATABASE_URL=postgresql+psycopg://user:password@host:5432/thedal?sslmode=require
```

Keep database credentials and `SESSION_SECRET` private. Set `SESSION_COOKIE_SECURE=true`
when serving over HTTPS. See [docs/PROJECT_GUIDE.md](docs/PROJECT_GUIDE.md) for details.

## Demo data

The dashboard's optional demo mode uses fictional records and does not write to the
backend. To seed the backend separately with URLs from the public OpenPhish feed:

1. Start the backend and create a local administrator as shown above.
2. From `backend/`, activate the virtual environment and run:

   ```powershell
   .\.venv\Scripts\Activate.ps1
   python scripts/seed_from_openphish.py --limit 40 --output data/openphish_seed.csv
   ```

The script fetches up to 50 feed URLs, wraps each in clearly labeled synthetic,
non-identifying NCRP-style text, prompts for administrator credentials, and uploads
the CSV through the authenticated complaint API. The URLs come from OpenPhish; the
wrapper narratives and suspect placeholders are synthetic. The generated CSV is
ignored by Git.

## Validate changes

```powershell
cd backend
python -m pytest
cd ..\frontend
npm run lint
npm run build
```

## Project documentation

- [Project guide](docs/PROJECT_GUIDE.md): architecture, data flow, configuration, and reviewer workflow
- [Backend guide](backend/README.md): API and backend development
- [Frontend guide](frontend/README.md): dashboard development

The active application is in `backend/` and the top-level `frontend/`. The nested
`frontend/Thedal-Intel/` directory is a historical snapshot and is not part of the
active build.
