'use strict';
/* ============================================================
   RIZZIFY AI — Environment / Config loader
   ------------------------------------------------------------
   API keys yahan se aati hain:
   1. asal environment variables (server deploy karte waqt)
   2. backend/.env file (local development ke liye)
   Keys kabhi frontend ko nahi bheji jatin — sirf backend use karta hai.
   ============================================================ */

const fs = require('fs');
const path = require('path');

function parseEnvFile(file) {
  const out = {};
  if (!fs.existsSync(file)) return out;
  const lines = fs.readFileSync(file, 'utf8').split(/\r?\n/);
  lines.forEach(function (line) {
    const t = line.trim();
    if (!t || t.startsWith('#')) return;
    const eq = t.indexOf('=');
    if (eq === -1) return;
    const key = t.slice(0, eq).trim();
    let val = t.slice(eq + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    out[key] = val;
  });
  return out;
}

function getConfig() {
  const fileEnv = parseEnvFile(path.join(__dirname, '.env'));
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
  else if (geminiKey) provider = 'gemini';       // auto: Gemini pehle (free tier)
  else if (openaiKey) provider = 'openai';

  return {
    port: parseInt(pick('PORT') || '8000', 10) || 8000,
    geminiKey: geminiKey,
    openaiKey: openaiKey,
    geminiModel: pick('GEMINI_MODEL') || 'gemini-2.5-flash',
    openaiModel: pick('OPENAI_MODEL') || 'gpt-4o-mini',
    forcedProvider: forced,
    provider: provider
  };
}

module.exports = { getConfig: getConfig, parseEnvFile: parseEnvFile };
