# India & Global Remote AI Job Search

A full-stack job aggregator that scrapes live job openings across **Naukri, LinkedIn, Indeed, Google Jobs, Remotive, RemoteOK, WeWorkRemotely, Jobicy, WorkingNomads, Himalayas, and Arbeitnow** with **resume PDF/TXT skill extraction**, **experience filters (Internship, Fresher, 2–5, 5–7, 7–9, 8–10+ yrs)**, **Remote Only** mode, and **direct apply links**.

---

## Project Structure

```text
├── backend/                # Python scraper (JobSpy + pypdf + remote APIs)
│   └── scraper.py
├── node-backend/           # Node.js (Express) API server wrapping Python scraper
│   ├── package.json
│   └── server.js
├── frontend/               # ReactJS + Vite 3D UI
│   ├── package.json
│   ├── vite.config.js
│   └── src/
└── .agent/skills/          # Antigravity Agent Skill (india-job-search)
```

---

## One-Command Local Setup

### Windows (PowerShell)
```powershell
python -m venv .venv; .\.venv\Scripts\pip.exe install python-jobspy fastapi uvicorn pypdf python-multipart pandas requests; cd node-backend; npm install; cd ..\frontend; npm install; cd ..
```

### macOS / Linux (Bash)
```bash
python3 -m venv .venv && .venv/bin/pip install python-jobspy fastapi uvicorn pypdf python-multipart pandas requests && (cd node-backend && npm install) && (cd frontend && npm install)
```

---

## Running Locally (Development)

Start both servers in separate terminals (or background):

1. **Node.js Backend API** (port `5000`):
   ```powershell
   cd node-backend
   npm start
   ```
2. **ReactJS Frontend** (port `5173`, proxies `/api` to `http://127.0.0.1:5000`):
   ```powershell
   cd frontend
   npm run dev
   ```
Open **http://localhost:5173/** in your browser.

---

## Build & Production Commands

### Frontend (ReactJS)
```powershell
cd frontend
npm run build      # Outputs production bundle to frontend/dist/
npm run preview    # Preview production build locally
```

### Node.js Backend
```powershell
cd node-backend
npm start          # Runs Express API on http://127.0.0.1:5000
```

---

## Hosting Separately

1. **Frontend (`frontend/`)**:
   - Deploy `frontend/` to **Vercel**, **Netlify**, or **GitHub Pages**.
   - Build command: `npm run build` | Output directory: `dist`.
   - Point API requests to your hosted Node.js backend URL.
2. **Node.js + Python Backend (`node-backend/` + `backend/`)**:
   - Deploy to **Render**, **Railway**, **Fly.io**, or a **VPS** with both **Node.js** and **Python 3.11+** installed.
   - Build command: `python3 -m venv .venv && .venv/bin/pip install python-jobspy pypdf pandas requests && cd node-backend && npm install`
   - Start command: `cd node-backend && npm start`
