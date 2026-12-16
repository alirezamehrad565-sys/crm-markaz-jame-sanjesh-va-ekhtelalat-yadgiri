/*
 * پیش‌درآمد صفحه — پل fetch به Worker موتور (موج ۶)
 * مسیرهای /api/* و موتور بازی به worker می‌روند؛ بقیه استاتیک (WebViewAssetLoader).
 * پایداری: AndroidBridge (اندروید) یا localStorage (تست/حالت وب).
 */
(function () {
  'use strict';

  try {
    if (!window.process) window.process = {
      env: { NODE_ENV: 'production' }, version: 'v22.0.0', platform: 'browser', argv: [],
      nextTick: function (f) { Promise.resolve().then(f); }, cwd: function () { return '/'; }
    };
    if (!window.caches) window.caches = {};
    if (!window.caches.default) window.caches.default = { match: async function () { return undefined; }, put: async function () {} };
  } catch (e) {}
  try { navigator.serviceWorker.register = function () { return Promise.reject(new Error('offline-shell')); }; } catch (e) {}
  // beacon‌های ناظر را در حالت آفلاین بی‌اثر می‌کنیم
  try { navigator.sendBeacon = function () { return true; }; } catch (e) {}

  var nativeFetch = window.fetch.bind(window);
  var seq = 0;
  var pending = new Map();
  var worker = null;
  var readyPromise = null;

  function pickBridge() {
    if (typeof window.AndroidBridge !== 'undefined' && window.AndroidBridge.loadDb) return window.AndroidBridge;
    var KEY = 'center.d1.b64';
    return {
      loadDb: function () { try { return window.localStorage.getItem(KEY); } catch (e) { return null; } },
      saveDb: function (b64) { try { window.localStorage.setItem(KEY, b64); } catch (e) {} },
    };
  }

  function pathOf(url) {
    try { var u = new URL(url, location.origin); return u.pathname + (u.search || ''); } catch (e) { return String(url); }
  }
  function isEnginePath(p) {
    return p.indexOf('/api/') === 0 || p === '/api' ||
      p.indexOf('/games-engine/') === 0 || p.indexOf('/api/games') === 0 || p.indexOf('/engine-api/') === 0;
  }

  function ensureWorker() {
    if (readyPromise) return readyPromise;
    readyPromise = new Promise(function (resolve, reject) {
      var bridge = pickBridge();
      var w = new Worker('/engine/engine-worker.js', { type: 'module' });
      worker = w;
      w.onmessage = function (ev) {
        var m = ev.data;
        if (m.type === 'READY') { resolve(); return; }
        if (m.type === 'BOOTERR') { console.log('[engine] BOOTERR', m.msg); reject(new Error(m.msg)); return; }
        if (m.type === 'RES') {
          try {
            if (m.sessionToken) window.localStorage.setItem('center.session', m.sessionToken);
            else if (m.sessionToken === null && window.localStorage.getItem('center.session')) window.localStorage.removeItem('center.session');
          } catch (e) {}
          var p = pending.get(m.id);
          if (p) { pending.delete(m.id); p(m); }
          return;
        }
        if (m.type === 'LOG') { try { console.log('[engine]', m.msg); } catch (e) {} }
        if (m.type === 'DBSAVE') {
          try { bridge.saveDb(m.b64); console.log('[engine] DBSAVE page saved', m.b64.length); }
          catch (e) { console.log('[engine] DBSAVE saveDb fail', String(e)); }
        }
        if (m.type === 'SESSION') {
          try {
            if (m.token) window.localStorage.setItem('center.session', m.token);
            else window.localStorage.removeItem('center.session');
          } catch (e) {}
        }
      };
      w.onerror = function (e) { reject(new Error('worker error: ' + (e.message || 'unknown'))); };
      var dbB64 = null;
      try { dbB64 = bridge.loadDb(); } catch (e) {}
      var savedToken = null;
      try { savedToken = window.localStorage.getItem('center.session'); } catch (e) {}
      w.postMessage({ type: 'INIT', dbB64: dbB64, token: savedToken });
    });
    return readyPromise;
  }

  function callEngine(path, input, init) {
    return ensureWorker().then(function () {
      return new Promise(function (resolve, reject) {
        var id = 'r' + (++seq);
        var method = (init && init.method) || (typeof input === 'object' && input && input.method) || 'GET';
        var headers = {};
        var h = (init && init.headers) || (typeof input === 'object' && input && input.headers) || undefined;
        if (h) {
          if (typeof h.forEach === 'function') h.forEach(function (v, k) { headers[k] = v; });
          else Object.keys(h).forEach(function (k) { headers[k] = h[k]; });
        }
        var body = (init && init.body);
        if (body === undefined && typeof input === 'object' && input && typeof input.clone === 'function') {
          // Request object — هم‌مسیر است
          input.clone().text().then(function (t) {
            send(id, method, path, headers, t);
          }, function () { send(id, method, path, headers, null); });
        } else {
          send(id, method, path, headers, body);
        }
        function send(id2, m2, path2, h2, b2) {
          var b64 = null;
          if (b2 !== null && b2 !== undefined) {
            if (typeof b2 === 'string') b64 = btoa(unescape(encodeURIComponent(b2)));
            else if (b2 instanceof Uint8Array) b64 = bytesToB64(b2);
            else if (b2 instanceof ArrayBuffer) b64 = bytesToB64(new Uint8Array(b2));
            else if (b2 instanceof Blob) b2.arrayBuffer().then(function (ab) { b64 = bytesToB64(new Uint8Array(ab)); dispatch(id2); });
            else if (b2 instanceof FormData) { reject(new Error('formData over engine bridge unsupported')); return; }
          }
          dispatch(id2);
          function bytesToB64(bytes) {
            var s = ''; var CH = 0x8000;
            for (var i = 0; i < bytes.length; i += CH) s += String.fromCharCode.apply(null, bytes.subarray(i, i + CH));
            return btoa(s);
          }
          function dispatch(id3) {
            pending.set(id3, function (m) {
              var bodyBytes = m.bodyB64 ? base64ToBytes(m.bodyB64) : new Uint8Array(0);
              var outHeaders = new Headers();
              Object.keys(m.headers || {}).forEach(function (k) { try { outHeaders.set(k, m.headers[k]); } catch (e) {} });
              resolve(new Response(bodyBytes.slice().buffer, { status: m.status, headers: outHeaders }));
            });
            worker.postMessage({ type: 'REQ', id: id3, method: m2, path: path2, headers: h2, bodyB64: b64 });
          }
          function base64ToBytes(b64) {
            var s = atob(b64); var out = new Uint8Array(s.length);
            for (var i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
            return out;
          }
        }
      });
    });
  }

  window.fetch = function (input, init) {
    var p = pathOf(typeof input === 'string' ? input : (input && input.url) || '');
    if (isEnginePath(p)) return callEngine(p, input, init);
    return nativeFetch(input, init);
  };
})();
