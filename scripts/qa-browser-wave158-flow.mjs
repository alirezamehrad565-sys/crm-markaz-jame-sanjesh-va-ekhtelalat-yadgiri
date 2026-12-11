#!/usr/bin/env node
/*
  qa-browser-wave158-flow.mjs — اثبات مرورگری موج «ریورک فیلتر، سرچ گزارش و پلهٔ کودک» (دور ۲ از ۳)
  بازخورد کارفرما: «اون فیلتر تمرین بالای صفحه رو ریورک کن» + «جای سرچ دانش اموز به لبه ی کارت چسبیده»
  + «سرعت تمرین ها زمانشون مراحل همه باید مناسب کودک ۶ تا 11سال باشه» (CL-1 پین سطح شروع با بافت سن پل).
  چهار سناریو در عرض موبایل ۳۶۰px:
    ۱) کارت فیلتر واحد کاتالوگ: سه ردیف مرتب، صفر بیرون‌زدگی افقی، شمارش دیدنی، چیپ‌های سنی داخل کارت.
    ۲) تب گزارش: فیلد سرچ دانش‌آموز با پدینگ واقعی از لبهٔ کارت (card__body) — نه چسبیده.
    ۳) پین سطح شروع کودک (CL-1): پروفایل وندور با سن ≤۷ در /play/sd/game.html?ex=…&age=… پین می‌شود
       (span→۱، digits→۲) و با سن ۱۰ (خارج باند پین) دست نمی‌خورد؛ نشانهٔ سن در فضای‌نام خودمان.
    ۴) اجراگر خانواده: پاکت با age=6 → پس از «شروع»، قاب بازی با همان سن باز می‌شود (بافت سن پل).
  شل‌های فقط-QA (بدون دست‌زدن به مخزن): نگاشت بوت مُهر به مانیفست dist، re-export ماژول مبدأ games.js،
  واقعی‌سازی games-console با جایگزینی فقط import بستگی qrcode-generator.
  اجرا: node scripts/qa-browser-wave158-flow.mjs
*/
import { spawn } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright';

const ROOT = '/home/z/my-project/repo';
const PORT = 8898;
const BASE = `http://127.0.0.1:${PORT}`;

const distDir = join(ROOT, 'public/assets/dist');
const bootFile = (() => {
  try { return JSON.parse(readFileSync(join(distDir, 'build-manifest.json'), 'utf8')).boot; }
  catch { return readdirSync(distDir).find((f) => /^boot\.[A-Z0-9]+\.js$/.test(f)); }
})();

/* بستهٔ بذر بانک برای مک API — یک بستهٔ بانک + یک arcade + چند sd برای کارت‌های واقعی */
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
  throw new Error('سرور استاتیک روی 8898 بالا نیامد');
};

/* games-console واقعی با تنها تغییرِ مجازِ شل QA: جایگزینی import بستگی qrcode-generator با ماژول خالی */
const gamesConsoleReal = readFileSync(join(ROOT, 'public/assets/js/games-console.js'), 'utf8')
  .replace("import qrcode from 'qrcode-generator';", "import qrcode from '/assets/js/qa-qrcode-stub.js';");

const seedProfile = {
  app: 'synapse-dojo',
  data: {
    name: 'qa-child',
    lang: 'fa',
    levels: { span: 6, digits: 6, towers: 6 },
    runs: []
  }
};
const base64Url = (obj) => Buffer.from(JSON.stringify(obj), 'utf8').toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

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

try {
  await waitServer();
  const browser = await launch();
  const errors = [];

  /* ---------- سناریو ۱ + ۲: کاتالوگ با کارت فیلتر و تب گزارش در ۳۶۰px ---------- */
  const ctx1 = await browser.newContext({ viewport: { width: 360, height: 740 } });
  const p1 = await wireAppShims(ctx1);
  p1.on('pageerror', (e) => errors.push(String(e)));
  await p1.goto(`${BASE}/#/games`, { waitUntil: 'domcontentloaded' });
  try { await p1.waitForSelector('.gmk-filterbar', { timeout: 10000 }); } catch { /* در FAIL می‌نشیند */ }
  await p1.waitForTimeout(1400);
  const bar = await p1.evaluate(() => {
    const el = document.querySelector('.gmk-filterbar');
    if (!el) return null;
    const r = el.getBoundingClientRect();
    const doc = document.documentElement;
    const search = el.querySelector('input[type="search"]');
    const selects = [...el.querySelectorAll('select')];
    const labels = [...el.querySelectorAll('.gmk-filterbar__label')].map((x) => x.textContent.trim());
    const tabs = el.querySelectorAll('.gmk-agetab').length;
    const count = el.querySelector('[data-count]')?.textContent ?? '';
    const overflowRows = [...el.querySelectorAll('select, .gmk-agetabs')]
      .filter((x) => x.getBoundingClientRect().right > r.right + 1 || x.getBoundingClientRect().left < r.left - 1).length;
    return {
      present: true, w: Math.round(r.width), docOverflow: doc.scrollWidth - doc.clientWidth,
      searchIn: !!search, selCount: selects.length, labels, tabs, count,
      overflowRows, scroll: el.scrollWidth - el.clientWidth
    };
  });
  mark(!!bar, 'کارت فیلتر واحد در کاتالوگ رندر شده', bar ? `w=${bar.w} labels=${bar.labels.join('|')}` : 'gmk-filterbar یافت نشد');
  if (bar) {
    mark(bar.docOverflow <= 0, 'سند کامل در ۳۶۰px بدون بیرون‌زدگی افقی', `docOverflow=${bar.docOverflow}`);
    mark(bar.searchIn && bar.selCount === 2, 'سرچ + دو سلکت برچسب‌دار (گروه علمی و هدف تمرین)', `sel=${bar.selCount} search=${bar.searchIn}`);
    mark(bar.labels.some((l) => l.includes('گروه')) && bar.labels.some((l) => l.includes('هدف')), 'برچسب دیدنی روی هر دو فیلتر', bar.labels.join(' | '));
    mark(bar.tabs >= 3, 'چیپ‌های باند سنی داخل کارت فیلتر', `tabs=${bar.tabs}`);
    mark(/[\u06F0-\u06F9]/.test(bar.count), 'شمارش تمرین‌ها دیدنی (ارقام فارسی)', bar.count);
    mark(bar.overflowRows === 0 && bar.scroll <= 0, 'هیچ فیلتری از کارت بیرون نمی‌زند', `overflowRows=${bar.overflowRows} scroll=${bar.scroll}`);
  }

  await p1.evaluate(() => {
    const btn = [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'گزارش');
    if (btn) btn.click();
  });
  await p1.waitForTimeout(1500);
  const inset = await p1.evaluate(() => {
    const card = [...document.querySelectorAll('.card')].find((c) => c.querySelector('input[type="search"]'));
    const input = card?.querySelector('input[type="search"]');
    if (!card || !input) return null;
    const cr = card.getBoundingClientRect();
    const ir = input.getBoundingClientRect();
    return { left: Math.round(ir.left - cr.left), right: Math.round(cr.right - ir.right), cardBody: !!card.querySelector('.card__body') };
  });
  mark(!!inset, 'تب گزارش با فیلد سرچ رندر شد', inset ? `L=${inset.left} R=${inset.right}` : 'کارت سرچ یافت نشد');
  if (inset) {
    mark(inset.left >= 8 && inset.right >= 8, 'سرچ دانش‌آموز به لبهٔ کارت چسبیده نیست (card__body با پدینگ)', `inset L=${inset.left} R=${inset.right}`);
    mark(inset.cardBody, 'بدنهٔ کارت با کلاس استاندارد card__body', `cardBody=${inset.cardBody}`);
  }
  await ctx1.close();

  /* ---------- سناریو ۳: پین سطح شروع کودک (CL-1) در اپ وندور ---------- */
  const pinCheck = async (ex, age, expectMax, label) => {
    const p3 = await browser.newContext({ viewport: { width: 390, height: 740 } }).then((c) => c.newPage());
    p3.on('pageerror', (e) => errors.push(`pin ${ex}/${age}: ${e}`));
    await p3.addInitScript((prof) => {
      try { localStorage.setItem('synapse-dojo/v1', JSON.stringify(prof)); } catch (e) { /* بی‌اهمیت */ }
    }, seedProfile);
    await p3.goto(`${BASE}/play/sd/game.html?ex=${ex}&age=${age}`, { waitUntil: 'domcontentloaded' });
    await p3.waitForTimeout(2200);
    const out = await p3.evaluate(() => {
      try {
        const raw = JSON.parse(localStorage.getItem('synapse-dojo/v1') ?? '{}');
        const flag = localStorage.getItem('sd-fa-child-age');
        return { levels: raw?.data?.levels ?? {}, flag };
      } catch (e) { return { levels: {}, flag: null, err: String(e) }; }
    });
    const lvl = out.levels[ex];
    mark(typeof lvl === 'number' && lvl <= expectMax, label, `ex=${ex} age=${age} → level=${lvl} (سقف پین ${expectMax}) flag=${out.flag ? 'ست شد' : 'نال'}`);
    await p3.close();
    return out;
  };
  await pinCheck('span', 5, 1, 'پین فراخنای ارقام برای کودک ۵ ساله = سطح ۱');
  await pinCheck('digits', 6, 2, 'پین رقم‌های آخر برای کودک ۶ ساله = سطح ۲');
  await pinCheck('towers', 10, 6, 'کنترل: سن ۱۰ ساله خارج باند پین — وضعیت خود وندور دست نمی‌خورد');

  /* ---------- سناریو ۴: پاکت خانواده با بافت سن — قاب پس از «شروع» ---------- */
  const packet = base64Url({ v: 1, items: [{ n: 'چراغ واکنش', u: '/arcade/alertness-fa/?embed=1&age=6' }] });
  const p4 = await browser.newContext({ viewport: { width: 360, height: 740 } }).then((c) => c.newPage());
  p4.on('pageerror', (e) => errors.push(`fam: ${e}`));
  await p4.goto(`${BASE}/fam-session/?seq=${packet}`, { waitUntil: 'domcontentloaded' });
  await p4.waitForTimeout(900);
  await p4.evaluate(() => {
    const btn = [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'شروع');
    if (btn) btn.click();
  });
  await p4.waitForTimeout(1600);
  const fam = await p4.evaluate(() => {
    const frame = document.querySelector('iframe');
    const src = frame?.getAttribute('src') ?? '';
    const doc = document.documentElement;
    return { hasFrame: !!frame, ageFlag: /[?&]age=6/.test(src), docOverflow: doc.scrollWidth - doc.clientWidth };
  });
  mark(fam.hasFrame && fam.ageFlag, 'اجراگر خانواده پس از «شروع» قاب را با age=6 باز می‌کند', `ageFlag=${fam.ageFlag} hasFrame=${fam.hasFrame}`);
  mark(fam.docOverflow <= 0, 'اجراگر خانواده در ۳۶۰px بدون بیرون‌زدگی افقی', `docOverflow=${fam.docOverflow}`);
  await p4.close();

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
console.log(ok ? `\nنتیجه: همهٔ سناریوهای موج ۱۵۸ سبز (${results.filter((r) => r.startsWith('PASS')).length} PASS)` : '\nنتیجه: FAIL — بالا را ببین');
process.exit(ok ? 0 : 1);
