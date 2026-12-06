import { test, expect } from '@playwright/test';

// آزمون مرورگری «قطار افکار» (train-of-thoughts-fa) — موج ۱.۲۷.۱۴۷.
// دو صحنهٔ کوتاه هم‌الگوی pinball-recall-session.spec.ts: بارگذاری پاک و ورود به تختهٔ دور.
// قرارداد بارنامهٔ پل و هستهٔ قطعی رفتاری در arcade-train-criterion.test.ts پوشش داده می‌شود.

test.use({ viewport: { width: 834, height: 1112 } });

const TT_PAGE = '/arcade/train-of-thoughts-fa/';
const EMOJI_RE = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;

test.describe('قطار افکار — مرورگر', () => {

  test('بارگذاری پاک: پردهٔ آغاز، بدون ایموجی، بدون خطای کنسول', async ({ page }) => {
    const consoleErrors: string[] = [];
    const failedRequests: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => consoleErrors.push(String(err)));
    page.on('requestfailed', (req) => failedRequests.push(req.url()));

    const res = await page.goto(TT_PAGE, { waitUntil: 'load' });
    expect(res?.status(), 'بارگذاری صفحهٔ بازی').toBe(200);

    await expect(page.locator('#panel-intro')).toBeVisible();
    await expect(page.locator('#panel-intro')).not.toHaveText(EMOJI_RE);
    await expect(page.locator('#start-btn')).toBeVisible();

    /* دوباره بدون نشست: هیچ درخواست arcade روانه نمی‌شود */
    expect(failedRequests, 'صفر درخواست شکسته').toEqual([]);
    expect(consoleErrors, 'صفر خطای کنسول').toEqual([]);
  });

  test('ورود به تختهٔ دور: شروع، صحنهٔ ریل‌ها، پنج ایستگاه، شش کلید و HUD دور', async ({ page }) => {
    const consoleErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => consoleErrors.push(String(err)));

    await page.goto(TT_PAGE, { waitUntil: 'load' });
    await page.locator('#start-btn').click();

    await expect(page.locator('#panel-game')).toBeVisible();
    const root = page.locator('#tr-root');
    await expect(root).toBeVisible();
    await expect(root).toHaveAttribute('data-phase', 'play');

    /* صحنهٔ نقشهٔ راه‌آهن از هندسهٔ ثابت هسته: بیست ریل، پنج ایستگاه قابل‌تحویل و شش کلید */
    const board = page.locator('#tr-board');
    await expect(board).toBeVisible();
    await expect(board.locator('.tr-switch-g')).toHaveCount(6);
    await expect(board.locator('.tr-station')).toHaveCount(5);
    await expect(page.locator('#tr-train-layer')).toBeAttached();

    /* HUD خودپایه: دور ۱ از ۴ و بدون شمارندهٔ فشار */
    await expect(page.locator('#status-round')).toContainText('دور ۱ از ۴');
    await expect(page.locator('#status-score')).toContainText('امتیاز');

    expect(consoleErrors, 'صفر خطای کنسول').toEqual([]);
  });
});
