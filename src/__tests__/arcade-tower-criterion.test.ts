import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, test, expect } from 'vitest';

const ROOT = join(__dirname, '../..');
const towerJs = readFileSync(join(ROOT, 'public/arcade/tower-fa/js/tower.js'), 'utf8');

type TowerPayloadInput = {
  bandSize: number;
  levelStars: number[];
  runMoves: number[];
  ageYears: number | null;
};

type TowerPayload = {
  schema_version: number;
  game_slug: string;
  level_index: number;
  end_state: string;
  score_raw: number;
  age_years: number | null;
  metrics: {
    moves_total: number;
    perfect_problems: number;
    levels_done: number;
    stars: number;
    passed: number;
  };
};

type TowerCoreApi = {
  LEVELS: Array<{ title: string; cap: number; problems: Array<{ min: number }> }>;
  bandSizeOf: (ageYears: number | null) => number;
  buildPayload: (input: TowerPayloadInput) => TowerPayload;
  problemStars: (moves: number, min: number, cap: number) => number;
  starsOfRun: (levelStars: number[]) => number;
};

const loadCore = (): TowerCoreApi => {
  const box: { module: { exports: unknown } } = { module: { exports: {} } };
  new Function('module', 'window', 'document', towerJs)(box.module, undefined, undefined);
  const core = box.module.exports as TowerCoreApi;
  if (typeof core.buildPayload !== 'function') { throw new Error('TowerCore صادر نشد'); }
  return core;
};

const core = loadCore();

const LEVEL_MINS = core.LEVELS.map((l) => l.problems.map((p) => p.min));

describe('اتصال برج (tower-fa) به پل نتیجهٔ arcade — هستهٔ خالص TowerCore (TESTPLAN F3/F4)', () => {
  test('کلیدهای ریشه و کلیدهای metrics دقیقاً قراردادی‌اند — بدون duration_ms و بدون کلید افزوده', () => {
    const payload = core.buildPayload({ bandSize: 3, levelStars: [3, 3, 3], runMoves: [2, 2, 3, 3, 4, 4], ageYears: null });
    expect(Object.keys(payload).sort()).toEqual(['age_years', 'end_state', 'game_slug', 'level_index', 'metrics', 'schema_version', 'score_raw']);
    expect(Object.keys(payload.metrics).sort()).toEqual(['levels_done', 'moves_total', 'passed', 'perfect_problems', 'stars']);
    expect(JSON.stringify(payload)).not.toContain('duration_ms');
    expect(JSON.stringify(payload)).not.toMatch(/[\u{0600}-\u{06FF}]/u);
    expect(payload.schema_version).toBe(1);
    expect(payload.game_slug).toBe('tower-fa');
    expect(payload.end_state).toBe('completed');
    expect(payload.metrics.passed).toBe(1);
  });

  test('طلایی دور کامل بی‌نقص باند ۶سطحی: level_index ۶ و score_raw ۱۸ و moves_total ۵۴ و perfect ۱۲', () => {
    const payload = core.buildPayload({
      bandSize: 6,
      levelStars: [3, 3, 3, 3, 3, 3],
      runMoves: [2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7],
      ageYears: 8
    });
    expect(payload.level_index).toBe(6);
    expect(payload.score_raw).toBe(18);
    expect(payload.age_years).toBe(8);
    expect(payload.metrics).toEqual({
      moves_total: 54,
      perfect_problems: 12,
      levels_done: 6,
      stars: 3,
      passed: 1
    });
  });

  test('طلایی دور درون‌جلسهٔ باند محافظه‌کار ۳سطحی بدون سن: level_index ۳ و score_raw ۹ و moves_total ۱۸', () => {
    const payload = core.buildPayload({
      bandSize: 3,
      levelStars: [3, 3, 3],
      runMoves: [2, 2, 3, 3, 4, 4],
      ageYears: null
    });
    expect(payload.level_index).toBe(3);
    expect(payload.score_raw).toBe(9);
    expect(payload.age_years).toBeNull();
    expect(payload.metrics).toEqual({
      moves_total: 18,
      perfect_problems: 6,
      levels_done: 3,
      stars: 3,
      passed: 1
    });
  });

  test('دور ناقص: یک سطح با یک حرکت اضافه — ستارهٔ دور ۲ و score_raw جمع ستارهٔ سطوح می‌شود', () => {
    const payload = core.buildPayload({
      bandSize: 3,
      levelStars: [3, 2, 3],
      runMoves: [2, 3, 3, 3, 4, 4],
      ageYears: null
    });
    expect(payload.score_raw).toBe(8);
    expect(payload.metrics.stars).toBe(2);
    expect(payload.metrics.moves_total).toBe(19);
    expect(payload.metrics.perfect_problems).toBe(5);
    expect(payload.metrics.levels_done).toBe(3);
    expect(payload.metrics.passed).toBe(1);
  });

  test('کمینه‌های LEVELS عین TESTPLAN: ۲و۲و۳و۳و۴و۴و۵و۵و۶و۶و۷و۷ — جمع دور کامل ۵۴', () => {
    expect(LEVEL_MINS).toEqual([[2, 2], [3, 3], [4, 4], [5, 5], [6, 6], [7, 7]]);
    const full = LEVEL_MINS.flat().reduce((a, b) => a + b, 0);
    expect(full).toBe(54);
    const band3 = LEVEL_MINS.slice(0, 3).flat().reduce((a, b) => a + b, 0);
    expect(band3).toBe(18);
  });

  test('باند سنی رأی ناظر: سن ناشناخته یا زیر ۷ = سه سطح؛ سن ۷ تا ۱۵ = شش سطح', () => {
    expect(core.bandSizeOf(null)).toBe(3);
    expect(core.bandSizeOf(3)).toBe(3);
    expect(core.bandSizeOf(6)).toBe(3);
    expect(core.bandSizeOf(7)).toBe(6);
    expect(core.bandSizeOf(9)).toBe(6);
    expect(core.bandSizeOf(15)).toBe(6);
  });

  test('قاعدهٔ ستارهٔ مسأله و ستارهٔ دور (کمینهٔ سطوح) پابرجاست', () => {
    expect(core.problemStars(2, 2, 4)).toBe(3);
    expect(core.problemStars(3, 2, 4)).toBe(2);
    expect(core.problemStars(4, 2, 4)).toBe(1);
    expect(core.problemStars(5, 2, 4)).toBe(0);
    expect(core.starsOfRun([3, 2, 3])).toBe(2);
    expect(core.starsOfRun([3, 3, 3])).toBe(3);
    expect(core.starsOfRun([])).toBe(0);
  });
});
