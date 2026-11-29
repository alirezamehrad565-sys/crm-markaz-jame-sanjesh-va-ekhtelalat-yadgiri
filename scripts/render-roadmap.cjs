const { chromium } = require('playwright');

const EXE = '/home/z/.cache/ms-playwright/chromium_headless_shell-1200/chrome-headless-shell-linux64/chrome-headless-shell';
const HTML = '/home/z/my-project/scripts/roadmap.html';
const OUT = '/home/z/my-project/download/رودمپ-ارتقای-سایت.png';

(async () => {
  const browser = await chromium.launch({ headless: true, executablePath: EXE });
  const page = await browser.newPage({ viewport: { width: 1160, height: 900 }, deviceScaleFactor: 2 });
  await page.goto('file://' + HTML, { waitUntil: 'networkidle' });
  await page.waitForTimeout(600);
  const el = page.locator('#root');
  const bbox = await el.boundingBox();
  if (bbox) {
    await page.setViewportSize({
      width: Math.max(1160, Math.ceil(bbox.width + 40)),
      height: Math.ceil(bbox.height + 40)
    });
    await page.waitForTimeout(300);
  }
  await el.screenshot({ path: OUT });
  await browser.close();
  const { statSync } = require('fs');
  console.log('saved', OUT, Math.round(statSync(OUT).size / 1024) + 'KB');
})().catch((e) => { console.error('FAIL:', e.message); process.exit(1); });
