import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, test, expect } from 'vitest';

const ROOT = join(__dirname, '../..');
const tangramJs = readFileSync(join(ROOT, 'public/arcade/tangram-fa/js/tangram.js'), 'utf8');

type TangramPayloadInput = {
  levelsDone: number;
  piecesTotal: number;
  piecesPlaced: number;
  ageYears: number | null;
};

type TangramPayload = {
  schema_version: number;
  game_slug: string;
  level_index: number;
  end_state: string;
  score_raw: number;
  age_years: number | null;
  metrics: {
    tg_levels_done: number;
    tg_pieces_total: number;
    tg_pieces_placed: number;
    passed: number;
  };
};

type TangramLevel = { shape: string; guide: boolean; rotate: boolean };

type TangramShape = {
  fa: string;
  silhouette: number[][];
  placements: Array<{ piece: string; rot: number; mirror: boolean; poly: number[][] }>;
};

type TangramCoreApi = {
  LEVELS: TangramLevel[];
  SHAPES: Record<string, TangramShape>;
  buildPayload: (input: TangramPayloadInput) => TangramPayload;
};

const loadCore = (): TangramCoreApi => {
  const box: { module: { exports: unknown } } = { module: { exports: {} } };
  new Function('module', 'window', 'document', tangramJs)(box.module, undefined, undefined);
  const core = box.module.exports as TangramCoreApi;
  if (typeof core.buildPayload !== 'function') { throw new Error('TangramCore صادر نشد'); }
  return core;
};

const core = loadCore();

const piecesTotalOf = (levelIndex: number): number => core.SHAPES[core.LEVELS[levelIndex].shape].placements.length;

describe('اتصال تنگرام (tangram-fa) به پل نتیجهٔ arcade — هستهٔ خالص TangramCore (قرارداد §۲/§۳)', () => {
  test('کلیدهای ریشه و کلیدهای metrics دقیقاً قراردادی‌اند — بدون duration_ms و بدون stars و بدون کلید افزوده', () => {
    const payload = core.buildPayload({ levelsDone: 6, piecesTotal: 12, piecesPlaced: 12, ageYears: null });
    expect(Object.keys(payload).sort()).toEqual(['age_years', 'end_state', 'game_slug', 'level_index', 'metrics', 'schema_version', 'score_raw']);
    expect(Object.keys(payload.metrics).sort()).toEqual(['passed', 'tg_levels_done', 'tg_pieces_placed', 'tg_pieces_total']);
    expect(Object.keys(payload.metrics)).not.toContain('stars');
    expect(JSON.stringify(payload)).not.toContain('duration_ms');
    expect(JSON.stringify(payload)).not.toContain('"stars"');
    expect(JSON.stringify(payload)).not.toMatch(/[\u{0600}-\u{06FF}]/u);
    expect(payload.schema_version).toBe(1);
    expect(payload.game_slug).toBe('tangram-fa');
    expect(payload.end_state).toBe('completed');
    expect(payload.metrics.passed).toBe(1);
  });

  test('طلایی پایان هر شش سطح: tg_levels_done ۶ و دوازده قطعهٔ جاافتاده — score_raw ۶ و level_index ۶', () => {
    const payload = core.buildPayload({
      levelsDone: core.LEVELS.length,
      piecesTotal: piecesTotalOf(5),
      piecesPlaced: piecesTotalOf(5),
      ageYears: null
    });
    expect(payload).toEqual({
      schema_version: 1,
      game_slug: 'tangram-fa',
      level_index: 6,
      end_state: 'completed',
      score_raw: 6,
      age_years: null,
      metrics: {
        tg_levels_done: 6,
        tg_pieces_total: 12,
        tg_pieces_placed: 12,
        passed: 1
      }
    });
  });

  test('طلایی سطح ۱: خانهٔ چهارقطعه با سن درون‌جلسه — score_raw ۱ و tg_pieces_total ۴ روی مرز پایین دامنه', () => {
    const payload = core.buildPayload({
      levelsDone: 1,
      piecesTotal: piecesTotalOf(0),
      piecesPlaced: piecesTotalOf(0),
      ageYears: 6
    });
    expect(payload).toEqual({
      schema_version: 1,
      game_slug: 'tangram-fa',
      level_index: 1,
      end_state: 'completed',
      score_raw: 1,
      age_years: 6,
      metrics: {
        tg_levels_done: 1,
        tg_pieces_total: 4,
        tg_pieces_placed: 4,
        passed: 1
      }
    });
    expect(payload.metrics.tg_pieces_total).toBeGreaterThanOrEqual(4);
  });

  test('جدول LEVELS و SHAPES: شش سطح با ۴/۴/۸/۸/۱۲/۱۲ قطعه همگی در دامنهٔ ۴ تا ۱۲ اسکیمای routes.ts', () => {
    expect(core.LEVELS.length).toBe(6);
    expect(core.LEVELS.map((l) => l.shape)).toEqual(['square4', 'square4', 'square8', 'square8', 'square12', 'square12']);
    expect(Object.keys(core.SHAPES).sort()).toEqual(['square12', 'square4', 'square8']);
    expect(core.LEVELS.map((_, i) => piecesTotalOf(i))).toEqual([4, 4, 8, 8, 12, 12]);
    for (const count of core.LEVELS.map((_, i) => piecesTotalOf(i))) {
      expect(count).toBeGreaterThanOrEqual(4);
      expect(count).toBeLessThanOrEqual(12);
    }
  });

  test('گذر همیشه ۱ است حتی در دور ناتمام با قطعه‌های ناجاافتاده — بدون کلید stars', () => {
    const payload = core.buildPayload({ levelsDone: 3, piecesTotal: 8, piecesPlaced: 5, ageYears: null });
    expect(payload.metrics.tg_levels_done).toBe(3);
    expect(payload.metrics.tg_pieces_total).toBe(8);
    expect(payload.metrics.tg_pieces_placed).toBe(5);
    expect(payload.metrics.passed).toBe(1);
    expect(payload.score_raw).toBe(3);
    expect(payload.level_index).toBe(3);
    expect(Object.keys(payload.metrics)).not.toContain('stars');
  });

  test('مرزهای دامنهٔ اسکیمای routes.ts روی هر دو طلایی برقرار است', () => {
    const golden = core.buildPayload({ levelsDone: 6, piecesTotal: 12, piecesPlaced: 12, ageYears: 7 });
    expect(golden.metrics.tg_levels_done).toBeGreaterThanOrEqual(1);
    expect(golden.metrics.tg_levels_done).toBeLessThanOrEqual(6);
    expect(golden.metrics.tg_pieces_total).toBeGreaterThanOrEqual(4);
    expect(golden.metrics.tg_pieces_total).toBeLessThanOrEqual(12);
    expect(golden.metrics.tg_pieces_placed).toBeGreaterThanOrEqual(1);
    expect(golden.metrics.tg_pieces_placed).toBeLessThanOrEqual(12);
    expect(golden.metrics.passed).toBe(1);
    expect(golden.score_raw).toBeGreaterThanOrEqual(0);
    expect(golden.score_raw).toBeLessThanOrEqual(6);
    expect(golden.level_index).toBeGreaterThanOrEqual(1);
    expect(golden.level_index).toBeLessThanOrEqual(6);
    expect(golden.age_years).not.toBeNull();
    expect(golden.age_years as number).toBeGreaterThanOrEqual(3);
    expect(golden.age_years as number).toBeLessThanOrEqual(15);
    const noAge = core.buildPayload({ levelsDone: 4, piecesTotal: 8, piecesPlaced: 8, ageYears: null });
    expect(noAge.age_years).toBeNull();
    expect(noAge.score_raw).toBeLessThanOrEqual(6);
  });

  test('تشخیص‌پذیری: دو فراخوانی buildPayload با ورودی یکسان خروجی عمیقاً برابر می‌دهد', () => {
    const input: TangramPayloadInput = { levelsDone: 5, piecesTotal: 12, piecesPlaced: 12, ageYears: 10 };
    expect(core.buildPayload(input)).toEqual(core.buildPayload(input));
    expect(JSON.stringify(core.buildPayload(input))).toBe(JSON.stringify(core.buildPayload(input)));
  });
});
