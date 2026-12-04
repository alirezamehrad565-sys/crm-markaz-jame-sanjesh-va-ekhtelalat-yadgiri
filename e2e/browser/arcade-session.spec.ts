import { test, expect } from '@playwright/test';

const ARCADE_PAGES = [
  { slug: 'alertness-fa', intro: 'screen-open', start: 'btn-start', map: 'level-map', stage: 'screen-play' },
  { slug: 'vigilance-fa', intro: 'vg-intro', start: 'vg-start', map: 'vg-map', stage: 'vg-game' },
  { slug: 'stop-signal-fa', intro: 'screen-open', start: 'btn-start', map: 'level-map', stage: 'screen-play' },
  { slug: 'memory-match-fa', intro: 'panel-open', start: 'start-btn', map: 'mm-dots', stage: 'panel-board' },
  { slug: 'spatial-nback-fa', intro: 'panel-intro', start: 'start-btn', map: 'nback-dots', stage: 'panel-game' },
  { slug: 'tower-fa', intro: 'tower-open', start: 'tower-start', map: 'tower-map-open', stage: 'tower-play' },
  { slug: 'trail-fa', intro: 'trail-open', start: 'trail-start', map: 'trail-map-open', stage: 'trail-board' },
  { slug: 'tangram-fa', intro: 'tangram-open', start: 'tangram-start', map: 'tangram-map-open', stage: null },
  { slug: 'pursuit-rotor-fa', intro: 'screen-open', start: 'btn-start', map: 'level-map', stage: 'screen-play' },
  { slug: '2048-fa', intro: 'dk-open', start: 'dk-start', map: 'dk-map', stage: null }
];

const EMOJI_RE = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;

type QueueItem = { ref: string; slot: string; order: number };

test.use({ viewport: { width: 834, height: 1112 } });

test.describe('پوشش e2e مرورگری بازی‌ها و حالت جلسه', () => {

  test('۱۰ صفحهٔ آرکید روی تبلت: بارگذاری پاک، پردهٔ آغاز، نقشهٔ مراحل، بدون ایموجی', async ({ page }) => {
    test.setTimeout(120_000);
    for (const entry of ARCADE_PAGES) {
      const consoleErrors: string[] = [];
      const failedRequests: string[] = [];
      const onConsole = (msg: import('@playwright/test').ConsoleMessage) => {
        if (msg.type() === 'error') consoleErrors.push(msg.text());
      };
      const onPageError = (err: Error) => consoleErrors.push(String(err));
      const onRequestFailed = (req: import('@playwright/test').Request) => failedRequests.push(req.url());
      const onResponse = (res: import('@playwright/test').Response) => {
        if (res.status() >= 400) failedRequests.push(`${res.url()} -> ${res.status()}`);
      };
      page.on('console', onConsole);
      page.on('pageerror', onPageError);
      page.on('requestfailed', onRequestFailed);
      page.on('response', onResponse);

      const res = await page.goto(`/arcade/${entry.slug}/`, { waitUntil: 'load' });
      expect(res?.status(), `بارگذاری ${entry.slug}`).toBe(200);

      const intro = page.locator(`#${entry.intro}`);
      await expect(intro, `پردهٔ آغاز ${entry.slug}`).toBeVisible();
      const startBtn = page.locator(`#${entry.start}`);
      await expect(startBtn, `دکمهٔ شروع ${entry.slug}`).toBeVisible();

      const mapChildren = await page.locator(`#${entry.map} > *`).count();
      expect(mapChildren, `نقشهٔ مراحل ${entry.slug}`).toBeGreaterThan(0);

      const html = await page.content();
      expect(html, `ایموجی در ${entry.slug}`).not.toMatch(EMOJI_RE);

      await startBtn.click();
      await expect(intro, `پردهٔ آغاز پس از شروع در ${entry.slug}`).toBeHidden();
      if (entry.stage) {
        await expect(page.locator(`#${entry.stage}`), `صحنهٔ اجرای ${entry.slug}`).toBeVisible();
      }

      expect(consoleErrors, `خطای کنسول ${entry.slug}: ${consoleErrors.join(' | ')}`).toHaveLength(0);
      expect(failedRequests, `درخواست ناموفق ${entry.slug}: ${failedRequests.join(' | ')}`).toHaveLength(0);

      page.off('console', onConsole);
      page.off('pageerror', onPageError);
      page.off('requestfailed', onRequestFailed);
      page.off('response', onResponse);
    }
  });

  test('جریان واقعی حالت جلسه: نشست سرور واقعی، iframe رندر واقعی، پایان و خلاصهٔ پایانی', async ({ page }) => {
    test.setTimeout(120_000);

    await page.goto('/');
    await expect(page.locator('#login-username')).toBeVisible({ timeout: 15_000 });
    await page.fill('#login-username', 'manager');
    await page.fill('#login-password', '1234');
    await page.click('#login-submit');
    await page.waitForURL(/#\/dashboard/, { timeout: 15_000 });

    await page.goto('/#/games');
    const sessionTab = page.locator('button[data-tab="session"]');
    await expect(sessionTab).toBeVisible({ timeout: 15_000 });
    await sessionTab.click();

    const search = page.locator('input[aria-label="جست‌وجوی دانش‌آموز"]');
    await expect(search).toBeVisible({ timeout: 15_000 });

    // قرارداد تازهٔ دکمهٔ شروع (public/assets/js/views/session-mode.js:726 — startBtn.disabled = !state.childId،
    // پین‌شده در src/__tests__/front-session-mode.test.ts:135-140): نمای اسلات‌ها با ورود عمیق و
    // بدون انتخاب دانش‌آموز، دکمهٔ شروع باید غیرفعال باشد.
    await page.goto('/#/games?session=1&s=slots');
    const startBtn = page.locator('.gmk-sess__start');
    await expect(startBtn).toBeVisible({ timeout: 15_000 });
    await expect(startBtn).toBeDisabled();
    await expect(page.locator('.gmk-sess__footer')).toContainText('دانش‌آموز: —');

    await page.locator('.gmk-sess__head').getByRole('button', { name: 'تغییر دانش‌آموز' }).click();
    await expect(search).toBeVisible({ timeout: 15_000 });
    await search.fill('امیر');
    const studentRow = page.locator('.gmk-sess__student').first();
    await expect(studentRow).toBeVisible({ timeout: 15_000 });
    await expect(studentRow).toContainText('امیر رضایی');
    await studentRow.click();

    // پس از انتخاب دانش‌آموز، childId ست شده و دکمهٔ شروع حتی با صف خالی فعالی است؛
    // پیش از نخستین تلاشِ شروع فقط پیام راهنما می‌آید.
    await expect(startBtn).toBeEnabled();
    await expect(page.locator('.gmk-sess__validate')).toContainText('برای شروع، دست‌کم دو فعالیت به خط جلسه اضافه کنید.');
    await expect(page.locator('.gmk-sess__footer')).toContainText('امیر رضایی');

    // تلاش شروع با صف خالی تنها پیام خطای قرمز خام را آشکار می‌کند (startAttempted) — هیچ POST رخ نمی‌دهد.
    await startBtn.click();
    await expect(page.locator('.gmk-sess__validate')).toContainText('حداقل دو فعالیت لازم است');

    await page.locator('.gmk-sess__suggest').click();
    await page.locator('.gmk-sess__band', { hasText: '۴ تا ۶ سال' }).click();

    await expect(page.locator('.gmk-sess__validate')).toContainText('صف معتبر است — ۳ فعالیت در نشست');
    await expect(page.locator('.gmk-sess__footer')).toContainText('۳ فعالیت');
    await expect(page.locator('.gmk-sess__footer')).toContainText('حدود ۱۴ تا ۲۸ دقیقه');
    await expect(startBtn).toBeEnabled();

    const [postRes] = await Promise.all([
      page.waitForResponse((res) => res.url().includes('/api/games/session-links') && res.request().method() === 'POST'),
      startBtn.click()
    ]);
    expect(postRes.status()).toBe(201);
    const postJson = await postRes.json() as { data?: { session_id?: string } };
    expect(postJson?.data?.session_id, 'پاسخ سرور در پوش data است — قرارداد واقعی').toMatch(/^[0-9a-f-]{36}$/);
    const postBody = JSON.parse(postRes.request().postData() ?? '{}') as { items?: QueueItem[] };
    expect(postBody?.items?.map((it) => it.ref)).toEqual(['alertness-fa', 'memory-match-fa', 'pursuit-rotor-fa']);
    expect(postBody?.items?.every((it) => typeof it.slot === 'string' && typeof it.order === 'number')).toBe(true);

    const frame = page.locator('iframe.gmk-sess__frame');
    // قرارداد تازهٔ seq (service.ts:1889): هر فعالیت url مستقل با توکن پل اختصاصی — /arcade/<slug>/?bridge=<64hex>&ai=<i>
    await expect(frame).toHaveAttribute('src', /^\/arcade\/alertness-fa\/\?bridge=[0-9a-f]{64}&ai=0$/, { timeout: 15_000 });
    await expect(page.frameLocator('iframe.gmk-sess__frame').locator('#screen-open')).toBeVisible({ timeout: 15_000 });
    await expect(page.url()).toMatch(/s=run&sid=[0-9a-f-]{36}&i=0/);
    const live = await page.evaluate(() => JSON.parse(sessionStorage.getItem('gmk_session_live') ?? 'null') as { session_id?: string; seq?: unknown[] } | null);
    expect(live?.session_id, 'شناسهٔ نشست واقعی در گنجینهٔ زنده ذخیره شد').toMatch(/^[0-9a-f-]{36}$/);
    expect(Array.isArray(live?.seq) && (live?.seq?.length ?? 0) === 3).toBe(true);

    await page.locator('.gmk-sess__handle').click();
    await expect(page.locator('.gmk-sess__now')).toContainText('فعالیت ۱ از ۳');
    await expect(page.locator('.gmk-sess__dot')).toHaveCount(3);

    await page.locator('.gmk-sess__next').click();
    await expect(frame).toHaveAttribute('src', /^\/arcade\/memory-match-fa\/\?bridge=[0-9a-f]{64}&ai=1$/, { timeout: 15_000 });
    await page.locator('.gmk-sess__handle').click();
    await expect(page.locator('.gmk-sess__now')).toContainText('فعالیت ۲ از ۳');

    await page.locator('.gmk-sess__next').click();
    await expect(frame).toHaveAttribute('src', /^\/arcade\/pursuit-rotor-fa\/\?bridge=[0-9a-f]{64}&ai=2$/, { timeout: 15_000 });
    await page.locator('.gmk-sess__handle').click();
    await expect(page.locator('.gmk-sess__now')).toContainText('فعالیت ۳ از ۳');
    await expect(page.locator('.gmk-sess__next')).toBeHidden();

    await page.locator('.gmk-sess__end').click();
    await page.locator('.modal').getByRole('button', { name: 'پایان جلسه' }).click();

    await expect(page.locator('.gmk-sess__summary')).toBeVisible({ timeout: 15_000 });
    await expect(page.locator('.gmk-sess__sumhead')).toContainText('خلاصهٔ جلسه');
    await expect(page.locator('.gmk-sess__sumhead')).toContainText('امیر رضایی');
    const cards = page.locator('.gmk-sess__sumcard');
    await expect(cards).toHaveCount(3);
    await expect(page.locator('.gmk-sess__sumcard--noreg')).toHaveCount(3);
    // قرارداد نتیجهٔ arcade (arcadeResultLineOf(title, r) ?? «بدون ثبت نتیجه — فقط اجرا»):
    // در این جریان هیچ بازی تا انتها اجرا نشده و سرور ردیف نتیجه نمی‌دهد → شاخهٔ «بدون نتیجه» پین می‌شود.
    const cardTitles = ['چراغ واکنش', 'جفت‌یاب چهره‌ها', 'دنبال‌رو'];
    for (let i = 0; i < 3; i += 1) {
      await expect(cards.nth(i)).toContainText(cardTitles[i]);
      await expect(cards.nth(i)).toContainText('فعالیت مستقل');
      await expect(cards.nth(i)).toContainText('بدون ثبت نتیجه — فقط اجرا');
    }
    await expect(page.locator('.gmk-sess__sumhead')).toContainText('مجموع ستاره‌های این جلسه: ۰');
    await expect(page.url()).toMatch(/s=summary&sid=[0-9a-f-]{36}/);
  });

  test.describe('برج با لمس', () => {
    test.use({ hasTouch: true });

    test('برج برنامه‌ریزی: نوارهای ستونی ≥۴۸ پیکسل بدون هم‌پوشانی و حل سطح ۱ با ضربهٔ انتخاب-رهاکردن', async ({ page }) => {
      await page.goto('/arcade/tower-fa/', { waitUntil: 'load' });
      const intro = page.locator('#tower-open');
      await expect(intro).toBeVisible();
      await expect(page.locator('#tower-start')).toBeVisible();
      await expect(page.locator('#tower-map-open > *').first()).toBeVisible();

      await page.locator('#tower-start').tap();
      await expect(intro).toBeHidden();

      const zones = page.locator('#tower-play .peg-zone');
      await expect(zones).toHaveCount(3);
      const boxes: Array<{ x: number; width: number }> = [];
      for (let i = 0; i < 3; i += 1) {
        const box = await zones.nth(i).boundingBox();
        expect(box, `کادر میلهٔ ${i + 1}`).not.toBeNull();
        boxes.push({ x: box!.x, width: box!.width });
        expect(box!.width, `عرض میلهٔ ${i + 1}`).toBeGreaterThanOrEqual(48);
      }
      const sorted = [...boxes].sort((a, b) => a.x - b.x);
      for (let i = 0; i < 2; i += 1) {
        expect(sorted[i].x + sorted[i].width, `هم‌پوشانی میله‌های ${i + 1} و ${i + 2}`).toBeLessThanOrEqual(sorted[i + 1].x + 1);
      }

      await expect(page.locator('#tower-level')).toHaveText('سطح ۱ از ۶');
      await expect(page.locator('#tower-problem')).toHaveText('مسألهٔ ۱ از ۲');
      await expect(page.locator('#tower-moves')).toHaveText('حرکت‌های تو: ۰');

      const peg0 = zones.nth(0);
      const peg1 = zones.nth(1);
      const peg2 = zones.nth(2);

      await peg0.tap();
      await expect(peg0).toHaveAttribute('aria-pressed', 'true');
      await peg2.tap();
      await expect(peg0).toHaveAttribute('aria-pressed', 'false');
      await expect(page.locator('#tower-moves')).toHaveText('حرکت‌های تو: ۱');

      await peg0.tap();
      await peg1.tap();
      await expect(page.locator('#tower-moves')).toHaveText('حرکت‌های تو: ۲');
      await expect(page.locator('#tower-problem')).toHaveText('مسألهٔ ۲ از ۲', { timeout: 5_000 });

      await peg0.tap();
      await peg1.tap();
      await expect(page.locator('#tower-moves')).toHaveText('حرکت‌های تو: ۱');

      await peg0.tap();
      await peg2.tap();
      await expect(page.locator('#tower-moves')).toHaveText('حرکت‌های تو: ۲');

      await expect(page.locator('#tower-level-done')).toBeVisible({ timeout: 5_000 });
      await expect(page.locator('#tower-next')).toBeVisible();
      await expect(page.locator('#tower-next')).toHaveText('سطح بعد');
      await expect(page.locator('#tower-level-note')).toContainText('کمینهٔ ممکن: ۴');
    });
  });
});
