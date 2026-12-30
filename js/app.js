/* ============================================================
   Rizzify — App UI Logic (v2.1)
   ------------------------------------------------------------
   This file handles only the interface: tabs, forms, screenshot
   reading, rendering results, save/history (localStorage), and
   the coach chat. Reply generation itself lives in engine.js.
   ============================================================ */

(function () {
  'use strict';

  var $ = function (id) { return document.getElementById(id); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };

  /* ---------- localStorage helpers ---------- */
  var LS = {
    saves: 'rizzify_v2_saves',
    history: 'rizzify_v2_history',
    stats: 'rizzify_v2_stats',
    quota: 'rizzify_v2_quota',
    draft: 'rizzify_v2_draft'
  };
  function loadJSON(key, fallback) {
    try { var v = JSON.parse(localStorage.getItem(key)); return v != null ? v : fallback; }
    catch (e) { return fallback; }
  }
  function saveJSON(key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); } catch (e) { /* storage full/blocked ho to chup raho */ }
  }

  var saves = loadJSON(LS.saves, []);
  var history = loadJSON(LS.history, []);
  var stats = loadJSON(LS.stats, { generated: 0 });
  var quota = loadJSON(LS.quota, { date: '', count: 0 });
  var todayStr = new Date().toDateString();
  if (quota.date !== todayStr) { quota = { date: todayStr, count: 0 }; saveJSON(LS.quota, quota); }

  var currentVibe = 'smooth';
  var currentLang = 'english';
  var currentLength = 'balanced';
  var currentScenario = 'instagram';
  var lastShotFile = null;
  var recentTexts = loadJSON('rizzify_v3_recent', []);

  /* ---------- shared client utilities (single source of truth) ----------
     toast / copyText / apiPost / health sync / screenshot preprocessing
     all live in js/shared.js — this file only aliases them. */
  var toast = window.RizzShared.toast;
  var copyText = function (txt) { window.RizzShared.copyText(txt, 'Copied to clipboard'); };
  var apiPost = window.RizzShared.apiPost;

  /* ---------- LIVE ENGINE CLIENT ----------
     Tries the backend first (/api/*); falls back to the local
     engine when live mode is unavailable, so the studio never
     goes down. Health is checked once via RizzShared.healthSync —
     wingman and this view share the same result, no racing calls. */
  var aiState = { checked: false, live: false, provider: 'none', vision: false, model: '', visionFailed: false };

  function updateAiBadge() {
    var dot = $('aiDot'), txt = $('aiStatusText');
    if (!dot || !txt) return;
    if (aiState.live) {
      dot.classList.remove('demo'); dot.classList.add('live');
      txt.textContent = 'Adaptive response engine active';
    } else if (aiState.checked) {
      dot.classList.add('demo'); dot.classList.remove('live');
      txt.textContent = 'Local engine';
    }
    if (typeof ocrBtn !== 'undefined' && ocrBtn && lastShotFile && aiState.live && aiState.vision && !aiState.visionFailed) {
      ocrBtn.textContent = 'Read Screenshot (Live Engine)';
    }
  }

  function parseDataUrl(dataUrl) {
    return window.RizzShared.parseDataUrl(dataUrl);
  }

  function resetOcrButton(oldText) {
    ocrBtn.disabled = false;
    ocrBtn.textContent = oldText || 'Read Chat from Screenshot';
  }

  /* Resize + re-encode the screenshot before upload: keeps the request
     small (serverless payload limit) and always sends a clean JPEG. */
  function imageToUploadPayload(file) {
    return window.RizzShared.imageToUploadPayload(file);
  }

  function handleVisionWithAI(oldText) {
    ocrStatus.className = 'inline-status working';
    $('shotWrap').classList.add('scanning');
    ocrStatus.textContent = 'Reading your screenshot with the live engine... this may take a moment.';
    imageToUploadPayload(lastShotFile)
      .then(function (payload) {
        return apiPost('/api/vision', {
          imageBase64: payload.imageBase64 || '',
          mimeType: payload.mimeType || 'image/jpeg',
          name: $('herName').value.trim(),
          goal: $('goalSel').value,
          vibe: currentVibe,
          lang: currentLang,
          spicy: parseInt(spicyRange.value, 10),
          context: $('contextTxt').value
        }, 90000);
      })
      .then(function (data) {
        if (data.extractedChat) $('contextTxt').value = data.extractedChat;
        if (data.lastMessage) {
          $('herMsg').value = String(data.lastMessage).slice(0, 300);
          updateCharCount(); saveDraft();
        }
        if (data.replies && data.replies.length) {
          renderCards($('results'), data.replies, { editable: true, vibe: currentVibe, meta: currentVibe + ' mode' });
          data.replies.forEach(function (l) { addHistory(l, currentVibe); });
          bumpUsage();
        }
        if (data.interest) renderMeter(data.interest);
        ocrStatus.className = 'inline-status';
        ocrStatus.textContent = 'Live engine read your chat! Replies are ready — check the results panel.';
        $('shotWrap').classList.remove('scanning');
        resetOcrButton(oldText);
        toast('Screenshot processed — replies generated');
      })
      .catch(function (err) {
        $('shotWrap').classList.remove('scanning');
        aiState.visionFailed = true;
        ocrStatus.className = 'inline-status error';
        ocrStatus.textContent = 'Live engine failed (' + (err.message || 'error') + '). Trying local OCR...';
        toast('Live engine failed — trying local OCR');
        setTimeout(function () { resetOcrButton(oldText); ocrBtn.click(); }, 500);
      });
  }

  /* ---------- stats / quota ---------- */
  function updateStatsUI() {
    $('statGenerated').textContent = stats.generated || 0;
    $('statSaved').textContent = saves.length;
    $('quotaText').textContent = Math.min(quota.count, 10) + ' / 10';
    $('quotaBar').style.width = Math.min(100, (quota.count / 10) * 100) + '%';
    $('savedCountTxt').textContent = saves.length ? (saves.length + ' saved') : 'Step 2';
  }
  function bumpUsage() {
    stats.generated = (stats.generated || 0) + 1;
    quota.count = (quota.count || 0) + 1;
    saveJSON(LS.stats, stats); saveJSON(LS.quota, quota);
    updateStatsUI();
  }
  function addHistory(text, vibe) {
    history.unshift({ id: Date.now() + '_' + Math.floor(Math.random() * 9999), text: text, vibe: vibe, ts: Date.now() });
    if (history.length > 60) history = history.slice(0, 60);
    saveJSON(LS.history, history);
  }
  function isSaved(text) { return saves.some(function (s) { return s.text === text; }); }
  function toggleSave(text, vibe) {
    var idx = -1;
    saves.forEach(function (s, i) { if (s.text === text) idx = i; });
    if (idx >= 0) {
      saves.splice(idx, 1); saveJSON(LS.saves, saves); updateStatsUI(); renderLibrary();
      return false;
    }
    saves.unshift({ id: Date.now() + '_' + Math.floor(Math.random() * 9999), text: text, vibe: vibe, ts: Date.now() });
    saveJSON(LS.saves, saves); updateStatsUI(); renderLibrary();
    return true;
  }

  /* ---------- tabs (sidebar navigation) ---------- */
  function switchView(name) {
    $$('.nav-btn').forEach(function (b) { b.classList.toggle('active', b.dataset.view === name); });
    $$('.view').forEach(function (v) { v.classList.toggle('active', v.id === 'view-' + name); });
    window.scrollTo({ top: 0, behavior: 'smooth' });
    if (name === 'library') renderLibrary();
  }
  $$('.nav-btn').forEach(function (b) {
    b.addEventListener('click', function () { switchView(b.dataset.view); });
  });

  /* ---------- pills & segmented controls ---------- */
  function bindPills(containerId, attr, cb) {
    var box = $(containerId);
    if (!box) return;
    $$('button', box).forEach(function (btn) {
      btn.addEventListener('click', function () {
        $$('button', box).forEach(function (x) { x.classList.remove('active'); });
        btn.classList.add('active');
        cb(btn.dataset[attr]);
      });
    });
  }
  bindPills('vibes', 'vibe', function (v) { currentVibe = v; });
  bindPills('langs', 'lang', function (l) { currentLang = l; });
  bindPills('lengths', 'length', function (v) { currentLength = v; });
  bindPills('scenarios', 'scenario', function (s) { currentScenario = s; });

  /* ---------- spicy slider label ---------- */
  var SPICY_LABELS = { 1: 'Sweet (1/5)', 2: 'Soft (2/5)', 3: 'Smooth (3/5)', 4: 'Bold (4/5)', 5: 'Bold (5/5)' };
  var spicyRange = $('spicyRange');
  function updateSpicyLabel() { $('spicyLabel').textContent = SPICY_LABELS[spicyRange.value] || ''; }
  spicyRange.addEventListener('input', updateSpicyLabel);
  updateSpicyLabel();

  /* ---------- result cards (shared renderer) ---------- */
  function renderSkeletons(container) {
    container.innerHTML = '';
    for (var i = 0; i < 3; i++) {
      var card = document.createElement('div');
      card.className = 'skeleton-card';
      [92, 70, 82].forEach(function (w) {
        var bar = document.createElement('div');
        bar.className = 'skeleton-bar';
        bar.style.width = w + '%';
        card.appendChild(bar);
      });
      container.appendChild(card);
    }
  }

  function animateCount(el, target) {
    var start = null, dur = 700;
    function step(ts) {
      if (!start) start = ts;
      var p = Math.min(1, (ts - start) / dur);
      var eased = 1 - Math.pow(1 - p, 3);
      el.textContent = Math.round(target * eased);
      if (p < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }

  function renderCards(container, items, opts) {
    opts = opts || {};
    container.innerHTML = '';
    if (!items.length) {
      container.innerHTML = '<div class="empty"><p>Nothing generated — try again.</p></div>';
      return;
    }
    items.forEach(function (item, idx) {
      var text = typeof item === 'string' ? item : item.text;
      var label = typeof item === 'string' ? null : item.label;
      var currentText = text;
      var insight = (opts.metaList && opts.metaList[idx]) ? opts.metaList[idx] : null;

      var card = document.createElement('div');
      card.className = 'result-card' + (idx === 0 && !label ? ' best' : '');
      if (insight && insight.subtext) card.title = 'What she might read into it: ' + insight.subtext;

      var top = document.createElement('div'); top.className = 'r-top';
      var badge = document.createElement('span');
      badge.className = 'r-badge' + (idx === 0 && !label ? '' : ' plain');
      badge.textContent = label ? label : (idx === 0 ? (opts.badgeFirst || 'BEST RIZZ') : 'RIZZ #' + (idx + 1));
      var meta = document.createElement('span'); meta.className = 'r-label';
      meta.textContent = (item && typeof item === 'object' && item.meta) ? item.meta : (opts.meta || '');
      top.appendChild(badge); top.appendChild(meta);

      var p = document.createElement('p'); p.className = 'r-text'; p.textContent = currentText;

      if (insight && (insight.why || typeof insight.risk === 'number')) {
        var insightRow = document.createElement('div'); insightRow.className = 'r-insight';
        var risk = typeof insight.risk === 'number' ? insight.risk : null;
        insightRow.innerHTML = '';
        if (risk !== null) {
          var riskTag = document.createElement('span');
          riskTag.className = 'risk-tag' + (risk >= 55 ? ' hot' : risk >= 30 ? ' warm' : ' cool');
          riskTag.textContent = 'RISK ' + risk;
          insightRow.appendChild(riskTag);
        }
        if (insight.why) {
          var why = document.createElement('span');
          why.className = 'why-note';
          why.textContent = insight.why;
          insightRow.appendChild(why);
        }
      }

      var actions = document.createElement('div'); actions.className = 'r-actions';
      var copyBtn = document.createElement('button'); copyBtn.className = 'copy-btn'; copyBtn.textContent = 'Copy';
      copyBtn.addEventListener('click', function () { copyText(currentText); });

      var saveBtn = document.createElement('button'); saveBtn.className = 'save-btn' + (isSaved(currentText) ? ' saved' : '');
      saveBtn.textContent = isSaved(currentText) ? 'Saved' : 'Save';
      saveBtn.addEventListener('click', function () {
        var nowSaved = toggleSave(currentText, opts.vibe || currentVibe);
        saveBtn.textContent = nowSaved ? 'Saved' : 'Save';
        saveBtn.classList.toggle('saved', nowSaved);
        toast(nowSaved ? 'Saved to your collection' : 'Removed from saved');
      });

      actions.appendChild(copyBtn);
      actions.appendChild(saveBtn);

      if (opts.editable) {
        var editBtn = document.createElement('button'); editBtn.textContent = 'Tweak';
        editBtn.addEventListener('click', function () {
          if (card.querySelector('.r-edit')) return;
          var ta = document.createElement('textarea');
          ta.className = 'r-edit'; ta.value = currentText;
          p.style.display = 'none';
          card.insertBefore(ta, actions);
          ta.focus(); ta.selectionStart = ta.value.length;

          var okBtn = document.createElement('button'); okBtn.className = 'copy-btn'; okBtn.textContent = 'Save';
          var cancelBtn = document.createElement('button'); cancelBtn.textContent = 'Cancel';
          actions.appendChild(okBtn); actions.appendChild(cancelBtn);

          function cleanup() { ta.remove(); okBtn.remove(); cancelBtn.remove(); p.style.display = ''; }
          okBtn.addEventListener('click', function () {
            var nv = ta.value.trim();
            if (nv) {
              if (isSaved(currentText)) {
                saves.forEach(function (s) { if (s.text === currentText) s.text = nv; });
                saveJSON(LS.saves, saves);
              }
              currentText = nv; p.textContent = nv;
              saveBtn.textContent = isSaved(nv) ? 'Saved' : 'Save';
              saveBtn.classList.toggle('saved', isSaved(nv));
              cleanup(); toast('Reply updated');
            }
          });
          cancelBtn.addEventListener('click', cleanup);
        });
        actions.appendChild(editBtn);
      }

      card.appendChild(top); card.appendChild(p);
      if (insight && (insight.why || typeof insight.risk === 'number')) card.appendChild(insightRow);
      card.appendChild(actions);
      card.style.animationDelay = (idx * 0.1) + 's';
      container.appendChild(card);
    });
  }

  /* ---------- interest meter ---------- */
  function renderMeter(result) {
    animateCount($('meterScore'), result.score);
    $('meterStage').textContent = result.stage;
    $('meterAdvice').textContent = result.advice;
    $('meterFill').style.width = result.score + '%';
    var ul = $('meterSignals'); ul.innerHTML = '';
    result.signals.forEach(function (s) {
      var li = document.createElement('li'); li.textContent = '• ' + s; ul.appendChild(li);
    });
    var sparkWrap = $('sparkWrap'), sparkSvg = $('sparkSvg');
    if (sparkWrap && sparkSvg) {
      var traj = result.trajectory || [];
      if (traj.length >= 2) {
        sparkWrap.classList.remove('hidden');
        sparkSvg.innerHTML = '';
        var W = 260, H = 64;
        var pts = traj.map(function (v, i) {
          return [Math.round(i * (W / (traj.length - 1))), Math.round(58 - (v / 100) * 52)];
        });
        var d = pts.map(function (pt, i) { return (i === 0 ? 'M' : 'L') + pt[0] + ' ' + pt[1]; }).join(' ');
        var area = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        area.setAttribute('d', d + ' L' + W + ' ' + H + ' L0 ' + H + ' Z');
        area.setAttribute('class', 'spark-area');
        var line = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        line.setAttribute('d', d);
        line.setAttribute('class', 'spark-line');
        line.setAttribute('pathLength', '100');
        var dot = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
        dot.setAttribute('cx', pts[pts.length - 1][0]);
        dot.setAttribute('cy', pts[pts.length - 1][1]);
        dot.setAttribute('r', '3.5');
        dot.setAttribute('class', 'spark-dot');
        sparkSvg.appendChild(area);
        sparkSvg.appendChild(line);
        sparkSvg.appendChild(dot);
      } else {
        sparkWrap.classList.add('hidden');
      }
    }
  }

  /* ---------- screenshot + OCR ---------- */
  var dropZone = $('dropZone'), shotInput = $('shotInput'), ocrBtn = $('ocrBtn'), ocrStatus = $('ocrStatus');
  dropZone.addEventListener('click', function () { shotInput.click(); });
  ['dragover', 'dragleave', 'drop'].forEach(function (ev) {
    dropZone.addEventListener(ev, function (e) {
      e.preventDefault();
      dropZone.classList.toggle('drag', ev === 'dragover');
      if (ev === 'drop' && e.dataTransfer.files && e.dataTransfer.files[0]) handleShotFile(e.dataTransfer.files[0]);
    });
  });
  shotInput.addEventListener('change', function () {
    if (shotInput.files && shotInput.files[0]) handleShotFile(shotInput.files[0]);
  });
  function handleShotFile(file) {
    lastShotFile = file;
    var reader = new FileReader();
    reader.onload = function (e) {
      $('shotPreview').src = e.target.result;
      $('shotWrap').style.display = 'block';
      ocrBtn.classList.remove('hidden');
      ocrStatus.className = 'inline-status';
      ocrStatus.textContent = '✓ Screenshot received. use the button below to read it — or paste the message below.';
    };
    reader.readAsDataURL(file);
  }
  function loadTesseract() {
    return new Promise(function (resolve, reject) {
      if (window.Tesseract) return resolve(window.Tesseract);
      var s = document.createElement('script');
      s.src = 'https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js';
      s.onload = function () { window.Tesseract ? resolve(window.Tesseract) : reject(new Error('load failed')); };
      s.onerror = function () { reject(new Error('network')); };
      document.head.appendChild(s);
    });
  }
  ocrBtn.addEventListener('click', function () {
    if (!lastShotFile) return;
    ocrBtn.disabled = true;
    var oldText = ocrBtn.textContent;
    ocrBtn.textContent = 'Reading...';
    ocrStatus.className = 'inline-status working';
    ocrStatus.textContent = 'OCR running... (Roman Urdu text works best with the English OCR model)';
    /* Live engine configured? Try the live reader first, OCR is the fallback */
    if (aiState.live && aiState.vision && !aiState.visionFailed) { handleVisionWithAI(oldText); return; }
    $('shotWrap').classList.add('scanning');
    loadTesseract()
      .then(function (T) {
        return T.recognize(lastShotFile, 'eng', {
          logger: function (m) {
            if (m.status === 'recognizing text' && m.progress != null) {
              ocrStatus.textContent = '🔍 Reading screenshot... ' + Math.round(m.progress * 100) + '%';
            }
          }
        });
      })
      .then(function (result) {
        var text = ((result.data && result.data.text) || '').trim();
        if (!text) throw new Error('empty');
        $('contextTxt').value = text;
        var lines = text.split('\n').map(function (s) { return s.trim(); })
          .filter(function (s) { return s.replace(/[^A-Za-z0-9]/g, '').length > 1; });
        var guessed = lines.length ? lines[lines.length - 1] : '';
        if (guessed) {
          $('herMsg').value = guessed.slice(0, 300);
          updateCharCount(); saveDraft();
        }
        ocrStatus.className = 'inline-status';
        ocrStatus.textContent = '✓ Chat read successfully! Check the context above — the last message has been guessed into the text box; fix it if wrong, then click Generate 🔥';
        renderMeter(window.RizzEngine.analyzeInterest(text));
        toast('Screenshot read successfully');
      })
      .catch(function () {
        ocrStatus.className = 'inline-status error';
        ocrStatus.textContent = '⚠️ OCR could not run right now (network or image quality issue). Try a clearer screenshot, or paste the message below — the Generator works from that too.';
      })
      .finally(function () {
        $('shotWrap').classList.remove('scanning');
        ocrBtn.disabled = false;
        ocrBtn.textContent = oldText;
      });
  });

  /* ---------- draft autosave + char count ---------- */
  var draftTimer = null;
  function updateCharCount() {
    var v = $('herMsg').value;
    $('charCount').textContent = v.length ? (v.length + ' chars') : '';
  }
  function saveDraft() {
    clearTimeout(draftTimer);
    draftTimer = setTimeout(function () {
      saveJSON(LS.draft, { msg: $('herMsg').value, name: $('herName').value });
    }, 300);
  }
  $('herMsg').addEventListener('input', function () { updateCharCount(); saveDraft(); });
  $('herName').addEventListener('input', saveDraft);
  document.addEventListener('keydown', function (e) {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      var genVisible = $('view-generator').classList.contains('active');
      if (genVisible) { e.preventDefault(); $('generateBtn').click(); }
    }
  });

  /* ---------- example chips ---------- */
  $$('#exampleChips .chip').forEach(function (c) {
    c.addEventListener('click', function () {
      $('herMsg').value = c.dataset.msg;
      updateCharCount(); saveDraft();
      toast('Message added — pick a vibe and click Generate');
    });
  });

  /* ---------- GENERATE (main feature) ---------- */
  $('generateBtn').addEventListener('click', function () {
    var msg = $('herMsg').value.trim();
    if (!msg) { $('herMsg').focus(); toast('Paste her last message first'); return; }
    var btn = $('generateBtn');

    function finishWith(lines, interest, meta, toastMsg, metaList) {
      renderCards($('results'), lines, { editable: true, vibe: currentVibe, meta: meta, metaList: metaList || null });
      lines.forEach(function (l) { addHistory(typeof l === 'string' ? l : l.text, currentVibe); });
      lines.forEach(function (l) { recentTexts.push(typeof l === 'string' ? l : l.text); });
      recentTexts = recentTexts.slice(-40);
      saveJSON('rizzify_v3_recent', recentTexts);
      bumpUsage();
      if (interest) renderMeter(interest);
      else renderMeter(window.RizzEngine.analyzeInterest([$('contextTxt').value, msg].filter(Boolean).join('\n')));
      btn.disabled = false; btn.textContent = 'Generate Again';
      setTimeout(function () { btn.textContent = 'Generate Rizz'; }, 1400);
      toast(toastMsg);
    }
    function localFallback(toastMsg) {
      var lines = window.RizzEngine.generateReplies({
        msg: msg,
        name: $('herName').value.trim(),
        vibe: currentVibe,
        lang: currentLang,
        goal: $('goalSel').value,
        spicy: parseInt(spicyRange.value, 10),
        bio: $('bioTxt').value,
        length: currentLength,
        exclude: recentTexts.slice(-30)
      });
      finishWith(lines, null, currentVibe + ' mode (demo)', toastMsg || 'Your rizz is ready — copy the first one and send it');
    }

    btn.disabled = true;
    btn.textContent = 'Generating...';
    renderSkeletons($('results'));

    if (aiState.live) {
      var styleDNA = window.RizzStyleDNA || null;
      if (!styleDNA) {
        try { styleDNA = JSON.parse(localStorage.getItem('rizzify_style_dna') || 'null'); } catch (eDna) { styleDNA = null; }
      }
      var thread = window.RizzEngine.detectThreadState($('contextTxt').value, msg);
      apiPost('/api/reply', {
        msg: msg,
        context: $('contextTxt').value,
        name: $('herName').value.trim(),
        bio: $('bioTxt').value,
        reply_length: currentLength,
        vibe: currentVibe,
        lang: currentLang,
        goal: $('goalSel').value,
        spicy: parseInt(spicyRange.value, 10),
        style_dna: styleDNA || undefined,
        thread_state: thread || undefined
      }, 60000)
        .then(function (data) {
          if (!data.replies || !data.replies.length) throw new Error('empty replies');
          finishWith(data.replies, data.interest, currentVibe + ' mode', 'Fresh replies generated via live engine', Array.isArray(data.meta) ? data.meta : null);
        })
        .catch(function () {
          localFallback('Live engine unavailable — generated locally');
        });
    } else {
      setTimeout(localFallback, 420);
    }
  });

  /* ---------- PICKUP STUDIO ---------- */
  $('pickBtn').addEventListener('click', function () {
    var btn = $('pickBtn');
    var vibe = $('pickVibeSel').value;

    function finishWith(lines, meta, toastMsg) {
      renderCards($('pickResults'), lines, { editable: true, vibe: vibe, badgeFirst: 'BEST OPENER', meta: meta });
      lines.forEach(function (l) { addHistory(l, vibe); });
      bumpUsage();
      btn.disabled = false; btn.textContent = 'Create Openers';
      toast(toastMsg);
    }
    function localFallback() {
      var lines = window.RizzEngine.generatePickups({
        scenario: currentScenario,
        topic: $('pickTopic').value,
        bio: $('pickBio').value,
        vibe: vibe,
        lang: currentLang
      });
      finishWith(lines, currentScenario + ' opener (demo)', 'Openers ready — pick your favorite!');
    }

    btn.disabled = true;
    btn.textContent = 'Creating...';
    renderSkeletons($('pickResults'));

    if (aiState.live) {
      apiPost('/api/pickups', {
        scenario: currentScenario,
        topic: $('pickTopic').value,
        bio: $('pickBio').value,
        vibe: vibe,
        lang: currentLang
      }, 60000)
        .then(function (data) {
          if (!data.lines || !data.lines.length) throw new Error('empty lines');
          finishWith(data.lines, currentScenario + ' opener', 'Openers ready — pick your favorite!');
        })
        .catch(function () { localFallback(); });
    } else {
      setTimeout(localFallback, 350);
    }
  });

  /* ---------- REPLY IMPROVER ---------- */
  $('improveBtn').addEventListener('click', function () {
    var draft = $('draftTxt').value.trim();
    if (!draft) { $('draftTxt').focus(); toast('Write your draft first'); return; }
    var btn = $('improveBtn');
    var vibe = $('improveVibeSel').value;

    function finishWith(items, meta, toastMsg) {
      renderCards($('improveResults'), items, { editable: true, vibe: vibe, meta: meta });
      items.forEach(function (o) { addHistory(typeof o === 'string' ? o : o.text, vibe); });
      bumpUsage();
      btn.disabled = false; btn.textContent = 'Improve My Reply';
      toast(toastMsg);
    }
    function localFallback() {
      var improved = window.RizzEngine.improveReply({ draft: draft, vibe: vibe, lang: currentLang });
      finishWith(improved, 'improved (demo)', 'Improved version ready');
    }

    btn.disabled = true;
    btn.textContent = 'Improving...';
    renderSkeletons($('improveResults'));

    if (aiState.live) {
      apiPost('/api/improve', { draft: draft, vibe: vibe, lang: currentLang }, 60000)
        .then(function (data) {
          if (!data.results || !data.results.length) throw new Error('empty results');
          finishWith(data.results, 'improved', 'Improved version ready');
        })
        .catch(function () { localFallback(); });
    } else {
      setTimeout(localFallback, 350);
    }
  });

  /* ---------- COACH CHAT ---------- */
  function appendBubble(role, text) {
    var wrap = document.createElement('div');
    wrap.className = 'bubble ' + role;
    var avatar = document.createElement('span'); avatar.className = 'bubble-avatar';
    avatar.textContent = role === 'user' ? 'Y' : 'R';
    var body = document.createElement('div'); body.className = 'bubble-body'; body.textContent = text;
    wrap.appendChild(avatar); wrap.appendChild(body);
    var log = $('coachMsgs');
    log.appendChild(wrap);
    log.scrollTop = log.scrollHeight;
    return wrap;
  }
  var coachHistory = [];
  function sendCoach(raw) {
    var text = (raw || '').trim();
    if (!text) return;
    appendBubble('user', text);
    coachHistory.push({ role: 'user', text: text });
    if (coachHistory.length > 20) coachHistory = coachHistory.slice(-20);

    var typing = appendBubble('bot', '');
    typing.classList.add('typing');
    typing.querySelector('.bubble-body').innerHTML = '<span class="tdot"></span><span class="tdot"></span><span class="tdot"></span>';

    function finish(answer) {
      var bodyEl = typing.querySelector('.bubble-body');
      bodyEl.textContent = answer;
      typing.classList.remove('typing');
      coachHistory.push({ role: 'assistant', text: answer });
      var log = $('coachMsgs');
      log.scrollTop = log.scrollHeight;
    }
    function localFinish() { finish(window.RizzCoach.reply(text)); }

    if (aiState.live) {
      apiPost('/api/coach', { messages: coachHistory.slice(-12) }, 60000)
        .then(function (data) {
          if (!data.reply) throw new Error('empty reply');
          finish(data.reply);
        })
        .catch(function () { localFinish(); });
    } else {
      setTimeout(localFinish, 850);
    }
  }
  $('coachSend').addEventListener('click', function () {
    var v = $('coachInput').value;
    $('coachInput').value = '';
    sendCoach(v);
  });
  $('coachInput').addEventListener('keydown', function (e) {
    if (e.key === 'Enter') { $('coachSend').click(); }
  });
  $$('#coachChips .chip').forEach(function (c) {
    c.addEventListener('click', function () { sendCoach(c.dataset.q); });
  });

  /* ---------- LIBRARY (saved + history) ---------- */
  function fmtTime(ts) {
    try { return new Date(ts).toLocaleString('en-PK', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }); }
    catch (e) { return ''; }
  }
  function buildLibItem(record, onDelete) {
    var item = document.createElement('div'); item.className = 'lib-item';
    var p = document.createElement('p'); p.textContent = record.text;
    var metaRow = document.createElement('div'); metaRow.className = 'lib-meta';
    var small = document.createElement('small');
    small.textContent = (record.vibe || '') + ' • ' + fmtTime(record.ts);
    var actions = document.createElement('div'); actions.className = 'lib-actions';
    var copyB = document.createElement('button'); copyB.textContent = 'Copy';
    copyB.addEventListener('click', function () { copyText(record.text); });
    var delB = document.createElement('button'); delB.textContent = 'Delete';
    delB.addEventListener('click', onDelete);
    actions.appendChild(copyB); actions.appendChild(delB);
    metaRow.appendChild(small); metaRow.appendChild(actions);
    item.appendChild(p); item.appendChild(metaRow);
    return item;
  }
  function renderList(containerId, list, emptyMsg, onDelete) {
    var box = $(containerId);
    box.innerHTML = '';
    if (!list.length) {
      var e = document.createElement('div'); e.className = 'lib-empty'; e.textContent = emptyMsg;
      box.appendChild(e); return;
    }
    list.forEach(function (rec) {
      box.appendChild(buildLibItem(rec, function () { onDelete(rec.id); }));
    });
  }
  function renderLibrary() {
    var q = ($('libSearch').value || '').toLowerCase().trim();
    function filt(list) {
      return q ? list.filter(function (r) { return r.text.toLowerCase().indexOf(q) !== -1; }) : list;
    }
    renderList('savedList', filt(saves), 'Nothing saved yet. Click "Save" on any reply and it will appear here.', function (id) {
      saves = saves.filter(function (s) { return s.id !== id; });
      saveJSON(LS.saves, saves); updateStatsUI(); renderLibrary();
      toast('Removed from saved');
    });
    renderList('historyList', filt(history), 'History is empty. Generate your first reply and it will appear here.', function (id) {
      history = history.filter(function (s) { return s.id !== id; });
      saveJSON(LS.history, history); renderLibrary();
      toast('Removed from history');
    });
  }
  $('libSearch').addEventListener('input', renderLibrary);
  $('clearSaved').addEventListener('click', function () {
    saves = []; saveJSON(LS.saves, saves); updateStatsUI(); renderLibrary(); toast('Saved list cleared');
  });
  $('clearHistory').addEventListener('click', function () {
    history = []; saveJSON(LS.history, history); renderLibrary(); toast('History cleared');
  });

  /* ---------- install modal ---------- */
  $('installBtn').addEventListener('click', function () { $('installModal').classList.add('open'); });
  $('installClose').addEventListener('click', function () { $('installModal').classList.remove('open'); });
  $('installModal').addEventListener('click', function (e) {
    if (e.target === this) this.classList.remove('open');
  });

  /* ---------- PRACTICE MODE ---------- */
  var practiceState = null;
  var practicePersona = 'sweet';
  var practiceMode = 'normal';
  bindPills('practicePersonas', 'persona', function (v) { practicePersona = v; });
  bindPills('practiceModes', 'mode', function (v) { practiceMode = v; startPractice(); });

  function practiceBubble(role, text) {
    var wrap = document.createElement('div');
    wrap.className = 'bubble ' + role;
    var avatar = document.createElement('span'); avatar.className = 'bubble-avatar';
    avatar.textContent = role === 'user' ? 'Y' : ((practiceState && practiceState.name) || 'H').charAt(0).toUpperCase();
    var body = document.createElement('div'); body.className = 'bubble-body'; body.textContent = text;
    wrap.appendChild(avatar); wrap.appendChild(body);
    var log = $('practiceMsgs');
    log.appendChild(wrap);
    log.scrollTop = log.scrollHeight;
    return wrap;
  }
  function setPracticeRing(v) {
    var fg = $('practiceRingFg');
    if (fg) fg.style.strokeDashoffset = (327 * (1 - v / 100)).toFixed(1);
    $('practiceScore').textContent = v;
  }
  function startPractice() {
    var name = $('practiceName').value.trim() || 'Sarah';
    practiceState = window.RizzPractice.create(practicePersona, name, practiceMode);
    $('practiceMsgs').innerHTML = '';
    $('practiceFeedback').textContent = {
      normal: 'Say something and she will reply. Watch the meter.',
      dry: 'Dry-texter mode — she answers "k", "lol", "hmm" unless your message is genuinely specific and well-sized.',
      delayed: 'Delayed mode — she takes her time. Double-text before she replies and interest drops.',
      test: 'Shit-test mode — every few turns she tests you. Playful and unbothered passes; over-explaining fails.'
    }[practiceState.mode] || 'Say something and she will reply. Watch the meter.';
    $('practiceToGenerator').classList.add('hidden');
    setPracticeRing(practiceState.interest);
    $('practiceStage').textContent = practiceState.stage;
    practiceBubble('her', practiceState.greeting);
  }
  function sendPractice(raw) {
    var text = (raw || '').trim();
    if (!text || !practiceState) return;
    practiceBubble('user', text);
    practiceState.history.push({ from: 'user', text: text });
    practiceState.history = practiceState.history.slice(-16);

    /* Delayed mode: sending while her reply is pending = double-texting. */
    if (practiceState.mode === 'delayed' && practiceState.awaiting) {
      var dt = window.RizzPractice.doubleText(practiceState);
      if (dt) {
        var fbNow = $('practiceFeedback');
        fbNow.innerHTML = '';
        var dNow = document.createElement('span');
        dNow.className = 'fb-delta ' + (dt.delta >= 0 ? 'pos' : 'neg');
        dNow.textContent = (dt.delta >= 0 ? '+' : '') + dt.delta;
        fbNow.appendChild(dNow);
        fbNow.appendChild(document.createTextNode(' ' + dt.feedback));
        setPracticeRing(practiceState.interest);
        $('practiceStage').textContent = practiceState.stage;
        return;
      }
    }

    practiceState.awaiting = true;
    var typing = practiceBubble('her', '');
    typing.querySelector('.bubble-body').innerHTML = '<span class="tdot"></span><span class="tdot"></span><span class="tdot"></span>';
    var delay = practiceState.mode === 'delayed' ? (2200 + Math.floor(Math.random() * 1800)) : (aiState.live ? 350 : 700);

    setTimeout(function () {
      function done(res) {
        practiceState.awaiting = false;
        typing.querySelector('.bubble-body').textContent = res.reply;
        practiceState.history.push({ from: 'her', text: res.reply });
        practiceState.history = practiceState.history.slice(-16);
        var interest = (typeof res.interest === 'number')
          ? Math.max(5, Math.min(95, res.interest))
          : Math.max(5, Math.min(95, practiceState.interest + (res.delta || 0)));
        practiceState.interest = interest;
        practiceState.stage = res.stage || window.RizzPractice.stageOf(interest);
        setPracticeRing(practiceState.interest);
        $('practiceStage').textContent = practiceState.stage;
        var fb = $('practiceFeedback');
        fb.innerHTML = '';
        var d = document.createElement('span');
        d.className = 'fb-delta ' + (res.delta >= 0 ? 'pos' : 'neg');
        d.textContent = (res.delta >= 0 ? '+' : '') + res.delta;
        fb.appendChild(d);
        fb.appendChild(document.createTextNode(' ' + (res.feedback || 'Watch her energy and keep the specifics coming.')));
        var btn = $('practiceToGenerator');
        btn.classList.remove('hidden');
        btn.dataset.text = res.reply;
        var log = $('practiceMsgs');
        log.scrollTop = log.scrollHeight;
      }

      /* Live sparring: the model plays her, fully aware of persona, mode,
         interest score and the running conversation. Local engine is only
         a fallback when the API is down — never a parrot. */
      if (aiState.live) {
        apiPost('/api/practice', {
          persona: practiceState.persona,
          mode: practiceState.mode,
          name: practiceState.name,
          interest: practiceState.interest,
          messages: practiceState.history.slice(-14)
        }, 45000)
          .then(function (data) {
            if (!data || !data.reply || !String(data.reply).trim()) throw new Error('empty reply');
            done({
              reply: String(data.reply),
              delta: (typeof data.delta === 'number') ? data.delta : 0,
              feedback: String(data.feedback || ''),
              interest: (typeof data.interest === 'number') ? data.interest : null,
              stage: data.stage
            });
          })
          .catch(function () {
            done(window.RizzPractice.reply(practiceState, text));
          });
      } else {
        setTimeout(function () {
          done(window.RizzPractice.reply(practiceState, text));
        }, 250);
      }
    }, delay);
  }
  $('practiceStart').addEventListener('click', startPractice);
  $('practiceSend').addEventListener('click', function () { var v = $('practiceInput').value; $('practiceInput').value = ''; sendPractice(v); });
  $('practiceInput').addEventListener('keydown', function (e) { if (e.key === 'Enter') $('practiceSend').click(); });
  $$('#practiceChips .chip').forEach(function (c) { c.addEventListener('click', function () { sendPractice(c.dataset.send); }); });
  $('practiceToGenerator').addEventListener('click', function () {
    $('herMsg').value = this.dataset.text || '';
    updateCharCount(); saveDraft();
    switchView('generator');
    toast('Her last reply is loaded in the Generator');
    $('generateBtn').click();
  });
  startPractice();

  /* ---------- CHAT REVIEW ---------- */
  $('reviewBtn').addEventListener('click', function () {
    var txt = $('reviewTxt').value.trim();
    if (!txt) { toast('Paste the conversation first'); $('reviewTxt').focus(); return; }
    var r = window.RizzEngine.analyzeChat(txt);
    $('reviewResults').classList.remove('hidden');
    $('reviewVerdict').textContent = r.verdict;
    $('reviewSummary').textContent = r.summary;
    $('effortYouFill').style.width = r.effortYou + '%';
    $('effortHerFill').style.width = r.effortHer + '%';
    $('effortYouTxt').textContent = 'You ' + r.effortYou + '%';
    $('effortHerTxt').textContent = 'Her ' + r.effortHer + '%';
    var grid = $('reviewStats');
    grid.innerHTML = '';
    [['Your avg message', r.yourAvg + ' words'], ['Her avg message', r.herAvg + ' words'], ['Questions you ask', r.yourQuestions + '%'], ['Questions from her', r.herQuestions + '%'], ['Your double-texts', r.doubleTextYou], ['Messages (you / her)', r.yourCount + ' / ' + r.herCount]].forEach(function (pair) {
      var card = document.createElement('div'); card.className = 'stat-mini';
      var b = document.createElement('b'); b.textContent = pair[1];
      var s = document.createElement('small'); s.textContent = pair[0];
      card.appendChild(b); card.appendChild(s); grid.appendChild(card);
    });
    var tl = $('reviewTimeline');
    tl.innerHTML = '';
    if (!r.timeline.length) {
      tl.innerHTML = '<div class="lib-empty">No messages from her found. Use the Her:/Me: format above.</div>';
    }
    r.timeline.forEach(function (item, i) {
      var row = document.createElement('div'); row.className = 'tl-item'; row.style.animationDelay = (i * 0.05) + 's';
      var t = document.createElement('span'); t.className = 'tl-text'; t.textContent = item.text;
      var track = document.createElement('div'); track.className = 'tl-track';
      var fill = document.createElement('div'); fill.className = 'tl-fill'; fill.style.width = item.score + '%';
      track.appendChild(fill);
      var sc = document.createElement('span'); sc.className = 'tl-score'; sc.textContent = item.score;
      row.appendChild(t); row.appendChild(track); row.appendChild(sc);
      tl.appendChild(row);
    });
    bumpUsage();
    toast('Conversation analyzed');
  });

  /* ---------- STYLE DNA ---------- */
  $('styleBtn').addEventListener('click', function () {
    var txt = $('styleTxt').value.trim();
    if (!txt) { toast('Paste your own messages first'); $('styleTxt').focus(); return; }
    var s = window.RizzEngine.analyzeStyle(txt);
    $('styleResults').classList.remove('hidden');
    $('styleAvgFill').style.width = Math.min(100, s.avgLen * 4) + '%';
    $('styleAvgVal').textContent = s.avgLen + ' words';
    $('styleQuestFill').style.width = s.questionRate + '%';
    $('styleQuestVal').textContent = s.questionRate + '% of lines';
    $('styleEmojiFill').style.width = s.emojiRate + '%';
    $('styleEmojiVal').textContent = s.emojiRate + '% of lines';
    $('styleLabelTxt').textContent = s.styleLabel;
    var tw = $('styleTopWords');
    tw.innerHTML = '';
    if (!s.topWords.length) tw.innerHTML = '<span class="chip">—</span>';
    s.topWords.forEach(function (w) {
      var chip = document.createElement('span'); chip.className = 'chip'; chip.textContent = w; tw.appendChild(chip);
    });
    $('applyStyleBtn').dataset.length = s.suggestedLength;
    window.RizzStyleDNA = {
      avg_len: s.avgLen || 0,
      question_rate: s.questionRate || 0,
      emoji_rate: s.emojiRate || 0,
      language_mix: String(s.styleLabel || '').slice(0, 40),
      top_words: (s.topWords || []).slice(0, 6)
    };
    try { localStorage.setItem('rizzify_style_dna', JSON.stringify(window.RizzStyleDNA)); } catch (e) { /* private mode */ }
    toast('Style analyzed');
  });
  $('applyStyleBtn').addEventListener('click', function () {
    var len = this.dataset.length || 'balanced';
    currentLength = len;
    $$('#lengths button').forEach(function (b) { b.classList.toggle('active', b.dataset.length === len); });
    switchView('generator');
    toast('Your length preference (' + len + ') applied in the Generator');
  });

  /* ---------- COMMAND PALETTE (Ctrl+K) ---------- */
  var palActions = [
    { label: 'Go to Reply Generator', hint: 'Generator', run: function () { switchView('generator'); } },
    { label: 'Generate a reply now', hint: 'Action', run: function () { switchView('generator'); setTimeout(function () { $('generateBtn').click(); }, 80); } },
    { label: 'Go to Pickup Studio', hint: 'Studio', run: function () { switchView('studio'); } },
    { label: 'Go to Reply Improver', hint: 'Improver', run: function () { switchView('improver'); } },
    { label: 'Open Practice Mode', hint: 'Practice', run: function () { switchView('practice'); } },
    { label: 'Open Chat Review', hint: 'Review', run: function () { switchView('review'); } },
    { label: 'Ask Coach about no-reply', hint: 'Coach', run: function () { switchView('coach'); sendCoach('She is not replying, she leaves me on seen. What should I do?'); } },
    { label: 'Open Saved & History', hint: 'Library', run: function () { switchView('library'); } },
    { label: 'Clear history', hint: 'Library', run: function () { history = []; saveJSON(LS.history, history); renderLibrary(); toast('History cleared'); } },
    { label: 'Go Live — add your key', hint: 'Setup', run: function () { $('aiModal').classList.add('open'); } },
    { label: 'Install on phone', hint: 'App', run: function () { $('installModal').classList.add('open'); } }
  ];
  var palIndex = 0;
  var palFiltered = palActions;

  function renderPalItems() {
    var q = $('palInput').value.toLowerCase().trim();
    palFiltered = palActions.filter(function (a) { return !q || a.label.toLowerCase().indexOf(q) !== -1; });
    if (palIndex >= palFiltered.length) palIndex = Math.max(0, palFiltered.length - 1);
    var list = $('palList');
    list.innerHTML = '';
    if (!palFiltered.length) {
      list.innerHTML = '<div class="lib-empty">No commands match.</div>';
      return;
    }
    palFiltered.forEach(function (a, i) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'pal-item' + (i === palIndex ? ' active' : '');
      var label = document.createElement('span'); label.textContent = a.label;
      var hint = document.createElement('span'); hint.className = 'pal-hint'; hint.textContent = a.hint;
      btn.appendChild(label); btn.appendChild(hint);
      btn.addEventListener('click', function () { closePal(); a.run(); });
      list.appendChild(btn);
    });
  }
  function openPal() {
    $('palModal').classList.add('open');
    $('palInput').value = '';
    palIndex = 0;
    renderPalItems();
    setTimeout(function () { $('palInput').focus(); }, 30);
  }
  function closePal() { $('palModal').classList.remove('open'); }
  function palIsOpen() { return $('palModal').classList.contains('open'); }

  $('paletteBtn').addEventListener('click', openPal);
  $('palInput').addEventListener('input', function () { palIndex = 0; renderPalItems(); });
  $('palModal').addEventListener('click', function (e) { if (e.target === this) closePal(); });
  document.addEventListener('keydown', function (e) {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      if (palIsOpen()) closePal(); else openPal();
      return;
    }
    if (!palIsOpen()) return;
    if (e.key === 'Escape') closePal();
    else if (e.key === 'ArrowDown') { e.preventDefault(); if (palIndex < palFiltered.length - 1) palIndex++; renderPalItems(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); if (palIndex > 0) palIndex--; renderPalItems(); }
    else if (e.key === 'Enter') { e.preventDefault(); var a = palFiltered[palIndex]; if (a) { closePal(); a.run(); } }
  });

  /* ---------- init ---------- */
  (function init() {
    var draft = loadJSON(LS.draft, null);
    if (draft) {
      if (draft.msg) $('herMsg').value = draft.msg;
      if (draft.name) $('herName').value = draft.name;
    }
    updateCharCount();
    updateStatsUI();
    renderLibrary();

    /* Setup modal (add-key instructions) */
    var setupBtn = $('aiSetupBtn'), setupModal = $('aiModal');
    if (setupBtn && setupModal) {
      setupBtn.addEventListener('click', function () { setupModal.classList.add('open'); });
      $('aiClose').addEventListener('click', function () { setupModal.classList.remove('open'); });
      setupModal.addEventListener('click', function (e) { if (e.target === this) this.classList.remove('open'); });
    }

    /* Backend status for the sidebar badge — single shared health call
       (wingman.js subscribes to the same result, no racing requests). */
    window.RizzShared.healthSync(function (data) {
      aiState.checked = true;
      if (data && data.live) {
        aiState.live = true;
        aiState.provider = data.provider || 'none';
        aiState.model = data.model || '';
        aiState.vision = !!data.vision;
      }
      updateAiBadge();
      if (!data || !data.live) {
        var txt = $('aiStatusText');
        if (txt && !aiState.live) txt.textContent = 'Local engine — no live connection';
      }
    });
  })();
})();
