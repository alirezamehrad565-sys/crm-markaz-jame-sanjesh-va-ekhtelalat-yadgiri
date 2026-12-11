#!/usr/bin/env node
/*
  qa-browser-wave158-cards.mjs — اثبات مرورگری موج «دکمه‌های کارت موبایل» (بازخورد کارفرما:
  «دکمه ها زیادی بزرگه دکمه جزئیات روی کار ها از لبه کارت تو موبایل بیرون میزنه»)
  سرور استاتیک روی 8899؛ کروم بی‌سر با ویوپورت موبایل 360px:
  برای هر چهار نوع کارت (بستهٔ بانک + arcade مستقل + باشگاه ذهن + معرفی باشگاه):
  - getBoundingClientRect هر دکمهٔ ردیف کنش کاملاً داخل عرض کارت است (صفر بیرون‌زدگی «جزئیات»)
  - ردیف کنش wrap می‌شود (nowrap حذف شده)، مین‌ارتفاع دکمه ۴۰px، قلم fs-xs، سه دکمه در دو ردیف مرتب
  - نوار معرفی باشگاه در یک ردیف جا می‌شود؛ سند کامل در 360px بدون بیرون‌زدگی افقی
  اجرا: node scripts/qa-browser-wave158-cards.mjs
*/
import { spawn } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright';

const ROOT = '/home/z/my-project/repo';
const PORT = 8899;
const BASE = `http://127.0.0.1:${PORT}`;
const OUT = '/tmp/render-qa';

/* فایل بوت از مانیفست dist خوانده می‌شود — index.html مُهر تازه‌تری دارد و بدون این نگاشت باندل ۴۰۴ می‌شود */
const distDir = join(ROOT, 'public/assets/dist');
const bootFile = (() => {
  try { return JSON.parse(readFileSync(join(distDir, 'build-manifest.json'), 'utf8')).boot; }
  catch { return readdirSync(distDir).find((f) => /^boot\.[A-Z0-9]+\.js$/.test(f)); }
})();

const results = [];
let ok = true;
const mark = (passed, label, evidence) => {
  ok = ok && passed;
  const tag = passed ? 'PASS' : 'FAIL';
  const ev = String(evidence ?? '').replace(/\s+/g, ' ').trim();
  results.push(`${tag} ${label}${ev ? ' :: ' + ev.slice(0, 220) : ''}`);
};

const server = spawn('python3', ['-m', 'http.server', String(PORT), '--directory', `${ROOT}/public`], { stdio: 'ignore' });
/* کروم محلی: اگر نصب پیش‌فرض Playwright نبود (کش نسخهٔ پیشین)، مسیر شناختهٔ کش استفاده می‌شود */
const CACHED_CHROME = '/home/z/.cache/ms-playwright/chromium_headless_shell-1200/chrome-headless-shell-linux64/chrome-headless-shell';
const launch = async () => {
  try { return await chromium.launch({ headless: true }); }
  catch { return await chromium.launch({ headless: true, executablePath: CACHED_CHROME }); }
};
/* آماده‌شدن سرور استاتیک قبل از گشت‌وگذار — بدون این، نخستین بارگیری رقاص است */
const waitServer = async () => {
  for (let i = 0; i < 50; i++) {
    try {
      const res = await fetch(`${BASE}/index.html`);
      if (res.ok) return;
    } catch { /* هنوز بالا نیامده */ }
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error('سرور استاتیک روی 8899 بالا نیامد');
};
try {
  await waitServer();
  const browser = await launch();
  const errors = [];

  const QA_PKG = {
    id: 'numline1', version: '1.0.0', status: 'published', titleFa: 'عدد و خط',
    kinds: ['numline'], evidenceLevel: 'B',
    body: { package_id: 'numline1', goals: ['numline'], mastery: { threshold: 85, sessions: 2 }, tone_rules: ['no_timer'] }
  };

  /* serviceWorkers: block — سرویس‌ورکر درخواست‌ها را از مسیر روتینگ QA بیرون می‌برد و کش کهنهٔ dist را سرو می‌کند؛
     اثبات باید روی فایل‌های تازهٔ همین مخزن باشد نه کش SW */
  const context = await browser.newContext({ viewport: { width: 360, height: 780 }, serviceWorkers: 'block' });
  const page = await context.newPage();
  page.on('pageerror', (e) => errors.push('pageerror: ' + String(e).slice(0, 120)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text().slice(0, 120)); });
  await page.route('**/api/**', (route) => {
    const url = route.request().url();
    const json = (obj) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(obj) });
    if (url.includes('/api/me')) return json({ data: { id: 'qa', fullName: 'کارفرما', role: 'manager', email: 'qa@example.com' } });
    if (url.includes('/api/games/packages')) return json({ data: [QA_PKG] });
    if (url.includes('/api/games/goals')) return json({ data: [] });
    return json({ data: [] });
  });
  /* سرویس‌ورکر خاموش (لایهٔ دوم) */
  await page.route('**/sw.js', (route) => route.fulfill({ status: 204, contentType: 'application/javascript', body: '' }));
  /* شل بوت (فقط زیرساخت QA، بدون دست‌زدن به مخزن): index.html مُهر باندل بوت را با hash تازه ارجاع می‌دهد
     ولی dist کامیت‌شده مانیفست/فایل دیگری دارد — درخواست بوت به فایل مانیفست نگاشت می‌شود (bootFile از build-manifest).
     chunk گیمز در dist کامیت‌شده کهنه است (سه‌گانهٔ «جزئیات» را ندارد) — به‌جای آن ماژول مبدأ games.js
     با همان سه خروجی re-export می‌شود؛ CSS (base/components/views) در ران‌تایم مستقیم سرو می‌شود و
     دقیقاً همان قواعد موج ۱۵۸ سنجیده می‌شود. */
  await page.route('**/assets/dist/boot.*.js', async (route) => {
    const res = await route.fetch({ url: `${BASE}/assets/dist/${bootFile}` });
    await route.fulfill({ response: res });
  });
  await page.route('**/assets/dist/games.*.js', (route) => route.fulfill({
    status: 200,
    contentType: 'application/javascript',
    body: `export { pathwaySlotsOf, renderGames, slotMinutesFa } from '/assets/js/views/games.js';`
  }));
  /* وابستگی وندور qrcode-generator در مرورگر خام resolve نمی‌شود (فقط مصرف داخل games-console است) —
     شل خالیِ همان نماد؛ تب «گزارش» در این سناریو باز نمی‌شود و به سنجش کارت‌ها ربطی ندارد */
  await page.route('**/assets/js/games-console.js', (route) => route.fulfill({
    status: 200,
    contentType: 'application/javascript',
    body: `export function renderGamesReportPanel(container) { container.replaceChildren(); }`
  }));

  await page.goto(`${BASE}/#/games`, { waitUntil: 'domcontentloaded' });
  /* انتظار برای رندر واقعی کاتالوگ (کارت باشگاه) — تا ۱۰ ثانیه */
  try {
    await page.waitForSelector('[data-sd-ex]', { timeout: 10000 });
  } catch { /* در گزارش FAIL می‌نشیند */ }
  await page.waitForTimeout(1200);

  /* سنجش getBoundingClientRect هر دکمه در برابر عرض کارت — برای هر چهار نوع کارت */
  const probeOf = (sel) => page.evaluate((selector) => {
    const card = document.querySelector(selector);
    if (!card) return null;
    const row = card.querySelector('.gmk-card__actions');
    const cardR = card.getBoundingClientRect();
    const rowCS = getComputedStyle(row);
    const btns = [...row.querySelectorAll('.btn')];
    const details = btns.map((b) => {
      const r = b.getBoundingClientRect();
      const cs = getComputedStyle(b);
      return {
        t: b.textContent.trim(),
        w: Math.round(r.width * 10) / 10,
        h: Math.round(r.height * 10) / 10,
        outL: Math.round((cardR.left - r.left) * 10) / 10,
        outR: Math.round((r.right - cardR.right) * 10) / 10,
        minH: cs.minHeight, fs: cs.fontSize, padX: cs.paddingInline ?? cs.paddingLeft, ws: cs.whiteSpace,
        top: Math.round(r.top)
      };
    });
    return {
      cardW: Math.round(cardR.width * 10) / 10,
      rowW: Math.round(row.getBoundingClientRect().width * 10) / 10,
      wrap: rowCS.flexWrap, gap: rowCS.rowGap + '/' + rowCS.columnGap,
      rowScroll: row.scrollWidth, rowClient: row.clientWidth,
      n: btns.length,
      distinctRows: [...new Set(btns.map((b) => b.getBoundingClientRect().top))].length,
      maxOut: Math.max(...btns.map((b) => {
        const r = b.getBoundingClientRect();
        return Math.max(cardR.left - r.left, r.right - cardR.right);
      })),
      details
    };
  }, sel);

  const kinds = [
    ['[data-pkg]', 'کارت بستهٔ بانک'],
    ['[data-arcade]', 'کارت arcade مستقل'],
    ['[data-sd-ex]', 'کارت باشگاه ذهن'],
    ['.gmk-sd__intro', 'کارت معرفی باشگاه']
  ];
  const measured = {};
  for (const [sel, label] of kinds) {
    const m = await probeOf(sel);
    measured[label] = m;
    if (!m) { mark(false, `${label}: یافت نشد`, sel); continue; }
    mark(m.n >= 2, `${label}: ردیف کنش دکمه دارد`, `n=${m.n}`);
    mark(m.wrap === 'wrap', `${label}: nowrap حذف شده — wrap طبیعی`, m.wrap);
    mark(m.maxOut <= 0.6, `${label}: هیچ دکمه‌ای از لبهٔ کارت بیرون نمی‌زند`, `maxOut=${m.maxOut}px cardW=${m.cardW} rowW=${m.rowW}`);
    mark(m.rowScroll <= m.rowClient + 1, `${label}: ردیف کنش سرریز افقی ندارد`, `scroll=${m.rowScroll} client=${m.rowClient}`);
    const expectedRows = sel === '.gmk-sd__intro' ? 1 : 2;
    mark(m.distinctRows === expectedRows, `${label}: چیدمان ${expectedRows} ردیفه مرتب`, `rows=${m.distinctRows}`);
    const compact = m.details.every((d) => parseFloat(d.minH) === 40 && d.fs === '13px' && d.ws === 'nowrap');
    mark(compact, `${label}: دکمه‌ها جمع‌وجور — مین‌ارتفاع ۴۰px و fs-xs و بدون شکست متن`, m.details.map((d) => `${d.t}:${d.w}x${d.h}`).join(' | '));
  }

  /* گزارش عرض‌های خام برای کامنت CSS (تکرارشدنی با همین اسکریپت) */
  console.log('MEASURE ' + JSON.stringify(measured));

  const ov = await page.evaluate(() => ({
    sw: document.scrollingElement.scrollWidth,
    cw: document.scrollingElement.clientWidth
  }));
  mark(ov.sw <= ov.cw + 1, 'سند کامل کاتالوگ در 360px بدون بیرون‌زدگی افقی', `sw=${ov.sw} cw=${ov.cw}`);

  const sdCards = await page.evaluate(() => document.querySelectorAll('[data-sd-ex]').length);
  mark(sdCards === 40, 'کاتالوگ کامل رندر شده (۴۰ کارت باشگاه)', `sd=${sdCards}`);

  await page.screenshot({ path: `${OUT}/qa-wave158-cards-360.png`, fullPage: false });
  await page.evaluate(() => document.querySelector('[data-sd-ex]')?.scrollIntoView({ block: 'center' }));
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${OUT}/qa-wave158-sd-card-360.png`, fullPage: false });

  const realErrors = errors.filter((e) => !e.includes('404') && !e.includes('501') && !e.includes('Failed to load resource'));
  mark(realErrors.length === 0, 'صفر خطای کنسول واقعی', realErrors.slice(0, 3).join(' | '));
  await browser.close();
} finally {
  server.kill();
}
console.log(results.join('\n'));
process.exit(ok ? 0 : 1);
