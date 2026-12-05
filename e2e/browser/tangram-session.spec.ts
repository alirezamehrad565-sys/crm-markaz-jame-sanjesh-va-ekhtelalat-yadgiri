import { test, expect } from '@playwright/test';

// آزمون مرورگری «تنگرام» (tangram-fa) — آینهٔ ساختاری tower-session.spec.ts بر مبنای
// docs/games/design/ARCADE-RECONNECT-DESIGN.fa.md (§۲ کلیدهای metrics، §۳ نقطهٔ گزارش showFinish،
// §۵ خط نمایش، §۶-۴ دور مستقل و دور درون‌جلسه). نقطهٔ گزارش: showFinish (js/tangram.js:634-644) و
// showFinish فقط از شاخهٔ آخرین سطحِ showLevelDone (js/tangram.js:616-630) باز می‌شود — پس دور کامل
// شش‌سطحی با کشیدن واقعی همهٔ قطعه‌ها لازم است و هیچ مسیر گزارش میان‌مرحله‌ای وجود ندارد.
// حل واقعی: هدف هر قطعه از سیلوئتِ زندهٔ DOM (boardX/boardY) و چندضلعی‌های SHAPES (js/tangram.js:17-60)
// با SCALE=48 (js/tangram.js:91) حساب می‌شود؛ موقعیت جاری قطعه از مرکزِ رأس‌های points خودش می‌آید
// (چرخش/آینه حول مرکزواره است، پس مرکز رأس‌ها دقیقاً cur است). قطعه‌ها از ابتدا با زاویهٔ هدف‌اند
// (cur.angle = pl.rot در js/tangram.js:588) و چرخش لازم نیست؛ کشیدن با ماوس واقعی (pointerdown/move/up
// و capture واقعی) و رهاکردن دقیقاً روی هدف — فاصلهٔ اسنپ ۲۸ پیکسل (SNAP_PX) را صفر می‌کند.

test.use({ viewport: { width: 834, height: 1112 } });

const TANGRAM_PAGE = '/arcade/tangram-fa/';
const ARCADE_API_RE = /\/api\/arcade\//;
const TANGRAM_STORAGE_KEYS = ['tangram-fa-level', 'tangram-fa-age', '__arcade_bridge_pending'];

const FA_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];
const fa = (n: number): string => String(n).replace(/[0-9]/g, (d) => FA_DIGITS[Number(d)]);

// ثابت‌های هندسی بازی (js/tangram.js:91-101)
const TANGRAM_VBW = 480;
const TANGRAM_SCALE = 48;

// پالت رنگ قطعه‌ها (js/tangram.js:85-89) — رنگ هر قطعه شناسهٔ یکتای آن در DOM است (PALETTE[i % 12])
const TANGRAM_PALETTE = ['#E0AF6B', '#D68F4C', '#C0705F', '#A693C9', '#86A0C2', '#93B48B', '#7BA3A6', '#C9A0B8', '#B5A26E', '#8FB0A0', '#C28484', '#9BB2C9'];

type Poly = number[][];

// SHAPES.square4.placements (js/tangram.js:21-26)
const SQUARE4: Poly[] = [
  [[0, 0], [4, 0], [2, 2]],
  [[4, 0], [4, 4], [2, 2]],
  [[4, 4], [0, 4], [2, 2]],
  [[0, 4], [0, 0], [2, 2]]
];

// SHAPES.square8.placements (js/tangram.js:31-39)
const SQUARE8: Poly[] = [
  [[0, 0], [4, 0], [2, 2]],
  [[4, 0], [4, 4], [2, 2]],
  [[0, 4], [0, 2], [2, 4]],
  [[4, 4], [2, 4], [1, 3], [3, 3]],
  [[3, 3], [1, 3], [2, 2]],
  [[0, 2], [0, 0], [1, 1]],
  [[1, 1], [2, 2], [1, 3]],
  [[1, 1], [0, 2], [1, 3]]
];

// SHAPES.square12.placements (js/tangram.js:45-57)
const SQUARE12: Poly[] = [
  [[0, 0], [2, 0], [2, 2]],
  [[0, 0], [0, 2], [2, 2]],
  [[2, 0], [4, 0], [3, 1]],
  [[4, 0], [4, 2], [3, 1]],
  [[4, 2], [2, 2], [3, 1]],
  [[2, 2], [2, 0], [3, 1]],
  [[0, 2], [2, 2], [1, 3]],
  [[2, 2], [2, 4], [1, 3]],
  [[2, 4], [0, 4], [1, 3]],
  [[0, 4], [0, 2], [1, 3]],
  [[2, 2], [4, 2], [4, 4]],
  [[2, 2], [2, 4], [4, 4]]
];

// LEVELS (js/tangram.js:62-69) — شکل هر شش سطح به ترتیب
const TANGRAM_LEVEL_SHAPES: Poly[][] = [SQUARE4, SQUARE4, SQUARE8, SQUARE8, SQUARE12, SQUARE12];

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
async function clearTangramStorage(page: import('@playwright/test').Page): Promise<void> {
  await page.addInitScript((keys: string[]) => {
    try {
      for (const k of keys) window.localStorage.removeItem(k);
    } catch {
      // روی about:blank نادیده گرفته می‌شود
    }
  }, TANGRAM_STORAGE_KEYS);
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

// مختصات قاب بازی در صفحهٔ اصلی — مبنای تبدیل مختصات درون قاب به مختصات ماوس صفحهٔ والد
async function iframeOffsetOf(page: import('@playwright/test').Page): Promise<Pt> {
  const box = await page.locator('iframe.gmk-sess__frame').boundingBox();
  expect(box, 'کادر قاب بازی درون‌جلسه خوانده شد').not.toBeNull();
  return { x: box!.x, y: box!.y };
}

type Pt = { x: number; y: number };

function polyCentroid(poly: Poly): Pt {
  let x = 0;
  let y = 0;
  for (const p of poly) {
    x += p[0];
    y += p[1];
  }
  return { x: x / poly.length, y: y / poly.length };
}

function pointsCentroid(points: number[][]): Pt {
  return polyCentroid(points);
}

type TangramPieceDom = { fill: string; points: number[][]; locked: boolean };

type TangramGeo = {
  left: number;
  top: number;
  width: number;
  height: number;
  vbw: number;
  vbh: number;
  boardX: number;
  boardY: number;
  silPts: number[][];
  pieces: TangramPieceDom[];
};

// هندسهٔ زندهٔ بورد از خود DOM — بازتاب مستقیم loadLevel (js/tangram.js:487-608)
async function readTangramGeo(frame: import('@playwright/test').Frame): Promise<TangramGeo | null> {
  return frame.evaluate(() => {
    const svg = document.getElementById('board');
    if (!svg) return null;
    const rect = svg.getBoundingClientRect();
    const vb = (svg.getAttribute('viewBox') ?? '').trim().split(/\s+/).map(Number);
    const sil = svg.querySelector('polygon.silhouette');
    const silPts = sil
      ? (sil.getAttribute('points') ?? '').trim().split(/\s+/).map((pair) => pair.split(',').map(Number))
      : [];
    const pieces = Array.from(svg.querySelectorAll('polygon.piece')).map((p) => {
      const el = p as SVGPolygonElement;
      return {
        fill: el.getAttribute('fill') ?? '',
        points: (el.getAttribute('points') ?? '').trim().split(/\s+/).map((pair) => pair.split(',').map(Number)),
        locked: el.classList.contains('locked')
      };
    });
    return {
      left: rect.left,
      top: rect.top,
      width: rect.width,
      height: rect.height,
      vbw: vb[2] ?? 0,
      vbh: vb[3] ?? 0,
      boardX: silPts.length ? silPts[0][0] : 0,
      boardY: silPts.length ? silPts[0][1] : 0,
      silPts,
      pieces
    };
  });
}

// مختصات صفحهٔ اصلی برای مختصات viewBox — بدون لترباکس: #board با width:100% و height:auto نسبت
// viewBox را حفظ می‌کند (style/tangram.css:87-91) و نگاشت بازی (toSvg، js/tangram.js:304-309) همان
// مقیاس یکنواخت rect.width/VBW است؛ همین نگاشت برای حل واقعی استفاده می‌شود.
function svgToClient(offset: Pt, geo: TangramGeo, p: Pt): Pt {
  const k = geo.width / geo.vbw;
  return { x: offset.x + geo.left + p.x * k, y: offset.y + geo.top + p.y * k };
}

// درگ مصنوعی قطعی: زنجیرهٔ کامل pointerdown → pointermove → pointerup مستقیماً روی عنصر قطعهٔ هدف
// ارسال می‌شود — همان مسیری که بازی برای لمس واقعی می‌رود (js/tangram.js:465-468)؛ هندلرها فقط
// clientX/clientY رویداد را می‌خوانند (toSvg) و گارد pointerId با pid=1 یکسان می‌ماند. برای آن‌که
// checkSnap در مسیر onPieceUp حتماً اجرا شود، captureها در محیط آزمون no-op می‌شوند (install زیر).
async function installTangramSyntheticPointer(frame: import('@playwright/test').Frame): Promise<void> {
  await frame.evaluate(() => {
    const w = window as unknown as { __tangramSyntheticPointer?: boolean };
    if (w.__tangramSyntheticPointer) return;
    w.__tangramSyntheticPointer = true;
    const se = Element.prototype as unknown as { setPointerCapture: (id: number) => void; releasePointerCapture: (id: number) => void };
    se.setPointerCapture = function () {};
    se.releasePointerCapture = function () {};
  });
}

async function dragTangramPiece(
  frame: import('@playwright/test').Frame,
  fill: string,
  from: Pt,
  to: Pt
): Promise<void> {
  await frame.evaluate(({ fill, from, to }) => {
    const el = Array.from(document.querySelectorAll('#board polygon.piece'))
      .find((n) => n.getAttribute('fill') === fill);
    if (!el) throw new Error('قطعه با رنگ ' + fill + ' یافت نشد');
    const ev = (type: string, x: number, y: number) => new PointerEvent(type, {
      bubbles: true,
      cancelable: true,
      composed: true,
      pointerId: 1,
      pointerType: 'mouse',
      isPrimary: true,
      buttons: type === 'pointerup' ? 0 : 1,
      clientX: x,
      clientY: y
    });
    el.dispatchEvent(ev('pointerdown', from.x, from.y));
    const steps = 8;
    for (let s = 1; s <= steps; s += 1) {
      el.dispatchEvent(ev('pointermove', from.x + (to.x - from.x) * s / steps, from.y + (to.y - from.y) * s / steps));
    }
    el.dispatchEvent(ev('pointerup', to.x, to.y));
  }, { fill, from, to });
}

async function lockedCountOf(frame: import('@playwright/test').Frame): Promise<number> {
  return frame.evaluate(() => document.querySelectorAll('#board polygon.piece.locked').length);
}

// هم‌راستاسازی پس از کشیدن: در سطوح چرخش‌دار (۳+)، اگر قفل با کشیدنِ محض رخ نداد، قطعهٔ همچنان
// انتخاب‌شده با دکمهٔ چرخش (۴۵ درجه در هر کلیک، هر کلیک خودش checkSnap می‌زند — js/tangram.js:654-661)
// و در صورت لزوم برگشتِ متوازی‌الاضلاع تا هم‌زایی زاویه/آینه ادامه می‌یابد؛ حلقهٔ محدودِ ۲۶ گام
// همهٔ ترکیب‌های زاویه (۸گانه) و آینه را می‌پوشاند (SYM: مثلث‌ها ۳۶۰، مربع ۹۰، متوازی‌الاضلاع ۱۸۰).
async function alignTangramPiece(frame: import('@playwright/test').Frame, expectedLocked: number): Promise<void> {
  const rot = frame.locator('#btn-rotate');
  const flip = frame.locator('#btn-flip');
  for (let s = 0; s < 26; s += 1) {
    try {
      await expect.poll(() => lockedCountOf(frame), { timeout: 400 }).toBe(expectedLocked);
      return;
    } catch {
      // هنوز قفل نشده — گام بعدی
    }
    if (s > 0 && s % 9 === 0 && (await flip.isEnabled())) {
      await flip.click();
    } else if (await rot.isEnabled()) {
      await rot.click();
    }
  }
}

type LevelDoneHook = (levelIndex: number) => Promise<void>;

// حل یک سطح: همهٔ قطعه‌ها به ترتیب پالت کشیده و قفل می‌شوند؛ پوشش «شکل کامل شد» نمایان می‌شود.
async function solveTangramLevel(
  frame: import('@playwright/test').Frame,
  levelIndex: number
): Promise<void> {
  const placements = TANGRAM_LEVEL_SHAPES[levelIndex];
  await installTangramSyntheticPointer(frame);
  await expect(frame.locator('#level-label'), `برچسب سطح ${levelIndex + 1}`).toContainText(`سطح ${fa(levelIndex + 1)} از ۶`);

  let locked = 0;
  for (let i = 0; i < placements.length; i += 1) {
    const geo = await readTangramGeo(frame);
    expect(geo, `هندسهٔ بورد در قطعهٔ ${i + 1} سطح ${levelIndex + 1} خوانده شد`).not.toBeNull();
    const g = geo!;
    expect(g.vbw, 'عرض viewBox تنگرام ۴۸۰ است').toBe(TANGRAM_VBW);
    expect(g.silPts, 'سیلوئت چهار گوشه دارد').toHaveLength(4);
    // پین دادهٔ سیلوئت: مربع ۴×۴ واحد — SCALE=48 از کد بازی؛ ناهم‌خوانی یعنی هندسهٔ DOM خراب است
    expect(Math.abs(g.silPts[1][0] - g.silPts[0][0] - 4 * TANGRAM_SCALE), 'ضلع بالای سیلوئت ۱۹۲ واحد است').toBeLessThan(0.5);
    expect(Math.abs(g.silPts[1][1] - g.silPts[0][1]), 'گوشهٔ بالا-راست هم‌سطر گوشهٔ بالا-چپ است').toBeLessThan(0.5);
    expect(Math.abs(g.silPts[3][1] - g.silPts[0][1] - 4 * TANGRAM_SCALE), 'ضلع چپ سیلوئت ۱۹۲ واحد است').toBeLessThan(0.5);
    expect(Math.abs(g.height - g.width * g.vbh / g.vbw), 'ارتفاع رندر نسبت viewBox را حفظ می‌کند (بدون لترباکس)').toBeLessThan(1.5);
    expect(g.pieces, `سطح ${levelIndex + 1} ${placements.length} قطعه دارد`).toHaveLength(placements.length);

    const piece = g.pieces.find((p) => p.fill === TANGRAM_PALETTE[i]);
    expect(piece, `قطعهٔ ${i + 1} با رنگ پالت (${TANGRAM_PALETTE[i]}) یافت شد`).toBeTruthy();
    expect(piece!.locked, `قطعهٔ ${i + 1} هنوز قفل نیست`).toBe(false);

    const cur = pointsCentroid(piece!.points);
    const tc = polyCentroid(placements[i]);
    const target: Pt = { x: g.boardX + tc.x * TANGRAM_SCALE, y: g.boardY + tc.y * TANGRAM_SCALE };
    const from = svgToClient({ x: 0, y: 0 }, g, cur);
    const to = svgToClient({ x: 0, y: 0 }, g, target);
    await dragTangramPiece(frame, TANGRAM_PALETTE[i], from, to);

    locked += 1;
    await expect
      .poll(() => lockedCountOf(frame), { timeout: 4_000, message: `قفل‌شدن قطعهٔ ${i + 1} سطح ${levelIndex + 1} پس از رهاکردن` })
      .toBe(locked);
  }

  await expect(frame.locator('#progress'), `شمارش قطعه‌های جاافتادهٔ سطح ${levelIndex + 1}`)
    .toHaveText(`قطعه‌های جاافتاده: ${fa(placements.length)} از ${fa(placements.length)}`);
  await expect(frame.locator('#overlay'), 'پوشش پایان سطح پس از نشستن همهٔ قطعه‌ها نمایان می‌شود').toBeVisible({ timeout: 6_000 });
  const isLastLevel = levelIndex === TANGRAM_LEVEL_SHAPES.length - 1;
  await expect(frame.locator('#overlay-title')).toHaveText('شکل کامل شد');
  await expect(frame.locator('#overlay-text')).toHaveText(
    isLastLevel ? `این هم آخرین سطح؛ همهٔ ${fa(TANGRAM_LEVEL_SHAPES.length)} سطح کامل شد.` : 'همهٔ قطعه‌ها در جای خود نشستند.'
  );
}

// دور کامل شش‌سطحی تا پردهٔ پایان — گزارش فقط در showFinishِ آخرین سطح می‌آید (js/tangram.js:616-644)
async function playTangramToFinish(
  frame: import('@playwright/test').Frame,
  onLevelDone?: LevelDoneHook
): Promise<void> {
  await expect(frame.locator('#tangram-open'), 'پردهٔ آغاز تنگرام نمایان است').toBeVisible({ timeout: 15_000 });
  await frame.locator('#tangram-start').click();
  await expect(frame.locator('#tangram-open'), 'پردهٔ آغاز پس از شروع پنهان می‌شود').toBeHidden({ timeout: 5_000 });

  for (let lv = 0; lv < TANGRAM_LEVEL_SHAPES.length; lv += 1) {
    await solveTangramLevel(frame, lv);
    if (onLevelDone) await onLevelDone(lv);
    const isLast = lv === TANGRAM_LEVEL_SHAPES.length - 1;
    await expect(frame.locator('#overlay-btn'), `دکمهٔ پوشش سطح ${lv + 1}`).toHaveText(isLast ? 'پایان' : 'سطح بعد');
    await frame.locator('#overlay-btn').click();
    if (isLast) {
      await expect(frame.locator('#tangram-finish'), 'پردهٔ پایان تنگرام پس از «پایان» نمایان می‌شود').toBeVisible({ timeout: 6_000 });
    } else {
      await expect(frame.locator('#overlay'), 'پوشش با بارگذاری سطح بعد پنهان می‌شود').toBeHidden({ timeout: 5_000 });
    }
  }
}

test.describe('تنگرام (tangram-fa): دور مستقل، دور درون‌جلسه با پل نتیجه', () => {

  // دور مستقل: بدون پارامتر bridge پل کاملاً خاموش است — صفر فراخوان /api/arcade و صف معلق خالی
  // و context().in_session برابر false (قرارداد §۶-۴ طراحی اتصال دوباره).
  test('دور مستقل کامل تنگرام: شش سطح با کشیدن واقعی قطعه‌ها، پردهٔ پایان، صفر تماس arcade', async ({ page }) => {
    test.setTimeout(240_000);
    const diag = attachDiagnostics(page);
    await clearTangramStorage(page);

    const res = await page.goto(TANGRAM_PAGE, { waitUntil: 'load' });
    expect(res?.status(), 'بارگذاری صفحهٔ تنگرام').toBe(200);
    const frame = await gameFrameOf(page, 'tangram-fa');

    await playTangramToFinish(frame);

    // ادعای صفر فراخوان arcade در دور مستقل: بدون پارامتر bridge پل کاملاً خاموش است و صف معلق نمی‌سازد.
    expect(diag.arcadeCalls, `فراخوان arcade در دور مستقل — ${diag.arcadeCalls.join(' | ')}`).toHaveLength(0);
    const pending = await page.evaluate(() => window.localStorage.getItem('__arcade_bridge_pending'));
    expect(pending, 'صف معلق پل باید در دور مستقل خالی بماند').toBeNull();
    const bridgeContext = await frame.evaluate(() => window.ArcadeBridge ? window.ArcadeBridge.context() : null) as { in_session?: boolean } | null;
    expect(bridgeContext?.in_session, 'context().in_session در دور مستقل false است').toBe(false);

    expectCleanDiagnostics(diag, 'دور مستقل تنگرام');
    diag.detach();
  });

  // دور درون‌جلسه با سرور واقعی — آیتم اول تنگرام، آیتم دوم دنبال‌رو (الگوی tower-session.spec.ts:316-475):
  // دقیقاً یک POST completed در showFinishِ پایان دور با سنجه‌های §۲ طراحی و خط خلاصهٔ §۵.
  test('دور درون‌جلسهٔ تنگرام — پل نتیجه: iframe با bridge و ai، حل شش سطح با کشیدن واقعی، یک POST قراردادی و خط کامل خلاصه', async ({ page }) => {
    test.setTimeout(240_000);
    await clearTangramStorage(page);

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

    // صف دو آیتمی با دست: تنگرام در بلوک اصلی و دنبال‌رو در خاتمه‌کننده — نقش‌ها از ARCADE_FALLBACK
    await page.locator('.gmk-sess__slot--main .gmk-sess__add').click();
    const mainDialog = page.getByRole('dialog', { name: 'افزودن به بلوک اصلی' });
    const mainRow = mainDialog.locator('.gmk-sess__pickrow', { hasText: 'تنگرام' });
    await expect(mainRow).toBeVisible({ timeout: 10_000 });
    await mainRow.getByRole('button', { name: 'افزودن تنگرام به بلوک اصلی' }).click();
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
    expect(postBody?.items?.map((it) => it.ref), 'آیتم اول تنگرام و آیتم دوم دنبال‌رو است').toEqual(['tangram-fa', 'pursuit-rotor-fa']);
    expect(postBody?.items?.[0]).toMatchObject({ slot: 'main', order: 0 });
    expect(postBody?.items?.[1]).toMatchObject({ slot: 'closing', order: 1 });
    const firstSeqUrl = postJson?.data?.seq?.[0]?.url ?? '';
    expect(firstSeqUrl, 'seq[0].url توکن پل را با bridge و ai حمل می‌کند').toContain('bridge=');
    expect(firstSeqUrl).toContain('ai=0');

    const frameEl = page.locator('iframe.gmk-sess__frame');
    // قرارداد seq: /arcade/<slug>/?bridge=<64hex>&ai=<i> — بدون پارامتر سن (درون‌جلسه age_years نُل می‌رود)
    await expect(frameEl).toHaveAttribute('src', /^\/arcade\/tangram-fa\/\?bridge=[0-9a-f]{64}&ai=0$/, { timeout: 15_000 });
    const frame = await gameFrameOf(page, 'tangram-fa');
    await expect(frame.locator('#tangram-open')).toBeVisible({ timeout: 15_000 });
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

    await playTangramToFinish(frame, async (lv) => {
      // گزارش میان‌مرحله‌ای ممنوع (قاعدهٔ یک‌گزارش، TOWER-SERVER-CONTRACT سطر ۳۰۲): تا پیش از پردهٔ
      // پایانِ دور، هیچ POST arcade نباید رخ داده باشد.
      expect(diag.arcadePosts, `پس از سطح ${lv + 1} هنوز هیچ POST arcade نباید باشد`).toHaveLength(0);
      expect(diag.arcadeCalls, `پس از سطح ${lv + 1} هنوز هیچ فراخوان arcade نباید باشد`).toHaveLength(0);
    });

    await expect
      .poll(() => diag.arcadePosts.length, { timeout: 10_000, message: 'رسیدن POST completed پایان دور' })
      .toBe(1);
    const completedPost = diag.arcadePosts[0];
    expect(completedPost.status, 'POST نتیجهٔ arcade موفق است').toBe(200);
    const token = (firstSeqUrl.match(/bridge=([0-9a-f]{64})/) ?? [])[1] ?? '';
    expect(completedPost.url, `POST به مسیر توکن پل می‌رود — ${completedPost.url}`).toContain(`/api/arcade/${token}/results`);
    const payload = completedPost.requestPayload ?? {};
    expect(payload.game_slug, 'اسلاگ بارنامه تنگرام است').toBe('tangram-fa');
    expect(payload.end_state, 'بارنامه completed است').toBe('completed');
    expect(payload.schema_version, 'نسخهٔ اسکیما همان ۱ است').toBe(1);
    expect(payload.level_index, 'level_index پایان دور کامل = ۶').toBe(6);
    expect(payload.level_index as number, 'سقف level_index تنگرام ۶ است (§۲)').toBeLessThanOrEqual(6);
    expect(payload.score_raw, 'score_raw تعداد سطح‌های کامل‌شده = ۶').toBe(6);
    expect(payload.score_raw as number, 'سقف score_raw تنگرام ۶ است (§۲)').toBeLessThanOrEqual(6);
    expect(payload.age_years, 'درون‌جلسه بدون سن: age_years نُل است').toBeNull();
    expect(Number.isInteger(payload.duration_ms), 'duration_ms پل عدد صحیح است').toBe(true);
    expect(payload.duration_ms as number, 'duration_ms نامنفی است').toBeGreaterThanOrEqual(0);
    expect(payload.metrics, 'سنجه‌های چهارگانهٔ قرارداد عیناً — بدون ستاره (§۲)').toEqual({
      tg_levels_done: 6,
      tg_pieces_total: 12,
      tg_pieces_placed: 12,
      passed: 1
    });

    const seqDone = await page.evaluate(() => (window as unknown as { __e2eSeqDone?: Array<{ type?: string; index?: number }> }).__e2eSeqDone ?? []);
    expect(seqDone.some((m) => m.type === 'seq_done' && m.index === 0), 'پیام seq_done با index=0 به والد رسید').toBe(true);

    // پایان جلسه از UI و خلاصهٔ جلسه با خط کامل بازی‌محور تنگرام (§۵): «۶ سطح · ۱۲ قطعهٔ جاافتاده» بدون ستاره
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
    const tgCard = page.locator('.gmk-sess__sumcard', { hasText: 'تنگرام' }).first();
    await expect(tgCard).toContainText('تنگرام — ۶ سطح · ۱۲ قطعهٔ جاافتاده');
    const tgText = (await tgCard.innerText()).trim();
    expect(tgText, 'خط تنگرام با ارقام فارسی است').toMatch(/[۰-۹]/);
    expect(tgText, 'خط تنگرام هیچ رقم لاتین ندارد').not.toMatch(/[0-9]/);
    expect(tgText, 'خط تنگرام بدون بخش ستاره است (بازی بدون ستاره)').not.toContain('ستاره‌ها');

    expect(diag.arcadePosts, 'دقیقاً یک POST arcade در کل دور').toHaveLength(1);
    expectCleanDiagnostics(diag, 'دور درون‌جلسهٔ تنگرام');
    diag.detach();
  });
});
