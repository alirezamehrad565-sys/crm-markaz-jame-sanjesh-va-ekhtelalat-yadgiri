import { test, expect } from '@playwright/test';

// آزمون مرورگری «قطار افکار: مسیرگردان» (train-of-thoughts-fa) — موج ۱.۲۷.۱۴۸.
// دو صحنهٔ کوتاه هم‌الگوی pinball-recall-session.spec.ts: بارگذاری پاک و ورود به تختهٔ جریان.
// قرارداد بارنامهٔ پل و هستهٔ قطعی رفتاری در arcade-train-criterion.test.ts پوشش داده می‌شود.

test.use({ viewport: { width: 834, height: 1112 } });

const TT_PAGE = '/arcade/train-of-thoughts-fa/';
const EMOJI_RE = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;

test.describe('قطار افکار: مسیرگردان — مرورگر', () => {

  test('بارگذاری پاک: پردهٔ آغاز با منو، بدون ایموجی، بدون خطای کنسول', async ({ page }) => {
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

    /* منوهای عین منبع: سه دکمهٔ سرعت و دو طرح قطار */
    await expect(page.locator('#tr-diff-group .tr-menu-btn')).toHaveCount(3);
    await expect(page.locator('#tr-char-group .tr-menu-btn')).toHaveCount(2);

    /* دوباره بدون نشست: هیچ درخواست arcade روانه نمی‌شود */
    expect(failedRequests, 'صفر درخواست شکسته').toEqual([]);
    expect(consoleErrors, 'صفر خطای کنسول').toEqual([]);
  });

  test('ورود به تختهٔ جریان: شروع، صحنهٔ ریل‌ها، هفت ایستگاه، شش کلید و HUD امتیاز', async ({ page }) => {
    const consoleErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => consoleErrors.push(String(err)));

    await page.goto(TT_PAGE, { waitUntil: 'load' });
    /* سخت‌ترین سرعت منبع — جریان تولید در اپ مرورگری از تیک ۳۳۳ قطار آغاز می‌شود؛
       همین صحنهٔ کوتاه کافی است: نخستین قطار بلافاصله بیرون می‌آید */
    await page.locator('#tr-diff-group .tr-menu-btn[data-value="3"]').click();
    await page.locator('#start-btn').click();

    await expect(page.locator('#panel-game')).toBeVisible();
    const root = page.locator('#tr-root');
    await expect(root).toBeVisible();
    await expect(root).toHaveAttribute('data-phase', 'play');

    /* صحنهٔ نقشهٔ راه‌آهن از هندسهٔ ثابت هسته: بیست ریل، هر هفت ایستگاه و شش کلید */
    const board = page.locator('#tr-board');
    await expect(board).toBeVisible();
    await expect(board.locator('.tr-switch-g')).toHaveCount(6);
    await expect(board.locator('.tr-station')).toHaveCount(7);
    await expect(page.locator('#tr-train-layer')).toBeAttached();

    /* نخستین قطار جریان همان لحظه از انبار بیرون آمده است */
    await expect(board.locator('.tr-train').first()).toBeVisible();

    /* HUD عین منبع: امتیاز + کلید صدا؛ بدون «دور بعد» و بدون شمارندهٔ فشار */
    await expect(page.locator('#status-score')).toContainText('امتیاز');
    await expect(page.locator('#sound-btn')).toContainText('صدا');
    await expect(page.locator('#next-btn')).toHaveCount(0);
    await expect(page.locator('#status-round')).toHaveCount(0);

    expect(consoleErrors, 'صفر خطای کنسول').toEqual([]);
  });
});
