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

After sign-in, the dashboard loads complaints and extracted indicators from the backend API. An empty response stays empty, and API errors are displayed rather than silently replaced with sample data. Use **Load demo seed data** to explicitly view fictional sample records; demo mode is labeled and remains local to the browser. **Return to saved data** reloads the backend records.

Analyst decisions, assignment, risk assessment, evidence capture, notices, monitoring alerts, and takedown workflows remain prototype-only and are not saved or dispatched by the backend. The dashboard labels these features accordingly. Cross-complaint indicator correlation is not implemented yet.

The Tamil Nadu Cyber Crime Wing logo asset is sourced from its [verified official account](https://x.com/tncybercrimeoff).

## Validate

```powershell
npm run lint
npm run build
```
