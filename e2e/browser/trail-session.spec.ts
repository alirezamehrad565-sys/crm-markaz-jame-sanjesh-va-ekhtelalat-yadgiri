import { test, expect } from '@playwright/test';

// آزمون مرورگری «مسیر پیوند» (trail-fa) — آینهٔ ساختاری tower-session.spec.ts بر مبنای
// docs/games/design/ARCADE-RECONNECT-DESIGN.fa.md (§۲ کلیدهای metrics، §۳ نقطهٔ گزارش showFinish،
// §۵ خط نمایش با بخش ستاره، §۶-۴ دور مستقل و دور درون‌جلسه). نقطهٔ گزارش: showFinish
// (js/trail.js:517-528) و showFinish فقط از شاخهٔ آخرین مسیرِ gotoNextLevel (js/trail.js:508-515)
// باز می‌شود — پس دور کامل پنج‌مسیره لازم است و هیچ مسیر گزارش میان‌مرحله‌ای وجود ندارد.
// حل واقعی: نقطه‌ها با ضربهٔ واقعی و به ترتیب labels هر مسیر لمس می‌شوند؛ برچسب هر نقطه از
// aria-label آن با دنبالهٔ levelLabels (js/trail.js:36-55) راستی‌آزمایی می‌شود (ارقام فارسی و حروف
// فارسی). سرعت ضربه‌ها از آستانهٔ مکث بلند ۴۰۰۰ms (PAUSE_LONG_MS) کمتر است و هیچ لمس نادرستی رخ
// نمی‌دهد — پس سه ستارهٔ کامل (wrong=0 و بی‌مکث) نتیجهٔ طبیعی این دور است.

test.use({ viewport: { width: 834, height: 1112 } });

const TRAIL_PAGE = '/arcade/trail-fa/';
const ARCADE_API_RE = /\/api\/arcade\//;
const TRAIL_STORAGE_KEYS = ['trail-fa-level', 'trail-fa-age', '__arcade_bridge_pending'];

const FA_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];
const fa = (n: number): string => String(n).replace(/[0-9]/g, (d) => FA_DIGITS[Number(d)]);

// LEVELS (js/trail.js:57-63) — تعداد نقطه و نوع دنبالهٔ هر پنج مسیر به ترتیب
const TRAIL_KINDS = ['digits8', 'mixed8', 'digits10', 'mixed15', 'mixed20'];
const TRAIL_TITLES = ['نخستین مسیر', 'مسیر دوصدا', 'مسیر بلند', 'مسیر پرپیچ', 'نقشهٔ قهرمان'];
const TRAIL_STEPS = [8, 8, 10, 15, 20];

// بازتاب levelLabels (js/trail.js:36-55) — دنبالهٔ مجاز هر مسیر
function trailLabelsOf(kind: string): string[] {
  const labels: string[] = [];
  if (kind === 'digits8') {
    for (let i = 1; i <= 8; i += 1) labels.push(fa(i));
  } else if (kind === 'digits10') {
    for (let i = 1; i <= 10; i += 1) labels.push(fa(i));
  } else if (kind === 'mixed8') {
    return ['۱', 'الف', '۲', 'ب', '۳', 'ج', '۴', 'د'];
  } else if (kind === 'mixed15') {
    return ['۱', 'الف', '۲', 'ب', '۳', 'ج', '۴', 'د', '۵', 'ه', '۶', 'و', '۷', 'ز', '۸'];
  } else if (kind === 'mixed20') {
    const letters = ['الف', 'ب', 'ج', 'د', 'ه', 'و', 'ز', 'ح', 'ط', 'ی'];
    for (let i = 1; i <= 10; i += 1) {
      labels.push(fa(i));
      labels.push(letters[i - 1]);
    }
  }
  return labels;
}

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
async function clearTrailStorage(page: import('@playwright/test').Page): Promise<void> {
  await page.addInitScript((keys: string[]) => {
    try {
      for (const k of keys) window.localStorage.removeItem(k);
    } catch {
      // روی about:blank نادیده گرفته می‌شود
    }
  }, TRAIL_STORAGE_KEYS);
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

type LevelDoneHook = (levelIndex: number) => Promise<void>;

// حل یک مسیر: نقطه‌ها به ترتیب دنبالهٔ مجاز با ضربهٔ واقعی لمس می‌شوند؛ برچسب هر نقطه پیش از ضربه
// با دنبالهٔ levelLabels سنجیده می‌شود (ارقام و حروف فارسی).
async function solveTrailLevel(frame: import('@playwright/test').Frame, levelIndex: number): Promise<void> {
  const labels = trailLabelsOf(TRAIL_KINDS[levelIndex]);
  expect(labels, `تعداد گام‌های مسیر ${levelIndex + 1} با LEVELS هم‌خوان است`).toHaveLength(TRAIL_STEPS[levelIndex]);
  await expect(frame.locator('#trail-level'), `نوار مسیر ${levelIndex + 1}`).toHaveText(`مسیر ${fa(levelIndex + 1)} از ۵`);
  await expect(frame.locator('#trail-hint'), `راهنمای مسیر ${levelIndex + 1}`).toContainText(TRAIL_TITLES[levelIndex]);

  for (let k = 0; k < labels.length; k += 1) {
    const dot = frame.locator(`.dot[data-index="${k}"]`);
    await expect(dot, `برچسب نقطهٔ ${k + 1} مسیر ${levelIndex + 1} با دنبالهٔ مجاز هم‌خوان است`)
      .toHaveAttribute('aria-label', `نقطهٔ ${labels[k]}`);
    await dot.click();
  }

  await expect(frame.locator('#trail-done'), `پنل پایان مسیر ${levelIndex + 1} نمایان می‌شود`).toBeVisible({ timeout: 4_000 });
  await expect(frame.locator('#trail-step'), `نشان گام پس از اتمام مسیر ${levelIndex + 1}`).toHaveText(`گام ${fa(labels.length)} از ${fa(labels.length)}`);
  // لمس نادرست صفر و مکث بلند صفر ⇒ سه ستارهٔ کامل (js/trail.js:487-491)
  await expect(frame.locator('#trail-level-stars svg path[fill="#E4AA46"]'), `ستاره‌های مسیر ${levelIndex + 1}`).toHaveCount(3);
}

// دور کامل پنج‌مسیره تا پردهٔ پایان — گزارش فقط در showFinishِ آخرین مسیر می‌آید (js/trail.js:508-528)
async function playTrailToFinish(frame: import('@playwright/test').Frame, onLevelDone?: LevelDoneHook): Promise<void> {
  await expect(frame.locator('#trail-open'), 'پردهٔ آغاز مسیر پیوند نمایان است').toBeVisible({ timeout: 15_000 });
  await frame.locator('#trail-start').click();
  await expect(frame.locator('#trail-open'), 'پردهٔ آغاز پس از شروع پنهان می‌شود').toBeHidden({ timeout: 5_000 });

  for (let lv = 0; lv < TRAIL_KINDS.length; lv += 1) {
    await solveTrailLevel(frame, lv);
    if (onLevelDone) await onLevelDone(lv);
    const isLast = lv === TRAIL_KINDS.length - 1;
    await expect(frame.locator('#trail-next'), `دکمهٔ پنل پایان مسیر ${lv + 1}`).toHaveText(isLast ? 'پایان' : 'مسیر بعدی');
    await frame.locator('#trail-next').click();
    if (isLast) {
      await expect(frame.locator('#trail-finish'), 'پردهٔ پایان مسیر پیوند پس از «پایان» نمایان می‌شود').toBeVisible({ timeout: 6_000 });
    } else {
      await expect(frame.locator('#trail-done'), 'پنل پایان با مسیر بعدی پنهان می‌شود').toBeHidden({ timeout: 5_000 });
    }
  }
}

test.describe('مسیر پیوند (trail-fa): دور مستقل، دور درون‌جلسه با پل نتیجه', () => {

  // دور مستقل: بدون پارامتر bridge پل کاملاً خاموش است — صفر فراخوان /api/arcade و صف معلق خالی
  // و context().in_session برابر false (قرارداد §۶-۴ طراحی اتصال دوباره).
  test('دور مستقل کامل مسیر پیوند: پنج مسیر با ضربهٔ واقعی به ترتیب، پردهٔ پایان، صفر تماس arcade', async ({ page }) => {
    test.setTimeout(120_000);
    const diag = attachDiagnostics(page);
    await clearTrailStorage(page);

    const res = await page.goto(TRAIL_PAGE, { waitUntil: 'load' });
    expect(res?.status(), 'بارگذاری صفحهٔ مسیر پیوند').toBe(200);
    const frame = await gameFrameOf(page, 'trail-fa');

    await playTrailToFinish(frame);

    // ادعای صفر فراخوان arcade در دور مستقل: بدون پارامتر bridge پل کاملاً خاموش است و صف معلق نمی‌سازد.
    expect(diag.arcadeCalls, `فراخوان arcade در دور مستقل — ${diag.arcadeCalls.join(' | ')}`).toHaveLength(0);
    const pending = await page.evaluate(() => window.localStorage.getItem('__arcade_bridge_pending'));
    expect(pending, 'صف معلق پل باید در دور مستقل خالی بماند').toBeNull();
    const bridgeContext = await frame.evaluate(() => window.ArcadeBridge ? window.ArcadeBridge.context() : null) as { in_session?: boolean } | null;
    expect(bridgeContext?.in_session, 'context().in_session در دور مستقل false است').toBe(false);

    expectCleanDiagnostics(diag, 'دور مستقل مسیر پیوند');
    diag.detach();
  });

  // دور درون‌جلسه با سرور واقعی — آیتم اول مسیر پیوند، آیتم دوم دنبال‌رو (الگوی tower-session.spec.ts:316-475):
  // دقیقاً یک POST completed در showFinishِ پایان دور با سنجه‌های §۲ طراحی و خط خلاصهٔ §۵ با بخش ستاره.
  test('دور درون‌جلسهٔ مسیر پیوند — پل نتیجه: iframe با bridge و ai، حل پنج مسیر با ضربهٔ واقعی، یک POST قراردادی و خط کامل خلاصه', async ({ page }) => {
    test.setTimeout(120_000);
    await clearTrailStorage(page);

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

    // صف دو آیتمی با دست: مسیر پیوند در بلوک اصلی و دنبال‌رو در خاتمه‌کننده — نقش‌ها از ARCADE_FALLBACK
    await page.locator('.gmk-sess__slot--main .gmk-sess__add').click();
    const mainDialog = page.getByRole('dialog', { name: 'افزودن به بلوک اصلی' });
    const mainRow = mainDialog.locator('.gmk-sess__pickrow', { hasText: 'مسیر پیوند' });
    await expect(mainRow).toBeVisible({ timeout: 10_000 });
    await mainRow.getByRole('button', { name: 'افزودن مسیر پیوند به بلوک اصلی' }).click();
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
    expect(postBody?.items?.map((it) => it.ref), 'آیتم اول مسیر پیوند و آیتم دوم دنبال‌رو است').toEqual(['trail-fa', 'pursuit-rotor-fa']);
    expect(postBody?.items?.[0]).toMatchObject({ slot: 'main', order: 0 });
    expect(postBody?.items?.[1]).toMatchObject({ slot: 'closing', order: 1 });
    const firstSeqUrl = postJson?.data?.seq?.[0]?.url ?? '';
    expect(firstSeqUrl, 'seq[0].url توکن پل را با bridge و ai حمل می‌کند').toContain('bridge=');
    expect(firstSeqUrl).toContain('ai=0');

    const frameEl = page.locator('iframe.gmk-sess__frame');
    // قرارداد seq: /arcade/<slug>/?bridge=<64hex>&ai=<i> — بدون پارامتر سن (درون‌جلسه age_years نُل می‌رود)
    await expect(frameEl).toHaveAttribute('src', /^\/arcade\/trail-fa\/\?bridge=[0-9a-f]{64}&ai=0$/, { timeout: 15_000 });
    const frame = await gameFrameOf(page, 'trail-fa');
    await expect(frame.locator('#trail-open')).toBeVisible({ timeout: 15_000 });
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

    await playTrailToFinish(frame, async (lv) => {
      // گزارش میان‌مرحله‌ای ممنوع (قاعدهٔ یک‌گزارش، TOWER-SERVER-CONTRACT سطر ۳۰۲): تا پیش از پردهٔ
      // پایانِ دور، هیچ POST arcade نباید رخ داده باشد.
      expect(diag.arcadePosts, `پس از مسیر ${lv + 1} هنوز هیچ POST arcade نباید باشد`).toHaveLength(0);
      expect(diag.arcadeCalls, `پس از مسیر ${lv + 1} هنوز هیچ فراخوان arcade نباید باشد`).toHaveLength(0);
    });

    await expect
      .poll(() => diag.arcadePosts.length, { timeout: 10_000, message: 'رسیدن POST completed پایان دور' })
      .toBe(1);
    const completedPost = diag.arcadePosts[0];
    expect(completedPost.status, 'POST نتیجهٔ arcade موفق است').toBe(200);
    const token = (firstSeqUrl.match(/bridge=([0-9a-f]{64})/) ?? [])[1] ?? '';
    expect(completedPost.url, `POST به مسیر توکن پل می‌رود — ${completedPost.url}`).toContain(`/api/arcade/${token}/results`);
    const payload = completedPost.requestPayload ?? {};
    expect(payload.game_slug, 'اسلاگ بارنامه مسیر پیوند است').toBe('trail-fa');
    expect(payload.end_state, 'بارنامه completed است').toBe('completed');
    expect(payload.schema_version, 'نسخهٔ اسکیما همان ۱ است').toBe(1);
    expect(payload.level_index, 'level_index پایان دور کامل = ۵').toBe(5);
    expect(payload.level_index as number, 'سقف level_index مسیر پیوند ۵ است (§۲)').toBeLessThanOrEqual(5);
    expect(payload.score_raw, 'score_raw ستاره‌های دور = ۳ (بدون لمس نادرست و بدون مکث بلند)').toBe(3);
    expect(payload.score_raw as number, 'سقف score_raw مسیر پیوند ۳ است (§۲)').toBeLessThanOrEqual(3);
    expect(payload.age_years, 'درون‌جلسه بدون سن: age_years نُل است').toBeNull();
    expect(Number.isInteger(payload.duration_ms), 'duration_ms پل عدد صحیح است').toBe(true);
    expect(payload.duration_ms as number, 'duration_ms نامنفی است').toBeGreaterThanOrEqual(0);
    expect(payload.metrics, 'سنجه‌های پنج‌گانهٔ قرارداد عیناً — با ستاره (§۲)').toEqual({
      tr_wrong_taps: 0,
      tr_long_pauses: 0,
      tr_steps_total: 20,
      stars: 3,
      passed: 1
    });

    const seqDone = await page.evaluate(() => (window as unknown as { __e2eSeqDone?: Array<{ type?: string; index?: number }> }).__e2eSeqDone ?? []);
    expect(seqDone.some((m) => m.type === 'seq_done' && m.index === 0), 'پیام seq_done با index=0 به والد رسید').toBe(true);

    // پایان جلسه از UI و خلاصهٔ جلسه با خط کامل بازی‌محور مسیر پیوند (§۵): «۲۰ گام · ۰ لمس نادرست · ستاره‌ها ۳ از ۳»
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
    const trCard = page.locator('.gmk-sess__sumcard', { hasText: 'مسیر پیوند' }).first();
    await expect(trCard).toContainText('مسیر پیوند — ۲۰ گام · ۰ لمس نادرست · ستاره‌ها ۳ از ۳');
    const trText = (await trCard.innerText()).trim();
    expect(trText, 'خط مسیر پیوند با ارقام فارسی است').toMatch(/[۰-۹]/);
    expect(trText, 'خط مسیر پیوند هیچ رقم لاتین ندارد').not.toMatch(/[0-9]/);
    expect(trText, 'خط مسیر پیوند بخش ستارهٔ مشترک را دارد').toContain('ستاره‌ها ۳ از ۳');

    expect(diag.arcadePosts, 'دقیقاً یک POST arcade در کل دور').toHaveLength(1);
    expectCleanDiagnostics(diag, 'دور درون‌جلسهٔ مسیر پیوند');
    diag.detach();
  });
});
