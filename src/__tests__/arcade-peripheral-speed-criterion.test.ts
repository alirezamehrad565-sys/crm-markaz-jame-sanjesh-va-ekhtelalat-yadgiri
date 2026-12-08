import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, test, expect } from 'vitest';

const ROOT = join(__dirname, '../..');
const js = readFileSync(join(ROOT, 'public/arcade/peripheral-speed-fa/js/peripheral-speed.js'), 'utf8');

type Payload = {
  schema_version: number; game_slug: string; level_index: number; end_state: string;
  score_raw: number; age_years: number | null;
  metrics: { ps_trials: number; ps_both_correct: number; ps_vehicle_correct: number; ps_location_correct: number; ps_field_level: number; ps_fastest_ms: number; passed: number };
};
type PeripheralSpeedCoreApi = {
  TRIALS_TOTAL: number;
  INITIAL_DISPLAY_MS: number;
  FIELD_LEVELS: Record<number, { rx: number; ry: number; distractors: number }>;
  createTrial: (fieldLevel: number) => { vehicle: string; vehicleOptions: string[]; targetPosition: number; distractors: number[]; fieldLevel: number };
  buildPayload: (input: { trials: number; bothCorrect: number; vehicleCorrect: number; locationCorrect: number; fieldLevel: number; fastestMs: number; ageYears: number | null }) => Payload;
};

const loadCore = (): PeripheralSpeedCoreApi => {
  const box: { module: { exports: unknown } } = { module: { exports: {} } };
  new Function('module', 'window', 'document', js)(box.module, undefined, undefined);
  const core = box.module.exports as PeripheralSpeedCoreApi;
  if (typeof core.buildPayload !== 'function') { throw new Error('هستهٔ خالص صادر نشد'); }
  return core;
};

const core = loadCore();

describe('اتصال نگاه مرکز نشانهٔ پیرامون (peripheral-speed-fa) به پل نتیجهٔ arcade — میدان و کران‌های عین منبع', () => {
  test('کلیدهای ریشه و metrics دقیقاً قراردادی‌اند — بدون duration_ms و بدون کلید افزوده', () => {
    const payload = core.buildPayload({ trials: 20, bothCorrect: 15, vehicleCorrect: 18, locationCorrect: 16, fieldLevel: 2, fastestMs: 600, ageYears: 9 });
    expect(Object.keys(payload).sort()).toEqual(['age_years', 'end_state', 'game_slug', 'level_index', 'metrics', 'schema_version', 'score_raw']);
    expect(Object.keys(payload.metrics).sort()).toEqual(['passed', 'ps_both_correct', 'ps_fastest_ms', 'ps_field_level', 'ps_location_correct', 'ps_trials', 'ps_vehicle_correct']);
    expect(JSON.stringify(payload)).not.toContain('duration_ms');
    expect(JSON.stringify(payload)).not.toMatch(/[\u{0600}-\u{06FF}]/u);
    expect(payload.game_slug).toBe('peripheral-speed-fa');
  });

  test('میدان‌های عین منبع: شعاع ۳۱/۲۸ بدون مزاحم، ۳۹/۳۶ با سه، ۴۳/۴۱ با هفت — بیست آزمود', () => {
    expect(core.FIELD_LEVELS[1]).toEqual({ rx: 31, ry: 28, distractors: 0 });
    expect(core.FIELD_LEVELS[2]).toEqual({ rx: 39, ry: 36, distractors: 3 });
    expect(core.FIELD_LEVELS[3]).toEqual({ rx: 43, ry: 41, distractors: 7 });
    expect(core.TRIALS_TOTAL).toBe(20);
    expect(core.INITIAL_DISPLAY_MS).toBe(1200);
  });

  test('آزمود: پلاک در یکی از هشت‌جا، مزاحم‌ها بیرون از جای هدف، جفت وسیله از زوج‌های مرحله — گذر هفتاد درصد', () => {
    const trial = core.createTrial(3);
    expect(trial.targetPosition).toBeGreaterThanOrEqual(0);
    expect(trial.targetPosition).toBeLessThanOrEqual(7);
    expect(trial.distractors).toHaveLength(7);
    expect(trial.distractors).not.toContain(trial.targetPosition);
    expect(trial.vehicleOptions).toContain(trial.vehicle);
    const payload = core.buildPayload({ trials: 20, bothCorrect: 14, vehicleCorrect: 17, locationCorrect: 15, fieldLevel: 2, fastestMs: 500, ageYears: null });
    expect(payload.score_raw).toBe(70);
    expect(payload.metrics.passed).toBe(1);
    const weak = core.buildPayload({ trials: 20, bothCorrect: 13, vehicleCorrect: 16, locationCorrect: 14, fieldLevel: 1, fastestMs: 1200, ageYears: null });
    expect(weak.metrics.passed).toBe(0);
    expect(weak.age_years).toBeNull();
  });

  test('تشخیص‌پذیری: دو فراخوانی با ورودی یکسان خروجی عمیقاً برابر می‌دهد', () => {
    const input = { trials: 20, bothCorrect: 10, vehicleCorrect: 12, locationCorrect: 11, fieldLevel: 1, fastestMs: 900, ageYears: 10 };
    expect(core.buildPayload(input)).toEqual(core.buildPayload(input));
  });
});
