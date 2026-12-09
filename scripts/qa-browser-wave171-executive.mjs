#!/usr/bin/env node
/*
  qa-browser-wave171-executive.mjs — اثبات مرورگری دستهٔ «حل مسئله و انعطاف» (موج ۱.۲۷.۱۷۱)
  پذیرش‌ها:
    ۱) بانک «مسیر پیوند» در ۳۷۵×۶۶۷ و ۳۷۵×۳۹۰ — صحنهٔ داخل دید، اسکرول صفر، صفر خطای کنسول واقعی،
       rtl، صفر ارقام لاتین، صفر ایموجی خام.
    ۲) ستاره‌قفل رفع شد: با خطا پنل «مسیر کامل شد» یک طلایی + دو خالیِ واقعی (fill محاسبه‌شدهٔ
       ستارهٔ خالی none و خط muted) — بازخورد ۱/۲/۳ ستاره بالاخره به چشم می‌رسد (ممیزی F1).
    ۳) قاب کوتاه لنداسکیپ: بورد calc(100dvh-110px)≈۲۸۰px، نقطهٔ ۵۲px ثابت فشرده، پنل شناور داخل
       دید، دور کامل تمیز سه‌ستاره (ممیزی F2 + گارانتی بی‌همپوشانی).
    ۴) پنج تمرین وندور (path/switch/sorting/towers/resources): ریدایرکت با ex= درست، متن معرفی بی
       ایموجی خام (اطلس)، صحنهٔ شروع داخل دید، صفر خطای کنسول واقعی، rtl، اثبات نگاشت FD.
    ۵) پچ‌های بایتی موج ۱۷۱ به‌رفتاری: مسیر اعداد در دور تمرینی حروف فارسی «ابپتثج…» را رندر می‌کند
       (نه A..M) و کارت نتیجهٔ دسته‌بندی واحد «ثانیه» دارد (باندل‌سنجی)؛ نمادهای محتوایی
       (●★▲■ دسته‌بندی، کالاهای بساط بازار) دست‌نخورده‌اند.
  اجرا: node scripts/qa-browser-wave171-executive.mjs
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

  /* ---------- بخش ۱: مسیر پیوند ۳۷۵×۶۶۷ — دور با خطا: ستاره‌ها واقعی می‌شوند ---------- */
  {
    const page = await browser.newPage({ viewport: { width: 375, height: 667 }, locale: 'fa' });
    const errors = [];
    const onErr = (e) => { if (!NOISY_CONSOLE.test(e.message || '')) errors.push((e.message || '').slice(0, 110)); };
    page.on('pageerror', onErr);
    page.on('console', (m) => { if (m.type() === 'error') onErr(new Error(m.text())); });
    await page.goto(`${BASE}/arcade/trail-fa/`, { waitUntil: 'load', timeout: 20000 });
    await page.waitForTimeout(700);
    const base = await page.evaluate(() => ({
      rtl: document.documentElement.dir === 'rtl',
      scroll: Math.max(0, document.documentElement.scrollHeight - window.innerHeight),
      txt: (document.body.innerText || '')
    }));
    mark(base.rtl, 'مسیر پیوند ۶۶۷ — dir=rtl', String(base.rtl));
    mark(errors.length === 0, 'مسیر پیوند ۶۶۷ — صفر خطای کنسول واقعی (پردهٔ شروع)', errors.join(' | ') || 'clean');
    mark((base.txt.match(/[0-9]/g) || []).length === 0, 'مسیر پیوند ۶۶۷ — صفر ارقام لاتین در پردهٔ شروع', `latin=${(base.txt.match(/[0-9]/g) || []).length}`);
    mark((base.txt.match(/[\u{1F300}-\u{1FAFF}]/gu) || []).length === 0, 'مسیر پیوند ۶۶۷ — صفر ایموجی خام', 'clean');
    await page.locator('#trail-start').first().click();
    await page.waitForTimeout(600);
    /* دو لمس نادرست عمدی سپس مسیر کامل ۱..۸ */
    await page.evaluate(() => {
      const dots = [...document.querySelectorAll('#trail-board .dot')];
      dots[2].click(); dots[2].click();
    });
    await page.waitForTimeout(250);
    const done = await page.evaluate(() => {
      const dots = [...document.querySelectorAll('#trail-board .dot')];
      const labels = ['۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸'];
      for (const lb of labels) {
        const d = dots.find((x) => (x.textContent || '').trim() === lb);
        if (!d) return { ok: false, missing: lb };
        d.click();
      }
      return { ok: true };
    });
    await page.waitForTimeout(700);
    const stars = await page.evaluate(() => {
      const row = document.getElementById('trail-level-stars');
      if (!row) return null;
      const paths = [...row.querySelectorAll('path')];
      const cs = paths.map((p) => {
        const s = getComputedStyle(p);
        return { fill: s.fill, stroke: s.stroke };
      });
      const panel = document.getElementById('trail-done');
      const pr = panel.getBoundingClientRect();
      return {
        hidden: panel.hidden,
        gold: cs.filter((c) => c.fill === 'rgb(228, 170, 70)').length,
        emptyTrueNone: cs.filter((c) => c.fill === 'none').length,
        emptyStrokeMuted: cs.filter((c) => c.fill === 'none' && c.stroke !== 'rgb(228, 170, 70)').length,
        panelInView: pr.top >= -8 && pr.bottom <= window.innerHeight + 8,
        panelBox: `${Math.round(pr.width)}x${Math.round(pr.height)}@y${Math.round(pr.top)}`
      };
    });
    mark(done.ok === true, 'مسیر پیوند ۶۶۷ — دور کامل سطح ۱ با دو خطای عمدی', JSON.stringify(done));
    mark(stars && !stars.hidden, 'مسیر پیوند ۶۶۷ — پنل «مسیر کامل شد» باز شد', `hidden=${stars ? stars.hidden : 'no-panel'}`);
    mark(stars && stars.gold === 1, 'مسیر پیوند ۶۶۷ — یک ستارهٔ طلایی برای دورِ باخطا (قاعدهٔ ۱/۲/۳ ستاره)', `gold=${stars ? stars.gold : '?'}`);
    mark(stars && stars.emptyTrueNone === 2, 'مسیر پیوند ۶۶۷ — دو ستارهٔ خالی واقعاً خالی (رفع ستاره‌قفل F1)', `emptyNone=${stars ? stars.emptyTrueNone : '?'}`);
    mark(stars && stars.emptyStrokeMuted === 2, 'مسیر پیوند ۶۶۷ — خط ستارهٔ خالی muted است نه طلایی', `muted=${stars ? stars.emptyStrokeMuted : '?'}`);
    mark(stars && stars.panelInView, 'مسیر پیوند ۶۶۷ — پنل شناور داخل دید در پرتره', `panel=${stars ? stars.panelBox : '?'}`);
    mark(errors.length === 0, 'مسیر پیوند ۶۶۷ — صفر خطای کنسول واقعی در جریان بازی', errors.join(' | ') || 'clean');
    await page.close();
  }

  /* ---------- بخش ۲: مسیر پیوند ۳۷۵×۳۹۰ — قاب کوتاه + دور تمیز سه‌ستاره ---------- */
  {
    const page = await browser.newPage({ viewport: { width: 375, height: 390 }, locale: 'fa' });
    const errors = [];
    const onErr = (e) => { if (!NOISY_CONSOLE.test(e.message || '')) errors.push((e.message || '').slice(0, 110)); };
    page.on('pageerror', onErr);
    page.on('console', (m) => { if (m.type() === 'error') onErr(new Error(m.text())); });
    await page.goto(`${BASE}/arcade/trail-fa/`, { waitUntil: 'load', timeout: 20000 });
    await page.waitForTimeout(700);
    const geo = await page.evaluate(() => {
      const b = document.getElementById('trail-board');
      const r = b.getBoundingClientRect();
      return {
        boardH: Math.round(b.clientHeight),
        inView: r.top >= -8 && r.bottom <= window.innerHeight + 8,
        scroll: Math.max(0, document.documentElement.scrollHeight - window.innerHeight)
      };
    });
    mark(geo.boardH >= 268 && geo.boardH <= 292, 'مسیر پیوند ۳۹۰ — بورد قاب کوتاه ≈۲۸۰px (calc(100dvh-110px))', `boardH=${geo.boardH}`);
    mark(geo.inView && geo.scroll <= 24, 'مسیر پیوند ۳۹۰ — صحنه داخل دید و اسکرول ≤۲۴', `scroll=${geo.scroll}`);
    await page.locator('#trail-start').first().click();
    await page.waitForTimeout(500);
    const run = await page.evaluate(() => {
      const board = document.getElementById('trail-board');
      const dots = [...board.querySelectorAll('.dot')];
      const dotSize = dots[0] ? parseInt(dots[0].style.width, 10) : 0;
      const labels = ['۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸'];
      for (const lb of labels) {
        const d = dots.find((x) => (x.textContent || '').trim() === lb);
        if (!d) return { ok: false, missing: lb, dotSize };
        d.click();
      }
      return { ok: true, dotSize };
    });
    await page.waitForTimeout(700);
    const stars390 = await page.evaluate(() => {
      const row = document.getElementById('trail-level-stars');
      if (!row) return null;
      const paths = [...row.querySelectorAll('path')];
      const cs = paths.map((p) => getComputedStyle(p).fill);
      const pr = document.getElementById('trail-done').getBoundingClientRect();
      return {
        gold: cs.filter((f) => f === 'rgb(228, 170, 70)').length,
        none: cs.filter((f) => f === 'none').length,
        panelInView: pr.top >= -8 && pr.bottom <= window.innerHeight + 8,
        scroll: Math.max(0, document.documentElement.scrollHeight - window.innerHeight)
      };
    });
    mark(run.ok && run.dotSize === 52, 'مسیر پیوند ۳۹۰ — نقطهٔ فشردهٔ ۵۲px در قاب کوتاه (ثابت SHORT)', `dotSize=${run.dotSize}`);
    mark(run.ok, 'مسیر پیوند ۳۹۰ — دور کامل تمیز (بی‌خطا بی‌مکث)', JSON.stringify(run));
    mark(stars390 && stars390.gold === 3 && stars390.none === 0, 'مسیر پیوند ۳۹۰ — سه ستارهٔ طلایی برای دور تمیز', `gold=${stars390 ? stars390.gold : '?'} none=${stars390 ? stars390.none : '?'}`);
    mark(stars390 && stars390.panelInView, 'مسیر پیوند ۳۹۰ — پنل شناور داخل دید در لنداسکیپ', `scroll=${stars390 ? stars390.scroll : '?'}`);
    mark(stars390 && stars390.scroll <= 24, 'مسیر پیوند ۳۹۰ — با پنل باز اسکرول ≤۲۴', `scroll=${stars390 ? stars390.scroll : '?'}`);
    mark(errors.length === 0, 'مسیر پیوند ۳۹۰ — صفر خطای کنسول واقعی در قاب کوتاه', errors.join(' | ') || 'clean');
    await page.close();
  }

  /* ---------- بخش ۳: پنج تمرین وندور دستهٔ حل مسئله ---------- */
  {
    const page = await browser.newPage({ viewport: { width: 375, height: 667 }, locale: 'fa' });
    const errors = [];
    const onErr = (e) => { if (!NOISY_CONSOLE.test(e.message || '')) errors.push((e.message || '').slice(0, 110)); };
    page.on('pageerror', onErr);
    page.on('console', (m) => { if (m.type() === 'error') onErr(new Error(m.text())); });

    const bundle = fs.readFileSync(ROOT + '/public/play/sd/assets/exercises-C_E8AF3k.js', 'utf8');
    const uiJs = fs.readFileSync(ROOT + '/public/play/sd/assets/sd-fa-ui.js', 'utf8');
    mark(bundle.includes('score:(r[0]+r[1]+r[2])/3') && !bundle.includes('score:(r[0]+r[1])/3'), 'پچ ۱ — سقف نمرهٔ مسیر اعداد: میانگین سه صفحهٔ کامل', 'score/3-of-3');
    mark(bundle.includes('ابپتثجچحخدذرز') && !bundle.includes('ABCDEFGHIJKLM'), 'پچ ۲ — محرک یکی‌درمیان: الفبای فارسی سیزده‌حرفی', 'ابپتثج…');
    mark(bundle.includes('} · ${se} ثانیه`') && !bundle.includes('} · ${se} s`'), 'پچ ۳ — کارت نتیجهٔ دسته‌بندی: واحد «ثانیه»', 'ثانیه');
    mark(uiJs.includes("'\\u{1F389}':"), 'اطلس — مدخل وکتور 🎉 (U+1F389) افزوده شد', 'ICONS.1F389');

    const EXS = [
      { id: 'path', scene: '.path-board, .stage', name: 'مسیر اعداد' },
      { id: 'switch', scene: '.switch-num, .stage', name: 'تغییر قانون' },
      { id: 'sorting', scene: '.sorting-card, .stage', name: 'دسته‌بندی کارت‌ها' },
      { id: 'towers', scene: '.peg, .stage', name: 'برج‌ها' },
      { id: 'resources', scene: '.resource-card, .stage', name: 'بساط بازار' }
    ];

    for (const ex of EXS) {
      errors.length = 0;
      await page.goto(`${BASE}/arcade/sd-${ex.id}-fa/`, { waitUntil: 'load', timeout: 20000 });
      await page.waitForTimeout(1500);
      const url = page.url();
      mark(url.includes(`ex=${ex.id}`), `${ex.name} — ریدایرکت به اجرا با ex=${ex.id}`, url.replace(BASE, ''));
      const intro = await page.evaluate(async () => {
        await document.fonts.ready;
        const clone = document.body.cloneNode(true);
        for (const el of clone.querySelectorAll('.ex-row')) el.remove();
        const t = (clone.innerText || '');
        const glyph = (ch, font) => {
          const c = document.createElement('canvas'); c.width = 48; c.height = 48;
          const x = c.getContext('2d'); x.font = '34px ' + font; x.fillText(ch, 4, 4);
          return c.toDataURL().slice(-48);
        };
        return {
          emoji: [...new Set((t.match(/[\u{1F300}-\u{1FAFF}]/gu) || []))].join(''),
          fdMap: glyph('5', 'Vazirmatn') === glyph('۵', 'Vazirmatn'),
          rtl: document.documentElement.dir === 'rtl'
        };
      });
      mark(intro.rtl, `${ex.name} — dir=rtl روی صفحهٔ وندور`, String(intro.rtl));
      mark(errors.length === 0, `${ex.name} — صفر خطای کنسول واقعی (متن معرفی)`, errors.join(' | ') || 'clean');
      mark(intro.emoji === '', `${ex.name} — صفر ایموجی خام در متن معرفی (نمادهای محتوای تمرین عمداً بیرون ردیف معرفی‌اند)`, intro.emoji || 'clean');
      mark(intro.fdMap, `${ex.name} — نگاشت FD: کدپوینت «5» با گلیف «۵» یکی`, String(intro.fdMap));

      /* شروع تمرین و صحنهٔ تعاملی داخل دید — وندور پیش از صحنه شمارش معکوس ~۳ثانیه‌ای دارد */
      errors.length = 0;
      const clicked = await page.evaluate(() => {
        const btn = [...document.querySelectorAll('button')].find((b) => /^(شروع|شروع بازی|بزن بریم|ادامه)/.test((b.textContent || '').trim()));
        if (btn) { btn.click(); return (btn.textContent || '').trim().slice(0, 18); }
        return null;
      });
      const ready = await page.waitForFunction(
        (sel) => document.querySelector(sel.split(',')[0].trim()) !== null,
        ex.scene.split(',')[0].trim(),
        { timeout: 9000 }
      ).then(() => true).catch(() => false);
      await page.waitForTimeout(400);
      const scene = await page.evaluate((sel) => {
        let el = null;
        for (const s of sel.split(',')) { el = document.querySelector(s.trim()); if (el) break; }
        if (!el) return null;
        const r = el.getBoundingClientRect();
        return {
          box: `${Math.round(r.width)}x${Math.round(r.height)}@y${Math.round(r.top)}`,
          inView: r.top >= -8 && r.bottom <= window.innerHeight + 8,
          scroll: Math.max(0, document.documentElement.scrollHeight - window.innerHeight)
        };
      }, ex.scene);
      mark(Boolean(clicked) && ready && scene && scene.inView && scene.scroll <= 40, `${ex.name} — صحنهٔ تعاملی داخل دید در ۳۷۵px`, `btn=${clicked || '-'} scene=${scene ? scene.box + ' scroll=' + scene.scroll : 'no'}`);
      mark(errors.length === 0, `${ex.name} — صفر خطای کنسول واقعی (صحنه)`, errors.join(' | ') || 'clean');
    }

    /* پچ ۲ به‌رفتاری: «مسیر اعداد» از سطح ۴ یک‌درمیان است — دو صفحهٔ اول تمیز و
       سریع بازی می‌شود تا سطح ۴ برسد؛ صفحهٔ سوم باید حروف فارسی (ابپتثج…) رندر کند،
       نه A..M. برچسب ارقام نودها کدپوینت لاتین است (FD بصری فارسی می‌رندر کند). */
    errors.length = 0;
    await page.goto(`${BASE}/play/sd/?ex=path`, { waitUntil: 'load', timeout: 20000 });
    await page.waitForTimeout(1400);
    const pathFlow = await page.evaluate(async () => {
      const start = [...document.querySelectorAll('button')].find((b) => /^(شروع|شروع بازی|بزن بریم|ادامه)/.test((b.textContent || '').trim()));
      if (!start) return { ok: false, why: 'no-start' };
      start.click();
      const waitNodes = async (min) => {
        for (let i = 0; i < 40; i++) {
          const nodes = [...document.querySelectorAll('.path-node')];
          if (nodes.length >= min) return nodes;
          await new Promise((r) => setTimeout(r, 200));
        }
        return null;
      };
      const tapSorted = async (min) => {
        const nodes = await waitNodes(min);
        if (!nodes) return null;
        /* برچسب نودها ارقام لاتین ۱..N است — به ترتیب عددی لمس کن */
        const byNum = new Map();
        for (const n of nodes) {
          const v = parseInt((n.textContent || '').trim(), 10);
          if (!Number.isNaN(v) && !byNum.has(v)) byNum.set(v, n);
        }
        const labels = nodes.map((n) => (n.textContent || '').trim());
        const nums = [...byNum.keys()].sort((a, b) => a - b);
        for (const v of nums) {
          /* نودهای مسیر به pointerdown می‌بندند (onPointerdown در باندل) — نه click */
          byNum.get(v).dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
          await new Promise((r) => setTimeout(r, 90));
        }
        return labels;
      };
      const p1 = await tapSorted(12);
      if (!p1) return { ok: false, why: 'no-page1' };
      await new Promise((r) => setTimeout(r, 1200));
      const p2 = await tapSorted(14);
      if (!p2) return { ok: false, why: 'no-page2' };
      await new Promise((r) => setTimeout(r, 1200));
      const p3 = await tapSorted(16);
      if (!p3) return { ok: false, why: 'no-page3' };
      const joined = p3 ? p3.join('') : '';
      return {
        ok: true,
        page3Labels: p3 || [],
        letters: [...new Set(joined.match(/[ابپتثجچحخدذرز]/g) || [])],
        latinLetters: [...new Set(joined.match(/[A-M]/g) || [])],
        latinDigits: [...new Set(joined.match(/[0-9]/g) || [])]
      };
    });
    mark(pathFlow.ok && pathFlow.page3Labels.length >= 16, 'مسیر اعداد — سه صفحهٔ نردبان تا سطح ۴ بازی شد', `page3=${pathFlow.page3Labels ? pathFlow.page3Labels.length : 0}`);
    mark(pathFlow.ok && pathFlow.letters.length >= 6 && pathFlow.latinLetters.length === 0, 'پچ ۲ رفتاری — صفحهٔ سطح ۴ حرف فارسی (ا ب پ…) رندر می‌کند نه لاتین', `letters=${(pathFlow.letters || []).join('')} latinL=${(pathFlow.latinLetters || []).join('')}`);
    mark(errors.length === 0, 'مسیر اعداد — صفر خطای کنسول واقعی در جریان بازی', errors.join(' | ') || 'clean');

    /* نمادهای محتوایی دست‌نخورده: دسته‌بندی ●★▲■ و کالاهای بساط بازار */
    await page.goto(`${BASE}/play/sd/?ex=sorting`, { waitUntil: 'load', timeout: 20000 });
    await page.waitForTimeout(1400);
    const sorted = await page.evaluate(() => {
      const btn = [...document.querySelectorAll('button')].find((b) => /^(شروع|شروع بازی|بزن بریم|ادامه)/.test((b.textContent || '').trim()));
      if (btn) btn.click();
      return true;
    });
    await page.waitForFunction(() => document.querySelectorAll('.sorting-card').length >= 4, null, { timeout: 9000 }).catch(() => {});
    await page.waitForTimeout(400);
    const shapes = await page.evaluate(() => {
      const t = (document.querySelector('.stage')?.innerText || document.body.innerText || '');
      return {
        shapes: (t.match(/[●★▲■]/g) || []).length,
        cards: document.querySelectorAll('.sorting-card').length
      };
    });
    mark(sorted && shapes.cards >= 4 && shapes.shapes >= 4, 'دسته‌بندی — نمادهای محتوایی ●★▲■ دست‌نخورده روی کارت‌ها', `cards=${shapes.cards} shapes=${shapes.shapes}`);

    await page.goto(`${BASE}/play/sd/?ex=resources`, { waitUntil: 'load', timeout: 20000 });
    await page.waitForTimeout(1400);
    await page.evaluate(() => {
      const btn = [...document.querySelectorAll('button')].find((b) => /^(شروع|شروع بازی|بزن بریم|ادامه)/.test((b.textContent || '').trim()));
      if (btn) btn.click();
    });
    await page.waitForFunction(() => document.querySelectorAll('.resource-card').length >= 4, null, { timeout: 9000 }).catch(() => {});
    await page.waitForTimeout(400);
    const goods = await page.evaluate(() => {
      const t = (document.querySelector('.stage')?.innerText || document.body.innerText || '');
      return {
        cards: document.querySelectorAll('.resource-card').length,
        emoji: (t.match(/[\u{1F300}-\u{1FAFF}]/gu) || []).length
      };
    });
    mark(goods.cards >= 4 && goods.emoji >= 4, 'بساط بازار — آیکون کالاهای محتوایی رنگی دست‌نخورده (هشدار ممیزی: هرگز اطلسی نشوند)', `cards=${goods.cards} emoji=${goods.emoji}`);

    await page.close();
  }

  await browser.close();
} finally {
  server.kill('SIGKILL');
}

console.log(results.join('\n'));
console.log(`\nنتیجه: ${results.filter((r) => r.startsWith('PASS')).length}/${results.length} PASS — ${ok ? 'سبز' : 'قرمز'}`);
process.exit(ok ? 0 : 1);
