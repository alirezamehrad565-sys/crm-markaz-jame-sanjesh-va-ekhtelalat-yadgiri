import { z, ZodError } from 'zod';
import type { AppHono } from '@core/shared';
import { getAuthContext, requireRole } from '@core/auth';
import { AppError, ValidationError } from '@core/errors';
import { PUBLIC_PAGE_CSP, EMBEDDABLE_ACTIVITY_PAGE_CSP } from '@core/shared/csp';
import type { ArcadeResultReportPayload, GamesService } from './types';
import { renderGamesPage, renderPreviewPage } from './page';
import { reportToCsv } from './report';

const MetricSchema = z.object({
  id: z.string().trim().min(3).max(64),
  title_fa: z.string().trim().min(1).max(120),
  unit: z.enum(['percent', 'count', 'ms', 'score']),
  higher_is_better: z.boolean(),
  source: z.enum(['auto', 'human']),
  formula: z.enum([
    'accuracy', 'numline_error', 'median_rt', 'commission', 'omission',
    'correct_go_pct', 'correct_nogo_pct', 'commission_pct', 'omission_pct', 'none'
  ])
});

const GoalSchema = z.object({
  id: z.string().trim().min(3).max(64),
  title_fa: z.string().trim().min(1).max(120),
  package_id: z.string().trim().min(2).max(64),
  metric_id: z.string().trim().min(3).max(64),
  age_min: z.number().int().min(2).max(25).nullable().optional(),
  age_max: z.number().int().min(2).max(25).nullable().optional()
});

const PackageSchema = z.object({
  package_id: z.string().trim().min(2).max(64),
  version: z.string().trim().regex(/^\d+\.\d+\.\d+$/, 'نسخه semver'),
  title_fa: z.string().trim().min(1).max(160),
  evidence_level: z.enum(['A', 'B', 'C']),
  dose: z.object({
    days_per_week: z.number().int().min(1).max(7),
    minutes: z.number().int().min(1).max(120),
    max_missions_per_day: z.number().int().min(1).max(10),
    min_weeks: z.number().int().min(1).max(52)
  }),
  body: z.record(z.string(), z.unknown())
});

const PrescriptionSchema = z.object({
  child_id: z.string().min(1),
  package_id: z.string().trim().min(2).max(64),
  package_version: z.string().trim().regex(/^\d+\.\d+\.\d+$/),
  goal_id: z.string().trim().min(3).max(64),
  pathway_id: z.string().nullable().optional(),
  dose_override: z.record(z.string(), z.unknown()).nullable().optional(),
  suggested_by: z.enum(['recommender', 'therapist']).optional()
});

const PrescriptionStatusSchema = z.object({ action: z.enum(['pause', 'resume', 'stop', 'complete']) });

const MissionSchema = z.object({
  prescription_id: z.string().min(1),
  mission_ref: z.string().trim().min(1).max(64),
  scheduled_for: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'تاریخ YYYY-MM-DD')
});

const PublishSchema = z.object({ reviewed_by: z.string().nullable().optional() });

const FinishSchema = z.object({
  session_evidence: z.object({
    pause_count: z.number().min(0).max(1000).nullable().optional(),
    pause_total_ms: z.number().min(0).max(3_600_000).nullable().optional()
  }).nullable().optional()
});

const AttemptSchema = z.object({
  item_id: z.string().trim().min(1).max(64),
  response: z.unknown().optional(),
  rt_ms: z.number().min(0).max(120000).nullable().optional(),
  idem_key: z.string().trim().min(8).max(100)
});

const PreviewSchema = z.object({
  package_id: z.string().trim().min(2).max(64),
  version: z.string().trim().min(1).max(40)
});

const PreviewFeedbackSchema = z.object({
  item_id: z.string().trim().min(1).max(64),
  response: z.unknown().optional(),
  rt_ms: z.number().min(0).max(120000).nullable().optional()
});

const SessionSummaryRequestSchema = z.object({
  session_ids: z.array(z.string().trim().min(1).max(64)).min(1).max(4)
    .refine((ids) => new Set(ids).size === ids.length, 'شناسهٔ جلسه تکراری است'),
  persist: z.boolean().optional()
});

export const SESSION_SLOT_INDEX: Record<string, number> = { warmup: 0, main: 1, closing: 2, closer: 2, close: 2 };

export const SessionSlotSchema = z
  .union([z.number().int().min(0).max(2), z.enum(['warmup', 'main', 'closing', 'closer', 'close'])])
  .transform((v) => (typeof v === 'number' ? v : SESSION_SLOT_INDEX[v]));

export const SessionRefSchema = z.string().trim().min(1).max(64);

export const SessionLinkItemSchema = z.object({
  // nullish: UI می‌تواند mission_ref را صریح null بفرستد (فعالیت بدون مأموریت تکی) — هم‌تراز با نرمال‌ساز دو-سر
  ref: SessionRefSchema.nullish(),
  mission_ref: SessionRefSchema.nullish(),
  slot: SessionSlotSchema,
  order: z.number().int().min(0).max(3)
});

export function sessionItemRefOf(v: { ref?: string | null; mission_ref?: string | null }): string {
  return (v.ref ?? v.mission_ref ?? '').trim();
}

export const SessionQueueItemSchema = SessionLinkItemSchema
  .extend({ type: z.enum(['arcade', 'pkg', 'kind']).optional() })
  .transform((v) => ({ ref: sessionItemRefOf(v), slot: v.slot, order: v.order, type: v.type }));

export const SessionQueueSchema = z.array(SessionQueueItemSchema).min(1).max(4);

const ArcadeResultMetricsSchema = z.object({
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
  vg_omission_rate: z.number().min(0).max(1)
});

const ArcadeCompletedMetricKeys = [
  'ssrt_ms', 'ssrt_valid', 'stop_rate', 'go_count', 'stop_count',
  'final_ssd_ms', 'median_go_rt_ms', 'stars', 'passed'
] as const;

const AdadkhanehCompletedMetricKeys = ['best_tile', 'moves_count', 'stars', 'passed'] as const;

const TowerCompletedMetricKeys = ['moves_total', 'perfect_problems', 'levels_done', 'stars', 'passed'] as const;

const AlertnessCompletedMetricKeys = [
  'srt_median_ms', 'srt_fastest_ms', 'srt_omissions', 'srt_trials', 'srt_omission_rate', 'stars', 'passed'
] as const;

const MemoryMatchCompletedMetricKeys = ['mm_flips', 'mm_pairs', 'mm_phase', 'passed'] as const;

const PursuitRotorCompletedMetricKeys = [
  'pr_on_target_mean', 'pr_on_target_round1', 'pr_on_target_round2', 'stars', 'passed'
] as const;

const SpatialNbackCompletedMetricKeys = [
  'nb_n_level', 'nb_scored', 'nb_correct', 'nb_hits', 'nb_misses', 'nb_false_alarms', 'nb_accuracy', 'passed'
] as const;

const TangramCompletedMetricKeys = ['tg_levels_done', 'tg_pieces_total', 'tg_pieces_placed', 'passed'] as const;

const TrailCompletedMetricKeys = ['tr_wrong_taps', 'tr_long_pauses', 'tr_steps_total', 'stars', 'passed'] as const;

const VigilanceCompletedMetricKeys = [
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
  // اسلاگ ناشناخته: قواعد مرحله‌محور اعمال نمی‌شود؛ مرجع درستیِ اسلاگ سرویس است
}).transform((v) => {
  // کلید سنجهٔ بازی دیگر حتی اگر معتبر باشد در parse زنده می‌ماند (پارشیال تخت هر سه دسته را می‌شناسد)؛
  // حذف بازی‌محور پیش از stringify سرویس — قرارداد §2 رأی ۳ و §5-۱۲
  if (v.game_slug === '2048-fa') {
    const { ssrt_ms, ssrt_valid, stop_rate, go_count, stop_count, final_ssd_ms, median_go_rt_ms, moves_total, perfect_problems, levels_done,
      srt_median_ms, srt_fastest_ms, srt_omissions, srt_trials, srt_omission_rate,
      mm_flips, mm_pairs, mm_phase,
      pr_on_target_mean, pr_on_target_round1, pr_on_target_round2,
      nb_n_level, nb_scored, nb_correct, nb_hits, nb_misses, nb_false_alarms, nb_accuracy,
      tg_levels_done, tg_pieces_total, tg_pieces_placed,
      tr_wrong_taps, tr_long_pauses, tr_steps_total,
      vg_hits, vg_commissions, vg_omissions, vg_nogo, vg_inhib_rate, vg_omission_rate, ...adadkhanehMetrics } = v.metrics;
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
      vg_hits, vg_commissions, vg_omissions, vg_nogo, vg_inhib_rate, vg_omission_rate, ...stopSignalMetrics } = v.metrics;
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
      vg_hits, vg_commissions, vg_omissions, vg_nogo, vg_inhib_rate, vg_omission_rate, ...towerMetrics } = v.metrics;
    return { ...v, metrics: towerMetrics };
  }
  if (v.game_slug === 'alertness-fa') {
    const { ssrt_ms, ssrt_valid, stop_rate, go_count, stop_count, final_ssd_ms, median_go_rt_ms, best_tile, moves_count, moves_total, perfect_problems, levels_done,
      mm_flips, mm_pairs, mm_phase,
      pr_on_target_mean, pr_on_target_round1, pr_on_target_round2,
      nb_n_level, nb_scored, nb_correct, nb_hits, nb_misses, nb_false_alarms, nb_accuracy,
      tg_levels_done, tg_pieces_total, tg_pieces_placed,
      tr_wrong_taps, tr_long_pauses, tr_steps_total,
      vg_hits, vg_commissions, vg_omissions, vg_nogo, vg_inhib_rate, vg_omission_rate, ...alertnessMetrics } = v.metrics;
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
      stars, ...memoryMatchMetrics } = v.metrics;
    return { ...v, metrics: memoryMatchMetrics };
  }
  if (v.game_slug === 'pursuit-rotor-fa') {
    const { ssrt_ms, ssrt_valid, stop_rate, go_count, stop_count, final_ssd_ms, median_go_rt_ms, best_tile, moves_count, moves_total, perfect_problems, levels_done,
      srt_median_ms, srt_fastest_ms, srt_omissions, srt_trials, srt_omission_rate,
      mm_flips, mm_pairs, mm_phase,
      nb_n_level, nb_scored, nb_correct, nb_hits, nb_misses, nb_false_alarms, nb_accuracy,
      tg_levels_done, tg_pieces_total, tg_pieces_placed,
      tr_wrong_taps, tr_long_pauses, tr_steps_total,
      vg_hits, vg_commissions, vg_omissions, vg_nogo, vg_inhib_rate, vg_omission_rate, ...pursuitRotorMetrics } = v.metrics;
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
      stars, ...spatialNbackMetrics } = v.metrics;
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
      stars, ...tangramMetrics } = v.metrics;
    return { ...v, metrics: tangramMetrics };
  }
  if (v.game_slug === 'trail-fa') {
    const { ssrt_ms, ssrt_valid, stop_rate, go_count, stop_count, final_ssd_ms, median_go_rt_ms, best_tile, moves_count, moves_total, perfect_problems, levels_done,
      srt_median_ms, srt_fastest_ms, srt_omissions, srt_trials, srt_omission_rate,
      mm_flips, mm_pairs, mm_phase,
      pr_on_target_mean, pr_on_target_round1, pr_on_target_round2,
      nb_n_level, nb_scored, nb_correct, nb_hits, nb_misses, nb_false_alarms, nb_accuracy,
      tg_levels_done, tg_pieces_total, tg_pieces_placed,
      vg_hits, vg_commissions, vg_omissions, vg_nogo, vg_inhib_rate, vg_omission_rate, ...trailMetrics } = v.metrics;
    return { ...v, metrics: trailMetrics };
  }
  if (v.game_slug === 'vigilance-fa') {
    const { ssrt_ms, ssrt_valid, stop_rate, go_count, stop_count, final_ssd_ms, median_go_rt_ms, best_tile, moves_count, moves_total, perfect_problems, levels_done,
      srt_median_ms, srt_fastest_ms, srt_omissions, srt_trials, srt_omission_rate,
      mm_flips, mm_pairs, mm_phase,
      pr_on_target_mean, pr_on_target_round1, pr_on_target_round2,
      nb_n_level, nb_scored, nb_correct, nb_hits, nb_misses, nb_false_alarms, nb_accuracy,
      tg_levels_done, tg_pieces_total, tg_pieces_placed,
      tr_wrong_taps, tr_long_pauses, tr_steps_total, ...vigilanceMetrics } = v.metrics;
    return { ...v, metrics: vigilanceMetrics };
  }
  return v;
});

const SessionLinkCreateSchema = z.object({
  child_id: z.string().trim().min(1).max(64),
  items: z.array(SessionLinkItemSchema).min(2).max(4)
    .transform((items) => items.map((it) => ({ ref: sessionItemRefOf(it), slot: it.slot, order: it.order })))
});

type ZodIssueLike = { code: string; path: PropertyKey[]; message: string; origin?: string };

export function faZodIssueMessage(issue: ZodIssueLike): string {
  const leaf = issue.path.length ? String(issue.path[issue.path.length - 1]) : '';
  if (issue.code === 'custom') return issue.message;
  if (issue.code === 'too_big' || issue.code === 'too_small') {
    if (issue.origin === 'array') {
      if (leaf === 'items') {
        return issue.code === 'too_big' ? 'حداکثر چهار فعالیت در یک نشست مجاز است' : 'نشست با دست‌کم دو فعالیت ساخته می‌شود';
      }
      if (leaf === 'session_ids') {
        return issue.code === 'too_big' ? 'حداکثر چهار جلسه برای خلاصه مجاز است' : 'حداقل یک جلسه برای خلاصه لازم است';
      }
      if (leaf === 'queue') {
        return issue.code === 'too_big' ? 'حداکثر چهار آیتم در صف مجاز است' : 'صف نمی‌تواند خالی باشد';
      }
      return issue.code === 'too_big' ? 'تعداد موارد بیش از حد مجاز است' : 'تعداد موارد کمتر از حد مجاز است';
    }
    if (leaf === 'slot') return 'اسلات فعالیت باید ۰ تا ۲ یا warmup/main/closing باشد';
    if (leaf === 'order') return 'ترتیب فعالیت باید ۰ تا ۳ باشد';
    return issue.message;
  }
  if ((issue.code === 'invalid_union' || issue.code === 'invalid_value') && leaf === 'slot') {
    return 'اسلات فعالیت باید ۰ تا ۲ یا warmup/main/closing باشد';
  }
  if (issue.code === 'invalid_type') return 'نوع مقدار نادرست است';
  return issue.message;
}

function sessionValidationError(
  c: { get: (key: string) => unknown; json: (body: unknown, status: number, headers?: Record<string, string>) => Response },
  err: unknown
): Response {
  if (!(err instanceof ZodError)) throw err;
  const requestId = c.get('requestId') as string | undefined;
  const body: Record<string, unknown> = {
    error: 'VALIDATION_ERROR',
    message: 'ورودی نامعتبر است',
    details: err.issues.map((i) => ({ path: i.path.join('.'), message: faZodIssueMessage(i) }))
  };
  return c.json(requestId ? { ...body, request_id: requestId } : body, 400, { 'Cache-Control': 'no-store' });
}

function renderReportHtml(report: import('./report').ChildGameReport, childId: string): string {
  const esc = (s: unknown): string =>
    String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const sessionRows = report.sessions.map((s) => {
    const sum = (s.computed?.summary ?? {}) as { totals?: Record<string, number>; pct?: Record<string, number | null>; rt?: { median_rt?: number | null }; stage?: { title_fa?: string; stars?: number; passed?: boolean } };
    const attemptCount = s.raw.attempt_count;
    const st = sum.stage;
    const stageCell = st && typeof st.stars === 'number'
      ? esc(st.title_fa ?? '') + (st.passed ? ' · ستاره‌ها: ' + st.stars : ' · ناتمام')
      : '—';
    return `<tr><td>${esc(s.session_id.slice(0, 8))}</td><td>${esc(s.purpose)}</td><td>${esc(s.computed?.validity)}</td>` +
      `<td>${esc(s.computed?.quality_verdict)}</td><td>${esc(sum.totals?.total ?? '—')}</td>` +
      `<td>${esc(sum.pct?.correct_go ?? '—')}</td><td>${esc(sum.pct?.correct_nogo ?? '—')}</td>` +
      `<td>${esc(sum.pct?.commission ?? '—')}</td><td>${esc(sum.pct?.omission ?? '—')}</td>` +
      `<td>${stageCell}</td><td>${esc(attemptCount)}</td></tr>`;
  }).join('');
  const compareRows = report.comparison.by_metric.map((m) =>
    `<tr><td>${esc(m.metric_id)}</td><td>${esc(m.unit)}</td><td>${m.points.map((p) => esc(p.value)).join(' → ') || '—'}</td></tr>`
  ).join('');
  return `<!doctype html><html lang="fa" dir="rtl"><head><meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" /><meta name="robots" content="noindex, nofollow" />
<title>گزارش بازی — کودک ${esc(childId.slice(0, 8))}</title>
<style>
  body { font-family: Tahoma, sans-serif; background: #F5F0E5; color: #153E50; margin: 0; padding: 24px; }
  h1 { font-size: 20px; } h2 { font-size: 16px; margin-top: 28px; }
  table { border-collapse: collapse; width: 100%; background: #fff; border-radius: 10px; overflow: hidden; }
  th, td { border: 1px solid #E3DCC9; padding: 8px 10px; font-size: 13px; text-align: center; }
  th { background: #153E50; color: #fff; }
  .muted { color: #6E7B76; font-size: 12px; }
</style></head><body>
<h1>گزارش جلسه‌های بازی — کودک ${esc(childId.slice(0, 8))}</h1>
<p class="muted">${esc(report.session_count)} جلسه · تولید ${esc(report.generated_at)} · این گزارش هیچ تفسیر بالینی تولید نمی‌کند — تفسیر با درمانگر است.</p>
<h2>خلاصهٔ محاسبه‌شدهٔ جلسه‌ها</h2>
<table><thead><tr><th>جلسه</th><th>حالت</th><th>اعتبار</th><th>کیفیت</th><th>آزمون</th><th>گو درست٪</th><th>نوگو درست٪</th><th>کمیسیون٪</th><th>اُمیشن٪</th><th>مرحله</th><th>پاسخ خام</th></tr></thead>
<tbody>${sessionRows || '<tr><td colspan="11">جلسه‌ای ثبت نشده</td></tr>'}</tbody></table>
<h2>مقایسهٔ جلسه‌ها (قدیمی → جدید)</h2>
<table><thead><tr><th>سنجه</th><th>واحد</th><th>سری زمانی</th></tr></thead>
<tbody>${compareRows || '<tr><td colspan="3">سنجه‌ای ثبت نشده</td></tr>'}</tbody></table>
<h2>لایهٔ خام</h2>
<p class="muted">${esc(report.sessions.reduce((a, s) => a + s.raw.attempts.length, 0))} پاسخ خام با شواهد نمایش (مُهر زمان/افت فریم/لمس‌ها) در خروجی JSON همین مسیر در دسترس است — تفکیک خام/محاسبه‌شده حفظ شده.</p>
</body></html>`;
}

export function registerGamesRoutes(app: AppHono, service: GamesService): void {
  app.get('/api/games/metrics', requireRole('manager', 'therapist', 'secretary'), async (c) => {
    return c.json({ data: await service.listMetrics() }, 200);
  });

  app.post('/api/games/metrics', requireRole('manager'), async (c) => {
    const actor = getAuthContext(c);
    const body = MetricSchema.parse(await c.req.json<unknown>());
    const created = await service.upsertMetric({
      id: body.id, titleFa: body.title_fa, unit: body.unit,
      higherIsBetter: body.higher_is_better, source: body.source, formula: body.formula
    }, actor);
    return c.json({ data: created }, 201);
  });

  app.get('/api/games/goals', requireRole('manager', 'therapist', 'secretary'), async (c) => {
    return c.json({ data: await service.listGoals() }, 200);
  });

  app.post('/api/games/goals', requireRole('manager'), async (c) => {
    const actor = getAuthContext(c);
    const body = GoalSchema.parse(await c.req.json<unknown>());
    const created = await service.upsertGoal({
      id: body.id, titleFa: body.title_fa, packageId: body.package_id, metricId: body.metric_id,
      ageMin: body.age_min ?? null, ageMax: body.age_max ?? null
    }, actor);
    return c.json({ data: created }, 201);
  });

  app.get('/api/games/packages', requireRole('manager', 'therapist', 'secretary'), async (c) => {
    const status = c.req.query('status');
    return c.json({ data: await service.listPackages((status || undefined) as Parameters<typeof service.listPackages>[0]) }, 200);
  });

  app.post('/api/games/packages', requireRole('manager', 'therapist'), async (c) => {
    const actor = getAuthContext(c);
    const body = PackageSchema.parse(await c.req.json<unknown>());
    const created = await service.upsertPackage({
      packageId: body.package_id, version: body.version, titleFa: body.title_fa,
      evidenceLevel: body.evidence_level, dose: body.dose, body: body.body as never
    }, actor);
    return c.json({ data: { id: created.id, version: created.version, status: created.status } }, 201);
  });

  app.post('/api/games/packages/:id/:version/publish', requireRole('manager', 'therapist'), async (c) => {
    const actor = getAuthContext(c);
    const body = PublishSchema.parse((await c.req.json<unknown>().catch(() => ({}))) ?? {});
    const published = await service.publishPackage(c.req.param('id'), c.req.param('version'), body.reviewed_by ?? null, actor);
    return c.json({ data: { id: published.id, version: published.version, status: published.status, reviewedBy: published.reviewedBy } }, 200);
  });

  app.post('/api/games/packages/:id/:version/retire', requireRole('manager'), async (c) => {
    const actor = getAuthContext(c);
    const retired = await service.retirePackage(c.req.param('id'), c.req.param('version'), actor);
    return c.json({ data: { id: retired.id, version: retired.version, status: retired.status } }, 200);
  });

  app.post('/api/games/prescriptions', requireRole('manager', 'therapist'), async (c) => {
    const actor = getAuthContext(c);
    const body = PrescriptionSchema.parse(await c.req.json<unknown>());
    const created = await service.createPrescription({
      childId: body.child_id, packageId: body.package_id, packageVersion: body.package_version,
      goalId: body.goal_id, pathwayId: body.pathway_id ?? null,
      doseOverride: (body.dose_override as never) ?? null, suggestedBy: body.suggested_by
    }, actor);
    return c.json({ data: created }, 201);
  });

  app.get('/api/games/prescriptions', requireRole('manager', 'therapist', 'secretary'), async (c) => {
    const childId = c.req.query('child_id');
    const status = c.req.query('status');
    const limitRaw = c.req.query('limit');
    const offsetRaw = c.req.query('offset');
    const limit = limitRaw != null && /^\d+$/.test(limitRaw) ? Number(limitRaw) : undefined;
    const offset = offsetRaw != null && /^\d+$/.test(offsetRaw) ? Number(offsetRaw) : undefined;
    return c.json({ data: await service.listPrescriptions({ childId: childId || undefined, status: status || undefined, limit, offset }) }, 200);
  });

  app.get('/api/games/followups', requireRole('manager', 'therapist', 'secretary'), async (c) => {
    return c.json({ data: await service.listFollowups() }, 200);
  });

  app.post('/api/games/prescriptions/:id/status', requireRole('manager', 'therapist'), async (c) => {
    const actor = getAuthContext(c);
    const body = PrescriptionStatusSchema.parse(await c.req.json<unknown>());
    return c.json({ data: await service.setPrescriptionStatus(c.req.param('id'), body.action, actor) }, 200);
  });

  app.post('/api/games/missions', requireRole('manager', 'therapist'), async (c) => {
    const actor = getAuthContext(c);
    const body = MissionSchema.parse(await c.req.json<unknown>());
    const created = await service.scheduleMission({
      prescriptionId: body.prescription_id, missionRef: body.mission_ref, scheduledFor: body.scheduled_for
    }, actor);
    return c.json({ data: created }, 201);
  });

  app.get('/api/games/missions', requireRole('manager', 'therapist', 'secretary'), async (c) => {
    const prescriptionId = c.req.query('prescription_id');
    if (!prescriptionId) return c.json({ error: { code: 'VALIDATION', message: 'prescription_id لازم است' } }, 400);
    return c.json({ data: await service.listMissions(prescriptionId) }, 200);
  });

  app.post('/api/games/missions/:id/link', requireRole('manager', 'therapist'), async (c) => {
    const actor = getAuthContext(c);
    return c.json({ data: await service.issueLink(c.req.param('id'), actor) }, 201);
  });

  app.post('/api/games/links/:jti/revoke', requireRole('manager', 'therapist'), async (c) => {
    const actor = getAuthContext(c);
    return c.json({ data: await service.revokeLink(c.req.param('jti'), actor) }, 200);
  });

  app.get('/api/games/missions/:id/sessions', requireRole('manager', 'therapist'), async (c) => {
    return c.json({ data: await service.getSessionDetail(c.req.param('id')) }, 200);
  });

  app.post('/api/games/session-links', requireRole('manager', 'therapist'), async (c) => {
    const actor = getAuthContext(c);
    let body;
    try {
      body = SessionLinkCreateSchema.parse(await c.req.json<unknown>());
    } catch (err) {
      return sessionValidationError(c, err);
    }
    const data = await service.createSessionGroup({ childId: body.child_id, items: body.items }, actor);
    return c.json({ data }, 201, { 'Cache-Control': 'no-store' });
  });

  app.get('/api/games/session-links/:sessionId/results', requireRole('manager', 'therapist'), async (c) => {
    const queueRaw = c.req.query('queue');
    let queue;
    try {
      queue = queueRaw && queueRaw.trim() !== '' ? SessionQueueSchema.parse(JSON.parse(queueRaw)) : undefined;
    } catch (err) {
      return sessionValidationError(c, err);
    }
    const data = await service.sessionGroupResults(c.req.param('sessionId'), queue);
    return c.json({ data }, 200, { 'Cache-Control': 'no-store' });
  });

  app.post('/api/games/session-links/:sessionId/revoke', requireRole('manager', 'therapist'), async (c) => {
    const actor = getAuthContext(c);
    const data = await service.revokeSessionGroup(c.req.param('sessionId'), actor);
    return c.json({ data }, 200, { 'Cache-Control': 'no-store' });
  });

  app.post('/api/games/sessions/summary', requireRole('manager', 'therapist'), async (c) => {
    const actor = getAuthContext(c);
    let body;
    try {
      body = SessionSummaryRequestSchema.parse(await c.req.json<unknown>());
    } catch (err) {
      return sessionValidationError(c, err);
    }
    const data = await service.computeSessionSummary({ sessionIds: body.session_ids, persist: body.persist ?? true }, actor);
    return c.json({ data }, 200, { 'Cache-Control': 'no-store' });
  });

  app.post('/api/games/preview', requireRole('manager', 'therapist'), async (c) => {
    const actor = getAuthContext(c);
    const body = PreviewSchema.parse(await c.req.json<unknown>());
    return c.json({ data: await service.issuePreview(body.package_id, body.version, actor) }, 201);
  });

  app.get('/api/games/children/:childId/report', requireRole('manager', 'therapist'), async (c) => {
    const actor = getAuthContext(c);
    const format = c.req.query('format') ?? 'json';
    await service.auditReportExport(c.req.param('childId'), format, actor);
    const report = await service.getChildReport(c.req.param('childId'));
    if (c.req.query('format') === 'html') {
      return new Response(renderReportHtml(report, c.req.param('childId')), {
        status: 200,
        headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' }
      });
    }
    if (c.req.query('format') === 'csv') {
      return new Response(reportToCsv(report), {
        status: 200,
        headers: {
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': `attachment; filename="games-report-${c.req.param('childId').slice(0, 8)}.csv"`,
          'Cache-Control': 'no-store',
          'X-Robots-Tag': 'noindex, nofollow'
        }
      });
    }
    return c.json({ data: report }, 200);
  });

  app.get('/api/games/children/:childId/arcade-results', requireRole('manager', 'therapist', 'secretary'), async (c) => {
    const rows = await service.arcadeResultsOfChild(c.req.param('childId'));
    return c.json({ data: rows }, 200, { 'Cache-Control': 'no-store' });
  });
}

export function registerGamesPublicRoutes(app: AppHono, service: GamesService): void {
  app.get('/m/:token', async (c) => {
    let model;
    try {
      model = await service.getState(c.req.param('token'));
    } catch {
      model = { state: 'expired' as const, missionRef: '', missionTitle: '', packageTitle: '', expiresAt: '' };
    }
    return new Response(renderGamesPage(model, c.req.param('token')), {
      status: 200,
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-store',
        'X-Robots-Tag': 'noindex, nofollow',
        'Content-Security-Policy': EMBEDDABLE_ACTIVITY_PAGE_CSP
      }
    });
  });

  const jsonHeaders = { 'Cache-Control': 'no-store' } as const;

  app.get('/play/preview/:token', async (c) => {
    const state = await service.previewState(c.req.param('token')).catch(() => null);
    const html = renderPreviewPage(state, state ? c.req.param('token') : '');
    return new Response(html, {
      status: 200,
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-store',
        'X-Robots-Tag': 'noindex, nofollow',
        'Content-Security-Policy': PUBLIC_PAGE_CSP
      }
    });
  });

  app.get('/api/play/preview/:token/item/:n', async (c) => {
    try {
      const n = Number(c.req.param('n'));
      if (!Number.isInteger(n) || n < 0 || n > 1000) throw new ValidationError('موقعیت نامعتبر');
      return c.json({ data: await service.previewItem(c.req.param('token'), n) }, 200, jsonHeaders);
    } catch (err) {
      return publicError(c, err);
    }
  });

  app.post('/api/play/preview/:token/feedback', async (c) => {
    try {
      const body = PreviewFeedbackSchema.parse(await c.req.json<unknown>());
      return c.json({ data: await service.previewFeedback(c.req.param('token'), body.item_id, body.response ?? {}, body.rt_ms ?? null) }, 200, jsonHeaders);
    } catch (err) {
      return publicError(c, err);
    }
  });

  app.get('/api/m/:token/state', async (c) => {
    try {
      return c.json({ data: await service.getState(c.req.param('token')) }, 200, jsonHeaders);
    } catch (err) {
      return publicError(c, err);
    }
  });

  app.post('/api/m/:token/start', async (c) => {
    try {
      const body = await c.req.json<{ session_group_id?: unknown }>().catch(() => ({}) as { session_group_id?: unknown });
      const group = typeof body?.session_group_id === 'string' && body.session_group_id.trim() !== ''
        ? body.session_group_id.trim()
        : undefined;
      return c.json({ data: await service.start(c.req.param('token'), group) }, 200, jsonHeaders);
    } catch (err) {
      return publicError(c, err);
    }
  });

  app.get('/api/m/:token/next-item', async (c) => {
    try {
      return c.json({ data: await service.nextItem(c.req.param('token')) }, 200, jsonHeaders);
    } catch (err) {
      return publicError(c, err);
    }
  });

  app.post('/api/m/:token/attempts', async (c) => {
    try {
      const body = AttemptSchema.parse(await c.req.json<unknown>());
      return c.json({ data: await service.submitAttempt(c.req.param('token'), { ...body, response: body.response ?? {} }) }, 200, jsonHeaders);
    } catch (err) {
      return publicError(c, err);
    }
  });

  app.post('/api/m/:token/finish', async (c) => {
    try {
      const body = FinishSchema.parse((await c.req.json<unknown>().catch(() => ({}))) ?? {});
      return c.json({ data: await service.finish(c.req.param('token'), body.session_evidence ?? undefined) }, 200, jsonHeaders);
    } catch (err) {
      return publicError(c, err);
    }
  });

  app.post('/api/m/:token/parent-gate', async (c) => {
    try {
      const body = await c.req.json<{ solve?: boolean }>().catch(() => ({}) as { solve?: boolean });
      return c.json({ data: await service.parentGate(c.req.param('token'), body?.solve === true) }, 200, jsonHeaders);
    } catch (err) {
      return publicError(c, err);
    }
  });

  app.post('/api/m/:token/confirm', async (c) => {
    try {
      return c.json({ data: await service.confirm(c.req.param('token')) }, 200, jsonHeaders);
    } catch (err) {
      return publicError(c, err);
    }
  });

  app.post('/api/arcade/:token/results', async (c) => {
    try {
      const body = ArcadeResultReportSchema.parse(await c.req.json<unknown>());
      // شاخهٔ abandoned حداقلی است؛ سرویس metrics را فقط serialize می‌کند و ستون‌های جدول nullable هستند
      return c.json({ data: await service.arcadeResultReport(c.req.param('token'), body as ArcadeResultReportPayload) }, 200, jsonHeaders);
    } catch (err) {
      return publicError(c, err);
    }
  });
}

function publicError(c: { json: (body: unknown, status: number, headers?: Record<string, string>) => Response }, err: unknown): Response {
  if (err instanceof AppError) {
    return c.json({ error: err.code, message: err.message }, err.status as 400 | 404 | 409, { 'Cache-Control': 'no-store' });
  }
  if (err instanceof ZodError) {
    return c.json(
      { error: 'VALIDATION_ERROR', message: 'ورودی نامعتبر است', details: err.issues.map((i) => ({ path: i.path.join('.'), message: faZodIssueMessage(i) })) },
      400,
      { 'Cache-Control': 'no-store' }
    );
  }
  if (err instanceof SyntaxError) {
    return c.json({ error: 'INVALID_JSON', message: 'بدنهٔ درخواست JSON معتبر نیست' }, 400, { 'Cache-Control': 'no-store' });
  }
  return c.json({ error: 'INTERNAL_ERROR', message: 'خطای غیرمنتظره؛ لطفاً کمی بعد دوباره تلاش کنید' }, 500, { 'Cache-Control': 'no-store' });
}
