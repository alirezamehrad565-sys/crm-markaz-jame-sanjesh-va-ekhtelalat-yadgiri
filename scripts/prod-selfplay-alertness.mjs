import { chromium } from 'playwright';

const BASE = 'https://center-system.sanjeshm.workers.dev';
const claims = [];
const add = (name, ok, detail = '') => { claims.push({ name, ok, detail }); console.log((ok ? 'PASS' : 'FAIL') + ' | ' + name + (detail ? ' | ' + detail : '')); };

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 834, height: 1112 } });
const consoleErrors = [];
page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text()); });
page.on('pageerror', (e) => consoleErrors.push(String(e)));
const arcadeCalls = [];
page.on('request', (r) => { if (/\/api\/arcade\//.test(r.url())) arcadeCalls.push(r.method() + ' ' + r.url()); });

// ۱) منابع اتصال روی پروداکشن: تگ پل در HTML هر هفت بازی + LICENSE.txt نگهبان
const slugs = ['alertness-fa', 'memory-match-fa', 'pursuit-rotor-fa', 'spatial-nback-fa', 'tangram-fa', 'trail-fa', 'vigilance-fa'];
for (const s of slugs) {
  const res = await page.request.get(`${BASE}/arcade/${s}/`);
  const html = await res.text();
  add(`تگ پل در HTML ${s}`, res.status() === 200 && html.includes('/assets/arcade/bridge/arcade-bridge.js'));
}
const lic = await page.request.get(`${BASE}/arcade/vigilance-fa/LICENSE.txt`);
add('LICENSE.txt نگهبان روی پروداکشن', lic.status() === 200 && (await lic.text()).includes('SART'));

// ۲) خودبازی واقعی چراغ واکنش (دو دور کامل تا پردهٔ پایان)
const res = await page.goto(`${BASE}/arcade/alertness-fa/`, { waitUntil: 'load' });
add('بارگذاری صفحهٔ چراغ واکنش', res?.status() === 200);
await page.locator('#btn-start').click();
for (let round = 1; round <= 2; round += 1) {
  for (let i = 0; i < 12; i += 1) {
    await page.locator('#lamp.is-on').waitFor({ state: 'attached', timeout: 8_000 });
    await page.waitForTimeout(140);
    await page.locator('#stage').click();
  }
  if (round === 1) {
    await page.locator('#screen-break').waitFor({ state: 'visible', timeout: 8_000 });
    await page.locator('#btn-continue').click();
  }
}
await page.locator('#screen-finish').waitFor({ state: 'visible', timeout: 10_000 });
add('پردهٔ پایان پس از دو دور واقعی', true);
const stars = await page.locator('#screen-finish .play-star.is-filled').count();
add('ستاره‌های نمایشی پردهٔ پایان', stars >= 0 && stars <= 3, `ستاره‌های پُر: ${stars}`);

// ۳) ایستایی پل در حالت مستقل: صفر تماس arcade و صف معلق خالی
add('صفر تماس /api/arcade در دور مستقل', arcadeCalls.length === 0, arcadeCalls.join(' | ').slice(0, 160));
const pending = await page.evaluate(() => window.localStorage.getItem('__arcade_bridge_pending'));
add('صف معلق پل خالی', pending === null || pending === 'null' || pending === '', String(pending).slice(0, 80));
const ctx = await page.evaluate(() => window.ArcadeBridge?.context?.() ?? null);
add('context پل: بیرون از نشست', ctx?.in_session === false && ctx?.game_slug === 'alertness-fa', JSON.stringify(ctx));

// ۴) بهداشت: صفر خطای کنسول در کل دور
add('صفر خطای کنسول/pageerror', consoleErrors.length === 0, consoleErrors.join(' | ').slice(0, 200));

const fail = claims.filter((c) => !c.ok).length;
console.log(`\nجمع: ${claims.length - fail}/${claims.length} PASS${fail ? ' — ' + fail + ' FAIL' : ''}`);
await browser.close();
process.exit(fail ? 1 : 0);
