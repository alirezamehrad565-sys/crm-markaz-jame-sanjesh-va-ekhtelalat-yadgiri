#!/usr/bin/env node
/*
  qa-browser-wave161-schulte.mjs — بازبینی مرورگری موج «دقیقاً وسط صفحه و اطراف کمرنگ»
  فرمان کارفرما روی دو بازی موج ۱۶۰: جدول/دیسک شولته باید دقیقاً وسط صفحه رندر شوند و
  نوشته‌های اطراف کمرنگ‌تر باشند — بدون تغییر مکانیک (بی‌تایمر می‌ماند).
  ۱) schulte-table-fa 360px: مرکز جدول = مرکز viewport (dx=0/dy=0)، تم روشن پین‌شده،
     کمرنگ‌بودن نوشته‌های اطراف (رنگ خاکستری)، فلو کامل ۲۵ عدد + یک خطا + پیلود پل بی‌زمان
  ۲) rotating-schulte-fa 360px: مرکز دیسک، سه حلقهٔ ۴۲ سکتور، ایست/چرخش، فلو کامل ۴۲ عدد
  اجرا: node scripts/qa-browser-wave161-schulte.mjs
*/
import { spawn } from 'node:child_process';
import { chromium } from 'playwright';

const ROOT = '/home/z/my-project/repo';
const PORT = 8901;
const BASE = `http://127.0.0.1:${PORT}`;

const results = [];
let ok = true;
const mark = (passed, label, evidence) => {
  ok = ok && passed;
  const tag = passed ? 'PASS' : 'FAIL';
  const ev = String(evidence ?? '').replace(/\s+/g, ' ').trim();
  results.push(`${tag} ${label}${ev ? ' :: ' + ev.slice(0, 180) : ''}`);
};

const server = spawn('python3', ['-m', 'http.server', String(PORT), '--directory', `${ROOT}/public`], { stdio: 'ignore' });
try {
  const browser = await chromium.launch({ headless: true });
  const errors = [];

  const newPage = async (width = 360, height = 780) => {
    const page = await browser.newPage({ viewport: { width, height } });
    page.on('pageerror', (e) => errors.push('pageerror: ' + String(e).slice(0, 140)));
    page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text().slice(0, 140)); });
    return page;
  };

  const docWidth = (page) => page.evaluate(() => document.scrollingElement.scrollWidth);

  const centerOf = (page, sel) => page.evaluate((s) => {
    const el = document.querySelector(s);
    const r = el.getBoundingClientRect();
    return { cx: Math.round(r.left + r.width / 2), cy: Math.round(r.top + r.height / 2) };
  }, sel);

  const mutedColorOf = (page, sel) => page.evaluate((s) => {
    const el = document.querySelector(s);
    return getComputedStyle(el).color;
  }, sel);

  /* رنگ‌های کم‌رنگ مقصود موج ۱۶۱ — slate/خاکستری پوسته، هرگز متن پررنگ یا آکزام آکا */
  const MUTED = new Set(['rgb(100, 116, 139)', 'rgb(148, 163, 184)', 'rgb(107, 111, 133)', 'rgb(149, 153, 179)']);
  const textMuted = (c) => MUTED.has(String(c || '').trim());

  /* ---------- ۱) جدول شولته ---------- */
  {
    const page = await newPage();
    const reports = [];
    await page.route('**/api/arcade/**/results', async (route) => {
      reports.push(route.request().postDataJSON());
      await route.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true}' });
    });
    await page.goto(`${BASE}/arcade/schulte-table-fa/?bridge=qa-wave161-a\&ai=0\&age=8`);
    await page.waitForSelector('#st-board .st-cell');

    const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    mark(bg === 'rgb(248, 250, 252)', 'شولته: تم روشن پین‌شده', bg);

    const cells = await page.locator('#st-board .st-cell').count();
    mark(cells === 25, 'شولته: ۲۵ خانه', String(cells));

    const sw = await docWidth(page);
    mark(sw <= 360, 'شولته: بدون بیرون‌زدگی افقی در ۳۶۰px', 'sw=' + sw);
    const c = await centerOf(page, '#st-board');
    const dxc = Math.abs(c.cx - 180);
    const dyc = Math.abs(c.cy - 390);
    mark(dxc <= 8 && dyc <= 30, 'شولته: جدول دقیقاً وسط صفحه', `dx=${dxc} dy=${dyc}`);

    const tMuted = textMuted(await mutedColorOf(page, '.title'));
    const iMuted = textMuted(await mutedColorOf(page, '.intro'));
    const hMuted = textMuted(await mutedColorOf(page, '.hint'));
    const bMuted = textMuted(await mutedColorOf(page, '#st-next'));
    mark(tMuted && iMuted && hMuted && bMuted, 'شولته: نوشته‌های اطراف کمرنگ', `title=${tMuted} intro=${iMuted} hint=${hMuted} badge=${bMuted}`);

    const cellColor = await page.evaluate(() => getComputedStyle(document.querySelector('.st-cell')).color);
    mark(!textMuted(cellColor), 'شولته: ارقام داخل جدول پررنگ می‌مانند', cellColor);

    await page.click('#st-start');
    await page.waitForFunction(() => {
      const cells = Array.from(document.querySelectorAll('#st-board .st-cell'));
      return cells.length === 25 && cells.every((c) => !c.disabled);
    }, { timeout: 6000 });
    const numbers = await page.evaluate(() => Array.from(document.querySelectorAll('#st-board .st-cell')).map((el) => Number(el.dataset.value)));
    const idxOf = new Map(numbers.map((n, i) => [n, i]));
    for (let n = 1; n <= 25; n++) {
      if (n === 13) {
        await page.locator('#st-board .st-cell').nth(idxOf.get(20)).click();
        await page.locator('#st-board .st-cell').nth(idxOf.get(13)).click();
      } else {
        await page.locator('#st-board .st-cell').nth(idxOf.get(n)).click();
      }
    }
    await page.waitForTimeout(300);
    const finishVisible = await page.evaluate(() => !document.getElementById('st-finish').hidden);
    mark(finishVisible, 'شولته: پایان روی ۲۵ یافته', finishVisible ? 'overlay' : 'hidden');
    await page.waitForTimeout(400);
    const payload = reports[0];
    const hasTime = payload ? /time|elapsed/i.test(JSON.stringify(payload)) : true;
    mark(payload && payload.game_slug === 'schulte-table-fa' && !hasTime,
      'شولته: پیلود پل بی‌زمان', payload ? JSON.stringify(payload.metrics).slice(0, 120) : 'no-report');
    await page.close();
  }

  /* ---------- ۲) شولتهٔ چرخان ---------- */
  {
    const page = await newPage();
    const reports = [];
    await page.route('**/api/arcade/**/results', async (route) => {
      reports.push(route.request().postDataJSON());
      await route.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true}' });
    });
    await page.goto(`${BASE}/arcade/rotating-schulte-fa/?bridge=qa-wave161-b\&ai=0\&age=9`);
    await page.waitForSelector('#rs-board g[data-number]');

    const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    mark(bg === 'rgb(244, 245, 251)', 'چرخان: تم روشن پین‌شده', bg);

    const sectors = await page.locator('#rs-board g[data-number]').count();
    mark(sectors === 42, 'چرخان: ۴۲ سکتور', String(sectors));

    const sw = await docWidth(page);
    mark(sw <= 360, 'چرخان: بدون بیرون‌زدگی افقی در ۳۶۰px', 'sw=' + sw);
    const c = await centerOf(page, '#rs-stage');
    const dxc = Math.abs(c.cx - 180);
    const dyc = Math.abs(c.cy - 390);
    mark(dxc <= 8 && dyc <= 30, 'چرخان: دیسک دقیقاً وسط صفحه', `dx=${dxc} dy=${dyc}`);

    const tMuted = textMuted(await mutedColorOf(page, '.title'));
    const hMuted = textMuted(await mutedColorOf(page, '.hint'));
    const bMuted = textMuted(await mutedColorOf(page, '#rs-next'));
    mark(tMuted && hMuted && bMuted, 'چرخان: نوشته‌های اطراف کمرنگ', `title=${tMuted} hint=${hMuted} badge=${bMuted}`);

    await page.click('#rs-start');
    await page.waitForTimeout(600);
    const tapSector = (n) => page.evaluate((k) => {
      document.querySelector(`#rs-board g[data-number="${k}"]`).dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
    }, n);
    for (let n = 1; n <= 42; n++) {
      if (n === 10) {
        await tapSector(31);
        await tapSector(n);
      } else {
        await tapSector(n);
      }
    }
    await page.waitForTimeout(300);
    const finishVisible = await page.evaluate(() => !document.getElementById('rs-finish').hidden);
    mark(finishVisible, 'چرخان: پایان روی ۴۲ یافته', finishVisible ? 'overlay' : 'hidden');
    await page.waitForTimeout(400);
    const payload = reports[0];
    const hasTime = payload ? /time|elapsed/i.test(JSON.stringify(payload)) : true;
    mark(payload && payload.game_slug === 'rotating-schulte-fa' && !hasTime,
      'چرخان: پیلود پل بی‌زمان', payload ? JSON.stringify(payload.metrics).slice(0, 120) : 'no-report');
    await page.close();
  }

  const realErrors = errors.filter((e) => !e.includes('favicon') && !e.includes('Failed to load resource') && !e.includes('/api/'));
  mark(realErrors.length === 0, 'صفر خطای کنسول واقعی در دو بازی', realErrors.slice(0, 3).join(' | '));

  console.log(results.join('\n'));
  console.log(ok ? 'QA-WAVE161: ALL PASS' : 'QA-WAVE161: FAILED');
  await browser.close();
  process.exit(ok ? 0 : 1);
} finally {
  server.kill();
}
