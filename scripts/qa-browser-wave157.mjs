#!/usr/bin/env node
/*
  qa-browser-wave157.mjs — دور ۲ بازبینی مرورگری موج «فلوی جلسه، اجراگر خانواده و همسان‌سازی کاتالوگ»
  سرور استاتیک روی 8898؛ کروم بی‌سر با ویوپورت موبایل 360px:
  ۱) کاتالوگ در 360px: شمارنده‌های بانک/باشگاه، نبود هرگونه نشان درجهٔ شواهد، سه‌تایی یکسان دکمه‌ها، مودال جزئیات
  ۲) مودال افزودن بلوک اصلی در 360px: بدون بیرون‌زدگی افقی
  ۳) اجرای نشست: مکث آرام میان دو فعالیت بلوک اصلی + مودال خانواده با تک‌لینک اجراگر
  ۴) اجراگر /fam-session با پاکت آزمایشی: مقدمه → اجرا → بعدی → پایان + پاکت خراب
  اجرا: node scripts/qa-browser-wave157.mjs
*/
import { spawn } from 'node:child_process';
import { chromium } from 'playwright';

const ROOT = '/home/z/my-project/repo';
const PORT = 8898;
const BASE = `http://127.0.0.1:${PORT}`;
const OUT = '/tmp/render-qa';

const results = [];
let ok = true;
const mark = (passed, label, evidence) => {
  ok = ok && passed;
  const tag = passed ? 'PASS' : 'FAIL';
  const ev = String(evidence ?? '').replace(/\s+/g, ' ').trim();
  results.push(`${tag} ${label}${ev ? ' :: ' + ev.slice(0, 160) : ''}`);
};

const famEnvelope = (items) => {
  const payload = Buffer.from(JSON.stringify({ v: 1, items }), 'utf8').toString('base64url');
  return `${BASE}/fam-session/?seq=${encodeURIComponent(payload)}`;
};

const server = spawn('python3', ['-m', 'http.server', String(PORT), '--directory', `${ROOT}/public`], { stdio: 'ignore' });
try {
  const browser = await chromium.launch({ headless: true });
  const errors = [];

  const newPage = async (width = 360, height = 780) => {
    const page = await browser.newPage({ viewport: { width, height } });
    page.on('pageerror', (e) => errors.push('pageerror: ' + String(e).slice(0, 120)));
    page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text().slice(0, 120)); });
    await page.route('**/api/**', (route) => {
      const url = route.request().url();
      const json = (obj) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(obj) });
      if (url.includes('/api/me')) return json({ data: { id: 'qa', fullName: 'کارفرما', role: 'manager', email: 'qa@example.com' } });
      if (url.includes('/api/games/packages')) return json({ data: [QA_PKG] });
      if (url.includes('/api/games/goals')) return json({ data: [] });
      return json({ data: [] });
    });
    return page;
  };

  const QA_PKG = {
    id: 'numline1', version: '1.0.0', status: 'published', titleFa: 'عدد و خط',
    kinds: ['numline'], evidenceLevel: 'B',
    body: { package_id: 'numline1', goals: ['numline'], mastery: { threshold: 85, sessions: 2 }, tone_rules: ['no_timer'] }
  };

  const overflowOf = (page) => page.evaluate(() => ({
    sw: document.scrollingElement.scrollWidth,
    cw: document.scrollingElement.clientWidth
  }));

  /* ── ۱) کاتالوگ در موبایل 360 ── */
  const p1 = await newPage();
  await p1.goto(`${BASE}/#/games`, { waitUntil: 'domcontentloaded' });
  await p1.waitForTimeout(3500);
  const cat = await p1.evaluate(() => {
    const cards = [...document.querySelectorAll('[data-sd-ex]')];
    const detailAria = [...document.querySelectorAll('button[aria-label^="جزئیات"]')].length;
    const tierNodes = [...document.querySelectorAll('[class*="gmk-sd-tier"], .gmk-sd-chip, .gmk-sd__legend')].length;
    const dots = [...document.querySelectorAll('.row-menu__btn')].length;
    const detailBtns = [...document.querySelectorAll('button')].filter((b) => b.textContent.trim() === 'جزئیات').length;
    const counters = [...document.querySelectorAll('[data-count], [data-sd-count]')].map((c) => c.textContent.trim());
    const clubDesc = [...document.querySelectorAll('.gmk-card__desc')].map((d) => d.textContent).join(' ');
    return { sdCount: cards.length, detailAria, tierNodes, dots, detailBtns, counters, clubDesc };
  });
  mark(cat.sdCount === 40, 'باشگاه ۴۰ کارت در مرورگر', `sd=${cat.sdCount}`);
  mark(cat.detailAria >= 49, 'دکمهٔ جزئیات روی همهٔ کارت‌ها (۴۰ باشگاه + ۸ مستقل + ۱ بسته)', `aria=${cat.detailAria}`);
  mark(cat.tierNodes === 0, 'صفر گره درجهٔ شواهد (A/B/C حذف)', `nodes=${cat.tierNodes}`);
  mark(cat.dots === 0, 'صفر دکمهٔ سه‌نقطه در کاتالوگ', `dots=${cat.dots}`);
  mark(cat.detailBtns >= 40, 'دکمهٔ «جزئیات» روی همهٔ کارت‌ها', `details=${cat.detailBtns}`);
  mark(cat.clubDesc.includes('۴۰ تمرین') && !cat.clubDesc.includes('درجهٔ شواهد'), 'متن معرفی باشگاه با شمارش مشتق و بدون درجهٔ شواهد', cat.clubDesc.slice(0, 80));
  mark(cat.counters.some((c) => c.includes('تمرین باشگاه')) && cat.counters.some((c) => c.includes('تمرین بانک')) && !cat.counters.some((c) => c.trim() === '۱۵ تمرین'), 'شمارنده‌ها با برچسب دامنه', cat.counters.join(' | '));
  const ov1 = await overflowOf(p1);
  mark(ov1.sw <= ov1.cw + 1, 'کاتالوگ در 360px بدون بیرون‌زدگی افقی', `sw=${ov1.sw} cw=${ov1.cw}`);
  /* مودال جزئیات یک تمرین باشگاه */
  await p1.evaluate(() => { [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'جزئیات')?.click(); });
  await p1.waitForTimeout(600);
  const modalVisible = await p1.evaluate(() => Boolean(document.querySelector('.modal-overlay .modal')));
  const modalText = await p1.evaluate(() => (document.querySelector('.modal')?.textContent ?? '').slice(0, 200));
  mark(modalVisible && modalText.includes('گروه علمی'), 'مودال جزئیات باشگاه باز می‌شود', modalText.slice(0, 90));
  await p1.screenshot({ path: `${OUT}/qa1-catalog-modal-360.png`, fullPage: false });
  await p1.evaluate(() => { [...document.querySelectorAll('.modal button')].find((b) => b.textContent.includes('بستن'))?.click(); });
  await p1.close();

  /* ── ۲) مودال افزودن بلوک اصلی در موبایل 360 ── */
  const p2 = await newPage();
  await p2.addInitScript(() => {
    sessionStorage.setItem('gmk_session_draft', JSON.stringify([
      { slot: 'warmup', type: 'arcade', ref: 'alertness-fa' }
    ]));
  });
  await p2.goto(`${BASE}/#/games?session=1&child=c1`, { waitUntil: 'domcontentloaded' });
  await p2.waitForTimeout(3500);
  const slotsView = await p2.evaluate(() => document.body.textContent.includes('بلوک اصلی'));
  mark(slotsView, 'نمای اسلات‌ها با پیش‌پُر باز می‌شود', 'draft=1');
  const addBtns = await p2.evaluate(() => [...document.querySelectorAll('button')].filter((b) => b.textContent.includes('افزودن')).length);
  mark(addBtns >= 2, 'دکمهٔ افزودن روی هر اسلات', `add=${addBtns}`);
  await p2.evaluate(() => {
    const blocks = [...document.querySelectorAll('.gmk-sess__slot, section, div')].filter((d) => d.textContent.includes('بلوک اصلی') && d.querySelector('button'));
    const btn = [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'افزودن' || b.textContent.trim().startsWith('افزودن'));
    btn?.click();
  });
  await p2.waitForTimeout(700);
  const addModalOpen = await p2.evaluate(() => Boolean(document.querySelector('.modal-overlay .modal')));
  const pickRows = await p2.evaluate(() => [...document.querySelectorAll('.gmk-sess__pickrow')].length);
  mark(addModalOpen && pickRows > 0, 'مودال افزودن با فهرست فعالیت‌ها باز است', `rows=${pickRows}`);
  const ov2 = await overflowOf(p2);
  mark(ov2.sw <= ov2.cw + 1, 'مودال افزودن در 360px بدون بیرون‌زدگی افقی', `sw=${ov2.sw} cw=${ov2.cw}`);
  const rowWrap = await p2.evaluate(() => {
    const row = document.querySelector('.gmk-sess__pickrow');
    return row ? getComputedStyle(row).flexWrap : 'none-found';
  });
  mark(rowWrap === 'wrap', 'ردیف‌های فهرست در موبایل wrap می‌شوند', rowWrap);
  const titleWidth = await p2.evaluate(() => {
    const b = document.querySelector('.gmk-sess__pickrow > b');
    return b ? b.clientWidth : 0;
  });
  mark(titleWidth >= 200, 'عنوان فعالیت در موبایل یک‌خط کامل می‌گیرد (بدون فشردگی حرف‌به‌حرف)', `w=${titleWidth}`);
  await p2.screenshot({ path: `${OUT}/qa2-add-modal-360.png`, fullPage: false });
  await p2.close();

  /* ── ۳) اجرای نشست: مکث آرام + تک‌لینک خانواده ── */
  const p3 = await newPage();
  await p3.goto(`${BASE}/#/games`, { waitUntil: 'domcontentloaded' });
  await p3.waitForTimeout(2500);
  const seq = [
    { url: '/arcade/alertness-fa/?bridge=QATOK&ai=0', ref: 'alertness-fa', title: 'آمادگی و بیداری', type: 'arcade', slot: 'warmup' },
    { url: '/arcade/vigilance-fa/?bridge=QATOK&ai=1', ref: 'vigilance-fa', title: 'نگهبان توجه', type: 'arcade', slot: 'main' },
    { url: '/arcade/spatial-nback-fa/?bridge=QATOK&ai=2', ref: 'spatial-nback-fa', title: 'ان‌بک مکان', type: 'arcade', slot: 'main' },
    { url: '/arcade/pursuit-rotor-fa/?bridge=QATOK&ai=3', ref: 'pursuit-rotor-fa', title: 'دنبال‌رو', type: 'arcade', slot: 'closing' }
  ];
  const items = seq.map((s) => ({ ref: s.ref, title: s.title, slot: s.slot, type: 'arcade' }));
  await p3.evaluate((live) => sessionStorage.setItem('gmk_session_live', JSON.stringify(live)), {
    session_id: 'qa-run-1', token: '', seq, items, index: 0, ready: [], childId: 'c1', childName: 'آرمین',
    childBirthDate: '2018-05-20'
  });
  await p3.goto(`${BASE}/#/games?session=1&s=run&sid=qa-run-1&i=0`, { waitUntil: 'domcontentloaded' });
  await p3.waitForTimeout(3000);
  const runState = await p3.evaluate(() => ({
    frame: Boolean(document.querySelector('iframe.gmk-sess__frame')),
    top: (document.querySelector('.gmk-sess__stage, .gmk-sess--fs')?.textContent ?? '').slice(0, 120),
    nextBtn: [...document.querySelectorAll('button')].some((b) => b.textContent.trim() === 'بعدی')
  }));
  mark(runState.frame && runState.nextBtn, 'اجرای نشست با قاب بازی گام ۱', runState.top);
  await p3.evaluate(() => { [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'بعدی')?.click(); });
  await p3.waitForTimeout(1500);
  await p3.evaluate(() => { [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'بعدی')?.click(); });
  await p3.waitForTimeout(1200);
  const pauseShown = await p3.evaluate(() => document.body.textContent.includes('مکث آرام') && Boolean([...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'ادامهٔ جلسه')));
  mark(pauseShown, 'مکث آرام میان دو فعالیت بلوک اصلی رندر می‌شود', 'pause card');
  await p3.screenshot({ path: `${OUT}/qa3-pause-360.png`, fullPage: false });
  await p3.evaluate(() => { [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'ادامهٔ جلسه')?.click(); });
  await p3.waitForTimeout(1500);
  const famBtn = await p3.evaluate(() => Boolean([...document.querySelectorAll('button')].find((b) => b.textContent.includes('لینک خانواده'))));
  mark(famBtn, 'دکمهٔ «لینک خانواده» روی ریل اجرا', 'rail');
  await p3.evaluate(() => { [...document.querySelectorAll('button')].find((b) => b.textContent.includes('لینک خانواده'))?.click(); });
  await p3.waitForTimeout(800);
  const famState = await p3.evaluate(() => {
    const modal = document.querySelector('.modal');
    const input = modal?.querySelector('input[readonly]');
    return { open: Boolean(modal), one: Boolean(input), val: input?.value ?? '', rows: modal ? modal.querySelectorAll('input').length : 0 };
  });
  mark(famState.open && famState.one, 'مودال خانواده با یک ورودی تک‌لینک', `inputs=${famState.rows}`);
  mark(famState.val.includes('/fam-session/?seq=') && famState.val.startsWith('http'), 'تک‌لینک به اجراگر خانواده اشاره می‌کند', famState.val.slice(0, 72));
  let envelopeOk = false;
  try {
    const u = new URL(famState.val);
    const decoded = JSON.parse(Buffer.from(u.searchParams.get('seq'), 'base64url').toString('utf8'));
    envelopeOk = decoded.v === 1 && decoded.items.length === 4 && decoded.items.every((it) => it.u.startsWith('/arcade/'));
  } catch { envelopeOk = false; }
  mark(envelopeOk, 'پاکت تک‌لینک بازگشایی می‌شود: ۴ فعالیت هم‌مبدأ', 'v=1 items=4');
  const ov3 = await overflowOf(p3);
  mark(ov3.sw <= ov3.cw + 1, 'مودال خانواده در 360px بدون بیرون‌زدگی افقی', `sw=${ov3.sw} cw=${ov3.cw}`);
  await p3.screenshot({ path: `${OUT}/qa3-family-link-360.png`, fullPage: false });
  await p3.close();

  /* ── ۴) اجراگر خانواده: مقدمه → اجرا → بعدی → پایان ── */
  const runnerUrl = famEnvelope([
    { n: 'آمادگی و بیداری', u: '/arcade/alertness-fa/?ai=0' },
    { n: 'نگهبان توجه', u: '/arcade/vigilance-fa/?ai=1' }
  ]);
  const p4 = await newPage();
  await p4.goto(runnerUrl, { waitUntil: 'domcontentloaded' });
  await p4.waitForTimeout(1200);
  const intro = await p4.evaluate(() => ({
    title: document.body.textContent.includes('جلسهٔ بازی برای خانواده'),
    list: [...document.querySelectorAll('li, .fam-runner__item, ol *')].map((x) => x.textContent.trim()).filter(Boolean).slice(0, 4),
    start: Boolean([...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'شروع'))
  }));
  mark(intro.title && intro.start, 'اجراگر: مقدمه با فهرست و دکمهٔ شروع', intro.list.join(' | ').slice(0, 90));
  const ovIntro = await overflowOf(p4);
  mark(ovIntro.sw <= ovIntro.cw + 1, 'اجراگر در 360px بدون بیرون‌زدگی افقی', `sw=${ovIntro.sw} cw=${ovIntro.cw}`);
  await p4.screenshot({ path: `${OUT}/qa4-runner-intro-360.png`, fullPage: false });
  await p4.evaluate(() => { [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'شروع')?.click(); });
  await p4.waitForTimeout(2500);
  const step1 = await p4.evaluate(() => ({
    iframe: Boolean(document.querySelector('iframe')),
    src: document.querySelector('iframe')?.src ?? '',
    bar: document.body.textContent.match(/فعالیت [۰-۹]+ از [۰-۹]+/)?.[0] ?? ''
  }));
  mark(step1.iframe && step1.src.includes('/arcade/alertness-fa/') && step1.src.includes('embed=1'), 'اجراگر: قاب گام ۱ با پارامتر embed', step1.src.slice(0, 80));
  mark(step1.bar === 'فعالیت ۱ از ۲', 'شمارشگر فارسی گام', step1.bar);
  await p4.screenshot({ path: `${OUT}/qa4-runner-step1-360.png`, fullPage: false });
  await p4.evaluate(() => { [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'بعدی')?.click(); });
  await p4.waitForTimeout(2000);
  const step2 = await p4.evaluate(() => ({
    src: document.querySelector('iframe')?.src ?? '',
    bar: document.body.textContent.match(/فعالیت [۰-۹]+ از [۰-۹]+/)?.[0] ?? '',
    end: [...document.querySelectorAll('button')].some((b) => b.textContent.trim() === 'پایان')
  }));
  mark(step2.src.includes('/arcade/vigilance-fa/') && step2.bar === 'فعالیت ۲ از ۲', 'اجراگر: گام ۲ با ریل «پایان»', `${step2.bar} ${step2.src.slice(0, 60)}`);
  await p4.evaluate(() => { [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'پایان')?.click(); });
  await p4.waitForTimeout(800);
  const finish = await p4.evaluate(() => document.body.textContent.includes('همهٔ فعالیت‌ها انجام شد'));
  mark(finish, 'اجراگر: صفحهٔ پایان', 'finish');
  await p4.screenshot({ path: `${OUT}/qa4-runner-finish-360.png`, fullPage: false });
  await p4.close();

  /* ── ۵) پاکت خراب ── */
  const p5 = await newPage();
  await p5.goto(`${BASE}/fam-session/?seq=%2A%2A%2A`, { waitUntil: 'domcontentloaded' });
  await p5.waitForTimeout(800);
  const bad = await p5.evaluate(() => document.body.textContent.includes('پیوند جلسه کامل نیست'));
  mark(bad, 'اجراگر: پاکت خراب → کارت فارسی بدون کرش', 'invalid seq');
  await p5.close();

  const realErrors = errors.filter((e) => !e.includes('404') && !e.includes('501') && !e.includes('Failed to load resource'));
  mark(realErrors.length === 0, 'صفر خطای کنسول واقعی در هر پنج سناریو', realErrors.slice(0, 3).join(' | '));
  await browser.close();
} finally {
  server.kill();
}
console.log(results.join('\n'));
process.exit(ok ? 0 : 1);
