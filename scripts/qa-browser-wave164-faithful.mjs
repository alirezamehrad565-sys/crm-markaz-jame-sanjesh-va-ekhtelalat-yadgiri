/* qa-browser-wave164-faithful.mjs — اثبات مرورگری یکپارچهٔ موج ۱۶۴ (موبایل ۳۶۰×۷۴۰؛ قطار افقی ۸۴۴×۳۹۰)
   شش بازی تازهٔ وفادار: counting-boxes-fa (Three.js/WebGL)، fish-trace-fa (SVG ماهی + بستر دریا)،
   baby-animal-fa (کارت‌های فلیپ CSS سه‌بعدی)، frog-memory-fa (صحنهٔ بوم برکه)،
   peripheral-speed-fa (جادهٔ شهر DOM/CSS)، train-of-thoughts-fa (بازسازی قفل‌شدهٔ افقی).
   هر مورد: وضعیت ۲۰۰، پس‌زمینهٔ روشن، منتورهای معرفی، جریان شروع تا فاز اجرا، ارقام فارسی
   (موارد ۱–۲)، دارایی‌های HTTP ۲۰۰، صفر خطای کنسول واقعی؛ به‌همراه بارگذاری سادهٔ هر شش صفحه.
   الگوی معماری: qa-browser-wave163-gaps.mjs
   اجرا: node scripts/qa-browser-wave164-faithful.mjs */
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';

const PORT = 4195;
const ROOT = new URL('..', import.meta.url).pathname.replace(/\/$/, '');
const SHOTS = '/tmp/render/qa164';
mkdirSync(SHOTS, { recursive: true });
const shots = [];

const URL_DARK = (slug) => `http://127.0.0.1:${PORT}/arcade/${slug}/?embed=1&theme=dark`;
const URL_PLAIN = (slug) => `http://127.0.0.1:${PORT}/arcade/${slug}/`;

/* نویز شبکهٔ بی‌اهمیت (favicon/دارایی شبکه) مثل قالب موج‌های پیشین کنار گذاشته می‌شود */
const NOISE_RE = /favicon|net::|Failed to load resource|ERR_(ABORTED|EMPTY_RESPONSE)/i;
const FA_RE = /[\u06F0-\u06F9]/;
const VP_MOBILE = { width: 360, height: 740 };

const server = spawn('python3', ['-m', 'http.server', String(PORT), '--bind', '127.0.0.1'], { cwd: ROOT + '/public' });
await new Promise((r) => setTimeout(r, 900));
const browser = await chromium.launch({ executablePath: '/home/z/.cache/ms-playwright/chromium_headless_shell-1200/chrome-headless-shell-linux64/chrome-headless-shell' });
let pass = 0, fail = 0;

function newCollector() {
  const all = [];
  return {
    all,
    real() { return all.filter((t) => !NOISE_RE.test(t)); },
    noise() { return all.filter((t) => NOISE_RE.test(t)); }
  };
}

/* ردیاب پاسخ‌های شبکه — برای اثبات ۲۰۰ بودن دارایی‌ها (sea_bg، animal-*) و کشف ۴xx/۵xx */
function trackResponses(page) {
  const hits = [];
  page.on('response', (r) => hits.push({ url: r.url(), status: r.status() }));
  return {
    hits,
    statuses(re) { return hits.filter((h) => re.test(h.url)).map((h) => h.status); },
    async waitStatuses(re, timeout = 6000) {
      const t0 = Date.now();
      while (Date.now() - t0 < timeout) {
        const st = this.statuses(re);
        if (st.length > 0) { return st; }
        await new Promise((r) => setTimeout(r, 120));
      }
      return this.statuses(re);
    },
    badNonFavicon() { return hits.filter((h) => h.status >= 400 && !/favicon/i.test(h.url)); }
  };
}

async function openPage(browser, url, viewport = VP_MOBILE) {
  const errors = newCollector();
  const ctx = await browser.newContext({ viewport });
  const page = await ctx.newPage();
  page.on('console', (m) => { if (m.type() === 'error') errors.all.push(m.text()); });
  page.on('pageerror', (e) => errors.all.push(String(e)));
  const tracker = trackResponses(page);
  const res = await page.goto(url, { waitUntil: 'load' });
  return { ctx, page, res, errors, tracker };
}

async function checkBackground(page) {
  return page.evaluate(() => {
    function lum(v) {
      const m = (v || '').match(/\d+/g) || [];
      if (m.length < 3) { return 0; }
      return (0.2126 * Number(m[0]) + 0.7152 * Number(m[1]) + 0.0722 * Number(m[2])) / 255;
    }
    return {
      body: getComputedStyle(document.body).backgroundColor,
      bodyLum: lum(getComputedStyle(document.body).backgroundColor)
    };
  });
}

/* نمونه‌برداری پیکسل بوم — رمزگشایی dataURL روی بوم ۲بعدی و شمارش رنگ‌های متمایز */
async function samplePixels(page, dataUrl) {
  return page.evaluate(async (url) => {
    const img = new Image();
    await new Promise((res, rej) => { img.onload = res; img.onerror = () => rej(new Error('decode-failed')); img.src = url; });
    const c = document.createElement('canvas');
    c.width = img.naturalWidth; c.height = img.naturalHeight;
    const ctx2d = c.getContext('2d');
    ctx2d.drawImage(img, 0, 0);
    const d = ctx2d.getImageData(0, 0, c.width, c.height).data;
    const seen = new Set();
    let nonBlank = 0;
    for (let i = 0; i < d.length; i += 4) {
      if (d[i] !== 0 || d[i + 1] !== 0 || d[i + 2] !== 0) { nonBlank += 1; }
      seen.add((d[i] << 16) | (d[i + 1] << 8) | d[i + 2]);
      if (seen.size > 64) { break; }
    }
    return { w: c.width, h: c.height, distinct: seen.size, nonBlank };
  }, dataUrl);
}

const results = [];

function record(name, ok, detail) {
  if (ok) { pass += 1; console.log(`PASS ${name}`); }
  else { fail += 1; console.log(`FAIL ${name}: ${detail}`); }
  results.push({ name, ok, detail });
}

/* ---------- حالت ۱ — counting-boxes-fa در embed تیره: بدنهٔ روشن + WebGL رنگ‌آمیزی‌شده ---------- */
try {
  const { ctx, page, res, errors, tracker } = await openPage(browser, URL_DARK('counting-boxes-fa'));
  /* قلاب rAF پیش از اسکریپت بازی — نمونهٔ toDataURL درست پس از رندر همان فریم گرفته می‌شود */
  await page.addInitScript(() => {
    window.__pixelSample = null;
    window.__pixelArm = false;
    const orig = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = function (cb) {
      return orig(function (t) {
        cb(t);
        if (window.__pixelArm) {
          window.__pixelArm = false;
          try {
            const c = document.getElementById('cb-canvas');
            if (c && c.width > 0) { window.__pixelSample = c.toDataURL('image/png'); }
          } catch (e) { /* بی‌اثر */ }
        }
      });
    };
  });
  await page.reload({ waitUntil: 'load' });
  const statusOk = res.status() === 200;
  const bg = await checkBackground(page);
  const lightOk = bg.bodyLum > 0.5; /* درخشندگی پس‌زمینهٔ بدنه در embed تیره */
  const openOk = await page.locator('#cb-open').isVisible();
  const startOk = await page.locator('#cb-start').isVisible();

  await page.locator('#cb-start').click();
  await page.waitForTimeout(1500); /* مشاهدهٔ مرحلهٔ ۱ → مکعب‌ها روی بوم */
  const canvasBox = await page.locator('#cb-canvas').boundingBox();
  const sceneOk = await page.locator('#cb-canvas').isVisible()
    && !!canvasBox && canvasBox.width > 0 && canvasBox.height > 0
    && await page.evaluate(() => document.getElementById('cb-canvas').width > 0);

  await page.evaluate(() => { window.__pixelArm = true; });
  await page.waitForFunction(() => window.__pixelSample !== null, null, { timeout: 5000 });
  const pixels = await samplePixels(page, await page.evaluate(() => window.__pixelSample));
  const paintOk = pixels.w > 0 && pixels.h > 0 && pixels.distinct > 1; /* ناهمگن = رنگ‌آمیزی WebGL */

  const faOk = await page.evaluate(() => /[\u06F0-\u06F9]/.test(document.body.textContent || ''));
  const bad = tracker.badNonFavicon();
  await page.screenshot({ path: `${SHOTS}/case1-counting-boxes-dark.png` });
  shots.push(`${SHOTS}/case1-counting-boxes-dark.png`);
  const real = errors.real();
  const ok = statusOk && lightOk && openOk && startOk && sceneOk && paintOk && faOk && bad.length === 0 && real.length === 0;
  record('case1 counting-boxes-fa embed-dark webgl', ok,
    `status=${statusOk} light=${lightOk}(body=${bg.body},lum=${bg.bodyLum.toFixed(3)}) open=${openOk} start=${startOk} scene=${sceneOk} paint=${paintOk}(px=${pixels.w}x${pixels.h},distinct=${pixels.distinct},nonBlank=${pixels.nonBlank}) fa=${faOk} bad4xx=${bad.length} console=${real.join(' | ') || '0'} noise=${errors.noise().length}`);
  await ctx.close();
} catch (e) {
  record('case1 counting-boxes-fa embed-dark webgl', false, `exception: ${e}`);
}

/* ---------- حالت ۲ — fish-trace-fa: ماهی‌ها ≥ ۵ + بستر دریا ۲۰۰ + ارقام فارسی ---------- */
try {
  const { ctx, page, res, errors, tracker } = await openPage(browser, URL_PLAIN('fish-trace-fa'));
  const statusOk = res.status() === 200;
  const bg = await checkBackground(page);
  const lightOk = bg.bodyLum > 0.5;
  const openOk = await page.locator('#ft-open').isVisible();
  const startOk = await page.locator('#ft-start').isVisible();

  await page.locator('#ft-start').click();
  await page.waitForFunction(() => document.querySelectorAll('#ft-svg .ft-fish').length >= 5, null, { timeout: 6000 });
  const fishCount = await page.evaluate(() => document.querySelectorAll('#ft-svg .ft-fish').length);
  const svgOk = await page.locator('#ft-svg').isVisible();
  const seaStatuses = await tracker.waitStatuses(/sea_bg\.png$/, 4000);
  const seaOk = seaStatuses.length > 0 && seaStatuses.every((s) => s === 200);
  const faOk = await page.evaluate(() => /[\u06F0-\u06F9]/.test(document.body.textContent || ''));
  const bad = tracker.badNonFavicon();
  await page.screenshot({ path: `${SHOTS}/case2-fish-trace.png` });
  shots.push(`${SHOTS}/case2-fish-trace.png`);
  const real = errors.real();
  const ok = statusOk && lightOk && openOk && startOk && svgOk && fishCount >= 5 && seaOk && faOk && bad.length === 0 && real.length === 0;
  record('case2 fish-trace-fa fishes+sea-bg', ok,
    `status=${statusOk} light=${lightOk}(body=${bg.body},lum=${bg.bodyLum.toFixed(3)}) open=${openOk} start=${startOk} svg=${svgOk} fish=${fishCount} sea=${seaOk}(statuses=${seaStatuses.join(',') || 'none'}) fa=${faOk} bad4xx=${bad.length} console=${real.join(' | ') || '0'} noise=${errors.noise().length}`);
  await ctx.close();
} catch (e) {
  record('case2 fish-trace-fa fishes+sea-bg', false, `exception: ${e}`);
}

/* ---------- حالت ۳ — baby-animal-fa: ۶ کارت آسان + فلیپ دو کارت + تصاویر ۲۰۰ ---------- */
try {
  const { ctx, page, res, errors, tracker } = await openPage(browser, URL_PLAIN('baby-animal-fa'));
  const statusOk = res.status() === 200;
  const bg = await checkBackground(page);
  const lightOk = bg.bodyLum > 0.5;
  const openOk = await page.locator('#ba-open').isVisible();
  const startOk = await page.locator('#ba-start').isVisible();

  await page.locator('#ba-start').click();
  await page.waitForFunction(() => document.querySelectorAll('#ba-board .ba-card').length === 6, null, { timeout: 6000 });
  const cardCount = await page.evaluate(() => document.querySelectorAll('#ba-board .ba-card').length);

  await page.locator('#ba-board .ba-card').nth(0).click();
  await page.waitForTimeout(150);
  await page.locator('#ba-board .ba-card').nth(3).click();
  await page.waitForTimeout(350); /* وسط ترنزیشن فلیپ */
  const flipState = await page.evaluate(() => {
    const cards = document.querySelectorAll('#ba-board .ba-card');
    function flipped(el) {
      const inner = el.querySelector('.ba-card__inner') || el;
      const t = getComputedStyle(inner).transform;
      return { cls: el.classList.contains('is-flipped'), transform: t !== 'none' };
    }
    return [flipped(cards[0]), flipped(cards[3])];
  });
  const flipOk = flipState.every((f) => f.cls && f.transform);

  const animalStatuses = await tracker.waitStatuses(/animal-\d+\.png$/, 4000);
  const animalsOk = animalStatuses.length > 0 && animalStatuses.every((s) => s === 200);
  const bad = tracker.badNonFavicon();
  await page.screenshot({ path: `${SHOTS}/case3-baby-animal.png` });
  shots.push(`${SHOTS}/case3-baby-animal.png`);
  const real = errors.real();
  const ok = statusOk && lightOk && openOk && startOk && cardCount === 6 && flipOk && animalsOk && bad.length === 0 && real.length === 0;
  record('case3 baby-animal-fa cards+flip+images', ok,
    `status=${statusOk} light=${lightOk}(body=${bg.body},lum=${bg.bodyLum.toFixed(3)}) open=${openOk} start=${startOk} cards=${cardCount} flip=${flipOk}(${JSON.stringify(flipState)}) animals=${animalsOk}(statuses=${animalStatuses.join(',') || 'none'}) bad4xx=${bad.length} console=${real.join(' | ') || '0'} noise=${errors.noise().length}`);
  await ctx.close();
} catch (e) {
  record('case3 baby-animal-fa cards+flip+images', false, `exception: ${e}`);
}

/* ---------- حالت ۴ — frog-memory-fa: ۴ نیلوفر + بوم رنگی + پایان فاز تماشا ---------- */
try {
  const { ctx, page, res, errors, tracker } = await openPage(browser, URL_PLAIN('frog-memory-fa'));
  const statusOk = res.status() === 200;
  const bg = await checkBackground(page);
  const lightOk = bg.bodyLum > 0.5;
  const openOk = await page.locator('#fg-open').isVisible();
  const startOk = await page.locator('#fg-start').isVisible();

  await page.locator('#fg-start').click();
  await page.waitForTimeout(500); /* ساخت نیلوفرها در آغاز دور */
  const svgOk = await page.locator('#fg-svg').isVisible();
  const padCount = await page.evaluate(() => document.querySelectorAll('.fg-pad').length);

  const dataUrl = await page.evaluate(() => {
    const c = document.getElementById('fg-canvas');
    return c && c.width > 0 ? c.toDataURL('image/png') : null;
  });
  const pixels = dataUrl ? await samplePixels(page, dataUrl) : { w: 0, h: 0, distinct: 0, nonBlank: 0 };
  const paintOk = pixels.w > 0 && pixels.distinct > 1; /* صحنهٔ برکه خالی نیست */

  await page.waitForFunction(() => (document.getElementById('fg-phase-text')?.textContent || '').includes('نوبت توست'), null, { timeout: 9000 });
  const phaseText = (await page.locator('#fg-phase-text').textContent() || '').trim();
  const bad = tracker.badNonFavicon();
  await page.screenshot({ path: `${SHOTS}/case4-frog-memory.png` });
  shots.push(`${SHOTS}/case4-frog-memory.png`);
  const real = errors.real();
  const ok = statusOk && lightOk && openOk && startOk && svgOk && padCount === 4 && paintOk && phaseText.includes('نوبت توست') && bad.length === 0 && real.length === 0;
  record('case4 frog-memory-fa pads+paint+turn', ok,
    `status=${statusOk} light=${lightOk}(body=${bg.body},lum=${bg.bodyLum.toFixed(3)}) open=${openOk} start=${startOk} svg=${svgOk} pads=${padCount} paint=${paintOk}(px=${pixels.w}x${pixels.h},distinct=${pixels.distinct}) phase="${phaseText}" bad4xx=${bad.length} console=${real.join(' | ') || '0'} noise=${errors.noise().length}`);
  await ctx.close();
} catch (e) {
  record('case4 frog-memory-fa pads+paint+turn', false, `exception: ${e}`);
}

/* ---------- حالت ۵ — peripheral-speed-fa: میدان فوری → پاسخ وسیله → پاسخ مکان → بازخورد → آزمود ۲ ---------- */
try {
  const { ctx, page, res, errors, tracker } = await openPage(browser, URL_PLAIN('peripheral-speed-fa'));
  const statusOk = res.status() === 200;
  const bg = await checkBackground(page);
  const lightOk = bg.bodyLum > 0.5;
  const openOk = await page.locator('#ps-open').isVisible();
  const startOk = await page.locator('#ps-start').isVisible();

  await page.locator('#ps-start').click();
  const fieldVisible = await page.locator('#ps-field').isVisible(); /* بلافاصله پس از شروع */

  await page.waitForFunction(() => document.querySelectorAll('.ps-vehicle-btn').length === 2, null, { timeout: 7000 });
  /* وسیلهٔ هدف از آیکون مرکزِ صحنه (data-vehicle) خوانده می‌شود تا پاسخ قطعی درست باشد */
  const targetVehicle = await page.evaluate(() => document.querySelector('#ps-center [data-vehicle]')?.getAttribute('data-vehicle') || null);
  const vehicleBtns = await page.evaluate(() => document.querySelectorAll('.ps-vehicle-btn').length);
  if (targetVehicle) {
    await page.locator(`.ps-vehicle-btn[data-vehicle="${targetVehicle}"]`).click();
  } else {
    await page.locator('.ps-vehicle-btn').nth(0).click();
  }
  await page.waitForFunction(() => document.querySelectorAll('.ps-pos-btn').length === 8, null, { timeout: 4000 });
  const posBtns = await page.evaluate(() => document.querySelectorAll('.ps-pos-btn').length);
  const fieldLevel = await page.evaluate(() => document.getElementById('ps-field').getAttribute('data-field'));

  await page.locator('.ps-pos-btn').nth(0).click();
  await page.waitForFunction(() => !document.getElementById('ps-feedback').hidden, null, { timeout: 4000 });
  const feedbackOk = await page.locator('#ps-feedback').isVisible();
  await page.screenshot({ path: `${SHOTS}/case5-peripheral-speed-feedback.png` });
  shots.push(`${SHOTS}/case5-peripheral-speed-feedback.png`);

  await page.waitForFunction(() => document.getElementById('ps-phase')?.textContent === 'نمایش', null, { timeout: 4000 });
  const hud = await page.evaluate(() => ({
    phase: document.getElementById('ps-phase')?.textContent,
    trial: document.getElementById('ps-trial')?.textContent
  }));
  const advancedOk = hud.phase === 'نمایش' && (hud.trial || '').includes('۲/۲۰');
  const bad = tracker.badNonFavicon();
  const real = errors.real();
  const ok = statusOk && lightOk && openOk && startOk && fieldVisible && vehicleBtns === 2 && posBtns === 8 && fieldLevel === '1' && feedbackOk && advancedOk && bad.length === 0 && real.length === 0;
  record('case5 peripheral-speed-fa flow', ok,
    `status=${statusOk} light=${lightOk}(body=${bg.body},lum=${bg.bodyLum.toFixed(3)}) open=${openOk} start=${startOk} fieldImmediate=${fieldVisible} vehicleBtns=${vehicleBtns}(target=${targetVehicle}) posBtns=${posBtns}@field${fieldLevel} feedback=${feedbackOk} advanced=${advancedOk}(phase=${hud.phase},trial=${hud.trial}) bad4xx=${bad.length} console=${real.join(' | ') || '0'} noise=${errors.noise().length}`);
  await ctx.close();
} catch (e) {
  record('case5 peripheral-speed-fa flow', false, `exception: ${e}`);
}

/* ---------- حالت ۶ — train-of-thoughts-fa افقی ۸۴۴×۳۹۰: تخته ≥ ۶۰۰px + کلیدها + HUD ---------- */
try {
  const { ctx, page, res, errors, tracker } = await openPage(browser, URL_PLAIN('train-of-thoughts-fa'), { width: 844, height: 390 });
  const statusOk = res.status() === 200;
  const introOk = await page.locator('#panel-intro').isVisible();
  const startBtnOk = await page.locator('#start-btn').isVisible();

  /* جاسوس نوشتن textContent روی HUD امتیاز — اثبات «به‌روزرسانی HUD» بدون دست‌کاری بازی */
  await page.evaluate(() => {
    const el = document.getElementById('status-score');
    window.__scoreWrites = 0;
    const desc = Object.getOwnPropertyDescriptor(Node.prototype, 'textContent');
    Object.defineProperty(el, 'textContent', {
      get() { return desc.get.call(this); },
      set(v) { window.__scoreWrites += 1; desc.set.call(this, v); }
    });
  });

  await page.locator('#start-btn').click();
  await page.waitForFunction(() => !document.getElementById('panel-game').hidden, null, { timeout: 5000 });
  const boardBox = await page.locator('#tr-board').boundingBox();
  const boardOk = !!boardBox && boardBox.width >= 600;
  const counts = await page.evaluate(() => ({
    switches: document.querySelectorAll('#tr-board .tr-switch-g').length,
    stations: document.querySelectorAll('#tr-board .tr-station').length
  }));

  /* کلید شمارهٔ ۳ (nth=2) — مرکزش از شعاع لمس کلیدهای همسایه (r=۸۸) دور است؛
     مرکز کلیدهای ۱/۲ همپوشانی لمسی دارد و رویداد به کلید بعدی می‌رسد */
  const before = await page.evaluate(() => {
    const g = document.querySelectorAll('#tr-board .tr-switch-g')[2];
    return { state: g.getAttribute('data-state'), href: g.querySelector('.tr-sw-img')?.getAttribute('href') };
  });
  await page.locator('#tr-board .tr-switch-g').nth(2).click();
  await page.waitForTimeout(250);
  const after = await page.evaluate(() => {
    const g = document.querySelectorAll('#tr-board .tr-switch-g')[2];
    return { state: g.getAttribute('data-state'), href: g.querySelector('.tr-sw-img')?.getAttribute('href') };
  });
  const switchOk = before.state !== after.state && before.href !== after.href;

  let hudOk = true, scoreText = '';
  try {
    await page.waitForFunction(() => window.__scoreWrites >= 3, null, { timeout: 5000 });
    scoreText = await page.evaluate(() => document.getElementById('status-score').textContent);
  } catch (e) {
    hudOk = false;
    scoreText = await page.evaluate(() => document.getElementById('status-score')?.textContent || '');
  }
  const bad = tracker.badNonFavicon();
  await page.screenshot({ path: `${SHOTS}/case6-train-landscape.png` });
  shots.push(`${SHOTS}/case6-train-landscape.png`);
  const real = errors.real();
  const ok = statusOk && introOk && startBtnOk && boardOk && counts.switches === 6 && counts.stations === 7 && switchOk && hudOk && bad.length === 0 && real.length === 0;
  record('case6 train-of-thoughts-fa landscape', ok,
    `status=${statusOk} intro=${introOk} startBtn=${startBtnOk} board=${boardOk}(w=${boardBox ? Math.round(boardBox.width) : 0}) switches=${counts.switches} stations=${counts.stations} switchFlip=${switchOk}(${before.state}/${before.href}→${after.state}/${after.href}) hudUpdates=${hudOk}(writes=${await page.evaluate(() => window.__scoreWrites)},score="${scoreText}") bad4xx=${bad.length} console=${real.join(' | ') || '0'} noise=${errors.noise().length}`);
  await ctx.close();
} catch (e) {
  record('case6 train-of-thoughts-fa landscape', false, `exception: ${e}`);
}

/* ---------- حالت ۷ — train-of-thoughts-fa عمودی ۳۹۰×۸۴۴: پوشش چرخش + ردّ + شروع ---------- */
try {
  const { ctx, page, res, errors, tracker } = await openPage(browser, URL_PLAIN('train-of-thoughts-fa'), { width: 390, height: 844 });
  const statusOk = res.status() === 200;
  await page.waitForTimeout(300);
  const overlayVisible = await page.locator('#tr-rotate-overlay').isVisible();
  await page.locator('#tr-rotate-dismiss').click();
  await page.waitForTimeout(150);
  const overlayHidden = !(await page.locator('#tr-rotate-overlay').isVisible());
  const sessionFlag = await page.evaluate(() => window.sessionStorage.getItem('train-of-thoughts-fa-rotate-overlay-dismissed'));
  const startBtnOk = await page.locator('#start-btn').isVisible();
  await page.locator('#start-btn').click();
  await page.waitForFunction(() => !document.getElementById('panel-game').hidden, null, { timeout: 5000 });
  const boardOk = await page.locator('#tr-board').isVisible();
  const bad = tracker.badNonFavicon();
  await page.screenshot({ path: `${SHOTS}/case7-train-portrait.png` });
  shots.push(`${SHOTS}/case7-train-portrait.png`);
  const real = errors.real();
  const ok = statusOk && overlayVisible && overlayHidden && sessionFlag === '1' && startBtnOk && boardOk && bad.length === 0 && real.length === 0;
  record('case7 train-of-thoughts-fa portrait rotate-overlay', ok,
    `status=${statusOk} overlay=${overlayVisible} dismissed=${overlayHidden} flag=${sessionFlag} startBtn=${startBtnOk} gameStarted=${boardOk} bad4xx=${bad.length} console=${real.join(' | ') || '0'} noise=${errors.noise().length}`);
  await ctx.close();
} catch (e) {
  record('case7 train-of-thoughts-fa portrait rotate-overlay', false, `exception: ${e}`);
}

/* ---------- حالت ۸ — بارگذاری سادهٔ هر شش صفحه بدون پارامتر ---------- */
const INTROS = {
  'counting-boxes-fa': '#cb-open',
  'fish-trace-fa': '#ft-open',
  'baby-animal-fa': '#ba-open',
  'frog-memory-fa': '#fg-open',
  'peripheral-speed-fa': '#ps-open',
  'train-of-thoughts-fa': '#panel-intro'
};
for (const slug of Object.keys(INTROS)) {
  try {
    const { ctx, page, res, errors, tracker } = await openPage(browser, URL_PLAIN(slug));
    const statusOk = res.status() === 200;
    const introOk = await page.locator(INTROS[slug]).isVisible();
    const bad = tracker.badNonFavicon();
    await page.screenshot({ path: `${SHOTS}/case8-${slug}-plain.png` });
    shots.push(`${SHOTS}/case8-${slug}-plain.png`);
    const real = errors.real();
    const ok = statusOk && introOk && bad.length === 0 && real.length === 0;
    record(`case8 ${slug} plain`, ok,
      `status=${statusOk} intro=${introOk} bad4xx=${bad.length} console=${real.join(' | ') || '0'} noise=${errors.noise().length}`);
    await ctx.close();
  } catch (e) {
    record(`case8 ${slug} plain`, false, `exception: ${e}`);
  }
}

await browser.close();
server.kill();
console.log(`QA موج ۱۶۴: ${pass}/${pass + fail} PASS`);
process.exit(fail === 0 ? 0 : 1);
