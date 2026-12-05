import { test, expect } from '@playwright/test';

// آزمون مرورگری «دنبال‌رو» (pursuit-rotor-fa) — آینهٔ ساختاری spatial-nback-session.spec.ts بر مبنای
// docs/games/design/ARCADE-RECONNECT-DESIGN.fa.md (§۲ کلیدهای metrics، §۳ نقطهٔ گزارش finishLevel،
// §۵ خط نمایش، §۶-۴ دور مستقل و دور درون‌جلسه). نقطهٔ گزارش: finishLevel پس از دو دورِ ۲۰ ثانیه‌ای
// (js/pursuit-rotor.js:419+). حل واقعی: گرفتن نقطهٔ نورانی در آغاز هر دور — موقعیت نقطه در t=۰ با
// targetAt صادرهٔ PRCore قطعی است (PRCore.targetAt(cfg, 0, cssSize/2, cssSize/2, cssSize*0.37))؛
// نگه‌داشتن pointer پس از شروع برای تکمیل دور الزامی نیست (ردیاب فقط درصد همراهی می‌سنجد) —
// ستاره‌ها ممکن است صفر باشد و قرارداد همین را می‌پذیرد (passed = ستاره>۰).

test.use({ viewport: { width: 834, height: 1112 } });

const PR_PAGE = '/arcade/pursuit-rotor-fa/';
const ARCADE_API_RE = /\/api\/arcade\//;
const PR_STORAGE_KEYS = ['pursuit-rotor-fa-level', 'pursuit-rotor-fa-best', 'pursuit-rotor-fa-age', '__arcade_bridge_pending'];

const PR_ROUND_MS = 20_000; // ROUND_DURATION (js/pursuit-rotor.js:4)
const PR_BETWEEN_MS = 900; // BETWEEN_MS (js/pursuit-rotor.js:9)
const PR_ROUNDS = 2; // ROUNDS_PER_LEVEL (js/pursuit-rotor.js:5)

const FA_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];
const fa = (n: number): string => String(n).replace(/[0-9]/g, (d) => FA_DIGITS[Number(d)]);

// LEVELS مسیر پیوند (js/trail.js:57-63) — سبک‌ترین بازی با نقش main برای آیتم نخست نشست
const TRAIL_KINDS = ['digits8', 'mixed8', 'digits10', 'mixed15', 'mixed20'];
const TRAIL_TITLES = ['نخستین مسیر', 'مسیر دوصدا', 'مسیر بلند', 'مسیر پرپیچ', 'نقشهٔ قهرمان'];
const TRAIL_STEPS = [8, 8, 10, 15, 20];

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

// حل واقعی مسیر پیوند (آیتم اول نشست) — عین solveTrailLevel/playTrailToFinish سبز trail-session.spec.ts
// با گیت‌های حالت بین‌سطحی تا حلقهٔ حلگر هرگز با بورد کهنه ناهم‌گام نشود.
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
}

async function playTrailToEnd(frame: import('@playwright/test').Frame): Promise<void> {
  await expect(frame.locator('#trail-open'), 'پردهٔ آغاز مسیر پیوند نمایان است').toBeVisible({ timeout: 15_000 });
  await frame.locator('#trail-start').click();
  await expect(frame.locator('#trail-open'), 'پردهٔ آغاز پس از شروع پنهان می‌شود').toBeHidden({ timeout: 5_000 });

  for (let lv = 0; lv < TRAIL_KINDS.length; lv += 1) {
    await solveTrailLevel(frame, lv);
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

type ArcadePostRecord = { url: string; status: number; requestPayload: Record<string, unknown> | null };

type Diagnostics = {
  consoleErrors: string[];
  failedRequests: string[];
  arcadeCalls: string[];
  arcadePosts: ArcadePostRecord[];
  detach: () => void;
};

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

async function clearPursuitStorage(page: import('@playwright/test').Page): Promise<void> {
  await page.addInitScript((keys: string[]) => {
    try {
      for (const k of keys) window.localStorage.removeItem(k);
    } catch {
      // روی about:blank نادیده گرفته می‌شود
    }
  }, PR_STORAGE_KEYS);
}

async function gameFrameOf(page: import('@playwright/test').Page, slug: string, timeoutMs = 15_000): Promise<import('@playwright/test').Frame> {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const frame = page.frames().find((f) => f.url().includes(`/arcade/${slug}/`));
    if (frame) return frame;
    if (Date.now() > deadline) throw new Error(`قاب بازی ${slug} یافت نشد`);
    await page.waitForTimeout(100);
  }
}

// موقعیت صفحه‌محورِ نقطهٔ نورانی در t=۰ — عین فرمول بازی: targetAt(level, 0, cssSize/2, cssSize/2,
// cssSize*0.37) با LEVELS[0] و cssSize = canvas.width خوانده‌شده از DOM (resizeCanvas:320-323).
async function dotStartClient(frame: import('@playwright/test').Frame): Promise<{ x: number; y: number }> {
  return frame.evaluate(() => {
    const w = window as unknown as {
      PursuitRotor?: { targetAt: (cfg: unknown, elapsed: number, cx: number, cy: number, r: number) => { x: number; y: number }; LEVELS: Array<Record<string, unknown>> };
    };
    const canvas = document.getElementById('rotor-canvas') as HTMLCanvasElement | null;
    if (!w.PursuitRotor || !canvas) throw new Error('هستهٔ دنبال‌رو یا بوم یافت نشد');
    const size = canvas.width;
    const rect = canvas.getBoundingClientRect();
    const p = w.PursuitRotor.targetAt(w.PursuitRotor.LEVELS[0], 0, size / 2, size / 2, size * 0.37);
    return { x: rect.left + p.x, y: rect.top + p.y };
  });
}

async function grabDot(frame: import('@playwright/test').Frame, dot: { x: number; y: number }): Promise<void> {
  await frame.evaluate(({ x, y }) => {
    const canvas = document.getElementById('rotor-canvas');
    if (!canvas) throw new Error('بوم دنبال‌رو یافت نشد');
    const opts = (type: string) => new PointerEvent(type, {
      bubbles: true, cancelable: true, composed: true,
      pointerId: 1, pointerType: 'touch', isPrimary: true, buttons: type === 'pointerup' ? 0 : 1,
      clientX: x, clientY: y
    });
    canvas.dispatchEvent(opts('pointerdown'));
  }, dot);
}

async function releaseDot(frame: import('@playwright/test').Frame, dot: { x: number; y: number }): Promise<void> {
  await frame.evaluate(({ x, y }) => {
    const canvas = document.getElementById('rotor-canvas');
    if (!canvas) throw new Error('بوم دنبال‌رو یافت نشد');
    canvas.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, cancelable: true, composed: true, pointerId: 1, pointerType: 'touch', isPrimary: true, buttons: 0, clientX: x, clientY: y }));
  }, dot);
}

// یک اجرای کامل سطح ۱: گرفتن نقطه در آغاز دور ۱، دو دورِ کامل ۲۰ ثانیه‌ای با گرفتن مجدد در آغاز
// دور ۲ (گذار بین‌دوریِ ۹۰۰ms خودکار است)، و رسیدن به پردهٔ پایان — گزارش در finishLevel دور دوم می‌آید.
async function playPursuitToEnd(frame: import('@playwright/test').Frame): Promise<void> {
  await expect(frame.locator('#screen-open'), 'پردهٔ آغاز دنبال‌رو نمایان است').toBeVisible({ timeout: 15_000 });
  await frame.locator('#btn-start').click();
  await expect(frame.locator('#screen-open')).toBeHidden({ timeout: 5_000 });

  for (let round = 1; round <= PR_ROUNDS; round += 1) {
    if (round > 1) {
      await expect(frame.locator('#round-label'), 'برچسب دور ۲ پس از فاصلهٔ بین‌دوری').toHaveText('دور ۲ از ۲', { timeout: 15_000 });
    }
    const dot = await dotStartClient(frame);
    await grabDot(frame, dot);
    await frame.waitForTimeout(PR_ROUND_MS + 400);
    await releaseDot(frame, dot);
    if (round < PR_ROUNDS) {
      await frame.waitForTimeout(PR_BETWEEN_MS + 250);
    }
  }
}

test.describe('دنبال‌رو (pursuit-rotor-fa): دور مستقل، دور درون‌جلسه با پل نتیجه', () => {
  test('دور مستقل کامل دنبال‌رو: دو دور واقعی ۲۰ ثانیه‌ای، پردهٔ پایان، صفر تماس arcade', async ({ page }) => {
    test.setTimeout(120_000);
    const diag = attachDiagnostics(page);
    await clearPursuitStorage(page);

    const res = await page.goto(PR_PAGE, { waitUntil: 'load' });
    expect(res?.status(), 'بارگذاری صفحهٔ دنبال‌رو').toBe(200);
    const frame = await gameFrameOf(page, 'pursuit-rotor-fa');

    await playPursuitToEnd(frame);
    await expect(frame.locator('#screen-finish'), 'پردهٔ پایان پس از دور دوم نمایان می‌شود').toBeVisible({ timeout: 10_000 });

    expect(diag.arcadeCalls, `فراخوان arcade در دور مستقل — ${diag.arcadeCalls.join(' | ')}`).toHaveLength(0);
    const pending = await page.evaluate(() => window.localStorage.getItem('__arcade_bridge_pending'));
    expect(pending, 'صف معلق پل در دور مستقل خالی است').toBeNull();
    const ctx = await frame.evaluate(() => (window as unknown as { ArcadeBridge?: { context?: () => { in_session: boolean } } }).ArcadeBridge?.context?.());
    expect(ctx?.in_session, 'context پل در دور مستقل بیرون از نشست است').toBe(false);
    expectCleanDiagnostics(diag, 'دور مستقل دنبال‌رو');
    diag.detach();
  });

  test('دور درون‌جلسهٔ دنبال‌رو — پل نتیجه: iframe با bridge و ai، مسیر پیوند + دو دور واقعی، یک POST قراردادی و خط کامل خلاصه', async ({ page }) => {
    test.setTimeout(300_000);
    await clearPursuitStorage(page);

    await page.goto('/');
    await expect(page.locator('#login-username')).toBeVisible({ timeout: 15_000 });
    await page.fill('#login-username', 'manager');
    await page.fill('#login-password', '1234');
    await page.click('#login-submit');
    await page.waitForURL(/#\/dashboard/, { timeout: 15_000 });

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

    // صف دو آیتمی هم‌خوان با نقش‌ها: مسیر پیوند (main) و دنبال‌رو (closing — در بلوک اصلی مجاز نیست)؛
    // دنبال‌رو آیتم دوم است و پس از seq_done مسیر پیوند باز می‌شود.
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
    expect(postRes.status(), 'ساخت لینک نشست ۲۰۱ است').toBe(201);
    const postJson = await postRes.json() as { data?: { session_id?: string; seq?: Array<{ url?: string }> } };
    expect(postJson?.data?.session_id, 'پاسخ سرور در پوش data است').toMatch(/^[0-9a-f-]{36}$/);
    const seqUrls = postJson?.data?.seq?.map((s) => s.url ?? '') ?? [];
    expect(seqUrls[0], 'seq[0] مسیر پیوند با bridge و ai=0 است').toContain('/arcade/trail-fa/?bridge=');
    expect(seqUrls[0]).toContain('ai=0');
    const pursuitSeqUrl = seqUrls[1] ?? '';
    expect(pursuitSeqUrl, 'seq[1] دنبال‌رو با bridge و ai=1 است').toContain('/arcade/pursuit-rotor-fa/?bridge=');
    expect(pursuitSeqUrl).toContain('ai=1');

    // آیتم اول مسیر پیوند است — پنج مسیر با ضربهٔ واقعی به ترتیب نقطه‌ها
    const trailFrame = await gameFrameOf(page, 'trail-fa');
    await playTrailToEnd(trailFrame);

    // پس از seq_done آیتم اول، والد با دکمهٔ «بعدی» به قاب دنبال‌رو (ai=1) می‌رود — کلیک خام از
    // اکشنابیلیتیِ locator می‌گذرد (پوشش پردهٔ پایان بازی روی ناحیهٔ ریل، کلیک locator را بی‌پایان
    // در انتظار نگه می‌دارد) و خودِ هندلر renderRun(1) را اجرا می‌کند.
    await page.evaluate(() => {
      const btn = document.querySelector('.gmk-sess__next') as HTMLElement | null;
      if (!btn) throw new Error('دکمهٔ بعدی والد یافت نشد');
      btn.click();
    });
    const frame = await gameFrameOf(page, 'pursuit-rotor-fa', 45_000);
    expect(frame.url(), 'قاب دنبال‌رو با ai=1 باز شده است').toContain('ai=1');
    await expect(frame.locator('#screen-open')).toBeVisible({ timeout: 15_000 });
    await expect(page.url()).toMatch(/s=run&sid=[0-9a-f-]{36}&i=1/);

    await page.evaluate(() => {
      const w = window as unknown as { __e2eSeqDone?: Array<{ type?: string; index?: number }> };
      w.__e2eSeqDone = [];
      window.addEventListener('message', (event) => {
        const d = (event as MessageEvent).data as { type?: string; index?: number } | null;
        if (d && d.type === 'seq_done') w.__e2eSeqDone!.push(d);
      });
    });

    await playPursuitToEnd(frame);
    await expect(frame.locator('#screen-finish'), 'پردهٔ پایان درون‌جلسه نمایان می‌شود').toBeVisible({ timeout: 10_000 });

    await expect
      .poll(() => diag.arcadePosts.length, { timeout: 30_000, message: 'دو POST (چراغ واکنش + دنبال‌رو) تا پایان دور' })
      .toBe(2);
    const completedPost = diag.arcadePosts.find((p) => p.requestPayload?.game_slug === 'pursuit-rotor-fa');
    expect(completedPost, 'POST بارنامهٔ دنبال‌رو از میان دو POST یافت شد').toBeTruthy();
    expect(completedPost!.status, 'POST نتیجهٔ arcade موفق است').toBe(200);
    const token = (pursuitSeqUrl.match(/bridge=([0-9a-f]{64})/) ?? [])[1] ?? '';
    expect(completedPost!.url, `POST به مسیر توکن پل می‌رود — ${completedPost!.url}`).toContain(`/api/arcade/${token}/results`);
    const payload = completedPost!.requestPayload ?? {};
    expect(payload.schema_version, 'نسخهٔ اسکیما همان ۱ است').toBe(1);
    expect(payload.game_slug, 'اسلاگ بارنامه دنبال‌رو است').toBe('pursuit-rotor-fa');
    expect(payload.end_state, 'بارنامه completed است').toBe('completed');
    expect(payload.level_index, 'level_index مرحلهٔ ۱ است').toBe(1);
    expect(payload.age_years, 'درون‌جلسه بدون سن: age_years نُل است').toBeNull();
    expect(Number.isInteger(payload.duration_ms), 'duration_ms پل عدد صحیح است').toBe(true);
    const metrics = payload.metrics as Record<string, unknown>;
    expect(Object.keys(metrics).sort(), 'کلیدهای سنجه عیناً پنج‌گانهٔ قرارداد §۲ دنبال‌رو').toEqual([
      'passed', 'pr_on_target_mean', 'pr_on_target_round1', 'pr_on_target_round2', 'stars'
    ]);
    const r1 = metrics.pr_on_target_round1 as number;
    const r2 = metrics.pr_on_target_round2 as number;
    const mean = metrics.pr_on_target_mean as number;
    for (const v of [r1, r2, mean]) {
      expect(Number.isInteger(v), 'درصدهای همراهی صحیح‌اند').toBe(true);
      expect(v, 'درصد همراهی در دامنهٔ ۰ تا ۱۰۰ است').toBeGreaterThanOrEqual(0);
      expect(v, 'درصد همراهی در دامنهٔ ۰ تا ۱۰۰ است').toBeLessThanOrEqual(100);
    }
    expect(mean, 'میانگین از دو دور محاسبه شده است').toBe(Math.round((r1 + r2) / 2));
    const stars = metrics.stars as number;
    expect(Number.isInteger(stars) && stars >= 0 && stars <= 3, 'ستاره در دامنهٔ ۰ تا ۳ است').toBe(true);
    expect(metrics.passed, 'passed هم‌ارز ستاره>۰ است').toBe(stars > 0 ? 1 : 0);
    expect(payload.score_raw, 'score_raw همان میانگین همراهی است').toBe(mean);

    const seqDone = await page.evaluate(() => (window as unknown as { __e2eSeqDone?: Array<{ type?: string; index?: number }> }).__e2eSeqDone ?? []);
    expect(seqDone.some((m) => m.type === 'seq_done' && m.index === 1), 'پیام seq_done دنبال‌رو با index=1 به والد رسید').toBe(true);

    await page.locator('.gmk-sess__handle').click();
    await page.locator('.gmk-sess__end').click();
    await page.getByRole('dialog', { name: 'پایان جلسه' }).getByRole('button', { name: 'پایان جلسه' }).click();

    await expect(page.locator('.gmk-sess__summary')).toBeVisible({ timeout: 15_000 });
    await expect(page.locator('.gmk-sess__sumhead')).toContainText('خلاصهٔ جلسه');
    await expect(page.locator('.gmk-sess__sumhead')).toContainText('امیر رضایی');
    const cards = page.locator('.gmk-sess__sumcard');
    await expect(cards).toHaveCount(2);
    const trailCard = page.locator('.gmk-sess__sumcard', { hasText: 'مسیر پیوند' }).first();
    await expect(trailCard).toContainText('مسیر پیوند —');
    const prCard = page.locator('.gmk-sess__sumcard', { hasText: 'دنبال‌رو' }).first();
    await expect(prCard).toContainText('دنبال‌رو — همراهی هدف');
    await expect(prCard).toContainText('درصد');
    const prText = (await prCard.innerText()).trim();
    expect(prText, 'خط دنبال‌رو با ارقام فارسی است').toMatch(/[۰-۹]/);
    expect(prText, 'خط دنبال‌رو هیچ رقم لاتین ندارد').not.toMatch(/[0-9]/);

    expect(diag.arcadePosts, 'دقیقاً دو POST arcade در کل دور (هر دو بازی)').toHaveLength(2);
    expectCleanDiagnostics(diag, 'دور درون‌جلسهٔ دنبال‌رو');
    diag.detach();
  });
});
