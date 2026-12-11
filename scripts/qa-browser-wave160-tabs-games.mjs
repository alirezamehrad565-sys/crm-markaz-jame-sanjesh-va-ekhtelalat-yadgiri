#!/usr/bin/env node
/*
  qa-browser-wave160-tabs-games.mjs — اثبات مرورگری موج «نوار تب‌های موبایل و دو تمرین تازهٔ شولته» (دور ۱ از ۲)
  بازخورد کارفرما (با اسکرین‌شات تب‌های بهم‌ریخته): «نوار جابه‌جایی بین تب‌ها بهم ریخته، در موبایل درست رندر نمیشه»
  + فرمان «صفحه رو سیاه نکن» برای دو تمرین تازهٔ شولته.

  سرور استاتیک روی 8896؛ کروم بی‌سر با ویوپورت موبایل 360×800. سه سناریو:
    ۱) نوار تب‌های سراسری (.tabs) در پنج نما — پروفایل دانش‌آموز، بازی‌ها، مالی، تنظیمات، سنجش روزانه:
       بدون بیرون‌زدگی افقی سند (سنجش docOverflow عین موج ۱۵۸)، تب‌ها دولانهٔ هم‌قواره با مرز یکنواخت،
       تب فعال با مرز رنگ primary متمایز؛ + چیپ‌های فیلتر تاریخچه (.tl-filters .chip) بدون سرریز سند.
       احراز هویت با الگوی موج ۱۵۸/۱۵۹: مک /api/me با نقش مدیر (بذر dev-seed-therapist نقش‌های therapist/manager
       را می‌سازد؛ اینجا همان قرارداد data با نقش manager تا همهٔ نماها باز شوند).
    ۲) دو تمرین تازهٔ arcade مستقیم از dist: schulte-table-fa (۵×۵) و rotating-schulte-fa (۴۲ بخش) —
       زمینهٔ صفحه همیشه روشن می‌ماند حتی با ?embed=1&theme=dark (فرمان کارفرما)، ارقام فارسی کامل،
       ضربهٔ درست پیش می‌رود و سبز می‌شود، ضربهٔ غلط شمارش خطا را بالا می‌برد، ضربهٔ دوباره روی عدد
       پیداشده بی‌اثر است، حلقه‌های چرخان پیش از شروع ایست‌اند و در اجرا می‌چرخند، و هیچ عنصر
       زمان‌سنج/زمان‌گذشته‌ای در DOM نیست (تایمر حذف شده).
    ۳) سیم‌کشی اجراگر و کاتالوگ: arcadePlayerSrc مسیر /arcade/<slug>/?embed=1&theme=dark را می‌سازد
       (کلیک «شروع تمرین» روی کارت → src قاب)، کارت هر دو تمرین در کاتالوگ رندر می‌شود، مودال جزئیات
       باند سنی را نشان می‌دهد (چرخان: ۸ تا ۱۵ سال) و بارگذاری مستقیم embed بدون خطای کنسول واقعی است.
  اجرا: node scripts/qa-browser-wave160-tabs-games.mjs
*/
import { spawn } from 'node:child_process';
import { readFileSync, readdirSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright';

const ROOT = '/home/z/my-project/repo';
const PORT = 8896;
const BASE = `http://127.0.0.1:${PORT}`;
const OUT = '/tmp/qa160';
mkdirSync(OUT, { recursive: true });

/* فایل بوت از مانیفست dist خوانده می‌شود — اگر index.html و dist هم‌مُهر نبودند نگاشت می‌شود (الگوی موج ۱۵۸) */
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
  results.push(`${tag} ${label}${ev ? ' :: ' + ev.slice(0, 240) : ''}`);
};

/* مک احراز هویت با الگوی موج‌های پیشین — نقش مدیر تا مالی/تنظیمات/سنجش هم باز شوند */
const ME = { id: 'qa', staffId: 'qa', fullName: 'مدیر آزمون', role: 'manager', email: 'qa@example.com' };
/* پروندهٔ دانش‌آموز آزمونی — فیلدها همان قرارداد /api/students/:id نمای پروفایل */
const QA_STUDENT = {
  id: 's1', firstName: 'آرمین', lastName: 'رضایی', nationalId: '0098765432',
  birthDate: '2016-03-15', grade: 'دوم', schoolId: null, className: 'دوم ۱',
  guardianName: 'ولی آزمون', guardianRelation: 'father', guardianPhone: '09120000000',
  ownerStaffId: 'qa', status: 'active', createdAt: '2025-01-10T00:00:00Z'
};
/* شکل واقعی تنظیمات مرکز — عین قرارداد src/application/settings/service.ts */
const QA_SETTINGS = {
  centerHours: [], screeningTargets: [], meta: {},
  clinicName: '', clinicPhone: '', botUsername: '', botAbout: '',
  defaultReminderHours: 24, notifyBatchHour: 7,
  notifyOnCreate: false, notifyOnMove: false, notifyOnCancel: false,
  notifyDigest: false, notifyWaitlist: false
};

/* بستهٔ بانک برای مک کاتالوگ — بدون یک بستهٔ منتشرشده، نمای کاتالوگ با emptyStateِ «بانک خالی»
   جای همهٔ کارت‌ها (از جمله دو تمرین تازهٔ شولته) را می‌پوشاند (الگوی موج ۱۵۸) */
const QA_PKG = {
  id: 'numline1', version: '1.0.0', status: 'published', titleFa: 'عدد و خط',
  kinds: ['numline'], evidenceLevel: 'B',
  body: { package_id: 'numline1', goals: ['numline'], mastery: { threshold: 85, sessions: 2 }, tone_rules: ['no_timer'] }
};

const json = (obj) => ({ status: 200, contentType: 'application/json', body: JSON.stringify(obj) });
const routeApi = (route) => {
  const path = route.request().url().replace(/^https?:\/\/[^/]+/, '').split('?')[0];
  if (path === '/api/me') return route.fulfill(json({ data: ME }));
  if (/^\/api\/students\/s1$/.test(path)) return route.fulfill(json({ data: QA_STUDENT }));
  if (/^\/api\/students\/s1\/timeline$/.test(path)) return route.fulfill(json({ data: [], nextAction: null, meta: { hasMore: false } }));
  /* قرارداد /api/screening/tags آرایه است و خود /api/screening شیء entries — وارونه‌شان ویزار سنجش می‌میرد */
  if (/^\/api\/screening\/tags$/.test(path)) return route.fulfill(json({ data: [] }));
  if (/^\/api\/screening/.test(path)) return route.fulfill(json({ data: { entries: [] } }));
  /* شکل واقعی /api/settings — سرور همیشه centerHours آرایه‌ای می‌فرستد (service.ts)؛ بدون همین شکل،
     ویزار بازهٔ کاری مرکز در مک می‌میرد و نوار تب‌های تنظیمات اصلاً رندر نمی‌شود */
  if (path === '/api/settings') return route.fulfill(json({ data: QA_SETTINGS }));
  if (path === '/api/settings/scoring') return route.fulfill(json({ data: { weights: {}, defaults: { weights: {}, epochYmd: '2025-01-01' }, epochYmd: '2025-01-01' } }));
  if (path === '/api/games/packages') return route.fulfill(json({ data: [QA_PKG] }));
  return route.fulfill(json({ data: [] }));
};

const server = spawn('python3', ['-m', 'http.server', String(PORT), '--directory', `${ROOT}/public`], { stdio: 'ignore' });
/* کروم محلی: اگر نصب پیش‌فرض Playwright نبود (کش نسخهٔ پیشین)، مسیر شناختهٔ کش استفاده می‌شود */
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
  throw new Error('سرور استاتیک روی 8896 بالا نیامد');
};

const realErrorsOf = (errors) => errors.filter((e) => !/favicon|404|501|Failed to load resource|net::ERR/i.test(e));

/* صفحهٔ اپ با مک API و بلوک سرویس‌ورکر — الگوی موج ۱۵۸ (۳۶۰×۸۰۰) */
const newAppPage = async (browser, errors) => {
  const context = await browser.newContext({ viewport: { width: 360, height: 800 }, serviceWorkers: 'block' });
  const page = await context.newPage();
  page.on('pageerror', (e) => errors.push('pageerror: ' + String(e).slice(0, 160)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text().slice(0, 160)); });
  await page.route('**/api/**', routeApi);
  await page.route('**/public/**', (route) => route.fulfill(json({ data: [] })));
  await page.route('**/sw.js', (route) => route.fulfill({ status: 204, contentType: 'application/javascript', body: '' }));
  await page.route('**/assets/dist/boot.*.js', (route) => {
    try {
      const body = readFileSync(join(distDir, bootFile), 'utf8');
      return route.fulfill({ status: 200, contentType: 'application/javascript', body });
    } catch { return route.abort(); }
  });
  return { context, page };
};

/* صفحهٔ بازی مستقیم از dist — بدون مک API، فقط ساکن */
const newGamePage = async (browser, errors, url) => {
  const context = await browser.newContext({ viewport: { width: 360, height: 800 }, serviceWorkers: 'block' });
  const page = await context.newPage();
  page.on('pageerror', (e) => errors.push('pageerror: ' + String(e).slice(0, 160)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text().slice(0, 160)); });
  await page.route('**/sw.js', (route) => route.fulfill({ status: 204, contentType: 'application/javascript', body: '' }));
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  return { context, page };
};

/* سنجش نوار تب‌ها — عرض، قوارهٔ یکنواخت ردیف‌ها، تمایز تب فعال، سرریز داخلی */
const tabsProbe = () => {
  const tabs = document.querySelector('.tabs');
  const doc = document.scrollingElement;
  if (!tabs) return { missing: true, docSw: doc.scrollWidth, docCw: doc.clientWidth };
  const parent = tabs.parentElement;
  const pr = parent.getBoundingClientRect();
  const tr = tabs.getBoundingClientRect();
  const els = [...tabs.querySelectorAll('.tab')];
  const probe = document.createElement('div');
  probe.style.cssText = 'position:absolute;top:-99px;visibility:hidden;pointer-events:none;border:2px solid var(--primary)';
  document.body.appendChild(probe);
  const primaryColor = getComputedStyle(probe).borderTopColor;
  probe.remove();
  const rows = [];
  for (const el of els) {
    const r = el.getBoundingClientRect();
    const top = Math.round(r.top);
    const row = rows.find((x) => Math.abs(x.top - top) <= 4);
    if (row) row.members.push(el);
    else rows.push({ top, members: [el] });
  }
  rows.sort((a, b) => a.top - b.top);
  return {
    missing: false,
    docSw: doc.scrollWidth,
    docCw: doc.clientWidth,
    tabsW: Math.round(tr.width * 10) / 10,
    parentW: Math.round(pr.width * 10) / 10,
    innerOverflow: tabs.scrollWidth - tabs.clientWidth,
    hasScrollCue: tabs.classList.contains('has-scroll-x'),
    count: els.length,
    heights: els.map((el) => Math.round(el.getBoundingClientRect().height * 10) / 10),
    maxH: Math.max(...els.map((el) => el.getBoundingClientRect().height)),
    minH: Math.min(...els.map((el) => el.getBoundingClientRect().height)),
    rows: rows.map((x) => x.members.length),
    activeCount: els.filter((el) => el.classList.contains('is-active')).length,
    activeBorder: (els.find((el) => el.classList.contains('is-active')) ? getComputedStyle(els.find((el) => el.classList.contains('is-active'))).borderBottomColor : null),
    sampleInactiveBorder: getComputedStyle(els.find((el) => !el.classList.contains('is-active')) ?? els[0]).borderBottomColor,
    primaryColor
  };
};

const checkTabsPage = async (page, { url, expectedTabs, label, shot }) => {
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  try { await page.waitForSelector('.tabs .tab', { timeout: 12000 }); } catch { /* در FAIL می‌نشیند */ }
  await page.waitForTimeout(2000);
  const m = await page.evaluate(tabsProbe);
  if (!m || m.missing) {
    mark(false, `${label}: نوار تب‌ها رندر نشد`, '.tabs یافت نشد');
    return m ?? null;
  }
  mark(m.docSw <= m.docCw + 1, `${label}: سند کامل در 360px بدون بیرون‌زدگی افقی`, `sw=${m.docSw} cw=${m.docCw}`);
  mark(m.tabsW <= m.parentW + 0.6, `${label}: نوار تب‌ها داخل عرض کانتینر است`, `tabsW=${m.tabsW} parentW=${m.parentW}`);
  mark(m.innerOverflow <= 1 && !m.hasScrollCue, `${label}: نوار سرریز افقی داخلی ندارد (کپسول اسکرولی حذف شده)`, `innerOverflow=${m.innerOverflow} cue=${m.hasScrollCue}`);
  mark(m.count === expectedTabs, `${label}: شمار تب‌ها ${expectedTabs}`, `count=${m.count}`);
  mark(m.maxH - m.minH <= 2, `${label}: همهٔ تب‌ها هم‌قواره (لکهٔ کج و بی‌قواره حذف شده)`, `heights=${m.heights.join('/')} max=${Math.round(m.maxH * 10) / 10} min=${Math.round(m.minH * 10) / 10}`);
  const lastOk = m.rows.slice(0, -1).every((n) => n === 2) && (m.rows.at(-1) ?? 0) <= 2;
  mark(lastOk && m.rows.length > 0, `${label}: چیدمان دولانهٔ مرتب`, `rows=${m.rows.join('+')}`);
  mark(m.activeCount === 1, `${label}: دقیقاً یک تب فعال`, `active=${m.activeCount}`);
  mark(m.activeBorder === m.primaryColor, `${label}: تب فعال با مرز رنگ primary متمایز است`, `active=${m.activeBorder} primary=${m.primaryColor} inactive=${m.sampleInactiveBorder}`);
  await page.screenshot({ path: `${OUT}/${shot}`, fullPage: false });
  return m;
};

/* فرمان «صفحه رو سیاه نکن» — زمینهٔ بدنه و تخته باید روشن بماند، حتی با data-sd-theme=dark
   (برای شولتهٔ چرخان تختهٔ .rs-board سنجیده می‌شود چون خانه‌های شطرنجی‌اش عمداً تیرهٔ پین‌شدهٔ اصل‌اند) */
const lightProbe = (cellSel) => {
  const cell = cellSel ? document.querySelector(cellSel) : null;
  const hexOf = (rgb) => {
    const m = /rgba?\((\d+),\s*(\d+),\s*(\d+)/.exec(rgb);
    return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null;
  };
  const lum = (rgb) => {
    const c = hexOf(rgb);
    return c ? c[0] + c[1] + c[2] : -1;
  };
  return {
    theme: document.documentElement.getAttribute('data-sd-theme'),
    embed: document.documentElement.getAttribute('data-sd-embed'),
    bodyBg: getComputedStyle(document.body).backgroundColor,
    bodyLum: lum(getComputedStyle(document.body).backgroundColor),
    cellBg: cell ? getComputedStyle(cell).backgroundColor : null,
    cellLum: cell ? lum(getComputedStyle(cell).backgroundColor) : null,
    docSw: document.scrollingElement.scrollWidth,
    docCw: document.scrollingElement.clientWidth
  };
};

/* هیچ عنصر زمان‌سنج/زمان‌گذشته‌ای در DOM نباشد — فرمان حذف تایمر */
const timerProbe = () => {
  const nodes = [...document.querySelectorAll('body [id], body [class]')].filter((n) => {
    const key = `${n.id} ${n.className}`.toLowerCase();
    return /timer|stopwatch|countdown|elapsed|besttime|time/.test(key);
  }).map((n) => `${n.tagName.toLowerCase()}.${String(n.className).slice(0, 30)}`);
  const text = document.body.textContent ?? '';
  return {
    nodes,
    hasFaTimeWord: /زمان|بهترین|ثانیه|ساعت/.test(text),
    hasClock: /\d{1,2}:\d{2}/.test(text)
  };
};

try {
  await waitServer();
  const browser = await launch();

  /* ───────── سناریو ۱ — نوار تب‌های سراسری در ۳۶۰px (باگ کارفرما) ───────── */
  {
    const errors = [];
    const { context, page } = await newAppPage(browser, errors);

    const mp = await checkTabsPage(page, {
      url: `${BASE}/#/students/s1`, expectedTabs: 7, label: 'پروفایل دانش‌آموز (۷ تب)', shot: 'tabs-students-360.png'
    });
    if (mp && !mp.missing) console.log('MEASURE students ' + JSON.stringify(mp));

    /* چیپ‌های فیلتر تاریخچه — باید بشکنند، نه سرریز */
    await page.evaluate(() => { document.querySelector('[data-tab="timeline"]')?.click(); });
    await page.waitForTimeout(1400);
    const tl = await page.evaluate(() => {
      const doc = document.scrollingElement;
      const rows = [...document.querySelectorAll('.tl-filters')].filter((n) => n.offsetParent !== null);
      const chips = rows.flatMap((n) => [...n.querySelectorAll('.chip')]);
      const out = chips.filter((c) => {
        const r = c.getBoundingClientRect();
        const pr = c.parentElement.getBoundingClientRect();
        return r.right > pr.right + 1 || r.left < pr.left - 1;
      }).length;
      return {
        docSw: doc.scrollWidth, docCw: doc.clientWidth,
        rows: rows.length, chips: chips.length, outOfRow: out,
        inner: rows.map((n) => n.scrollWidth - n.clientWidth)
      };
    });
    mark(tl.docSw <= tl.docCw + 1, 'چیپ‌های فیلتر تاریخچه: سند در 360px بدون بیرون‌زدگی افقی', `sw=${tl.docSw} cw=${tl.docCw}`);
    mark(tl.chips >= 10, 'ده چیپ فیلتر تاریخچه رندر شده', `chips=${tl.chips} rows=${tl.rows}`);
    mark(tl.outOfRow === 0 && Math.max(...tl.inner, 0) <= 1, 'چیپ‌های تاریخچه می‌شکنند و از ردیف بیرون نمی‌زنند', `outOfRow=${tl.outOfRow} inner=${tl.inner.join('/')}`);
    /* تصویر شاهد باید خودِ چیپ‌ها را نشان دهد نه بالای صفحه — نخستین ردیف دیدنیِ فیلتر به مرکز نما آورده
       می‌شود؛ querySelector خام ردیف پنهان «rail فصل‌ها» (display:none) را برمی‌گرداند که scrollIntoView
       رویش بی‌اثر است و عکس بدون چیپ می‌ماند */
    await page.evaluate(() => {
      const row = [...document.querySelectorAll('.tl-filters')].find((n) => n.offsetParent !== null && n.children.length > 0);
      row?.scrollIntoView({ block: 'center' });
    });
    await page.waitForTimeout(400);
    await page.screenshot({ path: `${OUT}/tabs-timeline-chips-360.png`, fullPage: false });

    await checkTabsPage(page, { url: `${BASE}/#/games`, expectedTabs: 3, label: 'بازی‌های تعاملی (۳ تب)', shot: 'tabs-games-360.png' });
    await checkTabsPage(page, { url: `${BASE}/#/finance`, expectedTabs: 3, label: 'بودجه و مالی (۳ تب)', shot: 'tabs-finance-360.png' });
    await checkTabsPage(page, { url: `${BASE}/#/settings`, expectedTabs: 7, label: 'تنظیمات (۷ تب مدیر)', shot: 'tabs-settings-360.png' });
    await checkTabsPage(page, { url: `${BASE}/#/screening`, expectedTabs: 2, label: 'سنجش روزانه (۲ تب)', shot: 'tabs-screening-360.png' });

    const real = realErrorsOf(errors);
    mark(real.length === 0, 'سناریو ۱: صفر خطای کنسول واقعی در پنج نما', real.slice(0, 3).join(' | '));
    await context.close();
  }

  /* ───────── سناریو ۲ — دو تمرین تازهٔ شولته، مستقیم از dist ───────── */
  {
    /* جدول شولته ۵×۵ */
    const errors = [];
    let { context, page } = await newGamePage(browser, errors, `${BASE}/arcade/schulte-table-fa/`);
    try { await page.waitForSelector('.st-cell', { timeout: 8000 }); } catch { /* در FAIL می‌نشیند */ }
    await page.waitForTimeout(600);

    let grid = await page.evaluate(() => ({
      cells: document.querySelectorAll('.st-cell').length,
      cols: (getComputedStyle(document.querySelector('.st-board')).gridTemplateColumns || '').split(' ').filter(Boolean).length,
      values: [...document.querySelectorAll('.st-cell')].map((c) => ({ v: Number(c.dataset.value), t: c.textContent.trim() })),
      light: null, timer: null, doc: null
    }));
    grid.light = await page.evaluate(lightProbe, '.st-cell');
    grid.timer = await page.evaluate(timerProbe);
    const faOk = grid.values.length === 25
      && grid.values.every(({ v, t }) => v >= 1 && v <= 25 && t === String(v).replace(/[0-9]/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]))
      && new Set(grid.values.map(({ v }) => v)).size === 25;
    mark(grid.cells === 25 && grid.cols === 5, 'شولتهٔ جدولی: شبکهٔ ۵×۵ با ۲۵ خانه رندر شده', `cells=${grid.cells} cols=${grid.cols}`);
    mark(faOk, 'شولتهٔ جدولی: ارقام فارسی ۱ تا ۲۵ روی همهٔ خانه‌ها', `n=${grid.values.length}`);
    mark(grid.light.theme == null && grid.light.bodyLum >= 700 && grid.light.cellLum >= 700, 'شولتهٔ جدولی (نمای مستقیم): زمینه روشن می‌ماند', `body=${grid.light.bodyBg} cell=${grid.light.cellBg}`);
    mark(grid.timer.nodes.length === 0 && !grid.timer.hasFaTimeWord && !grid.timer.hasClock, 'شولتهٔ جدولی: هیچ عنصر تایمر/زمان در DOM نیست', JSON.stringify(grid.timer));
    mark(grid.light.docSw <= grid.light.docCw + 1, 'شولتهٔ جدولی: سند در 360px بدون بیرون‌زدگی افقی', `sw=${grid.light.docSw} cw=${grid.light.docCw}`);
    await page.screenshot({ path: `${OUT}/schulte-open-360.png`, fullPage: false });

    /* شبیه‌سازی اجرا: شروع → ضربهٔ درست ۱ → غلط → دوباره روی پیداشده
       لمس‌ها با dispatchEvent — یکسان برای دکمهٔ HTML و بخش SVG */
    const tap = (sel) => page.evaluate((s) => {
      document.querySelector(s).dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window }));
    }, sel);
    await page.click('#st-start');
    await page.waitForTimeout(300);
    await tap('[data-value="1"]');
    await page.waitForTimeout(500); /* فلاش سبز ۱۵۰ms بماند تا نشانهٔ پایدار «found» بنشیند */
    const afterHit = await page.evaluate(() => ({
      next: document.getElementById('st-next').textContent.trim(),
      errs: document.getElementById('st-errors').textContent.trim(),
      foundCls: document.querySelector('[data-value="1"]').className
    }));
    mark(afterHit.next === 'عدد بعدی: ۲', 'شولتهٔ جدولی: ضربهٔ درستِ ۱ نشانگر را به ۲ می‌برد', afterHit.next);
    mark(afterHit.foundCls.includes('found'), 'شولتهٔ جدولی: خانهٔ پیداشده نشانهٔ سبز می‌گیرد', afterHit.foundCls);
    await tap('[data-value="25"]');
    await page.waitForTimeout(120);
    const afterWrong = await page.evaluate(() => document.getElementById('st-errors').textContent.trim());
    mark(afterWrong === 'خطاها: ۱', 'شولتهٔ جدولی: ضربهٔ غلط شمارش خطا را یک واحد بالا می‌برد', afterWrong);
    await tap('[data-value="1"]');
    await page.waitForTimeout(120);
    const afterRe = await page.evaluate(() => ({
      errs: document.getElementById('st-errors').textContent.trim(),
      next: document.getElementById('st-next').textContent.trim()
    }));
    mark(afterRe.errs === 'خطاها: ۱' && afterRe.next === 'عدد بعدی: ۲', 'شولتهٔ جدولی: ضربهٔ دوباره روی عدد پیداشده بی‌اثر است (خطا و نشانگر ثابت)', `errs=${afterRe.errs} next=${afterRe.next}`);
    await page.screenshot({ path: `${OUT}/schulte-play-360.png`, fullPage: false });

    /* بازبارگذاری با embed تیره — فرمان «صفحه رو سیاه نکن» */
    const dark = await newGamePage(browser, errors, `${BASE}/arcade/schulte-table-fa/?embed=1&theme=dark`);
    try { await dark.page.waitForSelector('.st-cell', { timeout: 8000 }); } catch { /* در FAIL می‌نشیند */ }
    await dark.page.waitForTimeout(600);
    const dLight = await dark.page.evaluate(lightProbe, '.st-cell');
    const dOpen = await dark.page.evaluate(() => {
      const open = document.getElementById('st-open');
      const btn = document.getElementById('st-start');
      return { hidden: open?.hidden, visible: Boolean(btn && btn.offsetParent !== null) };
    });
    mark(dLight.theme === 'dark' && dLight.embed === '1', 'شولتهٔ جدولی (embed تیره): پل arcade صفت تم را می‌گذارد', `theme=${dLight.theme} embed=${dLight.embed}`);
    mark(dLight.bodyLum >= 700 && dLight.cellLum >= 700, 'شولتهٔ جدولی (embed تیره): صفحه همچنان روشن است — سیاه نشده', `body=${dLight.bodyBg} cell=${dLight.cellBg}`);
    mark(dOpen.visible && !dOpen.hidden, 'شولتهٔ جدولی (embed تیره): کارت شروع دیدنی است', `visible=${dOpen.visible}`);
    await dark.page.screenshot({ path: `${OUT}/schulte-embed-dark-360.png`, fullPage: false });
    await dark.context.close();
    const real = realErrorsOf(errors);
    mark(real.length === 0, 'شولتهٔ جدولی: صفر خطای کنسول واقعی', real.slice(0, 3).join(' | '));
    await context.close();

    /* شولتهٔ چرخان ۴۲ بخش */
    const errors2 = [];
    ({ context, page } = await newGamePage(browser, errors2, `${BASE}/arcade/rotating-schulte-fa/`));
    try { await page.waitForSelector('.rs-sector', { timeout: 8000 }); } catch { /* در FAIL می‌نشیند */ }
    await page.waitForTimeout(600);

    const before = await page.evaluate(() => {
      const nums = [...document.querySelectorAll('.rs-num')].map((t) => t.textContent.trim());
      const play = [...document.querySelectorAll('.rs-ring')].map((r) => getComputedStyle(r).animationPlayState);
      return {
        sectors: document.querySelectorAll('.rs-sector').length,
        nums,
        faOk: nums.length === 42 && new Set(nums).size === 42
          && nums.every((t) => /^[۰-۹]+$/.test(t) && Number(t.replace(/[۰-۹]/g, (d) => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d))) >= 1 && Number(t.replace(/[۰-۹]/g, (d) => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d))) <= 42),
        play,
        idle: document.body.classList.contains('is-idle'),
        light: null, timer: null, doc: null
      };
    });
    before.light = await page.evaluate(lightProbe, '.rs-board');
    before.timer = await page.evaluate(timerProbe);
    mark(before.sectors === 42 && before.faOk, 'شولتهٔ چرخان: تختهٔ SVG با ۴۲ بخش و ارقام فارسی ۱ تا ۴۲', `sectors=${before.sectors} faOk=${before.faOk}`);
    mark(before.play.length === 3 && before.play.every((p) => p === 'paused') && before.idle, 'شولتهٔ چرخان: حلقه‌ها پیش از شروع ایستاده‌اند', `play=${before.play.join('/')} idle=${before.idle}`);
    mark(before.light.theme == null && before.light.bodyLum >= 700 && before.light.cellLum >= 700, 'شولتهٔ چرخان (نمای مستقیم): زمینهٔ صفحه و تخته روشن می‌ماند', `body=${before.light.bodyBg} board=${before.light.cellBg}`);
    mark(before.timer.nodes.length === 0 && !before.timer.hasFaTimeWord && !before.timer.hasClock, 'شولتهٔ چرخان: هیچ عنصر تایمر/زمان در DOM نیست', JSON.stringify(before.timer));
    mark(before.light.docSw <= before.light.docCw + 1, 'شولتهٔ چرخان: سند در 360px بدون بیرون‌زدگی افقی', `sw=${before.light.docSw} cw=${before.light.docCw}`);
    await page.screenshot({ path: `${OUT}/rotating-open-360.png`, fullPage: false });

    await page.click('#rs-start');
    await page.waitForTimeout(400);
    const running = await page.evaluate(() => ({
      play: [...document.querySelectorAll('.rs-ring')].map((r) => getComputedStyle(r).animationPlayState),
      idle: document.body.classList.contains('is-idle')
    }));
    mark(running.play.length === 3 && running.play.every((p) => p === 'running') && !running.idle, 'شولتهٔ چرخان: پس از شروع حلقه‌ها می‌چرخند', `play=${running.play.join('/')}`);
    await tap('[data-number="1"]');
    await page.waitForTimeout(150);
    const rHit = await page.evaluate(() => ({
      next: document.getElementById('rs-next').textContent.trim(),
      found: document.querySelector('[data-number="1"]').classList.contains('is-found'),
      green: getComputedStyle(document.querySelector('[data-number="1"] .rs-cell')).fill
    }));
    mark(rHit.next === 'عدد بعدی: ۲ از ۴۲' && rHit.found, 'شولتهٔ چرخان: ضربهٔ درستِ ۱ نشانگر را به ۲ می‌برد و بخش سبز می‌شود', `next=${rHit.next} found=${rHit.found} fill=${rHit.green}`);
    await tap('[data-number="42"]');
    await page.waitForTimeout(150);
    const rWrong = await page.evaluate(() => document.getElementById('rs-mistakes').textContent.trim());
    mark(rWrong === 'خطاها: ۱', 'شولتهٔ چرخان: ضربهٔ غلط شمارش خطا را یک واحد بالا می‌برد', rWrong);
    await tap('[data-number="1"]');
    await page.waitForTimeout(150);
    const rRe = await page.evaluate(() => ({
      errs: document.getElementById('rs-mistakes').textContent.trim(),
      next: document.getElementById('rs-next').textContent.trim()
    }));
    mark(rRe.errs === 'خطاها: ۱' && rRe.next === 'عدد بعدی: ۲ از ۴۲', 'شولتهٔ چرخان: ضربهٔ دوباره روی عدد پیداشده بی‌اثر است', `errs=${rRe.errs} next=${rRe.next}`);
    await page.screenshot({ path: `${OUT}/rotating-play-360.png`, fullPage: false });

    const dark2 = await newGamePage(browser, errors2, `${BASE}/arcade/rotating-schulte-fa/?embed=1&theme=dark`);
    try { await dark2.page.waitForSelector('.rs-sector', { timeout: 8000 }); } catch { /* در FAIL می‌نشیند */ }
    await dark2.page.waitForTimeout(600);
    const d2Light = await dark2.page.evaluate(lightProbe, '.rs-board');
    const d2Open = await dark2.page.evaluate(() => {
      const btn = document.getElementById('rs-start');
      return { visible: Boolean(btn && btn.offsetParent !== null), hidden: document.getElementById('rs-open')?.hidden };
    });
    const d2Paused = await dark2.page.evaluate(() => [...document.querySelectorAll('.rs-ring')].map((r) => getComputedStyle(r).animationPlayState));
    mark(d2Light.theme === 'dark' && d2Light.embed === '1', 'شولتهٔ چرخان (embed تیره): پل arcade صفت تم را می‌گذارد', `theme=${d2Light.theme} embed=${d2Light.embed}`);
    mark(d2Light.bodyLum >= 700 && d2Light.cellLum >= 700, 'شولتهٔ چرخان (embed تیره): صفحه و تخته همچنان روشن‌اند — سیاه نشده', `body=${d2Light.bodyBg} board=${d2Light.cellBg}`);
    mark(d2Paused.every((p) => p === 'paused'), 'شولتهٔ چرخان (embed تیره): حلقه‌ها پیش از شروع ایستاده‌اند', d2Paused.join('/'));
    mark(d2Open.visible && !d2Open.hidden, 'شولتهٔ چرخان (embed تیره): کارت شروع دیدنی است', `visible=${d2Open.visible}`);
    await dark2.page.screenshot({ path: `${OUT}/rotating-embed-dark-360.png`, fullPage: false });
    await dark2.context.close();
    const real2 = realErrorsOf(errors2);
    mark(real2.length === 0, 'شولتهٔ چرخان: صفر خطای کنسول واقعی', real2.slice(0, 3).join(' | '));
    await context.close();
  }

  /* ───────── سناریو ۳ — سیم‌کشی اجراگر و کارت‌های کاتالوگ ───────── */
  {
    const errors = [];
    const { context, page } = await newAppPage(browser, errors);
    await page.goto(`${BASE}/#/games`, { waitUntil: 'domcontentloaded' });
    try { await page.waitForSelector('[data-arcade="schulte-table-fa"]', { timeout: 12000 }); } catch { /* در FAIL می‌نشیند */ }
    await page.waitForTimeout(1500);

    const cat = await page.evaluate(() => ({
      schulte: document.querySelector('[data-arcade="schulte-table-fa"]')?.textContent.includes('جدول شولته') ?? false,
      rotating: document.querySelector('[data-arcade="rotating-schulte-fa"]')?.textContent.includes('شولتهٔ چرخان') ?? false
    }));
    mark(cat.schulte && cat.rotating, 'کاتالوگ: کارت هر دو تمرین تازه رندر شده', `schulte=${cat.schulte} rotating=${cat.rotating}`);

    /* کلیک «شروع تمرین» روی هر کارت → قاب با مسیر arcadePlayerSrc باز می‌شود */
    const playerSrcOf = async (slug) => {
      await page.evaluate((s) => {
        const card = document.querySelector(`[data-arcade="${s}"]`);
        [...card.querySelectorAll('button')].find((b) => b.textContent.includes('شروع تمرین'))?.click();
      }, slug);
      await page.waitForSelector('.gplayer__frame', { timeout: 6000 });
      await page.waitForTimeout(400);
      const src = await page.evaluate(() => document.querySelector('.gplayer__frame')?.getAttribute('src'));
      await page.keyboard.press('Escape');
      await page.waitForTimeout(300);
      return src;
    };
    const src1 = await playerSrcOf('schulte-table-fa');
    mark(src1 === '/arcade/schulte-table-fa/?embed=1&theme=dark', 'اجراگر: قاب شولتهٔ جدولی با embed=1&theme=dark باز می‌شود', `src=${src1}`);
    const src2 = await playerSrcOf('rotating-schulte-fa');
    mark(src2 === '/arcade/rotating-schulte-fa/?embed=1&theme=dark', 'اجراگر: قاب شولتهٔ چرخان با embed=1&theme=dark باز می‌شود', `src=${src2}`);

    /* مودال جزئیات — باند سنی */
    const detailOf = async (slug) => {
      await page.evaluate((s) => {
        const card = document.querySelector(`[data-arcade="${s}"]`);
        [...card.querySelectorAll('button')].find((b) => b.textContent.includes('جزئیات'))?.click();
      }, slug);
      await page.waitForTimeout(600);
      const txt = await page.evaluate(() => document.querySelector('.modal')?.textContent ?? '');
      await page.evaluate(() => { [...document.querySelectorAll('.modal button')].find((b) => b.textContent.includes('بستن'))?.click(); });
      await page.waitForTimeout(300);
      return txt;
    };
    const dSchulte = await detailOf('schulte-table-fa');
    mark(dSchulte.includes('باند سنی') && dSchulte.includes('۵ تا ۱۵ سال'), 'مودال جزئیات شولتهٔ جدولی: باند سنی ۵ تا ۱۵ سال', dSchulte.slice(0, 120));
    const dRot = await detailOf('rotating-schulte-fa');
    mark(dRot.includes('باند سنی') && dRot.includes('۸ تا ۱۵ سال'), 'مودال جزئیات شولتهٔ چرخان: باند سنی ۸ تا ۱۵ سال (از ۸ سالگی)', dRot.slice(0, 120));
    /* فکت سنی کارت چرخان عین مودال استخراج و چاپ می‌شود تا در گزارش موج ثبت باشد */
    const rotAgeFact = /باند سنی.{0,12}?سال/.exec(dRot)?.[0] ?? 'یافت نشد';
    console.log('MEASURE rotating-age-fact ' + rotAgeFact);
    await page.screenshot({ path: `${OUT}/games-catalog-360.png`, fullPage: false });
    await context.close();

    /* بارگذاری مستقیم دو صفحه با پارامترهای اجراگر — کارت شروع دیدنی + صفر خطای کنسول */
    const embedErrors = [];
    for (const slug of ['schulte-table-fa', 'rotating-schulte-fa']) {
      const { context: c3, page: p3 } = await newGamePage(browser, embedErrors, `${BASE}/arcade/${slug}/?embed=1&theme=dark`);
      await p3.waitForTimeout(1200);
      const open = await p3.evaluate(() => {
        const btn = document.querySelector('#st-start, #rs-start');
        return Boolean(btn && btn.offsetParent !== null);
      });
      const n = await p3.evaluate(() => document.querySelectorAll('.st-cell, .rs-sector').length);
      mark(open, `اجراگر: بارگذاری مستقیم ${slug} با embed تیره — کارت شروع دیدنی`, `start=${open} cells=${n}`);
      await p3.screenshot({ path: `${OUT}/embed-${slug}-360.png`, fullPage: false });
      await c3.close();
    }
    const real3 = realErrorsOf(embedErrors);
    mark(real3.length === 0, 'اجراگر: صفر خطای کنسول واقعی در بارگذاری مستقیم embed', real3.slice(0, 3).join(' | '));
  }

  await browser.close();
} catch (err) {
  ok = false;
  results.push(`FAIL خطای خودِ اسکریپت :: ${String(err).slice(0, 300)}`);
} finally {
  server.kill('SIGKILL');
}
console.log(results.join('\n'));
const passCount = results.filter((r) => r.startsWith('PASS')).length;
console.log(ok ? `\nنتیجه: موج ۱۶۰ سبز (${passCount} PASS)` : '\nنتیجه: FAIL — بالا را ببین');
process.exit(ok ? 0 : 1);
