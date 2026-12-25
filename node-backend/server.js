import express from 'express';
import cors from 'cors';
import multer from 'multer';
import { spawn } from 'child_process';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const PYTHON_EXE = path.join(ROOT_DIR, '.venv', 'Scripts', 'python.exe');
const SCRAPER_PY = path.join(ROOT_DIR, 'backend', 'scraper.py');

const app = express();
const upload = multer({ dest: path.join(__dirname, 'uploads') });

app.use(cors());
app.use(express.json());

function runPythonScraper(args) {
  return new Promise((resolve, reject) => {
    const proc = spawn(PYTHON_EXE, [SCRAPER_PY, ...args], { cwd: ROOT_DIR });
    let stdout = '';
    let stderr = '';

    proc.stdout.on('data', (data) => {
      stdout += data.toString();
    });
    proc.stderr.on('data', (data) => {
      stderr += data.toString();
    });
    proc.on('close', (code) => {
      if (code !== 0 && !stdout.trim()) {
        return reject(new Error(stderr || `Python exited with code ${code}`));
      }
      try {
        const jsonStart = stdout.indexOf('{');
        const parsed = JSON.parse(jsonStart >= 0 ? stdout.slice(jsonStart) : stdout);
        resolve(parsed);
      } catch (err) {
        reject(new Error(`Failed to parse scraper output: ${err.message}`));
      }
    });
  });
}

app.post('/api/jobs', async (req, res) => {
  try {
    const {
      query = 'Python',
      location = 'India',
      experience = 'all',
      remote_only = false,
      results_wanted = 20,
    } = req.body || {};

    const args = [
      '--query', String(query),
      '--location', String(location),
      '--experience', String(experience),
      '--results', String(results_wanted),
    ];
    if (remote_only) args.push('--remote');

    const data = await runPythonScraper(args);
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/upload-resume', upload.single('file'), async (req, res) => {
  const filePath = req.file?.path;
  try {
    if (!filePath) return res.status(400).json({ error: 'No resume file uploaded' });

    const {
      location = 'India',
      experience = 'all',
      remote_only = 'false',
      results_wanted = '20',
    } = req.body || {};

    const args = [
      '--resume', filePath,
      '--location', String(location),
      '--experience', String(experience),
      '--results', String(results_wanted),
    ];
    if (remote_only === 'true' || remote_only === true) args.push('--remote');

    const data = await runPythonScraper(args);
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: err.message });
  } finally {
    if (filePath && fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
  }
});

const PORT = 5000;
app.listen(PORT, '127.0.0.1', () => {
  console.log(`Node.js Job Search API running on http://127.0.0.1:${PORT}`);
});
