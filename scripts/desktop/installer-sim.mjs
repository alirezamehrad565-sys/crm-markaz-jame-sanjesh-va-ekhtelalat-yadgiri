#!/usr/bin/env node
import { execFileSync, spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, mkdtempSync, openSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
const ENGINE_RES = path.join(ROOT, 'desktop', 'src-tauri', 'resources', 'engine');
const CONFIG_TIMEOUT_MS = 30_000;
const CORRUPT = process.argv.includes('--corrupt');

const checks = [];
let failed = false;
const ok = (m) => checks.push(`✓ ${m}`);
const bad = (m) => { failed = true; checks.push(`✗ ${m}`); };
const sha256 = (f) => createHash('sha256').update(readFileSync(f)).digest('hex');

const libSrc = readFileSync(path.join(ROOT, 'desktop', 'src-tauri', 'src', 'lib.rs'), 'utf8');
const joins = [...libSrc.matchAll(/engine_res\.join\("([^"]+)"\)/g)].map((m) => m[1]);
const [serverRel, mainRel, gamesRel, publicRel] = joins;
if (!serverRel || !mainRel || !gamesRel || !publicRel) {
  bad(`تیپل نصاب lib.rs استخراج نشد — engine_res.join ها: ${JSON.stringify(joins)}`);
} else {
  ok(`تیپل نصاب lib.rs استخراج شد: ${serverRel} | ${mainRel} | ${gamesRel} | ${publicRel}`);
  mainRel.startsWith('bundles/')
    ? ok('باندل اصلی در شاخهٔ نصاب زیر bundles/ است')
    : bad(`باندل اصلی نصاب خارج از bundles/ است (${mainRel}) — عین رگرسیون ۱.۲۷.۰۴`);
  gamesRel.startsWith('bundles/')
    ? ok('باندل بازی‌ها در شاخهٔ نصاب زیر bundles/ است')
    : bad(`باندل بازی‌ها نصاب خارج از bundles/ است (${gamesRel})`);
}

if (!existsSync(path.join(ENGINE_RES, 'engine-server.js'))) {
  const target = process.platform === 'win32' ? 'x86_64-pc-windows-msvc' : 'x86_64-unknown-linux-gnu';
  checks.push(`… resources/engine خالی است — مونتاژ رسمی اجرا می‌شود (--target ${target})`);
  try {
    execFileSync(process.execPath, [path.join(HERE, 'build-installer-runtime.mjs'), '--target', target], { cwd: ROOT, stdio: 'inherit' });
  } catch (e) {
    bad(`مونتاژ رانتایم شکست خورد: ${e.message}`);
  }
}

const verifyHashPair = (src, dst, label, sink = { ok, bad }) => {
  try {
    if (!existsSync(src)) { sink.bad(`${label}: خروجی esbuild در مخزن نیست (${src}) — بیلد باندل را اجرا کنید`); return false; }
    if (!existsSync(dst)) { sink.bad(`${label}: در resources مونت نشده (${dst}) — تیپل lib.rs با مونتاژ ناهم‌گام است`); return false; }
    const intact = sha256(src) === sha256(dst) && statSync(dst).size > 0;
    intact
      ? sink.ok(`${label}: نسخهٔ مونت‌شده عین باندل تازه است (${statSync(dst).size}B)`)
      : sink.bad(`${label}: هش نسخهٔ مونت‌شده با باندل تازه فرق دارد — مونتاژ کهنه است؛ mount را دوباره اجرا کنید`);
    return intact;
  } catch (e) {
    sink.bad(`${label}: وارسی هش شکست خورد — ${e.message}`);
    return false;
  }
};
const pairs = [
  [path.join(ROOT, 'worker', 'bundle.js'), path.join(ENGINE_RES, mainRel ?? 'bundles/worker.js'), 'باندل اصلی'],
  [path.join(ROOT, 'worker', 'games-bundle.js'), path.join(ENGINE_RES, gamesRel ?? 'bundles/games.js'), 'باندل بازی‌ها'],
];
for (const [src, dst, label] of pairs) verifyHashPair(src, dst, label);
existsSync(path.join(ENGINE_RES, 'engine-server.js'))
  ? ok('engine-server.js در resources/engine هست')
  : bad('engine-server.js در resources/engine نیست');
existsSync(path.join(ENGINE_RES, publicRel ?? 'public', 'index.html'))
  ? ok('public/index.html در resources هست')
  : bad('public/index.html در resources نیست');

if (!CORRUPT && !failed) {
  const dataDir = path.join(os.tmpdir(), `installer-sim-data-${process.pid}`);
  rmSync(dataDir, { recursive: true, force: true });
  const logPath = path.join(dataDir, 'engine.log');
  const args = [
    'engine-server.js',
    '--engine', 'adapter',
    '--data-dir', dataDir,
    '--port', '8787',
    '--games-port', '8788',
    '--main-bundle', path.join(ENGINE_RES, mainRel),
    '--games-bundle', path.join(ENGINE_RES, gamesRel),
    '--public-dir', path.join(ENGINE_RES, publicRel),
  ];
  let child = null;
  try {
    mkdirSync(dataDir, { recursive: true });
    const seedDir = path.join(ENGINE_RES, 'd1-seed');
    if (!existsSync(path.join(dataDir, 'd1')) && existsSync(seedDir)) {
      cpSync(seedDir, path.join(dataDir, 'd1'), { recursive: true });
    }
    const logFd = openSync(logPath, 'a');
    child = spawn(process.execPath, args, { cwd: ENGINE_RES, stdio: ['ignore', 'ignore', logFd] });
    const configPath = path.join(dataDir, 'engine-config.json');
    const deadline = Date.now() + CONFIG_TIMEOUT_MS;
    let cfg = null;
    while (Date.now() < deadline && !cfg) {
      await new Promise((r) => setTimeout(r, 250));
      try { cfg = JSON.parse(readFileSync(configPath, 'utf8')); } catch {}
    }
    if (cfg && cfg.port && cfg.gamesPort) {
      ok(`engine-config.json آمد — پورت‌های نهایی: ${cfg.port}/${cfg.gamesPort}`);
      const fetchReady = async (url, tries = 6, delayMs = 400) => {
        let lastErr = null;
        for (let i = 0; i < tries; i++) {
          try { return await fetch(url); } catch (e) { lastErr = e; await new Promise((r) => setTimeout(r, delayMs)); }
        }
        throw lastErr;
      };
      const health = async (port, label) => {
        try {
          const res = await fetchReady(`http://127.0.0.1:${port}/health`);
          res.ok ? ok(`/health ورکر ${label} پاسخ 200 داد`) : bad(`/health ورکر ${label} status=${res.status}`);
        } catch (e) {
          bad(`/health ورکر ${label} در دسترس نیست — ${e.message}`);
        }
      };
      await health(cfg.port, 'اصلی');
      await health(cfg.gamesPort, 'بازی‌ها');
      try {
        const res = await fetchReady(`http://127.0.0.1:${cfg.port}/`);
        const text = await res.text();
        res.ok && text.length > 500
          ? ok('پوستهٔ استاتیک از public سرو شد')
          : bad(`سرو استاتیک ناموفق — status=${res.status} len=${text.length}`);
      } catch (e) {
        bad(`سرو استاتیک شکست خورد — ${e.message}`);
      }
      try {
        const appVersion = readFileSync(path.join(ROOT, 'src', 'core', 'version.ts'), 'utf8').match(/APP_VERSION = '([^']+)'/)?.[1];
        const res = await fetchReady(`http://127.0.0.1:${cfg.port}/api/engine/capabilities`);
        const caps = await res.json();
        res.ok && caps?.ok === true && appVersion && caps.version === appVersion
          ? ok(`/api/engine/capabilities ۲۰۰ داد و نسخهٔ موتور (${caps.version}) با APP_VERSION یکی است`)
          : bad(`پایانهٔ قابلیت‌ها ناهم‌گام است — status=${res.status} version=${caps?.version} انتظار=${appVersion} (باندل worker/bundle.js کهنه است؟)`);
      } catch (e) {
        bad(`/api/engine/capabilities در دسترس نیست — ${e.message} (باندل کهنه؟ build:worker را اجرا کنید)`);
      }
    } else {
      bad(`engine-config.json در مهلت ${CONFIG_TIMEOUT_MS / 1000} ثانیه نیامد — بوت شبیه‌ساز شکست`);
      try {
        checks.push('… دم engine.log:\n' + readFileSync(logPath, 'utf8').split('\n').filter(Boolean).slice(-12).join('\n'));
      } catch {}
    }
  } catch (e) {
    bad(`بوت شبیه‌ساز خطا داد — ${e.message}`);
  } finally {
    if (child) { try { child.kill('SIGTERM'); } catch {} }
    await new Promise((r) => setTimeout(r, 400));
    try { rmSync(dataDir, { recursive: true, force: true }); } catch {}
  }
}

let drillCaught = false;
if (CORRUPT) {
  let tmpRoot = null;
  try {
    tmpRoot = mkdtempSync(path.join(os.tmpdir(), 'installer-sim-corrupt-'));
    const drillSink = {
      ok: (m) => checks.push(`  ✓ ${m}`),
      bad: (m) => checks.push(`  ↯ گیت هش تفاوت را دید: ${m}`),
    };
    let detected = 0;
    let expected = 0;
    for (const [src, dst, label] of pairs) {
      if (!existsSync(dst)) continue;
      expected += 1;
      const copy = path.join(tmpRoot, path.basename(dst));
      cpSync(dst, copy);
      const buf = readFileSync(copy);
      const mid = Math.max(0, Math.floor(buf.length / 2) - 8);
      for (let i = 0; i < 16; i += 1) buf[mid + i] ^= 0x5A;
      writeFileSync(copy, buf);
      if (!verifyHashPair(src, copy, `${label} — کپی خراب‌شده`, drillSink)) detected += 1;
    }
    drillCaught = expected > 0 && detected === expected;
    drillCaught
      ? ok('drill خرابی: گیت هش دام را گرفت ✓')
      : bad('drill خرابی: گیت هش از خرابی گذشت — باندل خراب بی‌هشدار از دام می‌گذرد');
  } catch (e) {
    bad(`drill خرابی شکست خورد — ${e.message}`);
  } finally {
    try { if (tmpRoot) rmSync(tmpRoot, { recursive: true, force: true }); } catch {}
  }
}

console.log(checks.join('\n'));
console.log(
  CORRUPT
    ? drillCaught && !failed
      ? '✅ drill خرابی سبز است — گیت هش، کپی خراب‌شدهٔ باندل را رد کرد (بدون بوت، طبق قرارداد)'
      : '❌ drill خرابی قرمز است — گیت هش از خرابی گذشت یا قرارداد پیشین شکسته است'
    : failed
      ? '❌ شبیه‌ساز نصاب قرمز است — قرارداد مسیر lib.rs ↔ مونتاژ شکسته است'
      : '✅ شبیه‌ساز نصاب سبز است — بوت با تیپل واقعی lib.rs موفق بود (engine-config.json + سلامت هر دو ورکر + سرو استاتیک)',
);
process.exit(failed ? 1 : 0);
