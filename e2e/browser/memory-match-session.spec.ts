import { test, expect } from '@playwright/test';

// آزمون مرورگری «جفت‌یاب چهره‌ها» (memory-match-fa) — آینهٔ ساختاری spatial-nback-session.spec.ts
// بر مبنای docs/games/design/ARCADE-RECONNECT-DESIGN.fa.md (§۲ کلیدهای metrics، §۳ نقطهٔ گزارش
// endGame فقط در مرحلهٔ آخر، §۵ خط نمایش، §۶-۴ دور مستقل و دور درون‌جلسه). حل واقعی: هر کارت
// دکمه‌ای با dataset.pair است — جفت‌ها را از خود DOM می‌خوانیم و هر جفت را با دو ضربهٔ واقعی
// می‌بندیم (حداقلِ برگشت کارت). گزارش فقط در شاخهٔ «هر ۶ مرحله کامل شد» (js/memory-match.js:406+).

test.use({ viewport: { width: 834, height: 1112 } });

const MM_PAGE = '/arcade/memory-match-fa/';
const ARCADE_API_RE = /\/api\/arcade\//;
// کلیدهای localStorage بازی (پیشوند 'memory-match-fa-') به‌علاوهٔ صف معلق پل
const MM_STORAGE_KEYS = [
  'memory-match-fa-level',
  'memory-match-fa-age',
  '__arcade_bridge_pending',
  'memory-match-fa-best-flips-0',
  'memory-match-fa-best-flips-1',
  'memory-match-fa-best-flips-2',
  'memory-match-fa-best-flips-3',
  'memory-match-fa-best-flips-4',
  'memory-match-fa-best-flips-5'
];

const MM_LEVELS = [
  { phase: 1, pairs: 6 },
  { phase: 1, pairs: 8 },
  { phase: 2, pairs: 6 },
  { phase: 2, pairs: 8 },
  { phase: 3, pairs: 6 },
  { phase: 3, pairs: 8 }
]; // LEVELS (js/memory-match.js:162-169)
const MM_LAST_PAIRS = MM_LEVELS[5].pairs; // ۸ — score_raw مرحلهٔ آخر
// شمارش «برگشت کارت» بازی به‌ازای هر نوبت دوقارتی است نه هر کارت (onCardTap: state.flips++ بیرون
// از شاخهٔ تطبیق) — حل‌گرِ مینیممِ ما ۸ نوبت جفتِ درست می‌سازد، پس mm_flips = ۸.
const MM_LAST_FLIPS = MM_LAST_PAIRS;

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

async function clearMemoryMatchStorage(page: import('@playwright/test').Page): Promise<void> {
  await page.addInitScript((keys: string[]) => {
    try {
      for (const k of keys) window.localStorage.removeItem(k);
    } catch {
      // روی about:blank نادیده گرفته می‌شود
    }
  }, MM_STORAGE_KEYS);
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

// حل کامل شش مرحله با ضربهٔ واقعی روی کارت‌ها: جفت‌ها از dataset.pair خوانده می‌شوند؛ هر جفت با
// دو ضربه بسته می‌شود؛ پردهٔ یادگیری فاز ۲/۳ با «شروع» بسته می‌شود و پنل پایانِ هر مرحله با
// «مرحلهٔ بعد» — مرحلهٔ آخر گزارش می‌فرستد و پنل «هر ۶ مرحله کامل شد» می‌ماند.
async function playMemoryMatchToEnd(frame: import('@playwright/test').Frame): Promise<void> {
  await expect(frame.locator('#start-btn'), 'دکمهٔ آغاز جفت‌یاب نمایان است').toBeVisible({ timeout: 15_000 });
  await frame.locator('#start-btn').click();

  for (let lv = 0; lv < MM_LEVELS.length; lv += 1) {
    const learn = frame.locator('#panel-learn');
    if (await learn.isVisible()) {
      await frame.locator('#learn-start-btn').click();
    }
    await expect(frame.locator('#board'), `بورد مرحلهٔ ${lv + 1} نمایان است`).toBeVisible({ timeout: 10_000 });

    const groups = await frame.evaluate(() => {
      const cards = Array.from(document.querySelectorAll('#board button[data-pair]')) as HTMLElement[];
      const byPair = new Map<string, HTMLElement[]>();
      for (const c of cards) {
        const k = c.dataset.pair ?? '';
        if (!byPair.has(k)) byPair.set(k, []);
        byPair.get(k)!.push(c);
      }
      return Array.from(byPair.values()).map((pair) => pair.slice(0, 2).map((c) => cards.indexOf(c)));
    });
    expect(groups.length, `تعداد جفت مرحلهٔ ${lv + 1} با LEVELS هم‌خوان است`).toBe(MM_LEVELS[lv].pairs);

    for (const [a, b] of groups) {
      const cards = frame.locator('#board button[data-pair]');
      await cards.nth(a).click();
      await frame.waitForTimeout(250);
      await cards.nth(b).click();
      await frame.waitForTimeout(1150);
    }

    await expect(frame.locator('#panel-end'), `پنل پایان مرحلهٔ ${lv + 1}`).toBeVisible({ timeout: 15_000 });
    const isLast = lv === MM_LEVELS.length - 1;
    if (!isLast) {
      await frame.locator('#next-btn').click();
      await expect(frame.locator('#panel-end')).toBeHidden({ timeout: 10_000 });
    } else {
      await expect(frame.locator('#panel-end')).toContainText('هر ۶ مرحله کامل شد', { timeout: 5_000 });
    }
  }
}

test.describe('جفت‌یاب چهره‌ها (memory-match-fa): دور مستقل، دور درون‌جلسه با پل نتیجه', () => {
  test('دور مستقل کامل جفت‌یاب: شش مرحله با ضربهٔ واقعی، پردهٔ پایان، صفر تماس arcade', async ({ page }) => {
    test.setTimeout(360_000);
    const diag = attachDiagnostics(page);
    await clearMemoryMatchStorage(page);

    const res = await page.goto(MM_PAGE, { waitUntil: 'load' });
    expect(res?.status(), 'بارگذاری صفحهٔ جفت‌یاب').toBe(200);
    const frame = await gameFrameOf(page, 'memory-match-fa');

    await playMemoryMatchToEnd(frame);

    expect(diag.arcadeCalls, `فراخوان arcade در دور مستقل — ${diag.arcadeCalls.join(' | ')}`).toHaveLength(0);
    const pending = await page.evaluate(() => window.localStorage.getItem('__arcade_bridge_pending'));
    expect(pending, 'صف معلق پل در دور مستقل خالی است').toBeNull();
    const ctx = await frame.evaluate(() => (window as unknown as { ArcadeBridge?: { context?: () => { in_session: boolean } } }).ArcadeBridge?.context?.());
    expect(ctx?.in_session, 'context پل در دور مستقل بیرون از نشست است').toBe(false);
    expectCleanDiagnostics(diag, 'دور مستقل جفت‌یاب');
    diag.detach();
  });

  test('دور درون‌جلسهٔ جفت‌یاب — پل نتیجه: iframe با bridge و ai، شش مرحلهٔ واقعی، یک POST قراردادی و خط کامل خلاصه', async ({ page }) => {
    test.setTimeout(360_000);
    await clearMemoryMatchStorage(page);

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

    // صف دو آیتمی: جفت‌یاب در بلوک اصلی و ن‌پشت فضایی در خاتمه‌کننده (اجرا نمی‌شود)
    await page.locator('.gmk-sess__slot--main .gmk-sess__add').click();
    const mainDialog = page.getByRole('dialog', { name: 'افزودن به بلوک اصلی' });
    const mainRow = mainDialog.locator('.gmk-sess__pickrow', { hasText: 'جفت‌یاب چهره‌ها' });
    await expect(mainRow).toBeVisible({ timeout: 10_000 });
    await mainRow.getByRole('button', { name: 'افزودن جفت‌یاب چهره‌ها به بلوک اصلی' }).click();
    await mainDialog.getByRole('button', { name: 'بستن' }).click();

    await page.locator('.gmk-sess__slot--close .gmk-sess__add').click();
    const closeDialog = page.getByRole('dialog', { name: 'افزودن به خاتمه‌کننده' });
    const closeRow = closeDialog.locator('.gmk-sess__pickrow', { hasText: 'مسیر پیوند' });
    await expect(closeRow).toBeVisible({ timeout: 10_000 });
    await closeRow.getByRole('button', { name: 'افزودن مسیر پیوند به خاتمه‌کننده' }).click();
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
    await expect(frameEl).toHaveAttribute('src', /^\/arcade\/memory-match-fa\/\?bridge=[0-9a-f]{64}&ai=0$/, { timeout: 15_000 });
    const frame = await gameFrameOf(page, 'memory-match-fa');
    await expect(frame.locator('#start-btn')).toBeVisible({ timeout: 15_000 });
    await expect(page.url()).toMatch(/s=run&sid=[0-9a-f-]{36}&i=0/);

    await page.evaluate(() => {
      const w = window as unknown as { __e2eSeqDone?: Array<{ type?: string; index?: number }> };
      w.__e2eSeqDone = [];
      window.addEventListener('message', (event) => {
        const d = (event as MessageEvent).data as { type?: string; index?: number } | null;
        if (d && d.type === 'seq_done') w.__e2eSeqDone!.push(d);
      });
    });

    await playMemoryMatchToEnd(frame);

    await expect
      .poll(() => diag.arcadePosts.length, { timeout: 10_000, message: 'رسیدن POST completed پایان دور' })
      .toBe(1);
    const completedPost = diag.arcadePosts[0];
    expect(completedPost.status, 'POST نتیجهٔ arcade موفق است').toBe(200);
    const token = (firstSeqUrl.match(/bridge=([0-9a-f]{64})/) ?? [])[1] ?? '';
    expect(completedPost.url, `POST به مسیر توکن پل می‌رود — ${completedPost.url}`).toContain(`/api/arcade/${token}/results`);
    const payload = completedPost.requestPayload ?? {};
    expect(payload.schema_version, 'نسخهٔ اسکیما همان ۱ است').toBe(1);
    expect(payload.game_slug, 'اسلاگ بارنامه جفت‌یاب است').toBe('memory-match-fa');
    expect(payload.end_state, 'بارنامه completed است').toBe('completed');
    expect(payload.level_index, 'level_index مرحلهٔ ۶ است').toBe(6);
    expect(payload.score_raw, 'score_raw تعداد جفت مرحلهٔ آخر = ۸').toBe(MM_LAST_PAIRS);
    expect(payload.age_years, 'درون‌جلسه بدون سن: age_years نُل است').toBeNull();
    expect(Number.isInteger(payload.duration_ms), 'duration_ms پل عدد صحیح است').toBe(true);
    expect(payload.metrics, 'سنجه‌های چهارگانهٔ قرارداد §۲ جفت‌یاب — بدون ستاره').toEqual({
      mm_flips: MM_LAST_FLIPS,
      mm_pairs: MM_LAST_PAIRS,
      mm_phase: 3,
      passed: 1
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
    const mmCard = page.locator('.gmk-sess__sumcard', { hasText: 'جفت‌یاب چهره‌ها' }).first();
    await expect(mmCard).toContainText('جفت‌یاب چهره‌ها — ۸ جفت · ۸ برگشت کارت');
    const mmText = (await mmCard.innerText()).trim();
    expect(mmText, 'خط جفت‌یاب با ارقام فارسی است').toMatch(/[۰-۹]/);
    expect(mmText, 'خط جفت‌یاب هیچ رقم لاتین ندارد').not.toMatch(/[0-9]/);
    expect(mmText, 'خط جفت‌یاب بدون بخش ستاره است (بازی بدون ستاره)').not.toContain('ستاره‌ها');

    expect(diag.arcadePosts, 'دقیقاً یک POST arcade در کل دور').toHaveLength(1);
    expectCleanDiagnostics(diag, 'دور درون‌جلسهٔ جفت‌یاب');
    diag.detach();
  });
});
