import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, test, expect } from 'vitest';

const ROOT = join(__dirname, '../..');
const js = readFileSync(join(ROOT, 'public/arcade/baby-animal-fa/js/baby-animal.js'), 'utf8');

type Payload = {
  schema_version: number; game_slug: string; level_index: number; end_state: string;
  score_raw: number; age_years: number | null;
  metrics: { bm_moves: number; bm_pairs: number; bm_level: number; passed: number };
};
type BabyAnimalCoreApi = {
  LEVELS: Array<{ cols: number; rows: number; pairs: number; minAge: number }>;
  efficiencyOf: (pairs: number, moves: number) => number;
  buildPayload: (input: { moves: number; levelIndex: number; ageYears: number | null }) => Payload;
};

const loadCore = (): BabyAnimalCoreApi => {
  const box: { module: { exports: unknown } } = { module: { exports: {} } };
  new Function('module', 'window', 'document', js)(box.module, undefined, undefined);
  const core = box.module.exports as BabyAnimalCoreApi;
  if (typeof core.buildPayload !== 'function') { throw new Error('هستهٔ خالص صادر نشد'); }
  return core;
};

const core = loadCore();

describe('اتصال جفت‌یابی بچه‌جانوران (baby-animal-fa) به پل نتیجهٔ arcade — هستهٔ خالص', () => {
  test('کلیدهای ریشه و metrics دقیقاً قراردادی‌اند — بدون duration_ms و بدون کلید افزوده', () => {
    const payload = core.buildPayload({ moves: 9, levelIndex: 2, ageYears: 6 });
    expect(Object.keys(payload).sort()).toEqual(['age_years', 'end_state', 'game_slug', 'level_index', 'metrics', 'schema_version', 'score_raw']);
    expect(Object.keys(payload.metrics).sort()).toEqual(['bm_level', 'bm_moves', 'bm_pairs', 'passed']);
    expect(JSON.stringify(payload)).not.toContain('duration_ms');
    expect(JSON.stringify(payload)).not.toMatch(/[\u{0600}-\u{06FF}]/u);
    expect(payload.game_slug).toBe('baby-animal-fa');
    expect(payload.end_state).toBe('completed');
  });

  test('طلایی ۴ جفت با ۷ حرکت: بازده ۵۷ درصد — score_raw ۵۷', () => {
    const payload = core.buildPayload({ moves: 7, levelIndex: 2, ageYears: null });
    expect(payload.score_raw).toBe(core.efficiencyOf(4, 7));
    expect(payload.score_raw).toBe(57);
    expect(payload.metrics).toEqual({ bm_moves: 7, bm_pairs: 4, bm_level: 2, passed: 1 });
    expect(payload.age_years).toBeNull();
  });

  test('قاعدهٔ بازده: حرکت برابر جفت = ۱۰۰ و سقف ۱۰۰؛ نردبان ۳/۴/۶/۸ جفت با پین ۴/۴/۶/۷', () => {
    expect(core.efficiencyOf(3, 3)).toBe(100);
    expect(core.efficiencyOf(8, 40)).toBe(20);
    expect(core.LEVELS.map((l) => l.pairs)).toEqual([3, 4, 6, 8]);
    expect(core.LEVELS.map((l) => l.minAge)).toEqual([4, 4, 6, 7]);
  });

  test('تشخیص‌پذیری: دو فراخوانی با ورودی یکسان خروجی عمیقاً برابر می‌دهد', () => {
    expect(core.buildPayload({ moves: 5, levelIndex: 1, ageYears: 4 }))
      .toEqual(core.buildPayload({ moves: 5, levelIndex: 1, ageYears: 4 }));
  });
});
