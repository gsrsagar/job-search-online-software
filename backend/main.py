import os
import io
from typing import List, Optional
from fastapi import FastAPI, File, Form, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel
from pypdf import PdfReader

from backend.scraper import extract_keywords_from_text, search_india_jobs

app = FastAPI(title="India & Global Remote AI Job Search API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class JobSearchRequest(BaseModel):
    query: str = "Software Developer"
    location: str = "India"
    experience: str = "all"
    remote_only: bool = False
    results_wanted: int = 20
    hours_old: int = 72
    sites: Optional[List[str]] = None


@app.post("/api/jobs")
def get_jobs(req: JobSearchRequest):
    jobs = search_india_jobs(
        query=req.query,
        location=req.location,
        experience=req.experience,
        remote_only=req.remote_only,
        results_wanted=req.results_wanted,
        hours_old=req.hours_old,
        sites=req.sites,
    )
    return {"query": req.query, "count": len(jobs), "jobs": jobs}


@app.post("/api/upload-resume")
async def search_by_resume(
    file: UploadFile = File(...),
    location: str = Form("India"),
    experience: str = Form("all"),
    remote_only: bool = Form(False),
    results_wanted: int = Form(20),
):
    content = await file.read()
    text = ""
    if file.filename and file.filename.lower().endswith(".pdf"):
        reader = PdfReader(io.BytesIO(content))
        text = "\n".join(page.extract_text() or "" for page in reader.pages)
    else:
        text = content.decode("utf-8", errors="ignore")

    keywords = extract_keywords_from_text(text)
    query = " ".join(keywords[:3]) if keywords else "Software Developer"
    jobs = search_india_jobs(
        query=query,
        location=location,
        experience=experience,
        remote_only=remote_only,
        results_wanted=results_wanted,
    )
    return {"extracted_keywords": keywords, "query": query, "count": len(jobs), "jobs": jobs}


frontend_dist = os.path.join(os.path.dirname(os.path.dirname(__file__)), "frontend", "dist")
if os.path.isdir(frontend_dist):
    app.mount("/", StaticFiles(directory=frontend_dist, html=True), name="static")
