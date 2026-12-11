#!/usr/bin/env node
/*
  qa-browser-wave159-effort.mjs — اثبات مرورگری موج «کارنامهٔ تلاش کودک» (لایهٔ انگیزشی §۱۰
  سند نقد کاپیتان‌لاگ — W159) در عرض موبایل ۳۶۰px.
  سناریو: ورود درمانگر از مسیر قرارداد /api/me (همان الگوی شل QA موج‌های ۱۵۸) → باز شدن پروفایل
  دانش‌آموز دارندهٔ دادهٔ بازی/اجرا در تب «جلسه‌ها» (hash همان قرارداد روتر: #/students/<id>?tab=sessions)
  → یافتن کارت section[aria-label="کارنامهٔ تلاش کودک"] و سنجش:
    ① وجود کارت و چیپ «همراه خانواده»
    ② دست‌کم یک خط .gmk-effort__line در بدنهٔ کارت
    ③ خط مرزی «این کارنامه برای انگیزه است؛ گزارش بالینی با درمانگر است.» (شاخهٔ داده)
       یا خط حالت خالی «هنوز تمرینی ثبت نشده است؛ اولین جلسه در راه است.» (شاخهٔ بی‌سابقه)
    ④ سرریز افقی کارت صفر (scrollWidth ≤ clientWidth) و بی‌افزایش سرریز افقی سند
    ⑤ صفر خطای کنسول واقعی (همان فیلتر نویز اسکریپت‌های موج ۱۵۸)
  دو شاخهٔ داده: qa-child-1 با گزارش پیشرفت پر (عین شکل ChildProgressReportPayload فیکسچر آزمون
  front-child-effort.test.ts) و qa-child-2 با totals.runs=۰ — هر دو شاخه سنجیده و در خروجی
  اعلام می‌شود کدام شاخه رندر شد.
  شل‌های فقط-QA (بدون دست‌زدن به مخزن، همان الگوی qa-browser-wave158-flow.mjs):
    - نگاشت بوت مُهر index.html به فایل مانیفست dist؛
    - re-export ماژول مبدأ games.js؛
    - واقعی‌سازی games-console با جایگزینی فقط import بستگی qrcode-generator؛
    - سروِ ماژول مبدأ views/student-profile.js به‌جای چانک کهنهٔ dist (باندل dist مقدم بر
      موج ۱۵۹ است و کارت تلاش را ندارد؛ مبدأ همان چیزی است که در بیلد بعدی منتشر می‌شود).
  اجرا: node scripts/qa-browser-wave159-effort.mjs
*/
import { spawn } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright';

const ROOT = '/home/z/my-project/repo';
const PORT = 8897;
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
    try { const res = await fetch(`${BASE}/index.html`); if (res.ok) return; }
    catch { /* هنوز بالا نیامده */ }
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error('سرور استاتیک روی 8897 بالا نیامد');
};

/* games-console واقعی با تنها تغییرِ مجازِ شل QA: جایگزینی import بستگی qrcode-generator با ماژول خالی */
const gamesConsoleReal = readFileSync(join(ROOT, 'public/assets/js/games-console.js'), 'utf8')
  .replace("import qrcode from 'qrcode-generator';", "import qrcode from '/assets/js/qa-qrcode-stub.js';");
/* ماژول مبدأ پروفایل — به‌جای چانک کهنهٔ dist سرو می‌شود (توضیح در سربرگ).
   الگوی همان موج ۱۵۸: re-export با نشانی مطلق — چانک dist روی /assets/dist/ سرو می‌شود و
   ایمپورت نسبی مبدأ («../api.js») روی آن نشانی به مسیر اشتباه می‌ریزد؛ با این شیم، ماژول مبدأ
   از نشانی خودش (/assets/js/views/) بار می‌شود و همهٔ ایمپورت‌های نسبی‌اش درست حل می‌شود. */
const studentProfileSrc = `export { renderStudentProfile } from '/assets/js/views/student-profile.js';`;

/* جلسهٔ درمانگر از همان قرارداد شل QA موج ۱۵۸ — این‌بار با نقش therapist و staffId هم‌جفت با مالک پرونده
   (دید بالینی پروفایل therapist فقط وقتی ownerStaffId === session.user.staffId است باز می‌شود) */
const QA_THERAPIST = { id: 'qa', fullName: 'درمانگر آزمون', role: 'therapist', email: 'qa@example.com', staffId: 'st1' };
const QA_STUDENT = {
  id: 'qa-child-1', firstName: 'آرش', lastName: 'آزمون', grade: '2', status: 'active',
  ownerStaffId: 'st1', schoolId: null, createdAt: '2026-09-01T08:00:00Z'
};

/* فیکسچر گزارش پیشرفت — عین شکل ChildProgressReportPayload (فیکسچر آزمون front-child-effort.test.ts) */
const point = (at, metrics = {}, o = {}) => ({
  at, duration_ms: o.duration_ms ?? 180000, end_state: o.end_state ?? 'completed',
  score_raw: o.score_raw ?? null, level_index: o.level_index ?? null, metrics
});
const DATA_REPORT = {
  child_id: 'qa-child-1',
  generated_at: '2026-12-07T08:00:00.000Z',
  weeks: 12,
  totals: { runs: 9, completed: 9, abandoned: 0, abandoned_rate_pct: 0, minutes_total: 84,
    first_run_at: null, last_run_at: null, gap_days_since_last: null, runs_per_week_avg: 1 },
  by_domain: [],
  games: [
    { slug: 'alertness-fa', runs: 4, completed: 4, abandoned: 0, last_played_at: '2026-11-30T09:00:00Z', gap_days: null,
      series: [
        point('2026-11-02T09:00:00Z', { srt_median_ms: 900 }, { level_index: 1 }),
        point('2026-11-16T09:00:00Z', { srt_median_ms: 860 }, { level_index: 2 }),
        point('2026-11-30T09:00:00Z', { srt_median_ms: 820 }, { level_index: 2 })
      ],
      primary: { key: 'srt_median_ms', value_last: 820, value_best: 820, direction: 'lower' } },
    { slug: 'spatial-nback-fa', runs: 3, completed: 3, abandoned: 0, last_played_at: '2026-11-28T09:00:00Z', gap_days: null,
      series: [
        point('2026-11-07T09:00:00Z', { nb_accuracy: 0.62 }, { level_index: 2 }),
        point('2026-11-18T09:00:00Z', { nb_accuracy: 0.7 }, { level_index: 3 }),
        point('2026-11-28T09:00:00Z', { nb_accuracy: 0.78 }, { level_index: 3 })
      ],
      primary: { key: 'nb_accuracy', value_last: 0.78, value_best: 0.78, direction: 'higher' } },
    { slug: 'sd-memoria-fa', runs: 2, completed: 2, abandoned: 0, last_played_at: '2026-11-25T09:00:00Z', gap_days: null,
      series: [point('2026-11-12T09:00:00Z'), point('2026-11-25T09:00:00Z')],
      primary: null }
  ],
  flags: [],
  version: '19.0.0'
};
/* شاخهٔ بی‌سابقه: همان قرارداد با اجرای صفر (برای پروفایل دوم) */
const EMPTY_REPORT = { ...DATA_REPORT, child_id: 'qa-child-2',
  totals: { ...DATA_REPORT.totals, runs: 0, completed: 0, minutes_total: 0 }, games: [] };

const wireAppShims = async (context, childId, report) => {
  const page = await context.newPage();
  const json = (obj) => ({ status: 200, contentType: 'application/json', body: JSON.stringify(obj) });
  await page.route('**/api/**', (route) => {
    const url = route.request().url();
    if (url.includes('/api/me')) return route.fulfill(json({ data: QA_THERAPIST }));
    if (url.includes(`/api/games/children/${childId}/progress`)) return route.fulfill(json({ data: report }));
    if (url.includes(`/api/games/children/${childId}/recommendations`)) return route.fulfill(json({ data: { session_recipe: [] } }));
    if (url.includes(`/api/students/${childId}/`)) return route.fulfill(json({ data: [] }));
    if (url.includes(`/api/students/${childId}`)) return route.fulfill(json({ data: { ...QA_STUDENT, id: childId } }));
    if (url.includes('/api/games/packages')) return route.fulfill(json({ data: [] }));
    if (url.includes('/api/games/goals')) return route.fulfill(json({ data: [] }));
    return route.fulfill(json({ data: [] }));
  });
  /* سرویس‌ورکر خاموش (دو لایه، همان الگوی موج ۱۵۸): مسدودسازی سطح کانتکست + پاسخ ۲۰۴ */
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
  await page.route('**/assets/dist/student-profile.*.js', (route) => route.fulfill({
    status: 200, contentType: 'application/javascript', body: studentProfileSrc
  }));
  await page.route('**/assets/js/games-console.js', (route) => route.fulfill({ status: 200, contentType: 'application/javascript', body: gamesConsoleReal }));
  await page.route('**/assets/js/qa-qrcode-stub.js', (route) => route.fulfill({ status: 200, contentType: 'application/javascript', body: 'export default function qrcode() { return { create(){ return { getDataUrl(){ return ""; }, add(){}, make(){} } }, make(){} }; }' }));
  return page;
};

/* سنجش کارت تلاش — هم‌قاعده با اسکریپت‌های موج ۱۵۸: +۱px گرانش مقایسه و گردکردن اعداد */
const effortProbeOf = (page) => page.evaluate(() => {
  const section = document.querySelector('section[aria-label="کارنامهٔ تلاش کودک"]');
  const doc = document.documentElement;
  const out = { present: !!section, docOverflow: doc.scrollWidth - doc.clientWidth };
  if (!section) {
    /* شواهد برای حالت خطا: متنِ آخرین state-block در کارت «بازی‌های تعاملی» پروفایل */
    const blocks = [...document.querySelectorAll('.state-block p')];
    out.lastStateText = blocks.length ? blocks[blocks.length - 1].textContent.trim() : null;
    return out;
  }
  const r = section.getBoundingClientRect();
  const body = section.querySelector('.gmk-effort__body');
  const lines = [...section.querySelectorAll('.gmk-effort__line')].map((p) => p.textContent.trim());
  const chip = section.querySelector('.gmk-fact')?.textContent.trim() ?? null;
  return {
    present: true,
    w: Math.round(r.width),
    cardOverflow: section.scrollWidth - section.clientWidth,
    docOverflow: doc.scrollWidth - doc.clientWidth,
    chip, lines,
    lineCount: lines.length,
    hasBoundary: lines.includes('این کارنامه برای انگیزه است؛ گزارش بالینی با درمانگر است.'),
    hasEmpty: lines.includes('هنوز تمرینی ثبت نشده است؛ اولین جلسه در راه است.')
  };
});

try {
  await waitServer();
  const browser = await launch();
  const errors = [];

  /* ---------- شاخهٔ ۱: پروفایل دارای دادهٔ بازی/اجرا (qa-child-1) ---------- */
  const ctx1 = await browser.newContext({ viewport: { width: 360, height: 780 }, serviceWorkers: 'block' });
  const p1 = await wireAppShims(ctx1, 'qa-child-1', DATA_REPORT);
  p1.on('pageerror', (e) => errors.push('child-1 pageerror: ' + String(e).slice(0, 150)));
  p1.on('console', (m) => { if (m.type() === 'error') errors.push('child-1 console: ' + m.text().slice(0, 150)); });
  await p1.goto(`${BASE}/#/students/qa-child-1?tab=sessions`, { waitUntil: 'domcontentloaded' });
  try { await p1.waitForSelector('section[aria-label="کارنامهٔ تلاش کودک"]', { timeout: 12000 }); }
  catch { /* در سنجش FAIL می‌نشیند */ }
  await p1.waitForTimeout(1800);

  const d = await effortProbeOf(p1);
  mark(d.present, 'شاخهٔ داده: کارت «کارنامهٔ تلاش کودک» در پروفایل رندر شده',
    d.present ? `w=${d.w}px` : `section یافت نشد؛ آخرین state-block: ${d.lastStateText}`);
  if (d.present) {
    mark(d.chip === 'همراه خانواده', 'چیپ «همراه خانواده» روی سربرگ کارت', `chip=${d.chip}`);
    mark(d.lineCount >= 1, 'بدنهٔ کارت دست‌کم یک خط .gmk-effort__line دارد', `lines=${d.lineCount}`);
    mark(d.hasBoundary, 'خط مرزی «این کارنامه برای انگیزه است؛ گزارش بالینی با درمانگر است.» حاضر است', d.hasBoundary ? 'boundary=دارم' : d.lines.slice(0, 3).join(' / '));
    mark(!d.hasEmpty, 'شاخهٔ بی‌سابقه در شاخهٔ داده رندر نشده', `hasEmpty=${d.hasEmpty}`);
    mark(d.cardOverflow <= 0, 'سرریز افقی خود کارت صفر است', `cardOverflow=${d.cardOverflow}px w=${d.w}px`);
    mark(d.docOverflow <= 0, 'سند کامل پروفایل در ۳۶۰px بدون بیرون‌زدگی افقی', `docOverflow=${d.docOverflow}`);
    results.push(`BRANCH داده — خط‌های کارت: ${d.lines.join(' | ').slice(0, 300)}`);
  } else {
    /* کارت هرگز سوار نشد — هر ادعای وابسته به کارت صراحتاً FAIL می‌شود، نه پنهان */
    mark(false, 'شاخهٔ داده: چیپ «همراه خانواده»', 'کارت سوار نشد — سنجه نداشت');
    mark(false, 'شاخهٔ داده: دست‌کم یک .gmk-effort__line', 'کارت سوار نشد — سنجه نداشت');
    mark(false, 'شاخهٔ داده: خط مرزی روی کارت', 'کارت سوار نشد — سنجه نداشت');
    mark(false, 'شاخهٔ داده: سرریز افقی کارت صفر', 'کارت سوار نشد — سنجه نداشت');
    mark(d.docOverflow <= 0, 'شاخهٔ داده: سند کامل در ۳۶۰px بدون بیرون‌زدگی افقی', `docOverflow=${d.docOverflow} (کارت سوار نشد)`);
    results.push(`BRANCH هیچ — هیچ‌یک از دو شاخهٔ داده/خالی رندر نشد؛ پروفایل در catch مشترک به state-block خطا افتاد`);
  }
  await p1.screenshot({ path: `${OUT}/qa-wave159-effort-data-360.png`, fullPage: false });
  await ctx1.close();

  /* ---------- شاخهٔ ۲: پروفایل بدون هیچ اجرای ثبت‌شده (qa-child-2) ---------- */
  const ctx2 = await browser.newContext({ viewport: { width: 360, height: 780 }, serviceWorkers: 'block' });
  const p2 = await wireAppShims(ctx2, 'qa-child-2', EMPTY_REPORT);
  p2.on('pageerror', (e) => errors.push('child-2 pageerror: ' + String(e).slice(0, 150)));
  p2.on('console', (m) => { if (m.type() === 'error') errors.push('child-2 console: ' + m.text().slice(0, 150)); });
  await p2.goto(`${BASE}/#/students/qa-child-2?tab=sessions`, { waitUntil: 'domcontentloaded' });
  try { await p2.waitForSelector('section[aria-label="کارنامهٔ تلاش کودک"]', { timeout: 12000 }); }
  catch { /* در سنجش FAIL می‌نشیند */ }
  await p2.waitForTimeout(1800);

  const e2 = await effortProbeOf(p2);
  mark(e2.present, 'شاخهٔ بی‌سابقه: کارت «کارنامهٔ تلاش کودک» در پروفایل رندر شده',
    e2.present ? `w=${e2.w}px` : `section یافت نشد؛ آخرین state-block: ${e2.lastStateText}`);
  if (e2.present) {
    mark(e2.chip === 'همراه خانواده', 'شاخهٔ بی‌سابقه: چیپ «همراه خانواده» روی کارت', `chip=${e2.chip}`);
    mark(e2.hasEmpty, 'حالت خالی «هنوز تمرینی ثبت نشده است؛ اولین جلسه در راه است.» رندر شده', e2.hasEmpty ? 'empty=دارم' : e2.lines.slice(0, 3).join(' / '));
    mark(!e2.hasBoundary, 'شاخهٔ بی‌سابقه: خط مرزی نباید می‌آید (بدون داده، قضاوت بی‌معناست)', `hasBoundary=${e2.hasBoundary}`);
    mark(e2.cardOverflow <= 0, 'شاخهٔ بی‌سابقه: سرریز افقی کارت صفر', `cardOverflow=${e2.cardOverflow}px w=${e2.w}px`);
    mark(e2.docOverflow <= 0, 'شاخهٔ بی‌سابقه: سند کامل بدون بیرون‌زدگی افقی', `docOverflow=${e2.docOverflow}`);
    results.push(`BRANCH خالی — خط‌های کارت: ${e2.lines.join(' | ').slice(0, 300)}`);
  } else {
    mark(false, 'شاخهٔ بی‌سابقه: حالت خالی «هنوز تمرینی ثبت نشده است؛ اولین جلسه در راه است.»', 'کارت سوار نشد — سنجه نداشت');
    mark(false, 'شاخهٔ بی‌سابقه: سرریز افقی کارت صفر', 'کارت سوار نشد — سنجه نداشت');
    mark(e2.docOverflow <= 0, 'شاخهٔ بی‌سابقه: سند کامل در ۳۶۰px بدون بیرون‌زدگی افقی', `docOverflow=${e2.docOverflow} (کارت سوار نشد)`);
  }
  await p2.screenshot({ path: `${OUT}/qa-wave159-effort-empty-360.png`, fullPage: false });
  await ctx2.close();

  await browser.close();
  /* همان فیلتر نویز اسکریپت‌های موج ۱۵۸ */
  const realErrors = errors.filter((x) => !/favicon|404|Failed to load resource|net::ERR/i.test(x));
  mark(realErrors.length === 0, 'صفر خطای کنسول واقعی در هر دو شاخه', realErrors.slice(0, 3).join(' ~ ') || '—');
} catch (err) {
  ok = false;
  results.push(`FAIL خطای خودِ اسکریپت :: ${String(err).slice(0, 300)}`);
} finally {
  server.kill('SIGKILL');
}
console.log(results.join('\n'));
console.log(ok ? `\nنتیجه: سناریوهای کارت تلاش موج ۱۵۹ سبز (${results.filter((r) => r.startsWith('PASS')).length} PASS)` : '\nنتیجه: FAIL — بالا را ببین');
process.exit(ok ? 0 : 1);
