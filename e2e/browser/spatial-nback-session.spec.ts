import { test, expect } from '@playwright/test';

// آزمون مرورگری «حافظهٔ مکان» (spatial-nback-fa) — آینهٔ ساختاری tower-session.spec.ts بر مبنای
// docs/games/design/ARCADE-RECONNECT-DESIGN.fa.md (§۲ کلیدهای metrics، §۳ نقطهٔ گزارش showSummary،
// §۵ خط نمایش، §۶-۴ دور مستقل و دور درون‌جلسه). نقطهٔ گزارش: showSummary (js/spatial-nback.js:312-328).
// حل واقعی بلاک یک‌پشتی: خواندن خانهٔ روشن شبکهٔ ۳×۳ از DOM پس از تغییر چیپ «آزمون n از ۱۲» و
// ضربهٔ واقعی روی دکمهٔ «همسان بود» فقط وقتی خانهٔ جاری برابر خانهٔ آزمون پیشین است (هدف n=1).
// خروج زودهنگام: پس از گذر بلاک نخست و آغاز سطح بعد، دکمهٔ «پایان و دیدن خلاصه» (#finish-btn)
// showSummary را می‌بندد و گزارش از آخرین بلاک کامل‌شده می‌رود (level_index = ۱) —
// خروج با صفر بلاک کامل‌شده گزارشی نمی‌فرستد، پس بلاک اول حتماً کامل و گذر می‌شود.

test.use({ viewport: { width: 834, height: 1112 } });

const NB_PAGE = '/arcade/spatial-nback-fa/';
const ARCADE_API_RE = /\/api\/arcade\//;
// کلیدهای localStorage بازی با پیشوند NS = 'spatial-nback-fa-' (js/spatial-nback.js:11) به‌علاوهٔ صف معلق پل
const NB_STORAGE_KEYS = ['spatial-nback-fa-fa-level', 'spatial-nback-fa-best-level', 'spatial-nback-fa-age', '__arcade_bridge_pending'];

const FA_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];
const fa = (n: number): string => String(n).replace(/[0-9]/g, (d) => FA_DIGITS[Number(d)]);

const NB_TRIALS = 12; // LEVELS[0].trials (js/spatial-nback.js:44)
const NB_SCORED = NB_TRIALS - 1; // بلاک n=1: آزمون‌های نمره‌پذیر از آزمون دوم به بعد
const NB_MAX_ATTEMPTS = 3; // حداکثر تکرار بلاک در نبودِ هدف در دنبالهٔ تصادفی (گذر: دقت ≥ ۰.۸ و دست‌کم یک hit)

type ArcadePostRecord = { url: string; status: number; requestPayload: Record<string, unknown> | null };

type Diagnostics = {
  consoleErrors: string[];
  failedRequests: string[];
  arcadeCalls: string[];
  arcadePosts: ArcadePostRecord[];
  detach: () => void;
};

// شنونده‌ها پیش از هر goto وصل می‌شوند — الگوی tower-session.spec.ts:74-124 — به‌علاوهٔ ردیاب فراخوان‌های arcade.
// درخواست‌های iframe هم‌مبدا از رویدادهای سطح page عبور می‌کنند، پس ردیابی پل نیز همین‌جا کامل است.
function attachDiagnostics(page: import('@playwright/test').Page): Diagnostics {
  const consoleErrors: string[] = [];
  const failedRequests: string[] = [];
  const arcadeCalls: string[] = [];
  const arcadePosts: ArcadePostRecord[] = [];
  // درخواست‌هایی که پاسخ گرفته‌اند دوباره requestfailed ثبت نمی‌شوند — آرتیفکت قطع اتصالِ keepalive پس از
  // رویداد response (واگرایی teardown ناوبری) شکست واقعی نیست؛ فقط درخواستِ بی‌پاسخ شکست است.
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

// پاک‌سازی کلیدها پیش از هر بارگذاری سند (addInitScript پیش از اسکریپت‌های صفحه اجرا می‌شود، حتی در iframe هم‌مبدا)
async function clearNbackStorage(page: import('@playwright/test').Page): Promise<void> {
  await page.addInitScript((keys: string[]) => {
    try {
      for (const k of keys) window.localStorage.removeItem(k);
    } catch {
      // روی about:blank نادیده گرفته می‌شود
    }
  }, NB_STORAGE_KEYS);
}

// قاب بازی — در دور مستقل خودِ صفحه است و در دور درون‌جلسه iframe با src قراردادی
async function gameFrameOf(page: import('@playwright/test').Page, slug: string, timeoutMs = 15_000): Promise<import('@playwright/test').Frame> {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const frame = page.frames().find((f) => f.url().includes(`/arcade/${slug}/`));
    if (frame) return frame;
    if (Date.now() > deadline) throw new Error(`قاب بازی ${slug} یافت نشد`);
    await page.waitForTimeout(100);
  }
}

type NbackBlockStats = { targets: number };

async function readLitCell(frame: import('@playwright/test').Frame): Promise<number> {
  // خانهٔ روشن فقط در پنجرهٔ محرک (۵۰۰ms) در DOM دیده می‌شود؛ چیپ «آزمون n» هم‌زمان با روشن‌شدن به‌روز می‌شود.
  const deadline = Date.now() + 2_500;
  for (;;) {
    const cell = await frame.evaluate(() => {
      const c = document.querySelector('#nback-board .cell.lit');
      if (!c) return -1;
      const parts = String((c as HTMLElement).dataset.cell ?? '').split('-');
      return parts.length === 2 ? Number(parts[0]) * 3 + Number(parts[1]) : -1;
    });
    if (cell >= 0) return cell;
    if (Date.now() > deadline) return -1;
    await frame.waitForTimeout(40);
  }
}

// یک بلاک کامل یک‌پشتی با ضربهٔ واقعی: خانهٔ هر آزمون از DOM خوانده می‌شود و فقط بر هم‌سانی
// خانهٔ جاری با آزمون پیشین (تعریف هدف n=1) روی دکمهٔ «همسان بود» ضربه زده می‌شود — پاسخ کاذب صفر.
async function playNbackBlock(frame: import('@playwright/test').Frame): Promise<NbackBlockStats> {
  let prevCell = -1;
  let targets = 0;
  for (let t = 1; t <= NB_TRIALS; t += 1) {
    await frame.waitForFunction((expected: string) => {
      const el = document.getElementById('status-trial');
      return !!el && el.textContent === expected;
    }, `آزمون ${fa(t)} از ${fa(NB_TRIALS)}`, { timeout: 20_000 });
    const cell = await readLitCell(frame);
    expect(cell, `خانهٔ روشن آزمون ${t} از شبکه خوانده شد`).toBeGreaterThanOrEqual(0);
    if (t >= 2 && cell === prevCell) {
      await frame.locator('#respond-btn').click();
      targets += 1;
    }
    prevCell = cell;
  }
  return { targets };
}

// یک بلاک تا گذر: اگر دنبالهٔ تصادفی هدفی نداشته باشد (گذر نیازمند دست‌کم یک hit است) پنل میان‌بلاک
// «باز هم در همین سطح» می‌دهد و همان سطح با دنبالهٔ تازه تکرار می‌شود.
async function playNbackBlockUntilPass(frame: import('@playwright/test').Frame): Promise<NbackBlockStats> {
  let stats: NbackBlockStats | null = null;
  for (let attempt = 1; attempt <= NB_MAX_ATTEMPTS; attempt += 1) {
    stats = await playNbackBlock(frame);
    await expect(frame.locator('#panel-between'), 'پنل میان‌بلاک پس از پایان بلاک نمایان می‌شود').toBeVisible({ timeout: 6_000 });
    const betweenText = (await frame.locator('#between-text').textContent()) ?? '';
    if (betweenText.includes('مرحلهٔ بعد:')) {
      expect(stats.targets, 'گذر بلاک نیازمند دست‌کم یک هدف لمس‌شده است').toBeGreaterThanOrEqual(1);
      return stats;
    }
    expect(betweenText, 'پیام میان‌بلاک در نبودِ گذر «باز هم در همین سطح» است').toContain('باز هم در همین سطح');
    expect(attempt, `بلاک در تلاش ${attempt} گذر نکرد — تلاش بعدی در همان سطح`).toBeLessThan(NB_MAX_ATTEMPTS);
    await frame.locator('#next-btn').click();
    await expect(frame.locator('#panel-between')).toBeHidden({ timeout: 4_000 });
  }
  throw new Error('بلاک یک‌پشتی پس از حداکثر تلاش‌ها گذر نکرد');
}

// دور کامل تا پردهٔ خلاصه: بلاک اول کامل و گذر می‌شود، سطح بعد آغاز و بلافاصله با «پایان و دیدن خلاصه»
// بسته می‌شود — گزارش showSummary از آخرین بلاک کامل‌شده (سطح ۱، یک‌پشتی) می‌رود.
async function playNbackToInterstitial(frame: import('@playwright/test').Frame): Promise<NbackBlockStats> {
  await expect(frame.locator('#panel-intro'), 'پردهٔ آغاز نمایان است').toBeVisible({ timeout: 15_000 });
  await frame.locator('#start-btn').click();
  await expect(frame.locator('#panel-game'), 'صحنهٔ بازی پس از شروع نمایان می‌شود').toBeVisible({ timeout: 5_000 });
  await expect(frame.locator('#status-level')).toContainText('مرحلهٔ ۱ از ۶');

  const stats = await playNbackBlockUntilPass(frame);
  await expect(frame.locator('#between-title')).toHaveText('پایان این مرحله.');
  return stats;
}

async function finishNbackToSummary(frame: import('@playwright/test').Frame): Promise<void> {
  // خروج زودهنگام: ادامه به سطح بعد و بستن فوری با «پایان و دیدن خلاصه» — دکمهٔ پایان در panel-game است
  await frame.locator('#next-btn').click();
  await expect(frame.locator('#panel-game')).toBeVisible({ timeout: 5_000 });
  await frame.locator('#finish-btn').click();
  await expect(frame.locator('#panel-summary')).toBeVisible({ timeout: 5_000 });
}

async function playNbackToSummary(frame: import('@playwright/test').Frame): Promise<NbackBlockStats> {
  const stats = await playNbackToInterstitial(frame);
  await finishNbackToSummary(frame);
  return stats;
}

async function expectNbackSummaryPanel(frame: import('@playwright/test').Frame): Promise<void> {
  // خط بلاک گذرنده با بازی بی‌نقص: همهٔ آزمون‌های نمره‌پذیر درست (پاسخ کاذب و حذف صفر).
  // اگر دنبالهٔ تصادفی بلاکی ناقص هم پشت سر گذاشته باشد، خط آن بلاک هم در خلاصه می‌آید —
  // پس بر «حضور» خط بلاک گذرنده و خط بالاترین سطح پین می‌کنیم، نه شمارش دقیق خط‌ها.
  const blockLine = `در مرحلهٔ ۱ (یک‌پشتی): ${fa(NB_SCORED)} از ${fa(NB_SCORED)} مورد را درست یافتی.`;
  const lines = frame.locator('#summary-lines');
  expect(lines, 'خط بلاک کامل‌شده با ارقام فارسی و متن قراردادی').toContainText(blockLine);
  expect(lines, 'خط بالاترین سطح نشست').toContainText('بالاترین سطح این نشست: یک‌پشتی.');
  const linesText = (await lines.innerText()).trim();
  expect(linesText, 'خط‌های خلاصه با ارقام فارسی‌اند').toMatch(/[۰-۹]/);
  expect(linesText, 'خط‌های خلاصه هیچ رقم لاتین ندارند').not.toMatch(/[0-9]/);
  expect(frame.locator('#summary-msg'), 'پیام گذر پس از بلاک موفق نمایان است').toBeVisible();
}

test.describe('حافظهٔ مکان (spatial-nback-fa): دور مستقل، دور درون‌جلسه با پل نتیجه', () => {

  // دور مستقل: بدون پارامتر bridge پل کاملاً خاموش است — صفر فراخوان /api/arcade و صف معلق خالی
  // و context().in_session برابر false (قرارداد §۶-۴ طراحی اتصال دوباره).
  test('دور مستقل کامل ن‌پشت: بلاک یک‌پشتی با ضربهٔ واقعی، خروج با «پایان و دیدن خلاصه»، صفر تماس arcade', async ({ page }) => {
    test.setTimeout(240_000);
    const diag = attachDiagnostics(page);
    await clearNbackStorage(page);

    const res = await page.goto(NB_PAGE, { waitUntil: 'load' });
    expect(res?.status(), 'بارگذاری صفحهٔ حافظهٔ مکان').toBe(200);
    const frame = await gameFrameOf(page, 'spatial-nback-fa');

    await playNbackToSummary(frame);
    expectNbackSummaryPanel(frame);

    // ادعای صفر فراخوان arcade در دور مستقل: بدون پارامتر bridge پل کاملاً خاموش است و صف معلق نمی‌سازد.
    expect(diag.arcadeCalls, `فراخوان arcade در دور مستقل — ${diag.arcadeCalls.join(' | ')}`).toHaveLength(0);
    const pending = await page.evaluate(() => window.localStorage.getItem('__arcade_bridge_pending'));
    expect(pending, 'صف معلق پل باید در دور مستقل خالی بماند').toBeNull();
    const bridgeContext = await frame.evaluate(() => window.ArcadeBridge ? window.ArcadeBridge.context() : null) as { in_session?: boolean } | null;
    expect(bridgeContext?.in_session, 'context().in_session در دور مستقل false است').toBe(false);

    expectCleanDiagnostics(diag, 'دور مستقل حافظهٔ مکان');
    diag.detach();
  });

  // دور درون‌جلسه با سرور واقعی — آیتم اول حافظهٔ مکان، آیتم دوم دنبال‌رو (الگوی tower-session.spec.ts:316-475):
  // دقیقاً یک POST completed در showSummary با سنجه‌های §۲ طراحی و خط خلاصهٔ §۵.
  test('دور درون‌جلسهٔ ن‌پشت — پل نتیجه: iframe با bridge و ai، حل بلاک یک‌پشتی، یک POST قراردادی و خط کامل خلاصه', async ({ page }) => {
    test.setTimeout(240_000);
    await clearNbackStorage(page);

    await page.goto('/');
    await expect(page.locator('#login-username')).toBeVisible({ timeout: 15_000 });
    await page.fill('#login-username', 'manager');
    await page.fill('#login-password', '1234');
    await page.click('#login-submit');
    await page.waitForURL(/#\/dashboard/, { timeout: 15_000 });

    // شنونده‌ها از مرز پس‌ازورود وصل می‌شوند: کاوش نشست /api/me در بار اولِ اپ پیش‌ازورود ۴۰۱ می‌دهد و این
    // قرارداد پین‌شدهٔ امنیتی است نه عیب فاز بازی (الگوی adadkhaneh-session.spec.ts:225-228).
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

    // صف دو آیتمی با دست: ن‌پشت در بلوک اصلی و دنبال‌رو در خاتمه‌کننده — نقش‌ها از ARCADE_FALLBACK
    await page.locator('.gmk-sess__slot--main .gmk-sess__add').click();
    const mainDialog = page.getByRole('dialog', { name: 'افزودن به بلوک اصلی' });
    const mainRow = mainDialog.locator('.gmk-sess__pickrow', { hasText: 'حافظهٔ مکان' });
    await expect(mainRow).toBeVisible({ timeout: 10_000 });
    await mainRow.getByRole('button', { name: 'افزودن حافظهٔ مکان به بلوک اصلی' }).click();
    await mainDialog.getByRole('button', { name: 'بستن' }).click();

    await page.locator('.gmk-sess__slot--close .gmk-sess__add').click();
    const closeDialog = page.getByRole('dialog', { name: 'افزودن به خاتمه‌کننده' });
    const closeRow = closeDialog.locator('.gmk-sess__pickrow', { hasText: 'دنبال‌رو' });
    await expect(closeRow).toBeVisible({ timeout: 10_000 });
    await closeRow.getByRole('button', { name: 'افزودن دنبال‌رو به خاتمه‌کننده' }).click();
    await expect(closeDialog).toBeHidden({ timeout: 10_000 });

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
    expect(postBody?.items?.map((it) => it.ref), 'آیتم اول ن‌پشت و آیتم دوم دنبال‌رو است').toEqual(['spatial-nback-fa', 'pursuit-rotor-fa']);
    expect(postBody?.items?.[0]).toMatchObject({ slot: 'main', order: 0 });
    expect(postBody?.items?.[1]).toMatchObject({ slot: 'closing', order: 1 });
    const firstSeqUrl = postJson?.data?.seq?.[0]?.url ?? '';
    expect(firstSeqUrl, 'seq[0].url توکن پل را با bridge و ai حمل می‌کند').toContain('bridge=');
    expect(firstSeqUrl).toContain('ai=0');

    const frameEl = page.locator('iframe.gmk-sess__frame');
    // قرارداد seq: /arcade/<slug>/?bridge=<64hex>&ai=<i> — بدون پارامتر سن (درون‌جلسه age_years نُل می‌رود)
    await expect(frameEl).toHaveAttribute('src', /^\/arcade\/spatial-nback-fa\/\?bridge=[0-9a-f]{64}&ai=0$/, { timeout: 15_000 });
    const frame = await gameFrameOf(page, 'spatial-nback-fa');
    await expect(frame.locator('#panel-intro')).toBeVisible({ timeout: 15_000 });
    await expect(page.url()).toMatch(/s=run&sid=[0-9a-f-]{36}&i=0/);

    // جمع‌کنندهٔ seq_done در والد — پل پس از ارسال موفق completed پیام می‌دهد
    await page.evaluate(() => {
      const w = window as unknown as { __e2eSeqDone?: Array<{ type?: string; index?: number }> };
      w.__e2eSeqDone = [];
      window.addEventListener('message', (event) => {
        const d = (event as MessageEvent).data as { type?: string; index?: number } | null;
        if (d && d.type === 'seq_done') w.__e2eSeqDone!.push(d);
      });
    });

    const stats = await playNbackToInterstitial(frame);

    // گزارش فقط در showSummary می‌آید — تا پیش از خروج زودهنگام، هیچ POSTی نبوده است
    expect(diag.arcadePosts, 'پیش از خروج زودهنگام هیچ POST arcade نباید باشد').toHaveLength(0);

    await finishNbackToSummary(frame);
    expectNbackSummaryPanel(frame);

    await expect
      .poll(() => diag.arcadePosts.length, { timeout: 10_000, message: 'رسیدن POST completed نمایش خلاصه' })
      .toBe(1);
    const completedPost = diag.arcadePosts[0];
    expect(completedPost.status, 'POST نتیجهٔ arcade موفق است').toBe(200);
    const token = (firstSeqUrl.match(/bridge=([0-9a-f]{64})/) ?? [])[1] ?? '';
    expect(completedPost.url, `POST به مسیر توکن پل می‌رود — ${completedPost.url}`).toContain(`/api/arcade/${token}/results`);
    const payload = completedPost.requestPayload ?? {};
    expect(payload.game_slug, 'اسلاگ بارنامه حافظهٔ مکان است').toBe('spatial-nback-fa');
    expect(payload.end_state, 'بارنامه completed است').toBe('completed');
    expect(payload.schema_version, 'نسخهٔ اسکیما همان ۱ است').toBe(1);
    expect(payload.level_index, 'level_index آخرین بلاک کامل‌شده = ۱').toBe(1);
    expect(payload.level_index as number, 'سقف level_index ن‌پشت ۶ است (§۲)').toBeLessThanOrEqual(6);
    expect(payload.score_raw, 'score_raw تعداد پاسخ درست بلاک = ۱۱').toBe(NB_SCORED);
    expect(payload.score_raw as number, 'سقف score_raw ن‌پشت ۲۰۰ است (§۲)').toBeLessThanOrEqual(200);
    expect(payload.age_years, 'درون‌جلسه بدون سن: age_years نُل است').toBeNull();
    expect(Number.isInteger(payload.duration_ms), 'duration_ms پل عدد صحیح است').toBe(true);
    expect(payload.duration_ms as number, 'duration_ms نامنفی است').toBeGreaterThanOrEqual(0);
    expect(payload.metrics, 'سنجه‌های هشت‌گانهٔ قرارداد عیناً — بدون ستاره (§۲)').toEqual({
      nb_n_level: 1,
      nb_scored: NB_SCORED,
      nb_correct: NB_SCORED,
      nb_hits: stats.targets,
      nb_misses: 0,
      nb_false_alarms: 0,
      nb_accuracy: 1,
      passed: 1
    });

    const seqDone = await page.evaluate(() => (window as unknown as { __e2eSeqDone?: Array<{ type?: string; index?: number }> }).__e2eSeqDone ?? []);
    expect(seqDone.some((m) => m.type === 'seq_done' && m.index === 0), 'پیام seq_done با index=0 به والد رسید').toBe(true);

    // پایان جلسه از UI و خلاصهٔ جلسه با خط کامل بازی‌محور ن‌پشت (§۵): «یک‌پشتی · دقت ۱۰۰ درصد» بدون ستاره
    await page.locator('.gmk-sess__handle').click();
    await page.locator('.gmk-sess__end').click();
    await page.getByRole('dialog', { name: 'پایان جلسه' }).getByRole('button', { name: 'پایان جلسه' }).click();

    await expect(page.locator('.gmk-sess__summary')).toBeVisible({ timeout: 15_000 });
    await expect(page.locator('.gmk-sess__sumhead')).toContainText('خلاصهٔ جلسه');
    await expect(page.locator('.gmk-sess__sumhead')).toContainText('امیر رضایی');
    await expect(page.locator('.gmk-sess__sumhead')).toContainText('مجموع ستاره‌های این جلسه: ۰');
    const cards = page.locator('.gmk-sess__sumcard');
    await expect(cards).toHaveCount(2);
    await expect(cards.nth(1)).toContainText('دنبال‌رو');
    const nbCard = page.locator('.gmk-sess__sumcard', { hasText: 'حافظهٔ مکان' }).first();
    await expect(nbCard).toContainText('حافظهٔ مکان — یک‌پشتی · دقت ۱۰۰ درصد');
    const nbText = (await nbCard.innerText()).trim();
    expect(nbText, 'خط ن‌پشت با ارقام فارسی است').toMatch(/[۰-۹]/);
    expect(nbText, 'خط ن‌پشت هیچ رقم لاتین ندارد').not.toMatch(/[0-9]/);
    expect(nbText, 'خط ن‌پشت بدون بخش ستاره است (بازی بدون ستاره)').not.toContain('ستاره‌ها');

    expect(diag.arcadePosts, 'دقیقاً یک POST arcade در کل دور').toHaveLength(1);
    expectCleanDiagnostics(diag, 'دور درون‌جلسهٔ حافظهٔ مکان');
    diag.detach();
  });
});
