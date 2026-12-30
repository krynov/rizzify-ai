/* ============================================================
   RIZZIFY — Wingman (Plug AI style)
   Screenshot / her last message -> replies + chat-aware pickup
   lines + comebacks + her vibe read + interest meter, in one go.
   ============================================================ */
(function () {
  'use strict';

  var $ = function (id) { return document.getElementById(id); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };
  var $wm = $('view-wingman');
  if (!$wm) return;

  var state = { vibe: 'smooth', lang: 'english', bold: 3, file: null, busy: false, lastReplies: [], redactedDataUrl: '', controller: null, cancelled: false, timerInt: null, startedAt: 0, live: null, runSeq: 0, watchdog: null, stages: null };

  var toast = window.RizzShared.toast;
  var copyText = function (txt) { window.RizzShared.copyText(txt, 'Copied — go send it'); };

  var post = function (path, body, timeoutMs, externalCtl) { return window.RizzShared.apiPost(path, body, timeoutMs || REPLY_TIMEOUT_MS, externalCtl); };

  function status(text, cls) {
    var el = $('wmStatus');
    if (!el) return;
    el.className = 'inline-status' + (cls ? ' ' + cls : '');
    el.textContent = text || '';
  }

  var parseDataUrl = window.RizzShared.parseDataUrl;
  var imageToUploadPayload = window.RizzShared.imageToUploadPayload;

  function skeletons(container) {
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

  function empty(container, title, sub) {
    container.innerHTML = '<div class="empty"><p><b>' + title + '</b><br>' + sub + '</p></div>';
  }

  function renderCards(container, items, opts) {
    opts = opts || {};
    container.innerHTML = '';
    if (!items || !items.length) {
      empty(container, 'Nothing here yet', 'Generate to see tailored options.');
      return;
    }
    items.forEach(function (text, idx) {
      var currentText = String(text);
      var card = document.createElement('div');
      card.className = 'result-card' + (idx === 0 ? ' best' : '');
      card.style.animationDelay = (idx * 0.07) + 's';

      var top = document.createElement('div'); top.className = 'r-top';
      var badge = document.createElement('span');
      badge.className = 'r-badge' + (idx === 0 ? '' : ' plain');
      var labels = opts.badges || [];
      badge.textContent = labels[idx] || ('OPTION ' + (idx + 1));
      top.appendChild(badge);
      var vibeTag = (opts.vibes && opts.vibes[idx] ? String(opts.vibes[idx]) : '').trim();
      if (vibeTag) {
        var pill = document.createElement('span');
        pill.className = 'vibe-pill';
        pill.textContent = vibeTag;
        top.appendChild(pill);
      }
      var meta = document.createElement('span'); meta.className = 'r-label';
      meta.textContent = opts.meta || '';
      top.appendChild(meta);

      var p = document.createElement('p'); p.className = 'r-text'; p.textContent = currentText;
      var insight = (opts.metaList && opts.metaList[idx]) ? opts.metaList[idx] : null;
      if (insight && (insight.why || typeof insight.risk === 'number')) {
        var insightRow = document.createElement('div'); insightRow.className = 'r-insight';
        if (typeof insight.risk === 'number') {
          var riskTag = document.createElement('span');
          riskTag.className = 'risk-tag' + (insight.risk >= 55 ? ' hot' : insight.risk >= 30 ? ' warm' : ' cool');
          riskTag.textContent = 'RISK ' + insight.risk;
          insightRow.appendChild(riskTag);
        }
        if (insight.why) {
          var why = document.createElement('span');
          why.className = 'why-note';
          why.textContent = insight.why;
          insightRow.appendChild(why);
        }
        card.appendChild(insightRow);
      }
      var actions = document.createElement('div'); actions.className = 'r-actions';
      var copyBtn = document.createElement('button');
      copyBtn.className = 'copy-btn'; copyBtn.textContent = 'Copy';
      copyBtn.addEventListener('click', function () { copyText(currentText); });
      actions.appendChild(copyBtn);
      card.appendChild(top); card.appendChild(p); card.appendChild(actions);
      container.appendChild(card);
    });
  }

  function renderMeter(result) {
    if (!result) return;
    var score = Math.max(0, Math.min(100, parseInt(result.score, 10) || 50));
    $('wmScore').textContent = score;
    $('wmStage').textContent = result.stage || '';
    $('wmAdvice').textContent = result.advice || '';
    $('wmFill').style.width = score + '%';
    var ul = $('wmSignals');
    ul.innerHTML = '';
    (result.signals || []).forEach(function (s) {
      var li = document.createElement('li');
      li.textContent = '• ' + s;
      ul.appendChild(li);
    });
  }

  function setShot(file) {
    state.file = file || null;
    var wrap = $('wmShotWrap');
    if (!state.file) {
      wrap.classList.add('hidden');
      $('wmDrop').classList.remove('hidden');
      $('wmFile').value = '';
      return;
    }
    state.redact.rects = [];
    state.redactedDataUrl = '';
    var clrBtn = $('wmRedactClear');
    if (clrBtn) clrBtn.classList.add('hidden');
    var reader = new FileReader();
    reader.onload = function (e) {
      $('wmShotImg').src = e.target.result;
      $('wmDrop').classList.add('hidden');
      wrap.classList.remove('hidden');
      setTimeout(redrawRedact, 60);
      status('Screenshot attached — cover private parts with Redact, then hit Get Rizz.', '');
    };
    reader.readAsDataURL(state.file);
  }

  /* ---------- busy-state helpers: hard ceilings, timer, stages, scan ---------- */
  var VISION_TIMEOUT_MS = 12000;   /* hard client ceiling for /api/vision  */
  var REPLY_TIMEOUT_MS = 15000;    /* hard client ceiling for /api/reply  */
  var WATCHDOG_SLACK_MS = 3000;    /* watchdog fires just past the ceiling */

  function setBusy(on) {
    state.busy = on;
    var go = $('wmGo');
    if (!go) return;
    go.disabled = on;
    go.textContent = on ? 'Working…' : 'Get Rizz';
    var acts = $('wmActions');
    if (!acts) return;
    if (on) {
      acts.classList.remove('hidden');
      $('wmCancel').classList.remove('hidden');
      $('wmRetry').classList.add('hidden');
      $('wmTextFallback').classList.add('hidden');
    }
  }

  function showActions(opts) {
    var acts = $('wmActions');
    if (!acts) return;
    acts.classList.remove('hidden');
    $('wmCancel').classList.add('hidden');
    $('wmRetry').classList.toggle('hidden', !opts || !opts.retry);
    $('wmTextFallback').classList.toggle('hidden', !(opts && opts.textFallback && $('wmMsg').value.trim()));
  }

  function hideActions() {
    var acts = $('wmActions');
    if (acts) acts.classList.add('hidden');
  }

  function stopTimer() {
    if (state.timerInt) { clearInterval(state.timerInt); state.timerInt = null; }
  }

  function clearWatchdog() {
    if (state.watchdog) { clearTimeout(state.watchdog); state.watchdog = null; }
  }

  /* Last line of defense: even if a promise chain somehow never settles,
     this aborts the request and frees the UI. */
  function armWatchdog(ms) {
    clearWatchdog();
    state.watchdog = setTimeout(function () {
      state.watchdog = null;
      state.runSeq++;  /* the stalled chain can never touch the UI again */
      hardReset('Engine stalled past its deadline — hit Get Rizz to try again.', 'error');
      showActions({ retry: true });
    }, ms + WATCHDOG_SLACK_MS);
  }

  /* Animated laser sweep across the attached screenshot while it runs. */
  function setScanning(on) {
    var wrap = $('wmShotWrap');
    if (wrap) wrap.classList.toggle('scanning', !!on);
  }

  /* Pipeline steps, synced with elapsed seconds. */
  function stageDefs(vision) {
    return vision
      ? [{ at: 0, label: 'Scanning screenshot…' },
         { at: 3, label: 'Extracting lines…' },
         { at: 6, label: 'Scoring vibe…' },
         { at: 9, label: 'Writing replies…' }]
      : [{ at: 0, label: 'Reading her message…' },
         { at: 4, label: 'Scoring vibe…' },
         { at: 7, label: 'Writing replies…' }];
  }

  function renderStages() {
    var host = $('wmStages');
    if (!host || !state.stages) return;
    var s = Math.max(0, Math.round((Date.now() - state.startedAt) / 1000));
    var cur = 0;
    for (var i = 0; i < state.stages.length; i++) { if (s >= state.stages[i].at) cur = i; }
    var html = '';
    state.stages.forEach(function (st, idx) {
      var cls = 'wm-stage' + (idx < cur ? ' done' : (idx === cur ? ' active' : ''));
      html += '<span class="' + cls + '">' + st.label + (idx === cur ? ' ' + s + 's' : '') + '</span>';
    });
    host.innerHTML = html;
  }

  function elapsedLabel() {
    var s = Math.max(0, Math.round((Date.now() - state.startedAt) / 1000));
    return 'Working… ' + s + 's';
  }

  function startTimer(vision) {
    state.startedAt = Date.now();
    stopTimer();
    state.stages = stageDefs(vision);
    var host = $('wmStages');
    if (host) host.classList.remove('hidden');
    status(elapsedLabel(), 'working');
    renderStages();
    state.timerInt = setInterval(function () {
      status(elapsedLabel(), 'working');
      renderStages();
    }, 1000);
  }

  /* Removes EVERY busy affordance: interval, watchdog, scan, stages. */
  function hideBusyUI() {
    stopTimer();
    clearWatchdog();
    setScanning(false);
    var host = $('wmStages');
    if (host) { host.classList.add('hidden'); host.innerHTML = ''; }
    state.stages = null;
  }

  /* Always-safe reset: guaranteed by finally, watchdog and cancel alike. */
  function hardReset(message, cls) {
    hideBusyUI();
    state.controller = null;
    setBusy(false);
    if (message) status(message, cls || '');
  }

  function cancelRun(silent) {
    state.cancelled = true;
    if (state.controller) { try { state.controller.abort(); } catch (e) { /* already gone */ } }
    state.runSeq++;  /* every stale chain from this run is now inert */
    hardReset();
    hideActions();
    empty($('wmReplies'), 'Cancelled', 'Hit Get Rizz when you are ready.');
    empty($('wmOpeners'), '', '');
    empty($('wmComebacks'), '', '');
    if (!silent) status('Cancelled — adjust anything and hit Get Rizz again.', '');
  }

  function isVisionRun() {
    return !!(state.file || state.redactedDataUrl);
  }

  function renderLocalDemo(vibe, bold, msg, context, note) {
    var lines = window.RizzEngine.generateReplies({
      msg: msg,
      vibe: vibe,
      lang: state.lang,
      goal: 'auto',
      spicy: bold,
      length: 'balanced',
      exclude: []
    });
    state.lastReplies = lines.map(function (l) { return typeof l === 'string' ? l : l.text; });
    var copyAll = $('wmCopyAll');
    if (copyAll) copyAll.classList.toggle('hidden', state.lastReplies.length < 2);
    renderCards($('wmReplies'), state.lastReplies, {
      badges: ['BEST REPLY', 'REPLY #2', 'REPLY #3'],
      meta: vibe + ' · boldness ' + bold + '/5 (local engine)'
    });
    var openers = window.RizzEngine.generatePickups({ scenario: 'instagram', topic: msg, lang: state.lang });
    renderCards($('wmOpeners'), openers, { badges: ['BEST OPENER', 'OPENER #2', 'OPENER #3'], meta: 'local engine' });
    renderCards($('wmComebacks'), [], {});
    renderMeter(window.RizzEngine.analyzeInterest((context ? context + '\n' : '') + msg));
    $('wmReroll').classList.add('hidden');
    status(note || 'Local engine answered instantly — connect a key for AI-quality lines.', '');
  }

  function run(overrides, opts) {
    /* Re-submit while busy: kill the stale request first so it can never
       keep the UI locked. */
    if (state.busy) cancelRun(true);
    opts = opts || {};
    overrides = overrides || {};
    var vibe = overrides.vibe || state.vibe;
    var bold = overrides.bold != null ? overrides.bold : state.bold;
    var msg = $('wmMsg').value.trim();
    var context = $('wmContext').value.trim();
    var vision = !!(state.file || state.redactedDataUrl) && !opts.forceText;
    var myRun = ++state.runSeq;
    state.cancelled = false;
    state.controller = (typeof AbortController !== 'undefined') ? new AbortController() : null;

    if (!state.file && !msg) {
      status('Drop her screenshot or paste her last message first.', 'error');
      $('wmMsg').focus();
      return;
    }

    /* Live engine down? Serve the local engine instantly — never hang. */
    if (state.live === false && !vision) {
      renderLocalDemo(vibe, bold, msg, context);
      return;
    }

    var ceilingMs = vision ? VISION_TIMEOUT_MS + REPLY_TIMEOUT_MS : REPLY_TIMEOUT_MS;

    try {
      setBusy(true);
      $('wmReadPanel').classList.add('hidden');
      $('wmReroll').classList.add('hidden');
      startTimer(vision);
      if (vision) setScanning(true);
      armWatchdog(ceilingMs);
      skeletons($('wmReplies'));
      skeletons($('wmOpeners'));
      skeletons($('wmComebacks'));

      var payload = {
        msg: msg,
        context: context,
        vibe: vibe,
        lang: state.lang,
        spicy: bold
      };
      payload.reply_length = 'balanced';
      var thread = window.RizzEngine.detectThreadState(context, msg);
      payload.thread_state = thread || undefined;
      payload.style_dna = window.RizzStyleDNA || undefined;

      var task;
      if (vision) {
        var imgSrc = state.redactedDataUrl
          ? Promise.resolve(parseDataUrl(state.redactedDataUrl))
          : imageToUploadPayload(state.file, { maxDim: 960, quality: 0.72 });
        task = imgSrc.then(function (img) {
          if (myRun !== state.runSeq) { var st = new Error('stale'); st.stale = true; throw st; }
          payload.imageBase64 = img.imageBase64 || '';
          payload.mimeType = img.mimeType || 'image/jpeg';
          return post('/api/vision', payload, VISION_TIMEOUT_MS, state.controller);
        });
      } else {
        task = post('/api/reply', payload, REPLY_TIMEOUT_MS, state.controller);
      }

      task.then(function (data) {
        if (myRun !== state.runSeq) return;
        if (data.lastMessage && !msg) {
          $('wmMsg').value = String(data.lastMessage).slice(0, 300);
        }
        if (data.extractedChat && !context) {
          $('wmContext').value = String(data.extractedChat).slice(0, 4000);
        }

        var read = String(data.read || '').trim();
        var tip = String(data.tip || '').trim();
        if (read || tip) {
          $('wmRead').textContent = read || 'Her vibe is in focus';
          $('wmTip').textContent = tip;
          $('wmReadPanel').classList.remove('hidden');
        }

        var meta = vibe + ' · boldness ' + bold + '/5';
        state.lastReplies = (data.replies || []).map(String);
        var copyAll = $('wmCopyAll');
        if (copyAll) copyAll.classList.toggle('hidden', state.lastReplies.length < 2);
        var threadEl = $('wmThread');
        if (threadEl) {
          var t = window.RizzEngine.detectThreadState(context || ($('wmContext').value || ''), msg);
          threadEl.textContent = t && t.stage ? 'ARC ' + t.stage.toUpperCase().replace('_', ' ') + (t.callbacks && t.callbacks.length ? ' · CALLBACKS: ' + t.callbacks.join(', ').toUpperCase().slice(0, 60) : '') : '';
          threadEl.classList.toggle('hidden', !t || !t.stage || t.stage === 'banter' && !(t.callbacks && t.callbacks.length));
        }
        renderCards($('wmReplies'), data.replies, {
          badges: ['BEST REPLY', 'REPLY #2', 'REPLY #3'], meta: meta, vibes: data.vibes || [], metaList: Array.isArray(data.meta) ? data.meta : null
        });
        renderCards($('wmOpeners'), data.openers, {
          badges: ['BEST OPENER', 'OPENER #2', 'OPENER #3'], meta: 'personalized to her chat'
        });
        renderCards($('wmComebacks'), data.comebacks, {
          badges: ['COMEBACK #1', 'COMEBACK #2'], meta: 'witty & bold'
        });
        renderMeter(data.interest);
        $('wmReroll').classList.remove('hidden');
        status('Done — every line is tailored to her message ✨', '');
        hideActions();
        if (window.innerWidth < 1080 && $('wmReplies').scrollIntoView) {
          setTimeout(function () {
            try { $('wmReadPanel').scrollIntoView({ behavior: 'smooth', block: 'start' }); }
            catch (eScroll) { $('wmReadPanel').scrollIntoView(); }
          }, 120);
        }
      }).catch(function (err) {
        if (myRun !== state.runSeq) return;  /* a newer run owns the UI now */
        if (err && err.stale) return;

        state.lastReplies = [];
        var ca2 = $('wmCopyAll');
        if (ca2) ca2.classList.add('hidden');

        /* User cancelled: never nag, just reset quietly. */
        if (state.cancelled) {
          empty($('wmReplies'), 'Cancelled', 'Hit Get Rizz when you are ready.');
          empty($('wmOpeners'), '', '');
          empty($('wmComebacks'), '', '');
          return;
        }

        empty($('wmReplies'), 'Could not generate', 'Check your connection and try again.');
        empty($('wmOpeners'), '', '');
        empty($('wmComebacks'), '', '');

        var errMsg = String(err && err.message || 'error');
        if (err && (err.name === 'AbortError' || /aborted|timeout/i.test(errMsg))) {
          errMsg = 'no response in ' + Math.round((vision ? VISION_TIMEOUT_MS : REPLY_TIMEOUT_MS) / 1000) + 's';
        }
        if (err && err.detail) errMsg += ' [' + err.detail + ']';

        if (vision) {
          /* Screenshot path failed (timeout / 5xx / provider): fall back
             IMMEDIATELY — text engine when we have words, local engine
             otherwise. Skeletons never get to hang. */
          var msgNow = $('wmMsg').value.trim();
          if (msgNow) {
            status('Screenshot engine: ' + errMsg + ' — using the text engine instead.', 'working');
            run({ vibe: vibe, bold: bold }, { forceText: true });
          } else {
            renderLocalDemo(vibe, bold, msg, context,
              'Screenshot engine: ' + errMsg + ' — showing local lines. Paste her message as text for live ones.');
          }
          return;
        }

        status('Live engine: ' + errMsg + ' — tap Get Rizz to retry.', 'error');
        showActions({ retry: true });
      }).finally(function () {
        if (myRun !== state.runSeq) return;  /* never reset a newer run */
        hardReset();
        setBusy(false);
      });
    } catch (syncErr) {
      /* A synchronous bug must NEVER leave the UI locked — an undeclared
         variable once froze the timer at Working… 100s+ in production. */
      if (myRun !== state.runSeq) return;
      var sMsg = String(syncErr && syncErr.message || 'unknown error');
      hardReset('Engine error: ' + sMsg + ' — hit Get Rizz to retry.', 'error');
      empty($('wmReplies'), 'Could not generate', 'Hit Get Rizz to try again.');
      empty($('wmOpeners'), '', '');
      empty($('wmComebacks'), '', '');
      showActions({ retry: true });
    }
  }

  /* ---------- bindings ---------- */
  var drop = $('wmDrop');
  drop.addEventListener('click', function () { $('wmFile').click(); });
  ['dragover', 'dragleave', 'drop'].forEach(function (ev) {
    drop.addEventListener(ev, function (e) {
      e.preventDefault();
      drop.classList.toggle('drag', ev === 'dragover');
      if (ev === 'drop' && e.dataTransfer.files && e.dataTransfer.files[0]) setShot(e.dataTransfer.files[0]);
    });
  });
  $('wmFile').addEventListener('change', function () {
    if ($('wmFile').files && $('wmFile').files[0]) setShot($('wmFile').files[0]);
  });
  $('wmShotClear').addEventListener('click', function () { setShot(null); });

  $$('#wmExamples .chip').forEach(function (c) {
    c.addEventListener('click', function () {
      $('wmMsg').value = c.dataset.msg;
      status('Her message added — hit Get Rizz.', '');
    });
  });

  $$('#wmVibes .pill').forEach(function (b) {
    b.addEventListener('click', function () {
      $$('#wmVibes .pill').forEach(function (x) { x.classList.remove('active'); });
      b.classList.add('active');
      state.vibe = b.dataset.vibe;
    });
  });
  $$('#wmLangs button').forEach(function (b) {
    b.addEventListener('click', function () {
      $$('#wmLangs button').forEach(function (x) { x.classList.remove('active'); });
      b.classList.add('active');
      state.lang = b.dataset.lang;
    });
  });
  $('wmBold').addEventListener('input', function () {
    state.bold = parseInt($('wmBold').value, 10);
    $('wmBoldLabel').textContent = state.bold + '/5';
  });

  $('wmGo').addEventListener('click', function () { run(); });

  var wmCopyAll = $('wmCopyAll');
  if (wmCopyAll) {
    wmCopyAll.addEventListener('click', function () {
      if (!state.lastReplies.length) return;
      copyText(state.lastReplies.join('\n\n'));
    });
  }

  /* Cancel / Retry / Send-as-text — never leave the user stuck. */
  var wmCancel = $('wmCancel');
  if (wmCancel) wmCancel.addEventListener('click', function () { cancelRun(false); });
  var wmRetry = $('wmRetry');
  if (wmRetry) wmRetry.addEventListener('click', function () { run(); });
  var wmTextFallback = $('wmTextFallback');
  if (wmTextFallback) {
    wmTextFallback.addEventListener('click', function () {
      state.file = null;
      state.redactedDataUrl = '';
      run();
    });
  }

  /* Switching views kills any in-flight wingman request. */
  document.addEventListener('click', function (e) {
    if (state.busy && e.target && e.target.closest && e.target.closest('.nav-btn')) {
      cancelRun(true);
    }
  });
  $$('#wmReroll .chip').forEach(function (b) {
    b.addEventListener('click', function () {
      var mode = b.dataset.mode;
      var vibe = state.vibe, bold = state.bold;
      if (mode === 'bolder') { vibe = 'flirty'; bold = Math.min(5, bold + 1); }
      else if (mode === 'sweeter') { vibe = 'romantic'; bold = Math.max(1, bold - 1); }
      else if (mode === 'funnier') { vibe = 'funny'; }
      run({ vibe: vibe, bold: bold });
    });
  });

  document.addEventListener('keydown', function (e) {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter' && $('view-wingman').classList.contains('active')) {
      e.preventDefault();
      run();
    }
  });

  /* ---------- REDACTION TOOL ----------
     Draw charcoal boxes over names, numbers or photos BEFORE the
     screenshot is uploaded. The upload uses the redacted image only. */
  state.redact = { active: false, rects: [], drawing: null };

  function redactCanvas() { return $('wmRedactCanvas'); }

  function redactImgBox() {
    var img = $('wmShotImg');
    if (!img || !img.naturalWidth) return null;
    return img.getBoundingClientRect();
  }

  function redrawRedact() {
    var cv = redactCanvas();
    var box = redactImgBox();
    if (!cv || !box) return;
    var dpr = window.devicePixelRatio || 1;
    cv.width = Math.round(box.width * dpr);
    cv.height = Math.round(box.height * dpr);
    var ctx = cv.getContext('2d');
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, box.width, box.height);
    ctx.fillStyle = 'rgba(10,10,14,0.94)';
    state.redact.rects.forEach(function (r) {
      ctx.fillRect(r.x * box.width, r.y * box.height, r.w * box.width, r.h * box.height);
    });
    if (state.redact.drawing) {
      var d = state.redact.drawing;
      ctx.fillStyle = 'rgba(255,92,57,0.30)';
      ctx.fillRect(d.x * box.width, d.y * box.height, d.w * box.width, d.h * box.height);
    }
  }

  function composeRedacted() {
    state.redactedDataUrl = '';
    if (!state.file || !state.redact.rects.length) return;
    var url = null;
    try { url = (window.URL || window.webkitURL).createObjectURL(state.file); } catch (e) { return; }
    var img = new Image();
    img.onload = function () {
      try {
        var maxDim = 960;
        var scale = Math.min(1, maxDim / Math.max(img.naturalWidth, img.naturalHeight));
        var w = Math.max(1, Math.round(img.naturalWidth * scale));
        var h = Math.max(1, Math.round(img.naturalHeight * scale));
        var canvas = document.createElement('canvas');
        canvas.width = w; canvas.height = h;
        var ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, w, h);
        ctx.fillStyle = 'rgb(10,10,14)';
        state.redact.rects.forEach(function (r) {
          ctx.fillRect(Math.round(r.x * w), Math.round(r.y * h), Math.ceil(r.w * w), Math.ceil(r.h * h));
        });
        try { (window.URL || window.webkitURL).revokeObjectURL(url); } catch (e2) { /* ignore */ }
        state.redactedDataUrl = canvas.toDataURL('image/jpeg', 0.72);
        status('Redaction applied — the AI only sees the covered image.', '');
      } catch (e3) { state.redactedDataUrl = ''; }
    };
    img.onerror = function () { try { (window.URL || window.webkitURL).revokeObjectURL(url); } catch (e4) { /* ignore */ } };
    img.src = url;
  }

  function bindRedact() {
    var wrap = $('wmShotWrap');
    var cv = redactCanvas();
    if (!wrap || !cv) return;

    $('wmRedactBtn').addEventListener('click', function () {
      state.redact.active = !state.redact.active;
      wrap.classList.toggle('redacting', state.redact.active);
      cv.classList.toggle('hidden', !state.redact.active);
      this.textContent = state.redact.active ? 'Redacting — draw boxes, then Get Rizz' : 'Redact private info';
      if (!state.redact.active) { state.redact.drawing = null; redrawRedact(); }
    });

    $('wmRedactClear').addEventListener('click', function () {
      state.redact.rects = [];
      state.redactedDataUrl = '';
      redrawRedact();
      this.classList.add('hidden');
      status('Redaction cleared.', '');
    });

    function relPos(e) {
      var box = redactImgBox();
      if (!box) return null;
      return {
        x: Math.max(0, Math.min(1, (e.clientX - box.left) / box.width)),
        y: Math.max(0, Math.min(1, (e.clientY - box.top) / box.height))
      };
    }

    cv.addEventListener('pointerdown', function (e) {
      if (!state.redact.active) return;
      var p = relPos(e); if (!p) return;
      state.redact.drawing = { x: p.x, y: p.y, w: 0, h: 0 };
      cv.setPointerCapture && cv.setPointerCapture(e.pointerId);
      e.preventDefault();
    });
    cv.addEventListener('pointermove', function (e) {
      if (!state.redact.active || !state.redact.drawing) return;
      var p = relPos(e); if (!p) return;
      state.redact.drawing.w = p.x - state.redact.drawing.x;
      state.redact.drawing.h = p.y - state.redact.drawing.y;
      redrawRedact();
    });
    function finishDraw() {
      if (!state.redact.drawing) return;
      var d = state.redact.drawing;
      state.redact.drawing = null;
      if (Math.abs(d.w) > 0.01 && Math.abs(d.h) > 0.01) {
        state.redact.rects.push({
          x: Math.min(d.x, d.x + d.w), y: Math.min(d.y, d.y + d.h),
          w: Math.abs(d.w), h: Math.abs(d.h)
        });
        redrawRedact();
        composeRedacted();
        var clr = $('wmRedactClear');
        if (clr) clr.classList.remove('hidden');
      } else redrawRedact();
    }
    cv.addEventListener('pointerup', finishDraw);
    cv.addEventListener('pointerleave', function () { if (state.redact.drawing) finishDraw(); });
    window.addEventListener('resize', function () { if (state.redact.rects.length || state.redact.active) redrawRedact(); });
  }
  bindRedact();

  /* Keep the sidebar honest about live mode — shared single-flight health */
  window.RizzShared.healthSync(function (d) {
    state.live = !!(d && d.live);
    var setup = $('aiSetupBtn');
    var note = document.querySelector('.side-note');
    if (d && d.live) {
      if (setup) setup.classList.add('hidden');
      if (note) note.textContent = 'Adaptive response engine active — screenshots and replies are handled server-side.';
    } else {
      if (setup) setup.classList.remove('hidden');
      if (note) note.textContent = 'Add your key to enable live mode. It works offline without one.';
    }
  });
})();
