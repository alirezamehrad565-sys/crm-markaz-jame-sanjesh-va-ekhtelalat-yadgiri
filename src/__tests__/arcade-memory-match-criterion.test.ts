import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, test, expect } from 'vitest';

const ROOT = join(__dirname, '../..');
const memoryMatchJs = readFileSync(join(ROOT, 'public/arcade/memory-match-fa/js/memory-match.js'), 'utf8');

type MemoryMatchPayloadInput = {
  flips: number;
  pairs: number;
  phase: number;
  levelIndex: number;
  ageYears: number | null;
};

type MemoryMatchPayload = {
  schema_version: number;
  game_slug: string;
  level_index: number;
  end_state: string;
  score_raw: number;
  age_years: number | null;
  metrics: {
    mm_flips: number;
    mm_pairs: number;
    mm_phase: number;
    passed: number;
  };
};

type MemoryMatchLevel = { phase: number; pairs: number; cols: number; title: string };

type MemoryMatchCoreApi = {
  LEVELS: MemoryMatchLevel[];
  buildPayload: (input: MemoryMatchPayloadInput) => MemoryMatchPayload;
};

const loadCore = (): MemoryMatchCoreApi => {
  const box: { module: { exports: unknown } } = { module: { exports: {} } };
  new Function('module', 'window', 'document', memoryMatchJs)(box.module, undefined, undefined);
  const core = box.module.exports as MemoryMatchCoreApi;
  if (typeof core.buildPayload !== 'function') { throw new Error('MemoryMatchCore صادر نشد'); }
  return core;
};

const core = loadCore();

describe('اتصال جفت‌یاب (memory-match-fa) به پل نتیجهٔ arcade — هستهٔ خالص MemoryMatchCore (قرارداد §۲/§۳)', () => {
  test('کلیدهای ریشه و کلیدهای metrics دقیقاً قراردادی‌اند — بدون duration_ms و بدون stars و بدون کلید افزوده', () => {
    const payload = core.buildPayload({ flips: 23, pairs: 8, phase: 3, levelIndex: 6, ageYears: null });
    expect(Object.keys(payload).sort()).toEqual(['age_years', 'end_state', 'game_slug', 'level_index', 'metrics', 'schema_version', 'score_raw']);
    expect(Object.keys(payload.metrics).sort()).toEqual(['mm_flips', 'mm_pairs', 'mm_phase', 'passed']);
    expect(Object.keys(payload.metrics)).not.toContain('stars');
    expect(JSON.stringify(payload)).not.toContain('duration_ms');
    expect(JSON.stringify(payload)).not.toContain('"stars"');
    expect(JSON.stringify(payload)).not.toMatch(/[\u{0600}-\u{06FF}]/u);
    expect(payload.schema_version).toBe(1);
    expect(payload.game_slug).toBe('memory-match-fa');
    expect(payload.end_state).toBe('completed');
    expect(payload.metrics.passed).toBe(1);
  });

  test('طلایی مرحلهٔ ۶ (فقط مرحلهٔ آخر گزارش می‌شود): ۸ جفت فاز ۳ با ۲۳ برگشت — score_raw ۸', () => {
    expect(core.LEVELS.length).toBe(6);
    expect(core.LEVELS[5].pairs).toBe(8);
    expect(core.LEVELS[5].phase).toBe(3);
    const payload = core.buildPayload({
      flips: 23,
      pairs: core.LEVELS[5].pairs,
      phase: core.LEVELS[5].phase,
      levelIndex: 6,
      ageYears: null
    });
    expect(payload).toEqual({
      schema_version: 1,
      game_slug: 'memory-match-fa',
      level_index: 6,
      end_state: 'completed',
      score_raw: 8,
      age_years: null,
      metrics: {
        mm_flips: 23,
        mm_pairs: 8,
        mm_phase: 3,
        passed: 1
      }
    });
  });

  test('طلایی مرحلهٔ ۱: ۶ جفت فاز ۱ با سن درون‌جلسه — score_raw ۶ و age_years ۵', () => {
    expect(core.LEVELS[0].pairs).toBe(6);
    expect(core.LEVELS[0].phase).toBe(1);
    const payload = core.buildPayload({
      flips: 12,
      pairs: core.LEVELS[0].pairs,
      phase: core.LEVELS[0].phase,
      levelIndex: 1,
      ageYears: 5
    });
    expect(payload).toEqual({
      schema_version: 1,
      game_slug: 'memory-match-fa',
      level_index: 1,
      end_state: 'completed',
      score_raw: 6,
      age_years: 5,
      metrics: {
        mm_flips: 12,
        mm_pairs: 6,
        mm_phase: 1,
        passed: 1
      }
    });
  });

  test('جدول LEVELS: شش مرحله با جفت ۶/۸ و فاز ۱ تا ۳ همگی در دامنهٔ اسکیمای routes.ts', () => {
    expect(core.LEVELS.map((l) => l.phase)).toEqual([1, 1, 2, 2, 3, 3]);
    expect(core.LEVELS.map((l) => l.pairs)).toEqual([6, 8, 6, 8, 6, 8]);
    for (const level of core.LEVELS) {
      expect(level.pairs).toBeGreaterThanOrEqual(6);
      expect(level.pairs).toBeLessThanOrEqual(8);
      expect(level.phase).toBeGreaterThanOrEqual(1);
      expect(level.phase).toBeLessThanOrEqual(3);
      expect(level.cols).toBeGreaterThanOrEqual(1);
    }
  });

  test('گذر همیشه ۱ است و کمترین برگشت مجاز ۴ روی مرز پایین دامنه می‌نشیند', () => {
    const minFlips = core.buildPayload({ flips: 4, pairs: 6, phase: 1, levelIndex: 1, ageYears: 7 });
    expect(minFlips.metrics.mm_flips).toBe(4);
    expect(minFlips.metrics.mm_flips).toBeGreaterThanOrEqual(4);
    expect(minFlips.metrics.passed).toBe(1);
    expect(minFlips.score_raw).toBe(6);
    const slow = core.buildPayload({ flips: 400, pairs: 8, phase: 3, levelIndex: 6, ageYears: null });
    expect(slow.metrics.mm_flips).toBe(400);
    expect(slow.metrics.mm_flips).toBeLessThanOrEqual(400);
    expect(slow.metrics.passed).toBe(1);
    expect(slow.score_raw).toBeLessThanOrEqual(8);
    expect(slow.level_index).toBeLessThanOrEqual(6);
  });

  test('مرزهای دامنهٔ اسکیمای routes.ts روی طلایی مرحلهٔ ۶ برقرار است', () => {
    const golden = core.buildPayload({ flips: 23, pairs: 8, phase: 3, levelIndex: 6, ageYears: 9 });
    expect(golden.metrics.mm_flips).toBeGreaterThanOrEqual(4);
    expect(golden.metrics.mm_flips).toBeLessThanOrEqual(400);
    expect(golden.metrics.mm_pairs).toBeGreaterThanOrEqual(6);
    expect(golden.metrics.mm_pairs).toBeLessThanOrEqual(8);
    expect(golden.metrics.mm_phase).toBeGreaterThanOrEqual(1);
    expect(golden.metrics.mm_phase).toBeLessThanOrEqual(3);
    expect(golden.score_raw).toBeGreaterThanOrEqual(0);
    expect(golden.score_raw).toBeLessThanOrEqual(8);
    expect(golden.level_index).toBeGreaterThanOrEqual(1);
    expect(golden.level_index).toBeLessThanOrEqual(6);
    expect(golden.age_years).not.toBeNull();
    expect(golden.age_years as number).toBeGreaterThanOrEqual(3);
    expect(golden.age_years as number).toBeLessThanOrEqual(15);
    const noAge = core.buildPayload({ flips: 10, pairs: 6, phase: 1, levelIndex: 1, ageYears: null });
    expect(noAge.age_years).toBeNull();
  });

  test('تشخیص‌پذیری: دو فراخوانی buildPayload با ورودی یکسان خروجی عمیقاً برابر می‌دهد', () => {
    const input: MemoryMatchPayloadInput = { flips: 17, pairs: 8, phase: 2, levelIndex: 4, ageYears: 12 };
    expect(core.buildPayload(input)).toEqual(core.buildPayload(input));
    expect(JSON.stringify(core.buildPayload(input))).toBe(JSON.stringify(core.buildPayload(input)));
  });
});
