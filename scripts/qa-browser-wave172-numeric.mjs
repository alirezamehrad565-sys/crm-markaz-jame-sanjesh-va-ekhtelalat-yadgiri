#!/usr/bin/env node
/*
  qa-browser-wave172-numeric.mjs — اثبات مرورگری دستهٔ «عدد، حساب و استدلال» (موج ۱.۲۷.۱۷۲)
  پذیرش‌ها:
    ۱) بانک «شمارش مکعب‌ها» در ۳۷۵×۶۶۷ — rtl، اسکرول صفر، صفر خطای کنسول واقعی، صفر ارقام
       لاتین، صفر ایموجی خام، کنتراست تازهٔ intro (#64748b)، aria-live نتیجه.
    ۲) F-A12 (بحرانی) — مکعب‌ها در فاز مشاهده واقعاً رندر می‌شوند: پیکسل‌سنجی رنگ وجه
       کناری (0xe1eaf0) در ناحیهٔ بوم زیر قرص؛ در فاز ورود هم‌مقدار می‌افتد (پنهان‌شدن
       عین منبع) و در نتیجه برمی‌گردد — تفاوت پیکسلی فازها = دیده‌شدن محرک اثباتی.
    ۳) F-A1 — وقفهٔ تب مخفی در فاز مشاهده: لغو بی‌ثبت و بازپخش همان مرحله؛ فاز ورود در
       تب مخفی باز نمی‌شود و شمارهٔ مرحله نمی‌لغزد.
    ۴) F-A2 — بی‌WebGL: پیام فارسی «نمایش سه‌بعدی روی این دستگاه در دسترس نیست» و بدون
       ورود کورکورانه به فاز پاسخ.
    ۵) F-A3 — قاب کوتاه ۳۷۵×۳۹۰: لمسِ «توقف» در هر سه فاز (مشاهده/ورود/نتیجه) خودش را
       می‌گیرد (elementFromPoint)، اسکرول صفر، قرص روی نشان مرحله نمی‌نشیند.
    ۶) F-A4 — بارنامهٔ پایان دور شامل cb_detail شش‌آیتمی {l,u,a,ok,rt} عددی/بولی خالص.
    ۷) پنج وندور t-numeric — ریدایرکت ex=، متن معرفی بی‌ایموجی خام (اطلس)، صحنهٔ تعاملی
       داخل دید، صفر خطای کنسول واقعی؛ و اثبات رفتاری پچ‌های بایتی: مثال dots با پیشوند
       «مثال:»، دکمه‌های dots با وکتور اطلس (بی‌ایموجی خام)، کی‌پد مشترک «پاک»، معرفی
       رمزگشایی «چرخه‌های قفل» (بی‌«قرص»)، رمزگشایی در ۶۶۷ بی‌سرریز stage، ۲۰۴۸ دکمهٔ
       جهت‌نما ≥۴۴px در عرض ۳۷۵، حساب سریع در ۳۹۰ با کی‌پد در دید.
  اجرا: node scripts/qa-browser-wave172-numeric.mjs
*/
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import { chromium } from 'playwright';

const ROOT = '/home/z/my-project/repo';
const PORT = 8912;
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

const NOISY_CONSOLE = /net::|Failed to load resource|favicon|api\/stats|404|THREE.WebGLRenderer: Error creating WebGL context/;

/* پیکسل‌سنجی مکعب‌ها — باکت «خاکستری تیرهٔ خنثی»: وجوه کناری مکعب زیر نور وندور
   خاکستری تیره رندر می‌شوند (اثبات تصویری موج ۱۷۲) و با شبکه/خط هم‌خانواده‌اند؛
   تفاوت مشاهده − ورود همان سهم مکعب‌هاست */
const cubePixels = async (page, clip) => {
  const shot = await page.screenshot({ clip });
  return page.evaluate(async (b64) => {
    const bmp = await createImageBitmap(await (await fetch('data:image/png;base64,' + b64)).blob());
    const c = document.createElement('canvas');
    c.width = bmp.width; c.height = bmp.height;
    const g = c.getContext('2d');
    g.drawImage(bmp, 0, 0);
    const d = g.getImageData(0, 0, bmp.width, bmp.height).data;
    let dark = 0;
    for (let i = 0; i < d.length; i += 4) {
      const r = d[i], gg = d[i + 1], b = d[i + 2];
      if (r < 200 && gg < 200 && b < 200 && Math.abs(r - gg) < 28 && Math.abs(gg - b) < 28 && Math.abs(r - b) < 28) dark++;
    }
    return dark;
  }, shot.toString('base64'));
};

try {
  const browser = await launch();

  /* ---------- بخش ۱: بانک ۳۷۵×۶۶۷ — پایه‌ها + F-A12 + F-A6 + F-A9 ---------- */
  let cbPage;
  {
    cbPage = await browser.newPage({ viewport: { width: 375, height: 667 }, locale: 'fa' });
    const errors = [];
    cbPage.on('pageerror', (e) => { if (!NOISY_CONSOLE.test(e.message || '')) errors.push((e.message || '').slice(0, 110)); });
    cbPage.on('console', (m) => { if (m.type() === 'error') errors.push((m.text() || '').slice(0, 110)); });
    await cbPage.goto(`${BASE}/arcade/counting-boxes-fa/`, { waitUntil: 'load', timeout: 20000 });
    await cbPage.waitForTimeout(700);
    const base = await cbPage.evaluate(() => ({
      rtl: document.documentElement.dir === 'rtl',
      scroll: Math.max(0, document.documentElement.scrollHeight - window.innerHeight),
      curtain: (document.getElementById('cb-open').innerText || ''),
      introColor: getComputedStyle(document.querySelector('.intro')).color,
      live: document.getElementById('cb-result').getAttribute('aria-live')
    }));
    mark(base.rtl, 'شمارش مکعب‌ها ۶۶۷ — dir=rtl', String(base.rtl));
    mark(base.scroll === 0, 'شمارش مکعب‌ها ۶۶۷ — اسکرول صفر', `scroll=${base.scroll}`);
    mark(errors.length === 0, 'شمارش مکعب‌ها ۶۶۷ — صفر خطای کنسول واقعی', errors.join(' | ') || 'clean');
    mark((base.curtain.match(/[0-9]/g) || []).length === 0, 'شمارش مکعب‌ها ۶۶۷ — صفر ارقام لاتین در پردهٔ شروع', `latin=${(base.curtain.match(/[0-9]/g) || []).length}`);
    mark((base.curtain.match(/[\u{1F300}-\u{1FAFF}]/gu) || []).length === 0, 'شمارش مکعب‌ها ۶۶۷ — صفر ایموجی خام', 'clean');
    mark(base.introColor === 'rgb(100, 116, 139)', 'شمارش مکعب‌ها — کنتراست تازهٔ intro (F-A6)', base.introColor);
    mark(base.live === 'polite', 'شمارش مکعب‌ها — aria-live نتیجه (F-A9)', String(base.live));

    /* F-A12 — مکعب‌ها در مشاهده دیده می‌شوند؛ در ورود پنهان می‌شوند */
    await cbPage.locator('#cb-start').first().click();
    await cbPage.waitForTimeout(350);
    const box = await cbPage.locator('#cb-canvas').boundingBox();
    const clipObs = { x: box.x, y: box.y + 80, width: box.width, height: box.height - 80 };
    const obsPx = await cubePixels(cbPage, clipObs);
    mark(obsPx > 900, 'شمارش مکعب‌ها — F-A12: مکعب در فاز مشاهده رندر می‌شود', `cubePixels=${obsPx}`);
    await cbPage.waitForSelector('#cb-ask:not([hidden])', { timeout: 8000 });
    await cbPage.waitForTimeout(120);
    const inputPx = await cubePixels(cbPage, clipObs);
    mark(inputPx < obsPx - 400, 'شمارش مکعب‌ها — پنهان‌شدن عین منبع در فاز ورود', `input=${inputPx} obs=${obsPx}`);
  }

  /* ---------- بخش ۲: F-A1 — وقفهٔ تب مخفی: لغو بی‌ثبت و بازپخش همان مرحله ---------- */
  {
    const page = await browser.newPage({ viewport: { width: 375, height: 667 }, locale: 'fa' });
    await page.goto(`${BASE}/arcade/counting-boxes-fa/`, { waitUntil: 'load', timeout: 20000 });
    await page.waitForTimeout(500);
    await page.locator('#cb-start').first().click();
    await page.waitForTimeout(250);
    const lvl0 = await page.evaluate(() => document.getElementById('cb-level').textContent);
    await page.evaluate(() => {
      Object.defineProperty(document, 'hidden', { value: true, configurable: true });
      Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await page.waitForTimeout(1200); /* بیش از بیشینهٔ مشاهدهٔ سطح ۱ — تایمر باید لغو شده باشد */
    const mid = await page.evaluate(() => ({
      ask: !document.getElementById('cb-ask').hidden,
      pill: document.getElementById('cb-phase').hidden ? null : document.getElementById('cb-phase').textContent
    }));
    mark(mid.ask === false, 'شمارش مکعب‌ها — فاز ورود در تب مخفی باز نمی‌شود (لغو بی‌ثبت)', `ask=${mid.ask} pill=${mid.pill}`);
    await page.evaluate(() => {
      Object.defineProperty(document, 'hidden', { value: false, configurable: true });
      Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await page.waitForTimeout(250);
    const back = await page.evaluate(() => ({
      pill: document.getElementById('cb-phase').hidden ? null : document.getElementById('cb-phase').textContent,
      lvl: document.getElementById('cb-level').textContent
    }));
    mark(back.pill === 'در حال مشاهده…', 'شمارش مکعب‌ها — بازپخش همان مرحله با بازگشت تب', `pill=${back.pill}`);
    mark(back.lvl === lvl0, 'شمارش مکعب‌ها — شمارهٔ مرحله نمی‌لغزد', `${lvl0} → ${back.lvl}`);
    await page.close();
  }

  /* ---------- بخش ۳: F-A2 — بی‌WebGL ---------- */
  {
    const ctx = await browser.newContext({ viewport: { width: 375, height: 667 } });
    const page = await ctx.newPage();
    await page.addInitScript(() => {
      const orig = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (type, ...a) {
        if (String(type).indexOf('webgl') === 0) { return null; }
        return orig.call(this, type, ...a);
      };
    });
    await page.goto(`${BASE}/arcade/counting-boxes-fa/`, { waitUntil: 'load', timeout: 20000 });
    await page.waitForTimeout(600);
    await page.locator('#cb-start').first().click();
    await page.waitForTimeout(400);
    const state = await page.evaluate(() => ({
      hint: (document.querySelector('.play-open__hint') || {}).textContent || '',
      pill: document.getElementById('cb-phase').hidden ? null : document.getElementById('cb-phase').textContent,
      ask: !document.getElementById('cb-ask').hidden
    }));
    mark(state.hint.indexOf('نمایش سه‌بعدی') !== -1 || (state.pill || '').indexOf('نمایش سه‌بعدی') !== -1,
      'شمارش مکعب‌ها — F-A2: پیام فارسی بی‌WebGL', `hint=${state.hint.slice(0, 40)} pill=${state.pill}`);
    mark(state.ask === false, 'شمارش مکعب‌ها — F-A2: بدون ورود کورکورانه به فاز پاسخ', `ask=${state.ask}`);
    await ctx.close();
  }

  /* ---------- بخش ۴: F-A3 — قاب کوتاه ۳۷۵×۳۹۰ + F-A4 بارنامه در دور کامل ۶۶۷ ---------- */
  {
    const page = await browser.newPage({ viewport: { width: 375, height: 390 }, locale: 'fa' });
    await page.goto(`${BASE}/arcade/counting-boxes-fa/`, { waitUntil: 'load', timeout: 20000 });
    await page.waitForTimeout(500);
    await page.locator('#cb-start').first().click();
    await page.waitForTimeout(300);
    const obs = await page.evaluate(() => ({
      scroll: Math.max(0, document.documentElement.scrollHeight - window.innerHeight),
      stop: (() => { const e = document.elementFromPoint((() => { const r = document.getElementById('cb-stop').getBoundingClientRect(); return r.x + r.width / 2; })(), (() => { const r = document.getElementById('cb-stop').getBoundingClientRect(); return r.y + r.height / 2; })()); return e ? e.id || e.className : 'none'; })()
    }));
    mark(obs.scroll === 0, 'شمارش مکعب‌ها ۳۹۰ — اسکرول صفر', `scroll=${obs.scroll}`);
    mark(obs.stop === 'cb-stop', 'شمارش مکعب‌ها ۳۹۰ — توقف در مشاهده لمس‌پذیر', obs.stop);
    await page.waitForSelector('#cb-ask:not([hidden])', { timeout: 8000 });
    await page.waitForTimeout(120);
    const ask = await page.evaluate(() => {
      const r = document.getElementById('cb-stop').getBoundingClientRect();
      const e = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
      return { hit: e ? e.id || e.className : 'none' };
    });
    mark(ask.hit === 'cb-stop', 'شمارش مکعب‌ها ۳۹۰ — توقف در فاز ورود لمس‌پذیر (رفع F-A3)', ask.hit);
    await page.fill('#cb-input', '۳');
    await page.locator('#cb-submit').click();
    await page.waitForTimeout(200);
    const res = await page.evaluate(() => {
      const r = document.getElementById('cb-stop').getBoundingClientRect();
      const e = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
      return { hit: e ? e.id || e.className : 'none' };
    });
    mark(res.hit === 'cb-stop', 'شمارش مکعب‌ها ۳۹۰ — توقف در فاز نتیجه لمس‌پذیر', res.hit);
    const pillOverlap = await page.evaluate(() => {
      const pill = document.getElementById('cb-phase');
      if (pill.hidden) return false;
      const a = pill.getBoundingClientRect();
      const b = document.getElementById('cb-level').getBoundingClientRect();
      return !(a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top);
    });
    mark(pillOverlap === false, 'شمارش مکعب‌ها ۳۹۰ — قرص روی نشان مرحله نمی‌نشیند', `overlap=${pillOverlap}`);
    await page.close();
  }

  /* ---------- بخش ۵: F-A4 — دور کامل شش‌سطحی و بارنامهٔ cb_detail ---------- */
  {
    const page = await browser.newPage({ viewport: { width: 375, height: 667 }, locale: 'fa' });
    await page.goto(`${BASE}/arcade/counting-boxes-fa/`, { waitUntil: 'load', timeout: 20000 });
    await page.waitForTimeout(500);
    await page.evaluate(() => {
      const orig = window.ArcadeBridge && window.ArcadeBridge.report ? window.ArcadeBridge.report.bind(window.ArcadeBridge) : null;
      window.__payloads = [];
      if (window.ArcadeBridge) {
        window.ArcadeBridge.report = (p) => { window.__payloads.push(p); return orig ? orig(p) : undefined; };
      }
    });
    await page.locator('#cb-start').first().click();
    for (let round = 1; round <= 6; round++) {
      await page.waitForSelector('#cb-ask:not([hidden])', { timeout: 12000 });
      await page.fill('#cb-input', '۳');
      await page.locator('#cb-submit').click();
      await page.waitForTimeout(150);
    }
    await page.waitForFunction(() => (window.__payloads || []).length > 0, { timeout: 8000 });
    const payload = await page.evaluate(() => window.__payloads[0]);
    const detail = payload && payload.metrics && payload.metrics.cb_detail;
    mark(Array.isArray(detail) && detail.length === 6, 'شمارش مکعب‌ها — F-A4: cb_detail شش‌آیتمی در بارنامه', `len=${Array.isArray(detail) ? detail.length : 'no'}`);
    const shapeOk = Array.isArray(detail) && detail.every((it) =>
      typeof it.l === 'number' && typeof it.u === 'number' && typeof it.a === 'number' && typeof it.ok === 'boolean' && typeof it.rt === 'number');
    mark(shapeOk, 'شمارش مکعب‌ها — F-A4: قالب {l,u,a,ok,rt} عددی/بولی خالص', JSON.stringify(detail ? detail[0] : null));
    const finish = await page.evaluate(() => ({
      finish: !document.getElementById('cb-finish').hidden,
      correct: (document.getElementById('cb-accuracy') || {}).textContent || ''
    }));
    mark(finish.finish === true, 'شمارش مکعب‌ها — پنل پایان دور', `accuracy=${finish.correct}`);
    await page.close();
  }

  /* ---------- بخش ۶: پنج وندور t-numeric — معرفی و صحنه ---------- */
  const VENDOR = ['crackTheCode', 'game2048', 'odd', 'dots', 'math'];
  {
    const page = await browser.newPage({ viewport: { width: 375, height: 667 }, locale: 'fa' });
    const errors = [];
    const onErr = (e) => { if (!NOISY_CONSOLE.test(e.message || '')) errors.push((e.message || '').slice(0, 110)); };
    page.on('pageerror', onErr);
    page.on('console', (m) => { if (m.type() === 'error') onErr(new Error(m.text())); });
    for (const ex of VENDOR) {
      errors.length = 0;
      await page.goto(`${BASE}/play/sd/?ex=${ex}`, { waitUntil: 'load', timeout: 20000 });
      await page.waitForTimeout(1400);
      const intro = await page.evaluate(() => ({
        rtl: document.documentElement.dir === 'rtl',
        scroll: Math.max(0, document.documentElement.scrollHeight - window.innerHeight),
        txt: (document.body.innerText || '')
      }));
      mark(intro.rtl, `${ex} — dir=rtl`, String(intro.rtl));
      mark(errors.length === 0, `${ex} — صفر خطای کنسول واقعی در معرفی`, errors.join(' | ') || 'clean');
      const rawEmoji = (intro.txt.match(/[\u{1F300}-\u{1FAFF}\u{2B1C}]/gu) || []).length;
      mark(rawEmoji === 0, `${ex} — صفر ایموجی خام در متن معرفی (اطلس)`, `raw=${rawEmoji}`);
    }
    await page.close();
  }

  /* ---------- بخش ۷: اثبات رفتاری رفع‌های وندور ---------- */
  {
    const page = await browser.newPage({ viewport: { width: 375, height: 667 }, locale: 'fa' });

    /* F-B4.6 + F-B17 — متن معرفی dots با پیشوند «مثال:» و crackTheCode بی‌«قرص» */
    await page.goto(`${BASE}/play/sd/?ex=dots`, { waitUntil: 'load', timeout: 20000 });
    await page.waitForTimeout(1400);
    const dotsTxt = await page.evaluate(() => (document.body.innerText || ''));
    mark(/مثال:\s*سریع سمتی/.test(dotsTxt), 'dots — مثال با پیشوند «مثال:» (F-B4.6)', /مثال:\s*سریع/.test(dotsTxt) ? 'yes' : 'missing');
    await page.goto(`${BASE}/play/sd/?ex=crackTheCode`, { waitUntil: 'load', timeout: 20000 });
    await page.waitForTimeout(1400);
    const ctcTxt = await page.evaluate(() => (document.body.innerText || ''));
    mark(ctcTxt.indexOf('چرخه‌های قفل') !== -1 && ctcTxt.indexOf('قرص') === -1, 'رمزگشایی — «چرخه‌های قفل» و بی‌«قرص» (F-B17)', `has=${ctcTxt.indexOf('چرخه‌های قفل') !== -1} pill=${ctcTxt.indexOf('قرص') !== -1}`);

    /* F-B12 — رمزگشایی در ۶۶۷: بی‌سرریز stage پس از تراکم — وندور پیش از صحنه شمارش معکوس دارد */
    await page.evaluate(() => {
      const btn = [...document.querySelectorAll('button')].find((b) => /^(شروع|شروع بازی|بزن بریم|ادامه)/.test((b.textContent || '').trim()));
      if (btn) { btn.click(); }
    });
    const ctcStaged = await page.waitForFunction(() => document.querySelector('.stage') !== null, null, { timeout: 9000 }).then(() => true).catch(() => false);
    await page.waitForTimeout(600);
    const ctcStage = await page.evaluate(() => {
      const s = document.querySelector('.stage');
      return s ? { overflow: s.scrollHeight - s.clientHeight } : null;
    });
    mark(ctcStaged && ctcStage && ctcStage.overflow <= 8, 'رمزگشایی — بی‌سرریز stage در ۳۷۵×۶۶۷ (رفع F-B12)', `staged=${ctcStaged} overflow=${ctcStage ? ctcStage.overflow : 'no-stage'}`);

    /* F-B5.4 — کی‌پد مشترک «پاک» + F-B5.3 — کی‌پد حساب در دید در ۳۹۰ */
    await page.setViewportSize({ width: 375, height: 390 });
    await page.goto(`${BASE}/play/sd/?ex=math`, { waitUntil: 'load', timeout: 20000 });
    await page.waitForTimeout(1400);
    await page.evaluate(() => {
      const btn = [...document.querySelectorAll('button')].find((b) => /^(شروع|شروع بازی|بزن بریم|ادامه)/.test((b.textContent || '').trim()));
      if (btn) { btn.click(); }
    });
    const keypadReady = await page.waitForFunction(() => document.querySelector('.key') !== null, null, { timeout: 12000 }).then(() => true).catch(() => false);
    await page.waitForTimeout(500);
    const mathKeypad = await page.evaluate(() => {
      const clear = [...document.querySelectorAll('button, .key')].find((b) => (b.textContent || '').trim() === 'پاک');
      const keys = [...document.querySelectorAll('.key')];
      const pad = keys.length ? keys[keys.length - 1].getBoundingClientRect() : null;
      const stage = document.querySelector('.stage');
      return {
        hasClear: !!clear,
        keyH: keys.length ? Math.round(keys[0].getBoundingClientRect().height) : 0,
        padBottom: pad ? Math.round(pad.bottom) : -1,
        innerH: window.innerHeight,
        overflow: stage ? stage.scrollHeight - stage.clientHeight : -1
      };
    });
    mark(keypadReady && mathKeypad.hasClear === true, 'حساب سریع — کی‌پد مشترک «پاک» (رفع F-B5.4)', `ready=${keypadReady} has=${mathKeypad.hasClear}`);
    mark(mathKeypad.keyH >= 44, 'حساب سریع — ارتفاع کلید در قاب کوتاه ≥۴۴px', `keyH=${mathKeypad.keyH}`);
    mark(mathKeypad.padBottom <= mathKeypad.innerH && mathKeypad.padBottom > 0, 'حساب سریع — کی‌پد در دید در ۳۷۵×۳۹۰ (رفع F-B5.3)', `bottom=${mathKeypad.padBottom} innerH=${mathKeypad.innerH} overflow=${mathKeypad.overflow}`);

    /* F-B4.2 — دکمه‌های dots با وکتور اطلس و بی‌ایموجی خام */
    await page.setViewportSize({ width: 375, height: 667 });
    await page.goto(`${BASE}/play/sd/?ex=dots`, { waitUntil: 'load', timeout: 20000 });
    await page.waitForTimeout(1400);
    await page.evaluate(() => {
      const btn = [...document.querySelectorAll('button')].find((b) => /^(شروع|شروع بازی|بزن بریم|ادامه)/.test((b.textContent || '').trim()));
      if (btn) { btn.click(); }
    });
    const dotsReady = await page.waitForFunction(() => document.querySelectorAll('.dots-btn').length >= 2, null, { timeout: 12000 }).then(() => true).catch(() => false);
    await page.waitForTimeout(300);
    const dotsBtns = await page.evaluate(() => {
      const btns = [...document.querySelectorAll('.dots-btn')];
      return {
        n: btns.length,
        svg: btns.filter((b) => b.querySelector('svg')).length,
        raw: btns.reduce((acc, b) => acc + ((b.innerText || '').match(/[\u{1F300}-\u{1FAFF}\u{2B1C}]/gu) || []).length, 0)
      };
    });
    mark(dotsReady && dotsBtns.n >= 2 && dotsBtns.svg >= 2 && dotsBtns.raw === 0, 'dots — دکمه‌های پاسخ با وکتور اطلس و بی‌ایموجی خام (رفع F-B4.2)', `ready=${dotsReady} ${JSON.stringify(dotsBtns)}`);

    /* F-B25 — ۲۰۴۸ دکمهٔ جهت‌نما ≥۴۴px در عرض ۳۷۵ */
    await page.goto(`${BASE}/play/sd/?ex=game2048`, { waitUntil: 'load', timeout: 20000 });
    await page.waitForTimeout(1400);
    await page.evaluate(() => {
      const btn = [...document.querySelectorAll('button')].find((b) => /^(شروع|شروع بازی|بزن بریم|ادامه)/.test((b.textContent || '').trim()));
      if (btn) { btn.click(); }
    });
    const g2048Ready = await page.waitForFunction(() => document.querySelector('.game2048-grid') !== null, null, { timeout: 12000 }).then(() => true).catch(() => false);
    await page.waitForTimeout(600);
    const g2048 = await page.evaluate(() => {
      const btns = [...document.querySelectorAll('.game2048-dbtn')];
      return { n: btns.length, h: btns.length ? Math.round(btns[0].getBoundingClientRect().height) : -1 };
    });
    mark(g2048Ready && g2048.n > 0 && g2048.h >= 44, '۲۰۴۸ — دکمهٔ جهت‌نما ≥۴۴px در عرض ۳۷۵ (رفع F-B25)', `grid=${g2048Ready} n=${g2048.n} h=${g2048.h}`);
    await page.close();
  }

  /* ---------- بخش ۸: اثبات پچ بایتی در باندل‌ها (قدیمی=صفر، نو=حاضر) ---------- */
  {
    const ex = fs.readFileSync(`${ROOT}/public/play/sd/assets/exercises-C_E8AF3k.js`, 'utf8');
    const span = fs.readFileSync(`${ROOT}/public/play/sd/assets/span-DR_0V-sP.js`, 'utf8');
    const fa = fs.readFileSync(`${ROOT}/public/play/sd/assets/fa-D51iDAK0.js`, 'utf8');
    const css = fs.readFileSync(`${ROOT}/public/play/sd/assets/sd-fa-font.css`, 'utf8');
    mark(ex.indexOf('} h ${n%60} min') === -1 && ex.indexOf('ساعت ${n%60} دقیقه') !== -1, 'باندل — F-B11 اعمال: h/min → ساعت/دقیقه', 'old=0 new=1');
    mark(ex.indexOf('was:`${y} vs ${b}`') === -1 && ex.indexOf('در برابر ${b}') !== -1, 'باندل — F-B4.1 اعمال: vs → در برابر', 'old=0 new=1');
    mark(ex.indexOf('toFixed(0)}%`') === -1 && ex.indexOf('toFixed(0)}٪`') !== -1, 'باندل — F-B4.7 اعمال: ٪ فارسی', 'old=0 new=1');
    mark(span.indexOf('`clr`?`C`') === -1 && span.indexOf('`clr`?`پاک`') !== -1, 'باندل — F-B5.4 اعمال: پاک', 'old=0 new=1');
    mark(fa.indexOf('قرص‌ها را تنظیم کنید') === -1 && fa.indexOf('چرخه‌های قفل را تنظیم کنید') !== -1, 'باندل — F-B17 اعمال: چرخه‌های قفل', 'old=0 new=1');
    mark(fa.indexOf('مثال: سریع سمتی') !== -1, 'باندل — F-B4.6 اعمال: پیشوند مثال', 'new=1');
    mark(css.indexOf('.ctc-tries-badge, .ctc-rule-banner, .ctc-scratch-hint') !== -1 || (css.indexOf('.ctc-tries-badge') !== -1 && css.indexOf('.dots-hint') !== -1), 'CSS تزریق — چهار کلاس جهت RTL تازه (F-B13/F-B4.8)', 'present');
    mark(css.indexOf('game2048-dbtn { height: 44px') !== -1 && css.indexOf('html .key { height: 44px') !== -1, 'CSS تزریق — بلوک‌های قاب‌های کوتاه موج ۱۷۲', 'present');
  }

  await browser.close();
} catch (err) {
  ok = false;
  results.push('FAIL اجرای اسکریپت :: ' + String(err && err.message || err).slice(0, 300));
} finally {
  server.kill();
}

fs.writeFileSync(`${ROOT}/../qa-wave172-numeric.txt`.replace('/repo/..', ''), '');
console.log(results.join('\n'));
console.log(`\nنتیجه: ${results.filter((r) => r.startsWith('PASS')).length}/${results.length} PASS — ${ok ? 'سبز' : 'قرمز'}`);
process.exit(ok ? 0 : 1);
