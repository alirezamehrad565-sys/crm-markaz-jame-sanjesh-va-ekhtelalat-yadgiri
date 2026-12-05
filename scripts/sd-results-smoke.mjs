#!/usr/bin/env node
/*
  sd-results-smoke.mjs — تست دود موج ۱.۲۷.۱۳۷ (طبقه‌بندی علمی + موتور نتایج)
  سرور استاتیک روی 8899؛ کروم بی‌سر:
  ۱) /games → باشگاه ۴۰ کارت، چیپ گروه‌های مرکز (۸ گروه + همه)، نشان شواهد A/B/C، فیلتر «حافظه» ← ۸ کارت
  ۲) /arcade/sd-span-fa/?bridge=X&ai=1 → ریدایرکت به دیپ‌لینک SPA (/play/sd/) با ex=span و slug حفظ‌شده (بازنشانه‌گذاری موج ۱.۲۷.۱۳۹)
  ۳) بازی آزمایشی توکن‌دار → مشاهدهٔ buildPayload ناظر روی پروفایل مصنوعی (تزریق run تازه) و ارسال POST به endpoint آزمایشی
  اجرا: node scripts/sd-results-smoke.mjs
*/
import { spawn } from 'node:child_process';
import { chromium } from 'playwright';

const ROOT = '/home/z/my-project/repo';
const PORT = 8899;
const BASE = `http://127.0.0.1:${PORT}`;
const PERSIAN = /[\u0600-\u06FF]/;

const results = [];
let ok = true;
const mark = (passed, label, evidence) => {
  ok = ok && passed;
  const tag = passed ? 'PASS' : 'FAIL';
  const ev = String(evidence ?? '').replace(/\s+/g, ' ').trim();
  results.push(`${tag} ${label}${ev ? ' :: ' + ev.slice(0, 130) : ''}`);
};

const server = spawn('python3', ['-m', 'http.server', String(PORT), '--directory', `${ROOT}/public`], {
  stdio: 'ignore',
});
try {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  /* استاب API برای هارنس استاتیک — تولید فقط برای رندر باشگاه؛ در پروداکشن ورکر همین مسیرها را می‌دهد */
  await page.route('**/api/**', (route) => {
    const url = route.request().url();
    const json = (obj) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(obj) });
    if (url.includes('/api/me')) return json({ data: { id: 'smoke', fullName: 'کارفرما', role: 'manager', email: 'smoke@example.com' } });
    if (url.includes('/api/games/goals')) return json({ data: [] });
    if (url.includes('/api/games/packages')) return json({ data: [] });
    if (url.includes('/api/games/summary')) return json({ data: {} });
    return json({ data: [] });
  });

  /* ── ۱) بانک بازی‌ها: باشگاه با گروه‌های مرکز و نشان شواهد ── */
  await page.goto(`${BASE}/#/games`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(3500);
  const club = await page.evaluate(() => {
    const cards = [...document.querySelectorAll('[data-sd-ex]')];
    const chips = [...document.querySelectorAll('.gmk-sd-chip')].map((c) => c.textContent.trim());
    const tiers = [...document.querySelectorAll('[class*="gmk-sd-tier--"]')].map((t) => t.textContent.trim());
    return { count: cards.length, chips, tiers: [...new Set(tiers)], groups: [...new Set(cards.map((c) => c.getAttribute('data-sd-group')))] };
  });
  mark(club.count === 40, 'باشگاه ۴۰ کارت', `count=${club.count}`);
  mark(club.chips.length >= 9, 'چیپ گروه‌های مرکز (همه + ۸ گروه)', `chips=${club.chips.length}`);
  mark(club.tiers.includes('شواهد A') && club.tiers.includes('شواهد B') && club.tiers.includes('شواهد C'), 'نشان شواهد A/B/C', club.tiers.join('|'));
  mark(club.groups.length === 8, '۸ گروه مرکز روی کارت‌ها', club.groups.join('|'));

  /* فیلتر گروه حافظه → ۸ تمرین */
  const memBtn = await page.$$('.gmk-sd-chip');
  let memCount = 0;
  for (const b of memBtn) {
    if ((await b.textContent()).trim() === 'حافظه') {
      await b.click();
      await page.waitForTimeout(400);
      memCount = await page.$$eval('[data-sd-ex]', (xs) => xs.length);
      break;
    }
  }
  mark(memCount === 8, 'فیلتر گروه «حافظه» → ۸ تمرین', `count=${memCount}`);

  /* ── ۲) ریدایرکت یکنواخت arcade ── */
  await page.goto(`${BASE}/arcade/sd-span-fa/index.html?bridge=SMOKE_TOKEN&ai=2`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1500);
  const url = page.url();
  mark(url.includes('/play/sd/?ex=span') && url.includes('bridge=SMOKE_TOKEN') && url.includes('slug=sd-span-fa'), 'ریدایرکت arcade با حفظ توکن و اسلاگ', url.replace(BASE, ''));

  /* ── ۳) ناظر نتایج: تزریق run تازه پس از بوت → POST به /api/arcade/... ── */
  let seenPost = null;
  page.on('request', (req) => {
    if (req.method() === 'POST' && req.url().includes('/api/arcade/')) {
      seenPost = { url: req.url().replace(BASE, ''), body: req.postData() ?? '' };
    }
  });
  await page.evaluate(() => {
    const KEY = 'synapse-dojo/v1';
    let data = { app: 'synapse-dojo', data: {} };
    try { const raw = localStorage.getItem(KEY); if (raw) data = JSON.parse(raw); } catch (e) {}
    const t = data.app === 'synapse-dojo' ? data.data : data;
    if (!t.runs) t.runs = [];
    if (!t.levels) t.levels = {};
    t.runs.push({ ex: 'span', date: '2026-12-05', score: 7, detail: '۸ از ۱۰ درست · فراخنای ۷' });
    t.levels['span'] = 7;
    localStorage.setItem(KEY, JSON.stringify(data));
  });
  await page.waitForTimeout(2500);
  mark(seenPost !== null, 'ناظر نتیجه POST زد', seenPost ? seenPost.url : 'هیچ');
  if (seenPost) {
    let body = {};
    try { body = JSON.parse(seenPost.body); } catch (e) {}
    mark(body.game_slug === 'sd-span-fa' && body.end_state === 'completed' && body.score_raw === 7,
      'بارنامهٔ درست', `slug=${body.game_slug} score=${body.score_raw} level=${body.level_index} detail=${(body.metrics?.sd_detail ?? '').slice(0, 40)}`);
    mark(body.metrics?.sd_level === 7, 'سطح در بارنامه', `sd_level=${body.metrics?.sd_level}`);
    mark(typeof body.duration_ms === 'number' && body.duration_ms > 0, 'مدت اندازه‌گیری‌شدهٔ پل', `duration=${body.duration_ms}`);
  }

  const realErrors = errors.filter((e) => !e.includes('404') && !e.includes('501'));
  mark(realErrors.length === 0, 'صفر خطای کنسول واقعی', realErrors.slice(0, 2).join(' | '));
  /* ۴۰۴/۵۰۱ فقط محدودیت سرور استاتیک پایتون هارنس است (بدون مسیر api/POST) — در پروداکشن ورکر همین مسیرها را می‌دهد */
  await browser.close();
} finally {
  server.kill();
}
console.log(results.join('\n'));
process.exit(ok ? 0 : 1);
