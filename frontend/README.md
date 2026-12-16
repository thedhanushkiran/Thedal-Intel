# Thedal-Intel frontend

React/Vite dashboard for the Thedal-Intel complaint and indicator API.

See the [project guide](../docs/PROJECT_GUIDE.md) for the architecture, data flow, and end-to-end reviewer walkthrough.

This top-level `frontend/` directory is the active Vite project. The nested `Thedal-Intel/` directory is a historical snapshot and is not used by the current build.

## Run locally

**Prerequisites:** Node.js 20.19+ and the backend running at `http://127.0.0.1:8000`.

```powershell
npm install
npm run dev
```

Open <http://localhost:3000>. The development server proxies `/api` requests to the backend. Set `API_PROXY_TARGET` to use a different backend URL.

The complaint queue uses stored backend records when available. With no saved records or no backend connection, the dashboard displays clearly identified sample data. Analyst decisions, assignment, risk assessment, evidence capture, notices, and takedown workflows remain prototype-only and are not saved to the backend.

The Tamil Nadu Cyber Crime Wing logo asset is sourced from its [verified official account](https://x.com/tncybercrimeoff).

## Validate

```powershell
npm run lint
npm run build
```
