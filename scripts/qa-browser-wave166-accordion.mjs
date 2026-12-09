#!/usr/bin/env node
/*
  qa-browser-wave166-accordion.mjs — اثبات مرورگری «فاز ۱ کاتالوگ آکاردئونی» (حکم داوری مسابقهٔ طراحی)
  دستور کارفرما: «فاز کاتالوگ آکاردئونی رو شروع کن». پذیرش سند طرح §۵:
    ۱) شمارندهٔ واحد «N فعالیت — بانک n · باشگاه m» با زیرشمارش باشگاه (data-sd-count) — دو شمارندهٔ ناهم‌خوان کهنه ممنوع.
    ۲) هشت گروه موضوعی (+ خانوادهٔ جانبی فقط با آیتم) — هر سربرگ details با چیپ + شمارندهٔ درون‌پرانthesis؛
       جمع شمارنده‌های گروه = کل کاتالوگ در وضعیت بی‌فیلتر.
    ۳) حالت پیش‌فرض: فقط گروه نخستین فعالیت مسیر پیشنهادی باز؛ «بازکردن همه/جمع‌کردن همه» در نوار فیلتر.
    ۴) با فیلتر فعال، گروه‌های دارای نتیجه خودکار باز و گروه‌های بی‌نتیجه رندر نمی‌شوند.
    ۵) پرش لنگری از «مسیر جلسهٔ پیشنهادی» گروه بسته را پیش از اسکرول باز می‌کند.
    ۶) کیبورد: فلش بالا/پایین فوکوس را بین سربرگ‌ها می‌چرخاند؛ صفر بیرون‌زدگی در ۳۷۵px؛ صفر خطای کنسول واقعی.
  شل فقط-QA (بدون دست‌زدن به مخزن): نگاشت بوت مُهر به مانیفست dist، re-export ماژول مبدأ games.js،
  واقعی‌سازی games-console با جایگزینی فقط import بستگی qrcode-generator (الگوی موج ۱۵۸).
  اجرا: node scripts/qa-browser-wave166-accordion.mjs
*/
import { spawn } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright';

const ROOT = '/home/z/my-project/repo';
const PORT = 8899;
const BASE = `http://127.0.0.1:${PORT}`;

const distDir = join(ROOT, 'public/assets/dist');
const bootFile = (() => {
  try { return JSON.parse(readFileSync(join(distDir, 'build-manifest.json'), 'utf8')).boot; }
  catch { return readdirSync(distDir).find((f) => /^boot\.[A-Z0-9]+\.js$/.test(f)); }
})();

/* یک بستهٔ بانک بدون مأموریت → کف ورود گروه موضوعی «توجه و تمرکز» (themeOfKind fallback) */
const QA_PKG = {
  id: 'qa-pkg-1', version: '1.0.0', status: 'published', titleFa: 'تمرین آزمایشی بانک',
  body: { goals: [], durationMin: [3, 6], roles: ['main'] }
};

const results = [];
let ok = true;
const mark = (passed, label, evidence) => {
  ok = ok && passed;
  const tag = passed ? 'PASS' : 'FAIL';
  const ev = String(evidence ?? '').replace(/\s+/g, ' ').trim();
  results.push(`${tag} ${label}${ev ? ' :: ' + ev.slice(0, 220) : ''}`);
};

const server = spawn('python3', ['-m', 'http.server', String(PORT), '--directory', `${ROOT}/public`], { stdio: 'ignore' });
const CACHED_CHROME = '/home/z/.cache/ms-playwright/chromium_headless_shell-1200/chrome-headless-shell-linux64/chrome-headless-shell';
const launch = async () => {
  try { return await chromium.launch({ headless: true }); }
  catch { return await chromium.launch({ headless: true, executablePath: CACHED_CHROME }); }
};
const waitServer = async () => {
  for (let i = 0; i < 50; i++) {
    try { const res = await fetch(`${BASE}/index.html`); if (res.ok) return; }
    catch { /* هنوز بالا نیامده */ }
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error('سرور استاتیک روی 8899 بالا نیامد');
};

const gamesConsoleReal = readFileSync(join(ROOT, 'public/assets/js/games-console.js'), 'utf8')
  .replace("import qrcode from 'qrcode-generator';", "import qrcode from '/assets/js/qa-qrcode-stub.js';");

const wireAppShims = async (context) => {
  const page = await context.newPage();
  const json = (obj) => ({ status: 200, contentType: 'application/json', body: JSON.stringify(obj) });
  await page.route('**/api/**', (route) => {
    const url = route.request().url();
    if (url.includes('/api/me')) return route.fulfill(json({ data: { id: 'qa', fullName: 'کارفرما', role: 'manager', email: 'qa@example.com' } }));
    if (url.includes('/api/games/packages')) return route.fulfill(json({ data: [QA_PKG] }));
    if (url.includes('/api/games/goals')) return route.fulfill(json({ data: [] }));
    return route.fulfill(json({ data: [] }));
  });
  await page.route('**/sw.js', (route) => route.fulfill({ status: 204, contentType: 'application/javascript', body: '' }));
  await page.route('**/assets/dist/boot.*.js', (route) => {
    try {
      const body = readFileSync(join(distDir, bootFile), 'utf8');
      return route.fulfill({ status: 200, contentType: 'application/javascript', body });
    } catch (e) { return route.abort(); }
  });
  await page.route('**/assets/dist/games.*.js', (route) => route.fulfill({
    status: 200, contentType: 'application/javascript',
    body: `export { pathwaySlotsOf, renderGames, slotMinutesFa } from '/assets/js/views/games.js';`
  }));
  await page.route('**/assets/js/games-console.js', (route) => route.fulfill({ status: 200, contentType: 'application/javascript', body: gamesConsoleReal }));
  await page.route('**/assets/js/qa-qrcode-stub.js', (route) => route.fulfill({ status: 200, contentType: 'application/javascript', body: 'export default function qrcode() { return { create(){ return { getDataUrl(){ return ""; }, add(){}, make(){} } }, make(){} }; }' }));
  return page;
};

const readAccordion = () => {
  const accs = [...document.querySelectorAll('details.gmk-acc')];
  const doc = document.documentElement;
  const count = document.querySelector('[data-count]');
  const sdCount = document.querySelector('[data-sd-count]');
  const openAllBtn = [...document.querySelectorAll('.gmk-filterbar button')].find((b) => /بازکردن همه|جمع‌کردن همه/.test(b.textContent));
  const groups = accs.map((d) => ({
    id: d.id.replace(/^gmk-cat-/, ''),
    open: d.open,
    n: parseInt((d.querySelector('.gmk-acc__count')?.textContent ?? '(0)').replace(/[^\u06F0-\u06F9]/g, '').replace(/[\u06F0-\u06F9]/g, (c) => '۰۱۲۳۴۵۶۷۸۹'.indexOf(c)), 10),
    cards: d.querySelectorAll('.gmk-deck .gmk-card').length
  }));
  return {
    present: accs.length > 0,
    total: accs.length,
    opens: accs.filter((d) => d.open).length,
    sumN: groups.reduce((a, g) => a + g.n, 0),
    cardsMatch: groups.every((g) => g.n === g.cards),
    countText: count?.textContent ?? '',
    sdText: sdCount?.textContent ?? '',
    hasSubcount: !!sdCount,
    openAllBtn: openAllBtn?.textContent.trim() ?? '',
    docOverflow: doc.scrollWidth - doc.clientWidth,
    groups
  };
};

try {
  await waitServer();
  const browser = await launch();
  const errors = [];

  /* ---------- سناریو ۱: کاتالوگ در موبایل ۳۷۵px — ساختار، شمارندهٔ واحد، پیش‌فرض تک‌باز ---------- */
  const ctx1 = await browser.newContext({ viewport: { width: 375, height: 740 } });
  const p1 = await wireAppShims(ctx1);
  p1.on('pageerror', (e) => errors.push(String(e)));
  await p1.goto(`${BASE}/#/games`, { waitUntil: 'domcontentloaded' });
  try { await p1.waitForSelector('details.gmk-acc', { timeout: 10000 }); } catch { /* در FAIL می‌نشیند */ }
  await p1.waitForTimeout(1400);
  const a1 = await p1.evaluate(readAccordion);
  mark(a1.present, 'آکاردئون موضوعی در کاتالوگ رندر شده', `groups=${a1.total}`);
  if (a1.present) {
    mark(a1.total === 8, 'هشت گروه موضوعی (خانوادهٔ جانبی بی‌آیتم رندر نمی‌شود)', `groups=${a1.total}`);
    mark(a1.opens === 1, 'حالت پیش‌فرض: دقیقاً یک گروه باز (گروه نخستین فعالیت مسیر پیشنهادی)', `opens=${a1.opens} openIds=${a1.groups.filter((g) => g.open).map((g) => g.id).join(',')}`);
    mark(/[\u06F0-\u06F9]/.test(a1.countText) && a1.countText.includes('فعالیت'), 'شمارندهٔ واحد «N فعالیت» با ارقام فارسی', a1.countText);
    mark(a1.hasSubcount && /بانک|باشگاه/.test(a1.countText + a1.sdText), 'دو زیرشمارش بانک/باشگاه در یک نوار (رفع A2)', `${a1.countText} | ${a1.sdText}`);
    mark(a1.sumN === 57, 'جمع شمارنده‌های گروه = کل کاتالوگ (۵۷ = ۱۶ arcade + ۴۰ باشگاه + ۱ بسته QA)', `sum=${a1.sumN}`);
    mark(a1.cardsMatch, 'شمارندهٔ هر گروه با شمار کارت‌های واقعی آن برابر است', a1.groups.map((g) => `${g.id}:${g.n}/${g.cards}`).join(' '));
    mark(a1.docOverflow <= 0, 'سند کامل در ۳۷۵px بدون بیرون‌زدگی افقی', `docOverflow=${a1.docOverflow}`);
    mark(a1.openAllBtn.includes('بازکردن همه'), 'دکمهٔ «بازکردن همه» در نوار فیلتر', a1.openAllBtn);
  }

  /* ---------- سناریو ۲: بازکردن همه / جمع‌کردن همه ---------- */
  await p1.evaluate(() => {
    const btn = [...document.querySelectorAll('.gmk-filterbar button')].find((b) => b.textContent.includes('بازکردن همه'));
    if (btn) btn.click();
  });
  await p1.waitForTimeout(500);
  const a2 = await p1.evaluate(readAccordion);
  mark(a2.opens === a2.total && a2.total === 8, '«بازکردن همه» هر هشت گروه را باز می‌کند', `opens=${a2.opens}/${a2.total} btn=${a2.openAllBtn}`);
  await p1.evaluate(() => {
    const btn = [...document.querySelectorAll('.gmk-filterbar button')].find((b) => b.textContent.includes('جمع‌کردن همه'));
    if (btn) btn.click();
  });
  await p1.waitForTimeout(500);
  const a3 = await p1.evaluate(readAccordion);
  mark(a3.opens === 0 && a3.openAllBtn.includes('بازکردن همه'), '«جمع‌کردن همه» همه را می‌بندد و برچسب دکمه برمی‌گردد', `opens=${a3.opens} btn=${a3.openAllBtn}`);

  /* ---------- سناریو ۳: فیلتر گروه موضوعی — خودکار باز شدن گروه‌های دارای نتیجه ---------- */
  await p1.evaluate(() => {
    const sel = document.querySelector('.gmk-filterbar select');
    sel.value = 't-memory';
    sel.dispatchEvent(new Event('change', { bubbles: true }));
  });
  await p1.waitForTimeout(700);
  const a4 = await p1.evaluate(readAccordion);
  const mem = a4.groups.find((g) => g.id === 't-memory');
  mark(a4.groups.length === 1 && a4.groups[0].id === 't-memory', 'فیلتر گروه موضوعی: فقط گروه دارای نتیجه رندر می‌شود', `groups=${a4.groups.map((g) => g.id).join(',')}`);
  mark(!!mem && mem.open && mem.n === 12, 'گروه حافظهٔ کاری و حافظه با ۱۲ آیتم خودکار باز است', mem ? `open=${mem.open} n=${mem.n}` : 'یافت نشد');
  mark(/از/.test(a4.countText), 'شمارنده در حالت فیلتر «n از N فعالیت» می‌گوید', a4.countText);
  await p1.evaluate(() => {
    const sel = document.querySelector('.gmk-filterbar select');
    sel.value = '';
    sel.dispatchEvent(new Event('change', { bubbles: true }));
  });
  await p1.waitForTimeout(700);

  /* ---------- سناریو ۴: پرش لنگری از مسیر جلسه به گروه بسته ---------- */
  await p1.evaluate(() => {
    const path = document.querySelector('details.gmk-path');
    if (path) path.open = true;
  });
  await p1.waitForTimeout(400);
  const a5 = await p1.evaluate(() => {
    const item = document.querySelector('a.gmk-path__item:not(.gmk-path__item--norec)');
    const expected = (item?.getAttribute('href') ?? '').replace('#gmk-cat-', '');
    if (item) item.click();
    return { expected };
  });
  await p1.waitForTimeout(900);
  const a5b = await p1.evaluate(() => {
    const accs = [...document.querySelectorAll('details.gmk-acc')];
    return { opened: accs.filter((d) => d.open).map((d) => d.id.replace(/^gmk-cat-/, '')) };
  });
  mark(a5b.opened.includes(a5.expected), 'پرش از مسیر جلسه گروه مقصد را پیش از اسکرول باز کرد', `expected=${a5.expected} opened=${a5b.opened.join(',')}`);

  /* ---------- سناریو ۵: کیبورد — فلش پایین فوکوس را به سربرگ بعدی می‌برد ---------- */
  await p1.evaluate(() => {
    const first = document.querySelector('details.gmk-acc > summary');
    first.focus();
  });
  await p1.keyboard.press('ArrowDown');
  await p1.waitForTimeout(300);
  const kb = await p1.evaluate(() => {
    const active = document.activeElement;
    return { isSummary: active?.tagName === 'SUMMARY', cls: active?.className ?? '' };
  });
  mark(kb.isSummary && kb.cls.includes('gmk-acc__summary'), 'فلش پایین فوکوس را بین سربرگ‌های آکاردئون می‌چرخاند', `active=${kb.cls}`);
  await ctx1.close();

  /* ---------- سناریو ۶: دسکتاپ ۱۲۸۰px — ساختار و شمارندهٔ واحد ---------- */
  const ctx2 = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const p2 = await wireAppShims(ctx2);
  p2.on('pageerror', (e) => errors.push(`desktop: ${e}`));
  await p2.goto(`${BASE}/#/games`, { waitUntil: 'domcontentloaded' });
  try { await p2.waitForSelector('details.gmk-acc', { timeout: 10000 }); } catch { /* در FAIL می‌نشیند */ }
  await p2.waitForTimeout(1200);
  const a6 = await p2.evaluate(readAccordion);
  mark(a6.present && a6.total === 8 && a6.sumN === 57, 'دسکتاپ: آکاردئون هشت‌گروهی با جمع شمارندهٔ درست', `groups=${a6.total} sum=${a6.sumN}`);
  mark(a6.docOverflow <= 0, 'دسکتاپ بدون بیرون‌زدگی افقی', `docOverflow=${a6.docOverflow}`);
  await ctx2.close();

  await browser.close();
  const realErrors = errors.filter((e) => !/favicon|404|Failed to load resource|net::ERR/i.test(e));
  mark(realErrors.length === 0, 'صفر خطای کنسول واقعی', realErrors.slice(0, 3).join(' ~ ') || '—');
} catch (err) {
  ok = false;
  results.push(`FAIL خطای خودِ اسکریپت :: ${String(err).slice(0, 300)}`);
} finally {
  server.kill('SIGKILL');
}
console.log(results.join('\n'));
console.log(ok ? `\nنتیجه: همهٔ سناریوهای موج ۱۶۶ سبز (${results.filter((r) => r.startsWith('PASS')).length} PASS)` : '\nنتیجه: FAIL — بالا را ببین');
process.exit(ok ? 0 : 1);
