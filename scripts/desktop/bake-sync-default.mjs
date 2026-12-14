#!/usr/bin/env node
// bake-sync-default — پیش‌تنظیم اتصال ابر (node-sync) برای باندل دسکتاپ یک مرکز مشخص.
//
// مصرف (بعد از build-installer-runtime، پیش از tauri build):
//   SYNC_URL=https://rahbi.cogv.workers.dev \
//   SYNC_CODE=DESKTOP:rahbi-01 \
//   SYNC_KEY=nk_live_... \
//   node scripts/desktop/bake-sync-default.mjs
//
// کاری که می‌کند:
//   ۱) resources/engine/public/sync-default.json می‌نویسد (فقط در باندل؛ در وب وجود ندارد).
//   ۲) به public/assets/js/login.js یک ماژول کوچک اضافه می‌کند که در نخستین اجرای نصب،
//      اگر رکورد اتصال ابر (cloud_conn_v1) نبود، آن را با worker_url/node_code از فایل
//      می‌سازد و کلید نود را در مخزن امن پوسته (Credential Manager ویندوز) می‌گذارد؛
//      نبود مخزن امن = fallback محلی نشان‌دار __CLOUD_INSECURE__ (هم‌قرارداد resolveSecureStore).
//   ۳) رانر سینک (boot catch-up + تیک ۳۰دقیقه‌ای) اعتبار را از همین رکورد می‌خواند —
//      بدون هیچ تغییری در قرارداد سینک. نصب‌های موجودِ دارای اتصال دست‌نخورده می‌مانند.
//
// گاردها: بدون env های سه‌گانه = شکست صریح؛ فایل نبود login.js = شکست؛ اجرای دوباره = idempotent.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');

const CENTER_URL = process.env.SYNC_URL?.trim();
const CENTER_CODE = process.env.SYNC_CODE?.trim();
const CENTER_KEY = process.env.SYNC_KEY?.trim();
if (!CENTER_URL || !CENTER_CODE || !CENTER_KEY) {
  console.error('bake-sync-default: SYNC_URL / SYNC_CODE / SYNC_KEY لازم است (خالی = بدون پیش‌تنظیم)');
  process.exit(1);
}
if (!/^https:\/\/[a-z0-9.-]+\.workers\.dev\/?$/.test(CENTER_URL)) {
  console.error(`bake-sync-default: SYNC_URL نامعتبر: ${CENTER_URL}`);
  process.exit(1);
}
if (!/^DESKTOP:[A-Za-z0-9][A-Za-z0-9._-]{2,63}$/.test(CENTER_CODE)) {
  console.error(`bake-sync-default: SYNC_CODE نامعتبر (قرارداد NODE_CODE_PATTERN): ${CENTER_CODE}`);
  process.exit(1);
}
if (!/^nk_live_[A-Za-z0-9_-]{20,}$/.test(CENTER_KEY)) {
  console.error('bake-sync-default: SYNC_KEY نامعتبر — باید nk_live_... باشد');
  process.exit(1);
}

// چیدمان از scripts/desktop/config.mjs — بدون import سنگین: همان ثابت‌ها
const PUBLIC_DIR = process.env.SYNC_PUBLIC_DIR?.trim()
  || join(ROOT, 'desktop', 'src-tauri', 'resources', 'engine', 'public');
if (!existsSync(PUBLIC_DIR)) {
  console.error(`bake-sync-default: پوشهٔ public مونتاژ نشده: ${PUBLIC_DIR} — ابتدا build-installer-runtime را اجرا کنید`);
  process.exit(1);
}

const workerUrl = CENTER_URL.replace(/\/+$/, '');
writeFileSync(
  join(PUBLIC_DIR, 'sync-default.json'),
  JSON.stringify({ version: 1, worker_url: workerUrl, node_code: CENTER_CODE }, null, 2) + '\n',
  'utf8'
);

const MARKER = '/* sync-default — پیش‌تنظیم اتصال ابر برای باندل مرکز (bake-sync-default) */';
const loginPath = join(PUBLIC_DIR, 'assets', 'js', 'login.js');
if (!existsSync(loginPath)) {
  console.error(`bake-sync-default: login.js نیست: ${loginPath}`);
  process.exit(1);
}
const login = readFileSync(loginPath, 'utf8');
if (!login.includes(MARKER)) {
  const hook = `
${MARKER}
;(function () {
  'use strict';
  try {
    if (localStorage.getItem('cloud_conn_v1')) return; /* اتصال موجود دست‌نخورده */
  } catch (e) { return; }
  fetch('/sync-default.json', { cache: 'no-store' })
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (cfg) {
      if (!cfg || !cfg.worker_url || !cfg.node_code || !cfg.node_key) return;
      return Promise.resolve().then(function () {
        var inv = globalThis.__TAURI_INTERNALS__ && globalThis.__TAURI_INTERNALS__.invoke;
        if (typeof inv === 'function') {
          return inv('desktop_secure_store', { action: 'set', key: 'node_key', value: String(cfg.node_key) })
            .then(function () { return { secure: true }; })
            .catch(function () { return { secure: false }; });
        }
        return { secure: false };
      }).then(function (res) {
        if (!res.secure) {
          localStorage.setItem('__CLOUD_INSECURE__:node_key', String(cfg.node_key));
        }
        localStorage.setItem('cloud_conn_v1', JSON.stringify({
          version: 1,
          setup_done: false,
          worker_url: String(cfg.worker_url).replace(/\\/+$/, ''),
          node_code: String(cfg.node_code),
          node_key_set: true,
          cf_token_set: false,
          insecure_fallback: !res.secure,
          last_node_verify: null,
          last_cf_verify: null,
          updatedAt: null
        }));
        try { console.info('sync-default: اتصال ابر پیش‌تنظیم شد —', cfg.node_code); } catch (e2) { /* نرم */ }
      });
    })
    .catch(function () { /* نرم — نبود فایل در وب عادی است */ });
})();
`;
  writeFileSync(loginPath, login + hook, 'utf8');
}

console.log(`bake-sync-default ✓ — ${CENTER_CODE} → ${workerUrl}`);
console.log(`  sync-default.json + پیش‌تنظیم login.js در ${PUBLIC_DIR}`);
