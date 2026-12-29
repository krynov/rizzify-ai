'use strict';
/* ============================================================
   RIZZIFY AI — Backend Server (Phase 2: Real AI)
   ------------------------------------------------------------
   Ek hi server: frontend (static site) + AI API routes.
   Chalao:  node backend/server.js
   Browser: http://localhost:8000

   Routes:
     GET  /api/health    — AI kon sa laga hai? (frontend badge)
     POST /api/reply     — text se 3 rizz replies + interest
     POST /api/vision    — screenshot (base64) se chat parh kar replies
     POST /api/coach     — AI Coach chat
     POST /api/pickups   — Pickup Studio openers
     POST /api/improve   — Reply Improver
     POST /api/analyze   — sirf Interest Meter
   ============================================================ */

const http = require('http');
const fs = require('fs');
const path = require('path');
const { getConfig } = require('./env');
const prompts = require('./prompts');
const { callAI } = require('./ai');

const ROOT = path.join(__dirname, '..');
const config = getConfig();

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.md': 'text/plain; charset=utf-8'
};

/* ---------- helpers ---------- */
function sendJSON(res, status, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Content-Length': Buffer.byteLength(body) });
  res.end(body);
}

function readBody(req, limit) {
  return new Promise(function (resolve, reject) {
    let size = 0;
    const chunks = [];
    req.on('data', function (chunk) {
      size += chunk.length;
      if (size > limit) {
        const err = new Error('Request bahut bari hai');
        err.statusCode = 413;
        reject(err);
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', function () {
      const raw = Buffer.concat(chunks).toString('utf8').trim();
      if (!raw) return resolve({});
      try { resolve(JSON.parse(raw)); }
      catch (e) {
        const err = new Error('Invalid JSON body');
        err.statusCode = 400;
        reject(err);
      }
    });
    req.on('error', reject);
  });
}

/* Simple in-memory rate limit: per IP, per minute */
const buckets = new Map();
function rateLimited(req, limitPerMin) {
  const ip = (req.socket && req.socket.remoteAddress) || 'unknown';
  const now = Date.now();
  const arr = (buckets.get(ip) || []).filter(function (t) { return now - t < 60000; });
  if (arr.length >= limitPerMin) { buckets.set(ip, arr); return true; }
  arr.push(now);
  buckets.set(ip, arr);
  if (buckets.size > 2000) buckets.clear();
  return false;
}

function cleanStrings(v, maxItems, maxLen) {
  if (!Array.isArray(v)) return [];
  return v.filter(function (s) { return typeof s === 'string' && s.trim(); })
    .map(function (s) { return s.trim().slice(0, maxLen || 1200); })
    .slice(0, maxItems || 3);
}

function sanitizeInterest(raw) {
  const fallback = { score: 50, stage: '💬 Baat Chal Rahi Hai', advice: 'Chat chal rahi hai — natural rakho.', signals: [] };
  if (!raw || typeof raw !== 'object') return fallback;
  let score = parseInt(raw.score, 10);
  if (isNaN(score)) score = 50;
  score = Math.max(0, Math.min(100, score));
  return {
    score: score,
    stage: String(raw.stage || fallback.stage).slice(0, 90),
    advice: String(raw.advice || fallback.advice).slice(0, 400),
    signals: cleanStrings(raw.signals, 4, 220)
  };
}

/* ---------- API routes ---------- */
async function handleApi(req, res, pathname) {
  if (pathname === '/api/health') {
    return sendJSON(res, 200, {
      ok: true,
      provider: config.provider,
      model: config.provider === 'gemini' ? config.geminiModel : (config.provider === 'openai' ? config.openaiModel : null),
      live: config.provider !== 'none',
      vision: config.provider !== 'none',
      forcedProvider: config.forcedProvider
    });
  }

  if (req.method !== 'POST') return sendJSON(res, 405, { ok: false, error: 'Sirf POST allowed hai' });

  const isVision = pathname === '/api/vision';
  if (rateLimited(req, isVision ? 12 : 30)) {
    return sendJSON(res, 429, { ok: false, error: 'Thoda sabar bhai — zyada requests ho gayi hain. 1 minute baad try karo.' });
  }

  let body;
  try {
    body = await readBody(req, isVision ? 15 * 1024 * 1024 : 1024 * 1024);
  } catch (e) {
    return sendJSON(res, e.statusCode || 400, { ok: false, error: e.message });
  }

  if (config.provider === 'none') {
    return sendJSON(res, 503, { ok: false, error: 'AI_NOT_CONFIGURED', message: 'Backend par koi API key nahi lagi — frontend local demo engine use karega.' });
  }

  try {
    let prompt = null, image = null, result;

    if (pathname === '/api/reply') {
      prompt = prompts.buildReply(body);
      result = await callAI(prompt, null);
      return sendJSON(res, 200, {
        ok: true, provider: result.provider, model: result.model,
        replies: cleanStrings(result.data.replies, 3),
        interest: sanitizeInterest(result.data.interest)
      });
    }

    if (pathname === '/api/vision') {
      const mimeType = String(body.mimeType || '');
      const allowed = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
      if (!body.imageBase64 || allowed.indexOf(mimeType) === -1) {
        return sendJSON(res, 400, { ok: false, error: 'Sahi image nahi mili. JPG/PNG screenshot bhejo.' });
      }
      image = { mimeType: mimeType, data: String(body.imageBase64) };
      prompt = prompts.buildVision(body);
      result = await callAI(prompt, image);
      return sendJSON(res, 200, {
        ok: true, provider: result.provider, model: result.model,
        extractedChat: String(result.data.extractedChat || '').slice(0, 6000),
        lastMessage: String(result.data.lastMessage || '').slice(0, 600),
        replies: cleanStrings(result.data.replies, 3),
        interest: sanitizeInterest(result.data.interest)
      });
    }

    if (pathname === '/api/coach') {
      prompt = prompts.buildCoach(body);
      result = await callAI(prompt, null);
      return sendJSON(res, 200, {
        ok: true, provider: result.provider, model: result.model,
        reply: String(result.data.reply || '').slice(0, 3000)
      });
    }

    if (pathname === '/api/pickups') {
      prompt = prompts.buildPickups(body);
      result = await callAI(prompt, null);
      return sendJSON(res, 200, {
        ok: true, provider: result.provider, model: result.model,
        lines: cleanStrings(result.data.lines, 3)
      });
    }

    if (pathname === '/api/improve') {
      prompt = prompts.buildImprove(body);
      result = await callAI(prompt, null);
      const results = (Array.isArray(result.data.results) ? result.data.results : [])
        .filter(function (r) { return r && typeof r.text === 'string' && r.text.trim(); })
        .map(function (r) { return { label: String(r.label || '✨ Improved').slice(0, 60), text: r.text.trim().slice(0, 1200) }; })
        .slice(0, 3);
      return sendJSON(res, 200, { ok: true, provider: result.provider, model: result.model, results: results });
    }

    if (pathname === '/api/analyze') {
      prompt = prompts.buildAnalyze(body);
      result = await callAI(prompt, null);
      return sendJSON(res, 200, {
        ok: true, provider: result.provider, model: result.model,
        interest: sanitizeInterest(result.data.interest)
      });
    }

    return sendJSON(res, 404, { ok: false, error: 'Route nahi mila: ' + pathname });
  } catch (err) {
    const status = err.statusCode || 502;
    console.error('[api]', pathname, err.message);
    return sendJSON(res, status, {
      ok: false,
      error: status === 503 ? 'AI_NOT_CONFIGURED' : 'AI provider se jawab nahi aya. Thodi der baad dobara try karo.'
    });
  }
}

/* ---------- static frontend ---------- */
function serveStatic(req, res, pathname) {
  let rel = pathname === '/' ? 'index.html' : decodeURIComponent(pathname).replace(/^\/+/, '');
  const filePath = path.join(ROOT, rel);
  const relative = path.relative(ROOT, filePath);

  /* backend code, .env aur hidden files kabhi serve nahi hoti */
  const blocked = relative.startsWith('..') || relative === 'backend' ||
    relative.startsWith('backend' + path.sep) ||
    relative.split(path.sep).some(function (seg) { return seg.startsWith('.'); });
  if (blocked) { res.writeHead(404); return res.end('Not found'); }

  fs.stat(filePath, function (err, st) {
    if (err || !st.isFile()) { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); return res.end('Not found'); }
    const type = MIME[path.extname(filePath).toLowerCase()] || 'application/octet-stream';
    res.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'no-cache' });
    fs.createReadStream(filePath).pipe(res);
  });
}

/* ---------- server ---------- */
function requestHandler(req, res) {
  const started = Date.now();
  let pathname = '/';
  try { pathname = new URL(req.url, 'http://localhost').pathname; } catch (e) { /* ignore */ }

  res.on('finish', function () {
    if (pathname.startsWith('/api/')) {
      console.log(req.method, pathname, res.statusCode, (Date.now() - started) + 'ms');
    }
  });

  if (pathname.startsWith('/api/')) {
    handleApi(req, res, pathname);
  } else {
    serveStatic(req, res, pathname);
  }
}

const server = http.createServer(requestHandler);

/* Local run (`node backend/server.js`) par hi listen karo —
   Vercel par ye file import hoti hai, server wahan start nahi hota. */
if (require.main === module) {
  server.listen(config.port, '0.0.0.0', function () {
  console.log('🔥 Rizzify AI server chal raha hai: http://localhost:' + config.port);
  console.log('   AI Provider:', config.provider === 'none'
    ? 'KOI KEY NAHI (demo mode) — backend/.env mein GEMINI_API_KEY lagao'
    : config.provider + ' (' + (config.provider === 'gemini' ? config.geminiModel : config.openaiModel) + ') LIVE');
});

}

module.exports = { handler: requestHandler, sanitizeInterest: sanitizeInterest, cleanStrings: cleanStrings };
