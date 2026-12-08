/* qa-browser-wave163-gaps.mjs — اثبات مرورگری موج ۱۶۳ (موبایل ۳۶۰×۷۴۰)
   دو بازی تازهٔ میانهٔ §۸ سند ممیزی: بارگذاری پاک، صفحهٔ روشن در embed تیره (پینِ
   همیشه‌روشن)، صحنهٔ اجرا/بایست، ارقام فارسی، صفر خطای کنسول واقعی؛ به‌همراه
   بارگذاری سادهٔ هر دو صفحه بدون پارامتر. الگوی معماری: qa-browser-wave162-candidates.mjs
   اجرا: node scripts/qa-browser-wave163-gaps.mjs */
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';

const PORT = 4193;
const ROOT = new URL('..', import.meta.url).pathname.replace(/\/$/, '');
const SHOTS = '/tmp/render/qa163';
mkdirSync(SHOTS, { recursive: true });

const URL_DARK = (slug) => `http://127.0.0.1:${PORT}/arcade/${slug}/?embed=1&theme=dark`;
const URL_PLAIN = (slug) => `http://127.0.0.1:${PORT}/arcade/${slug}/`;

/* نویز شبکهٔ بی‌اهمیت (favicon/دارایی شبکه) مثل قالب موج ۱۶۲ کنار گذاشته می‌شود */
const NOISE_RE = /favicon|net::|Failed to load resource|ERR_(ABORTED|EMPTY_RESPONSE)/i;
const FA_RE = /[\u06F0-\u06F9]/;

const server = spawn('python3', ['-m', 'http.server', String(PORT), '--bind', '127.0.0.1'], { cwd: ROOT + '/public' });
await new Promise((r) => setTimeout(r, 900));
const browser = await chromium.launch({ executablePath: '/home/z/.cache/ms-playwright/chromium_headless_shell-1200/chrome-headless-shell-linux64/chrome-headless-shell' });
let pass = 0, fail = 0;

function luminance(bg) {
  const m = (bg || '').match(/\d+/g) || [];
  if (m.length < 3) { return 0; }
  /* درخشندگی نسبی تقریبی sRGB — قاعدهٔ مأموریت: > 0.5 یعنی روشن */
  return (0.2126 * Number(m[0]) + 0.7152 * Number(m[1]) + 0.0722 * Number(m[2])) / 255;
}

function newCollector() {
  const all = [];
  return {
    all,
    real() { return all.filter((t) => !NOISE_RE.test(t)); },
    noise() { return all.filter((t) => NOISE_RE.test(t)); }
  };
}

async function openPage(browser, url) {
  const errors = newCollector();
  const ctx = await browser.newContext({ viewport: { width: 360, height: 740 } });
  const page = await ctx.newPage();
  page.on('console', (m) => { if (m.type() === 'error') errors.all.push(m.text()); });
  page.on('pageerror', (e) => errors.all.push(String(e)));
  const res = await page.goto(url, { waitUntil: 'load' });
  return { ctx, page, res, errors };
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
      html: getComputedStyle(document.documentElement).backgroundColor,
      bodyLum: lum(getComputedStyle(document.body).backgroundColor),
      htmlLum: lum(getComputedStyle(document.documentElement).backgroundColor),
      themeAttr: document.documentElement.getAttribute('data-sd-theme')
    };
  });
}

const results = [];

function record(name, ok, detail) {
  if (ok) { pass += 1; console.log(`PASS ${name}`); }
  else { fail += 1; console.log(`FAIL ${name}: ${detail}`); }
  results.push({ name, ok, detail });
}

/* ---------- حالت ۱ — counting-boxes-fa در embed تیره ---------- */
try {
  const { ctx, page, res, errors } = await openPage(browser, URL_DARK('counting-boxes-fa'));
  const statusOk = res.status() === 200;
  const bg = await checkBackground(page);
  const lightOk = bg.bodyLum > 0.5; /* قالب موج ۱۶۲: درخشندگی پس‌زمینهٔ بدنه؛ html شفاف است */
  const openOk = await page.locator('#cb-open').isVisible();
  const startOk = await page.locator('#cb-start').isVisible();

  await page.locator('#cb-start').click();
  await page.waitForTimeout(1400); /* مشاهدهٔ مرحلهٔ ۱ (۸۰۰–۱۰۰۰ms) → فاز ورود شمارش */
  const canvasBox = await page.locator('#cb-canvas').boundingBox();
  const sceneOk = await page.locator('#cb-canvas').isVisible()
    && !!canvasBox && canvasBox.width > 0 && canvasBox.height > 0
    && await page.evaluate(() => document.getElementById('cb-canvas').width > 0);
  const askOk = await page.locator('#cb-ask').isVisible();
  const faOk = await page.evaluate(() => /[\u06F0-\u06F9]/.test(document.body.textContent || ''));
  await page.screenshot({ path: `${SHOTS}/counting-boxes-fa-dark.png` });
  const real = errors.real();
  const ok = statusOk && lightOk && openOk && startOk && sceneOk && askOk && faOk && real.length === 0;
  record('case1 counting-boxes-fa embed-dark', ok,
    `status=${statusOk} light=${lightOk}(body=${bg.body},lum=${bg.bodyLum.toFixed(3)},htmlLum=${bg.htmlLum.toFixed(3)},attr=${bg.themeAttr}) open=${openOk} start=${startOk} scene=${sceneOk} ask=${askOk} fa=${faOk} console=${real.join(' | ') || '0'} noise=${errors.noise().length}`);
  await ctx.close();
} catch (e) {
  record('case1 counting-boxes-fa embed-dark', false, `exception: ${e}`);
}

/* ---------- حالت ۲ — challenge-10-seconds-fa در embed تیره ---------- */
try {
  const { ctx, page, res, errors } = await openPage(browser, URL_DARK('challenge-10-seconds-fa'));
  const statusOk = res.status() === 200;
  const bg = await checkBackground(page);
  const lightOk = bg.bodyLum > 0.5; /* قالب موج ۱۶۲: درخشندگی پس‌زمینهٔ بدنه؛ html شفاف است */
  const openOk = await page.locator('#c10-open').isVisible();
  const startOk = await page.locator('#c10-start').isVisible();

  await page.locator('#c10-start').click();
  await page.waitForTimeout(300);
  const mainOk = await page.locator('#c10-main').isVisible();
  await page.locator('#c10-main').click(); /* شروع شمارش */
  await page.waitForTimeout(1500);
  const runningLabel = (await page.locator('#c10-main').textContent() || '').trim();
  /* توقف — دکمهٔ اصلی در حالت اجرا تپش (animation) دارد؛ force برای پرش از بررسی پایداری */
  await page.locator('#c10-main').click({ force: true });
  await page.waitForTimeout(400);

  const freeze = await page.evaluate(() => ({
    freeze: document.getElementById('c10-panel').getAttribute('data-freeze'),
    state: document.getElementById('c10-panel').getAttribute('data-state'),
    pillVisible: !document.getElementById('c10-pill').hidden,
    cardVisible: !document.getElementById('c10-card').hidden,
    rank: (document.getElementById('c10-rank').textContent || '').trim(),
    feedback: (document.getElementById('c10-feedback').textContent || '').trim(),
    ledOn: document.querySelectorAll('#c10-digits svg polygon.on').length,
    panelText: (document.getElementById('c10-panel').textContent || '')
  }));
  const resultOk = freeze.state === 'stopped' && ['green', 'yellow', 'red'].includes(freeze.freeze)
    && freeze.pillVisible && freeze.cardVisible && freeze.rank.length > 0 && freeze.feedback.length > 0;
  const faOk = FA_RE.test(freeze.panelText) && freeze.ledOn > 0;
  await page.screenshot({ path: `${SHOTS}/challenge-10-seconds-fa-dark.png` });
  const real = errors.real();
  const ok = statusOk && lightOk && openOk && startOk && mainOk && runningLabel === 'توقف' && resultOk && faOk && real.length === 0;
  record('case2 challenge-10-seconds-fa embed-dark', ok,
    `status=${statusOk} light=${lightOk}(body=${bg.body},lum=${bg.bodyLum.toFixed(3)}) open=${openOk} start=${startOk} main=${mainOk} stopLabel=${runningLabel} state=${freeze.state} freeze=${freeze.freeze} pill=${freeze.pillVisible} card=${freeze.cardVisible} rank="${freeze.rank}" ledOn=${freeze.ledOn} fa=${faOk} console=${real.join(' | ') || '0'} noise=${errors.noise().length}`);
  await ctx.close();
} catch (e) {
  record('case2 challenge-10-seconds-fa embed-dark', false, `exception: ${e}`);
}

/* ---------- حالت ۳ — بارگذاری سادهٔ هر دو صفحه بدون پارامتر ---------- */
for (const slug of ['counting-boxes-fa', 'challenge-10-seconds-fa']) {
  try {
    const { ctx, page, res, errors } = await openPage(browser, URL_PLAIN(slug));
    const statusOk = res.status() === 200;
    const introId = slug === 'counting-boxes-fa' ? '#cb-open' : '#c10-open';
    const introOk = await page.locator(introId).isVisible();
    await page.screenshot({ path: `${SHOTS}/${slug}-plain.png` });
    const real = errors.real();
    const ok = statusOk && introOk && real.length === 0;
    record(`case3 ${slug} plain`, ok,
      `status=${statusOk} intro=${introOk} console=${real.join(' | ') || '0'} noise=${errors.noise().length}`);
    await ctx.close();
  } catch (e) {
    record(`case3 ${slug} plain`, false, `exception: ${e}`);
  }
}

await browser.close();
server.kill();
console.log(`QA موج ۱۶۳: ${pass}/4 PASS`);
process.exit(fail === 0 ? 0 : 1);
