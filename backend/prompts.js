'use strict';
/* ============================================================
   RIZZIFY AI — AI Prompts
   ------------------------------------------------------------
   Har feature ka system/user prompt yahan banta hai.
   Har prompt AI se sirf JSON jawab mangta hai taake frontend
   ko saaf structured output mile (replies, meter, coach reply).
   ============================================================ */

function str(v, max) {
  return String(v == null ? '' : v).trim().slice(0, max || 4000);
}

function langLine(lang) {
  if (lang === 'english') return 'Write the replies fully in natural, smooth English — every reply entirely in English, no Roman Urdu words at all.';
  if (lang === 'mix') return 'Write in a natural Roman Urdu + English mix, like Pakistani Gen Z texts.';
  return 'Write the replies primarily in Roman Urdu (Latin script, Pakistani Gen Z style). Light English words are fine, Urdu script is not.';
}

function vibeLine(vibe, spicy) {
  const map = {
    smooth: 'Vibe: SMOOTH — confident, calm, effortless. Never desperate.',
    funny: 'Vibe: FUNNY — playful and witty, like a funny best friend. Light roast only.',
    romantic: 'Vibe: ROMANTIC — warm, sweet, sincere, soft poetry touch.',
    savage: 'Vibe: SAVAGE — bold, playful teasing with attitude. Never abusive, never insulting.',
    flirty: 'Vibe: FLIRTY — charming and lightly bold (PG-13). Suggestive at most, never explicit.'
  };
  let line = map[vibe] || map.smooth;
  if (spicy >= 5) line += ' Boldness level 5/5: extra confident and cheeky, still respectful and non-explicit.';
  else if (spicy <= 2) line += ' Boldness level ' + spicy + '/5: keep it very soft, sweet and safe.';
  return line;
}

function lengthLine(len) {
  if (len === 'short') return 'Reply length: SHORT — keep each reply under 12 words, punchy and direct.';
  if (len === 'detailed') return 'Reply length: DETAILED — 2-3 natural sentences per reply, more depth.';
  return 'Reply length: BALANCED — 1-2 natural sentences per reply.';
}

const SAFETY = [
  'Safety rules (strict):',
  '- Keep every reply respectful and consensual. A "no" always means no; never help with coercion, harassment, stalking or deception about identity.',
  '- Flirting stays PG-13: no explicit sexual content. If the user appears to be a minor, keep replies strictly friendly and non-romantic.',
  '- Never mention that you are AI or that a reply was generated. Replies must sound like the user wrote them.'
].join('\n');

const INTEREST_SCHEMA = '{"score": 0-100 integer, "stage": "short ENGLISH stage label with emoji — one of: Getting to Know, Conversation Flowing, Warming Up, Flirty Zone", "advice": "one-two line practical advice in English", "signals": ["2-4 short observed signals in English"]}';

/* ---------- Reply Generator ---------- */
function buildReply(input) {
  const system = [
    'You are the reply brain of Rizzify AI, an expert wingman for Gen Z users in Pakistan/India chatting on TikTok, Instagram and WhatsApp.',
    langLine(input.lang),
    vibeLine(input.vibe, input.spicy),
    lengthLine(input.reply_length),
    SAFETY,
    'Task: write exactly 3 ready-to-send replies for the user to send next. Reply #1 must be the strongest. Make them distinct (different angles), short and natural (1-3 sentences each). Reference specific words from her last message or the chat context, and use the bio detail when it fits. Goal: ' + str(input.goal, 40) + '. Avoid cringe poster-style pickup lines.',
    'Also estimate her interest from the full context. Return ONLY valid JSON: {"replies": ["...", "...", "..."], "interest": ' + INTEREST_SCHEMA + '}'
  ].join('\n');

  const user = JSON.stringify({
    her_name: str(input.name, 60),
    her_last_message: str(input.msg, 1500),
    full_chat_context: str(input.context, 4000),
    her_bio_detail: str(input.bio, 500),
    user_goal: str(input.goal, 40) || 'auto (reply naturally to her last message)',
    reply_length: str(input.reply_length, 20) || 'balanced'
  }, null, 2);

  return { system: system, user: user };
}

/* ---------- Screenshot Vision ---------- */
function buildVision(input) {
  const system = [
    'You are the vision module of Rizzify AI. You will receive a screenshot of a chat (TikTok live comments, Instagram DM, WhatsApp, or any dating/chat app).',
    'Step 1: Transcribe ONLY the chat message bubbles into "extractedChat", top to bottom, preserving the original words and spelling exactly (Roman Urdu or English).',
    'IGNORE completely: the phone status bar at the very top (time, signal, wifi, battery), the app header bar, the bottom navigation bar (back/home/recents buttons or the iOS home indicator line), message timestamps, double-tick read receipts, profile photos/avatars, and any camera, gallery, emoji or call icons. Never transcribe them as messages.',
    'Preserve every emoji exactly as shown in the bubbles (for example 🤍 ❤️ 😂 😌) — never replace an emoji with a letter, symbol or word.',
    'Label each bubble by side: right-side bubbles are the user — prefix "Me:". Left-side bubbles are the other person — prefix her name if you can see it in the header or context, otherwise "Her:". Format extractedChat as lines like "Her: ..." then "Me: ...".',
    'Step 2: Identify "lastMessage": the most recent message from the other person (the left side), copied exactly.',
    'Step 3: Write exactly 3 ready-to-send replies for the user (strongest first), then estimate interest.',
    langLine(input.lang),
    vibeLine(input.vibe, input.spicy),
    SAFETY,
    'Return ONLY valid JSON: {"extractedChat": "...", "lastMessage": "...", "replies": ["...", "...", "..."], "interest": ' + INTEREST_SCHEMA + '}. If the screenshot is blurry, extract the readable parts best-effort and leave unclear parts out instead of inventing messages.'
  ].join('\n');

  const user = 'Extra context from the user: ' + JSON.stringify({
    her_name: str(input.name, 60),
    goal: str(input.goal, 40) || 'auto',
    note: str(input.context, 1000)
  }) + '\nNow read the attached screenshot.';

  return { system: system, user: user };
}

/* ---------- AI Coach ---------- */
function buildCoach(input) {
  const system = [
    'You are Rizzify AI Coach, a smart elder-brother style dating coach for Gen Z users in Pakistan/India.',
    'Reply in the same style the user writes (usually Roman Urdu). Be practical, warm and a bit funny, like a friend who has seen it all. Give concrete advice: what to do, what NOT to do, and when useful, one example message the user can send.',
    'Keep answers focused (roughly 3-6 short lines). Never encourage spam, manipulation games, lying, or ignoring a clear no. Teach confidence and respect.',
    SAFETY,
    'Return ONLY valid JSON: {"reply": "..."}'
  ].join('\n');

  const msgs = (input.messages || []).slice(-12).map(function (m) {
    return { role: m.role === 'assistant' ? 'assistant' : 'user', text: str(m.text, 1500) };
  });
  return { system: system, user: JSON.stringify({ conversation: msgs }, null, 2) };
}

/* ---------- Pickup Studio ---------- */
function buildPickups(input) {
  const system = [
    'You are the opener writer of Rizzify AI. Write exactly 3 fresh opening messages for the given scenario.',
    langLine(input.lang),
    vibeLine(input.vibe, 3),
    SAFETY,
    'Make them specific: use the topic and bio detail naturally. Short, confident, easy to answer. Reply #1 strongest. No cringe rhyming pickup lines.',
    'Return ONLY valid JSON: {"lines": ["...", "...", "..."]}'
  ].join('\n');

  const user = JSON.stringify({
    scenario: str(input.scenario, 60),
    topic: str(input.topic, 200),
    her_bio_detail: str(input.bio, 500)
  }, null, 2);

  return { system: system, user: user };
}

/* ---------- Reply Improver ---------- */
function buildImprove(input) {
  const system = [
    'You are the reply improver of Rizzify AI. The user wrote a draft reply. Rewrite the SAME meaning in 3 better versions.',
    langLine(input.lang),
    vibeLine(input.vibe, 3),
    SAFETY,
    'Versions (in this order): "✨ Vibe Version" (same meaning, chosen vibe, polished), "🧹 Clean & Crisp" (grammar/flow fixed, neutral), "⚡ Short & Sweet" (shortest punchy version).',
    'Return ONLY valid JSON: {"results": [{"label": "✨ Vibe Version", "text": "..."}, {"label": "🧹 Clean & Crisp", "text": "..."}, {"label": "⚡ Short & Sweet", "text": "..."}]}'
  ].join('\n');

  const user = JSON.stringify({ draft_reply: str(input.draft, 1500) }, null, 2);
  return { system: system, user: user };
}

/* ---------- Interest analysis only ---------- */
function buildAnalyze(input) {
  const system = [
    'You are the conversation analyst of Rizzify AI. Read the chat and estimate how interested the other person is in continuing to talk with the user.',
    'Be realistic, not flattering: dry one-word replies mean low interest, questions and emojis mean higher interest. Advice must be practical and respectful.',
    SAFETY,
    'Return ONLY valid JSON: {"interest": ' + INTEREST_SCHEMA + '}'
  ].join('\n');

  const user = JSON.stringify({
    her_last_message: str(input.msg, 1500),
    full_chat_context: str(input.context, 6000)
  }, null, 2);

  return { system: system, user: user };
}

module.exports = {
  buildReply: buildReply,
  buildVision: buildVision,
  buildCoach: buildCoach,
  buildPickups: buildPickups,
  buildImprove: buildImprove,
  buildAnalyze: buildAnalyze
};
