#!/usr/bin/env node
/*
  qa-browser-towers-mirror.mjs — اثبات مرورگری همسانی برد هدف و برد بازی در «برج‌ها»
  (حکم کارفرما: «میله‌های هدف که کودک باید اون رو بسازه با میله‌های بازی حالت اینه‌ای
  پیدا کرده باید دوباره اینا همسان بشن») — پذیرش‌ها:
    ۱) صحنهٔ اجرا towers داخل SPA وندور باز می‌شود؛ هم کارت هدف (.tower-goal با برد
       .small) و هم برد بازی (.tower-wrap .tower-board) هم‌زمان در DOM اند.
    ۲) پین تازهٔ sd-fa-font.css: برد درون کارت هدف computed direction: ltr می‌گیرد —
       پیش‌تر RTL را از کارت ارث می‌برد و ردیف میله‌ها آینه می‌شد (میلهٔ بلند ظرفیت ۳
       در هدف سرِ راست، در برد بازی سرِ چپ).
    ۳) همسانی فیزیکی: در هر دو برد، x-مختصات میله‌ها با شمارهٔ DOM صعودی است (ظرفیت
       ۳→۲→۱ از چپ به راست) — یعنی ترتیب میله‌ها در هدف و بازی یکسان است و کودک
       همان سمت‌ها را می‌سازد که در هدف می‌بیند.
    ۴) کارت هدف همچنان direction: rtl دارد — برچسب فارسی «هدف» سروَ کارت می‌ماند.
    ۵) اثبات بایتی پین از طریق fetch همان‌مبدأ شیوه‌نامهٔ سرو‌شده؛ صفر خطای کنسول واقعی.
  اجرا: node scripts/qa-browser-towers-mirror.mjs
*/
import { spawn } from 'node:child_process';
import { chromium } from 'playwright';

const ROOT = '/home/z/my-project/repo';
const PORT = 8931;
const BASE = `http://127.0.0.1:${PORT}`;

const results = [];
let ok = true;
const mark = (passed, label, evidence) => {
  ok = ok && passed;
  const ev = String(evidence ?? '').replace(/\s+/g, ' ').trim();
  results.push(`${passed ? 'PASS' : 'FAIL'} ${label}${ev ? ' :: ' + ev.slice(0, 220) : ''}`);
};

const server = spawn('python3', ['-m', 'http.server', String(PORT), '--directory', `${ROOT}/public`], { stdio: 'ignore' });
const CACHED_CHROME = '/home/z/.cache/ms-playwright/chromium_headless_shell-1200/chrome-headless-shell-linux64/chrome-headless-shell';
const launch = async () => {
  try { return await chromium.launch({ headless: true }); }
  catch { return await chromium.launch({ headless: true, executablePath: CACHED_CHROME }); }
};

const NOISY_CONSOLE = /net::|Failed to load resource|favicon|api\/stats|404|THREE.WebGLRenderer|ERR_/;

const pegXs = (page, sel) => page.evaluate((s) => {
  const board = document.querySelector(s);
  if (!board) return null;
  return [...board.querySelectorAll(':scope > .peg')].map((p) => {
    const r = p.getBoundingClientRect();
    return { cap: p.className.match(/cap(\d)/)?.[1] ?? '', left: Math.round(r.left), w: Math.round(r.width) };
  });
}, sel);

try {
  const browser = await launch();
  const errors = [];
  const page = await browser.newPage({ viewport: { width: 375, height: 667 }, locale: 'fa' });
  page.on('pageerror', (e) => { if (!NOISY_CONSOLE.test(e.message || '')) errors.push((e.message || '').slice(0, 110)); });
  page.on('console', (m) => { if (m.type() === 'error' && !NOISY_CONSOLE.test(m.text() || '')) errors.push((m.text() || '').slice(0, 110)); });

  /* ---------- ۱) اثبات بایتی پین در شیوه‌نامهٔ سرو‌شده ---------- */
  {
    await page.goto(`${BASE}/play/sd/?ex=towers&locale=fa`, { waitUntil: 'domcontentloaded', timeout: 20000 });
    const css = await page.evaluate(async () => await (await fetch('/play/sd/assets/sd-fa-font.css')).text());
    mark(css.includes('html[dir="rtl"] .stage .tower-goal .tower-board { direction: ltr; }'),
      '۱) پین LTR برد هدف در sd-fa-font.css سرو‌شده',
      css.includes('tower-goal .tower-board') ? 'قاعده حاضر' : 'قاعده غایب');
  }

  /* ---------- ۲) صحنهٔ اجرا towers و همسانی دو برد ---------- */
  {
    await page.goto(`${BASE}/play/sd/?ex=towers&locale=fa`, { waitUntil: 'domcontentloaded', timeout: 20000 });
    await page.waitForSelector('.card.intro', { timeout: 15000 });
    await page.waitForTimeout(1200);
    await page.evaluate(() => {
      const card = document.querySelector('.card.intro');
      const btns = card ? [...card.querySelectorAll('button')] : [];
      const visible = btns.filter((b) => b.offsetParent !== null);
      const primary = visible.find((b) => b.classList.contains('primary')) || visible[0];
      if (primary) primary.click();
    });
    await page.waitForSelector('.tower-goal .tower-board', { timeout: 15000 });
    await page.waitForTimeout(600);

    const dirs = await page.evaluate(() => ({
      goalCard: getComputedStyle(document.querySelector('.tower-goal')).direction,
      goalBoard: getComputedStyle(document.querySelector('.tower-goal .tower-board')).direction,
      stage: getComputedStyle(document.querySelector('.stage')).direction,
      gameBoard: getComputedStyle(document.querySelector('.tower-wrap .tower-board')).direction,
      htmlDir: document.documentElement.getAttribute('dir'),
      goalLabel: document.querySelector('.tower-goal .muted')?.textContent?.trim() || '',
    }));
    mark(dirs.htmlDir === 'rtl' && dirs.stage === 'ltr',
      '۲) پایهٔ صحنه — html rtl و پین LTR وندور روی .stage', `html=${dirs.htmlDir} stage=${dirs.stage}`);
    mark(dirs.goalBoard === 'ltr',
      '۳) برد درون کارت هدف direction: ltr می‌گیرد (رفع آینه)', `goalBoard=${dirs.goalBoard}`);
    mark(dirs.goalCard === 'rtl',
      '۴) کارت هدف همچنان rtl — برچسب فارسی سرِ راست کارت', `goalCard=${dirs.goalCard} label=${dirs.goalLabel}`);

    const goalPegs = await pegXs(page, '.tower-goal .tower-board');
    const gamePegs = await pegXs(page, '.tower-wrap .tower-board');
    const orderOf = (pegs) => (pegs ?? []).map((p) => p.cap).join(',');
    const monotonic = (pegs) => {
      if (!pegs || pegs.length !== 3) return false;
      for (let i = 1; i < pegs.length; i++) if (pegs[i].left <= pegs[i - 1].left) return false;
      return true;
    };
    mark(orderOf(goalPegs) === '3,2,1' && orderOf(gamePegs) === '3,2,1',
      '۵) ترتیب ظرفیت میله‌ها در هر دو برد ۳→۲→۱ (DOM)', `goal=[${orderOf(goalPegs)}] game=[${orderOf(gamePegs)}]`);
    mark(monotonic(goalPegs),
      '۶) در برد هدف x-مختصات با شمارهٔ میله صعودی است (چپ‌به‌راست فیزیکی)',
      goalPegs ? goalPegs.map((p) => `${p.cap}@${p.left}`).join(' | ') : 'ندیدیده');
    mark(monotonic(gamePegs),
      '۷) در برد بازی همان صعودی — همسانی کامل دو برد',
      gamePegs ? gamePegs.map((p) => `${p.cap}@${p.left}`).join(' | ') : 'ندیدیده');

    /* ظاهر بصری: اسکرین‌شات برای بایگانی */
    await page.screenshot({ path: '/home/z/my-project/repo/scripts/qa-towers-mirror-proof.png', fullPage: false });
  }

  mark(errors.length === 0, '۸) صفر خطای کنسول واقعی در طول فلو', errors.join(' ⏎ '));
  await browser.close();
} catch (e) {
  ok = false;
  results.push(`FAIL اجرای اسکریپت :: ${String(e).slice(0, 300)}`);
} finally {
  server.kill();
}
console.log(results.join('\n'));
process.exit(ok ? 0 : 1);
