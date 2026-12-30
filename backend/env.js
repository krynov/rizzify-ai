'use strict';
/* ============================================================
   RIZZIFY AI — Environment / Config loader
   ------------------------------------------------------------
   Resolution order (first hit wins):
     1. Real environment variables (Vercel / server deploys)
     2. backend/.env           — local development
     3. repo-root .env         — convenience for local runs
   Keys are parsed once, cached, and are NEVER serialised to
   the client: /api/health only exposes provider + model names.
   ============================================================ */

const fs = require('fs');
const path = require('path');

function parseEnvFile(file) {
  const out = {};
  if (!file || !fs.existsSync(file)) return out;
  let raw = '';
  try { raw = fs.readFileSync(file, 'utf8'); } catch (e) { return out; }
  raw.split(/\r?\n/).forEach(function (line) {
    let t = line.trim();
    if (!t || t.startsWith('#')) return;
    if (t.startsWith('export ')) t = t.slice(7).trim();
    const eq = t.indexOf('=');
    if (eq === -1) return;
    const key = t.slice(0, eq).trim();
    if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(key)) return;
    let val = t.slice(eq + 1).trim();
    /* strip inline comments only when the value is unquoted */
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    } else {
      const hash = val.indexOf(' #');
      if (hash !== -1) val = val.slice(0, hash).trim();
    }
    if (val) out[key] = val;
  });
  return out;
}

let cache = null;

function loadFileEnv() {
  if (cache) return cache;
  const backendEnv = parseEnvFile(path.join(__dirname, '.env'));
  const rootEnv = parseEnvFile(path.join(__dirname, '..', '.env'));
  /* backend/.env wins over root .env; real env vars win over both. */
  cache = Object.assign({}, rootEnv, backendEnv);
  return cache;
}

function getConfig() {
  const fileEnv = loadFileEnv();
  function pick() {
    for (let i = 0; i < arguments.length; i++) {
      const k = arguments[i];
      if (process.env[k]) return process.env[k];
      if (fileEnv[k]) return fileEnv[k];
    }
    return '';
  }

  const geminiKey = pick('GEMINI_API_KEY', 'GOOGLE_API_KEY');
  const openaiKey = pick('OPENAI_API_KEY');
  const forced = (pick('AI_PROVIDER') || 'auto').toLowerCase();

  let provider = 'none';
  if (forced === 'gemini' && geminiKey) provider = 'gemini';
  else if (forced === 'openai' && openaiKey) provider = 'openai';
  else if (forced === 'none') provider = 'none';
  else if (geminiKey) provider = 'gemini';       /* auto: Gemini first (free tier vision) */
  else if (openaiKey) provider = 'openai';

  return {
    port: parseInt(pick('PORT') || '8000', 10) || 8000,
    geminiKey: geminiKey,
    openaiKey: openaiKey,
    geminiModel: pick('GEMINI_MODEL') || 'gemini-2.5-flash',
    openaiModel: pick('OPENAI_MODEL') || 'gpt-4o-mini',
    forcedProvider: forced,
    provider: provider,
    /* Convenience: which model string the active provider will use.
       Never include keys in anything returned to HTTP clients. */
    model: provider === 'openai'
      ? (pick('OPENAI_MODEL') || 'gpt-4o-mini')
      : (pick('GEMINI_MODEL') || 'gemini-2.5-flash')
  };
}

module.exports = { getConfig: getConfig, parseEnvFile: parseEnvFile };
