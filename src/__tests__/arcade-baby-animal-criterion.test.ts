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
  passedOf: (pairs: number, moves: number) => number;
  buildPayload: (input: { moves: number; levelIndex: number; ageYears: number | null }) => Payload;
};

const loadCore = (): BabyAnimalCoreApi => {
  const box: { module: { exports: unknown } } = { module: { exports: {} } };
  new Function('module', 'window', 'document', js)(box.module, undefined, undefined);
  const core = box.module.exports as BabyAnimalCoreApi;
  if (typeof core.buildPayload !== 'function') { throw new Error('هسته خالص صادر نشد'); }
  return core;
};

const core = loadCore();

describe('اتصال جفت‌یابی بچه‌جانوران (baby-animal-fa) به پل نتیجه arcade — هسته خالص', () => {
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

  test('موج ۱.۲۸.۱۶ — قاعده بازده: حرکت برابر جفت = ۱۰۰ و سقف ۱۰۰؛ نردبان ۳/۴/۵/۶/۸/۱۰/۱۲/۱۵ جفت با پین ۴/۴/۵/۶/۷/۸/۹/۱۰', () => {
    expect(core.efficiencyOf(3, 3)).toBe(100);
    expect(core.efficiencyOf(8, 40)).toBe(20);
    expect(core.LEVELS.map((l) => l.pairs)).toEqual([3, 4, 5, 6, 8, 10, 12, 15]);
    expect(core.LEVELS.map((l) => l.minAge)).toEqual([4, 4, 5, 6, 7, 8, 9, 10]);
  });

  test('تشخیص‌پذیری: دو فراخوانی با ورودی یکسان خروجی عمیقاً برابر می‌دهد', () => {
    expect(core.buildPayload({ moves: 5, levelIndex: 1, ageYears: 4 }))
      .toEqual(core.buildPayload({ moves: 5, levelIndex: 1, ageYears: 4 }));
  });
});

describe('موج ۱.۲۷.۱۷۰ — passed معنادار و کنتراست متن گیم‌پلی', () => {
  test('قاعده عبور: حرکت ≤ دو برابر جفت = ۱؛ بیشتر = صفر — طلایی ۷/۴ پابرجا', () => {
    expect(core.passedOf(3, 6)).toBe(1);
    expect(core.passedOf(3, 7)).toBe(0);
    expect(core.passedOf(4, 8)).toBe(1);
    expect(core.passedOf(8, 40)).toBe(0);
    expect(core.buildPayload({ moves: 7, levelIndex: 2, ageYears: null }).metrics.passed).toBe(1);
    expect(core.buildPayload({ moves: 9, levelIndex: 1, ageYears: null }).metrics.passed).toBe(0);
  });

  test('کنتراست: سبز ۹۰۰ متن HUD روی هر دو سر گرادیان ≥ ۴٫۵:۱', () => {
    const lum = (r: number, g: number, b: number) => {
      const f = (c: number) => { const v = c / 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
      return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
    };
    const fg = lum(0x14, 0x53, 0x2d);
    const ratioTo = (hex: string) => {
      const n = parseInt(hex.slice(1), 16);
      const bg = lum((n >> 16) & 255, (n >> 8) & 255, n & 255);
      return (Math.max(bg, fg) + 0.05) / (Math.min(bg, fg) + 0.05);
    };
    expect(ratioTo('#86efac')).toBeGreaterThanOrEqual(4.5);
    expect(ratioTo('#93c5fd')).toBeGreaterThanOrEqual(4.5);
    const css = readFileSync(join(ROOT, 'public/arcade/baby-animal-fa/style/baby-animal.css'), 'utf8');
    expect(css).toMatch(/\.ba-title \{[^}]*color: #14532d/);
    expect(css).toMatch(/\.ba-moves \{[^}]*color: #14532d/);
    expect(css).toMatch(/\.ba-chip \{[^}]*color: #14532d/);
    expect(css).toMatch(/\.ba-difficulty-label \{[^}]*color: #14532d/);
  });
});


/* ---------- موج ۱.۲۸.۱۸ — آغاز سنی: نخستین پلهٔ هم‌سن (فرمان کارفرما: «از نردبان و متناسب سنش بازی رو شروع کنه») ----------
   قاعدهٔ روان‌شناختی: پلهٔ دو سال کوچک‌تر فقط گرم‌کردن است و پلهٔ سه سال کوچک‌تر زیرِ افتخار کودک؛
   بی‌سن = پلهٔ ۱ (قرارداد کهن) و خروجی هرگز از سقف سنی فراتر نمی‌رود.
   در هارنس، سنِ نشستِ هسته null است پس ageCap کامل است و تابع فقط نسبت به آرگومان خودش رفتار می‌کند. */
describe('موج ۱.۲۸.۱۸ — آغاز سنی نردبان جفت‌یابی بچه‌جانوران (entryLevelNum)', () => {
  const entryOf = (core as BabyAnimalCoreApi & { entryLevelNum: (age: number | null | undefined) => number }).entryLevelNum;
  test('قاعدهٔ هم‌سن: نخستین پله با minAge ≥ سن−۲؛ کلامپ به سقف سنی', () => {
    expect(entryOf(null)).toBe(1);
    expect(entryOf(3)).toBe(1);
    expect(entryOf(6)).toBe(1);
    expect(entryOf(7)).toBe(3);
    expect(entryOf(8)).toBe(4);
    expect(entryOf(9)).toBe(5);
    expect(entryOf(10)).toBe(6);
    expect(entryOf(12)).toBe(8);
    expect(entryOf(15)).toBe(8);
  });
});
