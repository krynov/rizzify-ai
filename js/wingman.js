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

  var state = { vibe: 'smooth', lang: 'english', bold: 3, file: null, busy: false, lastReplies: [] };

  function toast(msg) {
    var t = $('toast');
    if (!t) return;
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(t._timer);
    t._timer = setTimeout(function () { t.classList.remove('show'); }, 2300);
  }

  function copyText(txt) {
    function done() { toast('Copied — go send it'); }
    function fallback() {
      var ta = document.createElement('textarea');
      ta.value = txt; document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); done(); }
      catch (e) { toast('Copy failed — select the text manually'); }
      document.body.removeChild(ta);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(txt).then(done).catch(fallback);
    } else fallback();
  }

  function post(path, body, timeoutMs) {
    return new Promise(function (resolve, reject) {
      var controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
      var timer = setTimeout(function () { if (controller) controller.abort(); }, timeoutMs || 90000);
      fetch(path, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        signal: controller ? controller.signal : undefined
      })
        .then(function (r) {
          return r.json().catch(function () { return {}; }).then(function (data) {
            if (!r.ok || data.ok === false) {
              var e = new Error(data.message || data.error || ('HTTP ' + r.status));
              e.status = r.status;
              if (data.detail) e.detail = String(data.detail).slice(0, 160);
              throw e;
            }
            return data;
          });
        })
        .then(function (data) { clearTimeout(timer); resolve(data); })
        .catch(function (err) { clearTimeout(timer); reject(err); });
    });
  }

  function status(text, cls) {
    var el = $('wmStatus');
    el.className = 'inline-status' + (cls ? ' ' + cls : '');
    el.textContent = text || '';
  }

  function parseDataUrl(dataUrl) {
    var s = String(dataUrl || '');
    var comma = s.indexOf(',');
    var head = comma === -1 ? s : s.slice(0, comma);
    var mime = head.replace(/^data:/i, '').split(';')[0].trim().toLowerCase();
    if (mime === 'image/jpg') mime = 'image/jpeg';
    return { mimeType: mime, imageBase64: comma === -1 ? '' : s.slice(comma + 1) };
  }

  function readFileAsDataURL(file) {
    return new Promise(function (resolve, reject) {
      var r = new FileReader();
      r.onload = function () { resolve(r.result); };
      r.onerror = reject;
      r.readAsDataURL(file);
    });
  }

  /* Resize + re-encode before upload so big phone screenshots never hit
     the serverless payload limit. */
  function imageToUploadPayload(file) {
    function fallback() {
      return readFileAsDataURL(file).then(function (dataUrl) {
        var p = parseDataUrl(dataUrl);
        if (!p.mimeType) p.mimeType = String(file.type || '').toLowerCase();
        return p;
      });
    }
    return new Promise(function (resolve) {
      var url = null;
      try { url = (window.URL || window.webkitURL).createObjectURL(file); } catch (err) { /* ignore */ }
      if (!url || typeof Image === 'undefined') { resolve(fallback()); return; }
      var img = new Image();
      img.onload = function () {
        try {
          var maxDim = 1568;
          var scale = Math.min(1, maxDim / Math.max(img.naturalWidth || img.width, img.naturalHeight || img.height));
          var w = Math.max(1, Math.round((img.naturalWidth || img.width) * scale));
          var h = Math.max(1, Math.round((img.naturalHeight || img.height) * scale));
          var canvas = document.createElement('canvas');
          canvas.width = w; canvas.height = h;
          canvas.getContext('2d').drawImage(img, 0, 0, w, h);
          try { (window.URL || window.webkitURL).revokeObjectURL(url); } catch (e2) { /* ignore */ }
          resolve(parseDataUrl(canvas.toDataURL('image/jpeg', 0.85)));
        } catch (e3) { resolve(fallback()); }
      };
      img.onerror = function () { resolve(fallback()); };
      img.src = url;
    });
  }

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
    var reader = new FileReader();
    reader.onload = function (e) {
      $('wmShotImg').src = e.target.result;
      $('wmDrop').classList.add('hidden');
      wrap.classList.remove('hidden');
      status('Screenshot attached — hit Get Rizz to read it and generate everything.', '');
    };
    reader.readAsDataURL(state.file);
  }

  function run(overrides) {
    if (state.busy) return;
    overrides = overrides || {};
    var vibe = overrides.vibe || state.vibe;
    var bold = overrides.bold != null ? overrides.bold : state.bold;
    var msg = $('wmMsg').value.trim();
    var context = $('wmContext').value.trim();
    if (!state.file && !msg) {
      status('Drop her screenshot or paste her last message first.', 'error');
      $('wmMsg').focus();
      return;
    }

    state.busy = true;
    $('wmGo').disabled = true;
    $('wmGo').textContent = 'Reading her vibe...';
    $('wmReadPanel').classList.add('hidden');
    $('wmReroll').classList.add('hidden');
    status(state.file ? 'Reading your screenshot and crafting rizz...' : 'Crafting replies, pickup lines and comebacks...', 'working');
    skeletons($('wmReplies'));
    skeletons($('wmOpeners'));
    skeletons($('wmComebacks'));

    var payload = {
      msg: msg,
      context: context,
      vibe: vibe,
      lang: state.lang,
      spicy: bold,
      reply_length: 'balanced'
    };

    var task = state.file
      ? imageToUploadPayload(state.file).then(function (img) {
          payload.imageBase64 = img.imageBase64 || '';
          payload.mimeType = img.mimeType || 'image/jpeg';
          return post('/api/vision', payload, 90000);
        })
      : post('/api/reply', payload, 60000);

    task.then(function (data) {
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
      renderCards($('wmReplies'), data.replies, {
        badges: ['BEST REPLY', 'REPLY #2', 'REPLY #3'], meta: meta, vibes: data.vibes || []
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
      if (window.innerWidth < 1080 && $('wmReplies').scrollIntoView) {
        setTimeout(function () {
          try { $('wmReadPanel').scrollIntoView({ behavior: 'smooth', block: 'start' }); }
          catch (eScroll) { $('wmReadPanel').scrollIntoView(); }
        }, 120);
      }
    }).catch(function (err) {
      state.lastReplies = [];
      var ca2 = $('wmCopyAll');
      if (ca2) ca2.classList.add('hidden');
      empty($('wmReplies'), 'Could not generate', 'Check your connection and try again.');
      empty($('wmOpeners'), '', '');
      empty($('wmComebacks'), '', '');
      status('Live engine: ' + (err.message || 'error') + (err.detail ? ' [' + err.detail + ']' : '') + ' — tap Get Rizz to retry.', 'error');
    }).finally(function () {
      state.busy = false;
      $('wmGo').disabled = false;
      $('wmGo').textContent = '✨ Get Rizz';
    });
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

  /* Keep the sidebar honest about live mode */
  fetch('/api/health').then(function (r) { return r.json(); }).then(function (d) {
    var setup = $('aiSetupBtn');
    var note = document.querySelector('.side-note');
    if (d && d.live) {
      if (setup) setup.classList.add('hidden');
      if (note) note.textContent = 'Live AI engine connected. Screenshots and replies are powered by Gemini.';
    } else {
      if (setup) setup.classList.remove('hidden');
      if (note) note.textContent = 'Add your key to enable live mode. Demo mode works without one.';
    }
  }).catch(function () {});
})();
