# 🔥 RIZZIFY AI — Project README (v2.0 Professional Build)

> **Upload a chat screenshot → AI generates the perfect next reply.**
> A professional-grade AI wingman cloned from Plug AI's feature set — and pushed further:
> Interest Meter, Reply Improver, Pickup Studio, and a full AI Coach.

## 📁 Folder Structure

```
rizz-ai/
├── index.html          ← structure only (markup, no inline logic)
├── css/
│   └── main.css        ← design system (sidebar app layout, panels, meter, chat)
├── js/
│   ├── rizz-data.js    ← reply template database (intent + vibe + language)
│   ├── engine.js       ← core logic: intent detection, reply generation,
│   │                     interest meter, pickup studio, reply improver
│   ├── coach.js        ← offline AI Coach rules (fallback brain)
│   └── app.js          ← UI logic: tabs, screenshot OCR/Vision, save/history
├── backend/            ← Phase 2: Real AI Backend (Node.js, zero dependencies)
│   ├── server.js       ← serves the website + API routes on one port
│   ├── ai.js           ← Gemini (free tier) / OpenAI client — vision + JSON
│   ├── prompts.js      ← expert prompts per feature (safety included)
│   ├── env.js          ← .env loader (API keys stay on the backend only)
│   └── .env.example    ← free-key setup template
└── RIZZ_AI_PLAN.md     ← full product roadmap (Phase 1 → 4)
```

**Rule:** HTML = structure · CSS = design · JS = logic · Data in its own file,
so new templates are added in exactly one place. This is product architecture,
not a one-file template.

## ✅ Plug AI Features — Cloned

- Screenshot upload → chat reading → generated replies (Vision AI in LIVE mode, OCR fallback in DEMO)
- Multiple replies with 1-tap copy
- Vibe/tone modes + a Spicy slider (1–5, like Plug AI's Danger mode)
- Pickup line / opener generator (Pickup Studio, 6 scenarios)
- Built-in dating coach chat (Plugbot-style — answers real situations)
- Bio/profile-aware personal replies
- Style learning from saved lines

## 🚀 Beyond Plug AI (Rizzify Advanced)

- **Interest Meter** — conversation score (0–100) with signals and next-move advice
- **Reply Improver** — paste your draft, get 3 rewritten versions (Plug AI has no equivalent)
- **TikTok Live focus** — Plug AI targets Tinder/Hinge; Rizzify is built for TikTok, Instagram and WhatsApp
- **Saved + History library** with search (localStorage, no login)
- **Inline reply tweaking**, draft auto-save, Ctrl+Enter shortcut
- **Demo fallback engine** — if no API key is configured, the local engine keeps everything working

## 🏃 Running the Project

```bash
# 1) Get a free Gemini key: https://aistudio.google.com/apikey
# 2) Create backend/.env (copy backend/.env.example) and add:
#      GEMINI_API_KEY=your_key_here
#    (OpenAI works too: OPENAI_API_KEY=sk-...)
#    No key? The server still runs in DEMO mode.
# 3) Start the server (website + API on one port):
node backend/server.js
# Browser: http://localhost:8000
```

**API routes:** `GET /api/health` · `POST /api/reply` · `POST /api/vision`
(screenshot) · `POST /api/coach` · `POST /api/pickups` · `POST /api/improve` ·
`POST /api/analyze`

The frontend always tries the real backend first; on failure or without a key
it falls back to the local demo engine (`js/engine.js`). The sidebar badge
shows LIVE vs DEMO status. API keys live only in `backend/.env` and are never
sent to the browser. Rate limiting and respectful/safety prompt rules are
enforced server-side.

## 🚀 Deploy on Vercel (Live Mode)

1. Push this folder to a GitHub repo (the included `.gitignore` keeps your `.env` out of GitHub).
2. On [vercel.com](https://vercel.com): **Add New → Project → Import** the repo.
3. In **Settings → Environment Variables**, add `GEMINI_API_KEY` (free key:
   https://aistudio.google.com/apikey). Never commit the key itself.
4. Deploy. `vercel.json` routes `/api/*` to the serverless entry in `api/index.js`,
   which reuses the same backend handler (`backend/server.js`).
5. Open the deployed URL — the sidebar should read **Live mode active**.

## 🛣️ Roadmap

1. **Phase 1 — Website MVP:** ✅ Done (generator, studio, coach, meter)
2. **Phase 2 — Real AI backend:** ✅ Code complete (`backend/` — Gemini/OpenAI
   vision + replies). Remaining step: add a free key to `.env` and restart.
3. **Phase 3 — Android app:** Flutter + floating AI button over TikTok/Instagram.
4. **Phase 4 — Premium:** free tier with daily limits, unlimited premium plan.

## 🔒 Privacy & Safety

- MVP/demo mode runs 100% in the browser — nothing leaves the device.
- LIVE mode: screenshots are processed via the AI provider and are not stored;
  API keys never reach the client.
- All AI prompts enforce respectful, consensual communication — a "no" always
  means no. Rizz means respect. 🫡
