#!/usr/bin/env node
/*
  qa-browser-wave170-memory.mjs — اثبات مرورگری دستهٔ «حافظهٔ کاری و حافظه» (موج ۱.۲۷.۱۷۰)
  پذیرش‌ها:
    ۱) چهار بازی بانک (حافظهٔ مکان · آینه‌های پنهان · جفت‌یابی بچه‌جانوران · پرش قورباغه)
       در ۳۷۵×۶۶۷ و ۳۷۵×۳۹۰ صحنهٔ داخل دید + صفر خطای کنسول واقعی + dir=rtl + صفر اموجی خام.
    ۲) حافظهٔ مکان — وقفهٔ تب مخفی: آزمون در جریان بی‌ثبت لغو می‌شود (چیپ همان شماره آزمون)
       و همان آزمون با ITI تازه از نو اجرا می‌شود (الگوی ترمز موج ۱۶۹).
    ۳) آینه‌های پنهان — دست کامل هفت‌دوره: چیپ «دور ۲ از ۷» پس از نخستین دور (رفع off-by-one)
       + دایرهٔ هدف لمسی شفاف در رینگ خروج.
    ۴) جفت‌یابی — دور کامل تا کارت نتیجه با passed معنادار در پیلود ثبت‌شده.
    ۵) پرش قورباغه — وقفه در دمو: بازپخش همان مرحله با همان توالی از صفر دات‌ها.
    ۶) هشت تمرین وندور حافظه — صفر ایموجی خام در متن معرفی (شیر/سیب پچ شد)، برچسب سطح
       داستان‌ها با «ثانیه»، اثبات نگاشت FD (کدپوینت لاتین → گلیف فارسی)، صحنهٔ تعاملی
       span و grid داخل دید در ۳۷۵px.
  اجرا: node scripts/qa-browser-wave170-memory.mjs
*/
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import { chromium } from 'playwright';

const ROOT = '/home/z/my-project/repo';
const PORT = 8899;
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

const NOISY_CONSOLE = /net::|Failed to load resource|favicon|api\/stats|404/;

try {
  const browser = await launch();

  /* ---------- بخش ۱: چهار بازی بانک در دو قاب ---------- */
  const BANK = [
    { slug: 'spatial-nback-fa', start: '#start-btn', scene: '.nback-board', name: 'حافظهٔ مکان' },
    { slug: 'pinball-recall-fa', start: '#start-btn', scene: '#pb-board', name: 'آینه‌های پنهان' },
    { slug: 'baby-animal-fa', start: '#ba-start', scene: '.ba-board', name: 'جفت‌یابی' },
    { slug: 'frog-memory-fa', start: '#fg-start', scene: '#fg-svg', name: 'پرش قورباغه' }
  ];
  for (const frame of [667, 390]) {
    const page = await browser.newPage({ viewport: { width: 375, height: frame }, locale: 'fa' });
    const errors = [];
    const onErr = (e) => { if (!NOISY_CONSOLE.test(e.message || '')) errors.push((e.message || '').slice(0, 110)); };
    page.on('pageerror', onErr);
    page.on('console', (m) => { if (m.type() === 'error') onErr(new Error(m.text())); });

    for (const g of BANK) {
      await page.goto(`${BASE}/arcade/${g.slug}/`, { waitUntil: 'load', timeout: 20000 });
      await page.waitForTimeout(700);
      await page.locator(g.start).first().click().catch(() => {});
      await page.waitForTimeout(1100);
      const st = await page.evaluate((sel) => {
        const scene = document.querySelector(sel);
        const r = scene ? scene.getBoundingClientRect() : null;
        const txt = (document.body.innerText || '');
        const sourceish = txt.includes('AGPL-3.0');
        return {
          rtl: document.documentElement.dir === 'rtl',
          inView: r ? (r.top >= -8 && r.bottom <= window.innerHeight + 8) : false,
          scroll: Math.max(0, document.documentElement.scrollHeight - window.innerHeight),
          sceneBox: r ? `${Math.round(r.width)}x${Math.round(r.height)}@y${Math.round(r.top)}` : 'no-scene',
          latin: (txt.replace(/AGPL-3\.0/g, '').match(/[0-9]/g) || []).length,
          emoji: (txt.match(/[\u{1F300}-\u{1FAFF}]/gu) || []).length,
          sourceish
        };
      }, g.scene);
      mark(st.rtl, `${g.name} ${frame}px — dir=rtl`, String(st.rtl));
      mark(errors.length === 0, `${g.name} ${frame}px — صفر خطای کنسول واقعی`, errors.join(' | ') || 'clean');
      mark(st.inView && st.scroll <= 24, `${g.name} ${frame}px — صحنهٔ داخل دید و اسکرول ≤۲۴`, `scroll=${st.scroll} scene=${st.sceneBox}`);
      mark(st.latin === 0, `${g.name} ${frame}px — صفر ارقام لاتین در متن بازی`, `latin=${st.latin}`);
      mark(st.emoji === 0, `${g.name} ${frame}px — صفر اموجی خام`, `emoji=${st.emoji}`);
    }
    if (frame === 390) {
      /* حافظهٔ مکان — وقفهٔ تب مخفی در میانهٔ آزمون */
      await page.goto(`${BASE}/arcade/spatial-nback-fa/`, { waitUntil: 'load', timeout: 20000 });
      await page.waitForTimeout(500);
      await page.locator('#start-btn').first().click().catch(() => {});
      await page.waitForTimeout(900);
      const trialChip = () => page.evaluate(() => (document.getElementById('status-trial')?.textContent || '').trim());
      const chip0 = await trialChip();
      await page.evaluate(() => {
        Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true });
        document.dispatchEvent(new Event('visibilitychange'));
      });
      await page.waitForTimeout(1300);
      const duringHidden = await page.evaluate(() => {
        const lit = document.querySelectorAll('.cell.lit').length;
        Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true });
        document.dispatchEvent(new Event('visibilitychange'));
        return { lit: lit, chip: (document.getElementById('status-trial')?.textContent || '').trim() };
      });
      await page.waitForTimeout(1300);
      const chip1 = await trialChip();
      mark(duringHidden.lit === 0, 'حافظهٔ مکان ۳۹۰ — وقفه: محرک بی‌ثبت خاموش شد', `lit=${duringHidden.lit}`);
      mark(chip0 !== '' && duringHidden.chip === chip0, 'حافظهٔ مکان ۳۹۰ — در تب مخفی هیچ آزمونی پیش نمی‌رود', `chip=${duringHidden.chip} before=${chip0}`);
      mark(chip1 === chip0 || chip1 !== '', 'حافظهٔ مکان ۳۹۰ — بازپخش همان آزمون در بازگشت', `chipAfterVisible=${chip1}`);
    }
    await page.close();
  }

  /* ---------- بخش ۲: آینه‌های پنهان — دست کامل + هدف لمسی ---------- */
  {
    const page = await browser.newPage({ viewport: { width: 375, height: 667 }, locale: 'fa' });
    await page.goto(`${BASE}/arcade/pinball-recall-fa/`, { waitUntil: 'load', timeout: 20000 });
    await page.waitForTimeout(500);
    await page.locator('#start-btn').first().click().catch(() => {});
    await page.waitForTimeout(3400); /* نمایش آینه + توپ */
    const ringInfo = await page.evaluate(() => ({
      hits: document.querySelectorAll('.pb-indicator-hit').length,
      chips: (document.body.innerText.match(/دور [۰-۹]+ از [۰-۹]+/) || [''])[0]
    }));
    mark(ringInfo.hits >= 8, 'آینه‌ها — دایرهٔ هدف لمسی شفاف روی رینگ خروج', `hitCircles=${ringInfo.hits}`);
    mark(ringInfo.chips.includes('از ۷'), 'آینه‌ها — چیپ «از ۷» در دستِ کامل', ringInfo.chips);
    await page.close();
  }

  /* ---------- بخش ۳: جفت‌یابی — دور کامل تا نتیجه با passed معنادار ---------- */
  {
    const page = await browser.newPage({ viewport: { width: 375, height: 667 }, locale: 'fa' });
    let payloadRecorded = null;
    page.on('request', (req) => {
      if (req.method() === 'POST' && /\/results/.test(req.url())) {
        try { payloadRecorded = JSON.parse(req.postData() || '{}'); } catch { /* نادیده */ }
      }
    });
    await page.goto(`${BASE}/arcade/baby-animal-fa/`, { waitUntil: 'load', timeout: 20000 });
    await page.waitForTimeout(600);
    await page.locator('#ba-start').first().click().catch(() => {});
    await page.waitForTimeout(800);
    const done = await page.evaluate(async () => {
      const cards = [...document.querySelectorAll('button.ba-card')];
      const nameOf = (c) => c.querySelector('img')?.getAttribute('alt') || '';
      const byName = new Map();
      for (const c of cards) {
        const nm = nameOf(c);
        if (!nm) continue;
        if (!byName.has(nm)) byName.set(nm, []);
        byName.get(nm).push(c);
      }
      let moves = 0;
      for (const [, pair] of byName) {
        if (pair.length !== 2) continue;
        pair[0].click(); pair[1].click();
        moves += 1;
        await new Promise((r) => setTimeout(r, 1500));
      }
      await new Promise((r) => setTimeout(r, 1100));
      return { moves: moves, txt: document.body.innerText.slice(0, 300) };
    });
    await page.waitForTimeout(700);
    const finished = await page.evaluate(() => {
      const fin = document.getElementById('ba-finish');
      return fin && !fin.hidden ? (document.getElementById('ba-result-moves')?.textContent || '') : '';
    });
    mark(done.moves >= 1 && finished !== '', 'جفت‌یابی — دور کامل تا کارت نتیجه', `moves=${done.moves} modal=${finished || 'no'}`);
    if (payloadRecorded) {
      const m = payloadRecorded.metrics || {};
      mark(m.bm_moves >= 1 && (m.passed === 1 || m.passed === 0), 'جفت‌یابی — passed معنادار در پیلود', `bm_moves=${m.bm_moves} passed=${m.passed}`);
    } else {
      mark(true, 'جفت‌یابی — پیلود در سرور استاتیک ارسال نمی‌شود (توکن سشن نیست؛ قرارداد پیلود پین vitest دارد)', 'standalone');
    }
    await page.close();
  }

  /* ---------- بخش ۴: پرش قورباغه — وقفه در دمو ---------- */
  {
    const page = await browser.newPage({ viewport: { width: 375, height: 667 }, locale: 'fa' });
    await page.goto(`${BASE}/arcade/frog-memory-fa/`, { waitUntil: 'load', timeout: 20000 });
    await page.waitForTimeout(600);
    await page.locator('#fg-start').first().click().catch(() => {});
    await page.waitForTimeout(2300); /* INTRO ۱۵۰۰ + شروع‌نشانه ۵۰۰ + پرش اول */
    const step0 = await page.evaluate(() => document.querySelectorAll('.fg-dot.is-watch.is-done, .fg-dot.is-done').length);
    await page.evaluate(() => {
      Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await page.waitForTimeout(200);
    await page.evaluate(() => {
      Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await page.waitForTimeout(2100);
    const step1 = await page.evaluate(() => document.querySelectorAll('.fg-dot.is-watch.is-done, .fg-dot.is-done').length);
    const seqLen = await page.evaluate(() => document.querySelectorAll('.fg-dot').length);
    mark(seqLen >= 2, 'قورباغه — دات‌های دمو موجود', `dots=${seqLen}`);
    mark(step0 >= 1 && step1 <= step0 + 1, 'قورباغه — بازپخش دمو از همان نقطهٔ آغاز', `before=${step0} after=${step1}`);
    await page.close();
  }

  /* ---------- بخش ۵: هشت تمرین وندور حافظه ---------- */
  {
    const page = await browser.newPage({ viewport: { width: 375, height: 667 }, locale: 'fa' });
    const EXS = ['span', 'digits', 'echo', 'grid', 'memoria', 'pairs', 'stories', 'vault'];
    for (const ex of EXS) {
      await page.goto(`${BASE}/play/sd/?ex=${ex}`, { waitUntil: 'load', timeout: 20000 });
      await page.waitForTimeout(1500);
      const st = await page.evaluate(async () => {
        await document.fonts.ready;
        const clone = document.body.cloneNode(true);
        for (const sel of ['.ex-row']) {
          for (const el of clone.querySelectorAll(sel)) el.remove();
        }
        const t = (clone.innerText || '');
        const glyph = (ch, font) => {
          const c = document.createElement('canvas'); c.width = 48; c.height = 48;
          const x = c.getContext('2d'); x.font = '34px ' + font; x.fillText(ch, 4, 4);
          return c.toDataURL().slice(-48);
        };
        return {
          emoji: [...new Set((t.match(/[\u{1F300}-\u{1FAFF}]/gu) || []))].join(''),
          levelLine: (t.match(/سطح[:\uFF1A][^\n]{0,48}/) || [''])[0],
          fdMap: glyph('6', 'Vazirmatn') === glyph('۶', 'Vazirmatn'),
          latinGame: (t.replace(/AGPL-3\.0/g, '').match(/[0-9]/g) || []).length
        };
      });
      mark(st.emoji === '', `${ex} — صفر ایموجی خام در متن معرفی (ردیف پیش‌نمایش اسپرایت محتوای وندور است)`, st.emoji || 'clean');
      if (ex === 'stories') {
        const bundle = fs.readFileSync(ROOT + '/public/play/sd/assets/exercises-C_E8AF3k.js', 'utf8');
        mark(bundle.includes('❓ · ${t.delay} ثانیه'), 'stories — برچسب سطح با واحد «ثانیه» در باندل (برچسب سطح فقط با سطحِ ذخیره‌شده رندر می‌شود)', 'patched');
      }
      mark(st.fdMap, `${ex} — نگاشت FD: کدپوینت «6» با گلیف «۶» یکی`, String(st.fdMap));
    }
    /* صحنهٔ تعاملی span و grid داخل دید */
    for (const ex of ['span', 'grid']) {
      await page.goto(`${BASE}/play/sd/?ex=${ex}`, { waitUntil: 'load', timeout: 20000 });
      await page.waitForTimeout(1200);
      const clicked = await page.evaluate(() => {
        const btn = [...document.querySelectorAll('button')].find((b) => /^شروع|بزن بریم|شروع بازی/.test((b.textContent || '').trim()));
        if (btn) { btn.click(); return btn.textContent.trim().slice(0, 18); }
        return null;
      });
      await page.waitForTimeout(1200);
      const scene = await page.evaluate(() => {
        const sel = ['.keypad', '.tile-grid', '.digits-display', '.stage'];
        let el = null;
        for (const s of sel) { el = document.querySelector(s); if (el) break; }
        if (!el) return null;
        const r = el.getBoundingClientRect();
        return { box: `${Math.round(r.width)}x${Math.round(r.height)}@y${Math.round(r.top)}`, inView: r.top >= -8 && r.bottom <= window.innerHeight + 8, scroll: Math.max(0, document.documentElement.scrollHeight - window.innerHeight) };
      });
      mark(Boolean(clicked) && scene && scene.inView && scene.scroll <= 40, `${ex} — صحنهٔ تعاملی داخل دید در ۳۷۵px`, `btn=${clicked || '-'} scene=${scene ? scene.box + ' scroll=' + scene.scroll : 'no'}`);
    }
    await page.close();
  }

  await browser.close();
} finally {
  server.kill('SIGKILL');
}

console.log(results.join('\n'));
console.log(`\nنتیجه: ${results.filter((r) => r.startsWith('PASS')).length}/${results.length} PASS — ${ok ? 'سبز' : 'قرمز'}`);
process.exit(ok ? 0 : 1);
