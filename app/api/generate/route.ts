import { NextRequest, NextResponse } from 'next/server';
import { GoogleGenerativeAI } from '@google/generative-ai';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const TONES: Record<string, string> = {
  'Playful & Witty': 'Playful & Witty — clever, teasing, light-hearted; makes her smile without trying too hard.',
  'Flirty & Bold': 'Flirty & Bold — charming, confident, a little forward (PG-13), never desperate or explicit.',
  'Casual & Chill': 'Casual & Chill — effortless, low-pressure, natural like a smooth friend who happens to like her.',
  'Savage / Teasing': 'Savage / Teasing — sharp banter and playful roasts with warmth behind them. Never cruel, never insulting.',
  'Desi / Roman Urdu': 'Desi / Roman Urdu'
};

const SPICE = [
  'Spice 1/5 — Safe & Sweet: warm, friendly, zero risk.',
  'Spice 2/5 — Soft: gentle compliment, light curiosity.',
  'Spice 3/5 — Smooth: confident, balanced, a hint of flirt.',
  'Spice 4/5 — Bold: cheeky teasing, clear romantic intent.',
  'Spice 5/5 — Extra Spicy: maximum confident flirt energy, still PG-13 and respectful.'
];

function sniffMime(b64: string): string {
  const head = String(b64 || '').slice(0, 16);
  if (head.startsWith('iVBOR')) return 'image/png';
  if (head.startsWith('/9j/')) return 'image/jpeg';
  if (head.startsWith('R0lGOD')) return 'image/gif';
  if (head.startsWith('UklGR')) return 'image/webp';
  return '';
}

function extractJSON(text: string): any {
  let s = String(text || '').trim();
  s = s.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
  const start = s.indexOf('{');
  const end = s.lastIndexOf('}');
  if (start === -1 || end === -1 || end <= start) throw new Error('No JSON object in model output');
  return JSON.parse(s.slice(start, end + 1));
}

type Reply = { text: string; vibe: string };

function normalizeReplies(arr: unknown, max: number): Reply[] {
  if (!Array.isArray(arr)) return [];
  const seen = new Set<string>();
  const out: Reply[] = [];
  for (const item of arr) {
    let text = '';
    let vibe = '';
    if (typeof item === 'string') {
      text = item;
    } else if (item && typeof item === 'object') {
      const obj = item as Record<string, unknown>;
      text = typeof obj.text === 'string' ? obj.text : '';
      vibe = typeof obj.vibe === 'string' ? obj.vibe : '';
    }
    text = text.replace(/\s+/g, ' ').trim().slice(0, 420);
    vibe = vibe.replace(/\s+/g, ' ').trim().replace(/^["“”']+|["“”']+$/g, '').slice(0, 28);
    if (!text || seen.has(text.toLowerCase())) continue;
    seen.add(text.toLowerCase());
    out.push({ text, vibe });
    if (out.length >= max) break;
  }
  return out;
}

export async function POST(req: NextRequest) {
  try {
    const raw = await req.text();
    if (raw.length > 6 * 1024 * 1024) {
      return NextResponse.json({ ok: false, error: 'Image is still too large. Try a smaller screenshot.' }, { status: 413 });
    }
    let body: any;
    try { body = JSON.parse(raw); } catch { return NextResponse.json({ ok: false, error: 'Invalid request.' }, { status: 400 }); }

    const mode = body.mode === 'opener' ? 'opener' : 'screenshot';
    const tone = TONES[body.tone] ? body.tone : 'Playful & Witty';
    const spice = Math.max(1, Math.min(5, parseInt(String(body.spice || 3), 10) || 3));
    const single = !!body.single;
    const count = single ? 1 : 3;
    const exclude = Array.isArray(body.exclude)
      ? body.exclude.filter((x: unknown) => typeof x === 'string').slice(0, 9).map((x: string) => x.trim().slice(0, 420)).filter(Boolean)
      : [];

    let imageData = '';
    let mimeType = '';
    let bio = String(body.bio || '').trim().slice(0, 2500);
    let extraContext = String(body.context || '').trim().slice(0, 1500);

    if (mode === 'screenshot') {
      let candidate = String(body.imageBase64 || '').replace(/\s+/g, '');
      const dataUrl = candidate.match(/^data:([^;,]+)[;,]/);
      if (dataUrl) {
        mimeType = dataUrl[1].toLowerCase();
        candidate = candidate.slice(candidate.indexOf(',') + 1);
      }
      if (!candidate) {
        return NextResponse.json({ ok: false, error: 'Please upload a chat screenshot.' }, { status: 400 });
      }
      candidate = candidate.replace(/^data:image\/[a-z]+;base64,/i, '');
      const allowed = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
      if (allowed.indexOf(mimeType) === -1 || mimeType === 'image/jpg') mimeType = sniffMime(candidate);
      if (!mimeType || allowed.indexOf(mimeType) === -1) {
        return NextResponse.json({ ok: false, error: 'Unsupported image format. Use JPG, PNG or WebP.' }, { status: 400 });
      }
      if (candidate.length > 5 * 1024 * 1024) {
        return NextResponse.json({ ok: false, error: 'Screenshot too large — please try again.' }, { status: 413 });
      }
      imageData = candidate;
    } else if (!bio) {
      return NextResponse.json({ ok: false, error: 'Paste her bio or describe the situation first.' }, { status: 400 });
    }

    const task = mode === 'screenshot'
      ? 'TASK: The attached image is the chat screenshot. Generate exactly ' + count + ' ready-to-send next messages that the USER can copy-paste to their match right now. They must respond directly to what the match just said and fit the flow of the whole conversation.'
      : 'TASK: The text provided is a dating profile bio or a situation description. Generate exactly ' + count + ' fresh opening messages the USER can send as a first text. Anchor each one to a specific detail from the bio/situation so it is easy and tempting for her to reply.';

    const system = [
      'You are an elite, socially calibrated dating coach and texting expert. Your job is to generate realistic, high-converting, and natural text replies.',
      '',
      'INPUT ANALYSIS:',
      '- If an image is provided: It is a screenshot of a messaging app (WhatsApp, Instagram, Tinder, Bumble, Hinge). Messages aligned to the RIGHT are sent by the USER. Messages aligned to the LEFT are sent by their MATCH/CRUSH. Read the entire conversation context, energy level, emoji usage, and message length.',
      '- If text is provided: It is a profile bio or context for an opening line.',
      '',
      'STRICT STYLE RULES (CRITICAL):',
      '1. NO AI SLOP: Never use cheesy, outdated pickup lines (e.g., "Are you a magician?", "Did it hurt when you fell from heaven?"). Never sound like a formal customer support bot. No emoji spam, no poster quotes, never mention being an AI.',
      '2. MATCH THE VIBE: Mirror the texting style in the screenshot. If they use lowercase, no punctuation, and short texts, reply in lowercase and keep it brief (1 to 2 sentences max). If they write long and expressive, you may write longer.',
      '3. PUSH-PULL & CURIOSITY: Create playful tension, light teasing, or open-ended hooks that make the other person want to reply. Avoid boring interview questions like "How was your day?".',
      '4. LANGUAGE: If the selected tone is "Desi / Roman Urdu", write in natural Pakistani/Indian Roman Urdu mixed with casual English (Hinglish) as young people actually text — avoid heavy poetic Urdu unless asked.',
      '5. RESPECT: Keep it consensual and PG-13. No harassment, no manipulation, no explicit content. A cold vibe means softer, not pushier.',
      '',
      'USER SETTINGS:',
      '- Selected Tone: ' + TONES[tone],
      '- Spice/Boldness Level (1-5): ' + spice + ' (' + SPICE[spice - 1] + ')',
      '',
      task,
      single && exclude.length
        ? 'The user is regenerating ONE card. These exact lines were already shown, so produce ONE genuinely different angle — different idea, different wording — that does not repeat them: ' + JSON.stringify(exclude)
        : 'Make the ' + count + ' replies clearly distinct from each other (different angles, not the same joke rewritten). The strongest one goes first.',
      extraContext ? 'EXTRA CONTEXT from the user: ' + JSON.stringify(extraContext) : '',
      '',
      'OUTPUT FORMAT:',
      'Return ONLY a valid JSON object in this exact format, with no markdown formatting or extra text:',
      '{',
      '  "replies": [',
      '    { "text": "First reply option here", "vibe": "Short 2-word tag (e.g., Playful Tease)" },',
      '    { "text": "Second reply option here", "vibe": "Short 2-word tag (e.g., Smooth & Direct)" },',
      '    { "text": "Third reply option here", "vibe": "Short 2-word tag (e.g., Witty Callback)" }',
      '  ],',
      '  "vibe_read": "one short English sentence describing the match\'s current energy/vibe and what she is likely feeling",',
      '  "tip": "one short practical English next-move tip (when to send, what to avoid)",',
      '  "her_last_message": "exact last message from the LEFT-side match in the screenshot, or empty string in opener mode"',
      '}'
    ].filter(Boolean).join('\n');

    const userText = mode === 'screenshot'
      ? JSON.stringify({ tone, spice, extra_context: extraContext || undefined }) + '\nNow read the attached chat screenshot and write the replies.'
      : JSON.stringify({ her_bio_or_situation: bio, tone, spice, extra_context: extraContext || undefined });

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        { ok: false, error: 'Live AI is not configured on the server yet.' },
        { status: 503, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    const genAI = new GoogleGenerativeAI(apiKey);
    const modelName = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
    const model = genAI.getGenerativeModel({
      model: modelName,
      generationConfig: {
        temperature: 1.0,
        maxOutputTokens: 1600,
        responseMimeType: 'application/json'
      }
    });

    const parts: any[] = [{ text: system + '\n\nUSER CONTENT:\n' + userText }];
    if (imageData) parts.push({ inlineData: { mimeType, data: imageData } });

    const result = await model.generateContent(parts);
    const parsed = extractJSON(result.response.text());
    const replies = normalizeReplies(parsed.replies, count);
    if (!replies.length) throw new Error('Model returned no replies');

    return NextResponse.json({
      ok: true,
      replies,
      vibeRead: String(parsed.vibe_read || '').trim().slice(0, 260),
      tip: String(parsed.tip || '').trim().slice(0, 260),
      herLastMessage: String(parsed.her_last_message || '').trim().slice(0, 400),
      model: modelName
    }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (err: any) {
    console.error('[api/generate]', err?.message || err);
    return NextResponse.json(
      { ok: false, error: 'The AI could not respond just now. Please try again in a moment.' },
      { status: 502, headers: { 'Cache-Control': 'no-store' } }
    );
  }
}
