/* واژه‌نامهٔ گزارش درمانگر — برچسب فارسی سنجه‌ها با اصطلاح فنی در پرانتز
 * (الگوی مصوب بازخورد درمانگر: «خطای حذف (اومیشن)»). تک‌منبع برچسب‌های سرور در
 * گزارش چاپی؛ ماژول مرورگر games-console.js نگاشت خودش را دارد و از اینجا ایمپورت نمی‌شود. */

import type { MetricUnit, SessionValidity } from './types';
import type { QualityVerdict } from './quality';

/** کلید سنجه → برچسب فارسی با اصطلاح فنی در پرانتز؛ کلید ناشناخته برنمی‌گردد (caller fallback). */
export const TERM_FA: Record<string, string> = {
  commission_pct: 'خطای پاسخ به غیرهدف (کمیسیون)',
  omission_pct: 'خطای حذف (اومیشن)',
  srt_median_ms: 'میانهٔ زمان واکنش (RT)',
  srt_omission_rate: 'خطای حذف (اومیشن)',
  vg_inhib_rate: 'نرخ مهار پاسخ نادرست',
  vg_omission_rate: 'خطای حذف (اومیشن)',
  ssrt_ms: 'زمان ایست پاسخ (SSRT)',
  stop_rate: 'نرخ ایست موفق',
  nb_n_level: 'سطح ان‌بک',
  nb_accuracy: 'دقت ان‌بک',
  sd_level: 'سطح تمرین باشگاه',
  sd_detail: 'شرح سطح تمرین',
  tt_correct: 'تحویل درست قطار',
  tt_accuracy: 'دقت رساندن قطار',
  tt_wrong: 'تحویل نادرست قطار',
  pb_accuracy: 'دقت پیش‌گویی مسیر',
  tr_wrong_taps: 'خطای لمس نادرست مسیر',
  pr_on_target_mean: 'میانهٔ ماندن روی هدف',
  /* موج ۱.۲۷.۱۶۲ — چهار بازی تازهٔ §۸ سند ممیزی */
  bm_moves: 'شمار حرکت جفت‌یابی',
  ft_hits: 'ماهی هدف پیدا شده',
  fg_top_level: 'بالاترین مرحلهٔ پرش قورباغه',
  ps_both_correct: 'آزمود کامل مرکز و پیرامون',
  /* موج ۱.۲۷.۱۶۳ — دو کاندید میانهٔ §۸ سند ممیزی کتابخانه */
  cb_correct: 'پاسخ درست شمارش مکعب‌ها',
  c10_error_ms: 'خطای زمان در توقف ده ثانیه',
  score_raw: 'امتیاز تمرین',
  mm_flips: 'شمار برگرداندن کارت',
  tg_levels_done: 'پازل‌های انجام‌شده',
  levels_done: 'مرحله‌های انجام‌شده',
  best_tile: 'بزرگ‌ترین کاشی'
};

export const PURPOSE_FA: Record<string, string> = {
  training: 'تمرینی',
  assessment: 'ارزیابی'
};

export const VALIDITY_FA: Record<SessionValidity, string> = {
  valid: 'معتبر',
  partial: 'نیمه‌معتبر',
  invalid: 'نامعتبر'
};

/** عین نگاشت QUALITY در games-console.js (قابل اتکا / نیازمند احتیاط / ناقص-نامعتبر). */
export const QUALITY_FA: Record<QualityVerdict, string> = {
  explainable: 'قابل اتکا',
  needs_caution: 'نیازمند احتیاط',
  incomplete_or_invalid: 'ناقص/نامعتبر'
};

export const metricUnitFa: Record<MetricUnit, string> = {
  percent: 'درصد',
  ms: 'میلی‌ثانیه',
  count: 'شمار',
  score: 'امتیاز'
};
