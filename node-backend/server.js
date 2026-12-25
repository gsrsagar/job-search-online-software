import express from 'express';
import cors from 'cors';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { createRequire } from 'module';
import { fileURLToPath } from 'url';
import { extractKeywordsFromText, searchAllJobs } from './scraper.js';

const require = createRequire(import.meta.url);
const pdfParse = require('pdf-parse');

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

const app = express();
const upload = multer({ storage: multer.memoryStorage() });

app.use(cors());
app.use(express.json());

app.post('/api/jobs', async (req, res) => {
  try {
    const {
      query = 'Python',
      location = 'India',
      experience = 'all',
      remote_only = false,
      sites,
    } = req.body || {};

    const jobs = await searchAllJobs({ query, location, experience, remote_only, sites });
    res.json({ query, count: jobs.length, jobs });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/upload-resume', upload.single('file'), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'No resume file uploaded' });

    let text = '';
    if (req.file.originalname.toLowerCase().endsWith('.pdf')) {
      const parsed = await pdfParse(req.file.buffer);
      text = parsed.text || '';
    } else {
      text = req.file.buffer.toString('utf-8');
    }

    const keywords = extractKeywordsFromText(text);
    const query = keywords.slice(0, 3).join(' ') || 'Software Developer';
    const { location = 'India', experience = 'all', remote_only = 'false' } = req.body || {};

    const jobs = await searchAllJobs({
      query,
      location,
      experience,
      remote_only: remote_only === 'true' || remote_only === true,
    });
    res.json({ extracted_keywords: keywords, query, count: jobs.length, jobs });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

const frontendDist = path.join(ROOT_DIR, 'frontend', 'dist');
if (fs.existsSync(frontendDist)) {
  app.use(express.static(frontendDist));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api')) return next();
    res.sendFile(path.join(frontendDist, 'index.html'));
  });
} else {
  app.get('/', (req, res) => {
    res.status(200).json({ status: 'ok', service: 'India & Global JobHub API' });
  });
}

app.get('/health', (req, res) => {
  res.status(200).json({ status: 'ok' });
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, '0.0.0.0', () => {
  console.log(`Pure Node.js Job Search API running on http://0.0.0.0:${PORT}`);
});
