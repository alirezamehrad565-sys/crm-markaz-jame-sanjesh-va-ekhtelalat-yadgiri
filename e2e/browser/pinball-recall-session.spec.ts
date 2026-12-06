import { test, expect } from '@playwright/test';

// آزمون مرورگری «آینه‌های پنهان» (pinball-recall-fa) — موج ۱.۲۷.۱۴۵.
// یک دور کامل مستقل: پردهٔ آغاز → نمایش آینه‌ها → پیش‌گویی خروج → انیمیشن مسیر → دور بعد
// → خلاصه با «پایان و دیدن خلاصه». قرارداد بارنامهٔ پل به‌صورت رفتاری در
// arcade-pinball-criterion.test.ts پوشش داده می‌شود؛ پل خود مشترکِ همهٔ بازی‌هاست.

test.use({ viewport: { width: 834, height: 1112 } });

const PB_PAGE = '/arcade/pinball-recall-fa/';
const EMOJI_RE = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;

const fa = (n: number): string =>
  String(n).replace(/[0-9]/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]);

test.describe('آینه‌های پنهان — مرورگر', () => {

  test('بارگذاری پاک: پردهٔ آغاز، بدون ایموجی، بدون خطای کنسول', async ({ page }) => {
    const consoleErrors: string[] = [];
    const failedRequests: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => consoleErrors.push(String(err)));
    page.on('requestfailed', (req) => failedRequests.push(req.url()));

    const res = await page.goto(PB_PAGE, { waitUntil: 'load' });
    expect(res?.status(), 'بارگذاری صفحهٔ بازی').toBe(200);

    await expect(page.locator('#panel-intro')).toBeVisible();
    await expect(page.locator('#panel-intro')).not.toHaveText(EMOJI_RE);
    await expect(page.locator('#start-btn')).toBeVisible();

    /* دوباره بدون نشست: هیچ درخواست arcade روانه نمی‌شود */
    expect(failedRequests, 'صفر درخواست شکسته').toEqual([]);
    expect(consoleErrors, 'صفر خطای کنسول').toEqual([]);
  });

  test('یک دور کامل مستقل: نمایش آینه‌ها، پیش‌گویی، انیمیشن، دور بعد، خلاصه و رکورد', async ({ page }) => {
    test.setTimeout(60_000);
    const consoleErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => consoleErrors.push(String(err)));

    await page.goto(PB_PAGE, { waitUntil: 'load' });
    await page.locator('#start-btn').click();

    const root = page.locator('#pb-root');
    await expect(root).toBeVisible();

    /* فاز به‌خاطر‌سپاری: تختهٔ ۴×۴ یعنی ۱۶ نشانگر خروج روی حلقه */
    await expect(root).toHaveAttribute('data-phase', 'view');
    await expect(page.locator('#pb-board .pb-indicator')).toHaveCount(16);
    await expect(page.locator('#pb-board .pb-bumper-g')).toHaveCount(5);
    await expect(page.locator('#pb-bumpers .pb-bumper-g').first()).toBeVisible();
    await expect(page.locator('#status-memo')).toContainText('به‌خاطر بسپار');

    /* فاز پیش‌گویی: آینه‌ها پنهان (opacity صفر)، پیکان ورود نمایان */
    await expect(root).toHaveAttribute('data-phase', 'guess', { timeout: 6_000 });
    await expect(page.locator('#pb-bumpers .pb-bumper-g').first()).toHaveCSS('opacity', '0');
    await expect(page.locator('#pb-arrow .pb-entry')).toBeVisible();
    await expect(page.locator('#status-memo')).toContainText('توپ از کجا بیرون می‌آید');

    /* لمس یکی از نشانگرهای خروج — پیش‌گویی واقعی کودک */
    await page.locator('#pb-board .pb-indicator').first().click();
    await expect(root).toHaveAttribute('data-phase', 'result');

    /* پایان انیمیشن: دیسک نتیجه نشسته و هر پنج آینه افشا شده‌اند */
    await expect(root).toHaveAttribute('data-phase', /end|review/, { timeout: 15_000 });
    await expect(page.locator('#pb-disk circle')).toBeVisible();
    await expect(page.locator('#pb-bumpers .pb-bumper-g.pb-bumper--on')).toHaveCount(5);
    await expect(page.locator('#next-btn')).toBeVisible();

    /* دور دوم آغاز می‌شود و HUD امتیاز دور را می‌شمارد */
    await page.locator('#next-btn').click();
    await expect(root).toHaveAttribute('data-phase', 'view');
    await expect(page.locator('#status-round')).toContainText('دور ۲ از ۷');

    /* خروج زودهنگام پس از یک دور کامل — خلاصه و رکورد دستگاه */
    await page.locator('#early-finish-btn').click();
    await expect(page.locator('#panel-summary')).toBeVisible();
    await expect(page.locator('#summary-lines')).toContainText('در ۱ دور');
    /* رکورد فقط با امتیاز مثبت می‌نشیند — دورِ اشتباهِ احتمالی امتیاز صفر دارد */
    const best = await page.evaluate(() => window.localStorage.getItem('pinball-recall-fa-best-score'));
    expect(best === null || Number(best) > 0).toBe(true);

    expect(consoleErrors, 'صفر خطای کنسول').toEqual([]);
  });
});
