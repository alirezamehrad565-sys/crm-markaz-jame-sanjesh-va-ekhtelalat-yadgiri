import { z } from 'zod';

// قرارداد نتیجهٔ arcade — استخراج‌شده از routes.ts در موج اتصال هفت‌بازی (1.27.133) تا گیت
// کمپلکسیتی (سقف فایل ≥۶۰۰LOC) سبز بماند؛ تنها مصرف‌کننده: routes.ts (endpoint POST /api/arcade/:token/results)
// و آزمون‌های سروری از راه HTTP. هر بازی تازه: کلیدها + CompletedMetricKeys + شاخهٔ superRefine + شاخهٔ transform.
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
  // عددخانه (2048-fa) — فقط کلیدهای افزودهٔ تازه
  best_tile: z.number().int().min(4).max(2048),
  moves_count: z.number().int().min(1).max(100_000),
  // برج (tower-fa) — فقط کلیدهای افزودهٔ تازهٔ این چرخه
  moves_total: z.number().int().min(1).max(10_000),
  perfect_problems: z.number().int().min(0).max(12),
  levels_done: z.number().int().min(1).max(6),
  // چراغ واکنش (alertness-fa) — فقط کلیدهای افزودهٔ تازهٔ این چرخه
  srt_median_ms: z.number().int().min(80).max(3000).nullable(),
  srt_fastest_ms: z.number().int().min(20).max(3000).nullable(),
  srt_omissions: z.number().int().min(0).max(500),
  srt_trials: z.number().int().min(1).max(500),
  srt_omission_rate: z.number().min(0).max(1),
  // جفت‌یاب (memory-match-fa) — فقط کلیدهای افزودهٔ تازهٔ این چرخه
  mm_flips: z.number().int().min(4).max(400),
  mm_pairs: z.number().int().min(6).max(8),
  mm_phase: z.number().int().min(1).max(3),
  // دنبال‌رو (pursuit-rotor-fa) — فقط کلیدهای افزودهٔ تازهٔ این چرخه
  pr_on_target_mean: z.number().min(0).max(100),
  pr_on_target_round1: z.number().min(0).max(100),
  pr_on_target_round2: z.number().min(0).max(100),
  // ن‌پشت فضایی (spatial-nback-fa) — فقط کلیدهای افزودهٔ تازهٔ این چرخه
  nb_n_level: z.number().int().min(1).max(2),
  nb_scored: z.number().int().min(1).max(200),
  nb_correct: z.number().int().min(0).max(200),
  nb_hits: z.number().int().min(0).max(200),
  nb_misses: z.number().int().min(0).max(200),
  nb_false_alarms: z.number().int().min(0).max(200),
  nb_accuracy: z.number().min(0).max(1),
  // تنگرام (tangram-fa) — فقط کلیدهای افزودهٔ تازهٔ این چرخه
  tg_levels_done: z.number().int().min(1).max(6),
  tg_pieces_total: z.number().int().min(4).max(12),
  tg_pieces_placed: z.number().int().min(1).max(12),
  // مسیر پیوند (trail-fa) — فقط کلیدهای افزودهٔ تازهٔ این چرخه
  tr_wrong_taps: z.number().int().min(0).max(200),
  tr_long_pauses: z.number().int().min(0).max(200),
  tr_steps_total: z.number().int().min(8).max(20),
  // نگهبان توجه (vigilance-fa) — فقط کلیدهای افزودهٔ تازهٔ این چرخه
  vg_hits: z.number().int().min(0).max(300),
  vg_commissions: z.number().int().min(0).max(300),
  vg_omissions: z.number().int().min(0).max(300),
  vg_nogo: z.number().int().min(0).max(200),
  vg_inhib_rate: z.number().min(0).max(1),
  vg_omission_rate: z.number().min(0).max(1),
  // سیناپس‌دوجو (موج ۱.۲۷.۱۳۷) — سنجهٔ عمومی مشترک ۴۰ تمرین: خلاصهٔ فارسی خود وندور + سطح
  sd_detail: z.string().min(1).max(160),
  sd_level: z.number().int().min(1).max(16)
});

export const ArcadeCompletedMetricKeys = [
  'ssrt_ms', 'ssrt_valid', 'stop_rate', 'go_count', 'stop_count',
  'final_ssd_ms', 'median_go_rt_ms', 'stars', 'passed'
] as const;

export const AdadkhanehCompletedMetricKeys = ['best_tile', 'moves_count', 'stars', 'passed'] as const;

export const TowerCompletedMetricKeys = ['moves_total', 'perfect_problems', 'levels_done', 'stars', 'passed'] as const;

export const AlertnessCompletedMetricKeys = [
  'srt_median_ms', 'srt_fastest_ms', 'srt_omissions', 'srt_trials', 'srt_omission_rate', 'stars', 'passed'
] as const;

export const MemoryMatchCompletedMetricKeys = ['mm_flips', 'mm_pairs', 'mm_phase', 'passed'] as const;

export const PursuitRotorCompletedMetricKeys = [
  'pr_on_target_mean', 'pr_on_target_round1', 'pr_on_target_round2', 'stars', 'passed'
] as const;

export const SpatialNbackCompletedMetricKeys = [
  'nb_n_level', 'nb_scored', 'nb_correct', 'nb_hits', 'nb_misses', 'nb_false_alarms', 'nb_accuracy', 'passed'
] as const;

export const TangramCompletedMetricKeys = ['tg_levels_done', 'tg_pieces_total', 'tg_pieces_placed', 'passed'] as const;

export const TrailCompletedMetricKeys = ['tr_wrong_taps', 'tr_long_pauses', 'tr_steps_total', 'stars', 'passed'] as const;

export const VigilanceCompletedMetricKeys = [
  'vg_hits', 'vg_commissions', 'vg_omissions', 'vg_nogo', 'vg_inhib_rate', 'vg_omission_rate', 'stars', 'passed'
] as const;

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
  if (v.game_slug === '2048-fa') {
    if (v.level_index !== null && v.level_index > 6) {
      ctx.addIssue({ code: 'custom', message: 'شمارهٔ مرحلهٔ عددخانه باید ۱ تا ۶ باشد', path: ['level_index'] });
    }
    if (v.end_state !== 'completed') return;
    if (v.level_index === null) {
      ctx.addIssue({ code: 'custom', message: 'شمارهٔ مرحله برای پایان موفق اجباری است', path: ['level_index'] });
    }
    for (const key of AdadkhanehCompletedMetricKeys) {
      if (v.metrics[key] === undefined) {
        ctx.addIssue({ code: 'custom', message: `سنجهٔ ${key} برای پایان موفق اجباری است`, path: ['metrics', key] });
      }
    }
    return;
  }
  if (v.game_slug === 'tower-fa') {
    if (v.score_raw !== null && v.score_raw > 18) {
      ctx.addIssue({ code: 'custom', message: 'امتیاز خام برج باید ۰ تا ۱۸ باشد', path: ['score_raw'] });
    }
    if (v.level_index !== null && v.level_index > 6) {
      ctx.addIssue({ code: 'custom', message: 'شمارهٔ مرحلهٔ برج باید ۱ تا ۶ باشد', path: ['level_index'] });
    }
    if (v.end_state !== 'completed') return;
    if (v.level_index === null) {
      ctx.addIssue({ code: 'custom', message: 'شمارهٔ مرحله برای پایان موفق اجباری است', path: ['level_index'] });
    }
    for (const key of TowerCompletedMetricKeys) {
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
  if (v.game_slug === 'memory-match-fa') {
    if (v.score_raw !== null && v.score_raw > 8) {
      ctx.addIssue({ code: 'custom', message: 'امتیاز خام جفت‌یاب باید ۰ تا ۸ باشد', path: ['score_raw'] });
    }
    if (v.level_index !== null && v.level_index > 6) {
      ctx.addIssue({ code: 'custom', message: 'شمارهٔ مرحلهٔ جفت‌یاب باید ۱ تا ۶ باشد', path: ['level_index'] });
    }
    if (v.end_state !== 'completed') return;
    if (v.level_index === null) {
      ctx.addIssue({ code: 'custom', message: 'شمارهٔ مرحله برای پایان موفق اجباری است', path: ['level_index'] });
    }
    for (const key of MemoryMatchCompletedMetricKeys) {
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
      ctx.addIssue({ code: 'custom', message: 'امتیاز خام ن‌پشت فضایی باید ۰ تا ۲۰۰ باشد', path: ['score_raw'] });
    }
    if (v.level_index !== null && v.level_index > 6) {
      ctx.addIssue({ code: 'custom', message: 'شمارهٔ مرحلهٔ ن‌پشت فضایی باید ۱ تا ۶ باشد', path: ['level_index'] });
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
  if (v.game_slug === 'tangram-fa') {
    if (v.score_raw !== null && v.score_raw > 6) {
      ctx.addIssue({ code: 'custom', message: 'امتیاز خام تنگرام باید ۰ تا ۶ باشد', path: ['score_raw'] });
    }
    if (v.level_index !== null && v.level_index > 6) {
      ctx.addIssue({ code: 'custom', message: 'شمارهٔ مرحلهٔ تنگرام باید ۱ تا ۶ باشد', path: ['level_index'] });
    }
    if (v.end_state !== 'completed') return;
    if (v.level_index === null) {
      ctx.addIssue({ code: 'custom', message: 'شمارهٔ مرحله برای پایان موفق اجباری است', path: ['level_index'] });
    }
    for (const key of TangramCompletedMetricKeys) {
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
  if (v.game_slug.startsWith('sd-')) {
    // سیناپس‌دوجو (موج ۱.۲۷.۱۳۷): run وندور همیشه score و detail دارد؛ سطح اختیاری است —
    // قواعد مرحله‌محور ده بازی موجود اعمال نمی‌شود؛ درستیِ اسلاگ با توکن پل کنترل می‌شود (service)
    if (v.end_state !== 'completed') return;
    if (v.score_raw === null) {
      ctx.addIssue({ code: 'custom', message: 'امتیاز خام سیناپس‌دوجو برای پایان موفق اجباری است', path: ['score_raw'] });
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
  if (v.game_slug === '2048-fa') {
    const { ssrt_ms, ssrt_valid, stop_rate, go_count, stop_count, final_ssd_ms, median_go_rt_ms, moves_total, perfect_problems, levels_done,
      srt_median_ms, srt_fastest_ms, srt_omissions, srt_trials, srt_omission_rate,
      mm_flips, mm_pairs, mm_phase,
      pr_on_target_mean, pr_on_target_round1, pr_on_target_round2,
      nb_n_level, nb_scored, nb_correct, nb_hits, nb_misses, nb_false_alarms, nb_accuracy,
      tg_levels_done, tg_pieces_total, tg_pieces_placed,
      tr_wrong_taps, tr_long_pauses, tr_steps_total,
      vg_hits, vg_commissions, vg_omissions, vg_nogo, vg_inhib_rate, vg_omission_rate, sd_detail, sd_level, ...adadkhanehMetrics } = v.metrics;
    return { ...v, metrics: adadkhanehMetrics };
  }
  if (v.game_slug === 'stop-signal-fa') {
    const { best_tile, moves_count, moves_total, perfect_problems, levels_done,
      srt_median_ms, srt_fastest_ms, srt_omissions, srt_trials, srt_omission_rate,
      mm_flips, mm_pairs, mm_phase,
      pr_on_target_mean, pr_on_target_round1, pr_on_target_round2,
      nb_n_level, nb_scored, nb_correct, nb_hits, nb_misses, nb_false_alarms, nb_accuracy,
      tg_levels_done, tg_pieces_total, tg_pieces_placed,
      tr_wrong_taps, tr_long_pauses, tr_steps_total,
      vg_hits, vg_commissions, vg_omissions, vg_nogo, vg_inhib_rate, vg_omission_rate, sd_detail, sd_level, ...stopSignalMetrics } = v.metrics;
    return { ...v, metrics: stopSignalMetrics };
  }
  if (v.game_slug === 'tower-fa') {
    const { ssrt_ms, ssrt_valid, stop_rate, go_count, stop_count, final_ssd_ms, median_go_rt_ms, best_tile, moves_count,
      srt_median_ms, srt_fastest_ms, srt_omissions, srt_trials, srt_omission_rate,
      mm_flips, mm_pairs, mm_phase,
      pr_on_target_mean, pr_on_target_round1, pr_on_target_round2,
      nb_n_level, nb_scored, nb_correct, nb_hits, nb_misses, nb_false_alarms, nb_accuracy,
      tg_levels_done, tg_pieces_total, tg_pieces_placed,
      tr_wrong_taps, tr_long_pauses, tr_steps_total,
      vg_hits, vg_commissions, vg_omissions, vg_nogo, vg_inhib_rate, vg_omission_rate, sd_detail, sd_level, ...towerMetrics } = v.metrics;
    return { ...v, metrics: towerMetrics };
  }
  if (v.game_slug === 'alertness-fa') {
    const { ssrt_ms, ssrt_valid, stop_rate, go_count, stop_count, final_ssd_ms, median_go_rt_ms, best_tile, moves_count, moves_total, perfect_problems, levels_done,
      mm_flips, mm_pairs, mm_phase,
      pr_on_target_mean, pr_on_target_round1, pr_on_target_round2,
      nb_n_level, nb_scored, nb_correct, nb_hits, nb_misses, nb_false_alarms, nb_accuracy,
      tg_levels_done, tg_pieces_total, tg_pieces_placed,
      tr_wrong_taps, tr_long_pauses, tr_steps_total,
      vg_hits, vg_commissions, vg_omissions, vg_nogo, vg_inhib_rate, vg_omission_rate, sd_detail, sd_level, ...alertnessMetrics } = v.metrics;
    return { ...v, metrics: alertnessMetrics };
  }
  if (v.game_slug === 'memory-match-fa') {
    const { ssrt_ms, ssrt_valid, stop_rate, go_count, stop_count, final_ssd_ms, median_go_rt_ms, best_tile, moves_count, moves_total, perfect_problems, levels_done,
      srt_median_ms, srt_fastest_ms, srt_omissions, srt_trials, srt_omission_rate,
      pr_on_target_mean, pr_on_target_round1, pr_on_target_round2,
      nb_n_level, nb_scored, nb_correct, nb_hits, nb_misses, nb_false_alarms, nb_accuracy,
      tg_levels_done, tg_pieces_total, tg_pieces_placed,
      tr_wrong_taps, tr_long_pauses, tr_steps_total,
      vg_hits, vg_commissions, vg_omissions, vg_nogo, vg_inhib_rate, vg_omission_rate,
      stars, sd_detail, sd_level, ...memoryMatchMetrics } = v.metrics;
    return { ...v, metrics: memoryMatchMetrics };
  }
  if (v.game_slug === 'pursuit-rotor-fa') {
    const { ssrt_ms, ssrt_valid, stop_rate, go_count, stop_count, final_ssd_ms, median_go_rt_ms, best_tile, moves_count, moves_total, perfect_problems, levels_done,
      srt_median_ms, srt_fastest_ms, srt_omissions, srt_trials, srt_omission_rate,
      mm_flips, mm_pairs, mm_phase,
      nb_n_level, nb_scored, nb_correct, nb_hits, nb_misses, nb_false_alarms, nb_accuracy,
      tg_levels_done, tg_pieces_total, tg_pieces_placed,
      tr_wrong_taps, tr_long_pauses, tr_steps_total,
      vg_hits, vg_commissions, vg_omissions, vg_nogo, vg_inhib_rate, vg_omission_rate, sd_detail, sd_level, ...pursuitRotorMetrics } = v.metrics;
    return { ...v, metrics: pursuitRotorMetrics };
  }
  if (v.game_slug === 'spatial-nback-fa') {
    const { ssrt_ms, ssrt_valid, stop_rate, go_count, stop_count, final_ssd_ms, median_go_rt_ms, best_tile, moves_count, moves_total, perfect_problems, levels_done,
      srt_median_ms, srt_fastest_ms, srt_omissions, srt_trials, srt_omission_rate,
      mm_flips, mm_pairs, mm_phase,
      pr_on_target_mean, pr_on_target_round1, pr_on_target_round2,
      tg_levels_done, tg_pieces_total, tg_pieces_placed,
      tr_wrong_taps, tr_long_pauses, tr_steps_total,
      vg_hits, vg_commissions, vg_omissions, vg_nogo, vg_inhib_rate, vg_omission_rate,
      stars, sd_detail, sd_level, ...spatialNbackMetrics } = v.metrics;
    return { ...v, metrics: spatialNbackMetrics };
  }
  if (v.game_slug === 'tangram-fa') {
    const { ssrt_ms, ssrt_valid, stop_rate, go_count, stop_count, final_ssd_ms, median_go_rt_ms, best_tile, moves_count, moves_total, perfect_problems, levels_done,
      srt_median_ms, srt_fastest_ms, srt_omissions, srt_trials, srt_omission_rate,
      mm_flips, mm_pairs, mm_phase,
      pr_on_target_mean, pr_on_target_round1, pr_on_target_round2,
      nb_n_level, nb_scored, nb_correct, nb_hits, nb_misses, nb_false_alarms, nb_accuracy,
      tr_wrong_taps, tr_long_pauses, tr_steps_total,
      vg_hits, vg_commissions, vg_omissions, vg_nogo, vg_inhib_rate, vg_omission_rate,
      stars, sd_detail, sd_level, ...tangramMetrics } = v.metrics;
    return { ...v, metrics: tangramMetrics };
  }
  if (v.game_slug === 'trail-fa') {
    const { ssrt_ms, ssrt_valid, stop_rate, go_count, stop_count, final_ssd_ms, median_go_rt_ms, best_tile, moves_count, moves_total, perfect_problems, levels_done,
      srt_median_ms, srt_fastest_ms, srt_omissions, srt_trials, srt_omission_rate,
      mm_flips, mm_pairs, mm_phase,
      pr_on_target_mean, pr_on_target_round1, pr_on_target_round2,
      nb_n_level, nb_scored, nb_correct, nb_hits, nb_misses, nb_false_alarms, nb_accuracy,
      tg_levels_done, tg_pieces_total, tg_pieces_placed,
      vg_hits, vg_commissions, vg_omissions, vg_nogo, vg_inhib_rate, vg_omission_rate, sd_detail, sd_level, ...trailMetrics } = v.metrics;
    return { ...v, metrics: trailMetrics };
  }
  if (v.game_slug === 'vigilance-fa') {
    const { ssrt_ms, ssrt_valid, stop_rate, go_count, stop_count, final_ssd_ms, median_go_rt_ms, best_tile, moves_count, moves_total, perfect_problems, levels_done,
      srt_median_ms, srt_fastest_ms, srt_omissions, srt_trials, srt_omission_rate,
      mm_flips, mm_pairs, mm_phase,
      pr_on_target_mean, pr_on_target_round1, pr_on_target_round2,
      nb_n_level, nb_scored, nb_correct, nb_hits, nb_misses, nb_false_alarms, nb_accuracy,
      tg_levels_done, tg_pieces_total, tg_pieces_placed,
      tr_wrong_taps, tr_long_pauses, tr_steps_total, sd_detail, sd_level, ...vigilanceMetrics } = v.metrics;
    return { ...v, metrics: vigilanceMetrics };
  }
  return v;
});
