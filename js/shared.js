/* ============================================================
   RIZZIFY — Shared client module
   ------------------------------------------------------------   One source of truth for toast, clipboard, API posting,
   screenshot preprocessing and live-engine health sync.
   app.js and wingman.js both consume this — no duplicate
   listeners, no racing /api/health calls.
   ============================================================ */

window.RizzShared = (function () {
  'use strict';

  function $(id) { return document.getElementById(id); }

  /* ---------- toast ---------- */
  var toastEl = null;
  var toastTimer = null;
  function toast(msg) {
    toastEl = toastEl || $('toast');
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove('show'); }, 2300);
  }

  /* ---------- clipboard ---------- */
  function copyText(txt, doneMsg) {
    function done() { toast(doneMsg || 'Copied — go send it'); }
    function fallback() {
      var ta = document.createElement('textarea');
      ta.value = txt;
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand('copy'); done(); }
      catch (e) { toast('Copy failed — select the text and copy manually'); }
      document.body.removeChild(ta);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(txt).then(done).catch(fallback);
    } else fallback();
  }

  /* ---------- API post with timeout + external cancel support ----------
     Pass an AbortController as `externalCtl` to cancel a request from
     the UI (Cancel button, view switch, re-submit). The internal timer
     aborts the SAME controller, so one code path handles both. */
  function apiPost(path, body, timeoutMs, externalCtl) {
    return new Promise(function (resolve, reject) {
      var ctl = (externalCtl && typeof externalCtl.abort === 'function')
        ? externalCtl
        : (typeof AbortController !== 'undefined' ? new AbortController() : null);
      var timer = setTimeout(function () { if (ctl) ctl.abort(); }, timeoutMs || 45000);
      fetch(path, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        signal: ctl ? ctl.signal : undefined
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

  /* ---------- live-engine health (single flight, many subscribers) ---------- */
  var healthPromise = null;
  var healthSubs = [];
  var healthDone = false;
  function healthSync(onData) {
    if (onData && healthDone) {
      /* Late subscriber still gets the cached answer. */
      healthPromise.then(onData).catch(function () {});
      return;
    }
    if (onData) healthSubs.push(onData);
    if (healthPromise) return;
    healthPromise = fetch('/api/health')
      .then(function (r) { return r.json(); })
      .then(function (data) {
        healthDone = true;
        healthSubs.forEach(function (fn) { try { fn(data); } catch (e) { /* one bad view never blocks the rest */ } });
        healthSubs = [];
        return data;
      })
      .catch(function () {
        healthDone = true;
        healthSubs.forEach(function (fn) { try { fn(null); } catch (e) { /* ignore */ } });
        healthSubs = [];
        return null;
      });
  }

  /* ---------- screenshot preprocessing ---------- */
  function readFileAsDataURL(file) {
    return new Promise(function (resolve, reject) {
      var r = new FileReader();
      r.onload = function () { resolve(r.result); };
      r.onerror = reject;
      r.readAsDataURL(file);
    });
  }

  function parseDataUrl(dataUrl) {
    var s = String(dataUrl || '');
    var comma = s.indexOf(',');
    var head = comma === -1 ? s : s.slice(0, comma);
    var mime = head.replace(/^data:/i, '').split(';')[0].trim().toLowerCase();
    if (mime === 'image/jpg') mime = 'image/jpeg';
    return { mimeType: mime, imageBase64: comma === -1 ? '' : s.slice(comma + 1) };
  }

  /* Resize + re-encode before upload so big phone screenshots never hit
     the serverless payload limit. `source` may be a File or a ready
     data URL (used after client-side redaction). */
  function imageToUploadPayload(source, opts) {
    var maxDim = (opts && opts.maxDim) || 1568;
    var quality = (opts && typeof opts.quality === 'number') ? opts.quality : 0.85;
    function fromDataUrl(dataUrl) {
      var p = parseDataUrl(dataUrl);
      if (source && typeof source === 'object' && source.type && !p.mimeType) {
        p.mimeType = String(source.type).toLowerCase();
      }
      return p;
    }
    function fallback() {
      if (typeof source === 'string') return Promise.resolve(fromDataUrl(source));
      return readFileAsDataURL(source).then(fromDataUrl);
    }
    var url = null;
    try { url = (window.URL || window.webkitURL).createObjectURL(source); } catch (err) { /* data URL path */ }
    if (!url || typeof Image === 'undefined') return fallback();
    return new Promise(function (resolve) {
      var img = new Image();
      img.onload = function () {
        try {
          var scale = Math.min(1, maxDim / Math.max(img.naturalWidth || img.width, img.naturalHeight || img.height));
          var w = Math.max(1, Math.round((img.naturalWidth || img.width) * scale));
          var h = Math.max(1, Math.round((img.naturalHeight || img.height) * scale));
          var canvas = document.createElement('canvas');
          canvas.width = w; canvas.height = h;
          canvas.getContext('2d').drawImage(img, 0, 0, w, h);
          try { (window.URL || window.webkitURL).revokeObjectURL(url); } catch (e2) { /* ignore */ }
          resolve(parseDataUrl(canvas.toDataURL('image/jpeg', quality)));
        } catch (e3) {
          if (typeof source === 'string') resolve(fromDataUrl(source));
          else readFileAsDataURL(source).then(fromDataUrl).then(resolve);
        }
      };
      img.onerror = function () {
        if (typeof source === 'string') resolve(fromDataUrl(source));
        else readFileAsDataURL(source).then(fromDataUrl).then(resolve);
      };
      img.src = url;
    });
  }

  return {
    toast: toast,
    copyText: copyText,
    apiPost: apiPost,
    healthSync: healthSync,
    readFileAsDataURL: readFileAsDataURL,
    parseDataUrl: parseDataUrl,
    imageToUploadPayload: imageToUploadPayload
  };
})();
