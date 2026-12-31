/* ============================================================
   Rizzify — Practice Mode Brain (simulated chat partner)
   ------------------------------------------------------------
   She replies like a real person would: compliment lands,
   desperation backfires, boredom kills the vibe. Her interest
   score moves with every message you send. Pick a persona:
   sweet / savage / busy / shy — each reacts differently.
   ============================================================ */

window.RizzPractice = (function () {
  'use strict';

  function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

  var PERSONAS = {
    sweet: {
      base: 46,
      greeting: ['hii 😊 finally, hi! how are you?', 'hey! good to see your message 🙂'],
      compliment: ["aww thank you 🥺 that's actually really sweet", "stoppp you're making me blush 😊"],
      joke: ['HAHA okay that got me 😂', "you're actually funny, not gonna lie 😭"],
      desperate: ["hey relax... i'm here, no need to panic 🙂", "easyy, i'm not going anywhere. breathe 😊"],
      question: ["i'm good, just relaxing... what about you?", "not much, just winding down 🙂 tell me about your day"],
      boring: ['just thinking... you tell me, what\'s up with you?', 'nothing much 🙂 make it interesting, tell me something fun'],
      boundary: ["thank you for understanding 🥺 you're sweet", 'okay... that was actually thoughtful 🙂'],
      fallback: ['{topic}? okay now i\'m curious, tell me more about that', "wait, {topic}?? that's actually interesting, go on"],
      askBack: ["okay now you — honestly, how's your day been?", 'tell me one fun thing from your day'],
      dry: ['hmm okay 🙂', 'acha... aur sunao?', "that's it? 🙂 tell me something real", 'okay 😌'],
      mods: { desperate: -4 }
    },
    savage: {
      base: 38,
      greeting: ["oh hi, took you long enough 😏", "hey... was starting to wonder if you'd ever message"],
      compliment: ['smooth... points for confidence 😏', 'flattery works on me, just so you know'],
      joke: ["okay that was funny... don't let it go to your head 😏", 'ha! finally something interesting'],
      desperate: ["whoa calm down 😂 i'm not your whole world... yet", 'desperate is not the vibe. relax a little'],
      question: ["surviving 😏 what about you, what's your excuse for messaging me?", "good. now your turn, impress me with something interesting"],
      boring: ["'what are you doing' — the classic. try harder 😏", 'boring... give me something worth replying to'],
      boundary: ['hmm. respectful. noted 😏', 'okay that was actually decent of you'],
      fallback: ['{topic}?? bold topic. i\'m listening 😏', 'okay {topic}... continue, this better be good'],
      askBack: ["your turn. say something actually interesting", "and? that's all you've got?"],
      dry: ["'k'? wow, riveting 😏", 'that all you got?', 'hmm. try again 😏', 'cool story. needs a plot 😏'],
      mods: { joke: 4, boring: -4, desperate: -2 }
    },
    busy: {
      base: 30,
      greeting: ["hey, sorry i'm a bit busy but hi 🙂", 'hi! juggling a few things rn but okay, tell me'],
      compliment: ['haha thanks, made my busy day lighter 🙂', 'okay that was cheesy but it worked 😌'],
      joke: ['haha okay that made me snort 😂', "fine, you're funny. noted."],
      desperate: ["i'm actually busy, not ignoring you on purpose. chill 🙂", "give me some space... i'll reply when free, promise"],
      question: ['just buried in work rn... what about you?', "busy day, but surviving. how's your side?"],
      boring: ["work stuff mostly. you tell me something interesting instead", "busy as usual. what's up on your side?"],
      boundary: ['thank you, appreciate it 🙂 back to work but talk soon', 'okay that actually means a lot, thank you'],
      fallback: ['{topic} — give me the short version, i\'m multitasking', 'hm {topic}... okay quick version?'],
      askBack: ['okay i have to jump back to work in a bit, tell me fast', "quick one — what's new with you?"],
      dry: ['k — busy rn', 'okay. text me something worth reading 🙂', 'hmm, in a meeting, make it quick'],
      mods: { boundary: 5, desperate: -6, question: 2 }
    },
    shy: {
      base: 42,
      greeting: ["hii... hi 🙂 sorry i'm a little shy", 'hey... okay hi 😊'],
      compliment: ["oh... thank you 🥺 i don't know what to say", "you're sweet... really"],
      joke: ['haha 😂 that was cute okay', "okay you made me laugh, that's unfair 😭"],
      desperate: ["oh... okay. that's a lot 🥺 can we slow down a bit?", 'um... i need a little space to think, okay?'],
      question: ["i'm okay... a little tired. what about you?", "just home, nothing exciting. tell me about your day?"],
      boring: ['just sitting here... um, tell me about yourself?', 'nothing much... what are you up to?'],
      boundary: ["thank you... that's kind 🙂", 'okay... thank you for understanding'],
      fallback: ['{topic}... oh that\'s nice, tell me more?', 'really? {topic} sounds fun... go on 🙂'],
      askBack: ["um... can i ask what you do? i mean, if that's okay", "what about you? if you don't mind me asking"],
      dry: ['oh... okay 🙂', 'hmm... i see', 'okay... 🙂'],
      mods: { compliment: 3, desperate: -7, joke: -2 }
    }
  };

  /* ---------- SPARRING MODES ----------
     Each mode warps her behaviour beyond the base persona:
     dry     — she answers like a dry-texter ("k", "lol", "hmm") unless
               your message is genuinely interesting (specific + sized right).
     delayed — replies land after a pause; double-texting costs interest.
     test    — she throws mild shit-tests; confident playful passes,
               neediness or over-explaining fails.
  */
  var MODES = ['normal', 'dry', 'delayed', 'test'];

  var DRY_TEXTS = ['k', 'lol', 'hmm', 'oh.', 'okay 😐', 'idk', 'maybe', 'sure'];
  var DRY_TICKS = ['hmm okay.', 'lol.', 'and?', 'cool i guess', 'hmm'];
  var TESTS = [
    "you say this to every girl or am i special? 😏",
    "you're probably this confident with everyone, right?",
    "why are you even texting me so much?",
    "you seem like the type who gets bored fast 😏",
    "is this some pickup line you found online?"
  ];
  var TEST_PASS = [
    'okay... that landed 😏 fair.',
    'hmm. good answer. continuing 😌',
    "i'll allow it 😏",
    'fine, you held your ground. i like that.'
  ];
  var TEST_FAIL = [
    'yea that was a test... and you kind of folded 😅',
    'hmm, you over-explained. just relax next time.',
    'you got a bit defensive there... it was only a question 😏'
  ];

  function isInterestingEnough(text) {
    var words = String(text || '').trim().split(/\s+/).filter(Boolean);
    if (words.length < 4 || words.length > 45) return false;
    if (classify(text) === 'boring' || classify(text) === 'desperate') return false;
    var specific = String(text || '').toLowerCase().match(/[a-z]{5,}/g) || [];
    return specific.length >= 2;
  }

  function isShitTestResponse(text, state) {
    var t = ' ' + String(text || '').toLowerCase() + ' ';
    var needy = /(sorry|please|i was just|dont be|matlab|no no|believe me|i swear|really im|sach mein)/.test(t);
    var overlong = String(text || '').split(/\s+/).filter(Boolean).length > 35;
    var playful = /(haha|lol|😂|😏|obviously|obv|kinda|maybe|proving|challenge|test pass|deal)/.test(t);
    var confident = String(text || '').trim().length > 0 && String(text || '').trim().length < 120 && !needy;
    return { pass: (playful && confident && !overlong) || (confident && !overlong && !needy), needy: needy, overlong: overlong };
  }

  function isDryUserMessage(text) {
    var t = String(text || '').trim();
    if (!t) return true;
    var words = t.split(/\s+/).filter(Boolean);
    if (words.length <= 2 && t.length <= 18) return true;
    if (/^\s*(k+|ok+|okay|hmm+|hm+|lol+|lmao|acha|achha|theek|thik|fine|idk|oh|ohh+|nice|cool|kasi ho|kya kar rahi|kya kr rahi|kia|kiya|nothing|nthg|pata nahi|dont know)\s*[.!?]*\s*$/i.test(t)) return true;
    return false;
  }

  var STOP = {};
  ('the and with that this what when your have just like about really your you are was were been does going tell something actually okay okayokay more then than them they into from tell about').split(' ').forEach(function (w) { STOP[w] = 1; });

  function topicOf(text) {
    var words = String(text || '').toLowerCase().match(/[a-z]{4,}/g) || [];
    var clean = words.filter(function (w) { return !STOP[w]; });
    return clean.length ? clean[clean.length - 1] : '';
  }

  function classify(text) {
    var t = ' ' + String(text || '').toLowerCase() + ' ';
    if (/(please|reply do|reply karo|online ho|seen kar|miss you so much|love you|i love you|dont leave|mat jao|need you|pyar karta|pyar karti)/.test(t)) return 'desperate';
    if (/(no problem|take your time|its okay|it's okay|all good|koi baat nahi|whenever you're free|whenever you are free)/.test(t)) return 'boundary';
    if (/(haha|lmao|😂|funny|joke)/.test(t)) return 'joke';
    if (/(you look|your smile|you are cute|you're cute|pretty|beautiful|looking good|achi lag|pyari|nice smile)/.test(t)) return 'compliment';
    if (/^\s*(hi+|hello|hey+|heyy|hii+|hy|salam|aoa)[\s!.]*$/.test(t)) return 'greeting';
    if (/(what are you doing|kya kar rahi|kya kr rahi|what's up|whats up)/.test(t)) return 'boring';
    if (t.indexOf('?') !== -1) return 'question';
    return 'fallback';
  }

  var BASE_DELTA = { greeting: 2, boring: -2, question: 6, compliment: 8, joke: 9, desperate: -10, boundary: 6, fallback: 4 };
  var FEEDBACK = {
    greeting: 'Simple start — add something specific next.',
    boring: 'Too generic. Reference something specific from her profile or chat.',
    question: 'Good — questions keep the conversation alive.',
    compliment: 'Specific compliments land well.',
    joke: 'Humor works — she laughed, keep that energy.',
    desperate: 'Too desperate. Relax — confidence is attractive.',
    boundary: 'Respecting space builds trust. Good move.',
    fallback: 'Decent — referencing her words keeps it personal.'
  };

  function stageOf(s) {
    if (s < 35) return 'Getting to know';
    if (s < 60) return 'Talking';
    if (s < 80) return 'Warming up';
    return 'Flirty zone';
  }

  function fill(tpl, topic) {
    return tpl.split('{topic}').join(topic || 'that');
  }

  function create(persona, name, mode) {
    var p = PERSONAS[persona] || PERSONAS.sweet;
    var m = MODES.indexOf(mode) !== -1 ? mode : 'normal';
    var greeting = m === 'dry' ? 'hi' : pick(p.greeting);
    return {
      persona: PERSONAS[persona] ? persona : 'sweet',
      mode: m,
      name: name || 'Sarah',
      interest: p.base,
      turn: 0,
      stage: stageOf(p.base),
      greeting: greeting,
      lastReply: greeting,
      pendingReply: null,
      lastUserAt: 0,
      awaiting: false,
      history: [{ from: 'her', text: greeting }]
    };
  }

  function reply(state, userText) {
    var p = PERSONAS[state.persona] || PERSONAS.sweet;
    var mode = state.mode || 'normal';
    var kind = classify(userText);
    var delta = BASE_DELTA[kind] || 0;
    var feedback = FEEDBACK[kind] || FEEDBACK.fallback;
    var text = '';
    if (p.mods && p.mods[kind]) delta += p.mods[kind];
    if (String(userText || '').split(/\s+/).filter(Boolean).length > 45) {
      delta -= 6;
      feedback += ' (Also: that message was very long — keep it light.)';
    }

    /* ---- DRY-TEXTER MODE ---- */
    if (mode === 'dry') {
      state.turn += 1;
      var interesting = isInterestingEnough(userText);
      delta = interesting ? 7 : (kind === 'desperate' ? -8 : -3);
      if (state.interest + delta >= 70) {
        /* she warms up once you clear the bar a few times */
        text = fill(pick(p[kind] && p[kind].length ? p[kind] : p.fallback), topicOf(userText));
      } else {
        text = pick(interesting ? DRY_TICKS : DRY_TEXTS);
      }
      feedback = interesting
        ? 'Specific + right length — even a dry-texter has material to work with now.'
        : 'Dry-texter mode: she needs something specific and sized right. Vague messages get "k".';
      state.interest = clamp(Math.round(state.interest + delta), 5, 95);
      state.stage = stageOf(state.interest);
      state.lastReply = text;
      return { reply: text, delta: delta, feedback: feedback, interest: state.interest, stage: state.stage, kind: kind };
    }

    /* ---- SHIT-TEST MODE ---- */
    if (mode === 'test' && state.turn > 0 && state.turn % 3 === 1 && !state.testActive) {
      /* every third turn she throws a test instead of a normal reply */
      state.testActive = true;
      state.turn += 1;
      state.interest = clamp(Math.round(state.interest - 1), 5, 95);
      state.stage = stageOf(state.interest);
      state.lastReply = pick(TESTS);
      return { reply: state.lastReply, delta: -1, feedback: 'Shit-test incoming. Stay playful and unbothered — do NOT over-explain or apologise.', interest: state.interest, stage: state.stage, kind: 'test' };
    }
    if (mode === 'test' && state.testActive) {
      state.testActive = false;
      var verdict = isShitTestResponse(userText, state);
      delta = verdict.pass ? 7 : -7;
      state.turn += 1;
      state.interest = clamp(Math.round(state.interest + delta), 5, 95);
      state.stage = stageOf(state.interest);
      text = verdict.pass ? pick(TEST_PASS) : pick(TEST_FAIL);
      feedback = verdict.pass
        ? 'Test passed — playful, unbothered, right size. That is what raises her interest.'
        : 'Test failed' + (verdict.needy ? ' — neediness read instantly.' : verdict.overlong ? ' — you over-explained.' : '. Stay light and confident.');
      state.lastReply = text;
      return { reply: text, delta: delta, feedback: feedback, interest: state.interest, stage: state.stage, kind: 'test' };
    }

    state.turn += 1;
    state.interest = clamp(Math.round(state.interest + delta), 5, 95);
    state.stage = stageOf(state.interest);

    var topic = topicOf(userText);
    var dryMode = kind === 'fallback' && (isDryUserMessage(userText) || !topic);
    var bank;
    if (dryMode) {
      bank = p.dry && p.dry.length ? p.dry : p.fallback;
    } else {
      bank = p.banks && p.banks[kind] ? p.banks[kind] : p[kind];
      if (!bank || !bank.length) bank = p.fallback;
    }
    var text = dryMode ? pick(bank) : fill(pick(bank), topic);
    var guard = 0;
    while (text === state.lastReply && guard < 3) { text = fill(pick(bank), topic); guard++; }
    state.lastReply = text;
    if (kind === 'question' && state.interest >= 55) text += ' ' + pick(p.askBack);

    var feedback = dryMode
      ? 'Dry message, dry reply — give her something specific to bite on.'
      : (FEEDBACK[kind] || FEEDBACK.fallback);
    if (String(userText || '').split(/\s+/).filter(Boolean).length > 45) {
      feedback += ' (Also: that message was very long — keep it light.)';
    }

    return { reply: text, delta: delta, feedback: feedback, interest: state.interest, stage: state.stage, kind: kind };
  }

  /* Delayed mode: user double-texted while her reply is pending. */
  function doubleText(state) {
    if ((state.mode || 'normal') !== 'delayed') return null;
    state.doubleCount = (state.doubleCount || 0) + 1;
    var delta = state.doubleCount === 1 ? -3 : -6;
    state.interest = clamp(Math.round(state.interest + delta), 5, 95);
    state.stage = stageOf(state.interest);
    return {
      delta: delta,
      feedback: state.doubleCount === 1
        ? 'Delayed mode: she has not replied yet — double-texting already costs patience points.'
        : 'Delayed mode: second double-text. Chase kills the tension — wait it out.'
    };
  }

  function modeOf(mode) { return MODES.indexOf(mode) !== -1 ? mode : 'normal'; }

  /* ---------- AVATAR + VOICE PERSONA MAP ----------
     Each persona gets a distinct look (CSS hooks off data-persona),
     a distinct idle mood, and its own TTS tuning (pitch/rate). */
  var VISUALS = {
    sweet: {
      mood: 'happy',
      label: 'Sweet · warm · genuinely curious',
      likes: 'specific compliments, steady effort, good questions',
      hates: 'neediness and one-word openers',
      voice: { pitch: 1.35, rate: 1.02 }
    },
    savage: {
      mood: 'sarcastic',
      label: 'Savage · teasing · high standards',
      likes: 'wit, confidence, playful pushback',
      hates: 'boring texts and over-explaining',
      voice: { pitch: 1.12, rate: 1.08 }
    },
    busy: {
      mood: 'thinking',
      label: 'Busy · short replies · respects effort',
      likes: 'short, interesting messages',
      hates: 'spam and double-texting',
      voice: { pitch: 1.22, rate: 1.12 }
    },
    shy: {
      mood: 'shy',
      label: 'Shy · soft · slow to open up',
      likes: 'gentle patience and warmth',
      hates: 'intensity and pressure',
      voice: { pitch: 1.42, rate: 0.94 }
    }
  };

  /* Which micro-expression should the avatar show for this outcome? */
  function moodForDelta(delta, kind, persona) {
    if (kind === 'test') return (delta >= 0) ? 'impressed' : 'sarcastic';
    if (delta >= 5) return 'impressed';
    if (delta >= 2) return 'happy';
    if (delta <= -5) return 'annoyed';
    if (delta < 0) return 'sarcastic';
    return persona === 'busy' ? 'thinking' : 'happy';
  }

  /* WhatsApp-realistic typing delay: 1.5s-3s based on reply length. */
  function typingDelayMs(replyText, mode) {
    var len = String(replyText || '').length;
    var ms = 1500 + len * 14;
    if ((mode || 'normal') === 'delayed') ms += 700;
    return Math.max(1500, Math.min(3000, ms));
  }

  /* ---------- LIVE STAGE settle mapping ----------
     After she finishes speaking, the reaction stage settles here based
     on the message outcome and her current interest. Pure function so
     the state machine in app.js stays dumb and testable. */
  function stageStateFor(delta, kind, interest) {
    var d = typeof delta === 'number' ? delta : 0;
    var score = typeof interest === 'number' ? interest : 50;
    if (kind === 'test') return 'smirk';
    if (d < 0 || score < 30) return 'annoyed';
    if (kind === 'joke') return 'smirk';
    if (d >= 4 || score >= 70) return 'smile';
    return 'smile';
  }

  return {
    create: create, reply: reply, stageOf: stageOf, doubleText: doubleText, modeOf: modeOf,
    MODES: MODES, VISUALS: VISUALS, visuals: VISUALS, moodForDelta: moodForDelta,
    typingDelayMs: typingDelayMs, classify: classify, isDryUserMessage: isDryUserMessage,
    stageStateFor: stageStateFor
  };
})();
