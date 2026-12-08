/* qa-browser-wave162-candidates.mjs — اثبات مرورگری موج ۱.۲۷.۱۶۲ (موبایل ۳۶۰×۷۴۰)
   چهار بازی تازهٔ §۸: بارگذاری پاک، صفحهٔ روشن در embed تیره، صحنهٔ اجرا، ارقام فارسی،
   صفر خطای کنسول واقعی. اجرا: node scripts/qa-browser-wave162-candidates.mjs */
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';

const PORT = 4191;
const ROOT = new URL('..', import.meta.url).pathname.replace(/\/$/, '');
const SHOTS = '/tmp/render/qa162';
mkdirSync(SHOTS, { recursive: true });

const CASES = [
  { slug: 'baby-animal-fa', board: '#ba-board', cell: '.ba-card' },
  { slug: 'fish-trace-fa', board: '#ft-svg', cell: '.ft-fish' },
  { slug: 'frog-memory-fa', board: '#fg-svg', cell: '.fg-pad' },
  { slug: 'peripheral-speed-fa', board: '#ps-field', cell: null }
];

const server = spawn('python3', ['-m', 'http.server', String(PORT), '--bind', '127.0.0.1'], { cwd: ROOT + '/public' });
await new Promise((r) => setTimeout(r, 900));
const browser = await chromium.launch({ executablePath: '/home/z/.cache/ms-playwright/chromium_headless_shell-1200/chrome-headless-shell-linux64/chrome-headless-shell' });
let pass = 0, fail = 0;

try {
  for (const c of CASES) {
    const consoleErrors = [];
    const ctx = await browser.newContext({ viewport: { width: 360, height: 740 } });
    const page = await ctx.newPage();
    page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text()); });
    page.on('pageerror', (e) => consoleErrors.push(String(e)));
    const res = await page.goto(`http://127.0.0.1:${PORT}/arcade/${c.slug}/?embed=1&theme=dark`, { waitUntil: 'load' });
    const statusOk = res.status() === 200;
    const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    const m = bg.match(/\d+/g) || [];
    const lightOk = Number(m[0]) > 200 && Number(m[1]) > 200 && Number(m[2]) > 200;
    await page.locator('[id$="-start"]').click();
    await page.waitForTimeout(600);
    const visible = await page.locator(c.board).isVisible();
    const faOk = await page.evaluate(() => /[\u06F0-\u06F9]/.test(document.body.textContent || ''));
    await page.screenshot({ path: `${SHOTS}/${c.slug}.png` });
    const ok = statusOk && lightOk && visible && faOk && consoleErrors.length === 0;
    if (ok) { pass += 1; console.log(`PASS ${c.slug}`); }
    else { fail += 1; console.log(`FAIL ${c.slug}: status=${statusOk} light=${lightOk} visible=${visible} fa=${faOk} console=${consoleErrors.join(' | ')}`); }
    await ctx.close();
  }
} finally {
  await browser.close();
  server.kill();
}
console.log(`QA موج ۱۶۲: ${pass}/4 PASS`);
process.exit(fail === 0 ? 0 : 1);
