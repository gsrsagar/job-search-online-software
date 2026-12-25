import argparse
import json
import math
import re
import xml.etree.ElementTree as ET
from typing import List, Optional
import requests
from jobspy import scrape_jobs
from pypdf import PdfReader

COMMON_TECH_KEYWORDS = [
    "python", "java", "javascript", "typescript", "react", "reactjs", "node", "nodejs",
    "angular", "vue", "nextjs", "fastapi", "django", "flask", "spring", "spring boot",
    "sql", "mysql", "postgresql", "mongodb", "redis", "docker", "kubernetes", "aws",
    "azure", "gcp", "terraform", "git", "ci/cd", "machine learning", "deep learning",
    "data science", "data analyst", "devops", "cloud", "c++", "c#", ".net", "go",
    "golang", "rust", "flutter", "react native", "android", "ios", "swift", "kotlin",
    "html", "css", "tailwind", "graphql", "rest api", "microservices", "ai", "llm"
]

EXPERIENCE_QUERY_MAP = {
    "all": "",
    "internship": "intern internship",
    "fresher": "fresher entry level 0-1 years",
    "2-5": "2-5 years experience",
    "5-7": "5-7 years senior",
    "7-9": "7-9 years lead staff",
    "8-10": "8-10 years principal architect",
}

KEYWORD_EXPANSIONS = {
    "web": ["web", "javascript", "node.js", "nodejs", "angular", "react", "reactjs", "frontend", "full stack", "html", "css"],
    ".net": [".net", ".net core", "asp.net", "c#", "web api", "sql server", "microsoft", "entity framework"],
    "dotnet": [".net", ".net core", "asp.net", "c#", "web api", "sql server", "microsoft"],
    "java": ["java", "spring", "spring boot", "microservices", "hibernate", "j2ee"],
    "python": ["python", "django", "flask", "fastapi", "pandas", "pyspark"],
    "node": ["node.js", "nodejs", "express", "nestjs", "typescript", "javascript"],
    "nodejs": ["node.js", "nodejs", "express", "nestjs", "typescript", "javascript"],
    "node.js": ["node.js", "nodejs", "express", "nestjs", "typescript", "javascript"],
    "react": ["react", "reactjs", "next.js", "nextjs", "redux", "typescript", "javascript"],
    "reactjs": ["react", "reactjs", "next.js", "nextjs", "redux", "typescript", "javascript"],
}


def expand_keywords(query: str) -> List[str]:
    q_clean = query.strip().lower()
    terms = [q_clean] if q_clean else []
    for key, expanded in KEYWORD_EXPANSIONS.items():
        if key in q_clean.split() or q_clean == key:
            for t in expanded:
                if t not in terms:
                    terms.append(t)
    return terms


def matches_any_keyword(text: str, keywords: List[str]) -> bool:
    if not keywords:
        return True
    lower = (text or "").lower()
    return any(kw in lower for kw in keywords)


def extract_keywords_from_text(text: str) -> List[str]:
    lower = text.lower()
    found = []
    for kw in COMMON_TECH_KEYWORDS:
        pattern = r"\b" + re.escape(kw) + r"\b"
        if re.search(pattern, lower):
            found.append(kw)
    return found[:6]


def extract_text_from_pdf(pdf_path: str) -> str:
    reader = PdfReader(pdf_path)
    return "\n".join(page.extract_text() or "" for page in reader.pages)


def clean_val(val):
    if val is None:
        return None
    if isinstance(val, float) and math.isnan(val):
        return None
    return str(val) if not isinstance(val, (str, int, float, bool)) else val


def fetch_remotive_jobs(query: str, limit: int = 15) -> List[dict]:
    jobs = []
    try:
        r = requests.get(
            "https://remotive.com/api/remote-jobs",
            params={"search": query, "limit": limit},
            timeout=8,
        )
        if r.ok:
            for item in r.json().get("jobs", [])[:limit]:
                jobs.append({
                    "id": f"remotive-{item.get('id')}",
                    "title": item.get("title") or "Remote Role",
                    "company": item.get("company_name") or "Company",
                    "location": item.get("candidate_required_location") or "Worldwide / Remote",
                    "site": "remotive",
                    "job_type": item.get("job_type") or "remote",
                    "date_posted": (item.get("publication_date") or "")[:10],
                    "salary_min": item.get("salary") or None,
                    "salary_max": None,
                    "currency": "",
                    "apply_url": item.get("url"),
                    "description": "",
                    "is_remote": True,
                })
    except Exception:
        pass
    return jobs


def fetch_remoteok_jobs(query: str, limit: int = 15) -> List[dict]:
    jobs = []
    try:
        tag = query.strip().split()[0].lower() if query.strip() else "dev"
        r = requests.get(
            f"https://remoteok.com/api?tag={tag}",
            headers={"User-Agent": "Mozilla/5.0"},
            timeout=8,
        )
        if r.ok:
            data = r.json()
            for item in data[1 : limit + 1]:
                if not isinstance(item, dict) or not item.get("url"):
                    continue
                jobs.append({
                    "id": f"remoteok-{item.get('id')}",
                    "title": item.get("position") or "Remote Role",
                    "company": item.get("company") or "Company",
                    "location": item.get("location") or "Worldwide / Remote",
                    "site": "remoteok",
                    "job_type": "remote",
                    "date_posted": (item.get("date") or "")[:10],
                    "salary_min": item.get("salary_min") or None,
                    "salary_max": item.get("salary_max") or None,
                    "currency": "USD" if item.get("salary_min") else "",
                    "apply_url": item.get("apply_url") or item.get("url"),
                    "description": "",
                    "is_remote": True,
                })
    except Exception:
        pass
    return jobs


def fetch_weworkremotely_jobs(query: str, limit: int = 15) -> List[dict]:
    jobs = []
    try:
        r = requests.get(
            "https://weworkremotely.com/remote-jobs.rss",
            headers={"User-Agent": "Mozilla/5.0"},
            timeout=8,
        )
        if r.ok:
            root = ET.fromstring(r.text)
            q_lower = query.lower()
            for item in root.findall(".//item"):
                title = item.findtext("title") or ""
                link = item.findtext("link") or ""
                pub_date = item.findtext("pubDate") or ""
                if q_lower and q_lower not in title.lower():
                    continue
                parts = title.split(":", 1)
                company = parts[0].strip() if len(parts) > 1 else "Remote Company"
                role = parts[1].strip() if len(parts) > 1 else title
                jobs.append({
                    "id": f"wwr-{hash(link)}",
                    "title": role,
                    "company": company,
                    "location": "Worldwide / Remote",
                    "site": "weworkremotely",
                    "job_type": "remote",
                    "date_posted": pub_date[:16],
                    "salary_min": None,
                    "salary_max": None,
                    "currency": "",
                    "apply_url": link,
                    "description": "",
                    "is_remote": True,
                })
                if len(jobs) >= limit:
                    break
    except Exception:
        pass
    return jobs


def fetch_jobicy_jobs(query: str, limit: int = 15) -> List[dict]:
    jobs = []
    try:
        tag = query.strip().split()[0].lower() if query.strip() else "dev"
        r = requests.get(
            "https://jobicy.com/api/v2/remote-jobs",
            params={"count": limit, "tag": tag},
            headers={"User-Agent": "Mozilla/5.0"},
            timeout=8,
        )
        if r.ok:
            for item in r.json().get("jobs", [])[:limit]:
                jobs.append({
                    "id": f"jobicy-{item.get('id')}",
                    "title": item.get("jobTitle") or "Remote Role",
                    "company": item.get("companyName") or "Company",
                    "location": item.get("jobGeo") or "Worldwide / Remote",
                    "site": "jobicy",
                    "job_type": ", ".join(item.get("jobType") or ["remote"]),
                    "date_posted": (item.get("pubDate") or "")[:10],
                    "salary_min": item.get("annualSalaryMin") or None,
                    "salary_max": item.get("annualSalaryMax") or None,
                    "currency": item.get("salaryCurrency") or "USD",
                    "apply_url": item.get("url"),
                    "description": "",
                    "is_remote": True,
                })
    except Exception:
        pass
    return jobs


def fetch_workingnomads_jobs(query: str, limit: int = 15) -> List[dict]:
    jobs = []
    try:
        r = requests.get(
            "https://www.workingnomads.com/api/exposed_jobs/",
            headers={"User-Agent": "Mozilla/5.0"},
            timeout=8,
        )
        if r.ok:
            q_lower = query.lower()
            for item in r.json():
                title = item.get("title") or ""
                desc = item.get("description") or ""
                tags = item.get("tags") or ""
                kws = expand_keywords(query)
                if kws and not matches_any_keyword(f"{title} {desc} {tags}", kws):
                    continue
                jobs.append({
                    "id": f"wn-{hash(item.get('url'))}",
                    "title": title,
                    "company": item.get("company_name") or "Remote Company",
                    "location": item.get("location") or "Worldwide / Remote",
                    "site": "workingnomads",
                    "job_type": "remote",
                    "date_posted": (item.get("pub_date") or "")[:10],
                    "salary_min": None,
                    "salary_max": None,
                    "currency": "",
                    "apply_url": item.get("url"),
                    "description": "",
                    "is_remote": True,
                })
                if len(jobs) >= limit:
                    break
    except Exception:
        pass
    return jobs


def fetch_himalayas_jobs(query: str, limit: int = 15) -> List[dict]:
    jobs = []
    try:
        r = requests.get(
            "https://himalayas.app/jobs/api",
            params={"limit": 50},
            headers={"User-Agent": "Mozilla/5.0"},
            timeout=8,
        )
        if r.ok:
            q_lower = query.lower()
            for item in r.json().get("jobs", []):
                title = item.get("title") or ""
                desc = item.get("description") or ""
                kws = expand_keywords(query)
                if kws and not matches_any_keyword(f"{title} {desc}", kws):
                    continue
                jobs.append({
                    "id": f"himalayas-{hash(item.get('applicationLink'))}",
                    "title": title,
                    "company": item.get("companyName") or "Remote Company",
                    "location": ", ".join(item.get("locationRestrictions") or []) or "Worldwide / Remote",
                    "site": "himalayas",
                    "job_type": "remote",
                    "date_posted": "",
                    "salary_min": item.get("minSalary") or None,
                    "salary_max": item.get("maxSalary") or None,
                    "currency": item.get("currency") or "USD",
                    "apply_url": item.get("applicationLink") or item.get("guid"),
                    "description": "",
                    "is_remote": True,
                })
                if len(jobs) >= limit:
                    break
    except Exception:
        pass
    return jobs


def fetch_arbeitnow_jobs(query: str, limit: int = 15) -> List[dict]:
    jobs = []
    try:
        r = requests.get(
            "https://www.arbeitnow.com/api/job-board-api",
            headers={"User-Agent": "Mozilla/5.0"},
            timeout=8,
        )
        if r.ok:
            q_lower = query.lower()
            for item in r.json().get("data", []):
                title = item.get("title") or ""
                desc = item.get("description") or ""
                kws = expand_keywords(query)
                if kws and not matches_any_keyword(f"{title} {desc}", kws):
                    continue
                jobs.append({
                    "id": f"arbeitnow-{item.get('slug')}",
                    "title": title,
                    "company": item.get("company_name") or "Company",
                    "location": item.get("location") or "Worldwide / Remote",
                    "site": "arbeitnow",
                    "job_type": "remote" if item.get("remote") else "onsite",
                    "date_posted": "",
                    "salary_min": None,
                    "salary_max": None,
                    "currency": "",
                    "apply_url": item.get("url"),
                    "description": "",
                    "is_remote": bool(item.get("remote")),
                })
                if len(jobs) >= limit:
                    break
    except Exception:
        pass
    return jobs


def search_india_jobs(
    query: str,
    location: str = "India",
    experience: str = "all",
    remote_only: bool = False,
    results_wanted: int = 20,
    hours_old: int = 72,
    sites: Optional[List[str]] = None,
) -> List[dict]:
    if sites is None:
        sites = ["naukri", "linkedin", "indeed", "google"]

    jobspy_sites = [s for s in sites if s in {"naukri", "linkedin", "indeed", "glassdoor", "google"}]
    remote_boards = [
        s for s in sites
        if s in {"remotive", "remoteok", "weworkremotely", "jobicy", "workingnomads", "himalayas", "arbeitnow"}
    ]

    exp_suffix = EXPERIENCE_QUERY_MAP.get(experience, "")
    search_term = f"{query.strip()} {exp_suffix}".strip()
    if remote_only and "remote" not in search_term.lower():
        search_term = f"{search_term} remote"

    job_type = "internship" if experience == "internship" else None

    jobs = []
    if jobspy_sites:
        try:
            df = scrape_jobs(
                site_name=jobspy_sites,
                search_term=search_term,
                location=location,
                results_wanted=results_wanted,
                hours_old=hours_old,
                country_indeed="India",
                job_type=job_type,
                is_remote=remote_only,
            )
            if df is not None and not df.empty:
                for _, row in df.iterrows():
                    job_url = clean_val(row.get("job_url_direct")) or clean_val(row.get("job_url"))
                    if not job_url:
                        continue
                    jobs.append({
                        "id": clean_val(row.get("id")) or job_url,
                        "title": clean_val(row.get("title")) or "Untitled Role",
                        "company": clean_val(row.get("company")) or "Company",
                        "location": clean_val(row.get("location")) or location,
                        "site": clean_val(row.get("site")) or "portal",
                        "job_type": clean_val(row.get("job_type")) or experience,
                        "date_posted": clean_val(row.get("date_posted")),
                        "salary_min": clean_val(row.get("min_amount")),
                        "salary_max": clean_val(row.get("max_amount")),
                        "currency": clean_val(row.get("currency")) or "INR",
                        "apply_url": job_url,
                        "description": (clean_val(row.get("description")) or "")[:300],
                        "is_remote": bool(row.get("is_remote")) or remote_only,
                    })
        except Exception:
            pass

    if remote_only or "remotive" in remote_boards:
        if "remotive" in remote_boards or remote_only:
            jobs.extend(fetch_remotive_jobs(query, limit=15))
    if remote_only or "remoteok" in remote_boards:
        if "remoteok" in remote_boards or remote_only:
            jobs.extend(fetch_remoteok_jobs(query, limit=15))
    exp_terms = expand_keywords(query)
    if remote_only or "weworkremotely" in remote_boards:
        if "weworkremotely" in remote_boards or remote_only:
            jobs.extend(fetch_weworkremotely_jobs(exp_terms[0] if exp_terms else query, limit=15))
    if remote_only or "jobicy" in remote_boards:
        if "jobicy" in remote_boards or remote_only:
            jobs.extend(fetch_jobicy_jobs(query, limit=15))
    if remote_only or "workingnomads" in remote_boards:
        if "workingnomads" in remote_boards or remote_only:
            jobs.extend(fetch_workingnomads_jobs(query, limit=15))
    if remote_only or "himalayas" in remote_boards:
        if "himalayas" in remote_boards or remote_only:
            jobs.extend(fetch_himalayas_jobs(query, limit=15))
    if remote_only or "arbeitnow" in remote_boards:
        if "arbeitnow" in remote_boards or remote_only:
            jobs.extend(fetch_arbeitnow_jobs(query, limit=15))

    return jobs


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Search live jobs across India & Remote")
    parser.add_argument("--query", type=str, default="", help="Tech stack or job title")
    parser.add_argument("--resume", type=str, default="", help="Path to resume PDF")
    parser.add_argument("--location", type=str, default="India")
    parser.add_argument("--experience", type=str, default="all")
    parser.add_argument("--remote", action="store_true")
    parser.add_argument("--results", type=int, default=20)
    args = parser.parse_args()

    q = args.query
    if args.resume:
        text = extract_text_from_pdf(args.resume)
        kws = extract_keywords_from_text(text)
        q = " ".join(kws[:3]) if kws else "Software Developer"
    if not q:
        q = "Software Developer"

    results = search_india_jobs(
        query=q,
        location=args.location,
        experience=args.experience,
        remote_only=args.remote,
        results_wanted=args.results,
    )
    print(json.dumps({"query": q, "count": len(results), "jobs": results}, indent=2))
