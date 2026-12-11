#!/usr/bin/env node
/*
  sd-fa-digits-smoke.mjs — راستی‌آزمایی موج DIGITS-FONT-ALIGN (ارقام فارسی، فونت کوچک‌تر، راست‌چین)
  سه صحنه سبک، بدون e2e کامل:
    ۱) خانهٔ وندور /play/sd/ — گلیف ارقام با اندازه‌گیری canvas (FD فعال؟)، متن پایه ۱۴٫۴px،
       راست‌چین بودن menu-card، بدون نویسهٔ لاتین در متن مرئی، بدون اسکرول افقی.
    ۲) یک تمرین وندور با HUD عددی (?ex=math → شروع) — کارت محرک math-q با اندازهٔ جبرانی‌شده
       (کوچک نشده)، بدون حرف لاتین در صحنه.
    ۳) صفحهٔ arcade خودمان (2048-fa) — پردهٔ شروع با «کاشی ۶۴»، بدون حرف لاتین، بدون اسکرول افقی.
  اجرا: node scripts/sd-fa-digits-smoke.mjs
*/
import { spawn } from 'node:child_process';
import { chromium } from 'playwright';

const ROOT = '/home/z/my-project/repo';
const PORT = 8897;
const BASE = `http://127.0.0.1:${PORT}`;
const LATIN_LETTER = /[A-Za-z]/;
const VIEWPORT = { width: 420, height: 900 };

const results = [];
let ok = true;
const mark = (passed, label, evidence) => {
  ok = ok && passed;
  const tag = passed ? 'PASS' : 'FAIL';
  const ev = String(evidence ?? '').replace(/\s+/g, ' ').trim();
  results.push(`${tag} ${label}${ev ? ' :: ' + ev.slice(0, 160) : ''}`);
};
const trunc = (s) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, 160);
/* متن مرئی بدون نویسه‌های کنترلی/بیدirectional و بدون placeholderهای داخلی */
/* نام برند محصول و پیوندهای اجتماع وندور لاتین می‌مانند (خارج از محدودهٔ دستور تمرین‌ها) */
const BRAND_OK = /^(Synapse|Dojo|GitHub|Instagram|TikTok|YouTube|2048)$/;
const visibleLatinLetters = (text) => {
  const clean = String(text ?? '').replace(/[\u200b-\u200f\u202a-\u202e]/g, '');
  return (clean.match(/[A-Za-z]+/g) ?? []).filter((w) => !BRAND_OK.test(w));
};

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
    executablePath: '/home/z/.cache/ms-playwright/chromium-1200/chrome-linux64/chrome',
  });
  const context = await browser.newContext({ viewport: VIEWPORT, serviceWorkers: 'block' });

  /* ---------- صحنهٔ ۱: خانهٔ وندور ---------- */
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  await page.goto(`${BASE}/play/sd/index.html?lang=fa`, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(700);

  const home = await page.evaluate(() => {
    const c = document.createElement('canvas');
    const ctx = c.getContext('2d');
    const w = (font, text) => {
      ctx.font = font;
      return ctx.measureText(text).width;
    };
    const wVaz = w('100px Vazirmatn', '0');
    const wNunito = w('100px Nunito, system-ui, sans-serif', '0');
    /* قاعدهٔ راست‌چین‌سازی را با عنصر آزمون واقعی در همان آبشار می‌سنجیم */
    const probe = document.createElement('button');
    probe.className = 'menu-card story-opt';
    probe.style.cssText = 'position:absolute;visibility:hidden';
    document.body.appendChild(probe);
    const cardAlign = getComputedStyle(probe).textAlign;
    probe.remove();
    return {
      rootPx: parseFloat(getComputedStyle(document.documentElement).fontSize),
      wVaz, wNunito, ratio: wVaz / (wNunito || wVaz),
      cardAlign, cardText: cardAlign,
      text: document.body?.innerText ?? '',
      overflow: document.scrollingElement.scrollWidth - window.innerWidth,
    };
  });
  mark(home.rootPx >= 14 && home.rootPx <= 14.8, 'home: base font-size ≈ 14.4px (0.9×16)', `rootPx=${home.rootPx}`);
  mark(home.wVaz > 30 && home.wVaz < 50, 'home: digit "0" glyph width matches FD Farsi zero (~42px @100px, Latin ≈56px)', `wVazirmatn=${home.wVaz.toFixed(1)}px wLatin=${home.wNunito.toFixed(1)}px`);
  mark(home.wVaz < home.wNunito * 0.85, 'home: Vazirmatn digit clearly narrower than Latin fallback → FD active', `ratio=${home.ratio.toFixed(2)}`);
  mark(home.cardAlign === 'right' || home.cardAlign === 'start', 'home: menu-card text-align = start/right (RTL fix)', `align=${home.cardAlign}`);
  const homeLatin = visibleLatinLetters(home.text);
  mark(homeLatin.length === 0, 'home: zero Latin letters in visible text', `latin=${JSON.stringify(homeLatin.slice(0, 8))} sample=${trunc(home.text.slice(0, 80))}`);
  mark(home.overflow <= 0, 'home: no horizontal overflow at 420px', `overflowPx=${home.overflow}`);

  /* ---------- صحنهٔ ۲: تمرین وندور با محرک عددی (حساب سریع) ---------- */
  await page.goto(`${BASE}/play/sd/index.html?lang=fa&ex=math`, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(600);
  /* عبور از فرود اول‌بازدید (نام + برویم) تا نیت ?ex= کارت تمرین را باز کند */
  for (let i = 0; i < 8; i++) {
    const done = await page.evaluate(() => {
      const inp = document.querySelector('input');
      const btn = [...document.querySelectorAll('button')].find((b) => /برویم|ورود|باشگاه|شروع/.test(b.innerText));
      if (inp && document.querySelector('.page.onboard')) {
        if (!inp.value) inp.value = 'آزمون';
        if (btn) btn.click();
        return 'onboard';
      }
      if (btn && /شروع/.test(btn.innerText)) { btn.click(); return 'start'; }
      return document.querySelector('.card.intro') ? 'intro' : 'wait';
    });
    if (done === 'start' || done === 'intro') break;
    await page.waitForTimeout(500);
  }
  await page.waitForTimeout(600);
  const entered = await page.evaluate(() => {
    const btn = [...document.querySelectorAll('button')].find((b) => /شروع/.test(b.innerText));
    if (btn) btn.click();
    return { clicked: !!btn, intro: document.querySelector('.card.intro')?.innerText?.slice(0, 90) ?? '' };
  });
  /* منتظر محرک math-q (پس از شمارش معکوس کوتاه) */
  let stage = { found: false, cls: '', fs: 0, text: '' };
  for (let i = 0; i < 24; i++) {
    stage = await page.evaluate(() => {
      const q = document.querySelector('.math-q');
      const fs = q ? getComputedStyle(q).fontSize : '0';
      return { found: !!q, cls: q?.className ?? '', fs: parseFloat(fs), text: q?.innerText ?? '' };
    });
    if (stage.found) break;
    await page.waitForTimeout(350);
  }
  mark(entered.clicked || /شروع/.test(entered.intro) || stage.found, 'math: intent reached exercise (start clicked or question rendered)', `clicked=${entered.clicked} intro=${trunc(entered.intro)}`);
  mark(stage.found, 'math: stage/question element rendered', `cls=${trunc(stage.cls)}`);
  mark(stage.fs === 0 || stage.fs > 40, 'math: math-q stimulus kept full size (compensation ~44.8px, not 40.3px)', `fontSize=${stage.fs}px`);
  const stageLatin = visibleLatinLetters(stage.text);
  mark(stageLatin.length === 0, 'math: no Latin letters in game stage text', `latin=${JSON.stringify(stageLatin.slice(0, 8))} sample=${trunc(stage.text.slice(0, 60))}`);

  /* ---------- صحنهٔ ۳: صفحهٔ arcade خودمان (عددخانه/2048) ---------- */
  const page2 = await context.newPage();
  const errors2 = [];
  page2.on('pageerror', (e) => errors2.push('pageerror: ' + e.message));
  await page2.goto(`${BASE}/arcade/2048-fa/`, { waitUntil: 'networkidle' });
  await page2.evaluate(() => document.fonts.ready);
  await page2.waitForTimeout(500);
  const arcade = await page2.evaluate(() => {
    const open = document.querySelector('.play-open') ?? document.body;
    const kicker = document.querySelector('.play-open__kicker');
    const fsRoot = parseFloat(getComputedStyle(document.documentElement).fontSize);
    const tile = document.querySelector('.tile-inner, .game2048-tile');
    return {
      rootPx: fsRoot,
      kicker: kicker?.innerText ?? '',
      text: open.innerText ?? '',
      overflow: document.scrollingElement.scrollWidth - window.innerWidth,
      tileText: tile?.innerText ?? '',
    };
  });
  mark(arcade.rootPx >= 14 && arcade.rootPx <= 18.1, 'arcade: root font-size unchanged by this wave (main.css media: 15px at ≤520px viewport)', `rootPx=${arcade.rootPx}`);
  mark(/کاشی\s*[۰-۹0-9]/.test(arcade.kicker), 'arcade: open screen shows Persian digit tile goal', `kicker=${trunc(arcade.kicker)}`);
  const arcadeLatin = visibleLatinLetters(arcade.text);
  const allowed = arcadeLatin.filter((w) => !/^(2048)$/.test(w));
  mark(allowed.length === 0, 'arcade: no Latin letters on open screen (2048 brand allowed)', `latin=${JSON.stringify(arcadeLatin.slice(0, 8))} sample=${trunc(arcade.text.slice(0, 80))}`);
  mark(arcade.overflow <= 0, 'arcade: no horizontal overflow at 420px', `overflowPx=${arcade.overflow}`);

  await browser.close();
  if (errors.length + errors2.length > 0) mark(false, 'no page errors across scenes', errors.concat(errors2).join(' | ').slice(0, 160));
} catch (err) {
  ok = false;
  results.push(`FAIL harness :: ${trunc(err && err.message)}`);
} finally {
  server.kill('SIGKILL');
}

console.log('--- SD-FA DIGITS/FONT/ALIGN SMOKE REPORT ---');
for (const line of results) console.log(line);
console.log(`--- RESULT: ${ok ? 'PASS' : 'FAIL'} ---`);
process.exit(ok ? 0 : 1);
