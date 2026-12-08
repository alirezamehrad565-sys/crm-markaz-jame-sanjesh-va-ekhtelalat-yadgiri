import { z } from 'zod';

// قرارداد نتیجهٔ arcade — استخراج‌شده از routes.ts در موج اتصال هفت‌بازی (1.27.133) تا گیت
// کمپلکسیتی (سقف فایل ≥۶۰۰LOC) سبز بماند؛ تنها مصرف‌کننده: routes.ts (endpoint POST /api/arcade/:token/results)
// و آزمون‌های سروری از راه HTTP. هر بازی تازه: کلیدها + CompletedMetricKeys + شاخهٔ superRefine + شاخهٔ transform.
// موج ۱.۲۷.۱۴۱: چهار تکراری قدیمی (عددخانه/برج/جفت‌یاب/تنگرام) حذف شدند — شاخه‌ها و کلیدهای‌شان برداشته شد؛
// ردیف‌های قدیمی arcade_results از پایگاه مستقیم خوانده می‌شوند و دیگر از اسکیما عبور نمی‌کنند (صفر مایگریشن).
export const ArcadeResultMetricsSchema = z.object({
  // ترمز (stop-signal-fa) — معنا و دامنهٔ هیچ کلید موجودی عوض نمی‌شود
  ssrt_ms: z.number().int().nullable(),
  ssrt_valid: z.union([z.literal(0), z.literal(1)]),
  stop_rate: z.number().min(0).max(1),
  go_count: z.number().int().min(0),
  stop_count: z.number().int().min(0),
  final_ssd_ms: z.number().int().min(50).max(1000),
  median_go_rt_ms: z.number().int().nullable(),
  // مشترک با همان معنای موجود
  stars: z.number().int().min(0).max(3),
  passed: z.union([z.literal(0), z.literal(1)]),
  // چراغ واکنش (alertness-fa) — فقط کلیدهای افزودهٔ تازهٔ این چرخه
  srt_median_ms: z.number().int().min(80).max(3000).nullable(),
  srt_fastest_ms: z.number().int().min(20).max(3000).nullable(),
  srt_omissions: z.number().int().min(0).max(500),
  srt_trials: z.number().int().min(1).max(500),
  srt_omission_rate: z.number().min(0).max(1),
  // دنبال‌رو (pursuit-rotor-fa) — فقط کلیدهای افزودهٔ تازهٔ این چرخه
  pr_on_target_mean: z.number().min(0).max(100),
  pr_on_target_round1: z.number().min(0).max(100),
  pr_on_target_round2: z.number().min(0).max(100),
  // حافظهٔ مکان (spatial-nback-fa) — فقط کلیدهای افزودهٔ تازهٔ این چرخه
  nb_n_level: z.number().int().min(1).max(2),
  nb_scored: z.number().int().min(1).max(200),
  nb_correct: z.number().int().min(0).max(200),
  nb_hits: z.number().int().min(0).max(200),
  nb_misses: z.number().int().min(0).max(200),
  nb_false_alarms: z.number().int().min(0).max(200),
  nb_accuracy: z.number().min(0).max(1),
  // مسیر پیوند (trail-fa) — فقط کلیدهای افزودهٔ تازهٔ این چرخه
  tr_wrong_taps: z.number().int().min(0).max(200),
  tr_long_pauses: z.number().int().min(0).max(200),
  tr_steps_total: z.number().int().min(8).max(20),
  // آینه‌های پنهان (pinball-recall-fa، موج ۱.۲۷.۱۴۵) — فقط کلیدهای افزودهٔ تازهٔ این چرخه
  pb_rounds: z.number().int().min(1).max(30),
  pb_hits: z.number().int().min(0).max(30),
  pb_misses: z.number().int().min(0).max(30),
  pb_accuracy: z.number().min(0).max(1),
  pb_score: z.number().int().min(0).max(100000),
  pb_best_size: z.number().int().min(3).max(12),
  pb_best_bumpers: z.number().int().min(2).max(60),
  // قطار افکار (train-of-thoughts-fa، موج ۱.۲۷.۱۴۸ — جریان ۵۰ قطارهٔ منبع) — فقط کلیدهای افزودهٔ تازهٔ این چرخه
  tt_correct: z.number().int().min(0).max(50),
  tt_wrong: z.number().int().min(0).max(50),
  tt_trains: z.number().int().min(1).max(50),
  tt_accuracy: z.number().min(0).max(1),
  tt_score: z.number().int().min(0).max(100000),
  // نگهبان توجه (vigilance-fa) — فقط کلیدهای افزودهٔ تازهٔ این چرخه
  vg_hits: z.number().int().min(0).max(300),
  vg_commissions: z.number().int().min(0).max(300),
  vg_omissions: z.number().int().min(0).max(300),
  vg_nogo: z.number().int().min(0).max(200),
  vg_inhib_rate: z.number().min(0).max(1),
  vg_omission_rate: z.number().min(0).max(1),
  // جدول شولته (schulte-table-fa، موج ۱.۲۷.۱۶۰ — پورت وفادار FreeFocusGames بی‌تایمر) — فقط کلیدهای تازه
  st_wrong_taps: z.number().int().min(0).max(200),
  // شولتهٔ چرخان (rotating-schulte-fa، موج ۱.۲۷.۱۶۰ — سه حلقهٔ چرخان ۶+۱۲+۲۴) — فقط کلیدهای تازه
  rs_wrong_taps: z.number().int().min(0).max(300),
  // موج ۱.۲۷.۱۶۲ — چهار بازی تازهٔ §۸ سند ممیزی (پورت مشاهده‌محور FreeFocusGames)
  bm_moves: z.number().int().min(0).max(200),
  bm_pairs: z.number().int().min(2).max(8),
  bm_level: z.number().int().min(1).max(4),
  ft_hits: z.number().int().min(0).max(60),
  ft_wrong: z.number().int().min(0).max(60),
  ft_missed: z.number().int().min(0).max(60),
  ft_rounds: z.number().int().min(1).max(3),
  ft_level: z.number().int().min(1).max(20),
  fg_top_level: z.number().int().min(1).max(9),
  fg_rounds_done: z.number().int().min(1).max(9),
  fg_wrong_taps: z.number().int().min(0).max(100),
  ps_trials: z.number().int().min(1).max(50),
  ps_both_correct: z.number().int().min(0).max(50),
  ps_vehicle_correct: z.number().int().min(0).max(50),
  ps_location_correct: z.number().int().min(0).max(50),
  ps_field_level: z.number().int().min(1).max(3),
  ps_fastest_ms: z.number().int().min(120).max(2200),
  // موج ۱.۲۷.۱۶۳ — دو کاندید میانهٔ §۸ سند ممیزی کتابخانه — فقط کلیدهای تازه
  cb_correct: z.number().int().min(0).max(6),
  cb_rounds: z.number().int().min(1).max(6),
  cb_blocks: z.number().int().min(0).max(200),
  cb_level: z.number().int().min(1).max(6),
  c10_error_ms: z.number().int().min(0).max(60000),
  c10_result_ms: z.number().int().min(0).max(180000),
  c10_mode: z.number().int().min(1).max(2),
  // باشگاه ذهن (موج ۱.۲۷.۱۳۷) — سنجهٔ عمومی مشترک ۴۰ تمرین: خلاصهٔ فارسی + سطح
  sd_detail: z.string().min(1).max(160),
  sd_level: z.number().int().min(1).max(16)
});

export const ArcadeCompletedMetricKeys = [
  'ssrt_ms', 'ssrt_valid', 'stop_rate', 'go_count', 'stop_count',
  'final_ssd_ms', 'median_go_rt_ms', 'stars', 'passed'
] as const;

export const AlertnessCompletedMetricKeys = [
  'srt_median_ms', 'srt_fastest_ms', 'srt_omissions', 'srt_trials', 'srt_omission_rate', 'stars', 'passed'
] as const;

export const PursuitRotorCompletedMetricKeys = [
  'pr_on_target_mean', 'pr_on_target_round1', 'pr_on_target_round2', 'stars', 'passed'
] as const;

export const SpatialNbackCompletedMetricKeys = [
  'nb_n_level', 'nb_scored', 'nb_correct', 'nb_hits', 'nb_misses', 'nb_false_alarms', 'nb_accuracy', 'passed'
] as const;

export const TrailCompletedMetricKeys = ['tr_wrong_taps', 'tr_long_pauses', 'tr_steps_total', 'stars', 'passed'] as const;

export const PinballRecallCompletedMetricKeys = [
  'pb_rounds', 'pb_hits', 'pb_misses', 'pb_accuracy', 'pb_score', 'pb_best_size', 'pb_best_bumpers'
] as const;

export const TrainOfThoughtsCompletedMetricKeys = [
  'tt_correct', 'tt_wrong', 'tt_trains', 'tt_accuracy', 'tt_score'
] as const;

export const VigilanceCompletedMetricKeys = [
  'vg_hits', 'vg_commissions', 'vg_omissions', 'vg_nogo', 'vg_inhib_rate', 'vg_omission_rate', 'stars', 'passed'
] as const;

export const SchulteTableCompletedMetricKeys = ['st_wrong_taps', 'passed'] as const;

export const RotatingSchulteCompletedMetricKeys = ['rs_wrong_taps', 'passed'] as const;

export const BabyAnimalCompletedMetricKeys = ['bm_moves', 'bm_pairs', 'bm_level', 'passed'] as const;

export const FishTraceCompletedMetricKeys = [
  'ft_hits', 'ft_wrong', 'ft_missed', 'ft_rounds', 'ft_level', 'passed'
] as const;

export const FrogMemoryCompletedMetricKeys = [
  'fg_top_level', 'fg_rounds_done', 'fg_wrong_taps', 'passed'
] as const;

export const PeripheralSpeedCompletedMetricKeys = [
  'ps_trials', 'ps_both_correct', 'ps_vehicle_correct', 'ps_location_correct', 'ps_field_level', 'ps_fastest_ms', 'passed'
] as const;

export const CountingBoxesCompletedMetricKeys = ['cb_correct', 'cb_rounds', 'cb_blocks', 'cb_level'] as const;
export const Challenge10CompletedMetricKeys = ['c10_error_ms', 'c10_result_ms', 'c10_mode'] as const;

export const ArcadeResultReportSchema = z.object({
  schema_version: z.literal(1),
  game_slug: z.string().trim().min(1).max(64),
  level_index: z.number().int().min(1).max(16).nullable(),
  end_state: z.enum(['completed', 'abandoned']),
  score_raw: z.number().int().min(0).max(3_000_000).nullable(),
  age_years: z.number().int().min(3).max(15).nullable(),
  duration_ms: z.number().int().min(0).max(3_600_000),
  // پارشیال تخت تک‌اسکیما؛ حذف کلیدهای بیگانهٔ هر بازی پیش از ذخیره در transform پایین (قرارداد §5-۱۲)
  metrics: ArcadeResultMetricsSchema.partial()
}).superRefine((v, ctx) => {
  if (v.game_slug === 'stop-signal-fa') {
    if (v.score_raw !== null && v.score_raw > 3) {
      ctx.addIssue({ code: 'custom', message: 'امتیاز خام برای ترمز باید ستارهٔ ۰ تا ۳ باشد', path: ['score_raw'] });
    }
    if (v.end_state !== 'completed') return;
    if (v.level_index === null) {
      ctx.addIssue({ code: 'custom', message: 'شمارهٔ مرحله برای پایان موفق اجباری است', path: ['level_index'] });
    }
    for (const key of ArcadeCompletedMetricKeys) {
      if (v.metrics[key] === undefined) {
        ctx.addIssue({ code: 'custom', message: `سنجهٔ ${key} برای پایان موفق اجباری است`, path: ['metrics', key] });
      }
    }
    return;
  }
  if (v.game_slug === 'alertness-fa') {
    if (v.score_raw !== null && v.score_raw > 3) {
      ctx.addIssue({ code: 'custom', message: 'امتیاز خام چراغ واکنش باید ستارهٔ ۰ تا ۳ باشد', path: ['score_raw'] });
    }
    if (v.level_index !== null && v.level_index > 6) {
      ctx.addIssue({ code: 'custom', message: 'شمارهٔ مرحلهٔ چراغ واکنش باید ۱ تا ۶ باشد', path: ['level_index'] });
    }
    if (v.end_state !== 'completed') return;
    if (v.level_index === null) {
      ctx.addIssue({ code: 'custom', message: 'شمارهٔ مرحله برای پایان موفق اجباری است', path: ['level_index'] });
    }
    for (const key of AlertnessCompletedMetricKeys) {
      if (v.metrics[key] === undefined) {
        ctx.addIssue({ code: 'custom', message: `سنجهٔ ${key} برای پایان موفق اجباری است`, path: ['metrics', key] });
      }
    }
    return;
  }
  if (v.game_slug === 'pursuit-rotor-fa') {
    if (v.score_raw !== null && v.score_raw > 100) {
      ctx.addIssue({ code: 'custom', message: 'امتیاز خام دنبال‌رو باید ۰ تا ۱۰۰ باشد', path: ['score_raw'] });
    }
    if (v.level_index !== null && v.level_index > 5) {
      ctx.addIssue({ code: 'custom', message: 'شمارهٔ مرحلهٔ دنبال‌رو باید ۱ تا ۵ باشد', path: ['level_index'] });
    }
    if (v.end_state !== 'completed') return;
    if (v.level_index === null) {
      ctx.addIssue({ code: 'custom', message: 'شمارهٔ مرحله برای پایان موفق اجباری است', path: ['level_index'] });
    }
    for (const key of PursuitRotorCompletedMetricKeys) {
      if (v.metrics[key] === undefined) {
        ctx.addIssue({ code: 'custom', message: `سنجهٔ ${key} برای پایان موفق اجباری است`, path: ['metrics', key] });
      }
    }
    return;
  }
  if (v.game_slug === 'spatial-nback-fa') {
    if (v.score_raw !== null && v.score_raw > 200) {
      ctx.addIssue({ code: 'custom', message: 'امتیاز خام حافظهٔ مکان باید ۰ تا ۲۰۰ باشد', path: ['score_raw'] });
    }
    if (v.level_index !== null && v.level_index > 6) {
      ctx.addIssue({ code: 'custom', message: 'شمارهٔ مرحلهٔ حافظهٔ مکان باید ۱ تا ۶ باشد', path: ['level_index'] });
    }
    if (v.end_state !== 'completed') return;
    if (v.level_index === null) {
      ctx.addIssue({ code: 'custom', message: 'شمارهٔ مرحله برای پایان موفق اجباری است', path: ['level_index'] });
    }
    for (const key of SpatialNbackCompletedMetricKeys) {
      if (v.metrics[key] === undefined) {
        ctx.addIssue({ code: 'custom', message: `سنجهٔ ${key} برای پایان موفق اجباری است`, path: ['metrics', key] });
      }
    }
    return;
  }
  if (v.game_slug === 'trail-fa') {
    if (v.score_raw !== null && v.score_raw > 3) {
      ctx.addIssue({ code: 'custom', message: 'امتیاز خام مسیر پیوند باید ستارهٔ ۰ تا ۳ باشد', path: ['score_raw'] });
    }
    if (v.level_index !== null && v.level_index > 5) {
      ctx.addIssue({ code: 'custom', message: 'شمارهٔ مرحلهٔ مسیر پیوند باید ۱ تا ۵ باشد', path: ['level_index'] });
    }
    if (v.end_state !== 'completed') return;
    if (v.level_index === null) {
      ctx.addIssue({ code: 'custom', message: 'شمارهٔ مرحله برای پایان موفق اجباری است', path: ['level_index'] });
    }
    for (const key of TrailCompletedMetricKeys) {
      if (v.metrics[key] === undefined) {
        ctx.addIssue({ code: 'custom', message: `سنجهٔ ${key} برای پایان موفق اجباری است`, path: ['metrics', key] });
      }
    }
    return;
  }
  if (v.game_slug === 'pinball-recall-fa') {
    if (v.score_raw !== null && v.score_raw > 100000) {
      ctx.addIssue({ code: 'custom', message: 'امتیاز خام آینه‌های پنهان باید ۰ تا ۱۰۰٬۰۰۰ باشد', path: ['score_raw'] });
    }
    if (v.level_index !== null && v.level_index > 16) {
      ctx.addIssue({ code: 'custom', message: 'شمارهٔ دور آینه‌های پنهان باید ۱ تا ۱۶ باشد', path: ['level_index'] });
    }
    if (v.end_state !== 'completed') return;
    if (v.level_index === null) {
      ctx.addIssue({ code: 'custom', message: 'شمارهٔ دور برای پایان موفق اجباری است', path: ['level_index'] });
    }
    for (const key of PinballRecallCompletedMetricKeys) {
      if (v.metrics[key] === undefined) {
        ctx.addIssue({ code: 'custom', message: `سنجهٔ ${key} برای پایان موفق اجباری است`, path: ['metrics', key] });
      }
    }
    return;
  }
  if (v.game_slug === 'train-of-thoughts-fa') {
    if (v.score_raw !== null && v.score_raw > 100000) {
      ctx.addIssue({ code: 'custom', message: 'امتیاز خام قطار افکار باید ۰ تا ۱۰۰٬۰۰۰ باشد', path: ['score_raw'] });
    }
    if (v.level_index !== null && v.level_index > 16) {
      ctx.addIssue({ code: 'custom', message: 'شمارهٔ دور قطار افکار باید ۱ تا ۱۶ باشد', path: ['level_index'] });
    }
    if (v.end_state !== 'completed') return;
    if (v.level_index === null) {
      ctx.addIssue({ code: 'custom', message: 'شمارهٔ دور برای پایان موفق اجباری است', path: ['level_index'] });
    }
    for (const key of TrainOfThoughtsCompletedMetricKeys) {
      if (v.metrics[key] === undefined) {
        ctx.addIssue({ code: 'custom', message: `سنجهٔ ${key} برای پایان موفق اجباری است`, path: ['metrics', key] });
      }
    }
    return;
  }
  if (v.game_slug === 'vigilance-fa') {
    if (v.score_raw !== null && v.score_raw > 3) {
      ctx.addIssue({ code: 'custom', message: 'امتیاز خام نگهبان توجه باید ستارهٔ ۰ تا ۳ باشد', path: ['score_raw'] });
    }
    if (v.level_index !== null && v.level_index > 6) {
      ctx.addIssue({ code: 'custom', message: 'شمارهٔ مرحلهٔ نگهبان توجه باید ۱ تا ۶ باشد', path: ['level_index'] });
    }
    if (v.end_state !== 'completed') return;
    if (v.level_index === null) {
      ctx.addIssue({ code: 'custom', message: 'شمارهٔ مرحله برای پایان موفق اجباری است', path: ['level_index'] });
    }
    for (const key of VigilanceCompletedMetricKeys) {
      if (v.metrics[key] === undefined) {
        ctx.addIssue({ code: 'custom', message: `سنجهٔ ${key} برای پایان موفق اجباری است`, path: ['metrics', key] });
      }
    }
    return;
  }
  if (v.game_slug === 'schulte-table-fa') {
    // شولتهٔ ساده: score_raw = دقت درصدی (۰ تا ۱۰۰)؛ فقط یک جدول ۵×۵ — level_index همیشه ۱
    if (v.score_raw !== null && v.score_raw > 100) {
      ctx.addIssue({ code: 'custom', message: 'امتیاز خام جدول شولته باید ۰ تا ۱۰۰ باشد', path: ['score_raw'] });
    }
    if (v.level_index !== null && v.level_index !== 1) {
      ctx.addIssue({ code: 'custom', message: 'شمارهٔ مرحلهٔ جدول شولته همیشه ۱ است', path: ['level_index'] });
    }
    if (v.end_state !== 'completed') return;
    if (v.level_index === null) {
      ctx.addIssue({ code: 'custom', message: 'شمارهٔ مرحله برای پایان موفق اجباری است', path: ['level_index'] });
    }
    for (const key of SchulteTableCompletedMetricKeys) {
      if (v.metrics[key] === undefined) {
        ctx.addIssue({ code: 'custom', message: `سنجهٔ ${key} برای پایان موفق اجباری است`, path: ['metrics', key] });
      }
    }
    return;
  }
  if (v.game_slug === 'rotating-schulte-fa') {
    // شولتهٔ چرخان: score_raw = دقت درصدی (۰ تا ۱۰۰)؛ یک تختهٔ ۴۲خانه — level_index همیشه ۱
    if (v.score_raw !== null && v.score_raw > 100) {
      ctx.addIssue({ code: 'custom', message: 'امتیاز خام شولتهٔ چرخان باید ۰ تا ۱۰۰ باشد', path: ['score_raw'] });
    }
    if (v.level_index !== null && v.level_index !== 1) {
      ctx.addIssue({ code: 'custom', message: 'شمارهٔ مرحلهٔ شولتهٔ چرخان همیشه ۱ است', path: ['level_index'] });
    }
    if (v.end_state !== 'completed') return;
    if (v.level_index === null) {
      ctx.addIssue({ code: 'custom', message: 'شمارهٔ مرحله برای پایان موفق اجباری است', path: ['level_index'] });
    }
    for (const key of RotatingSchulteCompletedMetricKeys) {
      if (v.metrics[key] === undefined) {
        ctx.addIssue({ code: 'custom', message: `سنجهٔ ${key} برای پایان موفق اجباری است`, path: ['metrics', key] });
      }
    }
    return;
  }
  if (v.game_slug === 'baby-animal-fa') {
    // جفت‌یابی: score_raw = بازده درصدی (جفت‌ها ÷ حرکت‌ها)؛ level_index = اندازهٔ جدول ۱..۴
    if (v.score_raw !== null && v.score_raw > 100) {
      ctx.addIssue({ code: 'custom', message: 'امتیاز خام جفت‌یابی باید ۰ تا ۱۰۰ باشد', path: ['score_raw'] });
    }
    if (v.level_index !== null && v.level_index > 4) {
      ctx.addIssue({ code: 'custom', message: 'شمارهٔ مرحلهٔ جفت‌یابی باید ۱ تا ۴ باشد', path: ['level_index'] });
    }
    if (v.end_state !== 'completed') return;
    if (v.level_index === null) {
      ctx.addIssue({ code: 'custom', message: 'شمارهٔ مرحله برای پایان موفق اجباری است', path: ['level_index'] });
    }
    for (const key of BabyAnimalCompletedMetricKeys) {
      if (v.metrics[key] === undefined) {
        ctx.addIssue({ code: 'custom', message: `سنجهٔ ${key} برای پایان موفق اجباری است`, path: ['metrics', key] });
      }
    }
    return;
  }
  if (v.game_slug === 'fish-trace-fa') {
    // ردگیری ماهی: score_raw = امتیاز انباشتهٔ سه دور؛ level_index = بالاترین مرحله
    if (v.score_raw !== null && v.score_raw > 100000) {
      ctx.addIssue({ code: 'custom', message: 'امتیاز خام ردگیری ماهی باید حداکثر ۱۰۰٬۰۰۰ باشد', path: ['score_raw'] });
    }
    if (v.level_index !== null && v.level_index > 20) {
      ctx.addIssue({ code: 'custom', message: 'شمارهٔ مرحلهٔ ردگیری ماهی باید ۱ تا ۲۰ باشد', path: ['level_index'] });
    }
    if (v.end_state !== 'completed') return;
    if (v.level_index === null) {
      ctx.addIssue({ code: 'custom', message: 'شمارهٔ مرحله برای پایان موفق اجباری است', path: ['level_index'] });
    }
    for (const key of FishTraceCompletedMetricKeys) {
      if (v.metrics[key] === undefined) {
        ctx.addIssue({ code: 'custom', message: `سنجهٔ ${key} برای پایان موفق اجباری است`, path: ['metrics', key] });
      }
    }
    return;
  }
  if (v.game_slug === 'frog-memory-fa') {
    // پرش قورباغه: score_raw = بالاترین مرحلهٔ ردشده (۱..۹)؛ جلسه با نخستین خطا بسته می‌شود
    if (v.score_raw !== null && v.score_raw > 9) {
      ctx.addIssue({ code: 'custom', message: 'امتیاز خام پرش قورباغه باید ۱ تا ۹ باشد', path: ['score_raw'] });
    }
    if (v.level_index !== null && v.level_index > 9) {
      ctx.addIssue({ code: 'custom', message: 'شمارهٔ مرحلهٔ پرش قورباغه باید ۱ تا ۹ باشد', path: ['level_index'] });
    }
    if (v.end_state !== 'completed') return;
    if (v.level_index === null) {
      ctx.addIssue({ code: 'custom', message: 'شمارهٔ مرحله برای پایان موفق اجباری است', path: ['level_index'] });
    }
    for (const key of FrogMemoryCompletedMetricKeys) {
      if (v.metrics[key] === undefined) {
        ctx.addIssue({ code: 'custom', message: `سنجهٔ ${key} برای پایان موفق اجباری است`, path: ['metrics', key] });
      }
    }
    return;
  }
  if (v.game_slug === 'peripheral-speed-fa') {
    // تصمیم دوگانه: score_raw = درصد موفقیت دوپاسخ؛ level_index = بالاترین میدان بازشده
    if (v.score_raw !== null && v.score_raw > 100) {
      ctx.addIssue({ code: 'custom', message: 'امتیاز خام تصمیم دوگانه باید ۰ تا ۱۰۰ باشد', path: ['score_raw'] });
    }
    if (v.level_index !== null && v.level_index > 3) {
      ctx.addIssue({ code: 'custom', message: 'شمارهٔ مرحلهٔ تصمیم دوگانه باید ۱ تا ۳ باشد', path: ['level_index'] });
    }
    if (v.end_state !== 'completed') return;
    if (v.level_index === null) {
      ctx.addIssue({ code: 'custom', message: 'شمارهٔ مرحله برای پایان موفق اجباری است', path: ['level_index'] });
    }
    for (const key of PeripheralSpeedCompletedMetricKeys) {
      if (v.metrics[key] === undefined) {
        ctx.addIssue({ code: 'custom', message: `سنجهٔ ${key} برای پایان موفق اجباری است`, path: ['metrics', key] });
      }
    }
    return;
  }
  if (v.game_slug === 'counting-boxes-fa') {
    // شمارش مکعب‌ها: score_raw = پاسخ درست از شش سطح (۰ تا ۶)؛ level_index = آخرین سطح
    if (v.score_raw !== null && v.score_raw > 6) {
      ctx.addIssue({ code: 'custom', message: 'امتیاز خام شمارش مکعب‌ها باید ۰ تا ۶ باشد', path: ['score_raw'] });
    }
    if (v.level_index !== null && v.level_index > 6) {
      ctx.addIssue({ code: 'custom', message: 'شمارهٔ مرحلهٔ شمارش مکعب‌ها باید ۱ تا ۶ باشد', path: ['level_index'] });
    }
    if (v.end_state !== 'completed') return;
    if (v.level_index === null) {
      ctx.addIssue({ code: 'custom', message: 'شمارهٔ مرحله برای پایان موفق اجباری است', path: ['level_index'] });
    }
    for (const key of CountingBoxesCompletedMetricKeys) {
      if (v.metrics[key] === undefined) {
        ctx.addIssue({ code: 'custom', message: `سنجهٔ ${key} برای پایان موفق اجباری است`, path: ['metrics', key] });
      }
    }
    return;
  }
  if (v.game_slug === 'challenge-10-seconds-fa') {
    // توقف در ده ثانیه: score_raw = زمان ثبت‌شدهٔ میلی‌ثانیه‌ای؛ level_index همیشه ۱
    if (v.score_raw !== null && v.score_raw > 180000) {
      ctx.addIssue({ code: 'custom', message: 'امتیاز خام توقف در ده ثانیه باید حداکثر ۱۸۰٬۰۰۰ باشد', path: ['score_raw'] });
    }
    if (v.level_index !== null && v.level_index !== 1) {
      ctx.addIssue({ code: 'custom', message: 'شمارهٔ مرحلهٔ توقف در ده ثانیه همیشه ۱ است', path: ['level_index'] });
    }
    if (v.end_state !== 'completed') return;
    if (v.level_index === null) {
      ctx.addIssue({ code: 'custom', message: 'شمارهٔ مرحله برای پایان موفق اجباری است', path: ['level_index'] });
    }
    for (const key of Challenge10CompletedMetricKeys) {
      if (v.metrics[key] === undefined) {
        ctx.addIssue({ code: 'custom', message: `سنجهٔ ${key} برای پایان موفق اجباری است`, path: ['metrics', key] });
      }
    }
    return;
  }
  if (v.game_slug.startsWith('sd-')) {
    // باشگاه ذهن (موج ۱.۲۷.۱۳۷): run همیشه score و detail دارد؛ سطح اختیاری است —
    // قواعد مرحله‌محور ده بازی موجود اعمال نمی‌شود؛ درستیِ اسلاگ با توکن پل کنترل می‌شود (service)
    if (v.end_state !== 'completed') return;
    if (v.score_raw === null) {
      ctx.addIssue({ code: 'custom', message: 'امتیاز خام باشگاه ذهن برای پایان موفق اجباری است', path: ['score_raw'] });
    }
    if (v.metrics.sd_detail === undefined) {
      ctx.addIssue({ code: 'custom', message: 'سنجهٔ sd_detail برای پایان موفق اجباری است', path: ['metrics', 'sd_detail'] });
    }
    return;
  }
  // اسلاگ ناشناخته: قواعد مرحله‌محور اعمال نمی‌شود؛ مرجع درستیِ اسلاگ سرویس است
}).transform((v) => {
  // کلید سنجهٔ بازی دیگر حتی اگر معتبر باشد در parse زنده می‌ماند (پارشیال تخت هر سه دسته را می‌شناسد)؛
  // حذف بازی‌محور پیش از stringify سرویس — قرارداد §2 رأی ۳ و §5-۱۲
  if (v.game_slug.startsWith('sd-')) {
    // سیناپس‌دوجو: فقط کلیدهای sd_* می‌مانند (sd_detail اجباری است و حذف نمی‌شود)
    const out: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(v.metrics)) {
      if (key === 'sd_detail' || key.startsWith('sd_')) out[key] = val;
    }
    return { ...v, metrics: out as typeof v.metrics };
  }
  if (v.game_slug === 'stop-signal-fa') {
    const { srt_median_ms, srt_fastest_ms, srt_omissions, srt_trials, srt_omission_rate,
      pr_on_target_mean, pr_on_target_round1, pr_on_target_round2,
      nb_n_level, nb_scored, nb_correct, nb_hits, nb_misses, nb_false_alarms, nb_accuracy,
      tr_wrong_taps, tr_long_pauses, tr_steps_total,
      vg_hits, vg_commissions, vg_omissions, vg_nogo, vg_inhib_rate, vg_omission_rate, sd_detail, sd_level, ...stopSignalMetrics } = v.metrics;
    return { ...v, metrics: stopSignalMetrics };
  }
  if (v.game_slug === 'alertness-fa') {
    const { ssrt_ms, ssrt_valid, stop_rate, go_count, stop_count, final_ssd_ms, median_go_rt_ms,
      pr_on_target_mean, pr_on_target_round1, pr_on_target_round2,
      nb_n_level, nb_scored, nb_correct, nb_hits, nb_misses, nb_false_alarms, nb_accuracy,
      tr_wrong_taps, tr_long_pauses, tr_steps_total,
      vg_hits, vg_commissions, vg_omissions, vg_nogo, vg_inhib_rate, vg_omission_rate, sd_detail, sd_level, ...alertnessMetrics } = v.metrics;
    return { ...v, metrics: alertnessMetrics };
  }
  if (v.game_slug === 'pursuit-rotor-fa') {
    const { ssrt_ms, ssrt_valid, stop_rate, go_count, stop_count, final_ssd_ms, median_go_rt_ms,
      srt_median_ms, srt_fastest_ms, srt_omissions, srt_trials, srt_omission_rate,
      nb_n_level, nb_scored, nb_correct, nb_hits, nb_misses, nb_false_alarms, nb_accuracy,
      tr_wrong_taps, tr_long_pauses, tr_steps_total,
      vg_hits, vg_commissions, vg_omissions, vg_nogo, vg_inhib_rate, vg_omission_rate, sd_detail, sd_level, ...pursuitRotorMetrics } = v.metrics;
    return { ...v, metrics: pursuitRotorMetrics };
  }
  if (v.game_slug === 'spatial-nback-fa') {
    const { ssrt_ms, ssrt_valid, stop_rate, go_count, stop_count, final_ssd_ms, median_go_rt_ms,
      srt_median_ms, srt_fastest_ms, srt_omissions, srt_trials, srt_omission_rate,
      pr_on_target_mean, pr_on_target_round1, pr_on_target_round2,
      tr_wrong_taps, tr_long_pauses, tr_steps_total,
      vg_hits, vg_commissions, vg_omissions, vg_nogo, vg_inhib_rate, vg_omission_rate,
      stars, sd_detail, sd_level, ...spatialNbackMetrics } = v.metrics;
    return { ...v, metrics: spatialNbackMetrics };
  }
  if (v.game_slug === 'trail-fa') {
    const { ssrt_ms, ssrt_valid, stop_rate, go_count, stop_count, final_ssd_ms, median_go_rt_ms,
      srt_median_ms, srt_fastest_ms, srt_omissions, srt_trials, srt_omission_rate,
      pr_on_target_mean, pr_on_target_round1, pr_on_target_round2,
      nb_n_level, nb_scored, nb_correct, nb_hits, nb_misses, nb_false_alarms, nb_accuracy,
      vg_hits, vg_commissions, vg_omissions, vg_nogo, vg_inhib_rate, vg_omission_rate, sd_detail, sd_level, ...trailMetrics } = v.metrics;
    return { ...v, metrics: trailMetrics };
  }
  if (v.game_slug === 'pinball-recall-fa') {
    const { ssrt_ms, ssrt_valid, stop_rate, go_count, stop_count, final_ssd_ms, median_go_rt_ms,
      srt_median_ms, srt_fastest_ms, srt_omissions, srt_trials, srt_omission_rate,
      pr_on_target_mean, pr_on_target_round1, pr_on_target_round2,
      nb_n_level, nb_scored, nb_correct, nb_hits, nb_misses, nb_false_alarms, nb_accuracy,
      tr_wrong_taps, tr_long_pauses, tr_steps_total,
      vg_hits, vg_commissions, vg_omissions, vg_nogo, vg_inhib_rate, vg_omission_rate,
      stars, sd_detail, sd_level, ...pinballRecallMetrics } = v.metrics;
    return { ...v, metrics: pinballRecallMetrics };
  }
  if (v.game_slug === 'train-of-thoughts-fa') {
    const { ssrt_ms, ssrt_valid, stop_rate, go_count, stop_count, final_ssd_ms, median_go_rt_ms,
      srt_median_ms, srt_fastest_ms, srt_omissions, srt_trials, srt_omission_rate,
      pr_on_target_mean, pr_on_target_round1, pr_on_target_round2,
      nb_n_level, nb_scored, nb_correct, nb_hits, nb_misses, nb_false_alarms, nb_accuracy,
      tr_wrong_taps, tr_long_pauses, tr_steps_total,
      pb_rounds, pb_hits, pb_misses, pb_accuracy, pb_score, pb_best_size, pb_best_bumpers,
      vg_hits, vg_commissions, vg_omissions, vg_nogo, vg_inhib_rate, vg_omission_rate,
      stars, sd_detail, sd_level, ...trainOfThoughtsMetrics } = v.metrics;
    // پهن‌کردن نوع به پارشیال کامل — هم‌الگوی شاخهٔ sd-؛ وگرنه اجتماع شاخه‌ها به کوچک‌ترین شکل فرومی‌کاهد
    return { ...v, metrics: trainOfThoughtsMetrics as typeof v.metrics };
  }
  if (v.game_slug === 'vigilance-fa') {
    const { ssrt_ms, ssrt_valid, stop_rate, go_count, stop_count, final_ssd_ms, median_go_rt_ms,
      srt_median_ms, srt_fastest_ms, srt_omissions, srt_trials, srt_omission_rate,
      pr_on_target_mean, pr_on_target_round1, pr_on_target_round2,
      nb_n_level, nb_scored, nb_correct, nb_hits, nb_misses, nb_false_alarms, nb_accuracy,
      tr_wrong_taps, tr_long_pauses, tr_steps_total, sd_detail, sd_level, ...vigilanceMetrics } = v.metrics;
    return { ...v, metrics: vigilanceMetrics };
  }
  if (v.game_slug === 'schulte-table-fa') {
    const { ssrt_ms, ssrt_valid, stop_rate, go_count, stop_count, final_ssd_ms, median_go_rt_ms,
      srt_median_ms, srt_fastest_ms, srt_omissions, srt_trials, srt_omission_rate,
      pr_on_target_mean, pr_on_target_round1, pr_on_target_round2,
      nb_n_level, nb_scored, nb_correct, nb_hits, nb_misses, nb_false_alarms, nb_accuracy,
      tr_wrong_taps, tr_long_pauses, tr_steps_total,
      pb_rounds, pb_hits, pb_misses, pb_accuracy, pb_score, pb_best_size, pb_best_bumpers,
      tt_correct, tt_wrong, tt_trains, tt_accuracy, tt_score,
      vg_hits, vg_commissions, vg_omissions, vg_nogo, vg_inhib_rate, vg_omission_rate,
      bm_moves, bm_pairs, bm_level,
      ft_hits, ft_wrong, ft_missed, ft_rounds, ft_level,
      fg_top_level, fg_rounds_done, fg_wrong_taps,
      ps_trials, ps_both_correct, ps_vehicle_correct, ps_location_correct, ps_field_level, ps_fastest_ms,
      rs_wrong_taps, sd_detail, sd_level, ...schulteTableMetrics } = v.metrics;
    return { ...v, metrics: schulteTableMetrics as typeof v.metrics };
  }
  if (v.game_slug === 'rotating-schulte-fa') {
    const { ssrt_ms, ssrt_valid, stop_rate, go_count, stop_count, final_ssd_ms, median_go_rt_ms,
      srt_median_ms, srt_fastest_ms, srt_omissions, srt_trials, srt_omission_rate,
      pr_on_target_mean, pr_on_target_round1, pr_on_target_round2,
      nb_n_level, nb_scored, nb_correct, nb_hits, nb_misses, nb_false_alarms, nb_accuracy,
      tr_wrong_taps, tr_long_pauses, tr_steps_total,
      pb_rounds, pb_hits, pb_misses, pb_accuracy, pb_score, pb_best_size, pb_best_bumpers,
      tt_correct, tt_wrong, tt_trains, tt_accuracy, tt_score,
      vg_hits, vg_commissions, vg_omissions, vg_nogo, vg_inhib_rate, vg_omission_rate,
      bm_moves, bm_pairs, bm_level,
      ft_hits, ft_wrong, ft_missed, ft_rounds, ft_level,
      fg_top_level, fg_rounds_done, fg_wrong_taps,
      ps_trials, ps_both_correct, ps_vehicle_correct, ps_location_correct, ps_field_level, ps_fastest_ms,
      st_wrong_taps, sd_detail, sd_level, ...rotatingSchulteMetrics } = v.metrics;
    return { ...v, metrics: rotatingSchulteMetrics as typeof v.metrics };
  }
  if (v.game_slug === 'baby-animal-fa') {
    const { ssrt_ms, ssrt_valid, stop_rate, go_count, stop_count, final_ssd_ms, median_go_rt_ms,
      srt_median_ms, srt_fastest_ms, srt_omissions, srt_trials, srt_omission_rate,
      pr_on_target_mean, pr_on_target_round1, pr_on_target_round2,
      nb_n_level, nb_scored, nb_correct, nb_hits, nb_misses, nb_false_alarms, nb_accuracy,
      tr_wrong_taps, tr_long_pauses, tr_steps_total,
      pb_rounds, pb_hits, pb_misses, pb_accuracy, pb_score, pb_best_size, pb_best_bumpers,
      tt_correct, tt_wrong, tt_trains, tt_accuracy, tt_score,
      vg_hits, vg_commissions, vg_omissions, vg_nogo, vg_inhib_rate, vg_omission_rate,
      st_wrong_taps, rs_wrong_taps,
      ft_hits, ft_wrong, ft_missed, ft_rounds, ft_level,
      fg_top_level, fg_rounds_done, fg_wrong_taps,
      ps_trials, ps_both_correct, ps_vehicle_correct, ps_location_correct, ps_field_level, ps_fastest_ms,
      sd_detail, sd_level, ...babyAnimalMetrics } = v.metrics;
    return { ...v, metrics: babyAnimalMetrics as typeof v.metrics };
  }
  if (v.game_slug === 'fish-trace-fa') {
    const { ssrt_ms, ssrt_valid, stop_rate, go_count, stop_count, final_ssd_ms, median_go_rt_ms,
      srt_median_ms, srt_fastest_ms, srt_omissions, srt_trials, srt_omission_rate,
      pr_on_target_mean, pr_on_target_round1, pr_on_target_round2,
      nb_n_level, nb_scored, nb_correct, nb_hits, nb_misses, nb_false_alarms, nb_accuracy,
      tr_wrong_taps, tr_long_pauses, tr_steps_total,
      pb_rounds, pb_hits, pb_misses, pb_accuracy, pb_score, pb_best_size, pb_best_bumpers,
      tt_correct, tt_wrong, tt_trains, tt_accuracy, tt_score,
      vg_hits, vg_commissions, vg_omissions, vg_nogo, vg_inhib_rate, vg_omission_rate,
      st_wrong_taps, rs_wrong_taps,
      bm_moves, bm_pairs, bm_level,
      fg_top_level, fg_rounds_done, fg_wrong_taps,
      ps_trials, ps_both_correct, ps_vehicle_correct, ps_location_correct, ps_field_level, ps_fastest_ms,
      sd_detail, sd_level, ...fishTraceMetrics } = v.metrics;
    return { ...v, metrics: fishTraceMetrics as typeof v.metrics };
  }
  if (v.game_slug === 'frog-memory-fa') {
    const { ssrt_ms, ssrt_valid, stop_rate, go_count, stop_count, final_ssd_ms, median_go_rt_ms,
      srt_median_ms, srt_fastest_ms, srt_omissions, srt_trials, srt_omission_rate,
      pr_on_target_mean, pr_on_target_round1, pr_on_target_round2,
      nb_n_level, nb_scored, nb_correct, nb_hits, nb_misses, nb_false_alarms, nb_accuracy,
      tr_wrong_taps, tr_long_pauses, tr_steps_total,
      pb_rounds, pb_hits, pb_misses, pb_accuracy, pb_score, pb_best_size, pb_best_bumpers,
      tt_correct, tt_wrong, tt_trains, tt_accuracy, tt_score,
      vg_hits, vg_commissions, vg_omissions, vg_nogo, vg_inhib_rate, vg_omission_rate,
      st_wrong_taps, rs_wrong_taps,
      bm_moves, bm_pairs, bm_level,
      ft_hits, ft_wrong, ft_missed, ft_rounds, ft_level,
      ps_trials, ps_both_correct, ps_vehicle_correct, ps_location_correct, ps_field_level, ps_fastest_ms,
      sd_detail, sd_level, ...frogMemoryMetrics } = v.metrics;
    return { ...v, metrics: frogMemoryMetrics as typeof v.metrics };
  }
  if (v.game_slug === 'peripheral-speed-fa') {
    const { ssrt_ms, ssrt_valid, stop_rate, go_count, stop_count, final_ssd_ms, median_go_rt_ms,
      srt_median_ms, srt_fastest_ms, srt_omissions, srt_trials, srt_omission_rate,
      pr_on_target_mean, pr_on_target_round1, pr_on_target_round2,
      nb_n_level, nb_scored, nb_correct, nb_hits, nb_misses, nb_false_alarms, nb_accuracy,
      tr_wrong_taps, tr_long_pauses, tr_steps_total,
      pb_rounds, pb_hits, pb_misses, pb_accuracy, pb_score, pb_best_size, pb_best_bumpers,
      tt_correct, tt_wrong, tt_trains, tt_accuracy, tt_score,
      vg_hits, vg_commissions, vg_omissions, vg_nogo, vg_inhib_rate, vg_omission_rate,
      st_wrong_taps, rs_wrong_taps,
      bm_moves, bm_pairs, bm_level,
      ft_hits, ft_wrong, ft_missed, ft_rounds, ft_level,
      ps_trials, ps_both_correct, ps_vehicle_correct, ps_location_correct, ps_field_level, ps_fastest_ms,
      cb_correct, cb_rounds, cb_blocks, cb_level,
      c10_error_ms, c10_result_ms, c10_mode,
      sd_detail, sd_level, ...peripheralSpeedMetrics } = v.metrics;
    return { ...v, metrics: peripheralSpeedMetrics as typeof v.metrics };
  }
  if (v.game_slug === 'counting-boxes-fa') {
    const { ssrt_ms, ssrt_valid, stop_rate, go_count, stop_count, final_ssd_ms, median_go_rt_ms,
      srt_median_ms, srt_fastest_ms, srt_omissions, srt_trials, srt_omission_rate,
      pr_on_target_mean, pr_on_target_round1, pr_on_target_round2,
      nb_n_level, nb_scored, nb_correct, nb_hits, nb_misses, nb_false_alarms, nb_accuracy,
      tr_wrong_taps, tr_long_pauses, tr_steps_total,
      pb_rounds, pb_hits, pb_misses, pb_accuracy, pb_score, pb_best_size, pb_best_bumpers,
      tt_correct, tt_wrong, tt_trains, tt_accuracy, tt_score,
      vg_hits, vg_commissions, vg_omissions, vg_nogo, vg_inhib_rate, vg_omission_rate,
      st_wrong_taps, rs_wrong_taps,
      bm_moves, bm_pairs, bm_level,
      ft_hits, ft_wrong, ft_missed, ft_rounds, ft_level,
      fg_top_level, fg_rounds_done, fg_wrong_taps,
      ps_trials, ps_both_correct, ps_vehicle_correct, ps_location_correct, ps_field_level, ps_fastest_ms,
      c10_error_ms, c10_result_ms, c10_mode,
      sd_detail, sd_level, ...countingBoxesMetrics } = v.metrics;
    return { ...v, metrics: countingBoxesMetrics as typeof v.metrics };
  }
  if (v.game_slug === 'challenge-10-seconds-fa') {
    const { ssrt_ms, ssrt_valid, stop_rate, go_count, stop_count, final_ssd_ms, median_go_rt_ms,
      srt_median_ms, srt_fastest_ms, srt_omissions, srt_trials, srt_omission_rate,
      pr_on_target_mean, pr_on_target_round1, pr_on_target_round2,
      nb_n_level, nb_scored, nb_correct, nb_hits, nb_misses, nb_false_alarms, nb_accuracy,
      tr_wrong_taps, tr_long_pauses, tr_steps_total,
      pb_rounds, pb_hits, pb_misses, pb_accuracy, pb_score, pb_best_size, pb_best_bumpers,
      tt_correct, tt_wrong, tt_trains, tt_accuracy, tt_score,
      vg_hits, vg_commissions, vg_omissions, vg_nogo, vg_inhib_rate, vg_omission_rate,
      st_wrong_taps, rs_wrong_taps,
      bm_moves, bm_pairs, bm_level,
      ft_hits, ft_wrong, ft_missed, ft_rounds, ft_level,
      fg_top_level, fg_rounds_done, fg_wrong_taps,
      ps_trials, ps_both_correct, ps_vehicle_correct, ps_location_correct, ps_field_level, ps_fastest_ms,
      cb_correct, cb_rounds, cb_blocks, cb_level,
      sd_detail, sd_level, ...challenge10Metrics } = v.metrics;
    return { ...v, metrics: challenge10Metrics as typeof v.metrics };
  }
  return v;
});
