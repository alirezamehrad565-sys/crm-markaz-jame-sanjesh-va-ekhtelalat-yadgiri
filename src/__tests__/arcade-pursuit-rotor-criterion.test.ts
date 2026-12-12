import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, test, expect } from 'vitest';

const ROOT = join(__dirname, '../..');
const pursuitRotorJs = readFileSync(join(ROOT, 'public/arcade/pursuit-rotor-fa/js/pursuit-rotor.js'), 'utf8');

type PursuitRotorPayloadInput = {
  mean: number;
  results: number[];
  stars: number;
  passed: number;
  levelIndex: number;
  ageYears: number | null;
};

type PursuitRotorPayload = {
  schema_version: number;
  game_slug: string;
  level_index: number;
  end_state: string;
  score_raw: number;
  age_years: number | null;
  metrics: {
    pr_on_target_mean: number;
    pr_on_target_round1: number | null;
    pr_on_target_round2: number | null;
    stars: number;
    passed: number;
  };
};

type PursuitRotorLevel = {
  title: string;
  kind: string;
  speed: number;
  direction: number;
  startAngle: number;
  pass: number;
  star2: number;
  star3: number;
  minAge: number;
};

type Tracker = {
  timeOnTarget: number;
  elapsed: number;
  step: (dtMs: number, px: number | null, py: number | null, tx: number, ty: number) => void;
  percent: () => number;
};

type PursuitRotorCoreApi = {
  LEVELS: PursuitRotorLevel[];
  ROUND_DURATION: number;
  ON_TARGET_RADIUS: number;
  passThreshold: (levelIndex: number, age: number | null | undefined) => number;
  isOnTarget: (px: number | null, py: number | null, tx: number, ty: number) => boolean;
  createTracker: () => Tracker;
  buildPayload: (input: PursuitRotorPayloadInput) => PursuitRotorPayload;
};

const loadCore = (): PursuitRotorCoreApi => {
  const box: { module: { exports: unknown } } = { module: { exports: {} } };
  new Function('module', 'window', 'document', pursuitRotorJs)(box.module, undefined, undefined);
  const core = box.module.exports as PursuitRotorCoreApi;
  if (typeof core.buildPayload !== 'function') { throw new Error('PRCore صادر نشد'); }
  return core;
};

const core = loadCore();

const meanOf = (results: number[]): number => Math.round(results.reduce((a, b) => a + b, 0) / results.length);

const starsFor = (mean: number, level: PursuitRotorLevel): number => {
  if (mean < level.pass) { return 0; }
  let stars = 1;
  if (mean >= level.star2) { stars = 2; }
  if (mean >= level.star3) { stars = 3; }
  return stars;
};

describe('اتصال دنبال‌رو (pursuit-rotor-fa) به پل نتیجه arcade — هسته خالص PRCore (قرارداد §۲/§۳)', () => {
  test('کلیدهای ریشه و کلیدهای metrics دقیقاً قراردادی‌اند — بدون duration_ms و بدون کلید افزوده', () => {
    const payload = core.buildPayload({ mean: 74, results: [72, 76], stars: 3, passed: 1, levelIndex: 1, ageYears: null });
    expect(Object.keys(payload).sort()).toEqual(['age_years', 'end_state', 'game_slug', 'level_index', 'metrics', 'schema_version', 'score_raw']);
    expect(Object.keys(payload.metrics).sort()).toEqual(['passed', 'pr_on_target_mean', 'pr_on_target_round1', 'pr_on_target_round2', 'stars']);
    expect(JSON.stringify(payload)).not.toContain('duration_ms');
    expect(JSON.stringify(payload)).not.toMatch(/[\u{0600}-\u{06FF}]/u);
    expect(payload.schema_version).toBe(1);
    expect(payload.game_slug).toBe('pursuit-rotor-fa');
    expect(payload.end_state).toBe('completed');
    expect(payload.metrics.passed).toBe(1);
  });

  test('طلایی دور کامل سه‌ستاره مرحله ۱: میانگین ۶۴ بالای آستانه star3 ۵۸ — score_raw ۶۴ (موج ۱۷۶: هدف بزرگ‌تر، آستانه‌ها متناسب)', () => {
    expect(core.LEVELS[0].pass).toBe(30);
    expect(core.LEVELS[0].star2).toBe(45);
    expect(core.LEVELS[0].star3).toBe(58);
    const results = [62, 66];
    const mean = meanOf(results);
    const stars = starsFor(mean, core.LEVELS[0]);
    expect(stars).toBe(3);
    const payload = core.buildPayload({
      mean,
      results,
      stars,
      passed: stars > 0 ? 1 : 0,
      levelIndex: 1,
      ageYears: 8
    });
    expect(payload).toEqual({
      schema_version: 1,
      game_slug: 'pursuit-rotor-fa',
      level_index: 1,
      end_state: 'completed',
      score_raw: 64,
      age_years: 8,
      metrics: {
        pr_on_target_mean: 64,
        pr_on_target_round1: 62,
        pr_on_target_round2: 66,
        stars: 3,
        passed: 1
      }
    });
  });


  test('نردبان آستانه‌های مرحله ۱: میانگین ۵۰ دو ستاره و ۴۰ یک ستاره و ۲۰ ناگذر با passed صفر', () => {
    const two = core.buildPayload({ mean: 50, results: [48, 52], stars: starsFor(50, core.LEVELS[0]), passed: 1, levelIndex: 1, ageYears: null });
    expect(two.score_raw).toBe(50);
    expect(two.metrics.stars).toBe(2);
    expect(two.metrics.passed).toBe(1);
    const one = core.buildPayload({ mean: 40, results: [38, 42], stars: starsFor(40, core.LEVELS[0]), passed: 1, levelIndex: 1, ageYears: null });
    expect(one.score_raw).toBe(40);
    expect(one.metrics.stars).toBe(1);
    expect(one.metrics.passed).toBe(1);
    const fail = core.buildPayload({ mean: 20, results: [18, 22], stars: starsFor(20, core.LEVELS[0]), passed: 0, levelIndex: 1, ageYears: null });
    expect(fail.score_raw).toBe(20);
    expect(fail.metrics.stars).toBe(0);
    expect(fail.metrics.passed).toBe(0);
  });

  test('موج ۱.۲۸.۱۳/۱۷ — جدول آستانه‌های سیزده مرحله صعودی و درون ۰ تا ۱۰۰ است (موج ۱۷۶: مربع و مثلث؛ دو پلهٔ سرعت‌محور روی هشت؛ موج ۱۷: چرخهٔ بی‌همتا و افسانه برای پایه پنجم/ششم)', () => {
    expect(core.LEVELS.length).toBe(13);
    expect(core.LEVELS.map((l) => [l.pass, l.star2, l.star3])).toEqual([
      [30, 45, 58],
      [26, 41, 54],
      [25, 39, 52],
      [23, 36, 48],
      [21, 33, 45],
      [19, 30, 42],
      [17, 27, 39],
      [15, 24, 36],
      [13, 22, 33],
      [12, 20, 30],
      [11, 18, 27],
      [10, 17, 25],
      [9, 15, 23]
    ]);
    for (const level of core.LEVELS) {
      expect(['circle', 'square', 'triangle', 'eight']).toContain(level.kind);
      expect(level.pass).toBeGreaterThan(0);
      expect(level.pass).toBeLessThan(level.star2);
      expect(level.star2).toBeLessThan(level.star3);
      expect(level.star3).toBeLessThanOrEqual(100);
    }
    expect(core.LEVELS[2].kind).toBe('square');
    expect(core.LEVELS[3].kind).toBe('triangle');
    expect(core.LEVELS[9].kind).toBe('eight');
    expect(core.LEVELS[10].kind).toBe('eight');
    expect(core.LEVELS[11].kind).toBe('eight');
    expect(core.LEVELS[12].kind).toBe('eight');
    expect(core.LEVELS[11].speed).toBe(0.54);
    expect(core.LEVELS[12].speed).toBe(0.58);
  });

  test('دورهای ناقص: results خالی هر دو دور null می‌دهد و تک‌دور round2 را null می‌گذارد', () => {
    const empty = core.buildPayload({ mean: 40, results: [], stars: 1, passed: 1, levelIndex: 1, ageYears: null });
    expect(empty.metrics.pr_on_target_round1).toBeNull();
    expect(empty.metrics.pr_on_target_round2).toBeNull();
    const single = core.buildPayload({ mean: 65, results: [65], stars: 2, passed: 1, levelIndex: 1, ageYears: null });
    expect(single.metrics.pr_on_target_round1).toBe(65);
    expect(single.metrics.pr_on_target_round2).toBeNull();
    const roundTrip = JSON.parse(JSON.stringify(empty)) as PursuitRotorPayload;
    expect(roundTrip).toEqual(empty);
    expect(JSON.stringify(empty)).not.toContain('NaN');
    expect(JSON.stringify(empty)).not.toContain('undefined');
  });

  test('ردیاب دور خالص است: فقط گام‌های روی هدف با سقف گام ۵۰ میلی‌ثانیه شمرده می‌شود', () => {
    expect(core.ROUND_DURATION).toBe(20000);
    expect(core.ON_TARGET_RADIUS).toBe(46);
    expect(core.isOnTarget(core.ON_TARGET_RADIUS, 0, 0, 0)).toBe(true);
    expect(core.isOnTarget(core.ON_TARGET_RADIUS + 1, 0, 0, 0)).toBe(false);
    expect(core.isOnTarget(null, null, 0, 0)).toBe(false);
    const tracker = core.createTracker();
    for (let i = 0; i < 200; i++) { tracker.step(50, 0, 0, 0, 0); }
    for (let i = 0; i < 200; i++) { tracker.step(50, 500, 500, 0, 0); }
    expect(tracker.percent()).toBe(50);
    const clamped = core.createTracker();
    clamped.step(120, 0, 0, 0, 0);
    expect(clamped.elapsed).toBe(50);
    expect(clamped.percent()).toBe(0);
  });

  test('مرزهای دامنه اسکیمای routes.ts روی طلایی سه‌ستاره برقرار است', () => {
    const golden = core.buildPayload({ mean: 74, results: [72, 76], stars: 3, passed: 1, levelIndex: 1, ageYears: 8 });
    expect(golden.metrics.pr_on_target_mean).toBeGreaterThanOrEqual(0);
    expect(golden.metrics.pr_on_target_mean).toBeLessThanOrEqual(100);
    expect(golden.metrics.pr_on_target_round1 as number).toBeGreaterThanOrEqual(0);
    expect(golden.metrics.pr_on_target_round1 as number).toBeLessThanOrEqual(100);
    expect(golden.metrics.pr_on_target_round2 as number).toBeGreaterThanOrEqual(0);
    expect(golden.metrics.pr_on_target_round2 as number).toBeLessThanOrEqual(100);
    expect(golden.metrics.stars).toBeGreaterThanOrEqual(0);
    expect(golden.metrics.stars).toBeLessThanOrEqual(3);
    expect(golden.score_raw).toBeGreaterThanOrEqual(0);
    expect(golden.score_raw).toBeLessThanOrEqual(100);
    expect(golden.level_index).toBeGreaterThanOrEqual(1);
    expect(golden.level_index).toBeLessThanOrEqual(9);
    expect(golden.age_years).not.toBeNull();
    expect(golden.age_years as number).toBeGreaterThanOrEqual(3);
    expect(golden.age_years as number).toBeLessThanOrEqual(15);
  });

  test('تشخیص‌پذیری: دو فراخوانی buildPayload با ورودی یکسان خروجی عمیقاً برابر می‌دهد', () => {
    const input: PursuitRotorPayloadInput = { mean: 58, results: [57, 59], stars: 2, passed: 1, levelIndex: 3, ageYears: 10 };
    expect(core.buildPayload(input)).toEqual(core.buildPayload(input));
    expect(JSON.stringify(core.buildPayload(input))).toBe(JSON.stringify(core.buildPayload(input)));
  });
});

describe('ملاک ۳۰٪ کودک دنبال‌رو (CL-5) — گیت درون‌بازی، داده خام دست‌نخورده', () => {
  test('ملاک مرحله ۱ برای سن ≤۷ بیست‌ودو درصد است و برای سن >۷ یا نامعلوم ۳۰ می‌ماند (موج ۱۷۶: هدف بزرگ‌تر)', () => {
    expect(core.LEVELS[0].pass).toBe(30);
    expect(core.passThreshold(0, 4)).toBe(22);
    expect(core.passThreshold(0, 6)).toBe(22);
    expect(core.passThreshold(0, 7)).toBe(22);
    expect(core.passThreshold(0, 8)).toBe(30);
    expect(core.passThreshold(0, 15)).toBe(30);
    expect(core.passThreshold(0, null)).toBe(30);
    expect(core.passThreshold(0, undefined)).toBe(30);
  });

  test('سایر مراحل نرم نمی‌شوند: ملاک درون‌بازی فقط مرحله ۱ را پایین می‌آورد', () => {
    expect(core.passThreshold(1, 6)).toBe(26);
    expect(core.passThreshold(2, 6)).toBe(25);
    expect(core.passThreshold(3, 6)).toBe(23);
    expect(core.passThreshold(4, 6)).toBe(21);
    expect(core.passThreshold(1, null)).toBe(26);
    expect(core.passThreshold(4, null)).toBe(21);
  });

  test('سیم‌کشی: finishLevel ملاک را از passThreshold با سن می‌خواند و جدول LEVELS دست‌نخورده می‌ماند', () => {
    expect(pursuitRotorJs).toContain('function passThreshold(levelIndex, age)');
    expect(pursuitRotorJs).toContain('var passLine = passThreshold(levelIndex, CHILD_AGE);');
    expect(pursuitRotorJs).toContain('if (mean >= passLine)');
    expect(pursuitRotorJs).not.toContain('mean >= lv.pass');
    expect(pursuitRotorJs).toContain('passThreshold: passThreshold');
  });

  test('بارنامه کودک با میانگین ۲۶ درون‌بازی گذر است و score_raw همان ۲۶ خام می‌ماند', () => {
    const payload = core.buildPayload({ mean: 26, results: [24, 28], stars: 1, passed: 1, levelIndex: 1, ageYears: 6 });
    expect(payload.score_raw).toBe(26);
    expect(payload.metrics.pr_on_target_mean).toBe(26);
    expect(payload.metrics.pr_on_target_round1).toBe(24);
    expect(payload.metrics.pr_on_target_round2).toBe(28);
    expect(payload.metrics.stars).toBe(1);
    expect(payload.metrics.passed).toBe(1);
    expect(payload.age_years).toBe(6);
  });
});

/* ---------- موج ۱.۲۷.۱۷۴ — F-B1: تب مخفی دنبال‌رو ----------
   باگ تأییدشده تیم ب: rAF در تب مخفی می‌خوابد ولی پایان دور با ساعت دیواری بود؛
   پس از بازگشت، dt عظیم به ردیاب می‌ریخت و درصد همراهی به‌شدت کم‌برآورد می‌شد.
   رفع (الگوی ترمز ۱۶۹): پنهان‌شدن وسط دور، همان دور را بی‌ثبت رها می‌کند و
   وضعیت به ready همان شماره دور برمی‌گردد؛ startTime/lastFrameTime روی مسیر تازه. */
describe('موج ۱۷۴ — تب مخفی دنبال‌رو (F-B1)', () => {
  test('پنهان‌شدن در حال اجرا: دور جاری بی‌ثبت، tracker تازه، lastFrameTime صفر', () => {
    expect(pursuitRotorJs).toContain('function onVisibilityChange()');
    expect(pursuitRotorJs).toContain("if (!document.hidden || state !== 'running') { return; }");
    expect(pursuitRotorJs).toContain("state = 'ready';");
    expect(pursuitRotorJs).toContain('lastFrameTime = 0;');
    expect(pursuitRotorJs).toContain('tracker = createTracker();');
    expect(pursuitRotorJs).toContain('برای شروع دوباره این دور، نقطه نورانی را با انگشت بگیر.');
    expect(pursuitRotorJs).toContain("document.addEventListener('visibilitychange', onVisibilityChange);");
  });

  test('قرارداد نتیجه دست‌نخورده: هیچ سنجه تازه‌ای به پل اضافه نشد', () => {
    expect(pursuitRotorJs).not.toContain('pr_cancel');
    expect(pursuitRotorJs).not.toContain('pr_pause');
  });
});


/* ---------- موج ۱.۲۸.۱۸ — آغاز سنی: نخستین پلهٔ هم‌سن (فرمان کارفرما: «از نردبان و متناسب سنش بازی رو شروع کنه») ----------
   قاعدهٔ روان‌شناختی: پلهٔ دو سال کوچک‌تر فقط گرم‌کردن است و پلهٔ سه سال کوچک‌تر زیرِ افتخار کودک؛
   بی‌سن = پلهٔ ۱ (قرارداد کهن) و خروجی هرگز از سقف سنی فراتر نمی‌رود.
   در هارنس، سنِ نشستِ هسته null است پس ageCap کامل است و تابع فقط نسبت به آرگومان خودش رفتار می‌کند. */
describe('موج ۱.۲۸.۱۸ — آغاز سنی نردبان دوچرخه ثابت (entryLevelNum)', () => {
  const entryOf = (core as PursuitRotorCoreApi & { entryLevelNum: (age: number | null | undefined) => number }).entryLevelNum;
  test('قاعدهٔ هم‌سن: نخستین پله با minAge ≥ سن−۲؛ کلامپ به سقف سنی', () => {
    expect(entryOf(null)).toBe(1);
    expect(entryOf(3)).toBe(1);
    expect(entryOf(5)).toBe(1);
    expect(entryOf(6)).toBe(1);
    expect(entryOf(7)).toBe(3);
    expect(entryOf(8)).toBe(3);
    expect(entryOf(9)).toBe(4);
    expect(entryOf(10)).toBe(6);
    expect(entryOf(11)).toBe(8);
    expect(entryOf(12)).toBe(9);
    expect(entryOf(15)).toBe(13);
  });
});
