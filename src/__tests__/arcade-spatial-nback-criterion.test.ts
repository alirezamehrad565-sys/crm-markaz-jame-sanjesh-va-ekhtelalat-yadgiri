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

type SpatialNbackLevel = { n: number; trials: number; stim: number; isiMin: number; isiMax: number; title: string };

type SpatialNbackCoreApi = {
  LEVELS: SpatialNbackLevel[];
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

describe('اتصال ن‌پشت فضایی (spatial-nback-fa) به پل نتیجهٔ arcade — هستهٔ خالص SpatialNbackCore (قرارداد §۲/§۳)', () => {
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

  test('طلایی دوپشتی مرحلهٔ ۶: scored ۲۰ و درست ۱۸ با ۴ ضربه و یک هشدار کاذب — score_raw ۱۸ و passed ۱', () => {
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

  test('دو شاخهٔ ناگذر: دقت زیر ۰٫۸ و دقت بالای ۰٫۸ بدون هیچ ضربه — passed ۰', () => {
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

  test('جدول LEVELS: شش مرحله با n از ۱ به ۲ و scored = trials − n در دامنهٔ ۱ تا ۲۰۰', () => {
    expect(core.LEVELS.length).toBe(6);
    expect(core.LEVELS.map((l) => l.n)).toEqual([1, 1, 2, 2, 2, 2]);
    expect(core.LEVELS.map((l) => l.trials - l.n)).toEqual([11, 13, 14, 16, 18, 20]);
    for (const level of core.LEVELS) {
      expect(level.n).toBeGreaterThanOrEqual(1);
      expect(level.n).toBeLessThanOrEqual(2);
      const scored = level.trials - level.n;
      expect(scored).toBeGreaterThanOrEqual(1);
      expect(scored).toBeLessThanOrEqual(200);
    }
  });

  test('مرزهای دامنهٔ اسکیمای routes.ts روی طلایی دوپشتی برقرار است', () => {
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
