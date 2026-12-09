import { z } from 'zod';

// قرارداد نتیجهٔ arcade — استخراج‌شده از routes.ts در موج اتصال هفت‌بازی (1.27.133) تا گیت
// کمپلکسیتی (سقف فایل ≥۶۰۰LOC) سبز بماند؛ تنها مصرف‌کننده: routes.ts (endpoint POST /api/arcade/:token/results)
// و آزمون‌های سروری از راه HTTP. هر بازی تازه: کلیدها + CompletedMetricKeys + یک ردیف در GAME_RESULT_RULES
// و یک ردیف در GAME_METRIC_KEEP.
// موج ۱.۲۷.۱۴۱: چهار تکراری قدیمی (عددخانه/برج/جفت‌یاب/تنگرام) حذف شدند — شاخه‌ها و کلیدهای‌شان برداشته شد؛
// ردیف‌های قدیمی arcade_results از پایگاه مستقیم خوانده می‌شوند و دیگر از اسکیما عبور نمی‌کنند (صفر مایگریشن).
// موج ۱.۲۷.۱۶۵: شاخه‌های تکراری superRefine/transform (که فایل را از مرز ۶۰۰LOC گذرانده بود) به دو جدول
// تک‌ردیفی تبدیل شد — رفتار بایت‌به‌بایت همان است (اثبات: هارنس پاریتی ۱۴۴۰محفظه‌ای پیش/پس ریفکتور +
// همهٔ criterion های موجود). ترتیب انتشار خطا (امتیاز، مرحله، اجبار پایان موفق) حفظ شده است.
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

export const CountingBoxesCompletedMetricKeys = ['cb_correct', 'cb_rounds', 'cb_blocks', 'cb_level', 'cb_detail'] as const;
export const Challenge10CompletedMetricKeys = ['c10_error_ms', 'c10_result_ms', 'c10_mode'] as const;

// ─── جدول قواعد مرحله‌محور هر بازی (عین شاخه‌های پیشین superRefine؛ یک ردیف به‌ازای هر بازی) ───
// scoreMax: سقف امتیاز خام · levelMax یا levelFixed: قاعدهٔ level_index (بدون قاعده = ردیف ندارد) ·
// keys: کلیدهای اجباری پایان موفق — پیام‌ها عین متن پیشین است تا خطای API بدون تغییر بماند.
type ArcadeResultRule = {
  slug: string;
  scoreMax: number;
  scoreMessage: string;
  levelMax?: number;
  levelFixed?: number;
  levelMessage?: string;
  missingLevelMessage?: string; // دو بازی آینه‌های پنهان و قطار افکار «دور» می‌گویند نه «مرحله» — عین گذشته
  keys: readonly string[];
};

const GAME_RESULT_RULES: readonly ArcadeResultRule[] = [
  { slug: 'stop-signal-fa', scoreMax: 3, scoreMessage: 'امتیاز خام برای ترمز باید ستارهٔ ۰ تا ۳ باشد', keys: ArcadeCompletedMetricKeys },
  {
    slug: 'alertness-fa', scoreMax: 3, scoreMessage: 'امتیاز خام چراغ واکنش باید ستارهٔ ۰ تا ۳ باشد',
    levelMax: 6, levelMessage: 'شمارهٔ مرحلهٔ چراغ واکنش باید ۱ تا ۶ باشد', keys: AlertnessCompletedMetricKeys
  },
  {
    slug: 'pursuit-rotor-fa', scoreMax: 100, scoreMessage: 'امتیاز خام دنبال‌رو باید ۰ تا ۱۰۰ باشد',
    levelMax: 5, levelMessage: 'شمارهٔ مرحلهٔ دنبال‌رو باید ۱ تا ۵ باشد', keys: PursuitRotorCompletedMetricKeys
  },
  {
    slug: 'spatial-nback-fa', scoreMax: 200, scoreMessage: 'امتیاز خام حافظهٔ مکان باید ۰ تا ۲۰۰ باشد',
    levelMax: 6, levelMessage: 'شمارهٔ مرحلهٔ حافظهٔ مکان باید ۱ تا ۶ باشد', keys: SpatialNbackCompletedMetricKeys
  },
  {
    slug: 'trail-fa', scoreMax: 3, scoreMessage: 'امتیاز خام مسیر پیوند باید ستارهٔ ۰ تا ۳ باشد',
    levelMax: 5, levelMessage: 'شمارهٔ مرحلهٔ مسیر پیوند باید ۱ تا ۵ باشد', keys: TrailCompletedMetricKeys
  },
  {
    slug: 'pinball-recall-fa', scoreMax: 100000, scoreMessage: 'امتیاز خام آینه‌های پنهان باید ۰ تا ۱۰۰٬۰۰۰ باشد',
    levelMax: 16, levelMessage: 'شمارهٔ دور آینه‌های پنهان باید ۱ تا ۱۶ باشد',
    missingLevelMessage: 'شمارهٔ دور برای پایان موفق اجباری است', keys: PinballRecallCompletedMetricKeys
  },
  {
    slug: 'train-of-thoughts-fa', scoreMax: 100000, scoreMessage: 'امتیاز خام قطار افکار باید ۰ تا ۱۰۰٬۰۰۰ باشد',
    levelMax: 16, levelMessage: 'شمارهٔ دور قطار افکار باید ۱ تا ۱۶ باشد',
    missingLevelMessage: 'شمارهٔ دور برای پایان موفق اجباری است', keys: TrainOfThoughtsCompletedMetricKeys
  },
  {
    slug: 'vigilance-fa', scoreMax: 3, scoreMessage: 'امتیاز خام نگهبان توجه باید ستارهٔ ۰ تا ۳ باشد',
    levelMax: 6, levelMessage: 'شمارهٔ مرحلهٔ نگهبان توجه باید ۱ تا ۶ باشد', keys: VigilanceCompletedMetricKeys
  },
  {
    slug: 'schulte-table-fa', scoreMax: 100, scoreMessage: 'امتیاز خام جدول شولته باید ۰ تا ۱۰۰ باشد',
    levelFixed: 1, levelMessage: 'شمارهٔ مرحلهٔ جدول شولته همیشه ۱ است', keys: SchulteTableCompletedMetricKeys
  },
  {
    slug: 'rotating-schulte-fa', scoreMax: 100, scoreMessage: 'امتیاز خام شولتهٔ چرخان باید ۰ تا ۱۰۰ باشد',
    levelFixed: 1, levelMessage: 'شمارهٔ مرحلهٔ شولتهٔ چرخان همیشه ۱ است', keys: RotatingSchulteCompletedMetricKeys
  },
  {
    slug: 'baby-animal-fa', scoreMax: 100, scoreMessage: 'امتیاز خام جفت‌یابی باید ۰ تا ۱۰۰ باشد',
    levelMax: 4, levelMessage: 'شمارهٔ مرحلهٔ جفت‌یابی باید ۱ تا ۴ باشد', keys: BabyAnimalCompletedMetricKeys
  },
  {
    slug: 'fish-trace-fa', scoreMax: 100000, scoreMessage: 'امتیاز خام ردگیری ماهی باید حداکثر ۱۰۰٬۰۰۰ باشد',
    levelMax: 20, levelMessage: 'شمارهٔ مرحلهٔ ردگیری ماهی باید ۱ تا ۲۰ باشد', keys: FishTraceCompletedMetricKeys
  },
  {
    slug: 'frog-memory-fa', scoreMax: 9, scoreMessage: 'امتیاز خام پرش قورباغه باید ۱ تا ۹ باشد',
    levelMax: 9, levelMessage: 'شمارهٔ مرحلهٔ پرش قورباغه باید ۱ تا ۹ باشد', keys: FrogMemoryCompletedMetricKeys
  },
  {
    slug: 'peripheral-speed-fa', scoreMax: 100, scoreMessage: 'امتیاز خام تصمیم دوگانه باید ۰ تا ۱۰۰ باشد',
    levelMax: 3, levelMessage: 'شمارهٔ مرحلهٔ تصمیم دوگانه باید ۱ تا ۳ باشد', keys: PeripheralSpeedCompletedMetricKeys
  },
  {
    slug: 'counting-boxes-fa', scoreMax: 6, scoreMessage: 'امتیاز خام شمارش مکعب‌ها باید ۰ تا ۶ باشد',
    levelMax: 6, levelMessage: 'شمارهٔ مرحلهٔ شمارش مکعب‌ها باید ۱ تا ۶ باشد', keys: CountingBoxesCompletedMetricKeys
  },
  {
    slug: 'challenge-10-seconds-fa', scoreMax: 180000, scoreMessage: 'امتیاز خام توقف در ده ثانیه باید حداکثر ۱۸۰٬۰۰۰ باشد',
    levelFixed: 1, levelMessage: 'شمارهٔ مرحلهٔ توقف در ده ثانیه همیشه ۱ است', keys: Challenge10CompletedMetricKeys
  }
];

// ─── جدول حذف کلیدهای بیگانه در transform (عین شاخه‌های پیشین؛ قرارداد §2 رأی ۳ و §5-۱۲) ───
// برای هر بازی فهرست «حذف‌ها» عیناً از شاخه‌های destructuring پیشین استخراج شده (استخراج مکانیکی، نه دستی).
// الگوی آبشاری همان گذشته است: هر شاخه فقط کلیدهای شناخته‌شده در زمان نوشتنِ همان شاخه را حذف می‌کند —
// کلیدهای افزودهٔ موج‌های بعدی در شاخه‌های قدیمی‌تر باقی می‌مانند (رفتار پین‌شده؛ اثبات: هارنس پاریتی).
const GAME_METRIC_DROPS: Record<string, readonly string[]> = {
  'stop-signal-fa': [
    'srt_median_ms', 'srt_fastest_ms', 'srt_omissions', 'srt_trials', 'srt_omission_rate',
    'pr_on_target_mean', 'pr_on_target_round1', 'pr_on_target_round2', 'nb_n_level', 'nb_scored',
    'nb_correct', 'nb_hits', 'nb_misses', 'nb_false_alarms', 'nb_accuracy', 'tr_wrong_taps',
    'tr_long_pauses', 'tr_steps_total', 'vg_hits', 'vg_commissions', 'vg_omissions', 'vg_nogo',
    'vg_inhib_rate', 'vg_omission_rate', 'sd_detail', 'sd_level'
  ],
  'alertness-fa': [
    'ssrt_ms', 'ssrt_valid', 'stop_rate', 'go_count', 'stop_count', 'final_ssd_ms',
    'median_go_rt_ms', 'pr_on_target_mean', 'pr_on_target_round1', 'pr_on_target_round2',
    'nb_n_level', 'nb_scored', 'nb_correct', 'nb_hits', 'nb_misses', 'nb_false_alarms',
    'nb_accuracy', 'tr_wrong_taps', 'tr_long_pauses', 'tr_steps_total', 'vg_hits',
    'vg_commissions', 'vg_omissions', 'vg_nogo', 'vg_inhib_rate', 'vg_omission_rate',
    'sd_detail', 'sd_level'
  ],
  'pursuit-rotor-fa': [
    'ssrt_ms', 'ssrt_valid', 'stop_rate', 'go_count', 'stop_count', 'final_ssd_ms',
    'median_go_rt_ms', 'srt_median_ms', 'srt_fastest_ms', 'srt_omissions', 'srt_trials',
    'srt_omission_rate', 'nb_n_level', 'nb_scored', 'nb_correct', 'nb_hits', 'nb_misses',
    'nb_false_alarms', 'nb_accuracy', 'tr_wrong_taps', 'tr_long_pauses', 'tr_steps_total',
    'vg_hits', 'vg_commissions', 'vg_omissions', 'vg_nogo', 'vg_inhib_rate', 'vg_omission_rate',
    'sd_detail', 'sd_level'
  ],
  'spatial-nback-fa': [
    'ssrt_ms', 'ssrt_valid', 'stop_rate', 'go_count', 'stop_count', 'final_ssd_ms',
    'median_go_rt_ms', 'srt_median_ms', 'srt_fastest_ms', 'srt_omissions', 'srt_trials',
    'srt_omission_rate', 'pr_on_target_mean', 'pr_on_target_round1', 'pr_on_target_round2',
    'tr_wrong_taps', 'tr_long_pauses', 'tr_steps_total', 'vg_hits', 'vg_commissions',
    'vg_omissions', 'vg_nogo', 'vg_inhib_rate', 'vg_omission_rate', 'stars', 'sd_detail',
    'sd_level'
  ],
  'trail-fa': [
    'ssrt_ms', 'ssrt_valid', 'stop_rate', 'go_count', 'stop_count', 'final_ssd_ms',
    'median_go_rt_ms', 'srt_median_ms', 'srt_fastest_ms', 'srt_omissions', 'srt_trials',
    'srt_omission_rate', 'pr_on_target_mean', 'pr_on_target_round1', 'pr_on_target_round2',
    'nb_n_level', 'nb_scored', 'nb_correct', 'nb_hits', 'nb_misses', 'nb_false_alarms',
    'nb_accuracy', 'vg_hits', 'vg_commissions', 'vg_omissions', 'vg_nogo', 'vg_inhib_rate',
    'vg_omission_rate', 'sd_detail', 'sd_level'
  ],
  'pinball-recall-fa': [
    'ssrt_ms', 'ssrt_valid', 'stop_rate', 'go_count', 'stop_count', 'final_ssd_ms',
    'median_go_rt_ms', 'srt_median_ms', 'srt_fastest_ms', 'srt_omissions', 'srt_trials',
    'srt_omission_rate', 'pr_on_target_mean', 'pr_on_target_round1', 'pr_on_target_round2',
    'nb_n_level', 'nb_scored', 'nb_correct', 'nb_hits', 'nb_misses', 'nb_false_alarms',
    'nb_accuracy', 'tr_wrong_taps', 'tr_long_pauses', 'tr_steps_total', 'vg_hits',
    'vg_commissions', 'vg_omissions', 'vg_nogo', 'vg_inhib_rate', 'vg_omission_rate', 'stars',
    'sd_detail', 'sd_level'
  ],
  'train-of-thoughts-fa': [
    'ssrt_ms', 'ssrt_valid', 'stop_rate', 'go_count', 'stop_count', 'final_ssd_ms',
    'median_go_rt_ms', 'srt_median_ms', 'srt_fastest_ms', 'srt_omissions', 'srt_trials',
    'srt_omission_rate', 'pr_on_target_mean', 'pr_on_target_round1', 'pr_on_target_round2',
    'nb_n_level', 'nb_scored', 'nb_correct', 'nb_hits', 'nb_misses', 'nb_false_alarms',
    'nb_accuracy', 'tr_wrong_taps', 'tr_long_pauses', 'tr_steps_total', 'pb_rounds', 'pb_hits',
    'pb_misses', 'pb_accuracy', 'pb_score', 'pb_best_size', 'pb_best_bumpers', 'vg_hits',
    'vg_commissions', 'vg_omissions', 'vg_nogo', 'vg_inhib_rate', 'vg_omission_rate', 'stars',
    'sd_detail', 'sd_level'
  ],
  'vigilance-fa': [
    'ssrt_ms', 'ssrt_valid', 'stop_rate', 'go_count', 'stop_count', 'final_ssd_ms',
    'median_go_rt_ms', 'srt_median_ms', 'srt_fastest_ms', 'srt_omissions', 'srt_trials',
    'srt_omission_rate', 'pr_on_target_mean', 'pr_on_target_round1', 'pr_on_target_round2',
    'nb_n_level', 'nb_scored', 'nb_correct', 'nb_hits', 'nb_misses', 'nb_false_alarms',
    'nb_accuracy', 'tr_wrong_taps', 'tr_long_pauses', 'tr_steps_total', 'sd_detail', 'sd_level'
  ],
  'schulte-table-fa': [
    'ssrt_ms', 'ssrt_valid', 'stop_rate', 'go_count', 'stop_count', 'final_ssd_ms',
    'median_go_rt_ms', 'srt_median_ms', 'srt_fastest_ms', 'srt_omissions', 'srt_trials',
    'srt_omission_rate', 'pr_on_target_mean', 'pr_on_target_round1', 'pr_on_target_round2',
    'nb_n_level', 'nb_scored', 'nb_correct', 'nb_hits', 'nb_misses', 'nb_false_alarms',
    'nb_accuracy', 'tr_wrong_taps', 'tr_long_pauses', 'tr_steps_total', 'pb_rounds', 'pb_hits',
    'pb_misses', 'pb_accuracy', 'pb_score', 'pb_best_size', 'pb_best_bumpers', 'tt_correct',
    'tt_wrong', 'tt_trains', 'tt_accuracy', 'tt_score', 'vg_hits', 'vg_commissions',
    'vg_omissions', 'vg_nogo', 'vg_inhib_rate', 'vg_omission_rate', 'bm_moves', 'bm_pairs',
    'bm_level', 'ft_hits', 'ft_wrong', 'ft_missed', 'ft_rounds', 'ft_level', 'fg_top_level',
    'fg_rounds_done', 'fg_wrong_taps', 'ps_trials', 'ps_both_correct', 'ps_vehicle_correct',
    'ps_location_correct', 'ps_field_level', 'ps_fastest_ms', 'rs_wrong_taps', 'sd_detail',
    'sd_level'
  ],
  'rotating-schulte-fa': [
    'ssrt_ms', 'ssrt_valid', 'stop_rate', 'go_count', 'stop_count', 'final_ssd_ms',
    'median_go_rt_ms', 'srt_median_ms', 'srt_fastest_ms', 'srt_omissions', 'srt_trials',
    'srt_omission_rate', 'pr_on_target_mean', 'pr_on_target_round1', 'pr_on_target_round2',
    'nb_n_level', 'nb_scored', 'nb_correct', 'nb_hits', 'nb_misses', 'nb_false_alarms',
    'nb_accuracy', 'tr_wrong_taps', 'tr_long_pauses', 'tr_steps_total', 'pb_rounds', 'pb_hits',
    'pb_misses', 'pb_accuracy', 'pb_score', 'pb_best_size', 'pb_best_bumpers', 'tt_correct',
    'tt_wrong', 'tt_trains', 'tt_accuracy', 'tt_score', 'vg_hits', 'vg_commissions',
    'vg_omissions', 'vg_nogo', 'vg_inhib_rate', 'vg_omission_rate', 'bm_moves', 'bm_pairs',
    'bm_level', 'ft_hits', 'ft_wrong', 'ft_missed', 'ft_rounds', 'ft_level', 'fg_top_level',
    'fg_rounds_done', 'fg_wrong_taps', 'ps_trials', 'ps_both_correct', 'ps_vehicle_correct',
    'ps_location_correct', 'ps_field_level', 'ps_fastest_ms', 'st_wrong_taps', 'sd_detail',
    'sd_level'
  ],
  'baby-animal-fa': [
    'ssrt_ms', 'ssrt_valid', 'stop_rate', 'go_count', 'stop_count', 'final_ssd_ms',
    'median_go_rt_ms', 'srt_median_ms', 'srt_fastest_ms', 'srt_omissions', 'srt_trials',
    'srt_omission_rate', 'pr_on_target_mean', 'pr_on_target_round1', 'pr_on_target_round2',
    'nb_n_level', 'nb_scored', 'nb_correct', 'nb_hits', 'nb_misses', 'nb_false_alarms',
    'nb_accuracy', 'tr_wrong_taps', 'tr_long_pauses', 'tr_steps_total', 'pb_rounds', 'pb_hits',
    'pb_misses', 'pb_accuracy', 'pb_score', 'pb_best_size', 'pb_best_bumpers', 'tt_correct',
    'tt_wrong', 'tt_trains', 'tt_accuracy', 'tt_score', 'vg_hits', 'vg_commissions',
    'vg_omissions', 'vg_nogo', 'vg_inhib_rate', 'vg_omission_rate', 'st_wrong_taps',
    'rs_wrong_taps', 'ft_hits', 'ft_wrong', 'ft_missed', 'ft_rounds', 'ft_level', 'fg_top_level',
    'fg_rounds_done', 'fg_wrong_taps', 'ps_trials', 'ps_both_correct', 'ps_vehicle_correct',
    'ps_location_correct', 'ps_field_level', 'ps_fastest_ms', 'sd_detail', 'sd_level'
  ],
  'fish-trace-fa': [
    'ssrt_ms', 'ssrt_valid', 'stop_rate', 'go_count', 'stop_count', 'final_ssd_ms',
    'median_go_rt_ms', 'srt_median_ms', 'srt_fastest_ms', 'srt_omissions', 'srt_trials',
    'srt_omission_rate', 'pr_on_target_mean', 'pr_on_target_round1', 'pr_on_target_round2',
    'nb_n_level', 'nb_scored', 'nb_correct', 'nb_hits', 'nb_misses', 'nb_false_alarms',
    'nb_accuracy', 'tr_wrong_taps', 'tr_long_pauses', 'tr_steps_total', 'pb_rounds', 'pb_hits',
    'pb_misses', 'pb_accuracy', 'pb_score', 'pb_best_size', 'pb_best_bumpers', 'tt_correct',
    'tt_wrong', 'tt_trains', 'tt_accuracy', 'tt_score', 'vg_hits', 'vg_commissions',
    'vg_omissions', 'vg_nogo', 'vg_inhib_rate', 'vg_omission_rate', 'st_wrong_taps',
    'rs_wrong_taps', 'bm_moves', 'bm_pairs', 'bm_level', 'fg_top_level', 'fg_rounds_done',
    'fg_wrong_taps', 'ps_trials', 'ps_both_correct', 'ps_vehicle_correct', 'ps_location_correct',
    'ps_field_level', 'ps_fastest_ms', 'sd_detail', 'sd_level'
  ],
  'frog-memory-fa': [
    'ssrt_ms', 'ssrt_valid', 'stop_rate', 'go_count', 'stop_count', 'final_ssd_ms',
    'median_go_rt_ms', 'srt_median_ms', 'srt_fastest_ms', 'srt_omissions', 'srt_trials',
    'srt_omission_rate', 'pr_on_target_mean', 'pr_on_target_round1', 'pr_on_target_round2',
    'nb_n_level', 'nb_scored', 'nb_correct', 'nb_hits', 'nb_misses', 'nb_false_alarms',
    'nb_accuracy', 'tr_wrong_taps', 'tr_long_pauses', 'tr_steps_total', 'pb_rounds', 'pb_hits',
    'pb_misses', 'pb_accuracy', 'pb_score', 'pb_best_size', 'pb_best_bumpers', 'tt_correct',
    'tt_wrong', 'tt_trains', 'tt_accuracy', 'tt_score', 'vg_hits', 'vg_commissions',
    'vg_omissions', 'vg_nogo', 'vg_inhib_rate', 'vg_omission_rate', 'st_wrong_taps',
    'rs_wrong_taps', 'bm_moves', 'bm_pairs', 'bm_level', 'ft_hits', 'ft_wrong', 'ft_missed',
    'ft_rounds', 'ft_level', 'ps_trials', 'ps_both_correct', 'ps_vehicle_correct',
    'ps_location_correct', 'ps_field_level', 'ps_fastest_ms', 'sd_detail', 'sd_level'
  ],
  'peripheral-speed-fa': [
    'ssrt_ms', 'ssrt_valid', 'stop_rate', 'go_count', 'stop_count', 'final_ssd_ms',
    'median_go_rt_ms', 'srt_median_ms', 'srt_fastest_ms', 'srt_omissions', 'srt_trials',
    'srt_omission_rate', 'pr_on_target_mean', 'pr_on_target_round1', 'pr_on_target_round2',
    'nb_n_level', 'nb_scored', 'nb_correct', 'nb_hits', 'nb_misses', 'nb_false_alarms',
    'nb_accuracy', 'tr_wrong_taps', 'tr_long_pauses', 'tr_steps_total', 'pb_rounds', 'pb_hits',
    'pb_misses', 'pb_accuracy', 'pb_score', 'pb_best_size', 'pb_best_bumpers', 'tt_correct',
    'tt_wrong', 'tt_trains', 'tt_accuracy', 'tt_score', 'vg_hits', 'vg_commissions',
    'vg_omissions', 'vg_nogo', 'vg_inhib_rate', 'vg_omission_rate', 'st_wrong_taps',
    'rs_wrong_taps', 'bm_moves', 'bm_pairs', 'bm_level', 'ft_hits', 'ft_wrong', 'ft_missed',
    'ft_rounds', 'ft_level', 'ps_trials', 'ps_both_correct', 'ps_vehicle_correct',
    'ps_location_correct', 'ps_field_level', 'ps_fastest_ms', 'cb_correct', 'cb_rounds',
    'cb_blocks', 'cb_level', 'c10_error_ms', 'c10_result_ms', 'c10_mode', 'sd_detail',
    'sd_level'
  ],
  'counting-boxes-fa': [
    'ssrt_ms', 'ssrt_valid', 'stop_rate', 'go_count', 'stop_count', 'final_ssd_ms',
    'median_go_rt_ms', 'srt_median_ms', 'srt_fastest_ms', 'srt_omissions', 'srt_trials',
    'srt_omission_rate', 'pr_on_target_mean', 'pr_on_target_round1', 'pr_on_target_round2',
    'nb_n_level', 'nb_scored', 'nb_correct', 'nb_hits', 'nb_misses', 'nb_false_alarms',
    'nb_accuracy', 'tr_wrong_taps', 'tr_long_pauses', 'tr_steps_total', 'pb_rounds', 'pb_hits',
    'pb_misses', 'pb_accuracy', 'pb_score', 'pb_best_size', 'pb_best_bumpers', 'tt_correct',
    'tt_wrong', 'tt_trains', 'tt_accuracy', 'tt_score', 'vg_hits', 'vg_commissions',
    'vg_omissions', 'vg_nogo', 'vg_inhib_rate', 'vg_omission_rate', 'st_wrong_taps',
    'rs_wrong_taps', 'bm_moves', 'bm_pairs', 'bm_level', 'ft_hits', 'ft_wrong', 'ft_missed',
    'ft_rounds', 'ft_level', 'fg_top_level', 'fg_rounds_done', 'fg_wrong_taps', 'ps_trials',
    'ps_both_correct', 'ps_vehicle_correct', 'ps_location_correct', 'ps_field_level',
    'ps_fastest_ms', 'c10_error_ms', 'c10_result_ms', 'c10_mode', 'sd_detail', 'sd_level'
  ],
  'challenge-10-seconds-fa': [
    'ssrt_ms', 'ssrt_valid', 'stop_rate', 'go_count', 'stop_count', 'final_ssd_ms',
    'median_go_rt_ms', 'srt_median_ms', 'srt_fastest_ms', 'srt_omissions', 'srt_trials',
    'srt_omission_rate', 'pr_on_target_mean', 'pr_on_target_round1', 'pr_on_target_round2',
    'nb_n_level', 'nb_scored', 'nb_correct', 'nb_hits', 'nb_misses', 'nb_false_alarms',
    'nb_accuracy', 'tr_wrong_taps', 'tr_long_pauses', 'tr_steps_total', 'pb_rounds', 'pb_hits',
    'pb_misses', 'pb_accuracy', 'pb_score', 'pb_best_size', 'pb_best_bumpers', 'tt_correct',
    'tt_wrong', 'tt_trains', 'tt_accuracy', 'tt_score', 'vg_hits', 'vg_commissions',
    'vg_omissions', 'vg_nogo', 'vg_inhib_rate', 'vg_omission_rate', 'st_wrong_taps',
    'rs_wrong_taps', 'bm_moves', 'bm_pairs', 'bm_level', 'ft_hits', 'ft_wrong', 'ft_missed',
    'ft_rounds', 'ft_level', 'fg_top_level', 'fg_rounds_done', 'fg_wrong_taps', 'ps_trials',
    'ps_both_correct', 'ps_vehicle_correct', 'ps_location_correct', 'ps_field_level',
    'ps_fastest_ms', 'cb_correct', 'cb_rounds', 'cb_blocks', 'cb_level', 'sd_detail', 'sd_level'
  ]
};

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
  const rule = GAME_RESULT_RULES.find((r) => r.slug === v.game_slug);
  if (!rule) {
    if (!v.game_slug.startsWith('sd-')) return; // اسلاگ ناشناخته: قواعد مرحله‌محور اعمال نمی‌شود؛ مرجع درستیِ اسلاگ سرویس است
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
  if (v.score_raw !== null && v.score_raw > rule.scoreMax) {
    ctx.addIssue({ code: 'custom', message: rule.scoreMessage, path: ['score_raw'] });
  }
  if (rule.levelFixed !== undefined) {
    if (v.level_index !== null && v.level_index !== rule.levelFixed) {
      ctx.addIssue({ code: 'custom', message: rule.levelMessage ?? '', path: ['level_index'] });
    }
  } else if (rule.levelMax !== undefined && v.level_index !== null && v.level_index > rule.levelMax) {
    ctx.addIssue({ code: 'custom', message: rule.levelMessage ?? '', path: ['level_index'] });
  }
  if (v.end_state !== 'completed') return;
  if (v.level_index === null) {
    ctx.addIssue({ code: 'custom', message: rule.missingLevelMessage ?? 'شمارهٔ مرحله برای پایان موفق اجباری است', path: ['level_index'] });
  }
  for (const key of rule.keys) {
    if ((v.metrics as Record<string, unknown>)[key] === undefined) {
      ctx.addIssue({ code: 'custom', message: `سنجهٔ ${key} برای پایان موفق اجباری است`, path: ['metrics', key] });
    }
  }
}).transform((v) => {
  // کلید سنجهٔ بازی دیگر حتی اگر معتبر باشد در parse زنده می‌ماند (پارشیال تخت هر سه دسته را می‌شناسد)؛
  // حذف بازی‌محور پیش از stringify سرویس — این‌بار با جدول حذف تک‌ردیفی هر بازی (عین شاخه‌های destructuring پیشین).
  if (v.game_slug.startsWith('sd-')) {
    // سیناپس‌دوجو: فقط کلیدهای sd_* می‌مانند (sd_detail اجباری است و حذف نمی‌شود)
    const out: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(v.metrics)) {
      if (key === 'sd_detail' || key.startsWith('sd_')) out[key] = val;
    }
    return { ...v, metrics: out as typeof v.metrics };
  }
  const drops = GAME_METRIC_DROPS[v.game_slug];
  if (!drops) return v; // اسلاگ ناشناخته: بدون حذف — عین شاخهٔ پیشین
  const dropSet = new Set(drops);
  const out: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(v.metrics)) {
    if (!dropSet.has(key)) out[key] = val;
  }
  // پهن‌کردن نوع به پارشیال کامل — هم‌الگوی شاخهٔ sd-؛ وگرنه اجتماع شاخه‌ها به کوچک‌ترین شکل فرومی‌کاهد
  return { ...v, metrics: out as typeof v.metrics };
});
