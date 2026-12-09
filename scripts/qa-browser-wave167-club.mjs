#!/usr/bin/env node
/*
  qa-browser-wave167-club.mjs — اثبات مرورگری «کاتالوگ باشگاه و ممیزی بازی‌به‌بازی» (موج ۱.۲۷.۱۶۷)
  پذیرش دستورهای کارفرما روی پوستهٔ وندور:
    ۱) منوی خانه: دو کارت «چالش روزانه» (وندور: «چالش امروز #n») و «نرو اسکور» (وندور:
       «Neuro Score خود را بسنجید») پنهان‌اند؛ منو سه کارت «تمرین روزانه/باشگاه/پیشرفت» دارد؛
       گارد PROBE-GUARD پس از پنهان‌سازی با ترتیب هم‌نشانِ data-sd-menu-probe="ok" می‌گذرد.
    ۲) صفحهٔ باشگاه: ۱۶ کارت بانک مرکز (ex-card--own) در گروه حوزهٔ خودشان تزریق شده‌اند و
       جمع همهٔ کارت‌ها ۵۶ است (۴۰ وندور + ۱۶ مرکز)؛ توزیع هفت‌گروهی مطابق مانیفست.
    ۳) لمس کارت بانک مرکز به /arcade/<slug>/ می‌رود (هم‌مبدأ، صفحهٔ واقعی بازی باز می‌شود).
    ۴) معرفی خلبان: یک خط «برای دایره‌های سبز بوق بزن.» + دکمهٔ شروع primary؛ بلوک‌های
       بلند معرفی وندور پنهان‌اند.
    ۵) بافت سن ۵ سال + ?ex=binding&age=5: حالت آرام کودک (settings.relaxed=true) و پین
       سطح رنگ و شکل (levels.binding ۳→۱) با نشانه‌های data-sd-calm و data-sd-start-pin.
  صفر خطای کنسول واقعی در همهٔ نماها. اجرا: node scripts/qa-browser-wave167-club.mjs
*/
import { spawn } from 'node:child_process';
import { join } from 'node:path';
import { chromium } from 'playwright';

const ROOT = '/home/z/my-project/repo';
const PORT = 8907;
const BASE = `http://127.0.0.1:${PORT}`;

const results = [];
let ok = true;
const mark = (passed, label, evidence) => {
  ok = ok && passed;
  const tag = passed ? 'PASS' : 'FAIL';
  const ev = String(evidence ?? '').replace(/\s+/g, ' ').trim();
  results.push(`${tag} ${label}${ev ? ' :: ' + ev.slice(0, 220) : ''}`);
};

const server = spawn('python3', ['-m', 'http.server', String(PORT), '--directory', `${ROOT}/public`], { stdio: 'ignore' });
const CACHED_CHROME = '/home/z/.cache/ms-playwright/chromium_headless_shell-1200/chrome-headless-shell-linux64/chrome-headless-shell';
const launch = async () => {
  try { return await chromium.launch({ headless: true }); }
  catch { return await chromium.launch({ headless: true, executablePath: CACHED_CHROME }); }
};

const waitMenu = async (page) => {
  await page.waitForSelector('.content.menu', { timeout: 15000 });
  await page.waitForTimeout(600);
};
const goHomeMenu = async (page) => {
  for (let i = 0; i < 6; i++) {
    if (await page.$('.content.menu')) return true;
    const back = await page.$('button');
    const clicked = await page.evaluate(() => {
      const btns = [...document.querySelectorAll('button')];
      const b = btns.find((x) => (x.textContent || '').trim() === '←');
      if (b) { b.click(); return true; }
      return false;
    });
    if (!clicked) break;
    await page.waitForTimeout(700);
  }
  return !!(await page.$('.content.menu'));
};

const EXPECT_DIST = { 'سرعت': 5, 'توجه': 11, 'کنترل': 6, 'حافظهٔ کاری': 5, 'حافظه': 7, 'فضایی': 4, 'استدلال': 5, 'حساب و خواندن': 6, 'هماهنگی': 7 };

try {
  const browser = await launch();
  const page = await browser.newPage({ viewport: { width: 375, height: 740 } });
  const realErrors = [];
  page.on('pageerror', (e) => realErrors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') realErrors.push(m.text()); });

  /* ۱) منوی خانه — حذف دو کارت */
  await page.goto(`${BASE}/play/sd/index.html`, { waitUntil: 'networkidle' });
  await waitMenu(page);
  const menu = await page.evaluate(() => {
    const cards = [...document.querySelectorAll('.content.menu > button.menu-card')];
    return {
      probe: document.documentElement.getAttribute('data-sd-menu-probe'),
      visible: cards.filter((c) => c.style.display !== 'none').map((c) => (c.querySelector('b')?.textContent || '').trim()),
      deadWhy: [...document.querySelectorAll('[data-sd-menu-dead-why]')].map((c) => c.getAttribute('data-sd-menu-dead-why')).sort()
    };
  });
  mark(menu.probe === 'ok', '۱-الف: PROBE-GUARD با پنهان‌سازی‌ها می‌گذرد', 'probe=' + menu.probe);
  mark(menu.deadWhy.join(',') === 'نرو اسکور,چالش روزانه', '۱-ب: دو کارت با نشان why پنهان‌اند', menu.deadWhy.join(' | '));
  mark(menu.visible.length === 3 && menu.visible[0] === 'تمرین روزانه' && menu.visible[1] === 'باشگاه' && menu.visible[2] === 'پیشرفت',
    '۱-پ: منوی پیدایی دقیقاً سه کارت است', menu.visible.join(' | '));

  /* ۲) صفحهٔ باشگاه — ۱۶ کارت بانک + جمع ۵۶ */
  await page.evaluate(() => {
    const cards = [...document.querySelectorAll('.content.menu > button.menu-card')];
    const gym = cards.find((c) => c.style.display !== 'none' && (c.querySelector('b')?.textContent || '').trim() === 'باشگاه');
    gym.click();
  });
  await page.waitForSelector('.domain-group', { timeout: 10000 });
  await page.waitForTimeout(900);
  const club = await page.evaluate(() => {
    const dist = {};
    for (const g of document.querySelectorAll('.domain-group')) {
      dist[g.querySelector('.domain-title').textContent.trim()] = g.querySelectorAll('.ex-card').length;
    }
    return {
      own: document.querySelectorAll('.ex-card--own').length,
      total: document.querySelectorAll('.ex-card').length,
      dist,
      ownInGroups: [...document.querySelectorAll('.ex-card--own')].every((c) => c.closest('.domain-group'))
    };
  });
  mark(club.own === 16, '۲-الف: ۱۶ کارت بانک مرکز تزریق شده', 'own=' + club.own);
  mark(club.total === 56, '۲-ب: باشگاه اکنون ۵۶ فعالیت دارد', 'total=' + club.total);
  mark(club.ownInGroups, '۲-پ: همهٔ کارت‌های بانک داخل گروه حوزه‌اند');
  const distOk = Object.entries(EXPECT_DIST).every(([k, v]) => club.dist[k] === v);
  mark(distOk, '۲-ت: توزیع نه‌گروهی مطابق مانیفست', JSON.stringify(club.dist));

  /* ۳) لمس کارت بانک مرکز → /arcade/ */
  await page.evaluate(() => {
    const c = document.querySelector('[data-sd-bank-card="alertness-fa"]');
    c.click();
  });
  await page.waitForTimeout(1600);
  const landed = page.url();
  const gameTitle = await page.evaluate(() => document.title);
  mark(landed.includes('/arcade/alertness-fa/') && gameTitle.includes('چراغ واکنش'), '۳: لمس کارت بانک به بازی خودی می‌رسد', landed + ' | ' + gameTitle);

  /* ۴) معرفی خلبان — یک خط */
  await page.goto(`${BASE}/play/sd/index.html`, { waitUntil: 'networkidle' });
  await waitMenu(page);
  await goHomeMenu(page);
  await page.evaluate(() => {
    const cards = [...document.querySelectorAll('.content.menu > button.menu-card')];
    const gym = cards.find((c) => (c.querySelector('b')?.textContent || '').trim() === 'باشگاه');
    gym.click();
  });
  await page.waitForSelector('.domain-group', { timeout: 10000 });
  await page.waitForTimeout(900);
  await page.evaluate(() => {
    for (const c of document.querySelectorAll('.ex-card')) {
      if ((c.querySelector('b')?.textContent || '').trim() === 'خلبان') { c.click(); return; }
    }
  });
  await page.waitForSelector('.card.intro', { timeout: 10000 });
  await page.waitForTimeout(600);
  const intro = await page.evaluate(() => {
    const card = document.querySelector('.card.intro');
    const line = card.querySelector('.sd-intro-short');
    const btns = [...card.querySelectorAll('button')];
    const start = btns.find((b) => (b.textContent || '').includes('شروع'));
    const practice = btns.find((b) => (b.textContent || '').includes('تمرین راهنمایی'));
    const hiddenCount = [...card.children].filter((e) => e.style.display === 'none').length;
    return {
      line: line ? line.textContent.trim() : null,
      startPrimary: start ? start.classList.contains('primary') : false,
      practiceHidden: practice ? practice.style.display === 'none' : true,
      hiddenCount,
      h2: (card.querySelector('h2')?.textContent || '').trim()
    };
  });
  mark(intro.h2 === 'خلبان', '۴-الف: کارت معرفی خلبان باز شد', intro.h2);
  mark(intro.line === 'برای دایره‌های سبز بوق بزن.', '۴-ب: فقط یک خط آموزشی با عین جملهٔ فرمان', intro.line);
  mark(intro.startPrimary && intro.practiceHidden, '۴-پ: شروع primary و تمرین راهنماییشده پنهان');
  mark(intro.hiddenCount >= 7, '۴-ت: بلوک‌های بلند معرفی پنهان‌اند', 'hidden=' + intro.hiddenCount);

  /* ۵) بافت سن — حالت آرام و پین رنگ و شکل */
  await page.evaluate(() => {
    localStorage.setItem('synapse-dojo/v1', JSON.stringify({
      app: 'synapse-dojo',
      data: { settings: { lang: 'fa', relaxed: false }, levels: { binding: 3 }, practiced: [], runs: [] }
    }));
  });
  await page.goto(`${BASE}/play/sd/index.html?ex=binding&age=5`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(1600);
  const calm = await page.evaluate(() => {
    const raw = JSON.parse(localStorage.getItem('synapse-dojo/v1'));
    return {
      relaxed: raw.data.settings.relaxed === true,
      bindingLevel: raw.data.levels.binding,
      calmAttr: document.documentElement.getAttribute('data-sd-calm'),
      pinAttr: document.documentElement.getAttribute('data-sd-start-pin')
    };
  });
  mark(calm.relaxed, '۵-الف: حالت آرام کودک ≤۶ سال روشن شد (settings.relaxed)', String(calm.relaxed));
  mark(calm.bindingLevel === 1, '۵-ب: پین سطح رنگ و شکل ۳→۱', String(calm.bindingLevel));
  mark(calm.calmAttr === '1' && calm.pinAttr === '1', '۵-پ: نشانه‌های data-sd-calm و data-sd-start-pin', calm.calmAttr + '/' + calm.pinAttr);

  /* پاک‌سازی وضعیت آزمون */
  await page.evaluate(() => { localStorage.removeItem('synapse-dojo/v1'); localStorage.removeItem('sd-fa-child-age'); });

  const realConsole = realErrors.filter((e) => !/favicon|404|Failed to load resource/.test(e));
  mark(realConsole.length === 0, '۶: صفر خطای کنسول واقعی', realConsole.slice(0, 3).join(' ~ '));

  await browser.close();
} catch (e) {
  ok = false;
  results.push('FAIL هارنس :: ' + String(e).slice(0, 300));
} finally {
  server.kill('SIGKILL');
}

console.log(results.join('\n'));
console.log(ok ? '\nهمهٔ پذیرش‌ها سبز — موج ۱.۲۷.۱۶۷' : '\nقرمز — موج ۱.۲۷.۱۶۷');
process.exit(ok ? 0 : 1);
