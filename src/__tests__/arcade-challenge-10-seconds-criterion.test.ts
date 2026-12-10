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
type Challenge10CoreApi = {
  TARGET_MS: number;
  MAX_RESULT_MS: number;
  MAX_ERROR_MS: number;
  MODE_STANDARD: number;
  MODE_HIDDEN: number;
  normalizeAge: (v: unknown) => number | null;
  rankOf: (errorMs: number) => Rank;
  buildPayload: (input: { resultMs: number; mode: number; ageYears: number | null }) => Payload;
};

const loadCore = (): Challenge10CoreApi => {
  const box: { module: { exports: unknown } } = { module: { exports: {} } };
  new Function('module', 'window', 'document', js)(box.module, undefined, undefined);
  const core = box.module.exports as Challenge10CoreApi;
  if (typeof core.buildPayload !== 'function') { throw new Error('هستهٔ خالص صادر نشد'); }
  return core;
};

const core = loadCore();

describe('اتصال توقف در ده ثانیه (challenge-10-seconds-fa) به پل نتیجهٔ arcade — پارامترهای عین منبع', () => {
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

  test('طلایی — هدف همیشه ده ثانیه؛ score_raw = زمان ثبت‌شده؛ خطا = فاصلهٔ میلی‌ثانیه‌ای از ده ثانیه', () => {
    /* توقف دقیق روی ده ثانیه — خطا صفر و امتیاز خام همان زمان ثبت‌شده */
    const exact = core.buildPayload({ resultMs: 10000, mode: 1, ageYears: null });
    expect(exact.metrics.c10_error_ms).toBe(0);
    expect(exact.score_raw).toBe(10000);
    expect(exact.metrics.c10_result_ms).toBe(10000);
    expect(exact.metrics.c10_mode).toBe(1);
    expect(exact.age_years).toBeNull();
    /* زود ایستادن: ۹٬۸۷۶ میلی‌ثانیه — خطا ۱۲۴ */
    const early = core.buildPayload({ resultMs: 9876, mode: 1, ageYears: 10 });
    expect(early.metrics.c10_error_ms).toBe(124);
    expect(early.metrics.c10_result_ms).toBe(9876);
    expect(early.metrics.c10_mode).toBe(1);
    expect(early.age_years).toBe(10);
    /* دیر ایستادن: ۱۲٬۳۴۵ میلی‌ثانیه — خطا ۲٬۳۴۵ */
    const late = core.buildPayload({ resultMs: 12345, mode: 1, ageYears: null });
    expect(late.metrics.c10_error_ms).toBe(2345);
    expect(late.score_raw).toBe(12345);
    /* حالت پنهان — قرارداد c10_mode = ۲ */
    const hidden = core.buildPayload({ resultMs: 10000, mode: 2, ageYears: null });
    expect(hidden.metrics.c10_mode).toBe(2);
    /* گیره‌های دامنه: سقف ۱۸۰٬۰۰۰ برای زمان و ۶۰٬۰۰۰ برای خطا */
    expect(core.buildPayload({ resultMs: 190000, mode: 1, ageYears: null }).metrics).toEqual({ c10_error_ms: 60000, c10_result_ms: 180000, c10_mode: 1 });
    expect(core.buildPayload({ resultMs: -5, mode: 3, ageYears: 99 }).metrics).toEqual({ c10_error_ms: 10000, c10_result_ms: 0, c10_mode: 1 });
    expect(core.buildPayload({ resultMs: -5, mode: 3, ageYears: 99 }).age_years).toBeNull();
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
  test('شنوندهٔ visibilitychange فقط در حالت اجرا شمارش را بی‌ثبت به آغاز می‌برد', () => {
    expect(js).toContain('document.addEventListener("visibilitychange"');
    expect(js).toContain('if (document.hidden && session.state === "running")');
    expect(js).toContain('resetToIdle();');
  });
});
