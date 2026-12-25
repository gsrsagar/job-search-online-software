import * as cheerio from 'cheerio';

const COMMON_TECH_KEYWORDS = [
  'python', 'java', 'javascript', 'typescript', 'react', 'reactjs', 'node', 'nodejs',
  'angular', 'vue', 'nextjs', 'fastapi', 'django', 'flask', 'spring', 'spring boot',
  'sql', 'mysql', 'postgresql', 'mongodb', 'redis', 'docker', 'kubernetes', 'aws',
  'azure', 'gcp', 'terraform', 'git', 'ci/cd', 'machine learning', 'deep learning',
  'data science', 'data analyst', 'devops', 'cloud', 'c++', 'c#', '.net', 'go',
  'golang', 'rust', 'flutter', 'react native', 'android', 'ios', 'swift', 'kotlin',
  'html', 'css', 'tailwind', 'graphql', 'rest api', 'microservices', 'ai', 'llm',
];

const KEYWORD_EXPANSIONS = {
  web: ['web', 'javascript', 'node.js', 'nodejs', 'angular', 'react', 'reactjs', 'frontend', 'full stack', 'html', 'css'],
  '.net': ['.net', '.net core', 'asp.net', 'c#', 'web api', 'sql server', 'microsoft', 'entity framework'],
  dotnet: ['.net', '.net core', 'asp.net', 'c#', 'web api', 'sql server', 'microsoft'],
  java: ['java', 'spring', 'spring boot', 'microservices', 'hibernate', 'j2ee'],
  python: ['python', 'django', 'flask', 'fastapi', 'pandas', 'pyspark'],
  node: ['node.js', 'nodejs', 'express', 'nestjs', 'typescript', 'javascript'],
  nodejs: ['node.js', 'nodejs', 'express', 'nestjs', 'typescript', 'javascript'],
  'node.js': ['node.js', 'nodejs', 'express', 'nestjs', 'typescript', 'javascript'],
  react: ['react', 'reactjs', 'next.js', 'nextjs', 'redux', 'typescript', 'javascript'],
  reactjs: ['react', 'reactjs', 'next.js', 'nextjs', 'redux', 'typescript', 'javascript'],
};

const EXPERIENCE_QUERY_MAP = {
  all: '',
  internship: 'intern internship',
  fresher: 'fresher entry level',
  '2-5': '2-5 years',
  '5-7': '5-7 years senior',
  '7-9': '7-9 years lead',
  '8-10': '8-10 years principal',
};

export function extractKeywordsFromText(text) {
  const lower = (text || '').toLowerCase();
  return COMMON_TECH_KEYWORDS.filter((kw) => new RegExp(`\\b${kw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`).test(lower)).slice(0, 6);
}

export function expandKeywords(query) {
  const qClean = (query || '').trim().toLowerCase();
  const terms = qClean ? [qClean] : [];
  for (const [key, expanded] of Object.entries(KEYWORD_EXPANSIONS)) {
    if (qClean.split(/\s+/).includes(key) || qClean === key) {
      for (const t of expanded) {
        if (!terms.includes(t)) terms.push(t);
      }
    }
  }
  return terms;
}

function matchesAny(text, keywords) {
  if (!keywords.length) return true;
  const lower = (text || '').toLowerCase();
  return keywords.some((kw) => lower.includes(kw));
}

async function fetchJson(url, headers = {}) {
  const res = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0', ...headers }, signal: AbortSignal.timeout(8000) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

async function fetchLinkedInJobs(searchTerm, location, limit = 15) {
  try {
    const url = `https://www.linkedin.com/jobs-guest/jobs/api/seeMoreJobPostings/search?keywords=${encodeURIComponent(searchTerm)}&location=${encodeURIComponent(location)}&start=0`;
    const res = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' }, signal: AbortSignal.timeout(8000) });
    if (!res.ok) return [];
    const html = await res.text();
    const $ = cheerio.load(html);
    const jobs = [];
    $('li').each((_, el) => {
      if (jobs.length >= limit) return false;
      const title = $(el).find('.base-search-card__title').text().trim();
      const company = $(el).find('.base-search-card__subtitle').text().trim();
      const loc = $(el).find('.job-search-card__location').text().trim();
      const link = $(el).find('a.base-card__full-link').attr('href');
      const date = $(el).find('time').attr('datetime') || '';
      if (title && link) {
        jobs.push({
          id: `li-${Buffer.from(link).toString('base64').slice(0, 12)}`,
          title,
          company: company || 'Company',
          location: loc || location,
          site: 'linkedin',
          job_type: 'fulltime',
          date_posted: date,
          salary_min: null,
          salary_max: null,
          currency: 'INR',
          apply_url: link.split('?')[0],
          description: '',
          is_remote: /remote/i.test(title) || /remote/i.test(loc),
        });
      }
    });
    return jobs;
  } catch {
    return [];
  }
}

async function fetchRemotiveJobs(query, limit = 15) {
  try {
    const data = await fetchJson(`https://remotive.com/api/remote-jobs?search=${encodeURIComponent(query)}&limit=${limit}`);
    return (data.jobs || []).slice(0, limit).map((item) => ({
      id: `remotive-${item.id}`,
      title: item.title || 'Remote Role',
      company: item.company_name || 'Company',
      location: item.candidate_required_location || 'Worldwide / Remote',
      site: 'remotive',
      job_type: item.job_type || 'remote',
      date_posted: (item.publication_date || '').slice(0, 10),
      salary_min: item.salary || null,
      salary_max: null,
      currency: '',
      apply_url: item.url,
      description: '',
      is_remote: true,
    }));
  } catch {
    return [];
  }
}

async function fetchRemoteOKJobs(query, limit = 15) {
  try {
    const tag = (query.trim().split(/\s+/)[0] || 'dev').toLowerCase();
    const data = await fetchJson(`https://remoteok.com/api?tag=${encodeURIComponent(tag)}`);
    return data.slice(1, limit + 1).filter((i) => i && i.url).map((item) => ({
      id: `remoteok-${item.id}`,
      title: item.position || 'Remote Role',
      company: item.company || 'Company',
      location: item.location || 'Worldwide / Remote',
      site: 'remoteok',
      job_type: 'remote',
      date_posted: (item.date || '').slice(0, 10),
      salary_min: item.salary_min || null,
      salary_max: item.salary_max || null,
      currency: item.salary_min ? 'USD' : '',
      apply_url: item.apply_url || item.url,
      description: '',
      is_remote: true,
    }));
  } catch {
    return [];
  }
}

async function fetchWeWorkRemotelyJobs(kws, limit = 15) {
  try {
    const res = await fetch('https://weworkremotely.com/remote-jobs.rss', { headers: { 'User-Agent': 'Mozilla/5.0' }, signal: AbortSignal.timeout(8000) });
    if (!res.ok) return [];
    const xml = await res.text();
    const $ = cheerio.load(xml, { xmlMode: true });
    const jobs = [];
    $('item').each((_, el) => {
      if (jobs.length >= limit) return false;
      const title = $(el).find('title').text().trim();
      const link = $(el).find('link').text().trim();
      const desc = $(el).find('description').text().trim();
      const pubDate = $(el).find('pubDate').text().trim();
      if (!matchesAny(`${title} ${desc}`, kws)) return;
      const [company, role] = title.includes(':') ? title.split(':', 2).map((s) => s.trim()) : ['Remote Company', title];
      jobs.push({
        id: `wwr-${Buffer.from(link).toString('base64').slice(0, 12)}`,
        title: role,
        company,
        location: 'Worldwide / Remote',
        site: 'weworkremotely',
        job_type: 'remote',
        date_posted: pubDate.slice(0, 16),
        salary_min: null,
        salary_max: null,
        currency: '',
        apply_url: link,
        description: '',
        is_remote: true,
      });
    });
    return jobs;
  } catch {
    return [];
  }
}

async function fetchJobicyJobs(query, limit = 15) {
  try {
    const tag = (query.trim().split(/\s+/)[0] || 'dev').toLowerCase();
    const data = await fetchJson(`https://jobicy.com/api/v2/remote-jobs?count=${limit}&tag=${encodeURIComponent(tag)}`);
    return (data.jobs || []).slice(0, limit).map((item) => ({
      id: `jobicy-${item.id}`,
      title: item.jobTitle || 'Remote Role',
      company: item.companyName || 'Company',
      location: item.jobGeo || 'Worldwide / Remote',
      site: 'jobicy',
      job_type: (item.jobType || ['remote']).join(', '),
      date_posted: (item.pubDate || '').slice(0, 10),
      salary_min: item.annualSalaryMin || null,
      salary_max: item.annualSalaryMax || null,
      currency: item.salaryCurrency || 'USD',
      apply_url: item.url,
      description: '',
      is_remote: true,
    }));
  } catch {
    return [];
  }
}

async function fetchWorkingNomadsJobs(kws, limit = 15) {
  try {
    const data = await fetchJson('https://www.workingnomads.com/api/exposed_jobs/');
    const jobs = [];
    for (const item of data) {
      if (jobs.length >= limit) break;
      if (!matchesAny(`${item.title} ${item.description} ${item.tags}`, kws)) continue;
      jobs.push({
        id: `wn-${Buffer.from(item.url || '').toString('base64').slice(0, 12)}`,
        title: item.title,
        company: item.company_name || 'Remote Company',
        location: item.location || 'Worldwide / Remote',
        site: 'workingnomads',
        job_type: 'remote',
        date_posted: (item.pub_date || '').slice(0, 10),
        salary_min: null,
        salary_max: null,
        currency: '',
        apply_url: item.url,
        description: '',
        is_remote: true,
      });
    }
    return jobs;
  } catch {
    return [];
  }
}

async function fetchHimalayasJobs(kws, limit = 15) {
  try {
    const data = await fetchJson('https://himalayas.app/jobs/api?limit=50');
    const jobs = [];
    for (const item of data.jobs || []) {
      if (jobs.length >= limit) break;
      if (!matchesAny(`${item.title} ${item.description}`, kws)) continue;
      jobs.push({
        id: `himalayas-${Buffer.from(item.applicationLink || item.guid || '').toString('base64').slice(0, 12)}`,
        title: item.title,
        company: item.companyName || 'Remote Company',
        location: (item.locationRestrictions || []).join(', ') || 'Worldwide / Remote',
        site: 'himalayas',
        job_type: 'remote',
        date_posted: '',
        salary_min: item.minSalary || null,
        salary_max: item.maxSalary || null,
        currency: item.currency || 'USD',
        apply_url: item.applicationLink || item.guid,
        description: '',
        is_remote: true,
      });
    }
    return jobs;
  } catch {
    return [];
  }
}

async function fetchArbeitnowJobs(kws, limit = 15) {
  try {
    const data = await fetchJson('https://www.arbeitnow.com/api/job-board-api');
    const jobs = [];
    for (const item of data.data || []) {
      if (jobs.length >= limit) break;
      if (!matchesAny(`${item.title} ${item.description}`, kws)) continue;
      jobs.push({
        id: `arbeitnow-${item.slug}`,
        title: item.title,
        company: item.company_name || 'Company',
        location: item.location || 'Worldwide / Remote',
        site: 'arbeitnow',
        job_type: item.remote ? 'remote' : 'onsite',
        date_posted: '',
        salary_min: null,
        salary_max: null,
        currency: '',
        apply_url: item.url,
        description: '',
        is_remote: Boolean(item.remote),
      });
    }
    return jobs;
  } catch {
    return [];
  }
}

export async function searchAllJobs({
  query = 'Python',
  location = 'India',
  experience = 'all',
  remote_only = false,
  sites = ['linkedin', 'remotive', 'remoteok', 'weworkremotely', 'jobicy', 'workingnomads', 'himalayas', 'arbeitnow'],
}) {
  const kws = expandKeywords(query);
  const expSuffix = EXPERIENCE_QUERY_MAP[experience] || '';
  const searchTerm = `${query.trim()} ${expSuffix} ${remote_only ? 'remote' : ''}`.trim();

  const locations =
    remote_only || /worldwide|global|remote|all/i.test(location)
      ? ['India', 'United States', 'United Kingdom', 'Canada', 'Germany', 'Singapore']
      : [location, 'Worldwide'];

  const tasks = [];
  if (sites.includes('linkedin') || sites.includes('naukri') || sites.includes('indeed')) {
    for (const loc of locations.slice(0, 3)) {
      tasks.push(fetchLinkedInJobs(searchTerm, loc, 25));
    }
  }
  if (remote_only || sites.includes('remotive')) tasks.push(fetchRemotiveJobs(kws[0] || query, 25));
  if (remote_only || sites.includes('remoteok')) tasks.push(fetchRemoteOKJobs(kws[0] || query, 25));
  if (remote_only || sites.includes('weworkremotely')) tasks.push(fetchWeWorkRemotelyJobs(kws, 25));
  if (remote_only || sites.includes('jobicy')) tasks.push(fetchJobicyJobs(kws[0] || query, 25));
  if (remote_only || sites.includes('workingnomads')) tasks.push(fetchWorkingNomadsJobs(kws, 25));
  if (remote_only || sites.includes('himalayas')) tasks.push(fetchHimalayasJobs(kws, 25));
  if (remote_only || sites.includes('arbeitnow')) tasks.push(fetchArbeitnowJobs(kws, 25));

  const results = await Promise.all(tasks);
  const seen = new Set();
  const deduped = [];
  for (const job of results.flat()) {
    if (!job.apply_url || seen.has(job.apply_url)) continue;
    seen.add(job.apply_url);
    deduped.push(job);
  }
  return deduped;
}
