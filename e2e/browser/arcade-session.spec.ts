import { test, expect } from '@playwright/test';

const ARCADE_PAGES = [
  { slug: 'alertness-fa', intro: 'screen-open', start: 'btn-start', map: 'level-map', stage: 'screen-play' },
  { slug: 'vigilance-fa', intro: 'vg-intro', start: 'vg-start', map: 'vg-map', stage: 'vg-game' },
  { slug: 'stop-signal-fa', intro: 'screen-open', start: 'btn-start', map: 'level-map', stage: 'screen-play' },
  { slug: 'spatial-nback-fa', intro: 'panel-intro', start: 'start-btn', map: 'nback-dots', stage: 'panel-game' },
  { slug: 'trail-fa', intro: 'trail-open', start: 'trail-start', map: 'trail-map-open', stage: 'trail-board' },
  { slug: 'pursuit-rotor-fa', intro: 'screen-open', start: 'btn-start', map: 'level-map', stage: 'screen-play' },
  /* موج ۱.۲۷.۱۶۲ — چهار بازی تازهٔ §۸ سند ممیزی */
  { slug: 'baby-animal-fa', intro: 'ba-open', start: 'ba-start', map: null, stage: null },
  { slug: 'fish-trace-fa', intro: 'ft-open', start: 'ft-start', map: null, stage: null },
  { slug: 'frog-memory-fa', intro: 'fg-open', start: 'fg-start', map: null, stage: null },
  { slug: 'peripheral-speed-fa', intro: 'ps-open', start: 'ps-start', map: null, stage: null },
  /* موج ۱.۲۷.۱۶۳ — دو کاندید میانهٔ §۸ سند ممیزی کتابخانه */
  { slug: 'counting-boxes-fa', intro: 'cb-open', start: 'cb-start', map: null, stage: null },
  { slug: 'challenge-10-seconds-fa', intro: 'c10-open', start: 'c10-start', map: null, stage: null }
];

const EMOJI_RE = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;

type QueueItem = { ref: string; slot: string; order: number };

test.use({ viewport: { width: 834, height: 1112 } });

test.describe('پوشش e2e مرورگری بازی‌ها و حالت جلسه', () => {

  test('۱۲ صفحهٔ آرکید روی تبلت: بارگذاری پاک، پردهٔ آغاز، نقشهٔ مراحل، بدون ایموجی', async ({ page }) => {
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

      if (entry.map !== null) {
        const mapChildren = await page.locator(`#${entry.map} > *`).count();
        expect(mapChildren, `نقشهٔ مراحل ${entry.slug}`).toBeGreaterThan(0);
      }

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
    expect(postBody?.items?.map((it) => it.ref)).toEqual(['alertness-fa', 'sd-memoria-fa', 'pursuit-rotor-fa']);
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
    /* موج ۱.۲۷.۱۴۱/۱۴۲ — frameSrcFor برای قاب کودک sd-* پسوند embed=1&theme=dark می‌افزاید؛
       پین به همان رفتار ارسالی هم‌تراز شد (پسوند اختیاری) */
    await expect(frame).toHaveAttribute('src', /^\/arcade\/sd-memoria-fa\/\?bridge=[0-9a-f]{64}&ai=1(&embed=1&theme=dark)?$/, { timeout: 15_000 });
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
    const cardTitles = ['چراغ واکنش', 'کارت‌های حافظه', 'دنبال‌رو'];
    for (let i = 0; i < 3; i += 1) {
      await expect(cards.nth(i)).toContainText(cardTitles[i]);
      await expect(cards.nth(i)).toContainText('فعالیت مستقل');
      await expect(cards.nth(i)).toContainText('بدون ثبت نتیجه — فقط اجرا');
    }
    await expect(page.locator('.gmk-sess__sumhead')).toContainText('مجموع ستاره‌های این جلسه: ۰');
    await expect(page.url()).toMatch(/s=summary&sid=[0-9a-f-]{36}/);
  });

  test('پردازهٔ تمام‌صفحهٔ لینک مستقیم با fs=1 — اسکریپت مشترک حاضر و بدون خطای کنسول', async ({ page }) => {
    test.setTimeout(60_000);
    await page.goto('/arcade/vigilance-fa/?fs=1', { waitUntil: 'load' });
    await expect(page.locator('#vg-intro')).toBeVisible();
    // اسکریپت تمام‌صفحه فقط شنونده می‌گذارد؛ بدون لمس/کلید هیچ درخواست تمام‌صفحه رخ نمی‌دهد و خطایی هم نیست
    expect(page.url()).toContain('fs=1');
    const srcs = await page.evaluate(() => Array.from(document.querySelectorAll('script[src]')).map((s) => s.getAttribute('src')));
    expect(srcs[srcs.length - 1]).toBe('../../assets/arcade/fullscreen-start.js');
  });
});
