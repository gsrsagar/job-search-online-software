import { useEffect, useState } from 'react';
import './index.css';

const API_BASE = import.meta.env.VITE_API_URL || '';

const PORTALS = [
  'naukri',
  'linkedin',
  'indeed',
  'google',
  'remotive',
  'remoteok',
  'weworkremotely',
  'jobicy',
  'workingnomads',
  'himalayas',
  'arbeitnow',
];

const EXPERIENCE_OPTIONS = [
  { value: 'all', label: 'All Experience Levels' },
  { value: 'internship', label: 'Internship' },
  { value: 'fresher', label: 'Fresher (0–1 yrs)' },
  { value: '2-5', label: '2–5 Years' },
  { value: '5-7', label: '5–7 Years' },
  { value: '7-9', label: '7–9 Years' },
  { value: '8-10', label: '8–10+ Years' },
];

export default function App() {
  const [query, setQuery] = useState('Python');
  const [location, setLocation] = useState('India');
  const [experience, setExperience] = useState('all');
  const [remoteOnly, setRemoteOnly] = useState(false);
  const [selectedPortals, setSelectedPortals] = useState(PORTALS);
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [extractedKeywords, setExtractedKeywords] = useState([]);
  const [selectedJob, setSelectedJob] = useState(null);

  const fetchJobs = async (searchQuery = query) => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`${API_BASE}/api/jobs`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: searchQuery,
          location,
          experience,
          remote_only: remoteOnly,
          results_wanted: 20,
          hours_old: 72,
          sites: selectedPortals,
        }),
      });
      if (!res.ok) throw new Error(`Server error: ${res.status}`);
      const data = await res.json();
      setJobs(data.jobs || []);
    } catch (err) {
      setError(err.message || 'Failed to fetch live jobs');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchJobs();
  }, []);

  const handleResumeUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setLoading(true);
    setError('');
    setExtractedKeywords([]);
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('location', location);
      formData.append('experience', experience);
      formData.append('remote_only', String(remoteOnly));
      formData.append('results_wanted', '20');

      const res = await fetch(`${API_BASE}/api/upload-resume`, {
        method: 'POST',
        body: formData,
      });
      if (!res.ok) throw new Error(`Upload failed: ${res.status}`);
      const data = await res.json();
      setExtractedKeywords(data.extracted_keywords || []);
      if (data.query) setQuery(data.query);
      setJobs(data.jobs || []);
    } catch (err) {
      setError(err.message || 'Failed to parse resume');
    } finally {
      setLoading(false);
    }
  };

  const togglePortal = (portal) => {
    setSelectedPortals((prev) =>
      prev.includes(portal) ? prev.filter((p) => p !== portal) : [...prev, portal]
    );
  };

  return (
    <div className="page-wrapper">
      <nav className="top-navbar">
        <div className="nav-inner">
          <div className="brand">
            <span className="brand-logo">in</span>
            <div className="brand-text">
              <strong>India &amp; Global JobHub</strong>
              <span>Live Multi-Portal Aggregator</span>
            </div>
          </div>
          <div className="nav-stats">
            <span className="stat-pill">🌐 {selectedPortals.length} Portals Active</span>
            <span className="stat-pill">⚡ Live Scraper</span>
          </div>
        </div>
      </nav>

      <div className="app-container">
        <section className="search-panel-3d">
          <div className="search-row">
            <div className="input-group">
              <span className="input-icon">🔍</span>
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Job title, skills, or company (Python, Java, C#, .NET...)"
                className="input-main"
              />
            </div>

            <div className="input-group">
              <span className="input-icon">📍</span>
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="City, State, or Worldwide"
                className="input-loc"
              />
            </div>

            <div className="input-group">
              <span className="input-icon">💼</span>
              <select
                value={experience}
                onChange={(e) => setExperience(e.target.value)}
                className="select-exp"
              >
                {EXPERIENCE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <label className={`remote-toggle-3d ${remoteOnly ? 'active' : ''}`}>
              <input
                type="checkbox"
                checked={remoteOnly}
                onChange={(e) => setRemoteOnly(e.target.checked)}
              />
              <span>🌍 Remote Only</span>
            </label>

            <button onClick={() => fetchJobs()} disabled={loading} className="btn-3d-primary">
              {loading ? '⏳ Searching...' : 'Find Jobs'}
            </button>
          </div>

          <div className="secondary-row">
            <div className="portals">
              <span className="filter-label">🔗 Sources:</span>
              {PORTALS.map((p) => (
                <label
                  key={p}
                  className={`portal-chip-3d ${selectedPortals.includes(p) ? 'checked' : ''}`}
                >
                  <input
                    type="checkbox"
                    checked={selectedPortals.includes(p)}
                    onChange={() => togglePortal(p)}
                  />
                  {p}
                </label>
              ))}
            </div>

            <label className="resume-upload-3d">
              <span>📄 Upload Resume (PDF/TXT)</span>
              <input type="file" accept=".pdf,.txt" onChange={handleResumeUpload} hidden />
            </label>
          </div>

          {extractedKeywords.length > 0 && (
            <div className="keywords-bar">
              <span>✨ Matched Resume Skills:</span>
              {extractedKeywords.map((kw) => (
                <span key={kw} className="kw-tag">
                  {kw}
                </span>
              ))}
            </div>
          )}
        </section>

        {error && <div className="error-banner">⚠️ {error}</div>}

        <div className="results-toolbar">
          <h2>
            {loading
              ? '⏳ Scraping live job boards across India & Worldwide...'
              : `📋 Showing ${jobs.length} Live Job Openings`}
          </h2>
          <span className="toolbar-hint">Click any card to preview details &amp; apply</span>
        </div>

        <main className="jobs-grid">
          {jobs.map((job) => (
            <article
              key={job.id}
              className="job-card-3d"
              onClick={() => setSelectedJob(job)}
            >
              <div className="job-card-top">
                <span className="site-badge">{job.site}</span>
                <div className="badge-group">
                  {job.is_remote && <span className="remote-badge">🌍 Remote</span>}
                  {job.date_posted && <span className="date-badge">🕒 {job.date_posted}</span>}
                </div>
              </div>

              <h3 className="job-title">{job.title}</h3>
              <p className="company">🏢 {job.company}</p>
              <p className="location">📍 {job.location}</p>

              {job.salary_min && (
                <p className="salary">
                  💰 {job.currency} {job.salary_min}
                  {job.salary_max ? ` – ${job.salary_max}` : ''}
                </p>
              )}

              <div className="card-actions">
                <button
                  type="button"
                  className="btn-details"
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedJob(job);
                  }}
                >
                  View Details
                </button>
                <a
                  href={job.apply_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="apply-btn-3d"
                  onClick={(e) => e.stopPropagation()}
                >
                  Apply Now ↗
                </a>
              </div>
            </article>
          ))}
        </main>
      </div>

      {selectedJob && (
        <div className="modal-backdrop" onClick={() => setSelectedJob(null)}>
          <div className="modal-card-3d" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <span className="site-badge">{selectedJob.site}</span>
                {selectedJob.is_remote && <span className="remote-badge ml-2">🌍 Remote</span>}
              </div>
              <button className="modal-close" onClick={() => setSelectedJob(null)}>
                ✕
              </button>
            </div>
            <h2 className="modal-title">{selectedJob.title}</h2>
            <p className="modal-company">🏢 {selectedJob.company}</p>
            <div className="modal-meta">
              <span>📍 {selectedJob.location}</span>
              {selectedJob.date_posted && <span>🕒 Posted: {selectedJob.date_posted}</span>}
              {selectedJob.job_type && <span>💼 Type: {selectedJob.job_type}</span>}
            </div>
            {selectedJob.salary_min && (
              <div className="modal-salary">
                💰 Compensation: {selectedJob.currency} {selectedJob.salary_min}
                {selectedJob.salary_max ? ` – ${selectedJob.salary_max}` : ''}
              </div>
            )}
            <p className="modal-desc">
              {selectedJob.description ||
                'Click "Apply Directly on Portal" below to view the full job description and submit your application on the official job board.'}
            </p>
            <div className="modal-footer">
              <button className="btn-secondary-3d" onClick={() => setSelectedJob(null)}>
                Close
              </button>
              <a
                href={selectedJob.apply_url}
                target="_blank"
                rel="noopener noreferrer"
                className="apply-btn-3d modal-apply"
              >
                Apply Directly on {selectedJob.site} ↗
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
