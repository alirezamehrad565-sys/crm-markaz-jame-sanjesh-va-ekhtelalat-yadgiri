#!/usr/bin/env node
/*
  sd-fa-smoke.mjs — تست دود برای نسخهٔ وندورشدهٔ Synapse-Dojo روی /play/sd/
  سرور استاتیک پایتون را روی 8899 بالا می‌آورد، اپ را در کروم بی‌سر باز می‌کند و
  بررسی می‌کند: بدون خطای کنسول، متن فارسی، lang=fa و فونت وزیرمتن.
  اجرا: node scripts/sd-fa-smoke.mjs
*/
import { spawn } from 'node:child_process';
import { chromium } from 'playwright';

const ROOT = '/home/z/my-project/repo';
const PORT = 8899;
const BASE = `http://127.0.0.1:${PORT}`;
const PERSIAN = /[\u0600-\u06FF]/;
const VIEWPORT = { width: 420, height: 900 };

const results = [];
let ok = true;
const mark = (passed, label, evidence) => {
  ok = ok && passed;
  const tag = passed ? 'PASS' : 'FAIL';
  const ev = String(evidence ?? '').replace(/\s+/g, ' ').trim();
  results.push(`${tag} ${label}${ev ? ' :: ' + ev.slice(0, 120) : ''}`);
};
const trunc = (s) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, 120);

const server = spawn('python3', ['-m', 'http.server', String(PORT), '--directory', `${ROOT}/public`], {
  stdio: 'ignore',
});
try {
  let up = false;
  for (let i = 0; i < 50 && !up; i++) {
    try {
      const r = await fetch(`${BASE}/play/sd/index.html`);
      up = r.ok;
    } catch {
      await new Promise((r) => setTimeout(r, 100));
    }
  }
  if (!up) throw new Error('static server did not start on port ' + PORT);

  const browser = await chromium.launch({
    headless: true,
    // نسخهٔ playwright نصب‌شده بیلد 1255 می‌خواهد ولی بیلد موجود در کش 1200 است؛
    // در نتیجه مسیر باینری موجود را صریح می‌دهیم.
    executablePath: '/home/z/.cache/ms-playwright/chromium-1200/chrome-linux64/chrome',
  });
  const context = await browser.newContext({
    viewport: VIEWPORT,
    ignoreHTTPSErrors: true,
    serviceWorkers: 'block',
  });

  // --- index.html ---
  const page = await context.newPage();
  const errors = [];
  const badUrls = [];
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('response', (r) => {
    if (r.status() >= 400) badUrls.push(`${r.status()} ${r.url()}`);
  });
  await page.goto(`${BASE}/play/sd/index.html?lang=fa`, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(500);

  const ev = await page.evaluate(async () => {
    const cs = (el) => (el ? getComputedStyle(el).fontFamily : '(none)');
    const btn = document.querySelector('button');
    /* راستی‌آزمایی FD: در واریانت FD، رشتهٔ رقم لاتین باید با همان گلیف ارقام فارسی
       رندر شود — یعنی پهنای اندازه‌گیری‌شدهٔ '1234567890' با '۱۲۳۴۵۶۷۸۹۰' برابر است.
       سه وزن: 400/700 (faceهای ثابت FD) و 900 (face متغیر با بازنویسی cmap). */
    const fdWidth = async (weight) => {
      const sample = '۱۲۳۴۵۶۷۸۹۰';
      try { await document.fonts.load(`${weight} 60px Vazirmatn`, `1234567890${sample}`); } catch (e) { /* جبران با fonts.ready بالاتر */ }
      const c = document.createElement('canvas');
      const ctx = c.getContext('2d');
      ctx.font = `${weight} 60px Vazirmatn`;
      return {
        latin: ctx.measureText('1234567890').width,
        farsi: ctx.measureText(sample).width,
        loaded: document.fonts.check(`${weight} 60px Vazirmatn`),
      };
    };
    const [w400, w700, w900] = [400, 700, 900].map(fdWidth);
    return {
      lang: document.documentElement.lang,
      dir: document.documentElement.dir,
      text: (document.body?.innerText || '').trim(),
      bodyFont: cs(document.body),
      buttonFont: cs(btn),
      fontLoaded: document.fonts.check('16px Vazirmatn'),
      buttons: document.querySelectorAll('button').length,
      rootFontSize: getComputedStyle(document.documentElement).fontSize,
      fd: { w400: await w400, w700: await w700, w900: await w900 },
    };
  });

  // خطای 404 روی endpoint اختیاری community/leaderboard اپ (api/stats) طبیعی است:
  // در استقرار وندورشده بک‌اند ندارد و خود اپ آن را catch می‌کند (fetch().catch(()=>null)).
  // اگر تنها نشانی 4xx همین باشد، پیام generic کنسول 404 به آن نسبت داده می‌شود.
  const onlyStats = badUrls.length > 0 && badUrls.every((u) => /\/play\/sd\/api\/stats\?/.test(u));
  const hard = errors.filter((e) => !onlyStats || !(/Failed to load resource/.test(e) && /404/.test(e)));
  if (onlyStats && errors.length > 0) {
    results.push(`INFO index: optional community endpoint absent (handled by app) :: ${trunc(badUrls.join(' | '))}`);
  }
  mark(hard.length === 0, 'index: console errors (excluding known-benign api/stats 404) = 0', `count=${hard.length} urls=${badUrls.join(' | ')} first=${trunc(hard[0] ?? '')}`);
  mark(PERSIAN.test(ev.text), 'index: Persian text visible', `sample=${trunc(ev.text)}`);
  const anchor = ev.text.indexOf('راهنما');
  const faSample = anchor >= 0 ? ev.text.slice(anchor, anchor + 120) : trunc(ev.text);
  mark(ev.text.includes('تمرین'), 'index: known Persian UI string present', `has="تمرین" sample=${faSample}`);
  mark(ev.lang === 'fa', 'index: <html lang> is fa', `lang=${ev.lang} dir=${ev.dir}`);
  mark(ev.dir === 'rtl', 'index: <html dir> is rtl', `dir=${ev.dir}`);
  mark(/Vazirmatn/i.test(ev.bodyFont), 'index: body font-family has Vazirmatn', `bodyFont=${trunc(ev.bodyFont)}`);
  mark(/Vazirmatn/i.test(ev.buttonFont), 'index: button font-family has Vazirmatn', `buttonFont=${trunc(ev.buttonFont)}`);
  mark(ev.fontLoaded === true, 'index: Vazirmatn face actually loaded', `fonts.check=${ev.fontLoaded} buttons=${ev.buttons}`);
  /* موج «ارقام فارسی» (FD) — گارد دود سبک: پهنای برابر یعنی گلیف ارقام فارسی روی 0-9 */
  for (const [w, r] of [[400, ev.fd.w400], [700, ev.fd.w700], [900, ev.fd.w900]]) {
    const equal = r.loaded && r.latin > 0 && Math.abs(r.latin - r.farsi) < 1;
    mark(equal, `index: FD digits at weight ${w} — Latin digit string renders with Persian glyphs`, `latin=${r.latin.toFixed(1)} farsi=${r.farsi.toFixed(1)} loaded=${r.loaded}`);
  }
  const rootPx = parseFloat(ev.rootFontSize);
  mark(rootPx >= 13 && rootPx <= 15, 'index: base font scaled to ~0.9 (14.4px at 16px base)', `rootFontSize=${ev.rootFontSize}`);

  // --- game.html (console errors only) ---
  const page2 = await context.newPage();
  const errors2 = [];
  const badUrls2 = [];
  page2.on('console', (m) => {
    if (m.type() === 'error') errors2.push(m.text());
  });
  page2.on('pageerror', (e) => errors2.push('pageerror: ' + e.message));
  page2.on('response', (r) => {
    if (r.status() >= 400) badUrls2.push(`${r.status()} ${r.url()}`);
  });
  await page2.goto(`${BASE}/play/sd/game.html`, { waitUntil: 'networkidle' });
  await page2.waitForTimeout(500);
  const onlyStats2 = badUrls2.length > 0 && badUrls2.every((u) => /\/play\/sd\/api\/stats\?/.test(u));
  const hard2 = errors2.filter((e) => !onlyStats2 || !(/Failed to load resource/.test(e) && /404/.test(e)));
  if (onlyStats2 && errors2.length > 0) {
    results.push(`INFO game: optional community endpoint absent (handled by app) :: ${trunc(badUrls2.join(' | '))}`);
  }
  mark(hard2.length === 0, 'game: console errors (excluding known-benign api/stats 404) = 0', `count=${hard2.length} urls=${badUrls2.join(' | ')} first=${trunc(hard2[0] ?? '')}`);

  await browser.close();
} catch (err) {
  ok = false;
  results.push(`FAIL harness :: ${trunc(err && err.message)}`);
} finally {
  server.kill('SIGKILL');
}

console.log('--- SD-FA SMOKE REPORT ---');
for (const line of results) console.log(line);
console.log(`--- RESULT: ${ok ? 'PASS' : 'FAIL'} ---`);
process.exit(ok ? 0 : 1);
