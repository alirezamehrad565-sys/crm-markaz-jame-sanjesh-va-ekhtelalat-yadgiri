import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, test, expect } from 'vitest';

const ROOT = join(__dirname, '../..');
const trailJs = readFileSync(join(ROOT, 'public/arcade/trail-fa/js/trail.js'), 'utf8');

type TrailPayloadInput = {
  wrong: number;
  longPauses: number;
  steps: number;
  stars: number;
  levelIndex: number;
  ageYears: number | null;
};

type TrailPayload = {
  schema_version: number;
  game_slug: string;
  level_index: number;
  end_state: string;
  score_raw: number;
  age_years: number | null;
  metrics: {
    tr_wrong_taps: number;
    tr_long_pauses: number;
    tr_steps_total: number;
    stars: number;
    passed: number;
  };
};

type TrailLevel = { title: string; kind: string; hint: string; dense: boolean };

type TrailCoreApi = {
  LEVELS: TrailLevel[];
  buildPayload: (input: TrailPayloadInput) => TrailPayload;
};

const loadCore = (): TrailCoreApi => {
  const box: { module: { exports: unknown } } = { module: { exports: {} } };
  new Function('module', 'window', 'document', trailJs)(box.module, undefined, undefined);
  const core = box.module.exports as TrailCoreApi;
  if (typeof core.buildPayload !== 'function') { throw new Error('TrailCore صادر نشد'); }
  return core;
};

const core = loadCore();

const STEPS_BY_KIND: Record<string, number> = { digits8: 8, mixed8: 8, digits10: 10, mixed15: 15, mixed20: 20 };

const trailStarsOf = (wrong: number, longPauses: number): number => {
  let stars = 1;
  if (wrong === 0) { stars = 2; }
  if (wrong === 0 && longPauses === 0) { stars = 3; }
  return stars;
};

describe('اتصال مسیر پیوند (trail-fa) به پل نتیجهٔ arcade — هستهٔ خالص TrailCore (قرارداد §۲/§۳)', () => {
  test('کلیدهای ریشه و کلیدهای metrics دقیقاً قراردادی‌اند — بدون duration_ms و بدون کلید افزوده', () => {
    const payload = core.buildPayload({ wrong: 0, longPauses: 0, steps: 20, stars: 3, levelIndex: 5, ageYears: null });
    expect(Object.keys(payload).sort()).toEqual(['age_years', 'end_state', 'game_slug', 'level_index', 'metrics', 'schema_version', 'score_raw']);
    expect(Object.keys(payload.metrics).sort()).toEqual(['passed', 'stars', 'tr_long_pauses', 'tr_steps_total', 'tr_wrong_taps']);
    expect(JSON.stringify(payload)).not.toContain('duration_ms');
    expect(JSON.stringify(payload)).not.toMatch(/[\u{0600}-\u{06FF}]/u);
    expect(payload.schema_version).toBe(1);
    expect(payload.game_slug).toBe('trail-fa');
    expect(payload.end_state).toBe('completed');
    expect(payload.metrics.passed).toBe(1);
  });

  test('طلایی پایان پنج مسیر بدون خطا و بدون مکث: بیست گام و سه ستاره — score_raw ۳', () => {
    expect(core.LEVELS.length).toBe(5);
    expect(core.LEVELS[4].kind).toBe('mixed20');
    const payload = core.buildPayload({
      wrong: 0,
      longPauses: 0,
      steps: STEPS_BY_KIND[core.LEVELS[4].kind],
      stars: trailStarsOf(0, 0),
      levelIndex: core.LEVELS.length,
      ageYears: 9
    });
    expect(payload).toEqual({
      schema_version: 1,
      game_slug: 'trail-fa',
      level_index: 5,
      end_state: 'completed',
      score_raw: 3,
      age_years: 9,
      metrics: {
        tr_wrong_taps: 0,
        tr_long_pauses: 0,
        tr_steps_total: 20,
        stars: 3,
        passed: 1
      }
    });
  });

  test('قاعدهٔ ستاره: بی‌خطا با یک مکث بلند دو ستاره و با خطا یک ستاره — گذر همیشه ۱', () => {
    const two = core.buildPayload({
      wrong: 0,
      longPauses: 2,
      steps: STEPS_BY_KIND[core.LEVELS[2].kind],
      stars: trailStarsOf(0, 2),
      levelIndex: 3,
      ageYears: null
    });
    expect(two.score_raw).toBe(2);
    expect(two.metrics.stars).toBe(2);
    expect(two.metrics.tr_long_pauses).toBe(2);
    expect(two.metrics.tr_steps_total).toBe(10);
    expect(two.metrics.passed).toBe(1);
    const one = core.buildPayload({
      wrong: 3,
      longPauses: 0,
      steps: STEPS_BY_KIND[core.LEVELS[0].kind],
      stars: trailStarsOf(3, 0),
      levelIndex: 1,
      ageYears: null
    });
    expect(one.score_raw).toBe(1);
    expect(one.metrics.stars).toBe(1);
    expect(one.metrics.tr_wrong_taps).toBe(3);
    expect(one.metrics.tr_steps_total).toBe(8);
    expect(one.metrics.passed).toBe(1);
  });

  test('نردبان کامل قاعدهٔ ستاره: ۳/۲/۱/۱ برای بی‌خطا بی‌مکث و بی‌خطا با مکث و با خطا', () => {
    expect(trailStarsOf(0, 0)).toBe(3);
    expect(trailStarsOf(0, 1)).toBe(2);
    expect(trailStarsOf(0, 4)).toBe(2);
    expect(trailStarsOf(1, 0)).toBe(1);
    expect(trailStarsOf(5, 2)).toBe(1);
    const failish = core.buildPayload({ wrong: 7, longPauses: 3, steps: 15, stars: trailStarsOf(7, 3), levelIndex: 4, ageYears: null });
    expect(failish.metrics.stars).toBe(1);
    expect(failish.metrics.passed).toBe(1);
    expect(failish.score_raw).toBeLessThanOrEqual(3);
  });

  test('جدول LEVELS: پنج مسیر با گام‌های ۸/۸/۱۰/۱۵/۲۰ همگی در دامنهٔ ۸ تا ۲۰ اسکیمای routes.ts', () => {
    expect(core.LEVELS.map((l) => l.kind)).toEqual(['digits8', 'mixed8', 'digits10', 'mixed15', 'mixed20']);
    expect(core.LEVELS.map((l) => STEPS_BY_KIND[l.kind])).toEqual([8, 8, 10, 15, 20]);
    for (const steps of core.LEVELS.map((l) => STEPS_BY_KIND[l.kind])) {
      expect(steps).toBeGreaterThanOrEqual(8);
      expect(steps).toBeLessThanOrEqual(20);
    }
  });

  test('مرزهای دامنهٔ اسکیمای routes.ts روی طلایی سه‌ستاره برقرار است', () => {
    const golden = core.buildPayload({ wrong: 0, longPauses: 0, steps: 20, stars: 3, levelIndex: 5, ageYears: 9 });
    expect(golden.metrics.tr_wrong_taps).toBeGreaterThanOrEqual(0);
    expect(golden.metrics.tr_wrong_taps).toBeLessThanOrEqual(200);
    expect(golden.metrics.tr_long_pauses).toBeGreaterThanOrEqual(0);
    expect(golden.metrics.tr_long_pauses).toBeLessThanOrEqual(200);
    expect(golden.metrics.tr_steps_total).toBeGreaterThanOrEqual(8);
    expect(golden.metrics.tr_steps_total).toBeLessThanOrEqual(20);
    expect(golden.metrics.stars).toBeGreaterThanOrEqual(0);
    expect(golden.metrics.stars).toBeLessThanOrEqual(3);
    expect(golden.score_raw).toBeGreaterThanOrEqual(0);
    expect(golden.score_raw).toBeLessThanOrEqual(3);
    expect(golden.level_index).toBeGreaterThanOrEqual(1);
    expect(golden.level_index).toBeLessThanOrEqual(5);
    expect(golden.age_years).not.toBeNull();
    expect(golden.age_years as number).toBeGreaterThanOrEqual(3);
    expect(golden.age_years as number).toBeLessThanOrEqual(15);
    const noAge = core.buildPayload({ wrong: 1, longPauses: 0, steps: 8, stars: 1, levelIndex: 1, ageYears: null });
    expect(noAge.age_years).toBeNull();
    expect(noAge.metrics.tr_steps_total).toBe(8);
  });

  test('تشخیص‌پذیری: دو فراخوانی buildPayload با ورودی یکسان خروجی عمیقاً برابر می‌دهد', () => {
    const input: TrailPayloadInput = { wrong: 2, longPauses: 1, steps: 10, stars: 1, levelIndex: 3, ageYears: 12 };
    expect(core.buildPayload(input)).toEqual(core.buildPayload(input));
    expect(JSON.stringify(core.buildPayload(input))).toBe(JSON.stringify(core.buildPayload(input)));
  });
});
