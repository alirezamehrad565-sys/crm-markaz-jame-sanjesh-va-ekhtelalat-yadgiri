(function () {
  'use strict';

  var PENDING_KEY = '__arcade_bridge_pending';
  var MAX_DURATION_MS = 3600000;

  var win = window;

  function storage() {
    try {
      var ls = win.localStorage;
      if (ls && typeof ls.getItem === 'function' && typeof ls.setItem === 'function' && typeof ls.removeItem === 'function') {
        return ls;
      }
    } catch (err) {}
    return null;
  }

  function decodePart(part) {
    try {
      return decodeURIComponent(String(part).replace(/\+/g, ' '));
    } catch (err) {
      return String(part);
    }
  }

  function parseSearch(search) {
    var out = {};
    try {
      var query = String(search || '');
      if (query.charAt(0) === '?') { query = query.slice(1); }
      if (!query) { return out; }
      var parts = query.split('&');
      for (var i = 0; i < parts.length; i++) {
        if (!parts[i]) { continue; }
        var eq = parts[i].indexOf('=');
        var rawKey = eq === -1 ? parts[i] : parts[i].slice(0, eq);
        var rawVal = eq === -1 ? '' : parts[i].slice(eq + 1);
        var key = decodePart(rawKey);
        if (key && !(key in out)) { out[key] = decodePart(rawVal); }
      }
    } catch (err) {}
    return out;
  }

  function parseIndex(raw) {
    try {
      if (raw === undefined || raw === null || raw === '') { return null; }
      var num = parseInt(raw, 10);
      if (isFinite(num)) { return num; }
    } catch (err) {}
    return null;
  }

  function currentPath() {
    try {
      return String(win.location.pathname || '');
    } catch (err) {
      return '';
    }
  }

  function slugFromPath(pathname) {
    try {
      var segments = String(pathname || '').split('/');
      for (var i = 0; i < segments.length - 1; i++) {
        if (segments[i] === 'arcade' && segments[i + 1]) { return segments[i + 1]; }
      }
    } catch (err) {}
    return null;
  }

  function currentSlug() {
    return slugOverride || slugFromPath(currentPath());
  }

  function nowMs() {
    try {
      var perf = win.performance;
      if (perf && typeof perf.now === 'function') { return perf.now(); }
    } catch (err) {}
    try {
      if (typeof performance !== 'undefined' && performance && typeof performance.now === 'function') { return performance.now(); }
    } catch (err) {}
    return Date.now();
  }

  function utf8Bytes(text) {
    var out = [];
    var i = 0;
    while (i < text.length) {
      var code = text.charCodeAt(i);
      if (code >= 55296 && code <= 56319 && i + 1 < text.length) {
        var low = text.charCodeAt(i + 1);
        if (low >= 56320 && low <= 57343) {
          code = 65536 + ((code - 55296) << 10) + (low - 56320);
          i += 2;
        } else {
          code = 65533;
          i += 1;
        }
      } else {
        if (code >= 55296 && code <= 57343) { code = 65533; }
        i += 1;
      }
      if (code < 128) {
        out.push(code);
      } else if (code < 2048) {
        out.push(192 | (code >> 6), 128 | (code & 63));
      } else if (code < 65536) {
        out.push(224 | (code >> 12), 128 | ((code >> 6) & 63), 128 | (code & 63));
      } else {
        out.push(240 | (code >> 18), 128 | ((code >> 12) & 63), 128 | ((code >> 6) & 63), 128 | (code & 63));
      }
    }
    return new Uint8Array(out);
  }

  function bytesToHex(bytes) {
    var table = '0123456789abcdef';
    var out = '';
    for (var i = 0; i < bytes.length; i++) {
      out += table.charAt((bytes[i] >> 4) & 15) + table.charAt(bytes[i] & 15);
    }
    return out;
  }

  function resolveSubtle() {
    try {
      var own = win.crypto;
      if (own && own.subtle && typeof own.subtle.digest === 'function') { return own.subtle; }
    } catch (err) {}
    try {
      if (typeof crypto !== 'undefined' && crypto && crypto.subtle && typeof crypto.subtle.digest === 'function') { return crypto.subtle; }
    } catch (err) {}
    return null;
  }

  function resolveFetch() {
    try {
      if (win && typeof win.fetch === 'function') { return win.fetch; }
    } catch (err) {}
    try {
      if (typeof fetch === 'function') { return fetch; }
    } catch (err) {}
    return null;
  }

  var params = parseSearch(win.location && win.location.search);

  try {
    var embedDocEl = win.document && win.document.documentElement;
    if (embedDocEl) {
      if (params.theme === 'dark') { embedDocEl.setAttribute('data-sd-theme', 'dark'); }
      if (params.embed === '1') { embedDocEl.setAttribute('data-sd-embed', '1'); }
    }
  } catch (embedAttrErr) {}

  var token = params.bridge ? String(params.bridge) : null;
  var activityIndex = parseIndex(params.ai);
  var slugOverride = params.slug ? String(params.slug) : null;
  var startedAt = null;
  var delivered = false;
  var latched = false;
  var lastPayload = null;
  var hashHex = null;
  var hashJob = null;

  function tokenHash() {
    if (hashHex !== null) { return Promise.resolve(hashHex); }
    if (hashJob !== null) { return hashJob; }
    hashJob = Promise.resolve().then(function () {
      var subtle = resolveSubtle();
      if (!subtle || !token) { return null; }
      return subtle.digest('SHA-256', utf8Bytes(token)).then(function (buf) {
        try {
          hashHex = bytesToHex(new Uint8Array(buf));
          return hashHex;
        } catch (err) {
          return null;
        }
      }).catch(function () {
        return null;
      });
    }).catch(function () {
      return null;
    });
    return hashJob;
  }

  function measureDuration() {
    var duration = 0;
    try {
      if (startedAt !== null) { duration = nowMs() - startedAt; }
      if (!isFinite(duration) || duration < 0) { duration = 0; }
      duration = Math.round(duration);
      if (duration > MAX_DURATION_MS) { duration = MAX_DURATION_MS; }
    } catch (err) {
      duration = 0;
    }
    return duration;
  }

  function deviceKind() {
    try {
      if (typeof win.matchMedia === 'function' && win.matchMedia('(pointer: coarse)').matches) { return 'touch'; }
      if ('ontouchstart' in win) { return 'touch'; }
    } catch (err) {}
    return 'mouse';
  }

  function localHour() {
    try {
      var hour = new Date().getHours();
      if (typeof hour === 'number' && isFinite(hour) && hour >= 0 && hour <= 23) { return hour; }
    } catch (err) {}
    return null;
  }

  function stampContext(body) {
    try {
      if (!body || typeof body !== 'object') { return; }
      if (!body.metrics || typeof body.metrics !== 'object' || Object.prototype.toString.call(body.metrics) === '[object Array]') { body.metrics = {}; }
      var prefix = /^sd-/.test(String(body.game_slug || '')) ? 'sd_ctx_' : 'ctx_';
      body.metrics[prefix + 'device'] = deviceKind();
      var hour = localHour();
      if (hour !== null) { body.metrics[prefix + 'hour_local'] = hour; }
    } catch (err) {}
  }

  function clonePayload(payload) {
    try {
      if (payload === null || typeof payload !== 'object' || Object.prototype.toString.call(payload) === '[object Array]') { return null; }
      var out = {};
      for (var key in payload) {
        if (Object.prototype.hasOwnProperty.call(payload, key) && key !== 'duration_ms') {
          out[key] = payload[key];
        }
      }
      return out;
    } catch (err) {
      return null;
    }
  }

  function resultsUrl() {
    return '/api/arcade/' + encodeURIComponent(token) + '/results';
  }

  function sendReport(json) {
    return new Promise(function (resolve) {
      var send = resolveFetch();
      if (!send || !token) { resolve(false); return; }
      try {
        var job = send(resultsUrl(), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'omit',
          keepalive: true,
          body: json
        });
        if (!job || typeof job.then !== 'function') { resolve(false); return; }
        job.then(function (response) {
          try {
            resolve(!!response && (response.ok === true || (typeof response.status === 'number' && response.status >= 200 && response.status < 300)));
          } catch (err) {
            resolve(false);
          }
        }).catch(function () {
          resolve(false);
        });
      } catch (err) {
        resolve(false);
      }
    });
  }

  function queuePending(json) {
    return tokenHash().then(function (hex) {
      var ls = storage();
      if (!hex || !ls) { return false; }
      try {
        ls.setItem(PENDING_KEY, JSON.stringify({ token_hash: hex, payload: JSON.parse(json) }));
        return true;
      } catch (err) {
        return false;
      }
    });
  }

  function retryPending() {
    try {
      var ls = storage();
      if (!ls) { return; }
      var raw = ls.getItem(PENDING_KEY);
      if (!raw) { return; }
      var record = null;
      try { record = JSON.parse(raw); } catch (err) { record = null; }
      if (!record || typeof record !== 'object' || !record.payload || typeof record.payload !== 'object') { return; }
      tokenHash().then(function (hex) {
        try {
          if (!hex || record.token_hash !== hex) { return; }
          var json = null;
          try { json = JSON.stringify(record.payload); } catch (err2) { json = null; }
          if (json === null) {
            try { ls.removeItem(PENDING_KEY); } catch (err3) {}
            return;
          }
          sendReport(json).then(function (ok) {
            try {
              if (ok) { ls.removeItem(PENDING_KEY); }
            } catch (err3) {}
          }).catch(function () {});
        } catch (err2) {}
      }).catch(function () {});
    } catch (err) {}
  }

  function postToParent(message) {
    try {
      var parentWin = win.parent;
      if (parentWin && typeof parentWin.postMessage === 'function') {
        parentWin.postMessage(message, win.location.origin);
      }
    } catch (err) {}
  }

  function maybeSeqDone(body) {
    try {
      if (!token || !body || body.end_state !== 'completed') { return; }
      postToParent({ type: 'seq_done', index: activityIndex });
    } catch (err) {}
  }

  function idleSend(json) {
    try {
      var nav = win.navigator;
      if (nav && typeof nav.sendBeacon === 'function') {
        var body = json;
        try {
          var BlobCtor = win.Blob;
          if (typeof BlobCtor === 'function') { body = new BlobCtor([json], { type: 'application/json' }); }
        } catch (err) {}
        var queuedByBeacon = false;
        try { queuedByBeacon = nav.sendBeacon(resultsUrl(), body) === true; } catch (err2) { queuedByBeacon = false; }
        if (queuedByBeacon) { return true; }
      }
    } catch (err) {}
    try {
      var send = resolveFetch();
      if (send) {
        var job = send(resultsUrl(), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'omit',
          keepalive: true,
          body: json
        });
        if (job && typeof job.catch === 'function') { job.catch(function () {}); }
        return true;
      }
    } catch (err) {}
    try { queuePending(json); } catch (err) {}
    return false;
  }

  function buildAbandonedBody() {
    var body = clonePayload(lastPayload);
    if (body === null) {
      body = {
        schema_version: 1,
        game_slug: currentSlug(),
        level_index: null,
        end_state: 'abandoned',
        score_raw: null,
        age_years: null,
        metrics: {}
      };
    }
    body.end_state = 'abandoned';
    body.duration_ms = measureDuration();
    stampContext(body);
    return body;
  }

  function pendingForThisToken() {
    try {
      if (hashHex === null) { return null; }
      var ls = storage();
      if (!ls) { return null; }
      var raw = ls.getItem(PENDING_KEY);
      if (!raw) { return null; }
      var record = null;
      try { record = JSON.parse(raw); } catch (err) { record = null; }
      if (!record || typeof record !== 'object' || !record.payload || typeof record.payload !== 'object' || record.token_hash !== hashHex) { return null; }
      return record.payload;
    } catch (err) {
      return null;
    }
  }

  function onIdleEnd() {
    try {
      if (!token || latched || startedAt === null || delivered) { return; }
      latched = true;
      var queued = pendingForThisToken();
      if (queued !== null) {
        idleSend(JSON.stringify(queued));
        return;
      }
      idleSend(JSON.stringify(buildAbandonedBody()));
    } catch (err) {}
  }

  function begin() {
    try {
      if (startedAt === null) { startedAt = nowMs(); }
      if (token) { retryPending(); }
    } catch (err) {}
  }

  function report(payload) {
    return new Promise(function (resolve) {
      var finish = function (sent, queued) {
        try { resolve({ sent: sent === true, queued: queued === true }); } catch (err) {}
      };
      try {
        var body = clonePayload(payload);
        if (body === null || !token) { finish(false, false); return; }
        body.duration_ms = measureDuration();
        stampContext(body);
        if (lastPayload === null) { lastPayload = clonePayload(payload); }
        var json = null;
        try { json = JSON.stringify(body); } catch (err2) { json = null; }
        if (json === null) { finish(false, false); return; }
        var afterSend = function (sent) {
          if (sent) {
            delivered = true;
            maybeSeqDone(body);
            finish(true, false);
            return;
          }
          queuePending(json).then(function (stored) {
            maybeSeqDone(body);
            finish(false, stored === true);
          }).catch(function () {
            finish(false, false);
          });
        };
        sendReport(json).then(afterSend, function () {
          afterSend(false);
        });
      } catch (err) {
        finish(false, false);
      }
    });
  }

  function context() {
    try {
      return {
        in_session: token !== null,
        game_slug: currentSlug(),
        activity_index: activityIndex
      };
    } catch (err) {
      return { in_session: false, game_slug: null, activity_index: null };
    }
  }

  try {
    if (win && typeof win.addEventListener === 'function') { win.addEventListener('pagehide', onIdleEnd); }
    var doc = win.document;
    if (doc && typeof doc.addEventListener === 'function') {
      doc.addEventListener('visibilitychange', function () {
        try {
          if (doc.visibilityState === 'hidden') { onIdleEnd(); }
        } catch (err) {}
      });
    }
  } catch (err) {}

  try {
    win.ArcadeBridge = { begin: begin, report: report, context: context };
  } catch (err) {}
}());
