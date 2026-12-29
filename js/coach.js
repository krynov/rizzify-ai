/* ============================================================
   RIZZIFY AI — AI Coach (Plugbot-style dating coach)
   ------------------------------------------------------------
   Local demo coach: expert rules (keyword matching + curated
   advice) so it works with zero backend. In LIVE mode the
   backend LLM coach (/api/coach) takes over automatically —
   this file is only the offline fallback.
   ============================================================ */

window.RizzCoach = (function () {
  'use strict';

  function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }

  var RULES = [
    {
      re: /(reply nahi|jawab nahi|seen kar|seen|ghost|ignore|not replying|no reply|left me on)/,
      answers: [
        'Patience, bro 😌 Chasing with message after message only kills the vibe. One light follow-up is enough ("you seem busy... everything okay?") — then go silent for 1-2 days. Waiting calmly makes you look strong, not desperate. If nothing comes after 2 days, move on quietly. That is not your failure.',
        'Being left on seen usually means she is busy or unsure what to say. Never send more than one follow-up. One light, funny line and then stop — your own life being busy is the biggest attraction. Silence + confidence beats double-texting every time 😎'
      ]
    },
    {
      re: /(first message|pehla message|opener|how to start|start karein|pehli baat|break the ice)/,
      answers: [
        'Never open with "hi" — it is the most boring start possible 🥱 Use the Pickup Studio (left menu): add a topic or her bio detail and get 3 sharp openers instantly. Formula: reference one specific thing from her profile + ask one easy question. Specific beats generic, every single time.'
      ]
    },
    {
      re: /(busy|masroof|always busy)/,
      answers: [
        'If she is busy, you be busy with your life too 😎 Stop asking "are you free?" daily. When she does reply, make it count. One short line works wonders: "Being busy is good — just take care of yourself 😌" Then get back to your work. Mystery and confidence are the attraction.'
      ]
    },
    {
      re: /(ajeeb|weird)/,
      answers: [
        'She called you weird? Relax — it is usually playful 😂 Answer with confidence: "Weird, not boring 😎 I am perfect for keeping you entertained." Or paste her message into the Generator with the Funny or Savage vibe and pick from 3 options. Just never get defensive.'
      ]
    },
    {
      re: /(good night|so jao|go to sleep|sona|raat)/,
      answers: [
        'End the night on a warm note: "Good night 😴 go to sleep — I\'ll start tomorrow with your messages ❤️" In the Generator, set Goal = "Say good night" for ready-made lines. And after good night, do not stretch the chat — tomorrow exists too 😌'
      ]
    },
    {
      re: /(photo|selfie|pic|comment)/,
      answers: [
        'For photo comments, skip "nice pic" — everyone says that. Notice one specific thing: her smile, her style, something in the background. Like: "The photo is nice... but your smile is nicer 😌" The Pickup Studio also has a Photo Compliment scenario with ready options.'
      ]
    },
    {
      re: /(naraz|gussa|sorry|apologize|make up|maafi|mad at)/,
      answers: [
        'When she is upset, step one: apologize sincerely, no excuses. Then give space — 2-3 hours later, one light funny line: "Forgiven? One chai is on you 😂" In the Generator, Goal = "Apologize / make up" gives ready lines. And remember: apologizing ten times lowers your value — once, sincerely, is enough.'
      ]
    },
    {
      re: /(mood off|sad|udaas|upset|dukhi|down)/,
      answers: [
        'When her mood is off, no flirting — listen first, then support. Lines like "tell me what happened, I\'m listening" work. Paste her message into the Generator with the Romantic or Smooth vibe for supportive replies. Showing up in hard moments is the biggest rizz there is 💜'
      ]
    },
    {
      re: /(number|date|meet up|call|move to whatsapp|instagram number)/,
      answers: [
        'Do not rush the number or the meeting — let the conversation mature first. Once talk is smooth and regular, try it casually: "Your messages are genuinely fun to read, we should continue properly 😌 if you are comfortable, share your Instagram?" If she says no, respect it completely and never push.'
      ]
    },
    {
      re: /(what should i|what to say|what to write|kya likhun|kya bolun|kya jawab|no idea what|stuck)/,
      answers: [
        'That is exactly what Rizzify is for 😄 Open the Reply Generator (left menu), paste her last message, pick a vibe — you get 3 ready replies. Paste the full chat too and the Interest Meter will show you exactly where the conversation stands.',
        'No need to overthink — copy her message into the Generator and choose your reply from the options. Just tweak it slightly in your own words so it sounds like you, not a script.'
      ]
    },
    {
      re: /(cringe|boring|friendzone|friend zone|treats me like a friend|only as a friend)/,
      answers: [
        'The cure for the friendzone: make the conversation lightly flirty and confident, stop being always available, and treat her as special (not everyone gets that version of you). But if she clearly wants only friendship, respect that boundary — forcing anything never works, and a good friendship is fine too 💜'
      ]
    }
  ];

  var DEFAULTS = [
    'Got the scene... the fastest answer will come from the Generator. Paste her last message there, pick a vibe, and you get 3 ready replies. Or tell me more: what exactly did she say, and what do you want to say back?',
    'It depends on context. Quick method: paste her last message into the Reply Generator — the AI will build replies around it, and the Interest Meter will show where things stand.',
    'My advice: reference something specific she said, show your personality, and ask one question to keep it moving. If you are stuck, the Generator gives you 3 ready options — one of them will fit.'
  ];

  var lastAnswer = '';
  function reply(text) {
    var t = (text || '').toLowerCase();
    for (var i = 0; i < RULES.length; i++) {
      if (RULES[i].re.test(t)) {
        var ans = pick(RULES[i].answers);
        if (ans === lastAnswer) ans = pick(RULES[i].answers);
        lastAnswer = ans;
        return ans;
      }
    }
    var d = pick(DEFAULTS);
    lastAnswer = d;
    return d;
  }

  return { reply: reply };
})();
