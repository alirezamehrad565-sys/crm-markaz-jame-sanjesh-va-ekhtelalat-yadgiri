import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, test, expect } from 'vitest';
import { ArcadeResultReportSchema } from '../domain/games/arcade-schema';

const ROOT = join(__dirname, '../..');
const rsJs = readFileSync(join(ROOT, 'public/arcade/rotating-schulte-fa/js/rotating-schulte.js'), 'utf8');
const rsHtml = readFileSync(join(ROOT, 'public/arcade/rotating-schulte-fa/index.html'), 'utf8');
const rsCss = readFileSync(join(ROOT, 'public/arcade/rotating-schulte-fa/style/rotating-schulte.css'), 'utf8');

type RsSector = {
  ring: number;
  index: number;
  number: number;
  startAngle: number;
  endAngle: number;
  midAngle: number;
  labelRadius: number;
  fontSize: number;
};

type RsPayloadInput = {
  wrongTaps: number;
  ageYears: number | null;
  detail?: Array<{ rt: number; err: number }>;
};

type RsPayload = {
  schema_version: number;
  game_slug: string;
  level_index: number;
  end_state: string;
  score_raw: number;
  age_years: number | null;
  metrics: {
    rs_wrong_taps: number;
    rs_detail: Array<{ rt: number; err: number }>;
    passed: number;
  };
};

type RsRingLayout = { innerRadius: number; outerRadius: number; count: number };
type RsRingMotion = { duration: number; turn: number; delay: number };

type RsCoreApi = {
  RING_LAYOUT: RsRingLayout[];
  RING_MOTION: RsRingMotion[];
  TOTAL_NUMBERS: number;
  createBoard: (numbers?: number[]) => RsSector[];
  polar: (centerX: number, centerY: number, radius: number, angleDeg: number) => { x: number; y: number };
  sectorPath: (innerRadius: number, outerRadius: number, spanDeg: number, startDeg?: number, centerX?: number, centerY?: number) => string;
  buildPayload: (input: RsPayloadInput) => RsPayload;
  accuracyOf: (correctTaps: number, wrongTaps: number) => number;
  clampWrongTaps: (value: number) => number;
  shuffledNumbers: (rng?: () => number) => number[];
  faNum: (value: number | string) => string;
};

const loadCore = (): RsCoreApi => {
  const box: { module: { exports: unknown } } = { module: { exports: {} } };
  new Function('module', 'window', 'document', rsJs)(box.module, undefined, undefined);
  const core = box.module.exports as RsCoreApi;
  if (typeof core.buildPayload !== 'function') { throw new Error('RotatingSchulteCore صادر نشد'); }
  return core;
};

const core = loadCore();

describe('اتصال شولته چرخان (rotating-schulte-fa) به پل نتیجه arcade — هسته خالص RotatingSchulteCore (قرارداد §۲/§۳)', () => {
  test('کلیدهای ریشه و کلیدهای metrics دقیقاً قراردادی‌اند — بدون duration_ms؛ کلید درون‌جلسهٔ موج تحلیل rs_detail در ورودی بی‌داده آرایهٔ خالی است', () => {
    const payload = core.buildPayload({ wrongTaps: 0, ageYears: null });
    expect(Object.keys(payload).sort()).toEqual(['age_years', 'end_state', 'game_slug', 'level_index', 'metrics', 'schema_version', 'score_raw']);
    expect(Object.keys(payload.metrics).sort()).toEqual(['passed', 'rs_detail', 'rs_wrong_taps']);
    expect(payload.metrics.rs_detail).toEqual([]);
    expect(JSON.stringify(payload)).not.toContain('duration_ms');
    expect(JSON.stringify(payload)).not.toMatch(/[\u{0600}-\u{06FF}]/u);
    expect(payload.schema_version).toBe(1);
    expect(payload.game_slug).toBe('rotating-schulte-fa');
    expect(payload.level_index).toBe(1);
    expect(payload.end_state).toBe('completed');
    expect(payload.metrics.passed).toBe(1);
  });

  test('طلایی پنج ضربه خطا: score_raw دقیقاً ۸۹ (گِرد ۴۲×۱۰۰/۴۷) و عبور از اسکیمای سرور پس از duration_ms پل', () => {
    const payload = core.buildPayload({ wrongTaps: 5, ageYears: 9 });
    expect(payload).toEqual({
      schema_version: 1,
      game_slug: 'rotating-schulte-fa',
      level_index: 1,
      end_state: 'completed',
      score_raw: 89,
      age_years: 9,
      metrics: {
        rs_wrong_taps: 5,
        rs_detail: [],
        passed: 1
      }
    });
    const parsed = ArcadeResultReportSchema.parse({ ...payload, duration_ms: 41300 });
    expect(parsed.game_slug).toBe('rotating-schulte-fa');
    expect(parsed.level_index).toBe(1);
    expect(parsed.end_state).toBe('completed');
    expect(parsed.score_raw).toBe(89);
    expect(parsed.age_years).toBe(9);
    expect(parsed.metrics).toEqual({ rs_wrong_taps: 5, rs_detail: [], passed: 1 });
    expect(() => ArcadeResultReportSchema.parse(payload)).toThrow();
  });

  test('چیدمان سه حلقه عین منبع: شعاع‌ها ۷/۱۹/۶ و ۲۰/۳۴/۱۲ و ۳۵/۴۸/۲۴ — جمع بخش‌ها ۴۲', () => {
    expect(core.RING_LAYOUT).toEqual([
      { innerRadius: 7, outerRadius: 19, count: 6 },
      { innerRadius: 20, outerRadius: 34, count: 12 },
      { innerRadius: 35, outerRadius: 48, count: 24 }
    ]);
    expect(core.RING_LAYOUT.map((ring) => ring.count)).toEqual([6, 12, 24]);
    expect(core.RING_LAYOUT.reduce((sum, ring) => sum + ring.count, 0)).toBe(42);
    expect(core.TOTAL_NUMBERS).toBe(42);
  });

  test('حرکت حلقه‌ها عین منبع: ۲۰ثانیه ساعتگرد با تاخیر −۴ و ۲۶ثانیه پادساعتگرد با −۱۲ و ۳۳ثانیه ساعتگرد با −۲۱', () => {
    expect(core.RING_MOTION).toEqual([
      { duration: 20, turn: 1, delay: -4 },
      { duration: 26, turn: -1, delay: -12 },
      { duration: 33, turn: 1, delay: -21 }
    ]);
  });

  test('تخته ۴۲خانه: اعداد ۱ تا ۴۲ بی‌تکرار با توزیع دقیق ۶/۱۲/۲۴ میان حلقه‌ها و شکاف زاویه‌ای ۱٫۴ درجه', () => {
    const board = core.createBoard();
    expect(board).toHaveLength(42);
    expect(core.RING_LAYOUT.map((_, r) => board.filter((s) => s.ring === r).length)).toEqual([6, 12, 24]);
    const numbers = board.map((s) => s.number);
    expect(new Set(numbers).size).toBe(42);
    expect([...numbers].sort((a, b) => a - b)).toEqual(Array.from({ length: 42 }, (_, k) => k + 1));
    const spans = board.map((s) => Number((s.endAngle - s.startAngle).toFixed(6)));
    expect(spans.filter((v) => v === 58.6)).toHaveLength(6);
    expect(spans.filter((v) => v === 28.6)).toHaveLength(12);
    expect(spans.filter((v) => v === 13.6)).toHaveLength(24);
    expect(board.filter((s) => s.ring === 0).every((s) => s.labelRadius === 13)).toBe(true);
    expect(board.filter((s) => s.ring === 1).every((s) => s.labelRadius === 27)).toBe(true);
    expect(board.filter((s) => s.ring === 2).every((s) => s.labelRadius === 41.5)).toBe(true);
    expect(board.filter((s) => s.ring === 2).every((s) => s.fontSize === 3.15)).toBe(true);
    expect(board.filter((s) => s.ring < 2).every((s) => s.fontSize === 4.25)).toBe(true);
  });

  test('تخته با ورودی بهم‌ریخته: ترتیب قطاع‌ها همان ورودی است و شافل Fisher-Yates همیشه جایگشت کامل ۱ تا ۴۲ می‌دهد', () => {
    const shuffled = core.shuffledNumbers(() => 0.42);
    expect(new Set(shuffled).size).toBe(42);
    const board = core.createBoard(shuffled);
    expect(board.map((s) => s.number)).toEqual(shuffled);
    for (let i = 0; i < 20; i++) {
      const round = core.shuffledNumbers();
      expect(new Set(round).size).toBe(42);
      expect([...round].sort((a, b) => a - b)).toEqual(Array.from({ length: 42 }, (_, k) => k + 1));
    }
  });

  test('مسیر قطاع طلایی: آغاز با M و دو کمان A 19 19 0 0 1 و A 7 7 0 0 0 با بستن Z — polar هم قطبی درست می‌دهد', () => {
    const d = core.sectorPath(7, 19, 60);
    expect(d.startsWith('M ')).toBe(true);
    expect(d).toContain('A 19 19 0 0 1');
    expect(d).toContain('A 7 7 0 0 0');
    expect(d.endsWith('Z')).toBe(true);
    const top = core.polar(50, 50, 48, -90);
    expect(top.x).toBeCloseTo(50, 6);
    expect(top.y).toBeCloseTo(2, 6);
    const center = core.polar(50, 50, 0, 37);
    expect(center.x).toBeCloseTo(50, 6);
    expect(center.y).toBeCloseTo(50, 6);
  });

  test('لبه‌های دقت: صفر/صفر صفر؛ ۴۲ درست بدون خطا ۱۰۰؛ ۴۲/۵ دقیقاً ۸۹؛ ۴۲/۴۲ ۵۰ — و گیره سقف ۳۰۰ خطا', () => {
    expect(core.accuracyOf(0, 0)).toBe(0);
    expect(core.accuracyOf(42, 0)).toBe(100);
    expect(core.accuracyOf(42, 5)).toBe(89);
    expect(core.accuracyOf(42, 42)).toBe(50);
    expect(core.accuracyOf(0, 9)).toBe(0);
    expect(core.accuracyOf(21, 7)).toBe(75);
    expect(core.accuracyOf(42, 58)).toBe(42);
    expect(core.buildPayload({ wrongTaps: 0, ageYears: null }).score_raw).toBe(100);
    expect(core.buildPayload({ wrongTaps: 300, ageYears: null }).score_raw).toBe(12);
    expect(core.buildPayload({ wrongTaps: 300, ageYears: null }).metrics.rs_wrong_taps).toBe(300);
    expect(core.buildPayload({ wrongTaps: 999, ageYears: null }).metrics.rs_wrong_taps).toBe(300);
    expect(core.buildPayload({ wrongTaps: -3, ageYears: null }).metrics.rs_wrong_taps).toBe(0);
    expect(core.clampWrongTaps(300)).toBe(300);
    expect(core.clampWrongTaps(301)).toBe(300);
  });

  test('سن کودک: خارج ۳ تا ۱۵ پاک و درون بازه پین می‌ماند', () => {
    expect(core.buildPayload({ wrongTaps: 1, ageYears: 3 }).age_years).toBe(3);
    expect(core.buildPayload({ wrongTaps: 1, ageYears: 15 }).age_years).toBe(15);
    expect(core.buildPayload({ wrongTaps: 1, ageYears: 2 }).age_years).toBeNull();
    expect(core.buildPayload({ wrongTaps: 1, ageYears: 16 }).age_years).toBeNull();
    expect(core.buildPayload({ wrongTaps: 1, ageYears: null }).age_years).toBeNull();
  });

  test('تشخیص‌پذیری: دو فراخوانی buildPayload با ورودی یکسان خروجی عمیقاً برابر می‌دهد', () => {
    const input: RsPayloadInput = { wrongTaps: 7, ageYears: 11 };
    expect(core.buildPayload(input)).toEqual(core.buildPayload(input));
    expect(JSON.stringify(core.buildPayload(input))).toBe(JSON.stringify(core.buildPayload(input)));
  });

  test('ارقام فارسی: faNum همه رقم‌های لاتین را فارسی می‌کند', () => {
    expect(core.faNum(42)).toBe('۴۲');
    expect(core.faNum(7)).toBe('۷');
    expect(core.faNum('12 خطا')).toBe('۱۲ خطا');
    expect(core.faNum('عدد بعدی: 1 از 42')).toBe('عدد بعدی: ۱ از ۴۲');
  });
});

describe('فرمان کارفرما — بی‌تایمر، صفحه روشن همیشه‌گانه و HUD قراردادی', () => {
  test('صداقت بی‌تایمر: نه بهترین‌زمان نه شمارنده بازه‌ای؛ بارنامه فقط یک‌بار در پایانِ واقعی', () => {
    expect(rsJs).not.toContain('bestTime');
    expect(rsJs).not.toContain('setInterval(');
    expect(rsJs).not.toContain('duration_ms');
    expect((rsJs.match(/ArcadeBridge\.report\(/g) ?? [])).toHaveLength(1);
    expect(rsJs).toContain('window.ArcadeBridge && window.ArcadeBridge.begin()');
    expect(rsJs).toContain('game_slug: "rotating-schulte-fa"');
    expect(rsJs).not.toMatch(/\p{Extended_Pictographic}/u);
    expect(rsJs).toContain('if (number < session.expected)');
  });

  test('سی‌اس‌اس: پین روشن روی html:root و بلوک تیره embed، چرخش pause تا شروع، رنگ‌های پین‌شده اصل', () => {
    expect(rsCss).toContain('html[data-sd-theme="dark"]:root');
    expect(rsCss).toContain('فرمان کارفرما');
    expect(rsCss).toContain('@keyframes sectorSpin');
    expect(rsCss).toContain('@keyframes labelCounterSpin');
    expect(rsCss).toContain('animation-play-state: paused');
    expect(rsCss).toContain('.rs-ring.is-spinning');
    expect(rsCss).toContain('#22c55e');
    expect(rsCss).toContain('#ef4444');
    expect(rsCss).toContain('#fbbf24');
    expect(rsCss).toContain('#111827');
    expect(rsCss).toContain('@media (hover: hover)');
    expect(rsCss).toContain('@media (max-width: 480px)');
    expect(rsCss).not.toContain('prefers-color-scheme: dark');
    expect(rsCss).not.toMatch(/\p{Extended_Pictographic}/u);
  });

  test('اچ‌تی‌ام‌ال: سربرگ روشن بدون تم تیره، HUD با نشانگر بعدی/خطاها و دکمه‌های از نو/پایان', () => {
    expect(rsHtml).toContain('lang="fa" dir="rtl"');
    expect(rsHtml).toContain('<meta name="theme-color" content="#f4f5fb">');
    expect(rsHtml).not.toContain('data-sd-theme');
    expect(rsHtml).toContain('id="rs-next" aria-live="polite"');
    /* موج ۱.۲۸.۱۳ — نشانگر بعدی بدون سقف ثابت؛ HUD از پیکربندی مرحله می‌آید */
    expect(rsHtml).toContain('عدد بعدی: ۱');
    expect(rsHtml).toContain('id="rs-mistakes"');
    expect(rsHtml).toContain('خطاها');
    expect(rsHtml).toContain('>از نو</button>');
    expect(rsHtml).toContain('>پایان</button>');
    expect(rsHtml).toContain('الهام از پارادایم شولته چرخان؛ پیاده‌سازی آزاد مرکز');
    expect(rsHtml).toContain('style/rotating-schulte.css');
    expect(rsHtml).toContain('js/rotating-schulte.js');
    expect(rsHtml).toContain('/assets/arcade/bridge/arcade-bridge.js');
    expect(rsHtml).toContain('../../assets/arcade/fullscreen-start.js');
    expect(rsHtml).toContain('viewBox="0 0 100 100"');
    expect(rsHtml).not.toContain('تایمر');
    expect(rsHtml).not.toMatch(/\p{Extended_Pictographic}/u);
  });
});


/* ---------- موج ۱.۲۸.۱۸ — آغاز سنی: نخستین پلهٔ هم‌سن (فرمان کارفرما: «از نردبان و متناسب سنش بازی رو شروع کنه») ----------
   قاعدهٔ روان‌شناختی: پلهٔ دو سال کوچک‌تر فقط گرم‌کردن است و پلهٔ سه سال کوچک‌تر زیرِ افتخار کودک؛
   بی‌سن = پلهٔ ۱ (قرارداد کهن) و خروجی هرگز از سقف سنی فراتر نمی‌رود.
   در هارنس، سنِ نشستِ هسته null است پس ageCap کامل است و تابع فقط نسبت به آرگومان خودش رفتار می‌کند. */
describe('موج ۱.۲۸.۱۸ — آغاز سنی نردبان شولته چرخان (entryLevelNum)', () => {
  const entryOf = (core as RsCoreApi & { entryLevelNum: (age: number | null | undefined) => number }).entryLevelNum;
  test('قاعدهٔ هم‌سن: نخستین پله با minAge ≥ سن−۲؛ کلامپ به سقف سنی', () => {
    expect(entryOf(null)).toBe(1);
    expect(entryOf(3)).toBe(1);
    expect(entryOf(6)).toBe(1);
    expect(entryOf(7)).toBe(2);
    expect(entryOf(8)).toBe(3);
    expect(entryOf(9)).toBe(4);
    expect(entryOf(10)).toBe(5);
    expect(entryOf(11)).toBe(6);
    expect(entryOf(12)).toBe(7);
    expect(entryOf(15)).toBe(9);
  });
});

/* ---------- موج بازخورد خانم زمان‌زاری (۱.۳۰.۹) — گزینهٔ مرحلهٔ بعد ----------
   همان حکم جدول شولته؛ شولته چرخان نیز پس از پایان دور «مرحلهٔ بعد» را کنار «دوباره» می‌گذارد. */
describe('موج بازخورد خانم زمان‌زاری — شولته چرخان', () => {
  test('دکمهٔ مرحلهٔ بعد در صفحهٔ پایان دور', () => {
    expect(rsHtml).toContain('id="rs-next"');
    expect(rsJs).toContain('nextBtn: document.getElementById("rs-next")');
    expect(rsJs).toContain('els.nextBtn.hidden = !(unlockedNow > unlockedBefore && unlockedNow <= ageCap());');
    expect(rsJs).toContain('refreshOpen();');
  });
});
