import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, test, expect } from 'vitest';

const ROOT = join(__dirname, '../..');
const spatialNbackJs = readFileSync(join(ROOT, 'public/arcade/spatial-nback-fa/js/spatial-nback.js'), 'utf8');

type SpatialNbackPayloadInput = {
  levelIndex: number;
  n: number;
  scored: number;
  correct: number;
  hits: number;
  misses: number;
  falseAlarms: number;
  acc: number;
  passed: boolean;
  ageYears: number | null;
};

type SpatialNbackPayload = {
  schema_version: number;
  game_slug: string;
  level_index: number;
  end_state: string;
  score_raw: number;
  age_years: number | null;
  metrics: {
    nb_n_level: number;
    nb_scored: number;
    nb_correct: number;
    nb_hits: number;
    nb_misses: number;
    nb_false_alarms: number;
    nb_accuracy: number;
    passed: number;
  };
};

type SpatialNbackLevel = { n: number; trials: number; stim: number; isiMin: number; isiMax: number; title: string; heroMinAge?: number };

type SpatialNbackCoreApi = {
  LEVELS: SpatialNbackLevel[];
  SOFT_LEVEL: SpatialNbackLevel;
  levelsForAge: (age: number | null | undefined) => SpatialNbackLevel[];
  reportLevelIndex: (ladder: SpatialNbackLevel[], index: number) => number;
  buildPayload: (input: SpatialNbackPayloadInput) => SpatialNbackPayload;
};

const loadCore = (): SpatialNbackCoreApi => {
  const box: { module: { exports: unknown } } = { module: { exports: {} } };
  new Function('module', 'window', 'document', spatialNbackJs)(box.module, undefined, undefined);
  const core = box.module.exports as SpatialNbackCoreApi;
  if (typeof core.buildPayload !== 'function') { throw new Error('SpatialNbackCore صادر نشد'); }
  return core;
};

const core = loadCore();

const PASS_ACC = 0.8;

const nbackRuleOf = (scored: number, correct: number, hits: number): boolean => {
  const acc = scored > 0 ? correct / scored : 0;
  return acc >= PASS_ACC && hits >= 1;
};

describe('اتصال حافظه مکان (spatial-nback-fa) به پل نتیجه arcade — هسته خالص SpatialNbackCore (قرارداد §۲/§۳)', () => {
  test('کلیدهای ریشه و کلیدهای metrics دقیقاً قراردادی‌اند — بدون duration_ms و بدون stars و بدون کلید افزوده', () => {
    const payload = core.buildPayload({ levelIndex: 6, n: 2, scored: 20, correct: 18, hits: 4, misses: 1, falseAlarms: 1, acc: 18 / 20, passed: true, ageYears: null });
    expect(Object.keys(payload).sort()).toEqual(['age_years', 'end_state', 'game_slug', 'level_index', 'metrics', 'schema_version', 'score_raw']);
    expect(Object.keys(payload.metrics).sort()).toEqual(['nb_accuracy', 'nb_correct', 'nb_false_alarms', 'nb_hits', 'nb_misses', 'nb_n_level', 'nb_scored', 'passed']);
    expect(Object.keys(payload.metrics)).not.toContain('stars');
    expect(JSON.stringify(payload)).not.toContain('duration_ms');
    expect(JSON.stringify(payload)).not.toContain('"stars"');
    expect(JSON.stringify(payload)).not.toMatch(/[\u{0600}-\u{06FF}]/u);
    expect(payload.schema_version).toBe(1);
    expect(payload.game_slug).toBe('spatial-nback-fa');
    expect(payload.end_state).toBe('completed');
    expect(payload.metrics.passed).toBe(1);
  });

  test('طلایی دوپشتی مرحله ۶: scored ۲۰ و درست ۱۸ با ۴ ضربه و یک هشدار کاذب — score_raw ۱۸ و passed ۱', () => {
    expect(core.LEVELS[5].n).toBe(2);
    expect(core.LEVELS[5].trials).toBe(22);
    const payload = core.buildPayload({
      levelIndex: 6,
      n: core.LEVELS[5].n,
      scored: core.LEVELS[5].trials - core.LEVELS[5].n,
      correct: 18,
      hits: 4,
      misses: 1,
      falseAlarms: 1,
      acc: 18 / 20,
      passed: nbackRuleOf(20, 18, 4),
      ageYears: null
    });
    expect(payload).toEqual({
      schema_version: 1,
      game_slug: 'spatial-nback-fa',
      level_index: 6,
      end_state: 'completed',
      score_raw: 18,
      age_years: null,
      metrics: {
        nb_n_level: 2,
        nb_scored: 20,
        nb_correct: 18,
        nb_hits: 4,
        nb_misses: 1,
        nb_false_alarms: 1,
        nb_accuracy: 18 / 20,
        passed: 1
      }
    });
  });

  test('مرز گذر: دقت دقیقاً ۰٫۸ با دست‌کم یک ضربه گذر می‌ماند — passed ۱', () => {
    const passed = nbackRuleOf(20, 16, 4);
    expect(passed).toBe(true);
    const payload = core.buildPayload({
      levelIndex: 6,
      n: 2,
      scored: 20,
      correct: 16,
      hits: 4,
      misses: 0,
      falseAlarms: 4,
      acc: 16 / 20,
      passed,
      ageYears: 11
    });
    expect(payload.score_raw).toBe(16);
    expect(payload.metrics.nb_accuracy).toBe(16 / 20);
    expect(payload.metrics.passed).toBe(1);
  });

  test('دو شاخه ناگذر: دقت زیر ۰٫۸ و دقت بالای ۰٫۸ بدون هیچ ضربه — passed ۰', () => {
    const lowAcc = nbackRuleOf(18, 10, 2);
    expect(lowAcc).toBe(false);
    const lowPayload = core.buildPayload({
      levelIndex: 5,
      n: 2,
      scored: 18,
      correct: 10,
      hits: 2,
      misses: 3,
      falseAlarms: 5,
      acc: 10 / 18,
      passed: lowAcc,
      ageYears: null
    });
    expect(lowPayload.score_raw).toBe(10);
    expect(lowPayload.metrics.nb_accuracy).toBe(10 / 18);
    expect(lowPayload.metrics.passed).toBe(0);
    const noHits = nbackRuleOf(18, 15, 0);
    expect(noHits).toBe(false);
    const noHitsPayload = core.buildPayload({
      levelIndex: 5,
      n: 2,
      scored: 18,
      correct: 15,
      hits: 0,
      misses: 3,
      falseAlarms: 0,
      acc: 15 / 18,
      passed: noHits,
      ageYears: null
    });
    expect(noHitsPayload.score_raw).toBe(15);
    expect(noHitsPayload.metrics.nb_hits).toBe(0);
    expect(noHitsPayload.metrics.passed).toBe(0);
  });

  test('خروج زودهنگام بدون هیچ بلاک: گزارشی فرستاده نمی‌شود و buildPayload ورودی خالی را با passed صفر تحمل می‌کند', () => {
    expect(spatialNbackJs).toContain('if (lastBlock) {');
    const payload = core.buildPayload({} as SpatialNbackPayloadInput);
    expect(payload.schema_version).toBe(1);
    expect(payload.game_slug).toBe('spatial-nback-fa');
    expect(payload.end_state).toBe('completed');
    expect(payload.metrics.passed).toBe(0);
    const roundTrip = JSON.parse(JSON.stringify(payload)) as SpatialNbackPayload;
    expect(Object.keys(roundTrip.metrics)).toEqual(['passed']);
    expect(JSON.stringify(payload)).not.toContain('NaN');
    expect(JSON.stringify(payload)).not.toContain('undefined');
  });

  test('موج ۱.۲۸.۱۴ — جدول LEVELS: یازده مرحله با n از ۱ به ۴ و scored = trials − n در دامنه ۱ تا ۲۰۰', () => {
    expect(core.LEVELS.length).toBe(11);
    expect(core.LEVELS.map((l) => l.n)).toEqual([1, 1, 2, 2, 2, 2, 3, 3, 3, 4, 4]);
    expect(core.LEVELS.map((l) => l.trials - l.n)).toEqual([11, 13, 14, 16, 18, 20, 15, 17, 19, 16, 18]);
    for (const level of core.LEVELS) {
      expect(level.n).toBeGreaterThanOrEqual(1);
      expect(level.n).toBeLessThanOrEqual(4);
      const scored = level.trials - level.n;
      expect(scored).toBeGreaterThanOrEqual(1);
      expect(scored).toBeLessThanOrEqual(200);
    }
  });

  test('موج ۱.۲۸.۱۴ — سقف قهرمان: دو پلهٔ چهارپشتی با پین سنی ۱۰ — پایهٔ نُه‌مرحله‌ای دست‌نخورده', () => {
    const base = core.LEVELS.slice(0, 9);
    expect(base.map((l) => l.n)).toEqual([1, 1, 2, 2, 2, 2, 3, 3, 3]);
    const hero = core.LEVELS.slice(9);
    expect(hero).toHaveLength(2);
    expect(hero.map((l) => l.n)).toEqual([4, 4]);
    expect(hero.every((l) => l.heroMinAge === 10)).toBe(true);
    expect(core.LEVELS[9].title).toBe('چهار قدم عقب‌تر');
    expect(core.LEVELS[10].title).toBe('آلبوم بی‌همتا');
    expect(core.LEVELS[9].trials).toBe(20);
    expect(core.LEVELS[10].trials).toBe(22);
  });

  test('موج ۱.۲۸.۱۴ — طلایی چهارپشتی مرحله ۱۱: payload کامل در کران اسکیما می‌نشیند', () => {
    const heroLast = core.LEVELS[10];
    const scored = heroLast.trials - heroLast.n;
    const payload = core.buildPayload({
      levelIndex: 11,
      n: heroLast.n,
      scored,
      correct: scored - 2,
      hits: 4,
      misses: 1,
      falseAlarms: 1,
      acc: (scored - 2) / scored,
      passed: nbackRuleOf(scored, scored - 2, 4),
      ageYears: 10
    });
    expect(payload.level_index).toBe(11);
    expect(payload.metrics.nb_n_level).toBe(4);
    expect(payload.metrics.nb_scored).toBe(18);
    expect(payload.metrics.passed).toBe(1);
    expect(payload.level_index).toBeGreaterThanOrEqual(1);
    expect(payload.level_index).toBeLessThanOrEqual(11);
    expect(payload.metrics.nb_n_level).toBeLessThanOrEqual(4);
  });

  test('مرزهای دامنه اسکیمای routes.ts روی طلایی دوپشتی برقرار است', () => {
    const golden = core.buildPayload({ levelIndex: 6, n: 2, scored: 20, correct: 18, hits: 4, misses: 1, falseAlarms: 1, acc: 0.9, passed: true, ageYears: 9 });
    expect(golden.metrics.nb_n_level).toBeGreaterThanOrEqual(1);
    expect(golden.metrics.nb_n_level).toBeLessThanOrEqual(2);
    expect(golden.metrics.nb_scored).toBeGreaterThanOrEqual(1);
    expect(golden.metrics.nb_scored).toBeLessThanOrEqual(200);
    expect(golden.metrics.nb_correct).toBeGreaterThanOrEqual(0);
    expect(golden.metrics.nb_correct).toBeLessThanOrEqual(200);
    expect(golden.metrics.nb_hits).toBeGreaterThanOrEqual(0);
    expect(golden.metrics.nb_hits).toBeLessThanOrEqual(200);
    expect(golden.metrics.nb_misses).toBeGreaterThanOrEqual(0);
    expect(golden.metrics.nb_misses).toBeLessThanOrEqual(200);
    expect(golden.metrics.nb_false_alarms).toBeGreaterThanOrEqual(0);
    expect(golden.metrics.nb_false_alarms).toBeLessThanOrEqual(200);
    expect(golden.metrics.nb_accuracy).toBeGreaterThanOrEqual(0);
    expect(golden.metrics.nb_accuracy).toBeLessThanOrEqual(1);
    expect(golden.metrics.passed).toBeGreaterThanOrEqual(0);
    expect(golden.metrics.passed).toBeLessThanOrEqual(1);
    expect(golden.score_raw).toBeGreaterThanOrEqual(0);
    expect(golden.score_raw).toBeLessThanOrEqual(200);
    expect(golden.level_index).toBeGreaterThanOrEqual(1);
    expect(golden.level_index).toBeLessThanOrEqual(6);
    expect(golden.age_years).not.toBeNull();
    expect(golden.age_years as number).toBeGreaterThanOrEqual(3);
    expect(golden.age_years as number).toBeLessThanOrEqual(15);
  });

  test('تشخیص‌پذیری: دو فراخوانی buildPayload با ورودی یکسان خروجی عمیقاً برابر می‌دهد', () => {
    const input: SpatialNbackPayloadInput = { levelIndex: 3, n: 2, scored: 14, correct: 12, hits: 4, misses: 1, falseAlarms: 1, acc: 12 / 14, passed: true, ageYears: 8 };
    expect(core.buildPayload(input)).toEqual(core.buildPayload(input));
    expect(JSON.stringify(core.buildPayload(input))).toBe(JSON.stringify(core.buildPayload(input)));
  });
});

describe('پله نرم‌کن کودک حافظه مکان (CL-4) — نردبان سن ≤۷ و نگاشت سطح گزارش', () => {
  test('پله آرام: میان‌پله n=1 با ۱۶ آزمود و ISI ۲۴۰۰ تا ۳۰۰۰ — عین پین سند CL-4', () => {
    expect(core.SOFT_LEVEL).toEqual({ n: 1, trials: 16, stim: 500, isiMin: 2400, isiMax: 3000, title: 'پله آرام' });
    expect(core.SOFT_LEVEL.n).toBeGreaterThanOrEqual(1);
    expect(core.SOFT_LEVEL.n).toBeLessThanOrEqual(2);
    const scored = core.SOFT_LEVEL.trials - core.SOFT_LEVEL.n;
    expect(scored).toBeGreaterThanOrEqual(1);
    expect(scored).toBeLessThanOrEqual(200);
    expect(spatialNbackJs).toContain("var SOFT_LEVEL = { n: 1, trials: 16, stim: 500, isiMin: 2400, isiMax: 3000, title: 'پله آرام' };");
  });

  test('موج ۱.۲۸.۱۳ — نردبان سن ≤۷: ده گام با پله آرام میان مرحله ۲ و ۳ — نه مرحله پایه بدون تغییر جابه‌جا نمی‌شوند و سقف قهرمان دیده نمی‌شود', () => {
    const child = core.levelsForAge(6);
    expect(child).toHaveLength(10);
    expect(child[0]).toBe(core.LEVELS[0]);
    expect(child[1]).toBe(core.LEVELS[1]);
    expect(child[2]).toBe(core.SOFT_LEVEL);
    expect(child[3]).toBe(core.LEVELS[2]);
    expect(child[9]).toBe(core.LEVELS[8]);
    expect(child.map((l) => l.n)).toEqual([1, 1, 1, 2, 2, 2, 2, 3, 3, 3]);
    expect(child.map((l) => l.trials)).toEqual([12, 14, 16, 16, 18, 20, 22, 18, 20, 22]);
    expect(child.filter((l) => l === core.SOFT_LEVEL)).toHaveLength(1);
    expect(core.levelsForAge(7)).toHaveLength(10);
    expect(core.levelsForAge(6).some((l) => l.n === 4)).toBe(false);
  });

  test('موج ۱.۲۸.۱۴ — باند سنی: ۸ و ۹ سال نُه پلهٔ پایه بی‌سقف قهرمان؛ ۱۰ سال به بالا و سن نامعلوم یازده پلهٔ کامل', () => {
    const mid = core.levelsForAge(9);
    expect(mid).toHaveLength(9);
    expect(mid.map((l) => l.n)).toEqual([1, 1, 2, 2, 2, 2, 3, 3, 3]);
    expect(mid.some((l) => l.n === 4)).toBe(false);
    expect(core.levelsForAge(8)).toHaveLength(9);
    expect(core.levelsForAge(10)).toBe(core.LEVELS);
    expect(core.levelsForAge(12)).toBe(core.LEVELS);
    expect(core.levelsForAge(15)).toBe(core.LEVELS);
    expect(core.levelsForAge(null)).toBe(core.LEVELS);
    expect(core.levelsForAge(undefined)).toBe(core.LEVELS);
    expect(core.levelsForAge(10)).toHaveLength(11);
    expect(core.levelsForAge(10).map((l) => l.n)).toEqual([1, 1, 2, 2, 2, 2, 3, 3, 3, 4, 4]);
    expect(core.levelsForAge(10).some((l) => l.n === 4)).toBe(true);
  });

  test('نگاشت سطح گزارش: پایهٔ نُه‌مرحله‌ای در هر سه باند کران ۱ تا ۹ می‌ماند و سقف قهرمان در باند ۱۰+ تا ۱۱ می‌رسد', () => {
    const child = core.levelsForAge(6);
    expect(child.map((_, i) => core.reportLevelIndex(child, i))).toEqual([1, 2, 2, 3, 4, 5, 6, 7, 8, 9]);
    const mid = core.levelsForAge(9);
    expect(mid.map((_, i) => core.reportLevelIndex(mid, i))).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
    expect(core.LEVELS.map((_, i) => core.reportLevelIndex(core.LEVELS, i))).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
    for (const reportIndex of child.map((_, i) => core.reportLevelIndex(child, i))) {
      expect(reportIndex).toBeGreaterThanOrEqual(1);
      expect(reportIndex).toBeLessThanOrEqual(11);
    }
    for (const reportIndex of core.LEVELS.map((_, i) => core.reportLevelIndex(core.LEVELS, i))) {
      expect(reportIndex).toBeGreaterThanOrEqual(1);
      expect(reportIndex).toBeLessThanOrEqual(11);
    }
  });

  test('بارنامه پله آرام معتبر است: level_index ۲ و nb_n_level ۱ و nb_scored ۱۵ در دامنه اسکیمای routes.ts', () => {
    const child = core.levelsForAge(6);
    const softIndex = child.indexOf(core.SOFT_LEVEL);
    const payload = core.buildPayload({
      levelIndex: core.reportLevelIndex(child, softIndex),
      n: core.SOFT_LEVEL.n,
      scored: core.SOFT_LEVEL.trials - core.SOFT_LEVEL.n,
      correct: 14,
      hits: 3,
      misses: 1,
      falseAlarms: 1,
      acc: 14 / 15,
      passed: nbackRuleOf(15, 14, 3),
      ageYears: 6
    });
    expect(payload.level_index).toBe(2);
    expect(payload.level_index).toBeGreaterThanOrEqual(1);
    expect(payload.level_index).toBeLessThanOrEqual(6);
    expect(payload.metrics.nb_n_level).toBe(1);
    expect(payload.metrics.nb_scored).toBe(15);
    expect(payload.metrics.nb_correct).toBe(14);
    expect(payload.metrics.nb_accuracy).toBe(14 / 15);
    expect(payload.metrics.passed).toBe(1);
    expect(payload.age_years).toBe(6);
  });

  test('سیم‌کشی اجرا: نردبان از سن می‌آید و گزارش از نگاشت سطح گزارش می‌خواند', () => {
    expect(spatialNbackJs).toContain('function levelsForAge(age)');
    expect(spatialNbackJs).toContain('function reportLevelIndex(ladder, index)');
    expect(spatialNbackJs).toContain('LEVELS = levelsForAge(CHILD_AGE);');
    expect(spatialNbackJs).toContain('LEVEL_COUNT = LEVELS.length;');
    expect(spatialNbackJs).toContain('levelIndex: reportLevelIndex(LEVELS, lastBlock.level)');
  });
});
