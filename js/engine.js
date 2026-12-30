/* ============================================================
   RIZZIFY AI — Rizz Engine (v2.0)
   ------------------------------------------------------------
   Ye file saaray "dimagh" wale kaam karti hai:
   1. detectIntent()      — uska message kis type ka hai?
   2. generateReplies()   — Reply Generator ke 3 replies
   3. analyzeInterest()   — Interest Meter (0-100 score + signals)
   4. generatePickups()   — Pickup Line Studio (openers)
   5. improveReply()      — Reply Improver (draft behtar banao)

   NOTE: Abhi engine rule/template based hai taake bina server
   ke bhi chal jaye. Phase 2 mein yehi functions backend AI API
   ko call karenge (screenshot vision + LLM) — UI nahi badlega.
   ============================================================ */

window.RizzEngine = (function () {
  'use strict';

  /* ---------- choti helpers ---------- */
  function shuffle(a) {
    var x = a.slice();
    for (var i = x.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = x[i]; x[i] = x[j]; x[j] = t;
    }
    return x;
  }
  function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
  function unique(arr) { return Array.from(new Set(arr)); }

  function fillLine(line, vars) {
    var out = line;
    Object.keys(vars || {}).forEach(function (k) {
      out = out.split('{' + k + '}').join(vars[k] != null ? vars[k] : '');
    });
    return out;
  }

  function snippetOf(msg) {
    var s = (msg || '').trim().replace(/\s+/g, ' ').split(' ').slice(0, 6).join(' ');
    if (s.length > 60) s = s.slice(0, 60) + '...';
    return s;
  }

  /* Bio ki pehli meaningful line nikalna (opener personal karne ke liye) */
  function extractDetail(bio) {
    if (!bio) return '';
    var lines = bio.split('\n').map(function (s) { return s.trim(); })
      .filter(function (s) { return s.length > 2; });
    var d = lines.length ? lines[0] : bio.trim();
    d = d.replace(/\s+/g, ' ');
    if (d.length > 48) d = d.slice(0, 48) + '...';
    return d;
  }

  /* ---------- 1) INTENT DETECTION ---------- */
  function detectIntent(text) {
    var t = ' ' + (text || '').toLowerCase() + ' ';
    if (/(good night|so jao|sonay|raat ko|neend|gn\b)/.test(t)) return 'night';
    if (/(good morning|subah bakhair)/.test(t)) return 'morning';
    if (/(sorry|maaf|naraz|gussa|baat nahi karni|block)/.test(t)) return 'sorry';
    if (/(sad|udaas|udass|pareshan|dukhi|tired|thak gayi|bore|rona|mood off|akeli)/.test(t)) return 'sad';
    if (/(busy|masroof|office|kaam mein|study|parh rahi|project|exam)/.test(t)) return 'busy';
    if (/(photo|selfie|pic |picture|kaisi lag|kesi lag|kesii lag|lag rahi ho|pretty|beautiful|cute lag|sundar)/.test(t)) return 'compliment';
    if (/(miss|yaad aa)/.test(t)) return 'miss';
    if (/^\s*(hi+|hello|hey+|heyy|hii+|hy|salam|aoa|assalam[^\s]*)\s*[!.]*\s*$/.test(t)) return 'greeting';
    if (/(kaise ho|kesy ho|kese ho|kya haal|how are you|kya kar rahi|kya kr rahi|khana khaya)/.test(t)) return 'greeting';
    return 'default';
  }

  /* Spicy slider ke hisaab se vibe adjust karna:
     1-2 = naram (savage -> smooth), 5 = danger (smooth -> flirty) */
  function effectiveVibe(vibe, spicy) {
    if (spicy <= 2) {
      if (vibe === 'savage') return 'smooth';
      if (vibe === 'flirty') return 'romantic';
      return vibe;
    }
    if (spicy >= 5) {
      if (vibe === 'smooth') return 'flirty';
      if (vibe === 'romantic') return 'flirty';
      if (vibe === 'funny') return 'savage';
      return vibe;
    }
    return vibe;
  }

  /* ---------- 2) REPLY GENERATOR ---------- */
  function generateReplies(opts) {
    var msg = (opts.msg || '').trim();
    var vibe = effectiveVibe(opts.vibe || 'smooth', opts.spicy || 3);
    var lang = opts.lang === 'english' ? 'english' : (opts.lang === 'mix' ? 'mix' : 'roman');
    var intent = opts.goal && opts.goal !== 'auto' ? opts.goal : detectIntent(msg);

    var vars = {
      snippet: snippetOf(msg),
      msg: msg.slice(0, 80),
      name: opts.name || '',
      detail: extractDetail(opts.bio || '')
    };

    var lines = [];

    /* Bio wali personal line sirf greeting/default mein sab se pehle
       (Plug AI ki bio trick) — sad/sorry/night mein pehle waqai ka jawab aaye ga */
    if (vars.detail && (intent === 'greeting' || intent === 'default')) {
      lines.push(opts.lang === 'english'
        ? fillLine('"' + vars.detail + '" — reading that, I felt our vibe might match. Talk?', vars)
        : fillLine('"' + vars.detail + '" — ye parh ke laga humari vibe match karegi 😌 baat karein?', vars));
    }

    /* Intent-specific replies (sab se relevant) */
    var pool = [];
    if (opts.lang !== 'english' && typeof INTENT_SPECIFIC !== 'undefined' && INTENT_SPECIFIC[intent] && INTENT_SPECIFIC[intent][vibe]) {
      pool = INTENT_SPECIFIC[intent][vibe].slice();
    } else if (opts.lang !== 'english' && typeof INTENT_BASE !== 'undefined' && INTENT_BASE[intent]) {
      pool = INTENT_BASE[intent].map(function (l) { return l + (INTENT_EMOJI[vibe] || ''); });
    }
    lines = lines.concat(pool);

    /* Generic vibe bank se baaki lines. Mix = roman base + english blend,
       taake english / roman / mix teeno alag feel dein. */
    var bankLang = (lang === 'english') ? 'english' : 'roman';
    var generic = shuffle((typeof LINES !== 'undefined' && LINES[vibe] && LINES[vibe][bankLang]) ? LINES[vibe][bankLang] : []);
    if (lang === 'mix' && typeof LINES !== 'undefined' && LINES[vibe] && LINES[vibe].english) {
      generic = shuffle(generic.concat(LINES[vibe].english.slice(0, 3)));
    }
    lines = lines.concat(generic);

    var filled = lines.map(function (l) { return fillLine(l, vars); });
    filled = filled.map(function (l) {
      return l.replace(/\s+/g, ' ').replace(' ,', ',').trim();
    });
    var candidates = unique(filled);

    /* Skip lines already shown recently (no repeats) */
    if (opts.exclude && opts.exclude.length) {
      var freshOnes = candidates.filter(function (t) { return opts.exclude.indexOf(t) === -1; });
      if (freshOnes.length >= 3) candidates = freshOnes;
    }

    /* Weave a keyword from the real chat into the replies */
    var keyword = extractChatKeywords(((opts.context || '') + ' ' + msg));
    if (keyword && (intent === 'greeting' || intent === 'default' || intent === 'question')) {
      var kwLine = fillLine(pick([
        'okay random thought — {keyword} came to mind and I had to ask, what is your take on it?',
        'wait, {keyword}?? now that is interesting. tell me more about that side of you',
        'speaking of {keyword} — you seem like someone who has opinions on that, go on'
      ]), { keyword: keyword });
      if (candidates.indexOf(kwLine) === -1) candidates.splice(Math.min(1, candidates.length), 0, kwLine);
    }

    /* Length preference: strongest stays first, then pick by length */
    var first = candidates[0] || '';
    var rest = candidates.slice(1);
    function wc(s) { return s.split(/\s+/).filter(Boolean).length; }
    if (opts.length === 'short') rest = rest.slice().sort(function (a, b) { return wc(a) - wc(b); });
    else if (opts.length === 'detailed') rest = rest.slice().sort(function (a, b) { return wc(b) - wc(a); });
    var chosen = unique([first].concat(rest)).slice(0, 3);

    /* Tag each reply with why it works */
    return chosen.map(function (text) {
      var low = text.toLowerCase();
      var tag = 'Keeps it flowing';
      if (text.indexOf('?') !== -1) tag = 'Opens a question';
      else if (/(cute|pretty|beautiful|smile|pyari|achi)/.test(low)) tag = 'Specific compliment';
      else if (/(😂|haha|funny)/.test(low)) tag = 'Lightens the mood';
      else if (wc(text) <= 7) tag = 'Short and sharp';
      if (keyword && text.toLowerCase().indexOf(keyword) !== -1) tag = 'Uses your chat topic';
      return { text: text, meta: tag };
    });
  }

  /* ---------- 3) INTEREST METER ---------- */
  function sentimentOf(msg) {
    var text = String(msg || '');
    var lower = text.toLowerCase();
    var score = 50;
    var emojiCount = 0;
    '❤️😍😂😊😏🔥🥰😘😭🙈'.split('').forEach(function (ch) { emojiCount += text.split(ch).length - 1; });
    score += Math.min(16, emojiCount * 4);
    if (text.indexOf('?') !== -1) score += 8;
    if (/(haha|😂|lmao)/.test(lower)) score += 10;
    if (/(love|miss|yaad|jaan|cutie|❤️|😍|sweet)/.test(lower)) score += 12;
    var words = text.trim() ? text.trim().split(/\s+/).length : 0;
    if (words > 0 && words <= 2) score -= 18;
    if (/^\s*(hmm+|ok|okay|acha|theek hai|fine|k)\s*[!.]*\s*$/i.test(text)) score -= 10;
    if (/(busy|masroof|baad mein|later)/.test(lower)) score -= 5;
    return Math.max(5, Math.min(97, score));
  }

  function computeTrajectory(text, finalScore) {
    var lines = String(text || '').split('\n').map(function (s) { return s.trim(); }).filter(Boolean);
    if (!lines.length) return [];
    var score = 38, traj = [38];
    lines.forEach(function (line) {
      var delta = Math.round((sentimentOf(line) - 50) / 6);
      delta = Math.max(-8, Math.min(8, delta));
      score = Math.max(5, Math.min(97, score + delta));
      traj.push(score);
    });
    if (finalScore != null && traj.length > 1) {
      var diff = finalScore - traj[traj.length - 1];
      traj = traj.map(function (v, i) {
        return Math.max(5, Math.min(97, Math.round(v + diff * (i / (traj.length - 1)))));
      });
    }
    return traj;
  }

  var STOPWORDS = {};
  ('the and with that this what when your have just like about really yours ours mine hers from were was been does going then than them they into more some any okay please thanks thank hello hii hey much').split(' ').forEach(function (w) { STOPWORDS[w] = 1; });
  var ROMAN_WORDS = {};
  ('ka ki ke hai ho hain tum mujhe mera meri mere nahi boht acha theek abhi phir mein aur yeh woh kaisi kaisa raha rahi yaar bhai').split(' ').forEach(function (w) { ROMAN_WORDS[w] = 1; });

  function extractChatKeywords(text) {
    var words = String(text || '').toLowerCase().match(/[a-z]{4,}/g) || [];
    var freq = {}, best = '', bestCount = 0;
    words.forEach(function (w) {
      if (STOPWORDS[w] || ROMAN_WORDS[w]) return;
      freq[w] = (freq[w] || 0) + 1;
      if (freq[w] > bestCount) { bestCount = freq[w]; best = w; }
    });
    return best;
  }

  function analyzeStyle(text) {
    var lines = String(text || '').split('\n').map(function (s) { return s.trim(); }).filter(Boolean);
    var all = lines.join(' ');
    var words = all.toLowerCase().match(/[a-z]+/g) || [];
    var total = words.length || 1;
    var avgLen = lines.length ? Math.round((total / lines.length) * 10) / 10 : 0;
    var qLines = lines.filter(function (l) { return l.indexOf('?') !== -1; }).length;
    var questionRate = lines.length ? Math.round((qLines / lines.length) * 100) : 0;
    var emojiLines = 0;
    var emojiChars = '❤️😍😂😊😏🔥🥰😘😭🙈😅🤣'.split('');
    lines.forEach(function (l) {
      if (emojiChars.some(function (ch) { return l.indexOf(ch) !== -1; })) emojiLines++;
    });
    var emojiRate = lines.length ? Math.round((emojiLines / lines.length) * 100) : 0;
    var romanHits = words.filter(function (w) { return ROMAN_WORDS[w]; }).length;
    var romanShare = Math.round((romanHits / total) * 100);
    var styleLabel = romanShare >= 25 ? 'Mostly Roman Urdu' : (romanShare >= 8 ? 'Mix — Roman + English' : 'Mostly English');
    var freq = {};
    words.forEach(function (w) { if (w.length >= 4 && !STOPWORDS[w] && !ROMAN_WORDS[w]) freq[w] = (freq[w] || 0) + 1; });
    var topWords = Object.keys(freq).sort(function (a, b) { return freq[b] - freq[a]; }).slice(0, 6);
    return {
      avgLen: avgLen,
      questionRate: questionRate,
      emojiRate: emojiRate,
      styleLabel: styleLabel,
      topWords: topWords,
      suggestedLength: avgLen <= 7 ? 'short' : (avgLen >= 16 ? 'detailed' : 'balanced')
    };
  }

  function analyzeChat(raw) {
    var lines = String(raw || '').split('\n').map(function (s) { return s.trim(); }).filter(Boolean);
    var msgs = [];
    var nextIsHer = true;
    lines.forEach(function (line) {
      var low = line.toLowerCase();
      var youMatch = low.match(/^(me|you|i|mine)\s*[:\-]\s*/);
      var herMatch = low.match(/^(her|she|girl|partner|them)\s*[:\-]\s*/);
      var who, rest;
      if (youMatch) { who = 'you'; rest = line.slice(youMatch[0].length); }
      else if (herMatch) { who = 'her'; rest = line.slice(herMatch[0].length); }
      else { who = nextIsHer ? 'her' : 'you'; rest = line; }
      rest = String(rest || '').trim();
      if (rest) {
        msgs.push({ who: who, text: rest });
        nextIsHer = who === 'you';
      }
    });

    function wordsOf(t) { return t.trim() ? t.trim().split(/\s+/).length : 0; }
    function avgOf(arr) {
      if (!arr.length) return 0;
      var w = arr.reduce(function (a, m) { return a + wordsOf(m.text); }, 0);
      return Math.round((w / arr.length) * 10) / 10;
    }
    function qRate(arr) {
      if (!arr.length) return 0;
      return Math.round((arr.filter(function (m) { return m.text.indexOf('?') !== -1; }).length / arr.length) * 100);
    }

    var youMsgs = msgs.filter(function (m) { return m.who === 'you'; });
    var herMsgs = msgs.filter(function (m) { return m.who === 'her'; });
    var yourWords = youMsgs.reduce(function (a, m) { return a + wordsOf(m.text); }, 0);
    var herWords = herMsgs.reduce(function (a, m) { return a + wordsOf(m.text); }, 0);
    var totalWords = yourWords + herWords;
    var effortYou = totalWords ? Math.round((yourWords / totalWords) * 100) : 50;
    var effortHer = totalWords ? 100 - effortYou : 50;

    var doubleTextYou = 0, run = 0;
    msgs.forEach(function (m) {
      if (m.who === 'you') { run++; if (run > 1) doubleTextYou++; }
      else run = 0;
    });

    var timeline = herMsgs.map(function (m) { return { text: m.text.slice(0, 90), score: sentimentOf(m.text) }; });
    var herAvgSentiment = timeline.length
      ? Math.round(timeline.reduce(function (a, t) { return a + t.score; }, 0) / timeline.length)
      : 50;

    var verdict, summary;
    if (msgs.length < 4) {
      verdict = 'Not enough chat yet';
      summary = 'Paste a longer conversation (at least 4-6 messages each) for a reliable breakdown.';
    } else if (effortYou >= 65) {
      verdict = 'You are carrying this conversation';
      summary = 'Your messages are ' + effortYou + '% of the words. Pull back a little — let her ask, reply and invest too. Space builds curiosity.';
    } else if (effortHer >= 65) {
      verdict = 'She is carrying — match her energy';
      summary = 'She writes ' + effortHer + '% of the words but you reply short. Give longer, more personal answers and ask her things back.';
    } else if (herAvgSentiment >= 50) {
      verdict = 'Healthy, balanced vibe';
      summary = 'Effort is balanced and her replies score well (' + herAvgSentiment + '/100 average mood). Keep it natural — do not overplay it.';
    } else {
      verdict = 'Conversation needs a spark';
      summary = 'Effort is even but her mood avg is only ' + herAvgSentiment + '/100. Add specifics: reference her words, ask better questions, drop one light joke.';
    }
    if (doubleTextYou >= 3) {
      summary += ' You also double-texted ' + doubleTextYou + ' times — one message at a time creates more tension.';
    }

    return {
      verdict: verdict,
      summary: summary,
      effortYou: effortYou,
      effortHer: effortHer,
      yourAvg: avgOf(youMsgs),
      herAvg: avgOf(herMsgs),
      yourQuestions: qRate(youMsgs),
      herQuestions: qRate(herMsgs),
      doubleTextYou: doubleTextYou,
      yourCount: youMsgs.length,
      herCount: herMsgs.length,
      timeline: timeline
    };
  }

  function analyzeInterest(raw) {
    var text = (raw || '').trim();
    var lower = text.toLowerCase();
    var words = text ? text.split(/\s+/).filter(Boolean).length : 0;
    var score = 38;
    var signals = [];

    var emojiChars = '❤️😍😂😊😏🔥🥰😘😭🙈'.split('');
    var emojiCount = 0;
    emojiChars.forEach(function (ch) { emojiCount += text.split(ch).length - 1; });

    function bump(points, msg) {
      score += points;
      if (msg) signals.push(msg);
    }

    if (emojiCount >= 3) bump(12, 'She is using emojis — she feels comfortable 😊');
    else if (emojiCount >= 1) bump(6, 'Emoji in her message — the chat is in friendly mode.');
    if (text.indexOf('?') !== -1) bump(10, 'She asked a question — asking questions is a strong interest signal ❓');
    if (words >= 8) bump(10, 'Long replies are coming in — she is not bored.');
    else if (words > 0 && words <= 2) bump(-12, 'Very short replies — her attention seems elsewhere.');
    if (/(^|\s)(hmm+|ok|okay|acha|theek hai|huh)(\s|$)/.test(lower) && words <= 5) bump(-10, '"hmm / ok" dry replies — mood or interest seems low.');
    if (/\btum\b/.test(lower)) bump(6, 'She is talking about you — the chat is getting personal.');
    if (/(haha|hahaha|😂)/.test(lower)) bump(8, 'She is laughing — laughter is the first step of flirting 😂');
    if (/(miss|yaad)/.test(lower)) bump(12, 'She mentioned missing you — a clear positive sign ❤️');
    if (/(busy|baad mein|phone|kamaal?\s*busy)/.test(lower)) bump(-6, 'She mentioned being busy — give her space, do not chase.');
    if (/(jaan|cutie|love|pyar|❤️|😍)/.test(lower)) bump(10, 'Affectionate words are being used — warm zone 🔥');
    if (/(kyun|kab|kahan|kaise|kaisa|kya kar)/.test(lower)) bump(6, 'She is curious about you — the conversation is moving forward.');
    if (/(naraz|gussa|baat nahi karni)/.test(lower)) bump(-18, 'Signs of annoyance — apologize or give space first, flirting later.');

    score = Math.max(4, Math.min(97, Math.round(score)));

    var stage, advice;
    if (score < 35) {
      stage = '👤 Getting to Know';
      advice = 'Things are still formal. Be friendly and funny first — no flirting yet. Ask questions so she opens up.';
    } else if (score < 60) {
      stage = '💬 Conversation Flowing';
      advice = 'The conversation is moving in the right direction. Reference what she said and keep it going.';
    } else if (score < 80) {
      stage = '🔥 Warming Up';
      advice = 'Interest is building! Add a light smooth/flirty touch — respectfully. Keep roasts light, make her laugh more.';
    } else {
      stage = '😏 Flirty Zone';
      advice = 'The zone is set 😎 Do not get overconfident. Keep it natural, and her comfort always comes first.';
    }

    if (!signals.length) signals.push('Short chat — paste more context for a more accurate meter.');
    return { score: score, stage: stage, advice: advice, signals: signals.slice(0, 4), trajectory: computeTrajectory(text, score) };
  }

  /* ---------- 4) PICKUP LINE STUDIO ---------- */
  var PICKUP_TEMPLATES = {
    instagram: [
      'Heyy 😌 suna hai tumhe {topic} pasand hai... sahi suna kya mein ne?',
      'Profile to achi hai 😎 par batao, {topic} ke bare mein tumhara kya scene hai?',
      '{detail} — ye parh ke laga humari vibe match karegi. Baat karein?',
      'Scroll kar raha tha, ruk gaya tum par. {topic} wali baat pakki hai?',
      'Tumhari post dekh ke ek sawal yaad aya... {topic} ka sach kya hai?'
    ],
    tiktok: [
      'Ye comment karna zaroori tha 😂 {topic} aur main ek hi page par lagte hain.',
      'Live mein sab boring baatein kar rahe hain... tum {topic} par kya kehti ho?',
      'Is video ke baad bas tumse baat karni thi. {topic} ka scene batao zara 😌',
      'Tumhari vibe video se zyada interesting lag rahi hai 😎 {topic} sach mein pasand hai kya?'
    ],
    first: [
      'Heyy, tumhari profile dekh ke laga humari vibe match karegi. {topic} pasand hai tumhe?',
      'Pehla message sochna mushkil hota hai... chalo seedha poochta hoon, {topic} kaisi lagti hai tumhe?',
      'Hi 😌 main normally message nahi karta, par {detail} dekh ke ruk gaya. Baat karein?',
      'Suno, tumhari profile ne mujhe rukne par majboor kiya. {topic} par tumhara kya khayal hai?'
    ],
    compliment: [
      'Photo to achi hai... par tumhari smile us se zyada achi hai 😌',
      'Ek compliment dun? Tumhari photos mein natural wali baat sab se achi hai.',
      'Camera ko credit dena banta hai... par tum asal mein zyada achi ho 😎',
      'Ye photo dekh ke ruk gaya main. Itni pyari smile kahaan se lati ho?'
    ],
    funny: [
      'Tumhe dekh ke laga {topic} wali baat par humari dosti pakki ho sakti hai 😂',
      'Ek sawal hai... {topic} ke chakkar mein kitni baar late hue ho? Sach batao 😭',
      'Tumhari profile dekh ke laga tum bhi meri tarah {topic} ke deewane ho 😂',
      'Baat start karna mushkil tha, to socha funny tareeqa hi sahi... {topic}, deal?'
    ],
    special: [
      'Aaj ka din boht khaas hai, aur tumhe wish kiye baghair din complete nahi hota 😌 enjoy karo!',
      'Special day par special insaan ko wish to banta hai 🎉 boht sari duayein tumhare liye!',
      'Aaj sirf ek baat kehni hai... tum jaisi logon ki wajah se din khaas banta hai. Happy wala din! 🎂',
      'Wish to late ho sakti hai, par dil se aati hai. Aaj ka din tumhara hai, enjoy karo! ✨'
    ]
  };

  var ENGLISH_PICKUPS = [
    'Hey, I had to say hi 😌 tell me about {topic} — I am genuinely curious.',
    'Your profile made me stop scrolling. What is the story with {topic}?',
    'Okay quick question... {topic} fan or just pretending? Be honest 😏',
    'I usually do not start conversations like this, but here we are. Hi 😌'
  ];

  function generatePickups(opts) {
    var scenario = opts.scenario || 'instagram';
    var topic = (opts.topic || '').trim() || 'baatein karna';
    var detail = extractDetail(opts.bio || '') || topic;
    var vars = { topic: topic, detail: detail };

    var bank;
    if (opts.lang === 'english') bank = ENGLISH_PICKUPS.slice();
    else bank = (PICKUP_TEMPLATES[scenario] || PICKUP_TEMPLATES.instagram).slice();
    if (opts.lang === 'mix') bank = bank.concat(ENGLISH_PICKUPS.slice(0, 2));

    return shuffle(bank).map(function (l) { return fillLine(l, vars); }).slice(0, 3);
  }

  /* ---------- THREAD STATE & ARC TRACKING ----------
     Reads the whole pasted chat + her last message and classifies
     where the conversation actually is, so replies fit the moment:
     opener / banter / recovery / dry_reply / close. Also mines
     callback material (distinctive words from HER earlier bubbles)
     so the AI can reference shared history instead of replying flat. */
  var DRY_RE = /^\s*(k+|ok+|okay|hmm+|hm+|lol+|lmao|fine|acha|achha|theek|thik|idk|whatever|jk|oh|ohh+|nice|cool)[\s!.]*$/i;
  var RECOVERY_RE = /\b(sorry|ghalti|ghalati|maaf|naraz|gussa|angry|my fault|my bad|mesed up|messed up)\b/i;
  var CLOSE_RE = /\b(ghoomne|ghumne|cafe|coffee|milte|milne|meet|meetup|date|plan|plans|chalen|chalte|free ho|weekend|friday|saturday)\b/i;

  function detectThreadState(chatText, lastMsg) {
    var chat = String(chatText || '');
    var last = String(lastMsg || '').trim();
    if (!chat.trim() && !last) {
      return { stage: 'opener', callbacks: [], note: 'No conversation yet — this is the first message.' };
    }

    var bubbles = chat.split(/\n+/).map(function (l) { return l.trim(); }).filter(Boolean);
    var herBubbles = bubbles.filter(function (l) { return /^(her|she)\s*:/i.test(l); });
    var meBubbles = bubbles.filter(function (l) { return /^me\s*:/i.test(l); });

    /* Callbacks: distinctive words from her earlier bubbles (not the last line) */
    var earlier = herBubbles.slice(0, Math.max(0, herBubbles.length - 1)).join(' ').toLowerCase();
    var stop = {};
    ('the a an and with that this what when where your you her she for have has just like about really from they them was were will would can could our are is am been very much more some there here dont dont didnt cant cant know think kya hai ho hoga hogi karti karo kar rahi tha thi na nahi acha achha matlab basically actually').split(' ').forEach(function (w) { stop[w] = 1; });
    var words = (earlier.match(/[a-z]{4,}/g) || []).filter(function (w) { return !stop[w]; });
    var freq = {};
    words.forEach(function (w) { freq[w] = (freq[w] || 0) + 1; });
    var callbacks = Object.keys(freq).sort(function (a, b) { return freq[b] - freq[a]; }).slice(0, 3);

    /* Stage classification */
    var lastIsDry = last && DRY_RE.test(last);
    if (lastIsDry) return { stage: 'dry_reply', callbacks: callbacks, note: 'Her last reply is dry — rescue the thread with a pattern break, not another question.' };
    if (RECOVERY_RE.test(chat) && meBubbles.length && RECOVERY_RE.test(meBubbles[meBubbles.length - 1])) {
      return { stage: 'recovery', callbacks: callbacks, note: 'You apologised or she pulled back — rebuild lightly, zero pressure.' };
    }
    if (CLOSE_RE.test(chat) && CLOSE_RE.test(last || chat)) {
      return { stage: 'close', callbacks: callbacks, note: 'Plans are on the table — lock the detail (day, place, time) with confidence.' };
    }
    if (!herBubbles.length && !last) return { stage: 'opener', callbacks: [], note: 'First message territory.' };
    return { stage: 'banter', callbacks: callbacks, note: 'Back-and-forth is live — keep the tease and momentum going.' };
  }

  /* ---------- 5) REPLY IMPROVER ---------- */
  function improveReply(opts) {
    var draft = (opts.draft || '').trim();
    var vibe = opts.vibe || 'smooth';
    if (!draft) return [];

    var cleaned = draft
      .replace(/\b(actually|basically|matlab|umm+|uhm+|like)\b/gi, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    cleaned = cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
    if (!/[.!?]$/.test(cleaned)) cleaned += '.';

    var intent = detectIntent(draft);
    var out = [];

    /* Style version: greeting/sorry/compliment ho to ready templates se */
    var specific = (opts.lang !== 'english' && typeof INTENT_SPECIFIC !== 'undefined' && INTENT_SPECIFIC[intent] && INTENT_SPECIFIC[intent][vibe]) || null;
    if (specific) {
      out.push({ label: 'Vibe Version', text: pick(specific) });
    } else {
      var suffix = INTENT_EMOJI[vibe] || ' 😌';
      var addQ = ''; if (cleaned.indexOf('?') === -1) addQ = (opts.lang === 'english') ? ' — what do you think?' : ' — tum kya kehti ho?';
      out.push({ label: 'Vibe Version', text: cleaned.replace(/\.$/, '') + addQ + suffix });
    }

    out.push({ label: 'Clean & Crisp', text: cleaned });

    /* Short & sweet: pehla jumla + vibe emoji */
    var firstSentence = cleaned.split(/[.!?]/)[0].trim();
    if (firstSentence.length > 90) firstSentence = firstSentence.slice(0, 90) + '...';
    out.push({ label: 'Short & Sweet', text: firstSentence + (INTENT_EMOJI[vibe] || '') });

    /* duplicates hatao */
    var seen = {}, res = [];
    out.forEach(function (o) { if (!seen[o.text]) { seen[o.text] = 1; res.push(o); } });
    return res;
  }

  return {
    detectIntent: detectIntent,
    generateReplies: generateReplies,
    analyzeInterest: analyzeInterest,
    generatePickups: generatePickups,
    improveReply: improveReply,
    extractDetail: extractDetail,
    analyzeStyle: analyzeStyle,
    analyzeChat: analyzeChat,
    sentimentOf: sentimentOf,
    extractChatKeywords: extractChatKeywords,
    detectThreadState: detectThreadState
  };
})();
