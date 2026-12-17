<div align="center">

```text
  ████████╗██╗  ██╗███████╗██████╗  █████╗ ██╗
  ╚══██╔══╝██║  ██║██╔════╝██╔══██╗██╔══██╗██║
     ██║   ███████║█████╗  ██║  ██║███████║██║         INTEL
     ██║   ██╔══██║██╔══╝  ██║  ██║██╔══██║██║
     ██║   ██║  ██║███████╗██████╔╝██║  ██║███████╗
     ╚═╝   ╚═╝  ╚═╝╚══════╝╚═════╝  ╚═╝  ╚═╝╚══════╝
```

**Complaint triage · indicator extraction · cross-complaint correlation**

<sub>Project-created emblem; not an official department insignia.</sub>

[![CI](https://img.shields.io/github/actions/workflow/status/thedhanushkiran/Thedal-Intel/ci.yml?branch=main&style=for-the-badge&logo=githubactions&logoColor=white&label=CI)](https://github.com/thedhanushkiran/Thedal-Intel/actions/workflows/ci.yml)
[![Backend](https://img.shields.io/badge/backend-FastAPI-0B3D2E?style=for-the-badge&logo=fastapi&logoColor=white)](backend/README.md)
[![Frontend](https://img.shields.io/badge/frontend-React%20%2B%20Vite-0B3D2E?style=for-the-badge&logo=react&logoColor=white)](frontend/README.md)
[![License](https://img.shields.io/badge/license-see%20LICENSE-0B3D2E?style=for-the-badge)](LICENSE)

</div>

---

## What this is

Thedal-Intel pairs a FastAPI complaint-ingestion backend with a React/Vite investigation
dashboard. Analysts upload CSV/XLSX complaint batches; the backend extracts indicators
deterministically, finds other saved complaints sharing normalized indicators, and can
run a passive, explainable risk assessment on demand.

The product boundary is explicit: persisted case data is distinct from prototype-only
workflows, and the dashboard labels actions that are not backed by persistence.

```text
CSV / XLSX upload
       │
       ▼
Complaint storage ──► Deterministic indicator extraction
                              │
                              ▼
                  Live cross-complaint correlation
                              │
                              ▼
               Optional passive risk assessment
               (explainable; not persisted)
```

## Why "Thedal"

தேடல் (*thedal*) is Tamil for **search / trace**. The project traces indicators in
complaint rows, including domains, URLs, UPI IDs, phone numbers, emails, and other
supported indicator types.

## Quick start

### Backend

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -e ".[test]"
python -m app.cli create-admin
uvicorn app.main:app --reload
```

The administrator bootstrap prompts for credentials and only works while the configured
database has no users. Administrators can create analyst and administrator accounts in
**Settings → User accounts**; public sign-up is disabled.

### Frontend

In another terminal:

```powershell
cd frontend
npm ci
npm run dev
```

Open <http://localhost:3000>. Vite proxies `/api` requests to
`http://127.0.0.1:8000`; set `API_PROXY_TARGET` to use another backend URL.

After dependencies are installed, the repository-root helper can start or reuse both
local services:

```powershell
.\start-local.ps1
```

More architecture, data flow, configuration, and reviewer instructions:
[docs/PROJECT_GUIDE.md](docs/PROJECT_GUIDE.md). See also the
[backend guide](backend/README.md) and [frontend guide](frontend/README.md).

## What's real vs. prototype

| Capability | Status |
|---|---|
| Complaint upload (CSV/XLSX/XLSM) and storage | Persisted |
| Deterministic indicator extraction | Persisted with source field and row |
| Cross-complaint indicator correlation | Queried live from stored indicators |
| Passive domain risk assessment | On demand; factors and disclaimer shown; not persisted |
| Complaint annexure export | Download of stored complaint fields and indicators |
| Analyst assignment, verification decisions | Prototype UI only; no backing API or persistence |
| Evidence vault, notices, takedown actions, monitoring alerts | Prototype UI only; no backing API or persistence |

Intelligence results are not saved to case records. The annexure states when findings
are unavailable rather than implying that an on-demand analysis was persisted. The
separate specialist risk dashboard remains a prototype; the Investigation Details
screen can run the existing passive analysis API on request.

## Demo data

The dashboard's optional demo mode uses fictional sample records, is visibly labeled,
and does not write to the backend.

To populate the backend with actual URLs from the public OpenPhish feed, start the
backend and create a local administrator as shown above, then run:

```powershell
cd backend
.\.venv\Scripts\Activate.ps1
python scripts/seed_from_openphish.py --limit 40 --output data/openphish_seed.csv
```

The script fetches up to 50 feed URLs, wraps them in clearly labeled synthetic,
non-identifying NCRP-style rows, prompts for the administrator credentials, and uploads
the CSV through the authenticated complaint API. The generated CSV is ignored by Git.
It contains no victim narrative or identifying suspect details. This is separate from
the frontend's fictional demo mode.

## Database configuration

SQLite is the default for local development:

```text
DATABASE_URL=sqlite:///./data/thedal.db
```

For deployments beyond a laptop demo, install the optional PostgreSQL driver from
`backend/` with `pip install -e ".[postgres]"` and configure
`DATABASE_URL=postgresql+psycopg://user:password@host:5432/thedal?sslmode=require`.
Keep credentials private and URL-encode special characters. See the project guide for
session-secret and HTTPS cookie settings.

## Validation

```powershell
cd backend
python -m pytest
cd ..\frontend
npm run lint
npm run build
```

The deterministic risk scorer is auditable: its score includes contributing factors
and evidence. It is **not a legal finding**; human verification is required before
any action is taken.

<div align="center">
<sub>Built for a Tamil Nadu hackathon submission. <code>frontend/Thedal-Intel/</code>
is a historical snapshot and is not part of the active application.</sub>
</div>
