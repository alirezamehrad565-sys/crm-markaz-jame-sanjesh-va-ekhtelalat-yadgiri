/* Smoke test مرورگری برای بازطراحی #/library — سه چهرهٔ لندینگ/دسته/کارگاه + ریدر.
 * سرور استاتیک روی public/ + رهگیری fetch های /api/* با playwright و بازرسی DOM.
 * فقط تست است — هیچ فایل ریپو را تغییر نمی‌دهد و در پایان سرور بسته می‌شود. */
const http = require('http');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..', 'public');
const PORT = 8931;

const MIME = { '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json' };
const server = http.createServer((req, res) => {
  const urlPath = decodeURIComponent(req.url.split('?')[0]);
  const file = path.join(ROOT, urlPath);
  if (!file.startsWith(ROOT) || !fs.existsSync(file) || !fs.statSync(file).isFile()) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('not found');
    return;
  }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] ?? 'text/plain' });
  fs.createReadStream(file).pipe(res);
});

const TARGETS = [
  { key: 'dyslexia', title: 'نارساخوانی' },
  { key: 'speech_language', title: 'اختلال زبانی و بیان' },
  { key: 'dysgraphia', title: 'نارسانویسی' },
  { key: 'dyscalculia', title: 'نارساریاضی' },
  { key: 'adhd', title: 'بیش‌فعالی و کم‌توجهی' },
  { key: 'working_memory', title: 'حافظهٔ کاری و پردازش' },
  { key: 'autism', title: 'طیف اتیسم' },
  { key: 'anxiety', title: 'اضطراب کودکان' },
  { key: 'rehab_cognitive', title: 'توانبخشی شناختی (کاردرمانی ذهنی)' }
];

const ENTRIES = [
  { id: 'e1', key: 'lib-dyslexia-1a2b3c4d', title: 'مداخلهٔ آگاهی واجی', targetKey: 'dyslexia', targetTitle: 'نارساخوانی', status: 'published', version: 1, publishedVersion: 1, references: ['r1'], publishedAt: new Date(Date.now() - 10 * 86400000).toISOString(), updatedAt: new Date().toISOString(), createdBy: 'staff-a', sections: { what: 'x', when: 'y', assess: 'z', how: 'w', progress: 'p', family: 'f' } },
  { id: 'e2', key: 'lib-dyslexia-9z8y7x6w', title: 'روانی خواندن تکراری', targetKey: 'dyslexia', targetTitle: 'نارساخوانی', status: 'published', version: 2, publishedVersion: 2, references: ['r1', 'r2'], publishedAt: new Date(Date.now() - 200 * 86400000).toISOString(), updatedAt: new Date().toISOString(), createdBy: 'staff-b', sections: { what: 'x', when: 'y', assess: 'z', how: 'w', progress: 'p', family: 'f' } },
  { id: 'e3', key: 'lib-adhd-11112222', title: 'تایمر بصری', targetKey: 'adhd', targetTitle: 'بیش‌فعالی', status: 'draft', version: 1, publishedVersion: null, references: [], createdBy: 'staff-a', sections: {} },
  { id: 'e4', key: 'lib-anxiety-33334444', title: 'ترسومتر', targetKey: 'anxiety', targetTitle: 'اضطراب کودکان', status: 'in_review', version: 1, publishedVersion: null, references: [], createdBy: 'staff-b', reviewDecision: null, sections: { what: 'x' } }
];

const EXERCISES = { items: Array.from({ length: 8 }, (_, i) => ({ id: `x${i}`, title: `کارت آمادهٔ ${i + 1}`, format: ['worksheet', 'game', 'homework', 'instruction', 'family'][i % 5], published: true, tags: [], focus: ['lang_phonology'], files: [] })), total: 8, page: 1, pageSize: 6, hasMore: true };

let failingEx = false;
let exCount = 0;

async function main() {
  await new Promise((r) => server.listen(PORT, r));
  const { chromium } = require('playwright');
  const browser = await chromium.launch({ executablePath: '/home/z/.cache/ms-playwright/chromium_headless_shell-1200/chrome-headless-shell-linux64/chrome-headless-shell' });
  const page = await browser.newPage();
  page.on('pageerror', (e) => console.log('PAGE_ERROR:', e.message));
  page.on('console', (m) => { if (m.type() === 'error') console.log('CONSOLE_ERROR:', m.text().slice(0, 160)); });

  const apiLog = [];
  await page.route('**/api/**', (route) => {
    const url = route.request().url();
    const q = url.split('?')[1] ?? '';
    const respond = (body) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) });
    if (url.includes('/api/clinical-targets')) return respond({ data: TARGETS });
    if (url.includes('/api/exercises')) {
      exCount += 1;
      apiLog.push(`#${exCount} ${url.slice(url.indexOf('/api'))}`);
      if (exCount >= 2) return route.fulfill({ status: 500, contentType: 'application/json', body: JSON.stringify({ error: 'boom' }) });
      return respond({ data: EXERCISES });
    }
    if (url.includes('/api/library/entries')) {
      const params = new URLSearchParams(q);
      const status = params.get('status') ?? '';
      const items = status ? ENTRIES.filter((e) => e.status === status) : ENTRIES;
      return respond({ data: { items, total: items.length, page: 1, hasMore: false } });
    }
    return respond({ data: {} });
  });

  await page.goto(`http://localhost:${PORT}/index.html`).catch(() => {});
  const MOD = `http://localhost:${PORT}/assets/js/views/intervention-library.js`;

  const out = await page.evaluate(async (args) => {
    const { modUrl, origin, entries } = args;
    const apiMod = await import(`${origin}/assets/js/api.js`);
    apiMod.session.user = { staffId: 'staff-m', role: 'manager', id: 'staff-m' };
    const lib = await import(modUrl);
    const host = document.createElement('div');
    document.body.append(host);
    const r = {};
    const textOf = () => host.innerText.replace(/\s+/g, ' ');

    // ۱) لندینگ — بدون پارامتر
    await lib.renderInterventionLibrary(host, { query: {} });
    await new Promise((res) => setTimeout(res, 120));
    const cards = [...host.querySelectorAll('a.libcat')];
    r.landingCards = cards.length;
    r.landingHref = cards[0]?.getAttribute('href');
    r.landingAria = cards[0]?.getAttribute('aria-label')?.slice(0, 40);
    r.landingBadges = [...host.querySelectorAll('.libcat')].slice(0, 6).map((c) => ({
      title: c.querySelector('.libcat__title')?.textContent.trim(),
      badges: [...c.querySelectorAll('.libcat__meta .badge')].map((b) => b.textContent.trim())
    }));
    r.wsRowLink = host.querySelector('a[href="#/library?tab=workshop"]')?.textContent.trim();
    r.managerDraftBadge = host.innerText.includes('۱ پیش‌نویس');
    r.landingHasNullText = textOf().includes('null');
    r.landingHash = location.hash || location.search;
    host.replaceChildren();

    // ۲) نمای دسته reading
    await lib.renderInterventionLibrary(host, { query: { cat: 'reading' } });
    await new Promise((res) => setTimeout(res, 150));
    r.catBack = host.querySelector('a[href="#/library"]')?.textContent.trim();
    r.catTitle = host.querySelector('.libcat__title')?.textContent.trim();
    r.catRows = [...host.querySelectorAll('.data-zone > a.card')].map((a) => a.getAttribute('href'));
    r.catRowsMeta = [...host.querySelectorAll('.data-zone > a.card .badge')].slice(0, 4).map((b) => b.textContent.trim());
    r.catExCards = host.querySelectorAll('.libexs .libex').length;
    r.catExNote = [...host.querySelectorAll('.cell-sub')].map((x) => x.textContent).find((t) => t.includes('کارت مرتبط'))?.trim();
    r.catExBadge = host.querySelector('.libex .badge')?.textContent.trim();
    r.catSearchCat = location.hash;
    r.catHasNullText = textOf().includes('null');
    host.replaceChildren();

    // ۳) کارگاه با ?tab=workshop
    await lib.renderInterventionLibrary(host, { query: { tab: 'workshop' } });
    await new Promise((res) => setTimeout(res, 150));
    r.wsChips = host.querySelectorAll('.chip').length;
    r.wsBackToCats = host.querySelector('.page-head a[href="#/library"]')?.textContent.trim();
    r.wsCards = host.querySelectorAll('.lib-entry').length;
    host.replaceChildren();

    // ۴) دیپ‌لینک ?target= → کارگاه؛ ?tab=reading → لندینگ؛ ?cat=نامعتبر → لندینگ
    await lib.renderInterventionLibrary(host, { query: { target: 'dyslexia' } });
    await new Promise((res) => setTimeout(res, 120));
    r.deepTargetWorkshop = host.querySelectorAll('.chip').length > 0;
    host.replaceChildren();
    await lib.renderInterventionLibrary(host, { query: { tab: 'reading' } });
    await new Promise((res) => setTimeout(res, 120));
    r.readingNowLanding = host.querySelectorAll('a.libcat').length;
    host.replaceChildren();
    await lib.renderInterventionLibrary(host, { query: { cat: 'bogus' } });
    await new Promise((res) => setTimeout(res, 120));
    r.bogusCatLanding = host.querySelectorAll('a.libcat').length;
    host.replaceChildren();

    // ۵) ریدر مشترک — بدون contextBack و بدون waitNote/flow: نباید «null» متن بیفتد (باگ قدیمی)
    const reader = lib.renderEntryReader(entries[2]);
    document.body.append(reader);
    r.readerNullText = reader.innerText.includes('null');
    r.readerStatusBadge = reader.querySelector('.badge')?.textContent.trim();
    reader.remove();

    // ۶) خطای /api/exercises → بخش کارت‌های آماده اصلاً رندر نشود
    await lib.renderInterventionLibrary(host, { query: { cat: 'math' } });
    await new Promise((res) => setTimeout(res, 400));
    r.exErrorSectionGone = !host.innerText.includes('کارت‌های آمادهٔ مرتبط');
    r.exErrorEntriesStill = host.innerText.includes('مدخل‌های منتشرشدهٔ این دسته');
    r.exErrorDebug = host.innerText.replace(/\s+/g, ' ').slice(-260);
    r.exErrorHasLoading = host.innerText.includes('در حال دریافت کارت‌های آماده');
    // خطای شمارنده در لندینگ بی‌صدا — کارت‌ها می‌مانند
    await lib.renderInterventionLibrary(host, { query: {} });
    await new Promise((res) => setTimeout(res, 150));
    r.countsFailCards = host.querySelectorAll('a.libcat').length;
    return r;
  }, { modUrl: MOD, origin: `http://localhost:${PORT}`, entries: ENTRIES });

  console.log(JSON.stringify(out, null, 1));
  console.log('API_LOG:', JSON.stringify(apiLog.filter((u) => u.includes('exercises')), null, 1));
  await browser.close();
  server.close();
}

main().catch((e) => { console.error('FATAL', e); server.close(); process.exit(1); });
