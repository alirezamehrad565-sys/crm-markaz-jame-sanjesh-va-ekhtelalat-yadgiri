#!/usr/bin/env node
/*
  qa-browser-wave173-spatial-reading.mjs — اثبات مرورگری دسته‌های «تجسم فضایی» و
  «زبان و روانی کلامی» (موج ۱.۲۷.۱۷۳) — هفت تمرین وندور، پذیرش‌ها:
    ۱) هفت ریدایرکت /arcade/sd-<id>-fa/ → معرفی فارسی تمرین؛ صفر خطای کنسول واقعی.
    ۲) اثبات رفتاری پچ‌های بایتی در کارت معرفی: «مثال: » سه تمرین تجسم فضایی (F-A11..13)،
       «قو ✓» دموی تانگرام (F-A5)، «نوار خرگوش با سرعت هدف» (F-B6) و نبودِ ایموجی‌های
       پچ‌شدهٔ رابط (U+1F9A2/U+1F407/U+2728/U+26A0/U+23F1/U+1F4CD/U+2797) در متن معرفی.
    ۳) F-B1 (مهم) — «حروف درهم»: ردیف کاشی/خانه/دکمه‌ها direction:rtl می‌گیرند تا نخستین
       حرفِ واژهٔ فارسی راست بیفتد؛ کاشی‌ها حروف فارسی دارند.
    ۴) F-B2/F-A17 — جبران فونت: anagram-tile/slot، reading-text، matrix-status،
       matrix-confirm و tangram-badge اندازهٔ وندور ÷۰٫۹ می‌گیرند.
    ۵) F-A18/F-B3 — اهداف لمسی ≥۴۴px: nonogram-tool-btn، tangram-control-btn، anagram-tile.
    ۶) F-A19 — سل نونوگرام ۷×۷ برابر ۳۸px (CSS روی عنصر هم‌کلاس سنجیده می‌شود).
    ۷) اثبات بایتی بیست پچ + دو مدخل اطلس از طریق fetch همان‌مبدأ باندل‌های سرو‌شده.
  اجرا: node scripts/qa-browser-wave173-spatial-reading.mjs
*/
import { spawn } from 'node:child_process';
import { chromium } from 'playwright';

const ROOT = '/home/z/my-project/repo';
const PORT = 8917;
const BASE = `http://127.0.0.1:${PORT}`;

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

const NOISY_CONSOLE = /net::|Failed to load resource|favicon|api\/stats|404|THREE.WebGLRenderer|ERR_/;
const BAD_RAW = /[\u23F1\u2797\u2728\u26A0\u{1F4CD}\u{1F9A2}\u{1F407}]/u;

  /* آستانه‌های فونت — پایهٔ ۱rem = ۱۴٫۴px زیر html{font-size:90%}؛ مقدار جبران‌شده = مقدار وندور ÷ ۰٫۹ در همان پایه */
  const fsz = (page, sel) => page.evaluate((s) => {
    const el = document.querySelector(s);
    if (!el) return null;
    return parseFloat(getComputedStyle(el).fontSize);
  }, sel);
const dirOf = (page, sel) => page.evaluate((s) => {
  const el = document.querySelector(s);
  if (!el) return null;
  return getComputedStyle(el).direction;
}, sel);
const minH = (page, sel) => page.evaluate((s) => {
  const el = document.querySelector(s);
  if (!el) return null;
  return parseFloat(getComputedStyle(el).minHeight);
}, sel);
const minW = (page, sel) => page.evaluate((s) => {
  const el = document.querySelector(s);
  if (!el) return null;
  return parseFloat(getComputedStyle(el).minWidth);
}, sel);

/* شروع تمرین از کارت معرفی — دکمهٔ primary پس از پنهان‌سازی جریان آزمایشی */
const startExercise = async (page) => {
  await page.evaluate(() => {
    const card = document.querySelector('.card.intro');
    const btns = card ? [...card.querySelectorAll('button')] : [];
    const visible = btns.filter((b) => b.offsetParent !== null);
    const primary = visible.find((b) => b.classList.contains('primary')) || visible[0];
    if (primary) primary.click();
  });
};

try {
  const browser = await launch();
  const errors = [];
  const notFound = [];
  const watch = (page) => {
    page.on('pageerror', (e) => { if (!NOISY_CONSOLE.test(e.message || '')) errors.push((e.message || '').slice(0, 110)); });
    page.on('console', (m) => { if (m.type() === 'error' && !NOISY_CONSOLE.test(m.text() || '')) errors.push((m.text() || '').slice(0, 110)); });
    page.on('response', (r) => { if (r.status() === 404 && !/favicon|sw\.js|api\/stats/.test(r.url())) notFound.push(r.url().replace(BASE, '')); });
  };

  /* ---------- ۱) اثبات بایتی باندل‌های سرو‌شده ---------- */
  {
    const page = await browser.newPage({ viewport: { width: 375, height: 667 }, locale: 'fa' });
    watch(page);
    await page.goto(`${BASE}/play/sd/?ex=matrix&locale=fa`, { waitUntil: 'domcontentloaded', timeout: 20000 });
    const proofs = await page.evaluate(async () => {
      const ex = await (await fetch('/play/sd/assets/exercises-C_E8AF3k.js')).text();
      const fa = await (await fetch('/play/sd/assets/fa-D51iDAK0.js')).text();
      const ui = await (await fetch('/play/sd/assets/sd-fa-ui.js')).text();
      const css = await (await fetch('/play/sd/assets/sd-fa-font.css')).text();
      return {
        a1_new: ex.includes('${zs(e)} خانه · ${Vs(e)}×${Vs(e)}'),
        a1_old: ex.includes('\u{1F537} · ${Vs(e)}×${Vs(e)}'),
        a2_new: ex.includes('i.textContent=M(`ex.matrix.toRemember`,{n:h})'),
        a2_old: ex.includes('`\u{1F537} ${M(`ex.matrix.toRemember`'),
        a3_new: ex.includes('i.textContent=M(`ex.matrix.noRot`)'),
        a3_old: ex.includes('`\u{1F4CD} ${M(`ex.matrix.noRot`)}`'),
        a4_new: fa.includes('"ex.tangram.solved":`آفرین! {name} کامل شد!`'),
        a4_old: fa.includes('"ex.tangram.solved":`\u{2728} {name}'),
        a5_new: ex.includes('J(`قو ✓`)'),
        a5_old: ex.includes('J(`\u{1F9A2} \u{2728}`)'),
        a6_old: ex.includes('\u{26A0}\u{FE0F} `+M(`ex.tangram.decoyWarning`)'),
        a7_old: ex.includes('\u{23F1} ${M(`common.timeout`)} · ${M(m.name)}'),
        a8_old: ex.includes('\u{23F1} ${M(`common.timeout`)} · ${M(f.name)}'),
        a9_old: ex.includes('\u{23F1}\u{FE0F}`,te.textContent'),
        a10_old: ex.includes('\u{23F1}\u{FE0F}`,t=B'),
        a11_new: fa.includes('"ex.matrix.example":`مثال: الگو را به خاطر بسپار'),
        a12_new: fa.includes('"ex.nonogram.example":`مثال: با عددهای ردیف و ستون'),
        a13_new: fa.includes('"ex.tangram.example":`مثال: سایه‌نمای توپُر را بررسی کنید'),
        a14_new: ex.includes('name:`ex.tangram.puzzle.ferrisWheel`,icon:`\u{1F3A1}`,level:6'),
        a14_old: ex.includes('name:`ex.tangram.puzzle.windmill`,icon:`\u{1F3A1}`'),
        a15_new: fa.includes('"ex.tangram.puzzle.ferrisWheel":`چرخ‌وفلک`'),
        b6_new: fa.includes('نوار خرگوش با سرعت هدف'),
        b6_old: fa.includes('نوار \u{1F407} با سرعت هدف'),
        b7_new: fa.includes('از خرگوش جلو زدید!'),
        b7_old: fa.includes('\u{1F407} جلو زدید!'),
        b8_new: fa.includes('دانهٔ کوارتز هم‌اندازه، با بسامدی یکسان به هم می‌خورند'),
        b9_new: fa.includes('از سکویاهای غول‌پیکر در برابر آتش‌سوزی محافظت می‌کند'),
        b10_new: fa.includes('از تنه در برابر گرمای شدید آتش‌سوزی‌های گاه‌به‌گاه جنگل محافظت می‌کند'),
        b4_atlas: ui.includes(`'\\u{23F1}':`),
        b5_atlas: ui.includes(`'\\u{2797}':`),
        fb1_css: css.includes('html[dir="rtl"] .stage .anagram-slots'),
        fa19_css: css.includes('html .nonogram-board.size-7 { --nono-cell-size: 38px; }')
      };
    });
    const checks = [
      ['a1_new', 'F-A1 برچسب سطح «خانه»'], ['!a1_old', 'F-A1 ایموجی لوزی حذف'],
      ['a2_new', 'F-A2 بَج یادسپاری'], ['!a2_old', 'F-A2 ایموجی بَج حذف'],
      ['a3_new', 'F-A3 بَج بدون چرخش'], ['!a3_old', 'F-A3 پین تزئینی حذف'],
      ['a4_new', 'F-A4 بنر حل «آفرین!»'], ['!a4_old', 'F-A4 U+2728 حذف'],
      ['a5_new', 'F-A5 دمو «قو ✓»'], ['!a5_old', 'F-A5 دموی کهن حذف'],
      ['!a6_old', 'F-A6 بَج فریبنده بی‌ایموجی'],
      ['!a7_old', 'F-A7 بنر زمان‌تمام تانگرام'], ['!a8_old', 'F-A8 بنر زمان‌تمام نونوگرام'],
      ['!a9_old', 'F-A9 رتبهٔ معمولی بَج تایمر'], ['!a10_old', 'F-A10 رتبهٔ معمولی بنر حل'],
      ['a11_new', 'F-A11 مثال ماتریس'], ['a12_new', 'F-A12 مثال نونوگرام'], ['a13_new', 'F-A13 مثال تانگرام'],
      ['a14_new', 'F-A14 کلید چرخ‌وفلک'], ['!a14_old', 'F-A14 کلید اشتراکی l6 حذف'], ['a15_new', 'F-A15 نام فارسی چرخ‌وفلک'],
      ['b6_new', 'F-B6 نوار خرگوش'], ['!b6_old', 'F-B6 ایموجی حذف'],
      ['b7_new', 'F-B7 بازخورد جلو زدن'], ['!b7_old', 'F-B7 ایموجی حذف'],
      ['b8_new', 'F-B8 نگارش کوارتز'], ['b9_new', 'F-B9 دستور سکویا (پرسش)'], ['b10_new', 'F-B10 دستور سکویا (نثر)'],
      ['b4_atlas', 'F-B4 مدخل اطلس U+23F1'], ['b5_atlas', 'F-B5 مدخل اطلس U+2797'],
      ['fb1_css', 'F-B1 قاعدهٔ جهت حروف درهم'], ['fa19_css', 'F-A19 سل ۳۸px نونوگرام']
    ];
    for (const [key, label] of checks) {
      const want = key.startsWith('!') ? false : true;
      const k = key.replace(/^!/, '');
      mark(proofs[k] === want, label, `${k}=${proofs[k]}`);
    }
    await page.close();
  }

  /* ---------- ۲) هفت تمرین: ریدایرکت + معرفی + رفتار ---------- */
  const games = [
    { id: 'matrix', name: 'ماتریس فضایی', introProbe: 'مثال: الگو را به خاطر بسپار', start: true },
    { id: 'nonogram', name: 'نونوگرام', introProbe: 'مثال: با عددهای ردیف و ستون', start: true },
    { id: 'rotate', name: 'چرخش‌ها', introProbe: 'اگر با چرخاندن شکل سمت راست', start: false },
    { id: 'tangram', name: 'تانگرام', introProbe: 'مثال: سایه‌نمای توپُر را بررسی کنید', start: true, probe2: 'قو ✓' },
    { id: 'anagrams', name: 'حروف درهم', introProbe: 'حروف', start: true },
    { id: 'fluency', name: 'شکار واژه', introProbe: 'پیش از تمام شدن وقت پاسخ دهید', start: false },
    { id: 'reading', name: 'تندخوانی', introProbe: 'نوار خرگوش با سرعت هدف', start: true }
  ];

  for (const g of games) {
    const page = await browser.newPage({ viewport: { width: 375, height: 667 }, locale: 'fa' });
    watch(page);
    try {
      await page.goto(`${BASE}/arcade/sd-${g.id}-fa/`, { waitUntil: 'domcontentloaded', timeout: 20000 });
      await page.waitForSelector('.card.intro', { state: 'visible', timeout: 25000 });
      const url = page.url();
      mark(url.includes(`/play/sd/`) && url.includes(`ex=${g.id}`), `ریدایرکت ${g.id}`, url.slice(0, 120));
      const introText = await page.evaluate(() => document.querySelector('.card.intro').innerText);
      mark(introText.includes(g.name), `معرفی ${g.id}: نام فارسی`, g.name);
      mark(introText.includes(g.introProbe), `معرفی ${g.id}: پویهٔ پچ`, g.introProbe.slice(0, 40));
      if (g.probe2) mark(introText.includes(g.probe2), `معرفی ${g.id}: دموی پچ‌شده`, g.probe2);
      const raw = introText.match(BAD_RAW);
      mark(!raw, `معرفی ${g.id}: بی‌ایموجی خام رابط`, raw ? JSON.stringify([...new Set(raw)]) : 'پاک');
      if (!g.start) { await page.close(); continue; }

      await startExercise(page);
      if (g.id === 'anagrams') {
        await page.waitForSelector('.anagram-tiles .anagram-tile, .anagram-tiles button, .anagram-tiles span', { timeout: 15000 }).catch(() => {});
        const d = await dirOf(page, '.anagram-tiles');
        mark(d === 'rtl', 'F-B1 جهت ردیف کاشی‌ها rtl', String(d));
        const d2 = await dirOf(page, '.anagram-slots');
        mark(d2 === 'rtl', 'F-B1 جهت خانه‌ها rtl', String(d2));
        const fs = await fsz(page, '.anagram-tile');
        mark(fs !== null && fs >= 19.0, 'F-B2 فونت کاشی جبران‌شده (۱٫۳۳۳rem=۱۹٫۲px)', String(fs));
        const mw = await minW(page, '.anagram-tile');
        mark(mw !== null && mw >= 44, 'F-B3 عرض لمسی کاشی ≥۴۴px', String(mw));
        const letters = await page.evaluate(() => {
          const t = document.querySelector('.anagram-tiles');
          return t ? /[\u0600-\u06FF]/.test(t.innerText) : false;
        });
        mark(letters, 'حروف درهم: کاشی‌های فارسی', String(letters));
      } else if (g.id === 'reading') {
        await page.waitForSelector('.reading-text, .reading-passage, .stage p', { timeout: 15000 }).catch(() => {});
        const fs = await fsz(page, '.reading-text');
        mark(fs !== null && fs >= 19.9, 'F-B2 فونت متن تندخوانی جبران‌شده (۱٫۳۸۹rem=۲۰٫۰px)', String(fs));
        const persian = await page.evaluate(() => {
          const el = document.querySelector('.reading-text') || document.querySelector('.stage');
          return el ? /[\u0600-\u06FF]/.test(el.innerText) : false;
        });
        mark(persian, 'تندخوانی: متن فارسی', String(persian));
      } else if (g.id === 'matrix') {
        await page.waitForSelector('.matrix-confirm', { timeout: 20000 }).catch(() => {});
        const fs = await fsz(page, '.matrix-confirm');
        mark(fs !== null && fs >= 16.5, 'F-A17 فونت دکمهٔ تأیید ماتریس (۱٫۱۶۷rem=۱۶٫۸px)', String(fs));
        const hasCells = await page.evaluate(() => !!document.querySelector('.matrix-cell'));
        mark(hasCells, 'ماتریس: سلول‌های محرک رندر شدند', String(hasCells));
      } else if (g.id === 'nonogram') {
        await page.waitForSelector('.nonogram-board', { timeout: 15000 }).catch(() => {});
        const mh = await minH(page, '.nonogram-tool-btn');
        mark(mh !== null && mh >= 44, 'F-A18 دکمهٔ ابزار نونوگرام ≥۴۴px', String(mh));
        const fs = await fsz(page, '.nonogram-tool-btn');
        mark(fs !== null && fs >= 15.0, 'F-A17 فونت ابزار نونوگرام (۱٫۰۵۶rem=۱۵٫۲px)', String(fs));
        const board = await page.evaluate(() => {
          const el = document.querySelector('.nonogram-board');
          if (!el) return null;
          el.classList.add('size-7');
          return getComputedStyle(el).getPropertyValue('--nono-cell-size').trim();
        });
        mark(board === '38px', 'F-A19 سل ۷×۷ برابر ۳۸px', board);
      } else if (g.id === 'tangram') {
        await page.waitForSelector('.tangram-board, .tangram-stage, .tangram-piece', { timeout: 15000 }).catch(() => {});
        const mh = await minH(page, '.tangram-control-btn');
        mark(mh !== null && mh >= 44, 'F-A18 دکمهٔ کنترل تانگرام ≥۴۴px', String(mh));
        const fs = await fsz(page, '.tangram-badge');
        mark(fs !== null && fs >= 14.5, 'F-A17 فونت بَج تانگرام (۱٫۰۲۲rem=۱۴٫۷px)', String(fs));
      }
    } catch (e) {
      mark(false, `جریان ${g.id}`, (e.message || '').slice(0, 140));
    }
    await page.close();
  }

  mark(errors.length === 0, 'صفر خطای کنسول واقعی در همهٔ ناوبری‌ها', errors.slice(0, 3).join(' | '));
  mark(notFound.length === 0, 'صفر دارایی ۴۰۴ در همهٔ ناوبری‌ها', notFound.slice(0, 4).join(' | '));
  await browser.close();
} catch (e) {
  mark(false, 'راه‌اندازی مرورگر/سرور', (e.message || '').slice(0, 200));
} finally {
  server.kill();
}

for (const r of results) console.log(r);
console.log(`\nمجموع: ${results.filter((r) => r.startsWith('PASS')).length} PASS / ${results.filter((r) => r.startsWith('FAIL')).length} FAIL`);
process.exit(ok ? 0 : 1);
