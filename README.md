# Thedal-Intel

Thedal-Intel combines a FastAPI complaint-ingestion backend with a React/Vite investigation dashboard. The dashboard can upload CSV/XLSX complaint batches, display stored complaints, and show deterministic indicators extracted by the backend.

## Start here

- **Architecture, source map, data flow, and reviewer workflow:** [docs/PROJECT_GUIDE.md](docs/PROJECT_GUIDE.md)
- **Backend setup and API details:** [backend/README.md](backend/README.md)
- **Frontend setup and commands:** [frontend/README.md](frontend/README.md)

The active application lives in `backend/` and `frontend/`. The older nested snapshot at `frontend/Thedal-Intel/` is retained for reference only; it is not part of the active build or runtime.

## Run locally (PowerShell)

Start the backend from `backend`:

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -e ".[test]"
python -m app.cli create-admin
uvicorn app.main:app --reload
```

In another terminal, start the frontend from `frontend`:

```powershell
cd frontend
npm install
npm run dev
```

Open <http://localhost:3000>. Vite proxies `/api` requests to `http://127.0.0.1:8000`; set `API_PROXY_TARGET` to override the backend URL.

After installing the backend and frontend dependencies once, start or reuse both local services from the project root with:

```powershell
.\start-local.ps1
```

The script checks backend and frontend readiness, reuses services already responding on the expected ports, opens the dashboard, and reports port conflicts instead of starting duplicate processes.

The first administrator is created through the interactive command above. It only works while the configured database has no users. Administrators can create analyst and administrator accounts in the dashboard's **Settings → User accounts** section; public sign-up is disabled. User passwords are stored as salted scrypt hashes. Set `SESSION_SECRET` to a stable, private value before deployment; when serving over HTTPS, also set `SESSION_COOKIE_SECURE=true`.

The complaints, indicators, and intelligence APIs require an authenticated account. `/health` remains available for health checks.

## Validation

```powershell
cd backend
pytest
cd ..\frontend
npm run lint
npm run build
```

The dashboard still contains prototype-only investigation workflows. Analyst decisions, assignments, risk scoring, notices, and takedown actions are not persisted by the current API. Only authorized human review should lead to enforcement actions.
