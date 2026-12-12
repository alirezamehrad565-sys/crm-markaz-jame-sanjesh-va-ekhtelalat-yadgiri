import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, test, expect } from 'vitest';

const ROOT = join(__dirname, '../..');
const js = readFileSync(join(ROOT, 'public/arcade/counting-boxes-fa/js/counting-boxes.js'), 'utf8');

type DetailItem = { l: number; u: number; a: number; ok: boolean; rt: number };
type Payload = {
  schema_version: number; game_slug: string; level_index: number; end_state: string;
  score_raw: number; age_years: number | null;
  metrics: { cb_correct: number; cb_rounds: number; cb_blocks: number; cb_level: number; cb_detail: DetailItem[] };
};
type LevelSpec = { blocks: [number, number]; patterns: string[]; observeMs: [number, number]; flyInChance: number; minAge: number };
type BuiltLevel = {
  levelIndex: number; pattern: string; targetBlocks: number;
  heightMap: number[][]; answer: number; observeMs: number; flyIn: boolean;
};
type CountingBoxesCoreApi = {
  LEVELS_TOTAL: number;
  GRID: number;
  FLY_IN_MS: number;
  LEVELS: LevelSpec[];
  TOWER_CELLS: Array<[number, number]>;
  TOWER_MIN_HEIGHT: number;
  TOWER_MAX_HEIGHT: number;
  SINGLE_PLACE_ATTEMPTS: number;
  patternCells: (pattern: string) => Array<[number, number]>;
  sumHeights: (heightMap: number[][]) => number;
  occludedCells: (towers: Array<{ r: number; c: number }>) => Record<string, boolean>;
  buildLevel: (levelIndex: number, random?: () => number) => BuiltLevel;
  normalizeDigits: (raw: unknown) => number;
  normalizeAge: (value: unknown) => number | null;
  normalizeDetail: (raw: unknown) => DetailItem[];
  buildPayload: (input: { correct: number; rounds: number; blocks: number; levelIndex: number; ageYears: number | null; detail?: unknown }) => Payload;
};

const loadCore = (): CountingBoxesCoreApi => {
  const box: { module: { exports: unknown } } = { module: { exports: {} } };
  new Function('module', 'window', 'document', js)(box.module, undefined, undefined);
  const core = box.module.exports as CountingBoxesCoreApi;
  if (typeof core.buildPayload !== 'function') { throw new Error('هسته خالص صادر نشد'); }
  return core;
};

const core = loadCore();

/* مولد متعین برای آزمون نردبان — LCG ساده با بذر ثابت */
function seededRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

describe('اتصال شمارش مکعب‌ها (counting-boxes-fa) به پل نتیجه arcade — پارامترهای عین منبع', () => {
  test('کلیدهای ریشه و metrics دقیقاً قراردادی‌اند — بدون duration_ms و بدون کلید افزوده', () => {
    const payload = core.buildPayload({ correct: 4, rounds: 6, blocks: 48, levelIndex: 6, ageYears: 7 });
    expect(Object.keys(payload).sort()).toEqual(['age_years', 'end_state', 'game_slug', 'level_index', 'metrics', 'schema_version', 'score_raw']);
    expect(Object.keys(payload.metrics).sort()).toEqual(['cb_blocks', 'cb_correct', 'cb_detail', 'cb_level', 'cb_rounds']);
    expect(JSON.stringify(payload)).not.toContain('duration_ms');
    expect(JSON.stringify(payload)).not.toMatch(/[\u{0600}-\u{06FF}]/u);
    expect(payload.game_slug).toBe('counting-boxes-fa');
    expect(payload.end_state).toBe('completed');
    expect(payload.score_raw).toBe(4);
    expect(payload.metrics).toEqual({ cb_correct: 4, cb_rounds: 6, cb_blocks: 48, cb_level: 6, cb_detail: [] });
    expect(payload.age_years).toBe(7);
    expect(core.buildPayload({ correct: 4, rounds: 6, blocks: 48, levelIndex: 6, ageYears: null }).age_years).toBeNull();
  });

  test('موج ۱۷۲ — سنجه خام دوره‌ای cb_detail: آرایه حداکثر ۱۱ آیتم {l,u,a,ok,rt} عددی/بولی خالص (موج ۱.۲۸.۱۷ سقف با نردبان یازده‌مرحله‌ای)', () => {
    /* فراخوانی بدون detail — آرایه خالی قراردادی */
    expect(core.buildPayload({ correct: 1, rounds: 1, blocks: 3, levelIndex: 1, ageYears: null }).metrics.cb_detail).toEqual([]);
    /* شش دور کامل — قالب و مرزها */
    const six = [
      { level: 1, correct: true, userAnswer: 4, correctAnswer: 4, rt: 1830 },
      { level: 2, correct: false, userAnswer: 7, correctAnswer: 5, rt: 2410 },
      { level: 3, correct: true, userAnswer: 6, correctAnswer: 6, rt: 1990 },
      { level: 4, correct: false, userAnswer: 8, correctAnswer: 9, rt: 2650 },
      { level: 5, correct: false, userAnswer: 6, correctAnswer: 3, rt: 2210 },
      { level: 6, correct: true, userAnswer: 21, correctAnswer: 21, rt: 3120 }
    ];
    const payload = core.buildPayload({ correct: 3, rounds: 6, blocks: 48, levelIndex: 6, ageYears: 7, detail: six });
    expect(payload.metrics.cb_detail).toHaveLength(6);
    expect(payload.metrics.cb_detail[0]).toEqual({ l: 1, u: 4, a: 4, ok: true, rt: 1830 });
    /* جهت خطا از زوج u/a قابل استخراج است: بیش‌شماری 7>5 و کم‌شماری 8<9 */
    expect(payload.metrics.cb_detail[1].u).toBeGreaterThan(payload.metrics.cb_detail[1].a);
    expect(payload.metrics.cb_detail[3].u).toBeLessThan(payload.metrics.cb_detail[3].a);
    /* ورودی آلوده — برش به یازده، دور ریختن آیتم بی‌سطح، بستن مرزها، ok تنها با true */
    const dirty = [
      { level: 12, correct: true, userAnswer: 999, correctAnswer: -5, rt: 1e9 },
      { level: 0.4, correct: 'yes', userAnswer: NaN, correctAnswer: 4, rt: -3 },
      { userAnswer: 2, correctAnswer: 2, rt: 100 },
      'junk',
      null,
      { level: 2, correct: 1, userAnswer: 3.7, correctAnswer: 4.2, rt: 55.6 },
      { level: 3, correct: true, userAnswer: 1, correctAnswer: 1, rt: 1 }
    ] as unknown[];
    const dirtyPayload = core.buildPayload({ correct: 1, rounds: 1, blocks: 9, levelIndex: 1, ageYears: null, detail: dirty });
    expect(dirtyPayload.metrics.cb_detail).toHaveLength(4);
    expect(dirtyPayload.metrics.cb_detail[0]).toEqual({ l: 11, u: 99, a: 0, ok: true, rt: 600000 });
    expect(dirtyPayload.metrics.cb_detail[1]).toEqual({ l: 1, u: 0, a: 4, ok: false, rt: 0 });
    expect(dirtyPayload.metrics.cb_detail[2]).toEqual({ l: 2, u: 4, a: 4, ok: false, rt: 56 });
    expect(dirtyPayload.metrics.cb_detail[3]).toEqual({ l: 3, u: 1, a: 1, ok: true, rt: 1 });
    /* آرایه بلند — سقف یازده (موج ۱.۲۸.۱۷) */
    const long = Array.from({ length: 13 }, (_, i) => ({ level: i + 1, correct: true, userAnswer: 2, correctAnswer: 2, rt: 900 }));
    expect(core.buildPayload({ correct: 1, rounds: 1, blocks: 9, levelIndex: 1, ageYears: null, detail: long }).metrics.cb_detail).toHaveLength(11);
    /* دو پلهٔ قهرمان تازه — levelIndex ۱۰/۱۱ عین خودش می‌ماند (کلمپ ۱۱) */
    expect(core.buildPayload({ correct: 11, rounds: 11, blocks: 99, levelIndex: 11, ageYears: null }).level_index).toBe(11);
    expect(core.buildPayload({ correct: 11, rounds: 11, blocks: 99, levelIndex: 11, ageYears: null }).score_raw).toBe(11);
    /* غیرآرایه — خالی */
    expect(core.buildPayload({ correct: 1, rounds: 1, blocks: 9, levelIndex: 1, ageYears: null, detail: 'x' }).metrics.cb_detail).toEqual([]);
    expect(core.buildPayload({ correct: 1, rounds: 1, blocks: 9, levelIndex: 1, ageYears: null, detail: undefined }).metrics.cb_detail).toEqual([]);
  });

  test('پاسخ = مجموع ارتفاع برج‌ها برای نقشه ارتفاع ثابت؛ نردبان شش سطح عین منبع', () => {
    /* برج سه‌بلندی در مرکز، دو تک‌مکعب و دو بلند در گوشه دیگر — مجموع = ۷ */
    const fixed = [
      [0, 0, 0, 0, 0],
      [0, 0, 0, 1, 0],
      [0, 0, 3, 0, 0],
      [0, 1, 0, 2, 0],
      [0, 0, 0, 0, 0]
    ];
    expect(core.sumHeights(fixed)).toBe(7);
    expect(core.LEVELS_TOTAL).toBe(11);
    expect(core.GRID).toBe(5);
    expect(core.LEVELS.map((l) => l.blocks)).toEqual([[3, 4], [4, 6], [5, 7], [7, 9], [3, 4], [20, 23], [8, 10], [10, 13], [18, 22], [20, 24], [22, 25]]);
    /* موج ۱.۲۷.۱۷۶ — حکم کارفرما «زمانش کمه»: زمان مشاهده بلندتر شد؛ موج ۱.۲۸.۱۵ همان حکم به سه پلهٔ تازهٔ ۱.۲۸.۱۳ هم رسید (۶۰۰–۷۵۰ برای ۱۸–۲۲ مکعب ناممکن بود)؛
       موج ۱.۲۸.۱۷ — دو پلهٔ قهرمان پایه پنجم/ششم با وقت دیدن هم‌فلسفهٔ L6/L9 */
    expect(core.LEVELS.map((l) => l.observeMs)).toEqual([[1200, 1500], [1000, 1300], [900, 1200], [900, 1200], [650, 800], [900, 1100], [900, 1150], [900, 1150], [900, 1100], [850, 1050], [800, 1000]]);
    for (let lv = 1; lv <= 6; lv++) {
      const built = core.buildLevel(lv, seededRng(1000 + lv));
      expect(built.targetBlocks).toBeGreaterThanOrEqual(core.LEVELS[lv - 1].blocks[0]);
      expect(built.targetBlocks).toBeLessThanOrEqual(core.LEVELS[lv - 1].blocks[1]);
      expect(built.observeMs).toBeGreaterThanOrEqual(core.LEVELS[lv - 1].observeMs[0]);
      expect(built.observeMs).toBeLessThanOrEqual(core.LEVELS[lv - 1].observeMs[1]);
      /* پاسخ همیشه مجموع ارتفاع برج‌هاست و با شمار مکعب ارائه‌شده برابر است */
      expect(built.answer).toBe(core.sumHeights(built.heightMap));
      expect(built.answer).toBe(built.targetBlocks);
    }
  });

  test('پارامترهای عین منبع: استخر الگو، قواعد برج و fly-in سه‌ثانیه‌ای', () => {
    expect(core.LEVELS.map((l) => l.patterns)).toEqual([
      ['corner'], ['line', 'tower'], ['cross', 'tower'], ['scattered', 'tower'], ['random_fill'], ['random_fill'], ['scattered'], ['scattered', 'tower'], ['random_fill'], ['random_fill'], ['random_fill']
    ]);
    expect(core.LEVELS.map((l) => l.flyInChance)).toEqual([0, 0.5, 0.5, 0.5, 0, 0, 0.5, 0.75, 0, 0.5, 0]);
    /* موج ۱.۲۸.۱۷ — پین سنی هر پله (تا امروز این بازی بی‌پین بود) */
    expect(core.LEVELS.map((l) => l.minAge)).toEqual([4, 5, 6, 7, 8, 8, 9, 9, 10, 11, 12]);
    expect(core.FLY_IN_MS).toBe(3000);
    /* corner = چهار ربع گوشه ۲×۲ — ردیف و ستون میانی کنار می‌رود */
    const corner = core.patternCells('corner');
    expect(corner).toHaveLength(16);
    expect(corner.every(([r, c]) => r !== 2 && c !== 2)).toBe(true);
    /* line و cross در منبع هم‌بایت‌اند: ردیف میانی ∪ ستون میانی */
    expect(core.patternCells('line')).toHaveLength(9);
    expect(core.patternCells('cross')).toEqual(core.patternCells('line'));
    expect(core.patternCells('scattered')).toHaveLength(25);
    expect(core.patternCells('random_fill')).toHaveLength(25);
    /* قواعد برج: گوشه‌های شبکه، ارتفاع ۲ تا ۳، ده تلاش جای‌گذاری تک‌مکعب */
    expect(core.TOWER_CELLS).toEqual([[0, 0], [0, 4], [4, 0], [4, 4]]);
    expect(core.TOWER_MIN_HEIGHT).toBe(2);
    expect(core.TOWER_MAX_HEIGHT).toBe(3);
    expect(core.SINGLE_PLACE_ATTEMPTS).toBe(10);
    /* در سطح برجی، برج روی خانه گوشه می‌نشیند و تک‌مکعب هرگز پشتِ سرِ برج پنهان نیست */
    for (let k = 0; k < 40; k++) {
      const built = core.buildLevel(2 + (k % 3), seededRng(5000 + k));
      if (built.pattern !== 'tower') { continue; }
      const towers = [] as Array<{ r: number; c: number }>;
      for (let r = 0; r < core.GRID; r++) {
        for (let c = 0; c < core.GRID; c++) {
          if (built.heightMap[r][c] > 1) { towers.push({ r, c }); }
        }
      }
      expect(towers.length).toBeGreaterThanOrEqual(1);
      expect(towers.every((t) => core.TOWER_CELLS.some(([r, c]) => r === t.r && c === t.c))).toBe(true);
      const blocked = core.occludedCells(towers);
      for (let r = 0; r < core.GRID; r++) {
        for (let c = 0; c < core.GRID; c++) {
          if (built.heightMap[r][c] === 1) { expect(blocked[r + ',' + c]).toBeFalsy(); }
        }
      }
    }
  });

  test('تشخیص‌پذیری: دو فراخوانی با ورودی یکسان خروجی عمیقاً برابر می‌دهد — و ورودی دوبیس نرمال می‌شود', () => {
    const input = { correct: 5, rounds: 6, blocks: 52, levelIndex: 6, ageYears: 8, detail: [{ level: 1, correct: true, userAnswer: 4, correctAnswer: 4, rt: 1500 }] };
    expect(core.buildPayload(input)).toEqual(core.buildPayload(input));
    const sameLevel = () => core.buildLevel(3, seededRng(913));
    expect(sameLevel()).toEqual(sameLevel());
    expect(core.normalizeDigits('۷')).toBe(7);
    expect(core.normalizeDigits('12')).toBe(12);
    expect(core.normalizeDigits('۴۲')).toBe(42);
    expect(core.normalizeDigits('٤')).toBe(4);
    expect(core.normalizeDigits('ابc')).toBeNaN();
    expect(core.normalizeDigits('')).toBeNaN();
    expect(core.normalizeAge(6)).toBe(6);
    expect(core.normalizeAge(2)).toBeNull();
    expect(core.normalizeAge(16)).toBeNull();
  });
});
