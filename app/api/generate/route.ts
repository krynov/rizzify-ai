import { NextRequest, NextResponse } from 'next/server';
import { GoogleGenerativeAI } from '@google/generative-ai';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const TONES: Record<string, string> = {
  'Playful & Witty': 'Playful & Witty — clever, teasing, light-hearted, makes her smile without trying too hard.',
  'Flirty & Bold': 'Flirty & Bold — charming, confident, a little forward (PG-13), never desperate or explicit.',
  'Casual & Chill': 'Casual & Chill — effortless, low-pressure, natural like a smooth friend who happens to like her.',
  'Savage / Teasing': 'Savage / Teasing — sharp banter and playful roasts with warmth behind them. Never cruel, never insulting.',
  'Desi / Roman Urdu': 'Desi / Roman Urdu — write the actual messages in natural Pakistani Gen Z Roman Urdu (Latin script),Desi flavor, confident and respectful. No Urdu script.'
};

const SPICE = [
  'Spice 1/5 — Safe & Sweet: warm, friendly, zero risk.',
  'Spice 2/5 — Soft: gentle compliment, light curiosity.',
  'Spice 3/5 — Smooth: confident, balanced, a hint of flirt.',
  'Spice 4/5 — Bold: cheeky teasing, clear romantic intent.',
  'Spice 5/5 — Extra Spicy: maximum confident flirt energy, still PG-13 and respectful.'
];

const SAFETY = [
  'Strict rules:',
  '- Every line must sound like a real person typed it on a phone. No emoji spam, no cringe pickup-line clichés, no "Hey beautiful" openers, no poster quotes.',
  '- Make every line specific to HER actual words, photo context, bio or situation. Generic advice or generic lines are a failure.',
  '- Keep it respectful and consensual. A no always means no. No manipulation, guilt-tripping, love-bombing, lying or explicit sexual content.',
  '- Never mention being an AI or that the message was generated.',
  '- vibe_read and tip are ALWAYS in short English; the lines follow the selected tone/language.'
].join('\n');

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

function cleanLines(arr: unknown, max: number): string[] {
  if (!Array.isArray(arr)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of arr) {
    if (typeof item !== 'string') continue;
    const line = item.replace(/\s+/g, ' ').trim().slice(0, 420);
    if (!line || seen.has(line.toLowerCase())) continue;
    seen.add(line.toLowerCase());
    out.push(line);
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
    const exclude = Array.isArray(body.exclude)
      ? body.exclude.filter((x: unknown) => typeof x === 'string').slice(0, 8).map((x: string) => x.trim().slice(0, 420))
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

    const count = single ? 1 : 3;
    const task = mode === 'screenshot'
      ? 'Read the chat screenshot carefully. Identify the most recent message from the OTHER person (left side / her). Write ' + count + ' ready-to-send replies that the user can send next, responding directly and naturally to what she just said. Reference her exact words, vibe or emojis so the replies feel personal, not generic.'
      : 'Using her dating profile bio / situation below, write ' + count + ' fresh, personal opening messages (pickup lines / openers) that are easy for her to reply to. Anchor each one to a specific detail from her bio or situation — never use generic one-liners.';

    const system = [
      'You are the message brain of a premium AI texting wingman used by Gen Z daters in Pakistan, India and worldwide.',
      'Tone: ' + TONES[tone],
      SPICE[spice - 1],
      SAFETY,
      task,
      single && exclude.length
        ? 'The user is regenerating ONE card. These lines were already shown, so produce ONE genuinely different angle that does not repeat their wording or idea: ' + JSON.stringify(exclude)
        : 'Make the ' + count + ' lines clearly distinct from each other (different angles, not the same joke rewritten). Put the strongest one first.',
      'Return ONLY valid JSON: {"vibe_read":"one short English sentence about her energy or the opportunity","tip":"one short practical English next-move tip","her_last_message":"(screenshot mode only: exact last message from her, or empty if unreadable)","lines":[' + (count === 1 ? '"..."' : '"...", "...", "..."') + ']}'
    ].join('\n');

    const userText = mode === 'screenshot'
      ? JSON.stringify({ extra_context: extraContext, tone, spice }) + '\nNow read the attached chat screenshot.'
      : JSON.stringify({ her_bio_or_situation: bio, extra_context: extraContext, tone, spice });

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
        temperature: 0.9,
        maxOutputTokens: 1400,
        responseMimeType: 'application/json'
      }
    });

    const parts: any[] = [{ text: system + '\n\nUSER CONTEXT:\n' + userText }];
    if (imageData) parts.push({ inlineData: { mimeType, data: imageData } });

    const result = await model.generateContent(parts);
    const parsed = extractJSON(result.response.text());
    const lines = cleanLines(parsed.lines, count);
    if (!lines.length) throw new Error('Model returned no lines');

    return NextResponse.json({
      ok: true,
      lines,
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
