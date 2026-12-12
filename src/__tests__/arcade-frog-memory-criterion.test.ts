import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, test, expect } from 'vitest';

const ROOT = join(__dirname, '../..');
const js = readFileSync(join(ROOT, 'public/arcade/frog-memory-fa/js/frog-memory.js'), 'utf8');

type Payload = {
  schema_version: number; game_slug: string; level_index: number; end_state: string;
  score_raw: number; age_years: number | null;
  metrics: { fg_top_level: number; fg_rounds_done: number; fg_wrong_taps: number; passed: number };
};
type FrogMemoryCoreApi = {
  ALL_POSITIONS: Array<{ id: number; px: number; py: number }>;
  MAX_LEVEL: number;
  LEVEL_MIN_AGE: number[];
  levelParams: (level: number) => { padCount: number; jumpCount: number; jumpDelay: number };
  generateSequence: (padIds: number[], jumpCount: number) => number[];
  buildPayload: (input: { topLevel: number; roundsDone: number; wrongTaps: number; ageYears: number | null }) => Payload;
};

const loadCore = (): FrogMemoryCoreApi => {
  const box: { module: { exports: unknown } } = { module: { exports: {} } };
  new Function('module', 'window', 'document', js)(box.module, undefined, undefined);
  const core = box.module.exports as FrogMemoryCoreApi;
  if (typeof core.buildPayload !== 'function') { throw new Error('هسته خالص صادر نشد'); }
  return core;
};

const core = loadCore();

describe('اتصال پرش قورباغه (frog-memory-fa) به پل نتیجه arcade — نردبان عین منبع', () => {
  test('کلیدهای ریشه و metrics دقیقاً قراردادی‌اند — بدون duration_ms و بدون کلید افزوده', () => {
    const payload = core.buildPayload({ topLevel: 4, roundsDone: 4, wrongTaps: 2, ageYears: 6 });
    expect(Object.keys(payload).sort()).toEqual(['age_years', 'end_state', 'game_slug', 'level_index', 'metrics', 'schema_version', 'score_raw']);
    expect(Object.keys(payload.metrics).sort()).toEqual(['fg_rounds_done', 'fg_top_level', 'fg_wrong_taps', 'passed']);
    expect(JSON.stringify(payload)).not.toContain('duration_ms');
    expect(JSON.stringify(payload)).not.toMatch(/[\u{0600}-\u{06FF}]/u);
    expect(payload.game_slug).toBe('frog-memory-fa');
    expect(payload.score_raw).toBe(4);
  });

  test('موج ۱.۲۸.۱۳/۱۷ — ده جای ثابت نیلوفر و نردبان کشیده‌شده: نیلوفر ۴+⌊(ل−۱)/۲⌋ تا ۱۰، پرش ۱+ل تا ۱۴، فاصله ۱۲۰۰×۰٫۹۴^(ل−۱) تا ۵۰۰', () => {
    expect(core.ALL_POSITIONS).toHaveLength(10);
    expect(core.levelParams(1)).toEqual({ padCount: 4, jumpCount: 2, jumpDelay: 1200 });
    expect(core.levelParams(3)).toEqual({ padCount: 5, jumpCount: 4, jumpDelay: Math.round(1200 * 0.94 * 0.94) });
    expect(core.levelParams(20).padCount).toBe(10);
    expect(core.levelParams(20).jumpCount).toBe(14);
    expect(core.levelParams(20).jumpDelay).toBe(500);
    expect(core.MAX_LEVEL).toBe(14);
    /* موج ۱.۲۸.۱۷ — پین سنی باندی رشدی؛ دو پلهٔ پایه پنجم/ششم ۱۱/۱۲ */
    expect(core.LEVEL_MIN_AGE).toEqual([4, 4, 4, 6, 6, 6, 8, 8, 8, 10, 10, 10, 11, 12]);
  });

  test('دنباله: طول پرش+۱، بدون پرش تکراری پیاپی، همه در استخر نیلوفرها؛ گذر از مرحله ۳', () => {
    const ids = core.ALL_POSITIONS.map((p) => p.id);
    const seq = core.generateSequence(ids, 5);
    expect(seq).toHaveLength(6);
    for (let i = 1; i < seq.length; i++) {
      expect(seq[i]).not.toBe(seq[i - 1]);
      expect(ids).toContain(seq[i]);
    }
    const pass = core.buildPayload({ topLevel: 3, roundsDone: 3, wrongTaps: 0, ageYears: null });
    expect(pass.metrics.passed).toBe(1);
    const below = core.buildPayload({ topLevel: 2, roundsDone: 2, wrongTaps: 3, ageYears: null });
    expect(below.metrics.passed).toBe(0);
  });

  test('تشخیص‌پذیری: دو فراخوانی با ورودی یکسان خروجی عمیقاً برابر می‌دهد', () => {
    const input = { topLevel: 5, roundsDone: 5, wrongTaps: 1, ageYears: 7 };
    expect(core.buildPayload(input)).toEqual(core.buildPayload(input));
  });
});

describe('موج ۱.۲۷.۱۷۰ — نردبان سرعت دمو و وقفه تب مخفی', () => {
  test('نردبان jumpDelay مرده سورس به ریتم دمو وصل شد: مکث بین پرش‌ها از jumpDelay است، نه ثابت', () => {
    expect(js).toContain('at += durations[j] + params.jumpDelay;');
    expect(js).toContain('sum + d + params.jumpDelay');
    expect(js).not.toContain('PAUSE_BETWEEN');
    expect(js).toMatch(/var INTRO = 1500;\s*\n\s*var START_CUE = 500;/);
  });

  test('وقفه واقعی تب مخفی در دمو: بی‌ثبت لغو و بازپخش همان مرحله با همان توالی', () => {
    expect(js).toContain('document.addEventListener("visibilitychange"');
    expect(js).toContain('session.interruptedDemo');
    expect(js).toContain('runDemo(session.level, session.demoCtx.params, session.demoCtx.pads, session.demoCtx.seq)');
    expect(js).toContain('session.demoCtx = { params: params, pads: pads, seq: seq }');
  });

  test('هندسه قاب کوتاه: بوم ۴/۳ و عرض وابسته به dvh در ارتفاع ≤۴۸۰px', () => {
    const css = readFileSync(join(ROOT, 'public/arcade/frog-memory-fa/style/frog-memory.css'), 'utf8');
    expect(css).toMatch(/@media \(max-height: 480px\) \{[\s\S]*?#fg-svg \{ aspect-ratio: 4 \/ 3; \}/);
    expect(css).toMatch(/\.fg-stage \{ width: min\(92vw, 58dvh\); \}/);
  });
});


/* ---------- موج ۱.۲۸.۱۸ — آغاز سنی: نخستین پلهٔ هم‌سن (فرمان کارفرما: «از نردبان و متناسب سنش بازی رو شروع کنه») ----------
   قاعدهٔ روان‌شناختی: پلهٔ دو سال کوچک‌تر فقط گرم‌کردن است و پلهٔ سه سال کوچک‌تر زیرِ افتخار کودک؛
   بی‌سن = پلهٔ ۱ (قرارداد کهن) و خروجی هرگز از سقف سنی فراتر نمی‌رود.
   در هارنس، سنِ نشستِ هسته null است پس ageCap کامل است و تابع فقط نسبت به آرگومان خودش رفتار می‌کند. */
describe('موج ۱.۲۸.۱۸ — آغاز سنی نردبان پرش قورباغه (entryLevelNum)', () => {
  const entryOf = (core as FrogMemoryCoreApi & { entryLevelNum: (age: number | null | undefined) => number }).entryLevelNum;
  test('قاعدهٔ هم‌سن: نخستین پله با minAge ≥ سن−۲؛ کلامپ به سقف سنی', () => {
    expect(entryOf(null)).toBe(1);
    expect(entryOf(3)).toBe(1);
    expect(entryOf(5)).toBe(1);
    expect(entryOf(6)).toBe(1);
    expect(entryOf(7)).toBe(4);
    expect(entryOf(8)).toBe(4);
    expect(entryOf(9)).toBe(7);
    expect(entryOf(10)).toBe(7);
    expect(entryOf(11)).toBe(10);
    expect(entryOf(12)).toBe(10);
    expect(entryOf(15)).toBe(14);
  });
});
