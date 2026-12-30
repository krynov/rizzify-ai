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

async function callGemini(cfg, prompt, image) {
  const parts = [{ text: prompt.system + '\n\n' + prompt.user }];
  if (image) parts.push({ inlineData: { mimeType: image.mimeType, data: image.data } });

  const url = 'https://generativelanguage.googleapis.com/v1beta/models/' +
    encodeURIComponent(cfg.geminiModel) + ':generateContent?key=' + encodeURIComponent(cfg.geminiKey);

  const data = await fetchJSON(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts: parts }],
      generationConfig: {
        temperature: 0.85,
        maxOutputTokens: image ? 4096 : 1400,
        responseMimeType: 'application/json'
      }
    })
  });

  const cand = data && data.candidates && data.candidates[0];
  const cr = cand && cand.content && cand.content.parts;
  const text = Array.isArray(cr) ? cr.map(function (p) { return p.text || ''; }).join('') : '';
  return parseJSONText(text);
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
