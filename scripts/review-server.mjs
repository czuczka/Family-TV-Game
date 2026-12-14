// Local content-review page: large pictures, every detail of a prompt, keyboard shortcuts.
// Marks and notes are written straight into docs/content-review.md (the release record).
// Usage: node scripts/review-server.mjs [port]   then open the printed address.
// Packs are re-read on every page load, so prompt fixes show up after a browser refresh.
import {
  createReadStream,
  existsSync,
  readFileSync,
  readdirSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { createServer } from 'node:http';
import { extname, resolve, sep } from 'node:path';
import * as prettier from 'prettier';
import {
  answerOf,
  assetIdsOf,
  loadContent,
  promptOf,
  readMarks,
  writeSheet,
} from './content-review.mjs';

const PORT = Number(process.argv[2] ?? 5180);
const PAGE = 'scripts/review-page.html';
const PUBLIC = resolve('public');
const TYPES = { '.jpg': 'image/jpeg', '.png': 'image/png', '.svg': 'image/svg+xml' };
const MARKS = new Set([' ', 'x', '!']);
const DIFFICULTIES = new Set(['easy', 'medium', 'hard']);
const PACK_DIR = 'src/content/packs/';

/** Sets one bundled question's difficulty in its pack file, keeping Prettier formatting. */
async function setDifficulty(id, difficulty) {
  for (const file of readdirSync(PACK_DIR).filter((name) => name.endsWith('.json'))) {
    const path = PACK_DIR + file;
    const pack = JSON.parse(readFileSync(path, 'utf8'));
    const question = pack.questions.find((q) => q.id === id);
    if (!question) continue;
    question.difficulty = difficulty;
    const options = { ...(await prettier.resolveConfig(path)), filepath: path };
    writeFileSync(path, await prettier.format(JSON.stringify(pack, null, 2), options));
    return true;
  }
  return false;
}

function contentPayload() {
  const { questions, assets } = loadContent();
  const marks = readMarks();
  return {
    questions: questions.map((question) => ({
      question,
      // One-line prompt and answer, as in the Markdown sheet (table view).
      promptText: promptOf(question),
      answerText: answerOf(question),
      images: assetIdsOf(question)
        .map((id) => assets[id])
        .filter(Boolean)
        .map((asset) => ({ id: asset.id, path: asset.path, credit: asset.credit })),
      ...(marks.get(question.id) ?? { mark: ' ', note: '' }),
    })),
  };
}

function send(res, status, body, type = 'application/json; charset=utf-8') {
  res.writeHead(status, { 'Content-Type': type, 'Cache-Control': 'no-store' });
  res.end(typeof body === 'string' ? body : JSON.stringify(body));
}

function readBody(req) {
  return new Promise((done, fail) => {
    let data = '';
    req.on('data', (chunk) => {
      data += chunk;
      if (data.length > 20_000) req.destroy(new Error('too large'));
    });
    req.on('end', () => done(data));
    req.on('error', fail);
  });
}

const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url ?? '/', 'http://localhost');
    if (req.method === 'GET' && url.pathname === '/') {
      return send(res, 200, readFileSync(PAGE, 'utf8'), 'text/html; charset=utf-8');
    }
    if (req.method === 'GET' && url.pathname === '/api/content') {
      return send(res, 200, contentPayload());
    }
    // A JSON content type forces a CORS preflight, which this server never answers, so other
    // websites open in the browser cannot write marks or edit packs.
    if (req.method === 'POST' && !req.headers['content-type']?.startsWith('application/json')) {
      return send(res, 415, { error: 'JSON only' });
    }
    if (req.method === 'POST' && url.pathname === '/api/difficulty') {
      const { id, difficulty } = JSON.parse(await readBody(req));
      if (typeof id !== 'string' || !DIFFICULTIES.has(difficulty)) {
        return send(res, 400, { error: 'bad difficulty' });
      }
      if (!(await setDifficulty(id, difficulty))) return send(res, 404, { error: 'unknown id' });
      return send(res, 200, writeSheet());
    }
    if (req.method === 'POST' && url.pathname === '/api/mark') {
      const { id, mark, note } = JSON.parse(await readBody(req));
      const known = loadContent().questions.some((question) => question.id === id);
      if (!known || !MARKS.has(mark) || typeof note !== 'string') {
        return send(res, 400, { error: 'bad mark' });
      }
      const marks = readMarks();
      // Keep the Markdown table intact: no pipes or line breaks inside a note.
      const clean = note
        .replace(/[|\r\n]+/g, ' / ')
        .trim()
        .slice(0, 500);
      marks.set(id, { mark, note: clean });
      return send(res, 200, { ...writeSheet(marks), note: clean });
    }
    if (req.method === 'GET' && url.pathname.startsWith('/assets/')) {
      const file = resolve(PUBLIC, '.' + decodeURIComponent(url.pathname));
      if (!file.startsWith(PUBLIC + sep) || !existsSync(file) || !statSync(file).isFile()) {
        return send(res, 404, 'not found', 'text/plain');
      }
      res.writeHead(200, { 'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream' });
      return createReadStream(file).pipe(res);
    }
    send(res, 404, 'not found', 'text/plain');
  } catch (error) {
    send(res, 500, { error: String(error) });
  }
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`Content review: http://localhost:${PORT}  (Ctrl+C to stop)`);
});
