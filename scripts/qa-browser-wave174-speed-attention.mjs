#!/usr/bin/env node
/*
  qa-browser-wave174-speed-attention.mjs — بازبینی مرورگری موج «سرعت و هماهنگی حرکتی + توجه و تمرکز»
  چهار حکم کارفرما روی دستهٔ سرعت (روان‌سازی، وسط صفحه، زمان واکنش درست، گرافیک و مراحل) + حکم‌های ممیزی توجه:
  ۱) رندر دقیقاً وسط صفحهٔ شش بازی خودی در ۳۹۰×۸۴۴ (الگوی موج ۱۶۱): دنبال‌رو، ردیابی ماهی، تصمیم دوگانه،
     چراغ واکنش، نگهبان توجه، چالش ده ثانیه — مرکز صحنه == مرکز viewport با آستانهٔ سخت
  ۲) تب مخفی: چالش ده ثانیه وسط شمارش بی‌ثبت به آغاز برمی‌گردد (اثبات رفتاری visibilitychange)
  ۳) وندور ریتم دوطرفه: طبل وکتور اطلس‌مانند روی پدها/دمو (بدون دست‌زدن به استخر محرک odd)
  ۴) وندور واکنش ساده: کنتراست متن پد waiting/active پس از تزریق F-B7
  ۵) صفر خطای کنسول واقعی و صفر بیرون‌زدگی افقی
  اجرا: node scripts/qa-browser-wave174-speed-attention.mjs
*/
import { spawn } from 'node:child_process';
import { chromium } from 'playwright';

const ROOT = '/home/z/my-project/repo';
const PORT = 8909;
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

  const newPage = async (width = 390, height = 844) => {
    const page = await browser.newPage({ viewport: { width, height } });
    page.on('pageerror', (e) => errors.push('pageerror: ' + String(e).slice(0, 140)));
    page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text().slice(0, 140) + ' @ ' + String((m.location() || {}).url || '')); });
    page.on('response', (r) => { if (r.status() === 404) errors.push('404: ' + new URL(r.url()).pathname); });
    return page;
  };

  /* ورود به اجرای وندور از کارت معرفی — دکمهٔ شروع برجستهٔ پین موج ۱۵۵ */
  const startVendorExercise = async (page) => {
    const clicked = await page.evaluate(() => {
      const card = document.querySelector('.card.intro') || document.body;
      const btns = Array.from(card.querySelectorAll('button'));
      const target = btns.find((b) => (b.className || '').includes('primary')) || btns.find((b) => (b.textContent || '').includes('شروع'));
      if (target) { target.click(); return true; }
      return false;
    });
    return clicked;
  };

  const docWidth = (page) => page.evaluate(() => document.scrollingElement.scrollWidth);

  const centerOf = (page, sel) => page.evaluate((s) => {
    const el = document.querySelector(s);
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { cx: Math.round(r.left + r.width / 2), cy: Math.round(r.top + r.height / 2), w: Math.round(r.width), h: Math.round(r.height) };
  }, sel);

  const assertCenter = async (page, sel, label, w, h, tolX = 8, tolY = 8) => {
    const sw = await docWidth(page);
    mark(sw <= w + 1, label + ': بدون بیرون‌زدگی افقی', 'sw=' + sw);
    const c = await centerOf(page, sel);
    if (!c) { mark(false, label + ': صحنه یافت نشد', sel); return; }
    const dx = Math.abs(c.cx - Math.round(w / 2));
    const dy = Math.abs(c.cy - Math.round(h / 2));
    mark(dx <= tolX && dy <= tolY, label + ': مرکز صحنه == مرکز viewport', `dx=${dx} dy=${dy} ${c.w}x${c.h}`);
  };

  /* ---------- ۱) دنبال‌رو — رندر مرکز پردهٔ اجرا ---------- */
  {
    const page = await newPage();
    await page.goto(`${BASE}/arcade/pursuit-rotor-fa/?bridge=qa-wave174-pr&ai=0&age=8`);
    await page.waitForSelector('#screen-open .play-card');
    await page.click('#btn-start');
    await page.waitForSelector('#screen-play:not([hidden])');
    await page.waitForTimeout(150);
    await assertCenter(page, '#rotor-canvas', 'دنبال‌رو: بورد', 390, 844, 8, 14);
    await page.close();
  }

  /* ---------- ۲) ردیابی ماهی — رندر مرکز + نوار پیشرفت درون صحنه ---------- */
  {
    const page = await newPage();
    await page.goto(`${BASE}/arcade/fish-trace-fa/?bridge=qa-wave174-fish&ai=0&age=8`);
    await page.waitForSelector('#ft-open .play-open__card');
    await page.click('#ft-start');
    await page.waitForTimeout(200);
    await assertCenter(page, '#ft-stage', 'ردیابی ماهی: صحنهٔ برکه', 390, 844, 8, 14);
    const inStage = await page.evaluate(() => !!document.querySelector('#ft-stage #ft-progress'));
    mark(inStage, 'ردیابی ماهی: نوار پیشرفت چسبیده به صحنه', 'inStage=' + inStage);
    const barHidden = await page.evaluate(() => {
      const el = document.querySelector('#ft-progress');
      const was = el.hidden;
      el.hidden = true;
      const d = getComputedStyle(el).display;
      el.hidden = was;
      return d === 'none';
    });
    mark(barHidden, 'ردیابی ماهی: سلکتور [hidden] نوار ترمیم شده', 'forcedHiddenDisplayNone=' + barHidden);
    await page.close();
  }

  /* ---------- ۳) تصمیم دوگانه — رندر مرکز + یکای فارسی ---------- */
  {
    const page = await newPage();
    await page.goto(`${BASE}/arcade/peripheral-speed-fa/?bridge=qa-wave174-ps&ai=0&age=8`);
    await page.waitForSelector('#ps-open .play-open__card');
    await page.click('#ps-start');
    await page.waitForTimeout(250);
    await assertCenter(page, '#ps-field', 'تصمیم دوگانه: میدان', 390, 844, 8, 14);
    const unit = await page.evaluate(() => {
      const finishBtn = document.querySelector('#ps-start');
      return {
        htmlHasMs: /\d+\sms/.test(document.body.innerHTML),
        unitFa: document.body.innerHTML.includes('میلی‌ثانیه')
      };
    });
    mark(!unit.htmlHasMs && unit.unitFa, 'تصمیم دوگانه: یکای میلی‌ثانیه و صفر ms', JSON.stringify(unit));
    await page.close();
  }

  /* ---------- ۴) چراغ واکنش — رندر مرکز (پایهٔ توجه) ---------- */
  {
    const page = await newPage();
    await page.goto(`${BASE}/arcade/alertness-fa/?bridge=qa-wave174-al&ai=0&age=8`);
    await page.waitForSelector('#screen-open .play-card');
    await page.click('#btn-start');
    await page.waitForSelector('#screen-play:not([hidden])');
    await page.waitForTimeout(120);
    await assertCenter(page, '#stage', 'چراغ واکنش: صحنه', 390, 844, 8, 14);
    await page.close();
  }

  /* ---------- ۵) نگهبان توجه — رندر مرکز (پایهٔ توجه) ---------- */
  {
    const page = await newPage();
    await page.goto(`${BASE}/arcade/vigilance-fa/?bridge=qa-wave174-vg&ai=0&age=8`);
    await page.waitForSelector('#vg-intro');
    await page.click('#vg-start');
    await page.waitForTimeout(120);
    await assertCenter(page, '#vg-stage', 'نگهبان توجه: صحنه', 390, 844, 8, 14);
    await page.close();
  }

  /* ---------- ۶) چالش ده ثانیه — رندر مرکز + اثبات رفتاری تب مخفی ---------- */
  {
    const page = await newPage();
    await page.goto(`${BASE}/arcade/challenge-10-seconds-fa/?bridge=qa-wave174-c10&ai=0&age=8`);
    await page.waitForSelector('#c10-open');
    await page.click('#c10-start');
    await page.waitForTimeout(120);
    await assertCenter(page, '.c10-board', 'چالش ده ثانیه: تختهٔ کرنومتر', 390, 844, 8, 14);
    await page.click('#c10-main');
    await page.waitForTimeout(400);
    const runningLabel = await page.textContent('#c10-main');
    mark(String(runningLabel).trim() === 'توقف', 'چالش ده ثانیه: شمارش در جریان', runningLabel);
    await page.evaluate(() => {
      Object.defineProperty(document, 'hidden', { get: () => true, configurable: true });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await page.waitForTimeout(120);
    const afterLabel = (await page.textContent('#c10-main')).trim();
    const digitsZero = await page.textContent('#c10-digits');
    mark(afterLabel === 'شروع', 'چالش ده ثانیه: تب مخفی شمارش را بی‌ثبت به آغاز برد', afterLabel);
    mark(digitsZero.startsWith('۰۰٫۰۰۰۰'), 'چالش ده ثانیه: کرنومتر صفر شد', digitsZero);
    const restoredReports = await page.evaluate(() => window.__qaReports || null);
    mark(restoredReports === null, 'چالش ده ثانیه: هیچ گزارشی به پل نرفت', 'no-bridge-call');
    await page.close();
  }

  /* ---------- ۷) وندور ریتم دوطرفه — طبل وکتور روی پد و دمو ---------- */
  {
    const page = await newPage(390, 844);
    await page.goto(`${BASE}/play/sd/?ex=rhythm&locale=fa&bridge=qa-wave174-rhythm`);
    try {
      await page.waitForSelector('.ex-row .ex-chip', { timeout: 15000 });
      const demoIcons = await page.evaluate(() => document.querySelectorAll('.ex-row .ex-chip .sd-ico-svg').length);
      await startVendorExercise(page);
      await page.waitForSelector('.rhythm-pad', { timeout: 12000 });
      await page.waitForTimeout(500);
      const drumProbe = await page.evaluate(() => {
        const padIcons = document.querySelectorAll('.rhythm-pad .sd-ico-svg').length;
        let raw = 0;
        document.querySelectorAll('.rhythm-pad, .ex-row .ex-chip').forEach((el) => { if (el.textContent.includes('\u{1F941}')) raw += 1; });
        return { padIcons, raw };
      });
      mark(demoIcons >= 2, 'ریتم دوطرفه: طبل وکتور روی ردیف دموی معرفی', 'demoIcons=' + demoIcons);
      mark(drumProbe.padIcons >= 2, 'ریتم دوطرفه: طبل وکتور روی هر دو پد', JSON.stringify(drumProbe));
      mark(drumProbe.raw === 0, 'ریتم دوطرفه: صفر ایموجی خام طبل در ریشه‌های رابط', 'raw=' + drumProbe.raw);
    } catch (e) {
      mark(false, 'ریتم دوطرفه: طبل وکتور دیده نشد', String(e).slice(0, 120));
    }
    await page.close();
  }

  /* ---------- ۸) وندور واکنش ساده — کنتراست پد waiting ---------- */
  {
    const page = await newPage(390, 844);
    await page.goto(`${BASE}/play/sd/?ex=reaction&locale=fa&bridge=qa-wave174-rt`);
    try {
      await page.waitForSelector('.card.intro', { timeout: 15000 });
      await startVendorExercise(page);
      await page.waitForSelector('.reaction-pad.waiting', { timeout: 12000 });
      const padProbe = await page.evaluate(() => {
        const pad = document.querySelector('.reaction-pad.waiting');
        return { color: getComputedStyle(pad).color, bg: getComputedStyle(pad).backgroundColor };
      });
      mark(padProbe.color === 'rgb(69, 26, 3)', 'واکنش ساده: متن پد waiting تیرهٔ F-B7', padProbe.color + ' روی ' + padProbe.bg);
    } catch (e) {
      mark(false, 'واکنش ساده: پد waiting دیده نشد', String(e).slice(0, 120));
    }
    await page.close();
  }

  const realErrors = errors.filter((e) => {
    if (e.includes('404: /api/') || e.includes('404: /play/sd/api/') || e.includes('404: /favicon')) return false;
    if (e.startsWith('console: ') && / @ (https?:\/\/[^\s]*)?\/(api\/|play\/sd\/api\/)/.test(e)) return false;
    return true;
  });
  mark(realErrors.length === 0, 'صفر خطای کنسول و دارایی ۴۰۴ غیر api واقعی', realErrors.slice(0, 4).join(' | ') || 'clean');

  await browser.close();
} finally {
  server.kill();
}

console.log('── QA مرورگری موج ۱۷۴ (سرعت + توجه) ──');
for (const line of results) console.log(line);
console.log(ok ? 'نتیجه: همهٔ نشان‌ها PASS' : 'نتیجه: ناکام — ردیف‌های FAIL بالا');
process.exit(ok ? 0 : 1);
