/*
 * موتور محلی در Web Worker — globals تمیز مثل runtime ابر (موج ۶)
 * پروتکل پیام:
 *   INIT {dbB64|null}   → آماده‌سازی (مهاجرت + سید) → READY {ok} یا BOOTERR {msg}
 *   REQ {id, method, path, headers, bodyB64|null}  → RES {id, status, headers, bodyB64, cookies}
 *   DBSAVE {b64}        → صفحه ذخیره می‌کند (خروجی از worker)
 */
import { initSqlJs } from '/engine/sql-wasm.esm.js';
import {
  bytesToB64, b64ToBytes, makeD1, applyMigrations, seedIfEmpty, installRuntimeShims,
} from '/engine/engine-core.js';

installRuntimeShims(self);

let ready = false;
let sessionToken = null; // مرورگر هدر Cookie را روی Request حذف می‌کند — مسیر Bearer میدل‌ویر (از صفحه بازیابی می‌شود)
let db = null;
let mainMod = null;
let gamesMod = null;
let mainEnv = null;
let gamesEnv = null;
let persistOnMutate = null;

const ctx = {
  waitUntil(p) { try { Promise.resolve(p).catch(() => {}); } catch (e) {} },
  passThroughOnException() {},
};

function isGames(path) {
  return path.indexOf('/games-engine/') === 0 || path.indexOf('/api/games') === 0 || path.indexOf('/engine-api/') === 0;
}

self.onmessage = async (ev) => {
  const msg = ev.data;
  try {
    if (msg.type !== 'REQ') self.postMessage({ type: 'LOG', msg: 'got ' + msg.type + ' dbB64=' + (msg.dbB64 ? msg.dbB64.length : 0) + ' token=' + (msg.token ? 'yes' : 'no') });
    if (msg.type === 'INIT') {
      const SQL = await initSqlJs({
        locateFile: () => '/engine/sql-wasm.wasm',
      });
      db = msg.dbB64 ? new SQL.Database(b64ToBytes(msg.dbB64)) : new SQL.Database();
      persistOnMutate = (() => {
        let timer = null;
        return () => {
          if (timer) clearTimeout(timer);
          // ذخیرهٔ نزدیک‌فوری — نشست‌ها و تغییرات کوچک نباید در reload از دست بروند
          timer = setTimeout(() => {
            try {
              const b = bytesToB64(db.export());
              self.postMessage({ type: 'LOG', msg: 'DBSAVE dispatch ' + b.length });
              self.postMessage({ type: 'DBSAVE', b64: b });
            } catch (e) { self.postMessage({ type: 'LOG', msg: 'DBSAVE fail ' + String(e) }); }
          }, 80);
        };
      })();
      await applyMigrations(db, async () => {
        const res = await fetch('/engine/migrations.json');
        return res.json();
      });
      const secret = await seedIfEmpty(db, persistOnMutate);
      persistOnMutate();
      const d1 = makeD1(db, persistOnMutate);
      const baseEnv = {
        ENV: 'production',
        CF_ACCESS_TEAM_DOMAIN: '',
        CLINIC_NAME: 'دفتر درمان',
        AUTH_SECRET: secret || 'offline-secret',
        PUBLIC_BASE_URL: self.location.origin,
        ALERTS_DISABLED: '1',
      };
      mainEnv = { ...baseEnv, DB: d1 };
      gamesEnv = {
        ...baseEnv,
        DB: d1,
        COUNTER: {
          idFromName: async () => ({}),
          get: () => ({ fetch: async () => new Response('{}', { headers: { 'content-type': 'application/json' } }) }),
        },
        ASSETS: { fetch: (req) => fetch(req) },
      };
      try {
        const nStaff = db.exec("SELECT COUNT(*) FROM staff");
        const nSess = db.exec("SELECT COUNT(*) FROM auth_sessions");
        self.postMessage({ type: 'LOG', msg: 'INIT dbB64=' + (msg.dbB64 ? msg.dbB64.length : 0) + ' staff=' + (nStaff[0] ? nStaff[0].values[0][0] : '?') + ' sessions=' + (nSess[0] ? nSess[0].values[0][0] : '?') + ' token=' + (msg.token ? 'yes' : 'no') });
      } catch (e) { self.postMessage({ type: 'LOG', msg: 'INIT probe fail ' + String(e) }); }
      if (msg.token) sessionToken = msg.token; // بازیابی سشن پس از reload صفحه
      mainMod = await import('/engine/worker-bundle.js');
      try { gamesMod = await import('/engine/games-bundle.js'); } catch (e) { gamesMod = null; }
      ready = true;
      self.postMessage({ type: 'READY' });
      return;
    }

    if (msg.type === 'REQ') {
      if (!ready) {
        self.postMessage({ type: 'RES', id: msg.id, status: 503, headers: { 'content-type': 'application/json' }, bodyB64: bytesToB64(new TextEncoder().encode(JSON.stringify({ ok: false, error: 'engine not ready' }))), cookies: [] });
        return;
      }
      const headers = new Headers();
      for (const [k, v] of Object.entries(msg.headers || {})) {
        try { headers.set(k, v); } catch (e) {}
      }
      if (sessionToken) headers.set('Authorization', 'Bearer ' + sessionToken);
      const req = new Request(self.location.origin + msg.path, {
        method: msg.method,
        headers,
        body: msg.bodyB64 ? b64ToBytes(msg.bodyB64) : undefined,
      });
      try {
        const nS = db.exec('SELECT COUNT(*) FROM auth_sessions');
        self.postMessage({ type: 'LOG', msg: 'REQ ' + msg.method + ' ' + msg.path.slice(0, 40) + ' sessions=' + (nS[0] ? nS[0].values[0][0] : '?') });
      } catch (e) {}
      const mod = isGames(msg.path) ? gamesMod : mainMod;
      const env = isGames(msg.path) ? gamesEnv : mainEnv;
      const resp = await mod.default.fetch(req, env, ctx);
      // کوکی سشن: از Set-Cookie؛ اگر در دسترس نبود از توکن بدنهٔ login — پاک‌سازی قطعی در logout
      try {
        let captured = false;
        const setCookies = resp.headers.getSetCookie ? resp.headers.getSetCookie() : [];
        for (const c of setCookies) {
          if (c.indexOf('cs_session=') === 0) {
            captured = true;
            if (c.indexOf('Max-Age=0') >= 0 || c.indexOf('cs_session=;') === 0) sessionToken = null;
            else sessionToken = c.split(';')[0].slice('cs_session='.length);
          }
        }
        if (!captured && msg.path === '/api/auth/login') {
          try {
            const bodyText = await resp.clone().text();
            const j = JSON.parse(bodyText);
            const tok = j && j.data && j.data.token;
            if (tok) sessionToken = tok;
          } catch (e) {}
        }
        if (msg.path === '/api/auth/logout') sessionToken = null;
        try { self.postMessage({ type: 'SESSION', token: sessionToken }); } catch (e) {}
      } catch (e) {}
      const outHeaders = {};
      resp.headers.forEach((v, k) => { if (k !== 'set-cookie') outHeaders[k] = v; });
      const buf = new Uint8Array(await resp.arrayBuffer());
      self.postMessage({ type: 'RES', id: msg.id, status: resp.status, headers: outHeaders, bodyB64: bytesToB64(buf), sessionToken: sessionToken });
      return;
    }
  } catch (err) {
    if (msg && msg.type === 'REQ') {
      const body = JSON.stringify({ ok: false, error: 'engine error', detail: String((err && err.message) || err) });
      self.postMessage({ type: 'RES', id: msg.id, status: 500, headers: { 'content-type': 'application/json' }, bodyB64: bytesToB64(new TextEncoder().encode(body)), cookies: [] });
    } else {
      self.postMessage({ type: 'BOOTERR', msg: String((err && err.stack) || err) });
    }
  }
};
