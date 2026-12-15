import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, test, expect } from 'vitest';

const ROOT = join(__dirname, '../..');
const alertnessJs = readFileSync(join(ROOT, 'public/arcade/alertness-fa/js/alertness.js'), 'utf8');

type AlertnessPayloadInput = {
  medianMs: number | null;
  fastestMs: number | null;
  omissions: number;
  trials: number;
  omissionRate: number;
  stars: number;
  passed: number;
  levelIndex: number;
  ageYears: number | null;
};

type AlertnessPayload = {
  schema_version: number;
  game_slug: string;
  level_index: number;
  end_state: string;
  score_raw: number;
  age_years: number | null;
  metrics: {
    srt_median_ms: number | null;
    srt_fastest_ms: number | null;
    srt_omissions: number;
    srt_trials: number;
    srt_omission_rate: number;
    srt_rounds: Array<{ median_ms: number | null; fastest_ms: number | null; count: number; omissions: number }>;
    stars: number;
    passed: number;
  };
};

type AlertnessCoreApi = {
  buildPayload: (input: AlertnessPayloadInput) => AlertnessPayload;
};

const loadCore = (): AlertnessCoreApi => {
  const box: { module: { exports: unknown } } = { module: { exports: {} } };
  new Function('module', 'window', 'document', alertnessJs)(box.module, undefined, undefined);
  const core = box.module.exports as AlertnessCoreApi;
  if (typeof core.buildPayload !== 'function') { throw new Error('AlertnessCore صادر نشد'); }
  return core;
};

const core = loadCore();

const medianOf = (values: number[]): number | null => {
  if (!values.length) { return null; }
  const sorted = values.slice().sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
};

const LEVEL_ONE_WINDOW_MS = 1800; // موج بازخورد خانم زمان‌زاری — پنجرهٔ تازهٔ پلهٔ ۱

type AlertnessRule = {
  medianMs: number | null;
  fastestMs: number | null;
  omissionRate: number;
  stars: number;
  passed: number;
};

const alertnessRuleOf = (roundRts: number[][], omissions: number, totalTrials: number, windowMs: number): AlertnessRule => {
  const all = roundRts.flat();
  const omissionRate = all.length + omissions > 0 ? omissions / totalTrials : 1;
  const medianAll = medianOf(all);
  const passed = all.length > 0 && omissionRate <= 0.2 && medianAll !== null && medianAll <= windowMs ? 1 : 0;
  const roundMedians = roundRts.map((rts) => medianOf(rts));
  const anyRound = roundMedians.some((m) => m !== null);
  const lowerThird = windowMs / 3;
  const bothLower = roundMedians.every((m) => m !== null && m <= lowerThird);
  let stars = 0;
  if (passed === 1) {
    if (anyRound && bothLower) {
      stars = 3;
    } else if (medianAll !== null && medianAll <= lowerThird) {
      stars = 2;
    } else {
      stars = 1;
    }
  }
  return {
    medianMs: medianAll,
    fastestMs: all.length > 0 ? Math.min(...all) : null,
    omissionRate,
    stars,
    passed
  };
};

describe('اتصال چراغ واکنش (alertness-fa) به پل نتیجه arcade — هسته خالص AlertnessCore (قرارداد §۲/§۳)', () => {
  test('کلیدهای ریشه و کلیدهای metrics دقیقاً قراردادی‌اند — بدون duration_ms؛ کلید درون‌جلسهٔ موج تحلیل srt_rounds در ورودی بی‌داده آرایهٔ خالی است', () => {
    const payload = core.buildPayload({ medianMs: 600, fastestMs: 500, omissions: 0, trials: 24, omissionRate: 0, stars: 3, passed: 1, levelIndex: 1, ageYears: null });
    expect(Object.keys(payload).sort()).toEqual(['age_years', 'end_state', 'game_slug', 'level_index', 'metrics', 'schema_version', 'score_raw']);
    expect(Object.keys(payload.metrics).sort()).toEqual(['passed', 'srt_fastest_ms', 'srt_median_ms', 'srt_omission_rate', 'srt_omissions', 'srt_rounds', 'srt_trials', 'stars']);
    expect(payload.metrics.srt_rounds).toEqual([]);
    expect(JSON.stringify(payload)).not.toContain('duration_ms');
    expect(JSON.stringify(payload)).not.toMatch(/[\u{0600}-\u{06FF}]/u);
    expect(payload.schema_version).toBe(1);
    expect(payload.game_slug).toBe('alertness-fa');
    expect(payload.end_state).toBe('completed');
    expect(payload.metrics.passed).toBe(1);
  });

  test('طلایی دور کامل سه‌ستاره مرحله ۱: میانه ۶۰۰ و تندترین ۵۰۰ و حذف صفر — score_raw ۳', () => {
    const rule = alertnessRuleOf([
      [500, 500, 500, 500, 600, 600, 600, 600, 700, 700, 700, 700],
      [500, 500, 500, 500, 600, 600, 600, 600, 700, 700, 700, 700]
    ], 0, 24, LEVEL_ONE_WINDOW_MS);
    expect(rule.stars).toBe(3);
    expect(rule.passed).toBe(1);
    const payload = core.buildPayload({
      medianMs: rule.medianMs,
      fastestMs: rule.fastestMs,
      omissions: 0,
      trials: 24,
      omissionRate: rule.omissionRate,
      stars: rule.stars,
      passed: rule.passed,
      levelIndex: 1,
      ageYears: 8
    });
    expect(payload).toEqual({
      schema_version: 1,
      game_slug: 'alertness-fa',
      level_index: 1,
      end_state: 'completed',
      score_raw: 3,
      age_years: 8,
      metrics: {
        srt_median_ms: 600,
        srt_fastest_ms: 500,
        srt_omissions: 0,
        srt_trials: 24,
        srt_omission_rate: 0,
        srt_rounds: [],
        stars: 3,
        passed: 1
      }
    });
  });

  test('قاعده پنجره/۳: دور دوم کند ولی میانه کل روی مرز یک‌سوم — دو ستاره و score_raw ۲', () => {
    const rule = alertnessRuleOf([
      [450, 450, 450, 450, 450, 450, 450, 450, 450, 450, 450, 450],
      [750, 750, 750, 750, 750, 750, 750, 750, 750, 750, 750, 750]
    ], 0, 24, LEVEL_ONE_WINDOW_MS);
    expect(rule.stars).toBe(2);
    expect(rule.passed).toBe(1);
    const payload = core.buildPayload({
      medianMs: rule.medianMs,
      fastestMs: rule.fastestMs,
      omissions: 0,
      trials: 24,
      omissionRate: rule.omissionRate,
      stars: rule.stars,
      passed: rule.passed,
      levelIndex: 1,
      ageYears: null
    });
    expect(payload.score_raw).toBe(2);
    expect(payload.age_years).toBeNull();
    expect(payload.metrics).toEqual({
      srt_median_ms: 600,
      srt_fastest_ms: 450,
      srt_omissions: 0,
      srt_trials: 24,
      srt_omission_rate: 0,
      srt_rounds: [],
      stars: 2,
      passed: 1
    });
  });

  test('میانه بالای یک‌سوم پنجره با نرخ حذف مجاز زیر ۰٫۲ — یک ستاره و گذر برقرار', () => {
    const rule = alertnessRuleOf([
      [900, 900, 900, 900, 900, 900, 900, 900, 900, 900, 900, 900],
      [900, 900, 900, 900, 900, 900, 900, 900]
    ], 4, 24, LEVEL_ONE_WINDOW_MS);
    expect(rule.stars).toBe(1);
    expect(rule.passed).toBe(1);
    const payload = core.buildPayload({
      medianMs: rule.medianMs,
      fastestMs: rule.fastestMs,
      omissions: 4,
      trials: 24,
      omissionRate: rule.omissionRate,
      stars: rule.stars,
      passed: rule.passed,
      levelIndex: 1,
      ageYears: 10
    });
    expect(payload.score_raw).toBe(1);
    expect(payload.metrics).toEqual({
      srt_median_ms: 900,
      srt_fastest_ms: 900,
      srt_omissions: 4,
      srt_trials: 24,
      srt_omission_rate: 4 / 24,
      srt_rounds: [],
      stars: 1,
      passed: 1
    });
  });

  test('دور بدون هیچ پاسخ: میانه و تندترین null و نرخ حذف ۱ — صفر ستاره و ناگذر و JSON بدون NaN و undefined', () => {
    const rule = alertnessRuleOf([[], []], 24, 24, LEVEL_ONE_WINDOW_MS);
    expect(rule.stars).toBe(0);
    expect(rule.passed).toBe(0);
    expect(rule.medianMs).toBeNull();
    expect(rule.fastestMs).toBeNull();
    expect(rule.omissionRate).toBe(1);
    const payload = core.buildPayload({
      medianMs: rule.medianMs,
      fastestMs: rule.fastestMs,
      omissions: 24,
      trials: 24,
      omissionRate: rule.omissionRate,
      stars: rule.stars,
      passed: rule.passed,
      levelIndex: 2,
      ageYears: null
    });
    expect(payload.score_raw).toBe(0);
    expect(payload.level_index).toBe(2);
    expect(payload.metrics.srt_median_ms).toBeNull();
    expect(payload.metrics.srt_fastest_ms).toBeNull();
    expect(payload.metrics.stars).toBe(0);
    expect(payload.metrics.passed).toBe(0);
    const roundTrip = JSON.parse(JSON.stringify(payload)) as AlertnessPayload;
    expect(roundTrip).toEqual(payload);
    expect(JSON.stringify(payload)).not.toContain('NaN');
    expect(JSON.stringify(payload)).not.toContain('undefined');
    expect(JSON.stringify(roundTrip)).not.toMatch(/[\u{0600}-\u{06FF}]/u);
  });

  test('مرزهای دامنه اسکیمای routes.ts روی طلایی سه‌ستاره و مورد بی‌پاسخ برقرار است', () => {
    const golden = core.buildPayload({ medianMs: 600, fastestMs: 500, omissions: 0, trials: 24, omissionRate: 0, stars: 3, passed: 1, levelIndex: 1, ageYears: 8 });
    expect(golden.metrics.srt_median_ms).not.toBeNull();
    expect(golden.metrics.srt_median_ms as number).toBeGreaterThanOrEqual(80);
    expect(golden.metrics.srt_median_ms as number).toBeLessThanOrEqual(3000);
    expect(golden.metrics.srt_fastest_ms as number).toBeGreaterThanOrEqual(20);
    expect(golden.metrics.srt_fastest_ms as number).toBeLessThanOrEqual(3000);
    expect(golden.metrics.srt_omissions).toBeGreaterThanOrEqual(0);
    expect(golden.metrics.srt_omissions).toBeLessThanOrEqual(500);
    expect(golden.metrics.srt_trials).toBeGreaterThanOrEqual(1);
    expect(golden.metrics.srt_trials).toBeLessThanOrEqual(500);
    expect(golden.metrics.srt_omission_rate).toBeGreaterThanOrEqual(0);
    expect(golden.metrics.srt_omission_rate).toBeLessThanOrEqual(1);
    expect(golden.metrics.stars).toBeGreaterThanOrEqual(0);
    expect(golden.metrics.stars).toBeLessThanOrEqual(3);
    expect(golden.score_raw).toBeGreaterThanOrEqual(0);
    expect(golden.score_raw).toBeLessThanOrEqual(3);
    expect(golden.level_index).toBeGreaterThanOrEqual(1);
    expect(golden.level_index).toBeLessThanOrEqual(6);
    expect(golden.age_years).not.toBeNull();
    expect(golden.age_years as number).toBeGreaterThanOrEqual(3);
    expect(golden.age_years as number).toBeLessThanOrEqual(15);
    const empty = core.buildPayload({ medianMs: null, fastestMs: null, omissions: 24, trials: 24, omissionRate: 1, stars: 0, passed: 0, levelIndex: 2, ageYears: null });
    expect(empty.metrics.srt_median_ms).toBeNull();
    expect(empty.metrics.srt_fastest_ms).toBeNull();
    expect(empty.metrics.srt_median_ms).not.toBeNaN();
  });

  test('تشخیص‌پذیری: دو فراخوانی buildPayload با ورودی یکسان خروجی عمیقاً برابر می‌دهد', () => {
    const input: AlertnessPayloadInput = { medianMs: 640, fastestMs: 480, omissions: 2, trials: 24, omissionRate: 2 / 24, stars: 2, passed: 1, levelIndex: 3, ageYears: 10 };
    expect(core.buildPayload(input)).toEqual(core.buildPayload(input));
    expect(JSON.stringify(core.buildPayload(input))).toBe(JSON.stringify(core.buildPayload(input)));
  });

  test('موج ۱.۲۷.۱۵۸ CL-7 (§۲-۱ سند نقد پله کودک): لمس پیش‌سیگنال بازخورد آرام «هنوز روشن نشده بود» است، نه حذف — شمارنده آزمون و حذف جلو نمی‌رود و همان آزمون از نو اجرا می‌شود', () => {
    const retryBranch = alertnessJs.slice(alertnessJs.indexOf('function onStageTap'), alertnessJs.indexOf('function trialDone'));
    expect(retryBranch).toContain('setNote("هنوز روشن نشده بود؛ این چراغ دوباره روشن می‌شود")');
    expect(retryBranch).toContain('startTrial()');
    expect(retryBranch).not.toContain('omissions');
    expect(retryBranch).not.toContain('state.trial += 1');
    expect(retryBranch).not.toMatch(/خطا|اشتباه|مردود|ناگذر/);
    expect(alertnessJs).not.toContain('این دور دوباره می‌شود');
    /* قرارداد نتیجه در همین موج دست‌نخورده مانده: هیچ سنجه زودزنی تازه‌ای به پل نتایج اضافه نشد */
    expect(alertnessJs).not.toContain('srt_early');
    expect(alertnessJs).not.toContain('early_press');
  });
});

/* ---------- موج ۱.۲۷.۱۷۴ — F-A1: پیش‌روی ISI و سخت‌سازی تب مخفی ----------
   باگ تأییدشده ممیزی تیم آ: planIndex هرگز پیش نمی‌رفت و هر آزمون جلسه با همان
   ISI نخست اجرا می‌شد (نقض foreperiod متغیر پارادایم SRT). رفع: قرعه یکنواخت
   به‌ازای هر آزمون، پیش‌روی پس از هر آزمود کامل، قرعه تازه در تکرار بی‌جریمه؛
   و برگه پنهان آزمون جاری را بی‌ثبت رها می‌کند و فقط هنگام بازگشت از نو اجرا می‌شود. */
describe('موج ۱۷۴ — ISI متغیر و تب مخفی چراغ واکنش (F-A1)', () => {
  test('ISI هر آزمون قرعه یکنواخت تازه است؛ توالی بذرثابت حذف شده', () => {
    expect(alertnessJs).toContain('function drawIsi(level)');
    expect(alertnessJs).toContain('function isiPlan(level)');
    expect(alertnessJs).toContain('plan.push(drawIsi(level))');
    expect(alertnessJs).not.toContain('SEED_BASE');
    expect(alertnessJs).not.toContain('makeRandom');
  });

  test('پیش‌روی planIndex پس از هر آزمود کامل و قرعه تازه در تکرار زودزنی', () => {
    expect(alertnessJs).toContain('if (state.planIndex < state.plan.length) { state.planIndex += 1; }');
    expect(alertnessJs).toContain('state.plan[state.planIndex] = drawIsi(level());');
  });

  test('تب مخفی: آزمون جاری بی‌ثبت رها می‌شود و تایمری در پس‌زمینه زمان‌بندی نمی‌شود', () => {
    expect(alertnessJs).toContain('resumePending');
    expect(alertnessJs).toContain('state.resumePending = true;');
    const hiddenBranch = alertnessJs.slice(alertnessJs.indexOf('function onVisibilityChange'));
    expect(hiddenBranch).not.toMatch(/document\.hidden[\s\S]{0,400}setTimeout\(startTrial/);
  });
});


/* ---------- موج ۱.۲۸.۱۸ — آغاز سنی: نخستین پلهٔ هم‌سن (فرمان کارفرما: «از نردبان و متناسب سنش بازی رو شروع کنه») ----------
   قاعدهٔ روان‌شناختی: پلهٔ دو سال کوچک‌تر فقط گرم‌کردن است و پلهٔ سه سال کوچک‌تر زیرِ افتخار کودک؛
   بی‌سن = پلهٔ ۱ (قرارداد کهن) و خروجی هرگز از سقف سنی فراتر نمی‌رود.
   در هارنس، سنِ نشستِ هسته null است پس ageCap کامل است و تابع فقط نسبت به آرگومان خودش رفتار می‌کند. */
describe('موج ۱.۲۸.۱۸ — آغاز سنی نردبان چراغ واکنش (entryLevelNum)', () => {
  const entryOf = (core as AlertnessCoreApi & { entryLevelNum: (age: number | null | undefined) => number }).entryLevelNum;
  test('قاعدهٔ هم‌سن: نخستین پله با minAge ≥ سن−۲؛ کلامپ به سقف سنی', () => {
    expect(entryOf(null)).toBe(1);
    expect(entryOf(3)).toBe(1);
    expect(entryOf(6)).toBe(1);
    expect(entryOf(7)).toBe(4);
    expect(entryOf(8)).toBe(4);
    expect(entryOf(9)).toBe(4);
    expect(entryOf(10)).toBe(7);
    expect(entryOf(11)).toBe(8);
    expect(entryOf(12)).toBe(9);
    expect(entryOf(15)).toBe(11);
  });
});

/* ---------- موج بازخورد خانم زمان‌زاری (۱.۳۰.۹) — فشردگی پله‌های نخست و چراغ متحرک ----------
   حکم: «تایم، روشن شدن چراغ ها کوتاه تر باشه و در صفحه جابجا بشه چراغ». پله‌های ۱..۳ فشرده شدند؛
   نردبان minAge و ترتیب پله‌ها دست‌نخورده است (کف سنی ۴ پابرجا؛ front-child-age-window بی‌تغییر). */
describe('موج بازخورد خانم زمان‌زاری — چراغ واکنش', () => {
  test('پلهٔ ۱ فشرده شد: پنجرهٔ ۱۸۰۰ و بازهٔ ISI ۱۲۰۰..۳۰۰۰', () => {
    expect(alertnessJs).toContain('{ title: "چراغ اول", window: 1800, isiMin: 1200, isiMax: 3000, trials: 12, rounds: 2, warn: false, minAge: 4 }');
  });
  test('نردبان پنجره‌ها عین موج بازخورد', () => {
    const windows = (alertnessJs.match(/window: (\d+)/g) ?? []).map((m) => Number(m.match(/window: (\d+)/)![1]));
    expect(windows).toEqual([1800, 1800, 1800, 1500, 1350, 1200, 1100, 1000, 900, 850, 800]);
  });
  test('چراغ هر گذر جای تازه می‌گیرد؛ بی‌صحنه بی‌اثر می‌ماند', () => {
    expect(alertnessJs).toContain('function randomizeLamp()');
    expect(alertnessJs).toContain('randomizeLamp();');
    expect(alertnessJs).toContain('lamp.style.left');
    expect(alertnessJs).toContain('stage.offsetWidth');
  });
});
