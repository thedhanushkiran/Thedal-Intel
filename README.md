[README (3).md](https://github.com/user-attachments/files/36519232/README.3.md)
<div align="center">

```text
╔══════════════════════════════════════════════════════════════════════════════╗
║                                                                              ║
║   ████████╗██╗  ██╗███████╗██████╗  █████╗ ██╗                              ║
║   ╚══██╔══╝██║  ██║██╔════╝██╔══██╗██╔══██╗██║                              ║
║      ██║   ███████║█████╗  ██║  ██║███████║██║       I N T E L               ║
║      ██║   ██╔══██║██╔══╝  ██║  ██║██╔══██║██║                              ║
║      ██║   ██║  ██║███████╗██████╔╝██║  ██║███████╗                         ║
║      ╚═╝   ╚═╝  ╚═╝╚══════╝╚═════╝ ╚═╝  ╚═╝╚══════╝                         ║
║                                                                              ║
╚══════════════════════════════════════════════════════════════════════════════╝
```

<img src="https://readme-typing-svg.demolab.com?font=Fira+Code&weight=500&size=17&duration=2200&pause=700&color=39FF88&center=true&vCenter=true&width=760&lines=%5BSYSTEM+ONLINE%5D+THEdal+INTELLIGENCE+CONSOLE;COMPLAINT+INGESTION+%2F%2F+INDICATOR+EXTRACTION;CROSS-CASE+CORRELATION+%2F%2F+PASSIVE+RISK+ASSESSMENT;TRACE.+CORRELATE.+VERIFY.+HUMAN+IN+THE+LOOP." alt="Animated terminal status" />

<br/>

<img src="assets/cyber-crime-wing-logo.webp" alt="Cyber Crime Wing, Tamil Nadu Police emblem" width="230" />

<sub>Official Cyber Crime Wing, Tamil Nadu Police emblem — reproduced with permission. Thedal-Intel remains an independent investigation-support prototype and is not represented as an official police or government system.</sub>

<br/>

[![CI](https://img.shields.io/github/actions/workflow/status/thedhanushkiran/thedal-intel/ci.yml?branch=main&style=for-the-badge&logo=githubactions&logoColor=white&label=CI)](https://github.com/thedhanushkiran/Thedal-Intel/actions/workflows/ci.yml)
[![Backend](https://img.shields.io/badge/API-FastAPI-159957?style=for-the-badge&logo=fastapi&logoColor=white)](backend/README.md)
[![Frontend](https://img.shields.io/badge/UI-React%20%2B%20Vite-159957?style=for-the-badge&logo=react&logoColor=white)](frontend/README.md)
[![License](https://img.shields.io/badge/license-see%20LICENSE-30363D?style=for-the-badge)](LICENSE)

<br/>

`INTELLIGENCE • CORRELATION • HUMAN VERIFICATION`

</div>

---

## `01 // MISSION BRIEF`

**Thedal** (தேடல் — *search / trace*) is an investigation-support prototype that connects complaint data with the digital indicators hidden inside it.

Thedal-Intel pairs a **FastAPI** complaint-ingestion backend with a **React/Vite** investigation dashboard. Analysts can upload CSV/XLSX complaint batches, extract indicators deterministically, correlate them against other stored complaints, and request a passive, explainable risk assessment.

> [!IMPORTANT]
> This is an investigation-support prototype, not an official government system, an autonomous law-enforcement tool, or a legal decision-maker. Human verification is required before action.

## `02 // SYSTEM FLOW`

<div align="center">

```text
  ┌──────────────────┐
  │  COMPLAINT DATA   │
  │   CSV / XLSX      │
  └────────┬─────────┘
           │
           ▼
  ┌──────────────────┐       ┌─────────────────────┐
  │  INGESTION API   │──────▶│  INDICATOR ENGINE   │
  │     FastAPI      │       │  deterministic      │
  └──────────────────┘       │  extraction / regex │
                             └──────────┬──────────┘
                                        │
                                        ▼
                             ┌─────────────────────┐
                             │  CORRELATION CORE   │
                             │  shared indicators  │
                             │  across complaints  │
                             └──────────┬──────────┘
                                        │
                                        ▼
                             ┌─────────────────────┐
                             │  PASSIVE RISK CHECK │
                             │  explainable factors│
                             └──────────┬──────────┘
                                        │
                                        ▼
                             ┌─────────────────────┐
                             │  ANALYST REVIEW     │
                             │  human verification │
                             └─────────────────────┘

              ┌────────────────────────────────────┐
              │   CONFIGURED DB  //  SQLITE DEFAULT │
              └────────────────────────────────────┘
```

</div>

## `03 // CAPABILITY MATRIX`

| Module | Current state |
|---|---|
| Complaint upload (CSV/XLSX/XLSM) and storage | ✅ Implemented |
| Deterministic URL, domain, email, phone, UPI and crypto indicator extraction | ✅ Implemented |
| Cross-complaint indicator correlation | ✅ Implemented |
| Passive domain / website / payment risk assessment | ✅ Computed on demand; not persisted |
| Complaint-to-annexure export | ✅ Implemented |
| Analyst assignment and verification decisions | 🧪 Prototype UI only; no backing API |
| Evidence vault, notices, takedown actions and monitoring alerts | 🧪 Prototype UI only; no backing API |

The dashboard marks prototype-only workflows visibly. A screen should not be mistaken for a persisted workflow unless its backing API exists.

## `04 // TECH STACK`

<div align="center">

![Python](https://img.shields.io/badge/Python-Backend-3776AB?style=flat-square&logo=python&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-API-009688?style=flat-square&logo=fastapi&logoColor=white)
![React](https://img.shields.io/badge/React-Frontend-61DAFB?style=flat-square&logo=react&logoColor=black)
![Vite](https://img.shields.io/badge/Vite-Build-646CFF?style=flat-square&logo=vite&logoColor=white)
![SQLite](https://img.shields.io/badge/SQLite-Storage-003B57?style=flat-square&logo=sqlite&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Optional-4169E1?style=flat-square&logo=postgresql&logoColor=white)

</div>

- **Backend:** Python, FastAPI
- **Frontend:** React, Vite
- **Storage:** SQLite by default; PostgreSQL is optional
- **Extraction:** deterministic, rule-based indicator parsing

## `05 // DATABASE CONFIGURATION`

SQLite is the default for local development:

```text
DATABASE_URL=sqlite:///./data/thedal.db
```

For deployments beyond a laptop demo, install the optional PostgreSQL driver from
`backend/` with `pip install -e ".[postgres]"`, then configure:

```text
DATABASE_URL=postgresql+psycopg://user:password@host:5432/thedal?sslmode=require
```

Keep credentials private and URL-encode special characters. See the project guide for
session-secret and HTTPS cookie settings.

## `06 // BOOT SEQUENCE`

### Requirements

- Python 3.11+
- Node.js and npm
- Git

### Windows PowerShell

```powershell
# 1. Backend
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -e ".[test]"
python -m app.cli create-admin
uvicorn app.main:app --reload
```

Open a **second terminal**:

```powershell
# 2. Frontend
cd frontend
npm ci
npm run dev
```

Open the local URL printed by Vite (the project currently documents `http://localhost:3000`).

The administrator bootstrap prompts for credentials and only works while the configured
database has no users. Administrators can create analyst and administrator accounts in
**Settings → User accounts**; public sign-up is disabled. Passwords are stored as salted
scrypt hashes, and protected APIs require an authenticated session. Set a private,
stable `SESSION_SECRET` for deployments and enable `SESSION_COOKIE_SECURE=true` when
serving over HTTPS.

After the first install, the project helper can start both services:

```powershell
.\start-local.ps1
```

More detail: [Project guide](docs/PROJECT_GUIDE.md) · [Backend README](backend/README.md) · [Frontend README](frontend/README.md)

## `07 // DEMO DATA`

```powershell
# Backend tests
cd backend
.\.venv\Scripts\Activate.ps1
python scripts/seed_from_openphish.py --limit 40 --output data/openphish_seed.csv
```

This script retrieves URLs listed in the public OpenPhish feed, wraps them in clearly
labeled synthetic NCRP-style complaints, and sends them through the authenticated API
so the real extraction and correlation paths can be demonstrated. Start the backend
and create a local administrator first; the script prompts for those credentials.
The generated CSV is ignored by Git and contains no victim narrative or identifying
suspect details.

Use demo data responsibly and follow the source feed's terms and rate limits.

## `08 // VALIDATION`

```powershell
# Backend tests
cd backend
python -m pytest

# Frontend checks (from repository root)
cd ..\frontend
npm run lint
npm run build
```

## `09 // TRUST & LIMITATIONS`

The risk scorer is intentionally rule-based and explainable. Each score is accompanied by contributing factors and evidence rather than an opaque judgement.

- A risk score is an indicator for review, **not proof of wrongdoing**.
- Automated output must not be treated as a legal finding.
- Human verification is required before decisions or enforcement actions.
- Prototype UI elements do not imply that the corresponding backend workflow is operational.

---

<div align="center">

```text
  [ TRACE ] ───────── [ CORRELATE ] ───────── [ VERIFY ]
       \                                      /
        '----------- HUMAN REVIEW -----------'
```

**THEdal-INTEL** · Built for a Tamil Nadu hackathon submission

<sub>Repository: <a href="https://github.com/thedhanushkiran/thedal-intel">thedhanushkiran/thedal-intel</a></sub>

</div>
