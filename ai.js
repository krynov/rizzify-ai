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

async function fetchJSON(url, options) {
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

  const attempts = [
    /* 1) thinking off + generous headroom — fastest, most reliable */
    { temperature: 0.95, maxOutputTokens: 8192, responseMimeType: 'application/json', thinkingConfig: { thinkingBudget: 0 } },
    /* 2) same but let the model think if it must */
    { temperature: 0.95, maxOutputTokens: 8192, responseMimeType: 'application/json' },
    /* 3) conservative fallback for older model versions */
    { temperature: 0.85, maxOutputTokens: 4096, responseMimeType: 'application/json' }
  ];

  let lastError = null;
  let lastFinish = '';

  for (let i = 0; i < attempts.length; i++) {
    let data;
    try {
      data = await fetchJSON(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: parts }],
          generationConfig: attempts[i]
        })
      });
    } catch (err) {
      lastError = err;
      const msg = String(err && err.message || '');
      /* Rate limit / quota: retrying now will not help. */
      if (msg.indexOf('429') !== -1 || /quota|rate limit/i.test(msg)) throw err;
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
  });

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
