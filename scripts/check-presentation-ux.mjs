#!/usr/bin/env node
/* گیت چک‌لیست UX ارائه — مرحلهٔ ۵ رودمپ ارائه 1.30
 * ادعاها: (۱) پیلود اولیهٔ SPA زیر سقف ratchet (index.html + boot + ایمپورت‌های ایستا + CSS)
 * (۲) واکنش‌گرایی استاتیک: بدون عرض ثابت >375px بیرون allowlist + جدول‌ها در کانتینر اسکرول
 * (۳) RTL/فونت: viewport، lang=fa، dir=rtl، فونت سیال clamp/rem
 * (۴) فوکوس: focus-visible در دست‌کم دو برگهٔ CSS (الگوی مرجع ui.js)
 * (۵) خطای فارسی دوستانه: fallback مشترک ui.js + واژهٔ تلاش دوباره
 * سقف پیلود در scripts/presentation-ux-ratchet.json خودتأسیس می‌شود و بعد سخت‌گیرانه نگه داشته می‌شود. */
import { readFileSync, readdirSync, existsSync, writeFileSync, statSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = path.join(ROOT, 'public', 'assets', 'dist');
const CSS_DIR = path.join(ROOT, 'public', 'assets', 'css');
const RATCHET = path.join(ROOT, 'scripts', 'presentation-ux-ratchet.json');

const checks = [];
let failed = false;
const ok = (m) => checks.push(`✓ ${m}`);
const bad = (m) => { failed = true; checks.push(`✗ ${m}`); };

/* ── ۱. پیلود اولیه ─────────────────────────────────────────────── */
function collectInitial() {
  const files = new Set();
  const html = readFileSync(path.join(ROOT, 'public', 'index.html'), 'utf8');
  const queue = [];
  for (const m of html.matchAll(/(?:href|src)="([^"]+)"/g)) {
    const r = m[1];
    if (/^https?:|^data:|^#/.test(r)) continue;
    const abs = path.join(ROOT, 'public', r.replace(/^\//, '').split('?')[0]);
    if (existsSync(abs)) {
      files.add(abs);
      if (abs.endsWith('.js')) queue.push(abs);
    }
  }
  while (queue.length) {
    const f = queue.shift();
    const body = readFileSync(f, 'utf8');
    for (const m of body.matchAll(/import\s*(?:[\s\S]*?from\s*)?["'](\.?\/?[^"']+)["']/g)) {
      let spec = m[1];
      if (!spec.endsWith('.js')) continue;
      if (/^https?:|^data:/.test(spec)) continue;
      const abs = spec.startsWith('/') ? path.join(ROOT, 'public', spec.slice(1)) : path.resolve(path.dirname(f), spec);
      if (existsSync(abs) && !files.has(abs)) { files.add(abs); queue.push(abs); }
    }
  }
  return [...files];
}

let initialBytes = 0;
let initialFiles = [];
try {
  const list = collectInitial();
  if (list.length === 0) bad('هیچ فایل اولیه‌ای از index.html جمع نشد — الگوی مرجع را ببینید');
  else {
    for (const f of list) initialBytes += gzipSync(readFileSync(f)).length;
    initialFiles = list.map((f) => path.relative(ROOT, f));
  }
} catch (e) {
  bad(`محاسبهٔ پیلود اولیه شکست: ${e.message}`);
}
let cap = null;
if (existsSync(RATCHET)) {
  cap = JSON.parse(readFileSync(RATCHET, 'utf8'));
}
if (cap && initialBytes > cap.initialGzipBytes) {
  bad(`پیلود اولیه ${initialBytes}B.gz از سقف ratchet (${cap.initialGzipBytes}B) گذشت — سنگین‌کردن بوت ارائه را توجیه کنید`);
} else if (cap) {
  ok(`پیلود اولیهٔ SPA: ${Math.round(initialBytes / 1024)}KB.gz در سقف ${Math.round(cap.initialGzipBytes / 1024)}KB — ${initialFiles.length} فایل`);
}
if (!cap && initialBytes > 0) {
  writeFileSync(RATCHET, JSON.stringify({
    initialGzipBytes: initialBytes,
    files: initialFiles.length,
    note: 'سقف پیلود اولیهٔ ارائه — دستی بالا نبرید؛ افزایش باید با دلیل در CHANGELOG بیاید',
    setAt: new Date().toISOString(),
  }, null, 2) + '\n');
  ok(`ratchet تأسیس شد: سقف پیلود اولیه ${Math.round(initialBytes / 1024)}KB.gz`);
}

/* ── ۲. واکنش‌گرایی استاتیک ─────────────────────────────────────── */
const cssFiles = readdirSync(CSS_DIR).filter((f) => f.endsWith('.css')).map((f) => path.join(CSS_DIR, f));
const cssBodies = cssFiles.map((f) => ({ f, body: readFileSync(f, 'utf8') }));
const wideFixed = [];
for (const { f, body } of cssBodies) {
  for (const m of body.matchAll(/(?:^|[{;,\s])width:\s*(\d{3,})px/g)) {
    if (Number(m[1]) > 375 && !/max-width/.test(m[0])) wideFixed.push(`${path.basename(f)}:${m[1]}`);
  }
}
if (wideFixed.length === 0) ok('هیچ عرض ثابت >375px بیرون max-width در CSS هسته نیست — موبایل داور افقی نمی‌شکند');
else bad(`عرض ثابت بزرگ یافت شد: ${wideFixed.join(' · ')}`);
const hasTableScroll = cssBodies.some(({ body }) => /overflow-x:\s*auto/.test(body));
hasTableScroll ? ok('کانتینر اسکرول افقی جدول‌ها (overflow-x:auto) در CSS هسته هست') : bad('جدول‌ها بدون کانتینر اسکرول افقی — موبایل می‌شکند');

/* ── ۳. RTL و فونت سیال ────────────────────────────────────────── */
const html = readFileSync(path.join(ROOT, 'public', 'index.html'), 'utf8');
if (/dir="rtl"/.test(html) && /lang="fa"/.test(html)) ok('index.html: dir=rtl + lang=fa');
else bad('index.html فاقد dir=rtl یا lang=fa است');
if (/name="viewport"/.test(html)) ok('index.html: viewport meta هست');
else bad('viewport meta در index.html نیست — موبایل داور زوم می‌زند');
const fluidFont = cssBodies.some(({ body }) => /font-size:\s*clamp\(/.test(body) || /font-size:\s*[\d.]+rem/.test(body));
fluidFont ? ok('فونت سیال (clamp/rem) در CSS هسته هست — پروژکتور و موبایل هر دو مقیاس می‌گیرند') : bad('فونت فقط px ثابت است');

/* ── ۴. فوکوس ──────────────────────────────────────────────────── */
const focusFiles = cssBodies.filter(({ body }) => body.includes('focus-visible')).length;
focusFiles >= 2 ? ok(`focus-visible در ${focusFiles} برگهٔ CSS هست (الگوی مرجع ui.js)`) : bad(`فقط ${focusFiles} برگه focus-visible دارد — پیمایش کیبورد داور کور می‌ماند`);

/* ── ۵. خطای فارسی دوستانه ─────────────────────────────────────── */
const ui = readFileSync(path.join(ROOT, 'public', 'assets', 'js', 'ui.js'), 'utf8');
if (ui.includes('خطای غیرمنتظره')) ok('fallback خطای مشترک فارسی در ui.js هست');
else bad('fallback خطای فارسی مشترک از ui.js حذف شده');
if (/دوباره|تلاش/.test(ui)) ok('واژهٔ «تلاش/دوباره» در مسیر خطای ui.js هست — کاربر راه بعدی را می‌داند');
else bad('مسیر خطا کنش بعدی (تلاش دوباره) پیشنهاد نمی‌دهد');

/* خروجی */
for (const c of checks) console.log(c);
console.log(failed ? '✋ چک‌لیست UX ارائه قرمز است' : 'چک‌لیست UX ارائه سبز است ✓');
process.exit(failed ? 1 : 0);
