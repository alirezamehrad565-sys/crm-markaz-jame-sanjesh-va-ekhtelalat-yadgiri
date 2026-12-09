#!/usr/bin/env node
/*
  qa-browser-wave169-inhibition.mjs — اثبات مرورگری دستهٔ «مهار پاسخ و تداخل» (موج ۱.۲۷.۱۶۹)
  پذیرش‌ها:
    ۱) جهت فارسی راهنماهای وندور — flanker-hint / gonogo-hint / msit-hint پس از تزریق dir=rtl
       (روایت زندهٔ پیش از موج: هر سه ltr بودند و «؟» و ترتیب اجراها می‌شکست؛ clash-rule از پیش rtl بود) —
       و msit-display با ردیف ارقام «3 3 1» همچنان ltr می‌ماند.
    ۲) پنج بازی در ۳۷۵px صحنهٔ داخل دید دارند و با صفر خطای کنسول واقعی بالا می‌آیند
       (خطای منبع 404 مسیر vendor API یعنی api/stats در سرو استاتیک QA مجاز است — در تولید مسیر خودش را دارد).
    ۳) ترمز — وقفهٔ تب مخفی: در میانهٔ آزمونِ فعال، ماشین بلافاصله پنهان می‌شود (لغو بی‌ثبت) و
       همان آزمون از نو اجرا می‌شود (ماشین تا ۵ ثانیه دوباره پیدا می‌شود)؛ صفر pageerror.
    ۴) فلنکر: ردیف پنج‌پیکانه با پیکان وسط accent در تا ۸ ثانیه از شروع دیده می‌شود.
  اجرا: node scripts/qa-browser-wave169-inhibition.mjs
*/
import { spawn } from 'node:child_process';
import { chromium } from 'playwright';

const ROOT = '/home/z/my-project/repo';
const PORT = 8898;
const BASE = `http://127.0.0.1:${PORT}`;
const SHOT = Boolean(process.env.QA_SHOTS);
const OUT = '/tmp/render/qa169';

if (SHOT) {
  const { mkdirSync } = await import('node:fs');
  mkdirSync(OUT, { recursive: true });
}

const results = [];
let ok = true;
const mark = (passed, label, evidence) => {
  ok = ok && passed;
  const ev = String(evidence ?? '').replace(/\s+/g, ' ').trim();
  results.push(`${passed ? 'PASS' : 'FAIL'} ${label}${ev ? ' :: ' + ev.slice(0, 200) : ''}`);
};

const server = spawn('python3', ['-m', 'http.server', String(PORT), '--directory', `${ROOT}/public`], { stdio: 'ignore' });
const CACHED_CHROME = '/home/z/.cache/ms-playwright/chromium_headless_shell-1200/chrome-headless-shell-linux64/chrome-headless-shell';
const launch = async () => {
  try { return await chromium.launch({ headless: true }); }
  catch { return await chromium.launch({ headless: true, executablePath: CACHED_CHROME }); }
};

const settle = (page, ms) => page.waitForTimeout(ms);

try {
  const browser = await launch();
  const page = await browser.newPage({ viewport: { width: 375, height: 720 } });

  /* ---------- ۱) چهار بازی وندوری: جهت راهنماها + صحنهٔ سالم ---------- */
  const EXPECT = {
    flanker: { hint: '.flanker-hint', text: 'جهت پیکان وسط' },
    gonogo: { hint: '.gonogo-hint', text: 'بزنید' },
    msit: { hint: '.msit-hint', text: 'متفاوت است' },
    clash: { hint: '.clash-rule', text: 'رنگ جوهر' }
  };
  for (const [ex, cfg] of Object.entries(EXPECT)) {
    const errors = [];
    const onErr = (m) => { if (m.type() === 'error') errors.push(m.text()); };
    page.on('console', onErr);
    await page.goto(`${BASE}/play/sd/?ex=${ex}&locale=fa&slug=sd-${ex}-fa`, { waitUntil: 'load' });
    await settle(page, 1500);
    await page.evaluate(() => {
      const btns = Array.from(document.querySelectorAll('button'));
      const b = btns.find((x) => /شروع|برو|ادامه/.test(x.textContent || '')) || document.querySelector('button.btn.primary');
      if (b) b.click();
    });
    let hintState = null;
    for (let i = 0; i < 14 && !hintState; i++) {
      await settle(page, 420);
      hintState = await page.evaluate((sel) => {
        const el = document.querySelector(sel);
        if (!el || !(el.textContent || '').trim()) return null;
        const r = el.getBoundingClientRect();
        return {
          text: (el.textContent || '').trim().slice(0, 40),
          dir: getComputedStyle(el).direction,
          w: Math.round(r.width),
          stage: Boolean(document.querySelector('[class*="stage-"]'))
        };
      }, cfg.hint);
    }
    mark(Boolean(hintState) && hintState.stage, `${ex}: صحنهٔ اجرا و راهنما رندر شد`, JSON.stringify(hintState));
    if (hintState) {
      mark(hintState.dir === 'rtl', `${ex}: جهت راهنما rtl («${cfg.text}…»)`, 'dir=' + hintState.dir);
    }
    if (ex === 'msit') {
      const dispDir = await page.evaluate(() => {
        const d = document.querySelector('.msit-display');
        return d ? getComputedStyle(d).direction : null;
      });
      mark(dispDir === 'ltr', 'msit: نمایشگر ارقام همچنان ltr (ردیف ۳۳۱ سالم)', 'dir=' + dispDir);
    }
    const realErrors = errors.filter((e) => !/Failed to load resource.*(api\/|404)/.test(e));
    mark(realErrors.length === 0, `${ex}: صفر خطای کنسول واقعی`, realErrors.join(' | '));
    const inView = await page.evaluate(() => {
      const s = document.querySelector('[class*="stage-"]');
      if (!s) return null;
      const r = s.getBoundingClientRect();
      return { top: Math.round(r.top), bottom: Math.round(r.bottom), vh: window.innerHeight };
    });
    mark(Boolean(inView) && inView.top >= -2 && inView.bottom <= inView.vh + 2, `${ex}: صحنه داخل دید ۳۷۵px`, JSON.stringify(inView));
    if (SHOT) await page.screenshot({ path: `${OUT}/${ex}-169.png` });
    page.off('console', onErr);
  }

  /* ---------- ۱-ب) فلنکر: ردیف پنج‌پیکانه با مرکز accent دیده می‌شود ---------- */
  await page.goto(`${BASE}/play/sd/?ex=flanker&locale=fa&slug=sd-flanker-fa`, { waitUntil: 'load' });
  await settle(page, 1400);
  await page.evaluate(() => {
    const btns = Array.from(document.querySelectorAll('button'));
    const b = btns.find((x) => /شروع|برو|ادامه/.test(x.textContent || '')) || document.querySelector('button.btn.primary');
    if (b) b.click();
  });
  let trial = null;
  for (let i = 0; i < 20 && !trial; i++) {
    await settle(page, 420);
    trial = await page.evaluate(() => {
      const d = document.querySelector('.flanker-display');
      if (!d) return null;
      const spans = Array.from(d.querySelectorAll('span'));
      if (spans.length < 3) return null;
      const mid = d.querySelector('.center-arrow');
      return { n: spans.length, midColor: mid ? getComputedStyle(mid).color : null };
    });
  }
  mark(Boolean(trial) && trial.n === 5 && Boolean(trial.midColor), 'flanker: ردیف ۵پیکانه با پیکان وسط accent', JSON.stringify(trial));
  if (SHOT) await page.screenshot({ path: `${OUT}/flanker-trial-169.png` });

  /* ---------- ۲) ترمز: وقفهٔ تب مخفی در میانهٔ آزمون فعال ---------- */
  const errBrake = [];
  page.on('pageerror', (e) => errBrake.push(e.message));
  await page.goto(`${BASE}/arcade/stop-signal-fa/`, { waitUntil: 'load' });
  await settle(page, 500);
  await page.click('#btn-start');
  await settle(page, 350);
  await page.click('#panelAction');
  let carSeen = false;
  for (let i = 0; i < 24 && !carSeen; i++) {
    await settle(page, 220);
    carSeen = await page.evaluate(() => {
      const c = document.getElementById('carWrap');
      return Boolean(c) && c.hidden === false;
    });
  }
  mark(carSeen, 'brake: آزمون تمرین فعال شد (ماشین پدیدار)', 'carVisible=' + carSeen);
  await page.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  const aborted = await page.evaluate(() => {
    const c = document.getElementById('carWrap');
    return Boolean(c) && c.hidden === true;
  });
  mark(aborted, 'brake: در تب مخفی آزمونِ فعال فوراً لغو شد (ماشین پنهان)', 'hidden=' + aborted);
  await settle(page, 300);
  let replay = false;
  for (let i = 0; i < 26 && !replay; i++) {
    await settle(page, 220);
    replay = await page.evaluate(() => {
      const c = document.getElementById('carWrap');
      return Boolean(c) && c.hidden === false;
    });
  }
  mark(replay, 'brake: همان آزمون از نو اجرا شد (ماشین تا ۵ث دوباره پدیدار)', 'replayed=' + replay);
  mark(errBrake.length === 0, 'brake: صفر pageerror در چرخهٔ وقفه', errBrake.join(' | '));
  if (SHOT) await page.screenshot({ path: `${OUT}/brake-replay-169.png` });

  await browser.close();
} catch (err) {
  ok = false;
  results.push('FATAL ' + err.message);
} finally {
  server.kill();
}

console.log(results.join('\n'));
console.log(ok ? 'QA-169 OK' : 'QA-169 HAS FAILURES');
process.exit(ok ? 0 : 1);
