import { test, expect } from '@playwright/test';

// آزمون مرورگری «برج برنامه‌ریزی» (tower-fa) — مبنای طراحی: docs/games/arcade/tower-fa/TESTPLAN.md (B3-B7)
// و docs/games/design/TOWER-SERVER-CONTRACT.md (موارد ۱۴ و ۱۵). الگوی ساختاری آینهٔ adadkhaneh-session.spec.ts است.
// باندبندی رأی ناظر (ضمیمهٔ ناظر DESIGN رأی ۴): سن ناشناخته یا زیر ۷ = سطح‌های ۱ تا ۳؛ سن ۷ تا ۱۵ = هر شش سطح.
// دور کامل ۱۲مسأله‌ای (B3 و B6) با ?age=9 اجرا می‌شود؛ دور بدون سن باند ۳سطحی است (B4 و B5 و B7).
// حل هر مسأله با توالی بهینهٔ BFS استخراج‌شده از خود DOM (برد هدف + برد بازی) — سنجش واقعی ضربهٔ انتخاب-رهاکردن
// روی .peg-zone[data-peg] با ظرفیت میله‌ها [3,2,1] — پورت حل‌گر مرجع scripts/tower-selfplay.py.

test.use({ viewport: { width: 834, height: 1112 } });

const TOWER_PAGE = '/arcade/tower-fa/';
const ARCADE_API_RE = /\/api\/arcade\//;
const TOWER_STORAGE_KEYS = ['tower-fa-level', 'tower-fa-age', '__arcade_bridge_pending'];

const FA_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];
const fa = (n: number): string => String(n).replace(/[0-9]/g, (d) => FA_DIGITS[Number(d)]);
const toLatin = (s: string): string => String(s).replace(/[۰-۹]/g, (d) => String(FA_DIGITS.indexOf(d)));

// کمینهٔ اعلامی دو مسألهٔ هر سطح از LEVELS (tower.js:26-75) — ناهم‌خوانی BFS با این جدول یعنی دادهٔ LEVELS خراب است.
const LEVEL_MIN_SUMS = [4, 6, 8, 10, 12, 14];
const PROBLEM_MINS = [2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7];

const CAPS = [3, 2, 1];
const COLOR_TO_CODE: Record<string, string> = { red: 'R', blue: 'B', green: 'G', yellow: 'Y' };

type BallDom = { c: string; x: number; top: number };
type Stacks = string[][];
type PegPair = [number, number];

type TowerScope = {
  board: (sel: string) => import('@playwright/test').Locator;
  zone: (peg: number) => import('@playwright/test').Locator;
  movesBadge: () => import('@playwright/test').Locator;
  solvedBadge: () => import('@playwright/test').Locator;
  levelBadge: () => import('@playwright/test').Locator;
  problemBadge: () => import('@playwright/test').Locator;
  levelPanel: () => import('@playwright/test').Locator;
  levelNote: () => import('@playwright/test').Locator;
  nextBtn: () => import('@playwright/test').Locator;
  finish: () => import('@playwright/test').Locator;
  finishNote: () => import('@playwright/test').Locator;
  mapNodes: (mapSel: string) => import('@playwright/test').Locator;
};

function towerScopeOf(loc: (sel: string) => import('@playwright/test').Locator): TowerScope {
  return {
    board: (sel) => loc(sel),
    zone: (peg) => loc(`#tower-play .peg-zone[data-peg="${peg}"]`),
    movesBadge: () => loc('#tower-moves'),
    solvedBadge: () => loc('#tower-solved'),
    levelBadge: () => loc('#tower-level'),
    problemBadge: () => loc('#tower-problem'),
    levelPanel: () => loc('#tower-level-done'),
    levelNote: () => loc('#tower-level-note'),
    nextBtn: () => loc('#tower-next'),
    finish: () => loc('#tower-finish'),
    finishNote: () => loc('#tower-finish-note'),
    mapNodes: (mapSel) => loc(`${mapSel} .play-map__node`)
  };
}

type ArcadePostRecord = { url: string; status: number; requestPayload: Record<string, unknown> | null };

type Diagnostics = {
  consoleErrors: string[];
  failedRequests: string[];
  arcadeCalls: string[];
  arcadePosts: ArcadePostRecord[];
  detach: () => void;
};

// شنونده‌ها پیش از هر goto وصل می‌شوند — الگوی adadkhaneh-session.spec.ts:36-91 — به‌علاوهٔ ردیاب فراخوان‌های arcade.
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

// پاک‌سازی کلیدها پیش از هر بارگذاری سند (addInitScript پیش از اسکریپت‌های صفحه اجرا می‌شود، حتی در iframe هم‌مبدا)
async function clearTowerStorage(page: import('@playwright/test').Page, preset?: Record<string, string>): Promise<void> {
  await page.addInitScript(({ keys, preset }: { keys: string[]; preset: Record<string, string> }) => {
    try {
      for (const k of keys) window.localStorage.removeItem(k);
      for (const [k, v] of Object.entries(preset)) window.localStorage.setItem(k, v);
    } catch {
      // روی about:blank نادیده گرفته می‌شود
    }
  }, { keys: TOWER_STORAGE_KEYS, preset: preset ?? {} });
}

// استخراج پشتهٔ سه میله از خود DOM — نگاشت هندسی مطلق همان حل‌گر مرجع پایتونی:
// مرکز توپ = left + ۲۶ (عرض توپ ۵۲) و میلهٔ i در عرض/۴ × (i+1)؛ پشته از توپ پایین‌تر (top بزرگ‌تر) به بالا.
function toStacks(balls: BallDom[], boardW: number): Stacks {
  const stacks: Stacks = [[], [], []];
  const quarter = boardW / 4;
  const sorted = [...balls].sort((a, b) => b.top - a.top);
  for (const b of sorted) {
    let peg = Math.round((b.x + 26) / quarter) - 1;
    peg = Math.max(0, Math.min(2, peg));
    stacks[peg].push(COLOR_TO_CODE[b.c] ?? '');
  }
  return stacks;
}

const stacksKey = (s: Stacks): string => JSON.stringify(s);

// BFS با ظرفیت میله‌ها [3,2,1] — گام مجاز برداشتن توپِ بالای یک میله و گذاشتن روی میلهٔ ناپُر؛ هدف برابری دقیق پشته‌ها.
function bfs(start: Stacks, goal: Stacks): PegPair[] {
  if (stacksKey(start) === stacksKey(goal)) return [];
  const seen = new Set<string>([stacksKey(start)]);
  let frontier: Array<{ s: Stacks; path: PegPair[] }> = [{ s: start, path: [] }];
  while (frontier.length) {
    const next: Array<{ s: Stacks; path: PegPair[] }> = [];
    for (const { s, path } of frontier) {
      for (let f = 0; f < 3; f += 1) {
        if (s[f].length === 0) continue;
        for (let t = 0; t < 3; t += 1) {
          if (t === f || s[t].length >= CAPS[t]) continue;
          const ns = s.map((st) => [...st]);
          const ball = ns[f].pop()!;
          ns[t].push(ball);
          const key = stacksKey(ns);
          if (seen.has(key)) continue;
          const npath: PegPair[] = [...path, [f, t]];
          if (key === stacksKey(goal)) return npath;
          seen.add(key);
          next.push({ s: ns, path: npath });
        }
      }
    }
    frontier = next;
  }
  throw new Error(`BFS هیچ مسیری از ${stacksKey(start)} به ${stacksKey(goal)} نیافت`);
}

type BoardDump = { width: number; balls: BallDom[] };

async function dumpBoard(scope: TowerScope, sel: string): Promise<BoardDump> {
  return scope.board(sel).evaluate((el) => {
    const board = el as HTMLElement;
    const balls = Array.from(board.querySelectorAll('.ball')).map((b) => {
      const elB = b as HTMLElement;
      const m = elB.className.match(/ball-(red|blue|green|yellow)/);
      return {
        c: m ? m[1] : '',
        x: Math.round(parseInt(elB.style.left, 10)),
        top: parseInt(elB.style.top, 10)
      };
    });
    return { width: board.clientWidth, balls };
  });
}

async function movesCount(scope: TowerScope): Promise<number> {
  const text = (await scope.movesBadge().textContent()) ?? '';
  const digits = toLatin(text).replace(/[^0-9]/g, '');
  return digits === '' ? -1 : Number(digits);
}

// حل مسألهٔ جاری روی برد با توالی BFS — شمارندهٔ واقعی پس از هر جفت افزایش می‌یابد و روی حرکت پایانی
// نشان «برج ساخته شد» آشکار می‌شود؛ شمارندهٔ همان لحظه = حرکت‌های واقعی مسأله و باید دقیقاً min باشد.
async function solveCurrentProblem(scope: TowerScope, expectedMin: number): Promise<number> {
  const goalDump = await dumpBoard(scope, '#tower-goal');
  const playDump = await dumpBoard(scope, '#tower-play');
  const goal = toStacks(goalDump.balls, goalDump.width);
  const play = toStacks(playDump.balls, playDump.width);
  const seq = bfs(play, goal);
  expect(seq.length, `طول توالی BFS برابر کمینهٔ اعلامی (${expectedMin}) مسألهٔ جاری است`).toBe(expectedMin);
  expect(seq.length, 'مسألهٔ آغازشده دست‌کم یک حرکت بهینه دارد').toBeGreaterThanOrEqual(1);
  for (let i = 0; i < seq.length; i += 1) {
    const [f, t] = seq[i];
    const last = i === seq.length - 1;
    const before = await movesCount(scope);
    await scope.zone(f).click();
    await scope.zone(t).click();
    if (!last) {
      await expect
        .poll(() => movesCount(scope), { timeout: 3_000, message: `افزایش شمارندهٔ حرکت پس از جفت ${f}→${t}` })
        .toBeGreaterThan(before);
    } else {
      await expect(scope.solvedBadge(), 'نشان «برج ساخته شد» پس از حرکت پایانی آشکار می‌شود').toBeVisible({ timeout: 3_000 });
      const actual = await movesCount(scope);
      expect(actual, `حرکت‌های واقعی مسأله برابر min BFS است — ${actual} در برابر ${expectedMin}`).toBe(expectedMin);
      return actual;
    }
  }
  throw new Error('توالی BFS خالی — مسأله با آغازِ هم‌ارز هدف ساخته شده است');
}

// دور کامل یک باند: برای هر سطح دو مسأله، پنل سطح با یادداشت «کمینهٔ ممکن» و دکمهٔ بعد؛ در سطح پایانی «پایان».
async function playBand(scope: TowerScope, bandSize: number, screenshotMid?: (step: string) => Promise<void>): Promise<void> {
  let problemIndex = 0;
  for (let level = 1; level <= bandSize; level += 1) {
    for (let prob = 1; prob <= 2; prob += 1) {
      await expect(scope.levelBadge()).toHaveText(`سطح ${fa(level)} از ${fa(bandSize)}`);
      await expect(scope.problemBadge()).toHaveText(`مسألهٔ ${fa(prob)} از ۲`);
      await solveCurrentProblem(scope, PROBLEM_MINS[problemIndex]);
      problemIndex += 1;
      await expect(scope.solvedBadge(), 'نشان پس از بازخورد ۹۵۰ میلی‌ثانیه‌ای پنهان می‌شود').toBeHidden({ timeout: 4_000 });
      if (screenshotMid && problemIndex === 4) await screenshotMid('mid');
    }
    await expect(scope.levelPanel(), `پنل پایان سطح ${level} نمایان می‌شود`).toBeVisible({ timeout: 4_000 });
    await expect(scope.levelNote()).toContainText(`کمینهٔ ممکن: ${fa(LEVEL_MIN_SUMS[level - 1])}`);
    await scope.nextBtn().click();
    await expect(scope.levelPanel()).toBeHidden({ timeout: 4_000 });
  }
}

async function expectMapOneRow(scope: TowerScope, mapSel: string, nodeCount: number, label: string): Promise<void> {
  const nodes = scope.mapNodes(mapSel);
  await expect(nodes, `${label}: ${nodeCount} گره در نقشه`).toHaveCount(nodeCount);
  const ys: number[] = [];
  for (let i = 0; i < nodeCount; i += 1) {
    const box = await nodes.nth(i).boundingBox();
    expect(box, `کادر گرهٔ ${i + 1} نقشهٔ ${label}`).not.toBeNull();
    ys.push(box!.y);
  }
  const y0 = ys[0];
  for (let i = 1; i < ys.length; i += 1) {
    expect(Math.abs(ys[i] - y0), `${label}: گرهٔ ${i + 1} هم‌سطر گرهٔ اول است — y=${ys[i]} در برابر ${y0}`).toBeLessThanOrEqual(1);
  }
}

test.describe('برج (tower-fa): دور مستقل، دور درون‌جلسه با پل نتیجه و پین‌های بصری', () => {

  // B3 نقشهٔ آزمون: دور کامل مستقل ۱۲مسأله‌ای (نردبان شش‌سطحی با ?age=9) با صفر فراخوان /api/arcade —
  // قرارداد TOWER-SERVER-CONTRACT مورد ۱۵. در باند ناشناخته (بدون سن) دور مستقل باند ۳سطحی است؛ رأی ناظر ۴.
  test('دور مستقل کامل برج (?age=9): حل ۱۲ مسأله با BFS واقعی، پردهٔ پایان «۵۴ در ۱۲ مسأله»، صفر تماس arcade', async ({ page }) => {
    test.setTimeout(240_000);
    const diag = attachDiagnostics(page);
    await clearTowerStorage(page);

    const res = await page.goto(`${TOWER_PAGE}?age=9`, { waitUntil: 'load' });
    expect(res?.status(), 'بارگذاری صفحهٔ برج').toBe(200);

    const openCurtain = page.locator('#tower-open');
    await expect(openCurtain, 'پردهٔ آغاز برج نمایان است').toBeVisible();
    await expect(page.locator('#tower-start')).toBeVisible();

    // پین نقشهٔ پردهٔ آغاز در ۸۳۴×۱۱۱۲ — شش گره یک‌سطر (رفع P2؛ B6 نیمهٔ اول)
    const scope = towerScopeOf((sel) => page.locator(sel));
    await expectMapOneRow(scope, '#tower-map-open', 6, 'پردهٔ آغاز');

    await page.locator('#tower-start').click();
    await expect(openCurtain, 'پردهٔ آغاز پس از شروع پنهان می‌شود').toBeHidden();

    await playBand(scope, 6);

    await expect(scope.finish(), 'پردهٔ پایان پس از سطح ششم نمایان می‌شود').toBeVisible({ timeout: 5_000 });
    await expect(scope.finishNote()).toHaveText('حرکت‌های تو در این دور: ۵۴ در ۱۲ مسأله');

    // ادعای صفر فراخوان arcade در دور مستقل: بدون پارامتر bridge پل کاملاً خاموش است و صف معلق نمی‌سازد.
    expect(diag.arcadeCalls, `فراخوان arcade در دور مستقل — ${diag.arcadeCalls.join(' | ')}`).toHaveLength(0);
    const pending = await page.evaluate(() => window.localStorage.getItem('__arcade_bridge_pending'));
    expect(pending, 'صف معلق پل باید در دور مستقل خالی بماند').toBeNull();

    expectCleanDiagnostics(diag, 'دور مستقل برج');
    diag.detach();
  });

  // B4 نقشهٔ آزمون + قرارداد مورد ۱۴: دور درون‌جلسه با سرور واقعی — آیتم اول برج، آیتم دوم دنبال‌رو؛
  // بدون سن = باند محافظه‌کار ۳سطحی؛ دقیقاً یک POST completed در پایان باند (گزارش میان‌راهی ممنوع — رأی ناظر ۲).
  test('دور درون‌جلسهٔ برج — پل نتیجه: iframe با bridge و ai، حل باند ۳سطحی، یک POST قراردادی و خط کامل خلاصه', async ({ page }) => {
    test.setTimeout(240_000);
    await clearTowerStorage(page);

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

    // صف دو آیتمی با دست: برج در بلوک اصلی و دنبال‌رو در خاتمه‌کننده — نقش‌ها از ARCADE_FALLBACK
    await page.locator('.gmk-sess__slot--main .gmk-sess__add').click();
    const mainDialog = page.getByRole('dialog', { name: 'افزودن به بلوک اصلی' });
    const mainRow = mainDialog.locator('.gmk-sess__pickrow', { hasText: 'برج برنامه‌ریزی' });
    await expect(mainRow).toBeVisible({ timeout: 10_000 });
    await mainRow.getByRole('button', { name: 'افزودن برج برنامه‌ریزی به بلوک اصلی' }).click();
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
    expect(postBody?.items?.map((it) => it.ref), 'آیتم اول برج و آیتم دوم دنبال‌رو است').toEqual(['tower-fa', 'pursuit-rotor-fa']);
    expect(postBody?.items?.[0]).toMatchObject({ slot: 'main', order: 0 });
    expect(postBody?.items?.[1]).toMatchObject({ slot: 'closing', order: 1 });
    const firstSeqUrl = postJson?.data?.seq?.[0]?.url ?? '';
    expect(firstSeqUrl, 'seq[0].url توکن پل را با bridge و ai حمل می‌کند').toContain('bridge=');
    expect(firstSeqUrl).toContain('ai=0');

    const frame = page.locator('iframe.gmk-sess__frame');
    // قرارداد seq: /arcade/<slug>/?bridge=<64hex>&ai=<i> — بدون پارامتر سن (شکاف P3؛ باند از رأی ناظر ۴ محافظه‌کار است)
    await expect(frame).toHaveAttribute('src', /^\/arcade\/tower-fa\/\?bridge=[0-9a-f]{64}&ai=0$/, { timeout: 15_000 });
    const gameFrame = page.frameLocator('iframe.gmk-sess__frame');
    await expect(gameFrame.locator('#tower-open')).toBeVisible({ timeout: 15_000 });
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

    await gameFrame.locator('#tower-start').click();
    await expect(gameFrame.locator('#tower-open')).toBeHidden({ timeout: 5_000 });

    const scope = towerScopeOf((sel) => gameFrame.locator(sel));
    await expect(scope.levelBadge(), 'بدون سن: نوار سطح باند ۳سطحی را نشان می‌دهد').toHaveText('سطح ۱ از ۳');

    // سطح ۱ و ۲: هیچ POST میان‌راهی نباید رخ دهد (گزارش فقط در پایان باند — رأی ناظر ۲)
    for (const level of [1, 2]) {
      for (const prob of [1, 2]) {
        await expect(scope.levelBadge()).toHaveText(`سطح ${fa(level)} از ۳`);
        await expect(scope.problemBadge()).toHaveText(`مسألهٔ ${fa(prob)} از ۲`);
        await solveCurrentProblem(scope, PROBLEM_MINS[(level - 1) * 2 + (prob - 1)]);
        await expect(scope.solvedBadge()).toBeHidden({ timeout: 4_000 });
      }
      await expect(scope.levelPanel()).toBeVisible({ timeout: 4_000 });
      await expect(scope.levelNote()).toContainText(`کمینهٔ ممکن: ${fa(LEVEL_MIN_SUMS[level - 1])}`);
      expect(diag.arcadePosts, `پس از سطح ${level} هنوز هیچ POST arcade نباید باشد`).toHaveLength(0);
      expect(diag.arcadeCalls, `پس از سطح ${level} هنوز هیچ فراخوان arcade نباید باشد`).toHaveLength(0);
      await scope.nextBtn().click();
      await expect(scope.levelPanel()).toBeHidden({ timeout: 4_000 });
    }

    // سطح ۳ = آخرین سطح باند: پنل نمایان می‌شود و گزارش end-of-band در همین لحظه می‌رود
    for (const prob of [1, 2]) {
      await expect(scope.problemBadge()).toHaveText(`مسألهٔ ${fa(prob)} از ۲`);
      await solveCurrentProblem(scope, PROBLEM_MINS[4 + (prob - 1)]);
      await expect(scope.solvedBadge()).toBeHidden({ timeout: 4_000 });
    }
    await expect(scope.levelPanel()).toBeVisible({ timeout: 4_000 });
    await expect(scope.nextBtn()).toHaveText('پایان');

    await expect
      .poll(() => diag.arcadePosts.length, { timeout: 10_000, message: 'رسیدن POST completed پایان باند' })
      .toBe(1);
    const completedPost = diag.arcadePosts[0];
    expect(completedPost.status, 'POST نتیجهٔ arcade موفق است').toBe(200);
    const token = (firstSeqUrl.match(/bridge=([0-9a-f]{64})/) ?? [])[1] ?? '';
    expect(completedPost.url, `POST به مسیر توکن پل می‌رود — ${completedPost.url}`).toContain(`/api/arcade/${token}/results`);
    const payload = completedPost.requestPayload ?? {};
    expect(payload.game_slug, 'اسلاگ بارنامه برج است').toBe('tower-fa');
    expect(payload.end_state, 'بارنامه completed است').toBe('completed');
    expect(payload.level_index, 'level_index پایان باند = ۳').toBe(3);
    expect(payload.score_raw, 'score_raw جمع ستارهٔ سه سطح سه‌ستاره = ۹').toBe(9);
    expect(payload.age_years, 'بدون سن: age_years نُل است').toBeNull();
    expect(payload.metrics, 'سنجه‌های پنج‌گانهٔ قرارداد عیناً').toEqual({
      moves_total: 18,
      perfect_problems: 6,
      levels_done: 3,
      stars: 3,
      passed: 1
    });

    const seqDone = await page.evaluate(() => (window as unknown as { __e2eSeqDone?: Array<{ type?: string; index?: number }> }).__e2eSeqDone ?? []);
    expect(seqDone.some((m) => m.type === 'seq_done' && m.index === 0), 'پیام seq_done با index=0 به والد رسید').toBe(true);

    await scope.nextBtn().click();
    await expect(scope.finish(), 'پردهٔ پایان برج پس از «پایان» نمایان می‌شود').toBeVisible({ timeout: 5_000 });
    await expect(scope.finishNote()).toHaveText('حرکت‌های تو در این دور: ۱۸ در ۶ مسأله');

    // پایان جلسه از UI و خلاصهٔ جلسه با خط کامل بازی‌محور برج
    await page.locator('.gmk-sess__handle').click();
    await page.locator('.gmk-sess__end').click();
    await page.getByRole('dialog', { name: 'پایان جلسه' }).getByRole('button', { name: 'پایان جلسه' }).click();

    await expect(page.locator('.gmk-sess__summary')).toBeVisible({ timeout: 15_000 });
    await expect(page.locator('.gmk-sess__sumhead')).toContainText('خلاصهٔ جلسه');
    await expect(page.locator('.gmk-sess__sumhead')).toContainText('امیر رضایی');
    const cards = page.locator('.gmk-sess__sumcard');
    await expect(cards).toHaveCount(2);
    await expect(cards.nth(0)).toContainText('برج برنامه‌ریزی');
    await expect(cards.nth(1)).toContainText('دنبال‌رو');
    const towerCard = page.locator('.gmk-sess__sumcard', { hasText: 'برج برنامه‌ریزی' }).first();
    await expect(towerCard).toContainText('برج برنامه‌ریزی — ۳ سطح · ۱۸ حرکت · ستاره‌ها ۳ از ۳');
    const towerText = (await towerCard.innerText()).trim();
    expect(towerText, 'خط برج با ارقام فارسی است').toMatch(/[۰-۹]/);
    expect(towerText, 'خط برج هیچ رقم لاتین ندارد').not.toMatch(/[0-9]/);

    expect(diag.arcadePosts, 'دقیقاً یک POST arcade در کل دور').toHaveLength(1);
    expectCleanDiagnostics(diag, 'دور درون‌جلسهٔ برج');
    diag.detach();
  });

  // B5 نقشهٔ آزمون: پین بصری نشان حل‌شدن (رفع P1) — در بارگذاری با پردهٔ باز، #tower-solved پنهان است
  // (سبک .solved-badge[hidden] غلبه دارد)؛ پس از حل نخستین مسأله همان نشان آشکار و سپس پنهان می‌شود.
  test('نشان «برج ساخته شد» در بارگذاری پنهان است و فقط در بازهٔ بازخورد پس از حل آشکار می‌شود', async ({ page }) => {
    test.setTimeout(60_000);
    const diag = attachDiagnostics(page);
    await clearTowerStorage(page);

    const res = await page.goto(TOWER_PAGE, { waitUntil: 'load' });
    expect(res?.status(), 'بارگذاری صفحهٔ برج').toBe(200);
    await expect(page.locator('#tower-open'), 'پردهٔ آغاز نمایان است').toBeVisible();
    await expect(page.locator('#tower-solved'), 'نشان حل‌شدن پیش از هر بازی پنهان است').toBeHidden();

    await page.locator('#tower-start').click();
    await expect(page.locator('#tower-open')).toBeHidden();
    await expect(page.locator('#tower-solved')).toBeHidden();

    const scope = towerScopeOf((sel) => page.locator(sel));
    await solveCurrentProblem(scope, PROBLEM_MINS[0]);
    await expect(scope.solvedBadge(), 'نشان پس از حرکت پایانی مسألهٔ اول آشکار شد').toBeVisible();
    await expect(scope.solvedBadge(), 'نشان پس از بازخورد پنهان می‌شود').toBeHidden({ timeout: 4_000 });

    expect(diag.arcadeCalls, 'دور مستقل بدون هیچ تماس arcade').toHaveLength(0);
    expectCleanDiagnostics(diag, 'پین نشان حل‌شدن');
    diag.detach();
  });

  // B6 نقشهٔ آزمون: پین نبودِ شکستن ردیف نقشه در ۸۳۴×۱۱۱۲ (رفع P2) — هر شش گرهٔ هر دو نقشه یک y مشترک دارند.
  test('نقشهٔ مراحل در پرتره ۸۳۴×۱۱۱۲ یک‌سطر می‌ماند: شش گرهٔ پردهٔ آغاز و پردهٔ پایان هم‌سطرند', async ({ page }) => {
    test.setTimeout(240_000);
    const diag = attachDiagnostics(page);
    await clearTowerStorage(page);

    const res = await page.goto(`${TOWER_PAGE}?age=9`, { waitUntil: 'load' });
    expect(res?.status(), 'بارگذاری صفحهٔ برج').toBe(200);
    await expect(page.locator('#tower-open')).toBeVisible();

    const scope = towerScopeOf((sel) => page.locator(sel));
    await expectMapOneRow(scope, '#tower-map-open', 6, 'پردهٔ آغاز');

    await page.locator('#tower-start').click();
    await expect(page.locator('#tower-open')).toBeHidden();
    await playBand(scope, 6);

    await expect(scope.finish()).toBeVisible({ timeout: 5_000 });
    await expectMapOneRow(scope, '#tower-map-finish', 6, 'پردهٔ پایان');

    expectCleanDiagnostics(diag, 'پین نقشهٔ یک‌سطر');
    diag.detach();
  });

  // B7 نقشهٔ آزمون: پین استقلال از پیشرفت (رفع شاهد ۳) — پیشرفت ذخیره‌شده فقط نمایشی است؛
  // دور تازه همیشه از پلهٔ اول نردبانِ باند آغاز می‌شود (beginRun(0)) — رأی ناظر ۴: بدون سن باند ۳سطحی است.
  test('پیشرفت ذخیره‌شده فقط نقشه را پر می‌کند؛ شروع، دور تازه از سطح ۱ باند ۳سطحی می‌گشاید', async ({ page }) => {
    test.setTimeout(60_000);
    const diag = attachDiagnostics(page);
    await clearTowerStorage(page, { 'tower-fa-level': '5' });

    const res = await page.goto(TOWER_PAGE, { waitUntil: 'load' });
    expect(res?.status(), 'بارگذاری صفحهٔ برج').toBe(200);
    await expect(page.locator('#tower-open')).toBeVisible();

    // نمایشِ نقشه از پیشرفت می‌آید: min(5, اندازهٔ باند ۳) = سه گرهٔ انجام‌شده بدون گرهٔ جاری
    const scope = towerScopeOf((sel) => page.locator(sel));
    const nodes = scope.mapNodes('#tower-map-open');
    await expect(nodes).toHaveCount(3);
    await expect(page.locator('#tower-map-open .play-map__node--done')).toHaveCount(3);
    await expect(page.locator('#tower-map-open .play-map__node--cur')).toHaveCount(0);

    await page.locator('#tower-start').click();
    await expect(page.locator('#tower-open')).toBeHidden();
    await expect(scope.levelBadge(), 'دور تازه از پلهٔ اول نردبان باند ۳سطحی آغاز می‌شود').toHaveText('سطح ۱ از ۳');
    await expect(scope.problemBadge()).toHaveText('مسألهٔ ۱ از ۲');
    await expect(scope.movesBadge()).toHaveText('حرکت‌های تو: ۰');

    expect(diag.arcadeCalls, 'دور مستقل بدون هیچ تماس arcade').toHaveLength(0);
    expectCleanDiagnostics(diag, 'پین استقلال از پیشرفت');
    diag.detach();
  });
});
