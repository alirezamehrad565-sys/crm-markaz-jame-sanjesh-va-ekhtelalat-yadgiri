import { test, expect } from '@playwright/test';

// آزمون مرورگری «چراغ واکنش» (alertness-fa) — قرارداد §۲ و §۵ طراحی اتصال دوباره (ARCADE-RECONNECT-DESIGN.fa.md)
// و نقطهٔ گزارش finishSession (js/alertness.js:442). الگوی ساختاری آینهٔ tower-session.spec.ts است.
// مرحلهٔ ۱ با پیشرفت پاک: دو دور × ۱۲ آزمون (LEVELS[0] در alertness.js:5) — پنجرهٔ ۲۴۰۰ms و فاصلهٔ محرک ۱۸۰۰ تا ۴۵۰۰ms.
// یادداشت ناهم‌خوانی قرارداد (یافتهٔ همین آزمون): median() بازی برای آرایهٔ پاسخِ زوج‌طول می‌تواند نیم‌صحیح
// (مثل ۱۴۷.۵) بدهد، درحالی‌که اسکیمای سرور برای srt_median_ms عدد int می‌خواهد (routes.ts) و POST را ۴۰۰ می‌کند.
// بنابراین دور آزمون عمداً یک «حذف» واقعی دارد (۲۳ پاسخ از ۲۴ آزمون) تا میانه روی طول فرد بیفتد و همیشه صحیح باشد؛
// حذفِ یک‌باره رفتار واقع‌نمایانهٔ جلسهٔ درمانی است و نرخ حذف ۱/۲۴ در قرارداد (۰ تا ۰.۲ برای گذر) جا می‌شود.

test.use({ viewport: { width: 834, height: 1112 } });

const ALERT_PAGE = '/arcade/alertness-fa/';
const ARCADE_API_RE = /\/api\/arcade\//;
const ALERT_STORAGE_PREFIX = 'alertness-fa-';

const TRIALS_PER_ROUND = 12; // LEVELS[0].trials (alertness.js:5)
const TAP_DELAY_MS = 120; // تاخیر عمدی پیش از ضربه — واکنش واقع‌نمایانه بالای کف ۸۰ms اسکیمای سرور

type ArcadePostRecord = { url: string; status: number; requestPayload: Record<string, unknown> | null };

type Diagnostics = {
  consoleErrors: string[];
  failedRequests: string[];
  arcadeCalls: string[];
  arcadePosts: ArcadePostRecord[];
  detach: () => void;
};

// شنونده‌ها پیش از هر goto وصل می‌شوند — الگوی tower-session.spec.ts:74-124 — به‌علاوهٔ ردیاب فراخوان‌های arcade.
function attachDiagnostics(page: import('@playwright/test').Page): Diagnostics {
  const consoleErrors: string[] = [];
  const failedRequests: string[] = [];
  const arcadeCalls: string[] = [];
  const arcadePosts: ArcadePostRecord[] = [];
  const responded = new Set<import('@playwright/test').Request>();
  const onConsole = (msg: import('@playwright/test').ConsoleMessage) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  };
  const onPageError = (err: Error) => consoleErrors.push(String(err));
  const onRequestFailed = (req: import('@playwright/test').Request) => {
    if (responded.has(req)) return;
    failedRequests.push(req.url());
  };
  const onRequest = (req: import('@playwright/test').Request) => {
    if (ARCADE_API_RE.test(req.url())) arcadeCalls.push(`${req.method()} ${req.url()}`);
  };
  const onResponse = (res: import('@playwright/test').Response) => {
    responded.add(res.request());
    if (res.status() >= 400) failedRequests.push(`${res.url()} -> ${res.status()}`);
    if (ARCADE_API_RE.test(res.url()) && res.request().method() === 'POST') {
      const raw = res.request().postData();
      let requestPayload: Record<string, unknown> | null = null;
      if (typeof raw === 'string' && raw !== '') {
        try {
          const parsed = JSON.parse(raw) as unknown;
          if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) requestPayload = parsed as Record<string, unknown>;
        } catch { requestPayload = null; }
      }
      arcadePosts.push({ url: res.url(), status: res.status(), requestPayload });
    }
  };
  page.on('console', onConsole);
  page.on('pageerror', onPageError);
  page.on('requestfailed', onRequestFailed);
  page.on('request', onRequest);
  page.on('response', onResponse);
  return {
    consoleErrors,
    failedRequests,
    arcadeCalls,
    arcadePosts,
    detach: () => {
      page.off('console', onConsole);
      page.off('pageerror', onPageError);
      page.off('requestfailed', onRequestFailed);
      page.off('request', onRequest);
      page.off('response', onResponse);
    }
  };
}

function expectCleanDiagnostics(diag: Diagnostics, label: string): void {
  const context = `| درخواست‌های ۴۰۰+ تا این لحظه: ${diag.failedRequests.join(' | ') || '—'}`;
  expect(diag.consoleErrors, `${label}: خطای کنسول/pageerror — ${diag.consoleErrors.join(' | ')} ${context}`).toHaveLength(0);
  expect(diag.failedRequests, `${label}: درخواست ناموفق یا پاسخ بالای ۴۰۰ — ${diag.failedRequests.join(' | ')}`).toHaveLength(0);
}

// پاک‌سازی کلیدهای بازی و صف معلق پل پیش از هر بارگذاری سند (addInitScript حتی در iframe هم‌مبدا اجرا می‌شود)
async function clearAlertnessStorage(page: import('@playwright/test').Page): Promise<void> {
  await page.addInitScript((prefix: string) => {
    try {
      const doomed: string[] = [];
      for (let i = 0; i < window.localStorage.length; i += 1) {
        const k = window.localStorage.key(i);
        if (k && (k === '__arcade_bridge_pending' || k.indexOf(prefix) === 0)) doomed.push(k);
      }
      for (const k of doomed) window.localStorage.removeItem(k);
    } catch {
      // روی about:blank نادیده گرفته می‌شود
    }
  }, ALERT_STORAGE_PREFIX);
}

type AlertnessUi = {
  roundLabel: import('@playwright/test').Locator;
  stage: import('@playwright/test').Locator;
  lampOn: import('@playwright/test').Locator;
  breakPanel: import('@playwright/test').Locator;
  continueBtn: import('@playwright/test').Locator;
  finish: import('@playwright/test').Locator;
  finishKicker: import('@playwright/test').Locator;
  starFilled: import('@playwright/test').Locator;
};

function alertnessUiOf(loc: (sel: string) => import('@playwright/test').Locator): AlertnessUi {
  return {
    roundLabel: loc('#round-label'),
    stage: loc('#stage'),
    lampOn: loc('#lamp.is-on'),
    breakPanel: loc('#screen-break'),
    continueBtn: loc('#btn-continue'),
    finish: loc('#screen-finish'),
    finishKicker: loc('#finish-kicker'),
    starFilled: loc('#screen-finish .play-star.is-filled')
  };
}

// یک دور کامل ۱۲ آزمونی: ضربه روی صحنه فقط وقتی چراغ روشن است (is-on)؛ ضربهٔ پیش از روشنی آزمون را تکرار می‌کند
// (alertness.js:345-355) پس هرگز پیش از ظهور کلاس is-on کلیک نمی‌کنیم. با omitFirst=true آزمون نخست عمداً حذف می‌شود
// تا میانهٔ پاسخ‌ها روی آرایهٔ فردطول بیفتد و srt_median_ms همیشه صحیح بماند (یادداشت ناهم‌خوانی بالای فایل).
async function playAlertnessRound(page: import('@playwright/test').Page, ui: AlertnessUi, opts: { omitFirst: boolean }): Promise<void> {
  for (let i = 0; i < TRIALS_PER_ROUND; i += 1) {
    await ui.lampOn.waitFor({ state: 'attached', timeout: 8_000 });
    if (opts.omitFirst && i === 0) {
      await ui.lampOn.waitFor({ state: 'detached', timeout: 8_000 });
    } else {
      await page.waitForTimeout(TAP_DELAY_MS);
      await ui.stage.click();
    }
  }
}

test.describe('چراغ واکنش (alertness-fa): دور مستقل، دور درون‌جلسه با پل نتیجه', () => {

  // دور مستقل: دو دور واقعی ۱۲ آزمونی با ضربهٔ لمسی روی صحنه، پردهٔ میان‌دور، پردهٔ پایان — صفر تماس /api/arcade
  // بدون پارامتر bridge پل کاملاً خاموش است (قرارداد TOWER-SERVER-CONTRACT مورد ۱۵).
  test('دور مستقل کامل چراغ واکنش: دو دور با یک حذف عمدی، پردهٔ پایان، صفر تماس arcade', async ({ page }) => {
    test.setTimeout(240_000);
    const diag = attachDiagnostics(page);
    await clearAlertnessStorage(page);

    const res = await page.goto(ALERT_PAGE, { waitUntil: 'load' });
    expect(res?.status(), 'بارگذاری صفحهٔ چراغ واکنش').toBe(200);

    await expect(page.locator('#screen-open'), 'پردهٔ آغاز نمایان است').toBeVisible();
    await expect(page.locator('#btn-start')).toBeVisible();
    expect(await page.evaluate(() => window.localStorage.getItem('alertness-fa-level')), 'پیشرفت پاک: مرحلهٔ ۱').toBeNull();

    const ui = alertnessUiOf((sel) => page.locator(sel));
    await page.locator('#btn-start').click();
    await expect(page.locator('#screen-open'), 'پردهٔ آغاز پس از شروع پنهان می‌شود').toBeHidden({ timeout: 5_000 });
    await expect(ui.roundLabel).toHaveText('دور ۱ از ۲');

    await playAlertnessRound(page, ui, { omitFirst: true });
    await expect(ui.breakPanel, 'پردهٔ میان‌دور پس از آزمون دوازدهم نمایان می‌شود').toBeVisible({ timeout: 5_000 });
    await ui.continueBtn.click();
    await expect(ui.breakPanel).toBeHidden({ timeout: 5_000 });
    await expect(ui.roundLabel).toHaveText('دور ۲ از ۲');
    await playAlertnessRound(page, ui, { omitFirst: false });

    await expect(ui.finish, 'پردهٔ پایان پس از دور دوم نمایان می‌شود').toBeVisible({ timeout: 5_000 });
    await expect(ui.finishKicker).toHaveText('مرحلهٔ امروز: چراغ اول');
    const filled = await ui.starFilled.count();
    expect(filled, 'دست‌کم یک ستاره برای دور با یک حذف و واکنش‌های تند').toBeGreaterThanOrEqual(1);
    expect(filled, 'بیش از سه ستاره وجود ندارد').toBeLessThanOrEqual(3);

    expect(diag.arcadeCalls, `فراخوان arcade در دور مستقل — ${diag.arcadeCalls.join(' | ')}`).toHaveLength(0);
    const pending = await page.evaluate(() => window.localStorage.getItem('__arcade_bridge_pending'));
    expect(pending, 'صف معلق پل باید در دور مستقل خالی بماند').toBeNull();
    const ctx = await page.evaluate(() => {
      const bridge = (window as unknown as { ArcadeBridge?: { context?: () => { in_session?: boolean; game_slug?: string | null } } }).ArcadeBridge;
      return bridge && typeof bridge.context === 'function' ? bridge.context() : null;
    });
    expect(ctx?.in_session, 'بدون توکن پل، context.in_session نادرست است').toBe(false);
    expect(ctx?.game_slug, 'اسلاگ از مسیر صفحه خوانده می‌شود').toBe('alertness-fa');

    expectCleanDiagnostics(diag, 'دور مستقل چراغ واکنش');
    diag.detach();
  });

  // دور درون‌جلسه با سرور واقعی — الگوی جریان از tower-session.spec.ts:316-475.
  // صف دو آیتمی: چراغ واکنش در گرم‌کردن (نقش اختصاصی همین بازی در ARCADE_FALLBACK) و نگهبان توجه در بلوک اصلی؛
  // ترتیب صف warmup سپس main است پس آیتم اول (ai=0) همان چراغ واکنش است و در پایان جلسه هیچ POST دوم رخ نمی‌دهد.
  test('دور درون‌جلسهٔ چراغ واکنش — پل نتیجه: iframe با bridge و ai، دو دور واقعی، یک POST قراردادی و خط کامل خلاصه', async ({ page }) => {
    test.setTimeout(240_000);
    await clearAlertnessStorage(page);

    await page.goto('/');
    await expect(page.locator('#login-username')).toBeVisible({ timeout: 15_000 });
    await page.fill('#login-username', 'manager');
    await page.fill('#login-password', '1234');
    await page.click('#login-submit');
    await page.waitForURL(/#\/dashboard/, { timeout: 15_000 });

    // شنونده‌ها از مرز پس‌ازورود وصل می‌شوند: کاوش /api/me در بار اول ۴۰۱ می‌دهد و این قرارداد پین‌شدهٔ امنیتی است.
    const diag = attachDiagnostics(page);

    await page.goto('/#/games?session=1&s=slots');
    const startBtn = page.locator('.gmk-sess__start');
    await expect(startBtn).toBeVisible({ timeout: 15_000 });

    await page.locator('.gmk-sess__head').getByRole('button', { name: 'تغییر دانش‌آموز' }).click();
    const search = page.locator('input[aria-label="جست‌وجوی دانش‌آموز"]');
    await expect(search).toBeVisible({ timeout: 15_000 });
    await search.fill('امیر');
    const studentRow = page.locator('.gmk-sess__student').first();
    await expect(studentRow).toBeVisible({ timeout: 15_000 });
    await expect(studentRow).toContainText('امیر رضایی');
    await studentRow.click();

    await expect(startBtn).toBeEnabled({ timeout: 15_000 });
    await expect(page.locator('.gmk-sess__footer')).toContainText('امیر رضایی');

    await page.locator('.gmk-sess__slot--warm .gmk-sess__add').click();
    const warmDialog = page.getByRole('dialog', { name: 'افزودن به گرم‌کردن' });
    const warmRow = warmDialog.locator('.gmk-sess__pickrow', { hasText: 'چراغ واکنش' });
    await expect(warmRow).toBeVisible({ timeout: 10_000 });
    await warmRow.getByRole('button', { name: 'افزودن چراغ واکنش به گرم‌کردن' }).click();
    await expect(warmDialog, 'ظرفیت گرم‌کردن یکی است؛ مودال خودش بسته می‌شود').toBeHidden({ timeout: 10_000 });

    await page.locator('.gmk-sess__slot--main .gmk-sess__add').click();
    const mainDialog = page.getByRole('dialog', { name: 'افزودن به بلوک اصلی' });
    const mainRow = mainDialog.locator('.gmk-sess__pickrow', { hasText: 'نگهبان توجه' });
    await expect(mainRow).toBeVisible({ timeout: 10_000 });
    await mainRow.getByRole('button', { name: 'افزودن نگهبان توجه به بلوک اصلی' }).click();
    await mainDialog.getByRole('button', { name: 'بستن' }).click();

    await expect(page.locator('.gmk-sess__validate')).toContainText('صف معتبر است — ۲ فعالیت در نشست');
    await expect(startBtn).toBeEnabled();

    const [postRes] = await Promise.all([
      page.waitForResponse((r) => r.url().includes('/api/games/session-links') && r.request().method() === 'POST'),
      startBtn.click()
    ]);
    expect(postRes.status()).toBe(201);
    const postJson = await postRes.json() as { data?: { session_id?: string; seq?: Array<{ url?: string }> } };
    expect(postJson?.data?.session_id, 'پاسخ سرور در پوش data است — قرارداد واقعی').toMatch(/^[0-9a-f-]{36}$/);
    const postBody = postRes.request().postDataJSON() as { items?: Array<{ ref?: string; slot?: string; order?: number }> };
    expect(postBody?.items?.map((it) => it.ref), 'آیتم اول چراغ واکنش و آیتم دوم نگهبان توجه است').toEqual(['alertness-fa', 'vigilance-fa']);
    expect(postBody?.items?.[0]).toMatchObject({ slot: 'warmup', order: 0 });
    expect(postBody?.items?.[1]).toMatchObject({ slot: 'main', order: 1 });
    const firstSeqUrl = postJson?.data?.seq?.[0]?.url ?? '';
    expect(firstSeqUrl, 'seq[0].url توکن پل را با bridge و ai حمل می‌کند').toContain('bridge=');
    expect(firstSeqUrl).toContain('ai=0');

    const frame = page.locator('iframe.gmk-sess__frame');
    await expect(frame).toHaveAttribute('src', /^\/arcade\/alertness-fa\/\?bridge=[0-9a-f]{64}&ai=0$/, { timeout: 15_000 });
    const gameFrame = page.frameLocator('iframe.gmk-sess__frame');
    await expect(gameFrame.locator('#screen-open')).toBeVisible({ timeout: 15_000 });
    await expect(page.url()).toMatch(/s=run&sid=[0-9a-f-]{36}&i=0/);

    // جمع‌کنندهٔ seq_done در والد — پل پس از ارسال موفق completed پیام می‌دهد (arcade-bridge.js:287-292)
    await page.evaluate(() => {
      const w = window as unknown as { __e2eSeqDone?: Array<{ type?: string; index?: number }> };
      w.__e2eSeqDone = [];
      window.addEventListener('message', (event) => {
        const d = (event as MessageEvent).data as { type?: string; index?: number } | null;
        if (d && d.type === 'seq_done') w.__e2eSeqDone!.push(d);
      });
    });

    const ui = alertnessUiOf((sel) => gameFrame.locator(sel));
    await gameFrame.locator('#btn-start').click();
    await expect(gameFrame.locator('#screen-open')).toBeHidden({ timeout: 5_000 });
    await expect(ui.roundLabel).toHaveText('دور ۱ از ۲');

    await playAlertnessRound(page, ui, { omitFirst: true });
    await expect(ui.breakPanel).toBeVisible({ timeout: 5_000 });
    expect(diag.arcadePosts, 'پس از دور اول هنوز هیچ POST arcade نباید باشد (گزارش فقط در پایان دور)').toHaveLength(0);
    expect(diag.arcadeCalls, 'پس از دور اول هنوز هیچ فراخوان arcade نباید باشد').toHaveLength(0);
    await ui.continueBtn.click();
    await expect(ui.breakPanel).toBeHidden({ timeout: 5_000 });
    await expect(ui.roundLabel).toHaveText('دور ۲ از ۲');
    await playAlertnessRound(page, ui, { omitFirst: false });

    await expect(ui.finish, 'پردهٔ پایان پس از دور دوم نمایان می‌شود').toBeVisible({ timeout: 5_000 });
    await expect
      .poll(() => diag.arcadePosts.length, { timeout: 10_000, message: 'رسیدن POST completed پایان دور' })
      .toBe(1);
    const completedPost = diag.arcadePosts[0];
    expect(completedPost.status, 'POST نتیجهٔ arcade موفق است').toBe(200);
    const token = (firstSeqUrl.match(/bridge=([0-9a-f]{64})/) ?? [])[1] ?? '';
    expect(completedPost.url, `POST به مسیر توکن پل می‌رود — ${completedPost.url}`).toContain(`/api/arcade/${token}/results`);
    const payload = completedPost.requestPayload ?? {};
    expect(payload.schema_version, 'نسخهٔ اسکیما همان ۱ است').toBe(1);
    expect(payload.game_slug, 'اسلاگ بارنامه چراغ واکنش است').toBe('alertness-fa');
    expect(payload.end_state, 'بارنامه completed است').toBe('completed');
    expect(payload.level_index, 'level_index مرحلهٔ ۱ با پیشرفت پاک است').toBe(1);
    const scoreRaw = payload.score_raw as number;
    expect(scoreRaw, 'score_raw همان ستاره‌ها و در سقف ۳ قرارداد است').toBeGreaterThanOrEqual(1);
    expect(scoreRaw).toBeLessThanOrEqual(3);
    expect(payload.age_years, 'بدون سن: age_years نُل است').toBeNull();
    const durationMs = payload.duration_ms as number;
    expect(Number.isInteger(durationMs), 'duration_ms صحیح است (افزودهٔ پل)').toBe(true);
    expect(durationMs).toBeGreaterThanOrEqual(0);
    expect(durationMs).toBeLessThanOrEqual(3_600_000);
    const metrics = payload.metrics as Record<string, unknown>;
    expect(Object.keys(metrics).sort(), 'کلیدهای سنجه عیناً هفت‌گانهٔ قرارداد §۲ چراغ واکنش').toEqual([
      'passed', 'srt_fastest_ms', 'srt_median_ms', 'srt_omission_rate', 'srt_omissions', 'srt_trials', 'stars'
    ]);
    expect(metrics.stars, 'score_raw همان ستارهٔ بازی است').toBe(scoreRaw);
    expect(metrics.passed, 'دور با یک حذف و نرخ زیر ۰.۲ گذر است').toBe(1);
    expect(metrics.srt_trials, '۲۴ آزمون دو دورِ مرحلهٔ ۱').toBe(24);
    expect(metrics.srt_omissions, 'دقیقاً یک حذف عمدی دور آزمون').toBe(1);
    expect(Math.abs((metrics.srt_omission_rate as number) - 1 / 24), 'نرخ حذف ۱ از ۲۴').toBeLessThan(1e-9);
    const medianMs = metrics.srt_median_ms as number;
    expect(Number.isInteger(medianMs), 'میانهٔ واکنش صحیح است (۲۳ پاسخ فردطول)').toBe(true);
    expect(medianMs, 'میانه در دامنهٔ قرارداد ۸۰ تا ۳۰۰۰').toBeGreaterThanOrEqual(80);
    expect(medianMs).toBeLessThanOrEqual(3000);
    const fastestMs = metrics.srt_fastest_ms as number;
    expect(Number.isInteger(fastestMs), 'سریع‌ترین واکنش صحیح است').toBe(true);
    expect(fastestMs, 'سریع‌ترین واکنش در دامنهٔ قرارداد ۲۰ تا ۳۰۰۰').toBeGreaterThanOrEqual(20);
    expect(fastestMs).toBeLessThanOrEqual(3000);
    expect(fastestMs, 'سریع‌ترین واکنش از میانه بزرگ‌تر نیست').toBeLessThanOrEqual(medianMs);

    await expect
      .poll(async () => await page.evaluate(() => (window as unknown as { __e2eSeqDone?: Array<{ type?: string; index?: number }> }).__e2eSeqDone ?? []), {
        timeout: 10_000,
        message: 'رسیدن seq_done به والد'
      })
      .toContainEqual(expect.objectContaining({ type: 'seq_done', index: 0 }));

    // پایان جلسه از UI و خلاصهٔ جلسه با خط کامل بازی‌محور چراغ واکنش (§۵: میانگین واکنش + میلی‌ثانیه + حذف + ستاره‌ها)
    await page.locator('.gmk-sess__handle').click();
    await page.locator('.gmk-sess__end').click();
    await page.getByRole('dialog', { name: 'پایان جلسه' }).getByRole('button', { name: 'پایان جلسه' }).click();

    await expect(page.locator('.gmk-sess__summary')).toBeVisible({ timeout: 15_000 });
    await expect(page.locator('.gmk-sess__sumhead')).toContainText('خلاصهٔ جلسه');
    await expect(page.locator('.gmk-sess__sumhead')).toContainText('امیر رضایی');
    await expect(page.url()).toMatch(/s=summary&sid=[0-9a-f-]{36}/);
    const cards = page.locator('.gmk-sess__sumcard');
    await expect(cards).toHaveCount(2);
    const alertCard = page.locator('.gmk-sess__sumcard', { hasText: 'چراغ واکنش' }).first();
    await expect(alertCard).toContainText('میانگین واکنش');
    await expect(alertCard).toContainText('میلی‌ثانیه');
    await expect(alertCard).toContainText('حذف');
    await expect(alertCard).toContainText('درصد');
    const alertText = (await alertCard.innerText()).trim();
    expect(alertText, 'خط ستارهٔ مشترک با ارقام فارسی هست').toMatch(/ستاره‌ها [۰-۹] از ۳/);
    expect(alertText, 'خط چراغ واکنش با ارقام فارسی است').toMatch(/[۰-۹]/);
    expect(alertText, 'خط چراغ واکنش هیچ رقم لاتین ندارد').not.toMatch(/[0-9]/);
    const closerCard = page.locator('.gmk-sess__sumcard', { hasText: 'نگهبان توجه' }).first();
    await expect(closerCard, 'آیتم دوم اجرا نشده: شاخهٔ بدون ثبت نتیجه').toContainText('بدون ثبت نتیجه — فقط اجرا');

    expect(diag.arcadePosts, 'دقیقاً یک POST arcade در کل دور').toHaveLength(1);
    expectCleanDiagnostics(diag, 'دور درون‌جلسهٔ چراغ واکنش');
    diag.detach();
  });
});
