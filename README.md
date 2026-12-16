# Thedal-Intel

Thedal-Intel combines a FastAPI complaint-ingestion backend with a React/Vite investigation dashboard. The dashboard can upload CSV/XLSX complaint batches, display stored complaints, and show deterministic indicators extracted by the backend.

## Run locally (PowerShell)

Start the backend from `backend`:

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -e ".[test]"
uvicorn app.main:app --reload
```

In another terminal, start the frontend from `frontend`:

```powershell
cd frontend
npm install
npm run dev
```

Open <http://localhost:3000>. Vite proxies `/api` requests to `http://127.0.0.1:8000`; set `API_PROXY_TARGET` to override the backend URL.

## Validation

```powershell
cd backend
pytest
cd ..\frontend
npm run lint
npm run build
```

The dashboard still contains prototype-only investigation workflows. Analyst decisions, assignments, risk scoring, notices, and takedown actions are not persisted by the current API. Only authorized human review should lead to enforcement actions.
