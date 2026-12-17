# Project and Review Guide

This guide maps the active application, explains the request/data flow, and provides a short path for reviewers to run and validate it.

## Active project layout

```text
Thedal-Intel/
├── .github/workflows/ci.yml       # Automated backend and frontend checks
├── backend/
│   ├── app/
│   │   ├── api/                   # Authentication, complaints, indicators, intelligence routes
│   │   ├── core/config.py         # Environment-backed settings
│   │   ├── services/              # Authentication, ingestion, extraction, intelligence adapter
│   │   ├── cli.py                 # One-time initial administrator setup
│   │   ├── db.py                  # SQLAlchemy engine and session dependency
│   │   ├── main.py                # FastAPI middleware, database setup, route registration
│   │   ├── models.py              # User, complaint, and extracted-indicator tables
│   │   └── schemas.py             # API request and response models
│   ├── intelligence/              # Passive domain, website, payment, risk, and evidence modules
│   ├── scripts/                    # Optional real-feed demo data seeding
│   ├── tests/                     # Unit, API, authentication, and bootstrap tests
│   ├── data/                      # Local SQLite database (generated, not committed)
│   └── pyproject.toml             # Backend dependencies and pytest configuration
├── docs/PROJECT_GUIDE.md          # This architecture and reviewer guide
├── frontend/
│   ├── design/                    # Static design references, not runtime screens
│   ├── Thedal-Intel/               # Historical nested snapshot; not the active app
│   ├── src/components/            # Dashboard, login, account, and investigation screens
│   ├── src/services/              # API client and backend-to-dashboard mapping
│   ├── src/types/                 # Shared frontend data contracts
│   ├── src/App.tsx                # Session gate and dashboard orchestration
│   ├── src/index.css               # Theme tokens and shared styling
│   ├── package.json               # Frontend commands and dependencies
│   └── vite.config.ts             # Dev server and backend API proxy
├── LICENSE
└── README.md                      # Project entry point and quick start
```

Only `backend/` and the top-level `frontend/` are active application roots. `frontend/Thedal-Intel/` is a historical nested snapshot retained for reference; it is not imported, built, or served by the active application.

## Request and data flow

```text
Browser
  └── React dashboard (frontend/src)
       └── /api requests through the Vite proxy
            └── FastAPI (backend/app/main.py)
                 ├── Session authentication and role checks
                 ├── Complaint upload
                 │    └── CSV/XLSX parsing and row validation
                 │         └── Complaint + raw row saved to SQLite
                 │              └── Deterministic indicator extraction and persistence
                 ├── Complaint and indicator reads
                 │    └── API results mapped to dashboard models
                 └── Domain intelligence request
                      └── Passive collection, analysis, and typed result
```

### Authentication and account setup

1. Run the backend's interactive bootstrap command while the configured database has no users.
2. The initial administrator signs in through the dashboard.
3. Administrators create analyst or administrator accounts in **Settings → User accounts**. There is no public sign-up endpoint.
4. Passwords are stored as salted scrypt hashes. Login establishes a signed session cookie; protected APIs reject anonymous requests.
5. `/health` is public for service checks. Complaint, indicator, and intelligence routes require a valid session.

The password minimum is 12 characters. The bootstrap flow prompts locally, so do not put account passwords in source code, documentation, or commits.

### Complaint ingestion

1. An authenticated user uploads a CSV, XLSX, or XLSM file to `POST /api/v1/complaints/upload`.
2. The backend enforces a 10 MB limit, reads the first spreadsheet sheet when applicable, normalizes known column aliases, and rejects empty or unusable rows.
3. Valid complaint fields and the original row are stored in SQLite.
4. URLs, domains, email addresses, phone numbers, UPI IDs, social identifiers, and cryptocurrency-like values are extracted deterministically and stored with their source field, row, and context.
5. After sign-in, the frontend fetches complaints and indicators, maps them into dashboard records, and displays saved cases. An empty API response stays empty, and API errors are shown instead of silently substituting sample complaints. Reviewers can explicitly load fictional demo seed data from the dashboard; demo mode is visibly labeled and is never written to the backend.
6. Investigation Details can query other saved complaints sharing an extracted indicator and run passive domain-risk analysis on demand. The correlation is derived from stored indicators; intelligence results are not persisted.

## Important source locations

| Concern | Source |
| --- | --- |
| API bootstrap, session middleware, protected routes | `backend/app/main.py` |
| API endpoint definitions | `backend/app/api/` |
| Password hashing, session lookup, role checks | `backend/app/services/auth.py` |
| Interactive first-admin bootstrap | `backend/app/cli.py` |
| Upload validation and CSV/XLSX parsing | `backend/app/services/ingestion.py` |
| Indicator extraction and field aliases | `backend/app/services/extraction.py` |
| Database models and connection | `backend/app/models.py`, `backend/app/db.py` |
| Passive intelligence collection and analysis | `backend/intelligence/` |
| Frontend session gate and dashboard state | `frontend/src/App.tsx` |
| HTTP client and request/response types | `frontend/src/services/api.ts` |
| Dashboard mapping and screens | `frontend/src/services/complaintMapper.ts`, `frontend/src/components/` |

## Reviewer workflow

From the repository root, open two PowerShell terminals.

### Terminal 1: backend

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -e ".[test]"
python -m app.cli create-admin
uvicorn app.main:app --reload
```

The administrator command prompts for name, email, and a password of at least 12 characters. It refuses to bootstrap a non-empty user database.

### Terminal 2: frontend

```powershell
cd frontend
npm ci
npm run dev
```

Open <http://localhost:3000>. The API documentation is at <http://127.0.0.1:8000/docs>. By default, Vite forwards `/api` requests to `http://127.0.0.1:8000`; use `API_PROXY_TARGET` to change the backend target.

### Run the checks

```powershell
cd backend
python -m pytest
cd ..\frontend
npm run lint
npm run build
```

The CI workflow runs the backend tests and frontend type-check/build on pushes to `main` and `test/**`, and on pull requests targeting `main`.

## Configuration and persistence

- SQLite is the local-development default: `DATABASE_URL=sqlite:///./data/thedal.db`, relative to the backend working directory.
- For deployments beyond a laptop demo, install the optional PostgreSQL driver with `pip install -e ".[postgres]"` from `backend/`, then set `DATABASE_URL=postgresql+psycopg://user:password@host:5432/thedal?sslmode=require`. URL-encode special characters in credentials. SQLite remains the default.
- `SESSION_SECRET` should be a stable, private value in a local `backend/.env` or the deployment environment. Generate a value with `python -c "import secrets; print(secrets.token_urlsafe(32))"`.
- Set `SESSION_COOKIE_SECURE=true` only when serving over HTTPS.
- `.env`, local databases, virtual environments, node modules, and build outputs are not source-controlled.

## Demo data seeding

The dashboard's optional frontend demo mode uses fictional sample records. To populate the backend database with real indicator URLs, use the separate OpenPhish seeding script after creating a local administrator with `python -m app.cli create-admin` and starting the backend:

```powershell
cd backend
.\.venv\Scripts\Activate.ps1
python scripts/seed_from_openphish.py --limit 40 --output data/openphish_seed.csv
```

The script fetches up to 50 current URLs from the public [OpenPhish feed](https://openphish.com/feed.txt), writes synthetic, non-identifying NCRP-style wrapper rows to CSV, prompts for the administrator credentials, and uploads the file through the authenticated complaint-upload API. The CSV is ignored by Git because it contains live feed indicators. The wrapper narrative and suspect fields are explicitly synthetic; this script does not use or imply real victim data.

## Current product boundary

Complaints, extracted indicators, and user accounts are stored by the backend. Correlation is queried from saved indicators; passive risk analysis can be run on demand and includes its deterministic factor breakdown and disclaimer. Intelligence results are not saved as case records. Analyst decisions, assignments, evidence capture, notices, monitoring alerts, and takedown actions remain prototype-only and are not persisted. The complaint export includes stored complaint fields and indicators and explicitly notes when no intelligence findings are available.
