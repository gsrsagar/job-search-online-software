---
name: india-job-search
description: Search live jobs across India (Naukri, LinkedIn, Indeed, Glassdoor, Google Jobs) from a resume or technology stack, returning direct apply links for freshers, experienced, and internships.
---

# India Job Search Skill

Use this skill whenever the user provides a **technology stack**, **job role**, or **resume** (PDF/text) and wants to find fresh, live job openings across India (freshers, experienced, internships) with direct apply links.

## Prerequisites
- Python virtual environment at `.venv\Scripts\python.exe` with `python-jobspy` (from `repos/JobSpy`), `pypdf`, `fastapi`, `uvicorn`, and `pandas` installed.
- Backend API server: `backend/main.py`
- ReactJS frontend: `frontend/`

## How to Run a Live Job Search (CLI)
You can run the scraper directly using `.venv\Scripts\python.exe`:

```powershell
.\.venv\Scripts\python.exe backend/scraper.py --query "ReactJS Developer" --location "India" --experience "all" --results 25
```

Or if the user provides a resume PDF:
```powershell
.\.venv\Scripts\python.exe backend/scraper.py --resume "path/to/resume.pdf" --location "India" --results 25
```

## How to Start the Full-Stack ReactJS Application
1. Build the React frontend (or run in dev mode):
   ```powershell
   cd frontend; npm run build
   ```
2. Start the FastAPI backend (which serves both `/api/jobs` and the built React app, or run Vite dev server):
   ```powershell
   .\.venv\Scripts\uvicorn.exe backend.main:app --host 127.0.0.1 --port 8000
   ```
3. Open `http://127.0.0.1:8000` in the browser. Every search or page refresh/rerun triggers a fresh live scrape across Naukri, LinkedIn, Indeed, and Google Jobs in India and returns direct apply links.
