/*
  آزمون موج ۱.۲۷.۱۷۹ — RT نگهبان (W2 دور ۸، قلم ۳)
  قرارداد: سنجه زمانیِ «*_ms» بیرون بازه به‌جای ردِ کل بارنامه arcade، امن نال می‌شود و
  ردپای ctx_rt_flag (یا sd_ctx_rt_flag) می‌گیرد؛ گزارش کامل نشست گم نمی‌شود.
  چهار لایه ادعا:
  ۱) RT در بازه → نگهبان بی‌اثر (صفر مُهر، عین بارنامه اصلی)؛
  ۲) RT بیرون بازه nullable → نال + مُهر، باره کامل می‌پذیرفته می‌شود؛
  ۳) کلید زمانیِ غیر-nullable بیرون بازه (c10) → نگهبان مداخله نمی‌کند و رفتار قبلی
     (ردِ بارنامه) بی‌تغییر می‌ماند — fail-closed پابرجا؛
  ۴) خرابی غیر-بازه‌ای (کلید اجباری غایب) → نگهبان وارد نمی‌شود؛
  ۵) مُهر در شاخه sd فقط با پیشوند sd_ctx_rt_flag زنده می‌ماند (عین قرارداد پیشوند موج ۱۷۷).
*/
import { describe, test, expect } from 'vitest';
import { ArcadeResultReportSchema, sanitizeRtOutliers, stripServerOwnedMetrics, SERVER_OWNED_METRIC_KEYS } from '../domain/games/arcade-schema';

const ALERTNESS_BASE = {
  schema_version: 1,
  game_slug: 'alertness-fa',
  level_index: 1,
  end_state: 'completed',
  score_raw: 2,
  age_years: 8,
  duration_ms: 180000,
  metrics: {
    srt_median_ms: 620,
    srt_fastest_ms: 310,
    srt_omissions: 1,
    srt_trials: 20,
    srt_omission_rate: 0.05,
    /* موج موتور تحلیل — کلید درون‌جلسهٔ تازه، اجباری پایان موفق */
    srt_rounds: [{ median_ms: 640, fastest_ms: 320, count: 10, omissions: 1 }, { median_ms: 600, fastest_ms: 310, count: 10, omissions: 0 }],
    stars: 2,
    passed: 1
  }
};

describe('RT نگهبان — sanitizeRtOutliers', () => {
  test('RT در بازه: نگهبان بی‌اثر است — صفر مُهر، عین پارس مستقیم', () => {
    const out = sanitizeRtOutliers(ALERTNESS_BASE);
    expect(out).not.toBeNull();
    expect(out!.flags).toEqual([]);
    const direct = ArcadeResultReportSchema.parse(ALERTNESS_BASE);
    expect(out!.payload).toEqual(direct);
    expect((out!.payload as { metrics: Record<string, unknown> }).metrics.ctx_rt_flag).toBeUndefined();
  });

  test('median بیرون سقف ۳۰۰۰: امن نال + مُهر srt_median_ms و بارنامه کامل می‌ماند', () => {
    const raw = { ...ALERTNESS_BASE, metrics: { ...ALERTNESS_BASE.metrics, srt_median_ms: 3400 } };
    const out = sanitizeRtOutliers(raw);
    expect(out).not.toBeNull();
    expect(out!.flags).toEqual(['srt_median_ms']);
    const metrics = (out!.payload as { metrics: Record<string, unknown> }).metrics;
    expect(metrics.srt_median_ms).toBeNull();
    expect(metrics.srt_fastest_ms).toBe(310);
  });

  test('fastest زیر کف ۲۰ (شمارش‌محور): امن نال + مُهر srt_fastest_ms', () => {
    const raw = { ...ALERTNESS_BASE, metrics: { ...ALERTNESS_BASE.metrics, srt_fastest_ms: 12 } };
    const out = sanitizeRtOutliers(raw);
    expect(out).not.toBeNull();
    expect(out!.flags).toEqual(['srt_fastest_ms']);
    expect((out!.payload as { metrics: Record<string, unknown> }).metrics.srt_fastest_ms).toBeNull();
  });

  test('دو سنجه بیرون بازه در یک بارنامه: هر دو نال و هر دو مُهر می‌گیرند', () => {
    const raw = {
      ...ALERTNESS_BASE,
      metrics: { ...ALERTNESS_BASE.metrics, srt_median_ms: 5000, srt_fastest_ms: 5 }
    };
    const out = sanitizeRtOutliers(raw);
    expect(out).not.toBeNull();
    expect(out!.flags).toEqual(['srt_median_ms', 'srt_fastest_ms']);
  });

  test('کلید زمانی غیر-nullable بیرون بازه (c10_result_ms): نگهبان مداخله نمی‌کند — fail-closed پابرجا', () => {
    const raw = {
      schema_version: 1,
      game_slug: 'challenge-10-seconds-fa',
      level_index: 1,
      end_state: 'completed',
      score_raw: 12000,
      age_years: 9,
      duration_ms: 45000,
      metrics: { c10_error_ms: 120, c10_result_ms: 900000, c10_mode: 1, stars: 2, passed: 1 }
    };
    const out = sanitizeRtOutliers(raw);
    expect(out).toBeNull();
    expect(() => ArcadeResultReportSchema.parse(raw)).toThrow();
  });

  test('خرابی غیر-بازه‌ای (کلید اجباری غایب): نگهبان وارد نمی‌شود', () => {
    const raw = { ...ALERTNESS_BASE, metrics: { stars: 2, passed: 1 } };
    const out = sanitizeRtOutliers(raw);
    expect(out).toBeNull();
    expect(() => ArcadeResultReportSchema.parse(raw)).toThrow();
  });

  test('مُهر ctx_rt_flag در بازی خودی زنده می‌ماند و sd_ctx_rt_flag در شاخه sd', () => {
    const ours = ArcadeResultReportSchema.parse({
      ...ALERTNESS_BASE,
      metrics: { ...ALERTNESS_BASE.metrics, ctx_rt_flag: 'srt_median_ms' }
    });
    expect((ours.metrics as Record<string, unknown>).ctx_rt_flag).toBe('srt_median_ms');

    const sd = ArcadeResultReportSchema.parse({
      schema_version: 1,
      game_slug: 'sd-span-fa',
      level_index: 3,
      end_state: 'completed',
      score_raw: 120,
      age_years: 8,
      duration_ms: 60000,
      metrics: { sd_detail: '۸ از ۱۰ درست · فراخنای ۷', sd_level: 7, sd_ctx_rt_flag: 'sd_median_rt_ms' }
    });
    const sdMetrics = sd.metrics as Record<string, unknown>;
    expect(sdMetrics.sd_ctx_rt_flag).toBe('sd_median_rt_ms');
    expect(sdMetrics.ctx_rt_flag).toBeUndefined();
  });

  test('نالِ از پیش موجود nullable خطا نمی‌سازد — نگهبان بی‌اثر می‌گذرد', () => {
    const raw = { ...ALERTNESS_BASE, metrics: { ...ALERTNESS_BASE.metrics, srt_median_ms: null } };
    const out = sanitizeRtOutliers(raw);
    expect(out).not.toBeNull();
    expect(out!.flags).toEqual([]);
  });
});

describe('مُهرهای سرور-مالک — stripServerOwnedMetrics (موج ۱.۲۸.۰ ممیزی r10)', () => {
  test('مُهر جعلی کلاینت (ctx_rt_flag/sd_ctx_rt_flag و زمان سروری) پیش از پارس کنار گذاشته می‌شود', () => {
    const raw = {
      ...ALERTNESS_BASE,
      metrics: {
        ...ALERTNESS_BASE.metrics,
        ctx_rt_flag: 'forged-by-client',
        sd_ctx_rt_flag: 'forged-by-client',
        ctx_server_elapsed_ms: 1,
        ctx_timing_ok: true
      }
    };
    stripServerOwnedMetrics(raw);
    const parsed = ArcadeResultReportSchema.parse(raw);
    const metrics = parsed.metrics as Record<string, unknown>;
    expect(metrics.ctx_rt_flag).toBeUndefined();
    expect(metrics.sd_ctx_rt_flag).toBeUndefined();
    expect(metrics.ctx_server_elapsed_ms).toBeUndefined();
    expect(metrics.ctx_timing_ok).toBeUndefined();
    expect(metrics.srt_median_ms).toBe(620);
  });

  test('بارنامه بی‌metrics یا بیگانه — کم‌کار و بی‌آسیب', () => {
    const withoutMetrics: unknown = { schema_version: 1 };
    stripServerOwnedMetrics(withoutMetrics);
    expect((withoutMetrics as { metrics?: unknown }).metrics).toBeUndefined();
    const nullish: unknown = null;
    expect(() => stripServerOwnedMetrics(nullish)).not.toThrow();
  });

  test('فهرست مُهرهای سرور-مالک هر دو کلید نگهبان RT را در بر دارد', () => {
    expect(SERVER_OWNED_METRIC_KEYS).toContain('ctx_rt_flag');
    expect(SERVER_OWNED_METRIC_KEYS).toContain('sd_ctx_rt_flag');
    expect(SERVER_OWNED_METRIC_KEYS).toContain('ctx_server_elapsed_ms');
    expect(SERVER_OWNED_METRIC_KEYS).toContain('sd_ctx_timing_ok');
  });
});
