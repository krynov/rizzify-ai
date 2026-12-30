'use strict';
/* ============================================================
   RIZZIFY AI — AI Provider Client (Gemini / OpenAI)
   ------------------------------------------------------------
   Ek hi interface, do providers:
   - Gemini (default, free tier AI Studio se) — vision supported
   - OpenAI (gpt-4o-mini) — vision supported
   Config backend/env.js se aata hai. Keys yahan kabhi log nahi hoti.
   ============================================================ */

const { getConfig } = require('./env');

function parseJSONText(text) {
  if (typeof text !== 'string' || !text.trim()) throw new Error('Empty AI response');
  let t = text.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
  const start = t.indexOf('{');
  const end = t.lastIndexOf('}');
  if (start === -1 || end === -1 || end <= start) throw new Error('AI response JSON nahi thi');
  return JSON.parse(t.slice(start, end + 1));
}

/* Provider calls must never hang until the platform timeout: each attempt
   gets a hard abort deadline, and timeouts surface as clean 504 JSON. */
async function fetchJSON(url, options, timeoutMs) {
  let timer = null;
  if (timeoutMs && typeof AbortController !== 'undefined') {
    const ctl = new AbortController();
    options.signal = ctl.signal;
    timer = setTimeout(function () { ctl.abort(); }, timeoutMs);
  }
  try {
    const res = await fetch(url, options);
    const raw = await res.text();
    let data = null;
    try { data = JSON.parse(raw); } catch (e) { /* non-JSON error body */ }
    if (!res.ok) {
      const detail = (data && data.error && data.error.message) ? data.error.message : raw.slice(0, 200);
      const err = new Error('Provider HTTP ' + res.status + ': ' + detail);
      err.statusCode = 502;
      throw err;
    }
    return data;
  } catch (err) {
    if (err && (err.name === 'AbortError' || /abort/i.test(String(err.message || '')))) {
      const timeoutErr = new Error('The engine took too long to respond. Try again, or send her message as text.');
      timeoutErr.statusCode = 504;
      throw timeoutErr;
    }
    throw err;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

/* Thinking models (Gemini 2.5/3.5 flash family) can spend the whole token
   budget before writing any text, or reject thinkingConfig entirely. So we
   try a chain of configs and keep the first attempt that returns text. */
function candidateText(data) {
  try {
    const cand = data && data.candidates && data.candidates[0];
    const parts = cand && cand.content && cand.content.parts;
    return Array.isArray(parts) ? parts.map(function (p) { return p.text || ''; }).join('') : '';
  } catch (e) {
    return '';
  }
}

async function callGemini(cfg, prompt, image) {
  const parts = [{ text: prompt.system + '\n\n' + prompt.user }];
  if (image) parts.push({ inlineData: { mimeType: image.mimeType, data: image.data } });

  const url = 'https://generativelanguage.googleapis.com/v1beta/models/' +
    encodeURIComponent(cfg.geminiModel) + ':generateContent?key=' + encodeURIComponent(cfg.geminiKey);

  /* Fast config: vision runs get a tighter token cap (the JSON reply is
     small) and every attempt runs under a hard abort deadline so a hung
     provider surfaces as a quick 504 instead of a platform timeout. */
  const tokenCap = image ? 2048 : 8192;
  const attempts = [
    /* 1) thinking off + generous headroom — fastest, most reliable */
    { temperature: 0.95, maxOutputTokens: tokenCap, responseMimeType: 'application/json', thinkingConfig: { thinkingBudget: 0 } },
    /* 2) same but let the model think if it must */
    { temperature: 0.95, maxOutputTokens: tokenCap, responseMimeType: 'application/json' },
    /* 3) conservative fallback for older model versions */
    { temperature: 0.85, maxOutputTokens: Math.min(4096, tokenCap), responseMimeType: 'application/json' }
  ];

  const PER_ATTEMPT_BASE = parseInt(process.env.AI_ATTEMPT_TIMEOUT_MS || '26000', 10);
  const DEADLINE_BASE = parseInt(process.env.AI_DEADLINE_MS || '32000', 10);
  /* Vision runs must answer inside the client's 12s ceiling: a clean 504
     from us beats a silent browser-side abort. */
  const PER_ATTEMPT_MS = image ? Math.min(PER_ATTEMPT_BASE, 10000) : PER_ATTEMPT_BASE;
  const DEADLINE_MS = image ? Math.min(DEADLINE_BASE, 10500) : DEADLINE_BASE;
  const startedAt = Date.now();

  let lastError = null;
  let lastFinish = '';

  for (let i = 0; i < attempts.length; i++) {
    const remaining = DEADLINE_MS - (Date.now() - startedAt);
    if (i > 0 && remaining < 6000) {
      if (!lastError) lastError = new Error('The engine took too long to respond. Try again, or send her message as text.');
      if (lastError && !lastError.statusCode) lastError.statusCode = 504;
      break;
    }
    let data;
    try {
      data = await fetchJSON(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: parts }],
          generationConfig: attempts[i]
        })
      }, Math.max(5000, Math.min(PER_ATTEMPT_MS, remaining)));
    } catch (err) {
      lastError = err;
      const msg = String(err && err.message || '');
      /* Rate limit / quota: retrying now will not help. */
      if (msg.indexOf('429') !== -1 || /quota|rate limit/i.test(msg)) throw err;
      /* Timeout: a hung provider will not recover inside this request. */
      if (err && err.statusCode === 504) break;
      continue;
    }

    const cand = data && data.candidates && data.candidates[0];
    lastFinish = String(cand && cand.finishReason || '');
    const text = candidateText(data);

    if (!text.trim()) {
      lastError = new Error('Empty AI response (finish: ' + (lastFinish || 'unknown') + ')');
      continue;
    }
    return parseJSONText(text);
  }

  throw lastError || new Error('AI provider returned no usable response');
}

async function callOpenAI(cfg, prompt, image) {
  const userParts = [{ type: 'text', text: prompt.user }];
  if (image) {
    userParts.push({
      type: 'image_url',
      image_url: { url: 'data:' + image.mimeType + ';base64,' + image.data, detail: 'high' }
    });
  }

  const data = await fetchJSON('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': 'Bearer ' + cfg.openaiKey
    },
    body: JSON.stringify({
      model: cfg.openaiModel,
      temperature: 0.85,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: prompt.system },
        { role: 'user', content: userParts }
      ]
    })
  }, image ? 10000 : 26000);

  const text = data && data.choices && data.choices[0] && data.choices[0].message
    ? data.choices[0].message.content : '';
  return parseJSONText(text);
}

async function callAI(prompt, image) {
  const cfg = getConfig();
  if (cfg.provider === 'none') {
    const err = new Error('AI_NOT_CONFIGURED');
    err.statusCode = 503;
    throw err;
  }
  if (cfg.provider === 'gemini') {
    const data = await callGemini(cfg, prompt, image);
    return { data: data, provider: 'gemini', model: cfg.geminiModel };
  }
  const data = await callOpenAI(cfg, prompt, image);
  return { data: data, provider: 'openai', model: cfg.openaiModel };
}

module.exports = { callAI: callAI, parseJSONText: parseJSONText };
