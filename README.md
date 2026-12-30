# Plug AI — Never get left on read again

AI dating & texting assistant (Plug AI-style, Next.js 16 + Tailwind CSS 4 + Gemini 2.5 Flash).

Upload a chat **screenshot** or paste her **bio**, pick a tone + spice level, and get 3 instant,
natural replies (or openers) with copy + regenerate on every card.

## Features

- **Two modes** — Chat Reply (screenshot) and Pickup Line / Opener (bio or situation)
- **5 tone pills** — Playful & Witty, Flirty & Bold, Casual & Chill, Savage / Teasing, Desi / Roman Urdu
- **Spice slider 1–5** — Safe & Sweet → Extra Spicy
- **3 result cards** with fade-in animation, Copy (→ "Copied!") and per-card Regenerate
- **Her vibe read + tip** — short English read of her energy and your next move
- **Freemium credits (MVP)** — 3 free generations in localStorage, then an Upgrade-to-Pro modal
  with Weekly / Monthly / Lifetime tiers (demo checkout)
- **Privacy by design** — images are compressed in-browser (max 800px wide, 70% JPEG), sent as
  Base64, processed in memory and discarded immediately. Nothing is stored server-side.
- Legal pages: `/privacy`, `/terms` + footer disclaimer "For entertainment and communication assistance only."

## Run locally

```bash
npm install
# optional: override the model (defaults to gemini-2.5-flash)
echo 'GEMINI_API_KEY=your-key' > .env
npm run dev
```

Open http://localhost:3000.

## Deploy (Vercel)

Framework: Next.js (auto-detected). Set environment variable `GEMINI_API_KEY`
(and optionally `GEMINI_MODEL`) at project level — `/api/generate` reads them at runtime.
