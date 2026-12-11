import { test, expect } from '@playwright/test';

// آزمون مرورگری «نگهبان توجه» (vigilance-fa) — آینه ساختاری spatial-nback-session.spec.ts بر مبنای
// docs/games/design/ARCADE-RECONNECT-DESIGN.fa.md (§۲ کلیدهای metrics، §۳ نقطه گزارش showEnd،
// §۵ خط نمایش، §۶-۴ دور مستقل و دور درون‌جلسه). نقطه گزارش: showEnd (js/vigilance.js:438+).
// حل واقعی پارادایم SART: کارت #vg-card رقم فعلی را با dataset.d می‌دهد؛ به همه ارقام غیر از ۳
// روی #vg-stage ضربه می‌زنیم (یک ضربه در هر محرک، با گارد پرده خالی) — اجرای بی‌نقص یعنی
// مهار ۱ و حذف ۰ در هر دو بلاک اصلی؛ سنجه‌ها فقط از stats.mains جمع می‌شود (گرم‌کردن محسوب نیست).

test.use({ viewport: { width: 834, height: 1112 } });

const VG_PAGE = '/arcade/vigilance-fa/';
const ARCADE_API_RE = /\/api\/arcade\//;
const VG_STORAGE_KEYS = ['vigilance-fa-level', 'vigilance-fa-last-session', 'vigilance-fa-age', '__arcade_bridge_pending'];

const VG_MAIN_TRIALS = 40; // CFG.MAIN_N (js/vigilance.js:16)
const VG_MAIN_BLOCKS = 2; // LEVELS[0].mainBlocks (js/vigilance.js:5)
const VG_NO_GO_RATIO = 0.25; // LEVELS[0].ratio
const VG_NOGO_PER_BLOCK = Math.round(VG_MAIN_TRIALS * VG_NO_GO_RATIO); // ۱۰
const VG_GO_PER_BLOCK = VG_MAIN_TRIALS - VG_NOGO_PER_BLOCK; // ۳۰
const VG_HITS = VG_GO_PER_BLOCK * VG_MAIN_BLOCKS; // ۶۰ — گرم‌کردن محسوب نمی‌شود
const VG_NOGO = VG_NOGO_PER_BLOCK * VG_MAIN_BLOCKS; // ۲۰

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

async function clearVigilanceStorage(page: import('@playwright/test').Page): Promise<void> {
  await page.addInitScript((keys: string[]) => {
    try {
      for (const k of keys) window.localStorage.removeItem(k);
    } catch {
      // روی about:blank نادیده گرفته می‌شود
    }
  }, VG_STORAGE_KEYS);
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

// حل کامل یک اجرای SART با ضربه واقعی: پول کارت #vg-card — اگر پرده خالی نیست و رقم ناگو (۳)
// نیست، یک pointerdown روی #vg-stage می‌فرستیم؛ پس از هر ضربه تا خالی‌شدن پرده صبر می‌کنیم تا
// هر محرک دقیقاً یک ضربه بخورد. پرده استراحت بین‌بلاکی با «ادامه» بسته می‌شود.
async function playVigilanceToEnd(frame: import('@playwright/test').Frame): Promise<void> {
  await expect(frame.locator('#vg-intro'), 'پرده آغاز نگهبان توجه نمایان است').toBeVisible({ timeout: 15_000 });
  await frame.locator('#vg-start').click();
  await expect(frame.locator('#vg-intro')).toBeHidden({ timeout: 5_000 });

  let tappedThisStim = false;
  const deadline = Date.now() + 400_000;
  for (;;) {
    if (Date.now() > deadline) throw new Error('مهلت حل نگهبان توجه تمام شد');
    const state = await frame.evaluate(() => {
      const card = document.getElementById('vg-card');
      const blank = !card || card.classList.contains('is-blank');
      return {
        blank,
        digit: card?.dataset.d ?? '',
        end: !document.getElementById('vg-end')?.hidden,
        brk: !document.getElementById('vg-break')?.hidden
      };
    });
    if (state.end) return;
    if (state.brk) {
      await frame.locator('#vg-resume').click();
      await expect(frame.locator('#vg-break')).toBeHidden({ timeout: 5_000 });
      tappedThisStim = false;
      continue;
    }
    if (state.blank) {
      tappedThisStim = false;
    } else if (!tappedThisStim && state.digit !== '' && state.digit !== '3') {
      await frame.evaluate(() => {
        const stage = document.getElementById('vg-stage');
        if (!stage) throw new Error('صحنه ضربه یافت نشد');
        stage.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, composed: true, pointerId: 1, pointerType: 'touch', isPrimary: true }));
      });
      tappedThisStim = true;
    }
    await frame.waitForTimeout(120);
  }
}

test.describe('نگهبان توجه (vigilance-fa): دور مستقل، دور درون‌جلسه با پل نتیجه', () => {
  test('دور مستقل کامل نگهبان توجه: حل واقعی SART، پرده پایان، صفر تماس arcade', async ({ page }) => {
    test.setTimeout(480_000);
    const diag = attachDiagnostics(page);
    await clearVigilanceStorage(page);

    const res = await page.goto(VG_PAGE, { waitUntil: 'load' });
    expect(res?.status(), 'بارگذاری صفحه نگهبان توجه').toBe(200);
    const frame = await gameFrameOf(page, 'vigilance-fa');

    await playVigilanceToEnd(frame);
    await expect(frame.locator('#vg-end'), 'پرده پایان پس از بلاک‌ها نمایان می‌شود').toBeVisible({ timeout: 5_000 });

    expect(diag.arcadeCalls, `فراخوان arcade در دور مستقل — ${diag.arcadeCalls.join(' | ')}`).toHaveLength(0);
    const pending = await page.evaluate(() => window.localStorage.getItem('__arcade_bridge_pending'));
    expect(pending, 'صف معلق پل در دور مستقل خالی است').toBeNull();
    const ctx = await frame.evaluate(() => (window as unknown as { ArcadeBridge?: { context?: () => { in_session: boolean } } }).ArcadeBridge?.context?.());
    expect(ctx?.in_session, 'context پل در دور مستقل بیرون از نشست است').toBe(false);
    expectCleanDiagnostics(diag, 'دور مستقل نگهبان توجه');
    diag.detach();
  });

  test('دور درون‌جلسهٔ نگهبان توجه — پل نتیجه: iframe با bridge و ai، حل واقعی SART، یک POST قراردادی و خط کامل خلاصه', async ({ page }) => {
    test.setTimeout(480_000);
    await clearVigilanceStorage(page);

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

    // صف دو آیتمی: نگهبان توجه در بلوک اصلی و دنبال‌رو در خاتمه‌کننده (اجرا نمی‌شود — جلسه پیش از آن بسته می‌شود)
    await page.locator('.gmk-sess__slot--main .gmk-sess__add').click();
    const mainDialog = page.getByRole('dialog', { name: 'افزودن به بلوک اصلی' });
    const mainRow = mainDialog.locator('.gmk-sess__pickrow', { hasText: 'نگهبان توجه' });
    await expect(mainRow).toBeVisible({ timeout: 10_000 });
    await mainRow.getByRole('button', { name: 'افزودن نگهبان توجه به بلوک اصلی' }).click();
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
    const firstSeqUrl = postJson?.data?.seq?.[0]?.url ?? '';
    expect(firstSeqUrl, 'seq[0].url توکن پل را با bridge و ai حمل می‌کند').toContain('bridge=');
    expect(firstSeqUrl).toContain('ai=0');

    const frameEl = page.locator('iframe.gmk-sess__frame');
    await expect(frameEl).toHaveAttribute('src', /^\/arcade\/vigilance-fa\/\?bridge=[0-9a-f]{64}&ai=0&embed=1&theme=dark$/, { timeout: 15_000 });
    const frame = await gameFrameOf(page, 'vigilance-fa');
    await expect(frame.locator('#vg-intro')).toBeVisible({ timeout: 15_000 });
    await expect(page.url()).toMatch(/s=run&sid=[0-9a-f-]{36}&i=0/);

    await page.evaluate(() => {
      const w = window as unknown as { __e2eSeqDone?: Array<{ type?: string; index?: number }> };
      w.__e2eSeqDone = [];
      window.addEventListener('message', (event) => {
        const d = (event as MessageEvent).data as { type?: string; index?: number } | null;
        if (d && d.type === 'seq_done') w.__e2eSeqDone!.push(d);
      });
    });

    await playVigilanceToEnd(frame);
    await expect(frame.locator('#vg-end'), 'پرده پایان درون‌جلسه نمایان می‌شود').toBeVisible({ timeout: 5_000 });

    await expect
      .poll(() => diag.arcadePosts.length, { timeout: 10_000, message: 'رسیدن POST completed پایان دور' })
      .toBe(1);
    const completedPost = diag.arcadePosts[0];
    expect(completedPost.status, 'POST نتیجه arcade موفق است').toBe(200);
    const token = (firstSeqUrl.match(/bridge=([0-9a-f]{64})/) ?? [])[1] ?? '';
    expect(completedPost.url, `POST به مسیر توکن پل می‌رود — ${completedPost.url}`).toContain(`/api/arcade/${token}/results`);
    const payload = completedPost.requestPayload ?? {};
    expect(payload.schema_version, 'نسخه اسکیما همان ۱ است').toBe(1);
    expect(payload.game_slug, 'اسلاگ بارنامه نگهبان توجه است').toBe('vigilance-fa');
    expect(payload.end_state, 'بارنامه completed است').toBe('completed');
    expect(payload.level_index, 'level_index مرحله ۱ است').toBe(1);
    expect(payload.score_raw, 'اجرای بی‌نقص SART یعنی ستاره ۳').toBe(3);
    expect(payload.age_years, 'درون‌جلسه بدون سن: age_years نُل است').toBeNull();
    expect(Number.isInteger(payload.duration_ms), 'duration_ms پل عدد صحیح است').toBe(true);
    expect(payload.metrics, 'سنجه‌های هشت‌گانهٔ قرارداد §۲ + دو مُهر بافت موج ۱.۲۸٫۲ با اجرای بی‌نقص').toEqual({
      vg_hits: VG_HITS,
      vg_commissions: 0,
      vg_omissions: 0,
      vg_nogo: VG_NOGO,
      vg_inhib_rate: 1,
      vg_omission_rate: 0,
      stars: 3,
      passed: 1,
      ctx_device: 'mouse',
      ctx_hour_local: expect.any(Number)
    });

    const seqDone = await page.evaluate(() => (window as unknown as { __e2eSeqDone?: Array<{ type?: string; index?: number }> }).__e2eSeqDone ?? []);
    expect(seqDone.some((m) => m.type === 'seq_done' && m.index === 0), 'پیام seq_done با index=0 به والد رسید').toBe(true);

    await page.locator('.gmk-sess__handle').click();
    await page.locator('.gmk-sess__end').click();
    await page.getByRole('dialog', { name: 'پایان جلسه' }).getByRole('button', { name: 'پایان جلسه' }).click();

    await expect(page.locator('.gmk-sess__summary')).toBeVisible({ timeout: 15_000 });
    await expect(page.locator('.gmk-sess__sumhead')).toContainText('خلاصهٔ جلسه');
    await expect(page.locator('.gmk-sess__sumhead')).toContainText('امیر رضایی');
    const cards = page.locator('.gmk-sess__sumcard');
    await expect(cards).toHaveCount(2);
    const vgCard = page.locator('.gmk-sess__sumcard', { hasText: 'نگهبان توجه' }).first();
    await expect(vgCard).toContainText('نگهبان توجه — نرخ مهار پاسخ نادرست ۱۰۰ درصد · خطای حذف (اومیشن) ۰ درصد');
    await expect(vgCard).toContainText('ستاره‌ها ۳ از ۳');
    const vgText = (await vgCard.innerText()).trim();
    expect(vgText, 'خط نگهبان با ارقام فارسی است').toMatch(/[۰-۹]/);
    expect(vgText, 'خط نگهبان هیچ رقم لاتین ندارد').not.toMatch(/[0-9]/);

    expect(diag.arcadePosts, 'دقیقاً یک POST arcade در کل دور').toHaveLength(1);
    expectCleanDiagnostics(diag, 'دور درون‌جلسهٔ نگهبان توجه');
    diag.detach();
  });
});
