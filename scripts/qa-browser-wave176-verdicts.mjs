#!/usr/bin/env node
/*
  qa-browser-wave176-verdicts.mjs — بازبینی مرورگری موج «حکم کامل بازی‌ها»
  حکم‌های کارفرمای ۲۰۲۶-۱۲-۱۰ روی بازی‌های باقی‌مانده:
  ۱) بازنشستگی‌ها — صفحهٔ حذف‌شده‌ها ۴۰۴ است
  ۲) وسط صفحه — حافظهٔ مکان و جفت‌یابی بچه‌جانوران در ۳۹۰×۸۴۴ در میانهٔ viewport
  ۳) دنبال‌رو — پردهٔ چرخش در پرتره، لکهٔ بزرگ، نردبان نُه‌مرحله‌ای (مربع/مثلث)، بورد بزرگ در افقی
  ۴) شمارش مکعب‌ها — زمان مشاهدهٔ بلندتر در نردبان
  ۵) وندور — حالت آرام سیاست مرکز + سطح ۱ حساب سریع + نام «پژواک مکان» + حذف
     صفحه‌کلیدهای کشیدن دوطرفه + بنر درشت ضربدری + وکتور ماشین/کامیون یک نگاه
  ۶) صفر خطای کنسول واقعی (۴۰۴های عمدی حذف و مسیرهای api/stats وندور روی سرور ایستا مستثنا)
  اجرا: node scripts/qa-browser-wave176-verdicts.mjs
*/
import { spawn } from 'node:child_process';
import { chromium } from 'playwright';

const ROOT = '/home/z/my-project/repo';
const PORT = 8910;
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
    page.on('console', (m) => {
      if (m.type() !== 'error') return;
      const loc = String((m.location() || {}).url || '');
      /* ۴۰۴های عمدیِ تستِ حذف و مسیرهای api وندور روی سرور ایستا، خطای واقعی نیستند */
      if (/status of 404/.test(m.text()) && (/\/arcade\/(stop-signal|fish-trace|peripheral-speed|sd-resources)-fa\//.test(loc) || loc.includes('/play/sd/api/'))) return;
      errors.push('console: ' + m.text().slice(0, 140) + ' @ ' + loc);
    });
    page.on('response', (r) => {
      const p = new URL(r.url()).pathname;
      if (r.status() === 404 && !/^\/arcade\/(stop-signal|fish-trace|peripheral-speed|sd-resources)-fa\/$/.test(p) && !p.startsWith('/play/sd/api/')) {
        errors.push('404: ' + p);
      }
    });
    return page;
  };

  /* ورود به اجرای وندور از کارت معرفی — با انتظار صریح برای ناوبری نیت ?ex= */
  const startVendorExercise = async (page) => {
    await page.waitForSelector('.card.intro', { timeout: 15000 });
    return page.evaluate(() => {
      const card = document.querySelector('.card.intro') || document.body;
      const btns = Array.from(card.querySelectorAll('button'));
      const target = btns.find((b) => (b.className || '').includes('primary')) || btns.find((b) => (b.textContent || '').includes('شروع'));
      if (target) { target.click(); return true; }
      return false;
    });
  };

  const centerOf = (page, sel) => page.evaluate((s) => {
    const el = document.querySelector(s);
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { cx: Math.round(r.left + r.width / 2), cy: Math.round(r.top + r.height / 2), w: Math.round(r.width), h: Math.round(r.height) };
  }, sel);

  /* ---------- ۱) بازنشستگی‌ها: ۴۰۴ حذفی ---------- */
  {
    const page = await newPage();
    for (const slug of ['stop-signal-fa', 'fish-trace-fa', 'peripheral-speed-fa', 'sd-resources-fa']) {
      const res = await page.goto(`${BASE}/arcade/${slug}/`);
      mark(res.status() === 404, `حذف ${slug} → ۴۰۴`, `status=${res.status()}`);
    }
    await page.close();
  }

  /* ---------- ۲) وسط صفحه: حافظهٔ مکان ---------- */
  {
    const page = await newPage(390, 844);
    await page.goto(`${BASE}/arcade/spatial-nback-fa/`);
    await page.waitForTimeout(400);
    const vp = { cx: 195, cy: 422 };
    const panel = await centerOf(page, '#panel-intro');
    mark(panel && Math.abs(panel.cx - vp.cx) <= 8 && Math.abs(panel.cy - vp.cy) <= 60,
      'حافظهٔ مکان: پردهٔ آغاز در میانهٔ viewport',
      panel ? `dx=${panel.cx - vp.cx} dy=${panel.cy - vp.cy}` : 'panel not found');
    const overflowW = await page.evaluate(() => document.scrollingElement.scrollWidth);
    mark(overflowW <= 390, 'حافظهٔ مکان: صفر بیرون‌زدگی افقی', `scrollWidth=${overflowW}`);
    await page.close();
  }

  /* ---------- ۲-ب) وسط صفحه: جفت‌یابی بچه‌جانوران ---------- */
  {
    const page = await newPage(390, 844);
    await page.goto(`${BASE}/arcade/baby-animal-fa/`);
    await page.waitForTimeout(500);
    const vp = { cx: 195, cy: 422 };
    const panel = await centerOf(page, '.ba-panel');
    mark(panel && Math.abs(panel.cx - vp.cx) <= 8 && Math.abs(panel.cy - vp.cy) <= 70,
      'جفت‌یابی: کارت بازی در میانهٔ viewport',
      panel ? `dx=${panel.cx - vp.cx} dy=${panel.cy - vp.cy}` : 'panel not found');
    await page.close();
  }

  /* ---------- ۳) دنبال‌رو: پردهٔ چرخش + لکه بزرگ + نردبان ---------- */
  {
    const page = await newPage(390, 844);
    await page.goto(`${BASE}/arcade/pursuit-rotor-fa/`);
    await page.waitForTimeout(400);
    const veil = await page.evaluate(() => {
      const v = document.querySelector('.rotate-veil');
      return { present: !!v, hiddenAttr: v ? v.hidden : null, cssShown: v ? getComputedStyle(v).display : null };
    });
    mark(veil.present && veil.cssShown !== 'none', 'دنبال‌رو: پردهٔ چرخش در پرتره نمایان است', JSON.stringify(veil));
    const core = await page.evaluate(() => {
      const P = window.PursuitRotor;
      return {
        levels: P.LEVELS.length,
        kinds: P.LEVELS.map((l) => l.kind).join(','),
        dot: P.DOT_RADIUS,
        pad: P.ON_TARGET_RADIUS,
        firstStar3: P.LEVELS[0].star3,
        childL1: P.passThreshold(0, 6)
      };
    });
    mark(core.levels === 9 && core.kinds.includes('square') && core.kinds.includes('triangle'),
      'دنبال‌رو: نردبان نُه‌مرحله‌ای با مربع و مثلث', core.kinds);
    mark(core.dot === 30 && core.pad === 46, 'دنبال‌رو: لکه و پردهٔ هدف بزرگ‌تر', `dot=${core.dot} pad=${core.pad}`);
    await page.evaluate(() => {
      const btn = document.querySelector('#btn-start');
      if (btn) btn.click();
    });
    await page.waitForTimeout(300);
    await page.setViewportSize({ width: 844, height: 390 });
    await page.waitForTimeout(400);
    const veilL = await page.evaluate(() => {
      const v = document.querySelector('.rotate-veil');
      return v ? getComputedStyle(v).display : 'missing';
    });
    mark(veilL === 'none' || veilL === 'missing', 'دنبال‌رو: در افقی پرده می‌نشیند', `display=${veilL}`);
    const canvasL = await centerOf(page, '#rotor-canvas');
    mark(canvasL && canvasL.h >= 280 && canvasL.h <= 390, 'دنبال‌رو: بورد در افقی بزرگ (۸۶٪ بلندا)', `h=${canvasL ? canvasL.h : 'none'}`);
    await page.close();
  }

  /* ---------- ۴) شمارش مکعب‌ها: نردبان زمان مشاهده ---------- */
  {
    const page = await newPage();
    await page.goto(`${BASE}/arcade/counting-boxes-fa/`);
    await page.waitForTimeout(300);
    const core = await page.evaluate(() => {
      const C = window.CountingBoxesCore || window.CountingBoxes || null;
      return { hasCore: !!C, levels: C && C.LEVELS ? C.LEVELS.map((l) => l.observeMs.join('-')).join(',') : null };
    });
    mark(core.hasCore && /1200-1500/.test(core.levels || '') && /900-1100/.test(core.levels || ''),
      'شمارش مکعب‌ها: زمان مشاهدهٔ بلندتر', core.levels || 'core missing');
    await page.close();
  }

  /* ---------- ۵) وندور: سیاست‌های بوت + نام پژواک ---------- */
  {
    const page = await newPage(390, 844);
    await page.goto(`${BASE}/play/sd/?ex=echo&locale=fa&bridge=qa-wave176-echo`);
    await page.waitForTimeout(900);
    const profile = await page.evaluate(() => {
      try {
        const d = JSON.parse(localStorage.getItem('synapse-dojo/v1') || '{}');
        const t = d && d.data ? d.data : d;
        return { relaxed: t.settings && t.settings.relaxed, math: t.levels && t.levels.math };
      } catch (e) { return { relaxed: 'err', math: 'err' }; }
    });
    mark(profile.relaxed === true, 'وندور: حالت آرام سیاست مرکز روشن است', JSON.stringify(profile));
    mark(profile.math === 1, 'وندور: سطح حساب سریع پین ۱ است', `math=${profile.math}`);
    const echoName = await page.evaluate(() => document.body.textContent.includes('پژواک مکان'));
    mark(echoName, 'وندور: نام تازهٔ «پژواک مکان» در رابط است');
    await page.close();
  }

  /* ---------- ۵-ب) کشیدن دوطرفه: بدون صفحه‌کلید، کارت بزرگ ---------- */
  {
    const page = await newPage(390, 844);
    await page.goto(`${BASE}/play/sd/?ex=swipePattern&locale=fa&bridge=qa-wave176-swipe`);
    try {
      await startVendorExercise(page);
      await page.waitForSelector('.swipe-zone', { timeout: 12000 });
      await page.waitForTimeout(600);
      const dpad = await page.evaluate(() => {
        const els = Array.from(document.querySelectorAll('.swipe-dpad'));
        return els.length ? els.map((e) => getComputedStyle(e).display).join('|') : 'none-in-dom';
      });
      mark(dpad === 'none-in-dom' || dpad.split('|').every((d) => d === 'none'), 'کشیدن دوطرفه: صفحه‌کلیدها حذف شده‌اند', dpad);
      const zones = await page.evaluate(() => Array.from(document.querySelectorAll('.swipe-zone')).map((z) => Math.round(z.getBoundingClientRect().height)));
      mark(zones.length === 2 && zones.every((h) => h >= 180), 'کشیدن دوطرفه: نواحی بزرگ', zones.join(','));
      const hintSwipe = await page.evaluate(() => document.body.textContent.includes('کلیدهای صفحه‌کلید'));
      mark(!hintSwipe, 'کشیدن دوطرفه: متن صفحه‌کلید از راهنما حذف شده است');
    } catch (e) {
      mark(false, 'کشیدن دوطرفه: اجرا دیده نشد', String(e).slice(0, 120));
    }
    await page.close();
  }

  /* ---------- ۵-پ) ضربدری: بنر درشت + برچسب چپ/راست ---------- */
  {
    const page = await newPage(390, 844);
    await page.goto(`${BASE}/play/sd/?ex=crossMove&locale=fa&bridge=qa-wave176-cross`);
    try {
      await startVendorExercise(page);
      await page.waitForSelector('.cross-rule', { timeout: 12000 });
      await page.waitForTimeout(600);
      const cross = await page.evaluate(() => {
        const banner = document.querySelector('.cross-rule');
        const halves = Array.from(document.querySelectorAll('.cross-half')).map((h) => {
          const st = getComputedStyle(h, '::after');
          return st.content;
        });
        return {
          bannerFs: banner ? getComputedStyle(banner).fontSize : null,
          bannerText: banner ? banner.textContent.trim() : null,
          labels: halves.join('|')
        };
      });
      mark(cross.bannerFs && parseFloat(cross.bannerFs) >= 18, 'ضربدری: بنر قانون درشت', `fs=${cross.bannerFs}`);
      mark(cross.labels.includes('چپ') && cross.labels.includes('راست'), 'ضربدری: برچسب ماندگار چپ/راست', cross.labels);
      mark(cross.bannerText && (cross.bannerText.includes('توپ') || cross.bannerText.includes('سمت')), 'ضربدری: متن بنر با جهت صریح', cross.bannerText);
    } catch (e) {
      mark(false, 'ضربدری: اجرا دیده نشد', String(e).slice(0, 120));
    }
    await page.close();
  }

  /* ---------- ۵-ت) یک نگاه: وکتور ماشین/کامیون ---------- */
  {
    const page = await newPage(390, 844);
    await page.goto(`${BASE}/play/sd/?ex=glance&locale=fa&bridge=qa-wave176-glance`);
    try {
      await page.waitForSelector('.card.intro', { timeout: 15000 });
      await page.waitForTimeout(400);
      const demo = await page.evaluate(() => {
        const svgs = document.querySelectorAll('.sd-ico[data-sd-ico]').length;
        const introSvg = document.querySelectorAll('.card.intro .sd-ico-svg').length;
        return { svgs, introSvg };
      });
      mark(demo.svgs >= 2 || demo.introSvg >= 2, 'یک نگاه: وکتور ماشین/کامیون در دموی معرفی', JSON.stringify(demo));
      await startVendorExercise(page);
      await page.waitForSelector('.glance-field', { timeout: 12000 });
      await page.waitForTimeout(2600);
      const run = await page.evaluate(() => {
        const svgs = document.querySelectorAll('.glance-center .sd-ico, .glance-choice .sd-ico').length;
        const raw = Array.from(document.querySelectorAll('.glance-center, .glance-choice')).filter((e) => e.textContent.includes('\u{1F697}') || e.textContent.includes('\u{1F69A}')).length;
        return { svgs, raw };
      });
      mark(run.svgs >= 2, 'یک نگاه: وکتور وسیله در مرکز و دکمه‌های انتخاب', `svgs=${run.svgs}`);
      mark(run.raw === 0, 'یک نگاه: صفر ایموجی خام وسیله در ریشه‌های رابط', `raw=${run.raw}`);
    } catch (e) {
      mark(false, 'یک نگاه: اجرا دیده نشد', String(e).slice(0, 120));
    }
    await page.close();
  }

  /* ---------- ۶) خطاهای کنسول ---------- */
  {
    const realErrors = errors.filter((e) => !e.startsWith('404:'));
    mark(realErrors.length === 0, 'صفر خطای کنسول واقعی', realErrors.join(' || '));
    mark(errors.filter((e) => e.startsWith('404:')).length === 0, 'صفر ۴۰۴ غیرعمدی', errors.filter((e) => e.startsWith('404:')).join(' || '));
  }

  await browser.close();
} finally {
  server.kill();
}
console.log(results.join('\n'));
process.exit(ok ? 0 : 1);
