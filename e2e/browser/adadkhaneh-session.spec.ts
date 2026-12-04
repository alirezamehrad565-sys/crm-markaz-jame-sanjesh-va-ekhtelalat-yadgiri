import { test, expect } from '@playwright/test';

// آزمون مرورگری «عددخانه» (2048-fa) — مبنای طراحی: docs/games/design/ADADKHANEH-TESTPLAN.md (موارد B2/B3 و بند ۲ خودبازی)
// الگوی جریان جلسه آینهٔ e2e/browser/arcade-session.spec.ts است؛ هر آزمون context تازهٔ خودش را می‌سازد و مستقل است.
// مکانیسم ورودی: KeyboardInputManager روی document به keydown گوش می‌دهد و جهت را از event.which می‌خواند؛
// این spec فقط و فقط Arrow* می‌فرستد (نگاشت ۳۷ تا ۴۰ در keyboard_input_manager.js) و هرگز کلید حرفی فشار نمی‌دهد —
// به‌ویژه کلید R با کد ۸۲ که بازی را ری‌استارت می‌کند (keyboard_input_manager.js:66-68).
// کلیدهای localStorage عددخانه بین دورها پاک می‌مانند (بند ۲-۶): adadkhaneh-level و adadkhaneh-gameState و
// adadkhaneh-bestScore و __arcade_bridge_pending تا دور همیشه از مرحلهٔ ۱ با هدف کاشی ۶۴ آغاز شود (shell.js:4).

test.use({ viewport: { width: 834, height: 1112 } });

const ADAD_PAGE = '/arcade/2048-fa/';
const GOAL_TILE_SEL = '.tile-container .tile-64';
const FINISH_SEL = '#dk-finish';
const ARCADE_API_RE = /\/api\/arcade\//;
const MAX_MOVES_STANDALONE = 400;
const MAX_MOVES_IN_SESSION = 500;
const MOVE_WAIT_MS = 45; // انتظار کوتاه میان حرکت‌ها — ۵۰۰ حرکت در حدود ۲۵ ثانیه، درون بودجهٔ ۹۰ ثانیه‌ای آزمون

// کلیدهای localStorage که پیش از هر بارگذاری باید پاک شوند (بند ۲-۶ نقشهٔ آزمون)
const ADAD_STORAGE_KEYS = ['adadkhaneh-level', 'adadkhaneh-gameState', 'adadkhaneh-bestScore', '__arcade_bridge_pending'];

type ArcadePostRecord = { url: string; status: number; requestPayload: Record<string, unknown> | null };

type Diagnostics = {
  consoleErrors: string[];
  failedRequests: string[];
  arcadeCalls: string[];
  arcadePosts: ArcadePostRecord[];
  detach: () => void;
};

// شنونده‌ها پیش از هر goto وصل می‌شوند — الگوی arcade-session.spec.ts:27-40 — به‌علاوهٔ ردیاب فراخوان‌های arcade.
// درخواست‌های iframe هم‌مبدا از رویدادهای سطح page عبور می‌کنند، پس ردیابی پل نیز همین‌جا کامل است.
function attachDiagnostics(page: import('@playwright/test').Page): Diagnostics {
  const consoleErrors: string[] = [];
  const failedRequests: string[] = [];
  const arcadeCalls: string[] = [];
  const arcadePosts: ArcadePostRecord[] = [];
  // درخواست‌هایی که پاسخ گرفته‌اند («رسید» ثبت‌شده) — واگرایی teardown ناوبری (پایان جلسه حین جریانِ بدنهٔ پاسخِ
  // fetch با keepalive پل) پس از رویداد response یک requestfailed با net::ERR_ABORTED هم روی همان Request
  // صادر می‌کند؛ نتیجه سمت سرور ثبت شده (ردیف arcade_results) و delivered پل ست شده، پس این رویداد
  // برای درخواستِ پاسخ‌گرفته یعنی آرتیفکت قطع اتصال، نه گزارشِ گم‌شده — فقط درخواستِ بی‌پاسخ شکست است.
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
      // بارنامهٔ پل از requestData خوانده می‌شود (همگام با رویداد) — بدنهٔ پاسخ فقط رسیدِ سرور است نه بارنامه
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

// پاک‌سازی چهار کلید پیش از هر بارگذاری سند (addInitScript پیش از اسکریپت‌های صفحه اجرا می‌شود، حتی در iframe هم‌مبدا)
async function clearAdadStorage(page: import('@playwright/test').Page): Promise<void> {
  await page.addInitScript((keys: string[]) => {
    try {
      for (const k of keys) window.localStorage.removeItem(k);
    } catch { /* روی about:blank نادیده گرفته می‌شود */ }
  }, ADAD_STORAGE_KEYS);
}

// تناوب راهبرد گوشهٔ بند ۲-۳ نقشهٔ آزمون: پایین/چپ پیوسته، هر جفت هشتم یک راست و هر دوازدهم یک بالا برای شکستن بن‌بست
function cornerMovesOf(maxMoves: number): string[] {
  const moves: string[] = [];
  let pair = 0;
  while (moves.length < maxMoves) {
    moves.push('ArrowDown', 'ArrowLeft');
    pair += 1;
    if (pair % 8 === 0 && moves.length < maxMoves) moves.push('ArrowRight');
    if (pair % 12 === 0 && moves.length < maxMoves) moves.push('ArrowUp');
  }
  return moves.slice(0, maxMoves);
}

type RoundUi = {
  finish: import('@playwright/test').Locator;
  goalTile: import('@playwright/test').Locator;
  score: import('@playwright/test').Locator;
};

type RoundResult = {
  presses: number;
  goalSeen: boolean;
  scoreChanged: boolean;
  finalScore: string;
};

// حلقهٔ واقعی حرکت با کیبورد: هر حرکت فشرده و با انتظار کوتاه همراه می‌شود؛ هدف هر ۵ حرکت بازبینی می‌شود.
// نشانهٔ هدف دو راهه: کاشی .tile-64 یا پردهٔ #dk-finish که پوسته با MutationObserver می‌بندد و دیگر پنهان نمی‌شود
// (shell.js:112-134 و 147-150) — پس کشفِ هدف حتی اگر کاشی میان دو بازبینی ادغام شود از دست نمی‌رود.
async function playCornerStrategy(
  page: import('@playwright/test').Page,
  ui: RoundUi,
  opts: { maxMoves: number; waitMs: number; initialScore: string }
): Promise<RoundResult> {
  const moves = cornerMovesOf(opts.maxMoves);
  let presses = 0;
  let goalSeen = false;
  let scoreChanged = false;
  let finalScore = opts.initialScore;
  for (let i = 0; i < moves.length; i += 1) {
    await page.keyboard.press(moves[i]);
    await page.waitForTimeout(opts.waitMs);
    presses += 1;
    if ((i + 1) % 5 === 0 || i === moves.length - 1) {
      goalSeen = (await ui.finish.isVisible()) || (await ui.goalTile.count()) > 0;
      if (goalSeen) break;
      const sc = await ui.score.textContent();
      if (typeof sc === 'string' && sc.trim() !== '') finalScore = sc.trim();
      if (finalScore !== opts.initialScore) scoreChanged = true;
    }
  }
  return { presses, goalSeen, scoreChanged, finalScore };
}

test.describe('عددخانه (2048-fa): دور مستقل و دور درون‌جلسه با پل نتیجه', () => {

  // B2 نقشهٔ آزمون: دور کامل مستقل با صفر فراخوان /api/arcade — بدون پارامتر bridge پل کاملاً خاموش است.
  test('دور مستقل عددخانه — بدون هیچ تماس arcade: شروع، راهبرد گوشه با کیبورد تا کاشی ۶۴ یا فالبک سالم', async ({ page }) => {
    test.setTimeout(90_000);
    const diag = attachDiagnostics(page);
    await clearAdadStorage(page);

    const res = await page.goto(ADAD_PAGE, { waitUntil: 'load' });
    expect(res?.status(), 'بارگذاری صفحهٔ عددخانه').toBe(200);

    const openCurtain = page.locator('#dk-open');
    await expect(openCurtain, 'پردهٔ آغاز عددخانه نمایان است').toBeVisible();
    await page.locator('#dk-start').click();
    await expect(openCurtain, 'پردهٔ آغاز پس از شروع پنهان می‌شود').toBeHidden();

    const tiles = page.locator('.tile-container .tile');
    await tiles.first().waitFor({ state: 'visible', timeout: 5_000 });
    const tileCount = await tiles.count();
    expect(tileCount, 'دست‌کم دو کاشی آغازین در .tile-container').toBeGreaterThanOrEqual(2);

    const initialScore = (await page.locator('.score-container').textContent())?.trim() ?? '';
    const ui: RoundUi = {
      finish: page.locator(FINISH_SEL),
      goalTile: page.locator(GOAL_TILE_SEL),
      score: page.locator('.score-container')
    };
    const round = await playCornerStrategy(page, ui, { maxMoves: MAX_MOVES_STANDALONE, waitMs: MOVE_WAIT_MS, initialScore });

    if (round.goalSeen) {
      await expect(ui.finish, 'پردهٔ پایان پس از ظهور کاشی هدف نمایان می‌شود').toBeVisible({ timeout: 5_000 });
      const filled = await page.locator(`${FINISH_SEL} .play-finish__star.is-filled`).count();
      expect(filled, 'دست‌کم یک ستارهٔ پردهٔ پایان پر شده است').toBeGreaterThanOrEqual(1);
      expect(filled, 'بیش از سه ستارهٔ پرشده وجود ندارد').toBeLessThanOrEqual(3);
    } else {
      // فالبک بند ۲-۸ نقشهٔ آزمون: رسیدن به کاشی ۶۴ با تصادفی‌بودن کاشی‌ها بیمه می‌شود — دور فقط در صورت
      // واقعی‌بودن حرکت‌ها و سالم‌بودن منطق پرده پاس می‌شود و هرگز به‌خاطر نرسیدن به هدف سرخ نمی‌شود.
      expect(round.scoreChanged, `امتیاز از مقدار آغازین «${initialScore}» تغییر کرده باشد — حرکت‌ها مؤثر بودند`).toBe(true);
      expect(round.presses, 'بودجهٔ کامل حرکت مصرف شد').toBe(MAX_MOVES_STANDALONE);
      await expect(ui.finish, 'پردهٔ پایان بدون رسیدن به هدف نمایان نشده است').toBeHidden();
    }

    // ادعای صفر فراخوان arcade در دور مستقل (بند ۲-۴): بدون پل، نه fetch نه نوشتن صف معلق.
    expect(diag.arcadeCalls, `فراخوان arcade در دور مستقل — ${diag.arcadeCalls.join(' | ')}`).toHaveLength(0);
    const pending = await page.evaluate(() => window.localStorage.getItem('__arcade_bridge_pending'));
    expect(pending, 'صف معلق پل باید در دور مستقل خالی بماند').toBeNull();

    expectCleanDiagnostics(diag, 'دور مستقل عددخانه');
    diag.detach();
  });

  // B3 نقشهٔ آزمون: دور درون‌جلسه با سرور واقعی — الگوی جریان از arcade-session.spec.ts:72-179 با آیتم اول 2048-fa.
  test('دور درون‌جلسهٔ عددخانه — پل نتیجه: iframe با bridge و ai، حرکت واقعی کیبورد، پایان و خلاصهٔ جلسه', async ({ page }) => {
    test.setTimeout(90_000);
    await clearAdadStorage(page);

    await page.goto('/');
    await expect(page.locator('#login-username')).toBeVisible({ timeout: 15_000 });
    await page.fill('#login-username', 'manager');
    await page.fill('#login-password', '1234');
    await page.click('#login-submit');
    await page.waitForURL(/#\/dashboard/, { timeout: 15_000 });

    // شنونده‌ها از مرز پس‌ازورود وصل می‌شوند: کاوش نشست /api/me در بار اولِ اپ پیش‌ازورود ۴۰۱ می‌دهد و این
    // قرارداد پین‌شدهٔ امنیتی است (security-contract.spec.ts مورد اول) نه عیب فاز بازی؛ ادعای کنسولِ پاک
    // به فاز عددخانه/جلسه تعلق دارد، همان‌طور که پویش صفحه‌ها در spec مبنا شنونده را مرز صفحه می‌بندد.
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

    // صف دو آیتمی با دست: عددخانه در بلوک اصلی و دنبال‌رو در خاتمه‌کننده — نقش‌ها از ARCADE_FALLBACK (session-mode.js:48)
    // مودال‌ها با getByRole('dialog', {name}) قلمرو می‌شوند چون بستن با انیمیشنِ ۲۲۰ms از DOM حذف می‌شود (ui.js:348-360)
    // و دو مودال می‌توانند هم‌زمان در DOM بمانند.
    await page.locator('.gmk-sess__slot--main .gmk-sess__add').click();
    const mainDialog = page.getByRole('dialog', { name: 'افزودن به بلوک اصلی' });
    const mainRow = mainDialog.locator('.gmk-sess__pickrow', { hasText: 'عددخانه' });
    await expect(mainRow).toBeVisible({ timeout: 10_000 });
    await mainRow.getByRole('button', { name: 'افزودن عددخانه به بلوک اصلی' }).click();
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
    expect(postBody?.items?.map((it) => it.ref), 'آیتم اول عددخانه و آیتم دوم دنبال‌رو است').toEqual(['2048-fa', 'pursuit-rotor-fa']);
    expect(postBody?.items?.[0]).toMatchObject({ slot: 'main', order: 0 });
    expect(postBody?.items?.[1]).toMatchObject({ slot: 'closing', order: 1 });
    const firstSeqUrl = postJson?.data?.seq?.[0]?.url ?? '';
    expect(firstSeqUrl, 'seq[0].url توکن پل را با bridge و ai حمل می‌کند').toContain('bridge=');
    expect(firstSeqUrl).toContain('ai=0');

    const frame = page.locator('iframe.gmk-sess__frame');
    // قرارداد seq (service.ts:1889): هر فعالیت url مستقل با توکن پل اختصاصی — /arcade/<slug>/?bridge=<64hex>&ai=<i>
    await expect(frame).toHaveAttribute('src', /^\/arcade\/2048-fa\/\?bridge=[0-9a-f]{64}&ai=0$/, { timeout: 15_000 });
    const gameFrame = page.frameLocator('iframe.gmk-sess__frame');
    await expect(gameFrame.locator('#dk-open')).toBeVisible({ timeout: 15_000 });
    await expect(page.url()).toMatch(/s=run&sid=[0-9a-f-]{36}&i=0/);
    const live = await page.evaluate(() => JSON.parse(sessionStorage.getItem('gmk_session_live') ?? 'null') as { session_id?: string; seq?: unknown[] } | null);
    expect(live?.session_id, 'شناسهٔ نشست واقعی در گنجینهٔ زنده ذخیره شد').toMatch(/^[0-9a-f-]{36}$/);
    expect(Array.isArray(live?.seq) && (live?.seq?.length ?? 0) === 2, 'گنجینهٔ زنده دو آیتم seq دارد').toBe(true);

    // جمع‌کنندهٔ seq_done در والد — پل پس از ارسال موفق completed پیام می‌دهد (arcade-bridge.js:287-292)
    await page.evaluate(() => {
      const w = window as unknown as { __e2eSeqDone?: Array<{ type?: string; index?: number }> };
      w.__e2eSeqDone = [];
      window.addEventListener('message', (event) => {
        const d = (event as MessageEvent).data as { type?: string; index?: number } | null;
        if (d && d.type === 'seq_done') w.__e2eSeqDone!.push(d);
      });
    });

    await gameFrame.locator('#dk-start').click();
    await expect(gameFrame.locator('#dk-open')).toBeHidden({ timeout: 5_000 });
    const gameTiles = gameFrame.locator('.tile-container .tile');
    await gameTiles.first().waitFor({ state: 'visible', timeout: 5_000 });
    expect(await gameTiles.count(), 'دو کاشی آغازین درون قاب').toBeGreaterThanOrEqual(2);
    // تمرکز را درون قاب می‌سپاریم؛ فشار در همان نقطه زیر آستانهٔ ۱۰ پیکسل حرکت است (keyboard_input_manager.js:123)
    await gameFrame.locator('.game-container').click({ position: { x: 10, y: 10 } });

    const initialScore = (await gameFrame.locator('.score-container').textContent())?.trim() ?? '';
    const ui: RoundUi = {
      finish: gameFrame.locator(FINISH_SEL),
      goalTile: gameFrame.locator(GOAL_TILE_SEL),
      score: gameFrame.locator('.score-container')
    };
    const round = await playCornerStrategy(page, ui, { maxMoves: MAX_MOVES_IN_SESSION, waitMs: MOVE_WAIT_MS, initialScore });

    // رکورد POSTهای arcade اینجا خوانده می‌شود نه با waitForResponse — چون POST پل لحظهٔ ظهور کاشی هدف رخ می‌دهد
    // و ممکن است پیش از کشفِ هدف در حلقهٔ بررسی‌محور؛ شنوندهٔ response از پیش رویداد را گرفته است.
    const seqDone = await page.evaluate(() => (window as unknown as { __e2eSeqDone?: Array<{ type?: string; index?: number }> }).__e2eSeqDone ?? []);
    const completedPost = diag.arcadePosts.find((p) => p.requestPayload?.end_state === 'completed') ?? null;
    if (round.goalSeen && completedPost) {
      expect(completedPost.status >= 200 && completedPost.status < 300, `POST نتیجهٔ arcade موفق است — وضعیت ${completedPost.status}`).toBe(true);
      expect(completedPost.requestPayload?.game_slug, 'اسلاگ بارنامه همان عددخانه است').toBe('2048-fa');
      const metrics = completedPost.requestPayload?.metrics as { best_tile?: number } | undefined;
      expect(Number(metrics?.best_tile), 'best_tile بارنامه دست‌کم کاشی هدف است').toBeGreaterThanOrEqual(64);
      expect(seqDone.some((m) => m.type === 'seq_done' && m.index === 0), 'پیام seq_done با index=0 به والد رسید').toBe(true);
    }

    await page.locator('.gmk-sess__handle').click();
    await page.locator('.gmk-sess__end').click();
    await page.getByRole('dialog', { name: 'پایان جلسه' }).getByRole('button', { name: 'پایان جلسه' }).click();

    await expect(page.locator('.gmk-sess__summary')).toBeVisible({ timeout: 15_000 });
    await expect(page.locator('.gmk-sess__sumhead')).toContainText('خلاصهٔ جلسه');
    await expect(page.locator('.gmk-sess__sumhead')).toContainText('امیر رضایی');
    await expect(page.locator('.gmk-sess__sumhead')).toContainText('مجموع ستاره‌های این جلسه: ۰');
    await expect(page.url()).toMatch(/s=summary&sid=[0-9a-f-]{36}/);
    const cards = page.locator('.gmk-sess__sumcard');
    await expect(cards).toHaveCount(2);
    await expect(cards.nth(0)).toContainText('عددخانه');
    await expect(cards.nth(1)).toContainText('دنبال‌رو');

    // دو شاخهٔ مجاز برای کارت عددخانه — دقیقاً یکی باید برقرار باشد:
    // ۱) خط کامل بازی‌محور «عددخانه — کاشی ۶۴ · N حرکت · ستاره‌ها S از ۳» با ارقام فارسی و پشتوانهٔ POST؛
    // ۲) شاخهٔ ناتمام/بدون نتیجه («ناتمام» پس از abandoned یا «بدون ثبت نتیجه — فقط اجرا» وقتی پل نتیجه نداد).
    const adadCard = page.locator('.gmk-sess__sumcard', { hasText: 'عددخانه' }).first();
    const cardText = (await adadCard.innerText()).trim();
    const notDone = cardText.includes('بدون ثبت نتیجه — فقط اجرا') || cardText.includes('ناتمام');
    const completedLine = !notDone && cardText.includes('کاشی') && cardText.includes('حرکت') && cardText.includes('ستاره‌ها');
    expect(completedLine || notDone, `خط نتیجهٔ عددخانه باید یکی از دو شاخه باشد — متن کارت: «${cardText}»`).toBe(true);
    expect(completedLine && notDone, 'دو شاخه هم‌زمان برقرار نیستند').toBe(false);
    if (completedLine) {
      expect(diag.arcadePosts.length, 'خط کامل نتیجه بدون POST arcade ممکن نیست').toBeGreaterThan(0);
      expect(cardText, 'خط نتیجه با ارقام فارسی است').toMatch(/[۰-۹]/);
    }

    expectCleanDiagnostics(diag, 'دور درون‌جلسهٔ عددخانه');
    diag.detach();
  });
});
