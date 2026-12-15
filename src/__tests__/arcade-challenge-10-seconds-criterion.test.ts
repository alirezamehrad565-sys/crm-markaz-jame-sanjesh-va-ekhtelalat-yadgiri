import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, test, expect } from 'vitest';

const ROOT = join(__dirname, '../..');
const js = readFileSync(join(ROOT, 'public/arcade/challenge-10-seconds-fa/js/challenge-10-seconds.js'), 'utf8');

type Payload = {
  schema_version: number; game_slug: string; level_index: number; end_state: string;
  score_raw: number; age_years: number | null;
  metrics: { c10_error_ms: number; c10_result_ms: number; c10_mode: number };
};
type Rank = 'perfect' | 'excellent' | 'great' | 'good' | 'normal';
type Challenge10Level = { title: string; targetMs: number; hidden: boolean; minAge: number };

type Challenge10CoreApi = {
  TARGET_MS: number;
  MAX_RESULT_MS: number;
  MAX_ERROR_MS: number;
  MODE_STANDARD: number;
  MODE_HIDDEN: number;
  LEVELS: Challenge10Level[];
  PASS_ERROR_MS: number;
  passMsFor: (levelIndex: number) => number;
  targetOf: (levelIndex: number) => number;
  normalizeAge: (v: unknown) => number | null;
  rankOf: (errorMs: number) => Rank;
  buildPayload: (input: { resultMs: number; mode: number; levelIndex?: number; ageYears: number | null }) => Payload;
};

const loadCore = (): Challenge10CoreApi => {
  const box: { module: { exports: unknown } } = { module: { exports: {} } };
  new Function('module', 'window', 'document', js)(box.module, undefined, undefined);
  const core = box.module.exports as Challenge10CoreApi;
  if (typeof core.buildPayload !== 'function') { throw new Error('هسته خالص صادر نشد'); }
  return core;
};

const core = loadCore();

describe('اتصال توقف در ده ثانیه (challenge-10-seconds-fa) به پل نتیجه arcade — پارامترهای عین منبع', () => {
  test('کلیدهای ریشه و metrics دقیقاً قراردادی‌اند — بدون duration_ms و بدون کلید افزوده', () => {
    const payload = core.buildPayload({ resultMs: 9876, mode: 1, ageYears: 10 });
    expect(Object.keys(payload).sort()).toEqual(['age_years', 'end_state', 'game_slug', 'level_index', 'metrics', 'schema_version', 'score_raw']);
    expect(Object.keys(payload.metrics).sort()).toEqual(['c10_error_ms', 'c10_mode', 'c10_result_ms']);
    expect(JSON.stringify(payload)).not.toContain('duration_ms');
    expect(JSON.stringify(payload)).not.toMatch(/[\u{0600}-\u{06FF}]/u);
    expect(payload.game_slug).toBe('challenge-10-seconds-fa');
    expect(payload.level_index).toBe(1);
    expect(payload.end_state).toBe('completed');
  });

  test('موج ۱.۲۸.۱۳ — طلایی مرحلهٔ ۳ (ده ثانیهٔ استاندارد)؛ score_raw = زمان ثبت‌شده؛ خطا = فاصله از هدف مرحله', () => {
    /* توقف دقیق روی ده ثانیه (هدف مرحلهٔ ۳) — خطا صفر و امتیاز خام همان زمان ثبت‌شده */
    const exact = core.buildPayload({ resultMs: 10000, mode: 1, levelIndex: 3, ageYears: null });
    expect(exact.metrics.c10_error_ms).toBe(0);
    expect(exact.score_raw).toBe(10000);
    expect(exact.metrics.c10_result_ms).toBe(10000);
    expect(exact.metrics.c10_mode).toBe(1);
    expect(exact.level_index).toBe(3);
    expect(exact.age_years).toBeNull();
    /* زود ایستادن در مرحلهٔ ۳: ۹٬۸۷۶ میلی‌ثانیه — خطا ۱۲۴ */
    const early = core.buildPayload({ resultMs: 9876, mode: 1, levelIndex: 3, ageYears: 10 });
    expect(early.metrics.c10_error_ms).toBe(124);
    expect(early.metrics.c10_result_ms).toBe(9876);
    expect(early.metrics.c10_mode).toBe(1);
    expect(early.age_years).toBe(10);
    /* دیر ایستادن: ۱۲٬۳۴۵ میلی‌ثانیه — خطا ۲٬۳۴۵ */
    const late = core.buildPayload({ resultMs: 12345, mode: 1, levelIndex: 3, ageYears: null });
    expect(late.metrics.c10_error_ms).toBe(2345);
    expect(late.score_raw).toBe(12345);
    /* حالت پنهان — قرارداد c10_mode = ۲ */
    const hidden = core.buildPayload({ resultMs: 10000, mode: 2, levelIndex: 4, ageYears: null });
    expect(hidden.metrics.c10_mode).toBe(2);
    /* گیره‌های دامنه: سقف ۱۸۰٬۰۰۰ برای زمان و ۶۰٬۰۰۰ برای خطا */
    expect(core.buildPayload({ resultMs: 190000, mode: 1, levelIndex: 3, ageYears: null }).metrics).toEqual({ c10_error_ms: 60000, c10_result_ms: 180000, c10_mode: 1 });
    expect(core.buildPayload({ resultMs: -5, mode: 3, levelIndex: 3, ageYears: 99 }).metrics).toEqual({ c10_error_ms: 10000, c10_result_ms: 0, c10_mode: 1 });
    expect(core.buildPayload({ resultMs: -5, mode: 3, levelIndex: 3, ageYears: 99 }).age_years).toBeNull();
  });

  test('موج ۱.۲۸.۱۳ — نردبان شش‌مرحله‌ای: هدف هر پله و حالت پنهان سه پلهٔ آخر', () => {
    /* مرحلهٔ ۱ — هدف ۵ ثانیه؛ توقف دقیق خطا صفر */
    const l1 = core.buildPayload({ resultMs: 5000, mode: 1, levelIndex: 1, ageYears: 4 });
    expect(l1.metrics.c10_error_ms).toBe(0);
    expect(l1.level_index).toBe(1);
    /* مرحلهٔ ۵ (موج ۱.۲۸.۱۶) — هدف ۱۲ ثانیهٔ پنهان؛ دیر ایستادن ۵۰۰ میلی‌ثانیه */
    const l5 = core.buildPayload({ resultMs: 12500, mode: 2, levelIndex: 5, ageYears: null });
    expect(l5.metrics.c10_error_ms).toBe(500);
    expect(l5.metrics.c10_mode).toBe(2);
    /* مرحلهٔ ۶ — هدف ۱۵ ثانیهٔ پنهان؛ دیر ایستادن ۵۰۰ میلی‌ثانیه */
    const l6 = core.buildPayload({ resultMs: 15500, mode: 2, levelIndex: 6, ageYears: null });
    expect(l6.metrics.c10_error_ms).toBe(500);
    expect(l6.metrics.c10_mode).toBe(2);
    /* مرحلهٔ ۸ — سقف قهرمان ۲۰ ثانیهٔ پنهان؛ زود ایستادن ۵۰۰ میلی‌ثانیه */
    const l8 = core.buildPayload({ resultMs: 19500, mode: 2, levelIndex: 8, ageYears: null });
    expect(l8.metrics.c10_error_ms).toBe(500);
    expect(l8.metrics.c10_mode).toBe(2);
    /* بی‌مرحله‌ای — پیش‌فرض مرحلهٔ ۱ */
    expect(core.buildPayload({ resultMs: 4800, mode: 1, ageYears: null }).level_index).toBe(1);
    expect(core.buildPayload({ resultMs: 4800, mode: 1, ageYears: null }).metrics.c10_error_ms).toBe(200);
    /* کلیدهای LEVELS و ترتیب هدف‌ها صعودی — موج ۱.۲۸.۱۶ نردبان هشت‌مرحله‌ای؛
       موج ۱.۲۸.۱۷ سقف قهرمان پایه پنجم/ششم: بیست‌ودو و بیست‌وپنج ثانیهٔ پنهان */
    expect(core.LEVELS.map((l) => l.targetMs)).toEqual([5000, 7000, 10000, 10000, 12000, 15000, 18000, 20000, 22000, 25000]);
    expect(core.LEVELS.map((l) => l.hidden)).toEqual([false, false, false, true, true, true, true, true, true, true]);
    expect(core.targetOf(4)).toBe(10000);
    expect(core.targetOf(5)).toBe(12000);
    expect(core.targetOf(7)).toBe(18000);
    expect(core.targetOf(9)).toBe(22000);
    expect(core.targetOf(99)).toBe(25000);
    expect(core.targetOf(0)).toBe(5000);
  });

  test('مرزهای رتبه عین منبع — ۰٫۰۰۰۰۵ / ۰٫۰۱ / ۰٫۰۵ / ۰٫۱ ثانیه', () => {
    /* rankOf خطای میلی‌ثانیه‌ای می‌گیرد و مرزها را بر حسب ثانیه می‌سنجد (عین منبع):
       بی‌نقص < ۰٫۰۰۰۰۵ · پیشه‌رس < ۰٫۰۱ · نزدیک < ۰٫۰۵ · خوب < ۰٫۱ · وگرنه ادامه بده */
    expect(core.rankOf(0)).toBe('perfect');
    expect(core.rankOf(0.04)).toBe('perfect');   // ۰٫۰۰۰۰۴ ثانیه — زیر مرز بی‌نقص
    expect(core.rankOf(0.05)).toBe('excellent'); // دقیقاً ۰٫۰۰۰۰۵ ثانیه — مرز بی‌نقص/پیشه‌رس
    expect(core.rankOf(9)).toBe('excellent');
    expect(core.rankOf(10)).toBe('great');       // دقیقاً ۰٫۰۱ ثانیه — مرز پیشه‌رس/نزدیک
    expect(core.rankOf(40)).toBe('great');
    expect(core.rankOf(49)).toBe('great');
    expect(core.rankOf(50)).toBe('good');        // دقیقاً ۰٫۰۵ ثانیه — مرز نزدیک/خوب
    expect(core.rankOf(99)).toBe('good');
    expect(core.rankOf(100)).toBe('normal');     // دقیقاً ۰٫۱ ثانیه — مرز خوب/ادامه بده
    expect(core.rankOf(91000)).toBe('normal');
    expect(core.rankOf(60000)).toBe('normal');
  });

  test('تشخیص‌پذیری: دو فراخوانی با ورودی یکسان خروجی عمیقاً برابر می‌دهد', () => {
    const input = { resultMs: 10423, mode: 2, ageYears: 12 };
    expect(core.buildPayload(input)).toEqual(core.buildPayload(input));
    expect(core.rankOf(37)).toBe(core.rankOf(37));
  });
});

/* ---------- موج ۱.۲۷.۱۷۴ — F-A2: تب مخفی در شمارش ده‌ثانیه ----------
   پنهان‌شدن برگه وسط شمارش، آن شمارش را بی‌ثبت رها می‌کند: بدون گزارش به پل،
   بدون رتبه، و بازگشت به حالت آغاز — الگوی ترمز ۱۶۹. */
describe('موج ۱۷۴ — تب مخفی چالش ده ثانیه (F-A2)', () => {
  test('شنونده visibilitychange فقط در حالت اجرا شمارش را بی‌ثبت به آغاز می‌برد', () => {
    expect(js).toContain('document.addEventListener("visibilitychange"');
    expect(js).toContain('if (document.hidden && session.state === "running")');
    expect(js).toContain('resetToIdle();');
  });
});


/* ---------- موج ۱.۲۸.۱۸ — آغاز سنی: نخستین پلهٔ هم‌سن (فرمان کارفرما: «از نردبان و متناسب سنش بازی رو شروع کنه») ----------
   قاعدهٔ روان‌شناختی: پلهٔ دو سال کوچک‌تر فقط گرم‌کردن است و پلهٔ سه سال کوچک‌تر زیرِ افتخار کودک؛
   بی‌سن = پلهٔ ۱ (قرارداد کهن) و خروجی هرگز از سقف سنی فراتر نمی‌رود.
   در هارنس، سنِ نشستِ هسته null است پس ageCap کامل است و تابع فقط نسبت به آرگومان خودش رفتار می‌کند. */
describe('موج ۱.۲۸.۱۸ — آغاز سنی نردبان توقف در ده ثانیه (entryLevelNum)', () => {
  const entryOf = (core as Challenge10CoreApi & { entryLevelNum: (age: number | null | undefined) => number }).entryLevelNum;
  test('قاعدهٔ هم‌سن: نخستین پله با minAge ≥ سن−۲؛ کلامپ به سقف سنی', () => {
    expect(entryOf(null)).toBe(1);
    expect(entryOf(3)).toBe(1);
    expect(entryOf(6)).toBe(1);
    expect(entryOf(7)).toBe(3);
    expect(entryOf(8)).toBe(4);
    expect(entryOf(9)).toBe(5);
    expect(entryOf(10)).toBe(6);
    expect(entryOf(11)).toBe(7);
    expect(entryOf(12)).toBe(8);
    expect(entryOf(15)).toBe(10);
  });
});

/* ---------- موج بازخورد خانم زمان‌زاری (۱.۳۰.۹) — آستانهٔ گشایش پله‌به‌پله ----------
   حکم: «هر چقدر هم نزدیک می‌زنی باز هم مرحله بعد باز نمیشه و خیلی سخته». آستانهٔ ±۱۰۰ms کهن
   فقط پله‌های پایانی است؛ پله‌های نخست ±۴۰۰ تا ±۲۵۰ بخشنده‌اند و در انتها به ±۱۵۰ تنگ می‌شوند.
   رتبه‌ها (rankOf) و نردبان LEVELS عین منبع می‌مانند. */
describe('موج بازخورد خانم زمان‌زاری — توقف در ده ثانیه', () => {
  test('نردبان آستانهٔ گشایش: ۴۰۰..۱۵۰؛ بیرون نردبان = قرارداد کهن ۱۰۰', () => {
    expect(core.passMsFor(1)).toBe(400);
    expect(core.passMsFor(2)).toBe(350);
    expect(core.passMsFor(3)).toBe(300);
    expect(core.passMsFor(6)).toBe(250);
    expect(core.passMsFor(8)).toBe(200);
    expect(core.passMsFor(10)).toBe(150);
    expect(core.passMsFor(11)).toBe(150); /* بیرون نردبان کلامپ به آخرین پله */
    expect(core.passMsFor(0)).toBe(400);
    expect(js).toContain('PASS_ERROR_MS_BY_LEVEL = [400, 350, 300, 300, 250, 250, 200, 200, 150, 150]');
  });
  test('ثابت کهن PASS_ERROR_MS برای سازگاری صادر می‌ماند', () => {
    expect(core.PASS_ERROR_MS).toBe(100);
  });
});
