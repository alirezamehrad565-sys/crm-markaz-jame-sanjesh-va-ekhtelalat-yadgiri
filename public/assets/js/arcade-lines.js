/*
  arcade-lines.js — خطِ نتیجهٔ فارسیِ فعالیت‌های مستقل (آرکید و باشگاه سیناپس‌دوجو)
  یک تابع خالص مشترک برای دو مصرف‌کننده: خلاصهٔ جلسهٔ درمانگر (views/session-mode.js)
  و پروفایل دانش‌آموز (views/student-profile.js). پیش‌تر همان زنجیرهٔ متن‌سازی در هر دو نما
  با جزئیات واگرا تکرار شده بود؛ اکنون تک‌منبع است و فقط تفاوت‌های چیدمان در فراخواننده می‌ماند:
  پروفایل تاریخ ردیف را پیشوند می‌کند (p.cell-sub) و خلاصهٔ جلسه عنوان کارت را با «—» می‌چسباند.
  قرارداد کلاس نتیجه (انتخاب سبک‌ترین گزینهٔ هم‌ساز در موج جاری): هر دو نما متن را با کلاس
  cell-sub از components.css می‌نشانند — رنگ text-3 و اندازهٔ xs یکسان؛ در خلاصهٔ جلسه این
  کلاس روی span داخل .gmk-sess__summeta می‌نشیند و CSS تازه‌ای لازم ندارد.
  قطعهٔ «ستاره‌ها» تنها در خلاصهٔ جلسه نمایش داده می‌شود (قرارداد آزمون‌شدهٔ پروفایل: بدون ستاره) —
  برای همین در خروجی این تابع نیست و در session-mode.js افزوده می‌شود.
*/

import { fa } from './format.js';

function metricsOf(raw) {
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) return raw;
  if (typeof raw !== 'string' || raw === '') return null;
  try {
    const m = JSON.parse(raw);
    return m && typeof m === 'object' && !Array.isArray(m) ? m : null;
  } catch {
    return null;
  }
}

/* زنجیرهٔ متن‌سازی معیارها — ترتیب شاخه‌ها قرارداد آزمون‌های رفتاری است، جابه‌جا نکنید */
function metricPartsFa(m) {
  const parts = [];
  if (Number.isInteger(m.levels_done) || Number.isInteger(m.moves_total)) {
    if (Number.isInteger(m.levels_done)) parts.push(`${fa(m.levels_done)} سطح`);
    if (Number.isInteger(m.moves_total)) parts.push(`${fa(m.moves_total)} حرکت`);
  } else if (Number.isInteger(m.best_tile)) {
    parts.push(`کاشی ${fa(m.best_tile)}`);
    if (Number.isInteger(m.moves_count)) parts.push(`${fa(m.moves_count)} حرکت`);
  } else if (m.srt_median_ms !== undefined) {
    if (typeof m.srt_median_ms === 'number' && Number.isFinite(m.srt_median_ms)) parts.push(`میانهٔ زمان واکنش (RT) ${fa(m.srt_median_ms)} میلی‌ثانیه`);
    if (typeof m.srt_omission_rate === 'number' && Number.isFinite(m.srt_omission_rate)) parts.push(`خطای حذف (اومیشن) ${fa(Math.round(m.srt_omission_rate * 100))} درصد`);
  } else if (m.mm_flips !== undefined) {
    if (Number.isInteger(m.mm_pairs)) parts.push(`${fa(m.mm_pairs)} جفت`);
    if (Number.isInteger(m.mm_flips)) parts.push(`${fa(m.mm_flips)} برگشت کارت`);
  } else if (m.pr_on_target_mean !== undefined) {
    if (typeof m.pr_on_target_mean === 'number' && Number.isFinite(m.pr_on_target_mean)) parts.push(`همراهی هدف ${fa(m.pr_on_target_mean)} درصد`);
  } else if (m.nb_n_level !== undefined) {
    if (m.nb_n_level === 1) parts.push('یک‌پشتی (ان‌بک)');
    else if (m.nb_n_level === 2) parts.push('دوپشتی (ان‌بک)');
    else if (Number.isInteger(m.nb_n_level)) parts.push(`${fa(m.nb_n_level)}پشتی (ان‌بک)`);
    if (typeof m.nb_accuracy === 'number' && Number.isFinite(m.nb_accuracy)) parts.push(`دقت ${fa(Math.round(m.nb_accuracy * 100))} درصد`);
  } else if (m.tg_levels_done !== undefined) {
    if (Number.isInteger(m.tg_levels_done)) parts.push(`${fa(m.tg_levels_done)} سطح`);
    if (Number.isInteger(m.tg_pieces_total) && Number.isInteger(m.tg_pieces_placed)) parts.push(`${fa(m.tg_pieces_placed)} قطعهٔ جاافتاده`);
  } else if (m.tr_wrong_taps !== undefined) {
    if (Number.isInteger(m.tr_steps_total)) parts.push(`${fa(m.tr_steps_total)} گام`);
    if (Number.isInteger(m.tr_wrong_taps)) parts.push(`${fa(m.tr_wrong_taps)} لمس نادرست`);
  } else if (m.vg_inhib_rate !== undefined) {
    if (typeof m.vg_inhib_rate === 'number' && Number.isFinite(m.vg_inhib_rate)) parts.push(`نرخ مهار پاسخ نادرست ${fa(Math.round(m.vg_inhib_rate * 100))} درصد`);
    if (typeof m.vg_omission_rate === 'number' && Number.isFinite(m.vg_omission_rate)) parts.push(`خطای حذف (اومیشن) ${fa(Math.round(m.vg_omission_rate * 100))} درصد`);
  } else if (m.pb_rounds !== undefined) {
    if (typeof m.pb_accuracy === 'number' && Number.isFinite(m.pb_accuracy)) parts.push(`پیش‌گویی درست ${fa(Math.round(m.pb_accuracy * 100))} درصد`);
    if (Number.isInteger(m.pb_rounds)) parts.push(`${fa(m.pb_rounds)} دور`);
    if (Number.isInteger(m.pb_best_size) && Number.isInteger(m.pb_best_bumpers)) parts.push(`تختهٔ ${fa(m.pb_best_size)}×${fa(m.pb_best_size)}`);
  } else if (m.tt_trains !== undefined) {
    if (Number.isInteger(m.tt_correct) && Number.isInteger(m.tt_trains)) parts.push(`رساندن درست ${fa(m.tt_correct)} از ${fa(m.tt_trains)} قطار`);
    if (typeof m.tt_accuracy === 'number' && Number.isFinite(m.tt_accuracy)) parts.push(`دقت ${fa(Math.round(m.tt_accuracy * 100))} درصد`);
  } else if (m.st_wrong_taps !== undefined) {
    /* موج ۱.۲۷.۱۶۰ — جدول شولته؛ پایان موفق یعنی همهٔ ۲۵ عدد پیدا شده است */
    if (Number.isInteger(m.st_wrong_taps)) parts.push(m.st_wrong_taps === 0 ? 'جدول کامل شد، بی‌خطا' : `${fa(m.st_wrong_taps)} لمس نادرست`);
  } else if (m.rs_wrong_taps !== undefined) {
    /* موج ۱.۲۷.۱۶۰ — شولتهٔ چرخان؛ پایان موفق یعنی همهٔ ۴۲ عدد پیدا شده است */
    if (Number.isInteger(m.rs_wrong_taps)) parts.push(m.rs_wrong_taps === 0 ? 'حلقه‌ها کامل شد، بی‌خطا' : `${fa(m.rs_wrong_taps)} لمس نادرست`);
  } else if (m.bm_moves !== undefined) {
    /* موج ۱.۲۷.۱۶۲ — جفت‌یابی بچه‌جانوران؛ پایان موفق یعنی همهٔ جفت‌ها پیدا شده */
    if (Number.isInteger(m.bm_pairs) && Number.isInteger(m.bm_moves)) parts.push(`${fa(m.bm_pairs)} جفت در ${fa(m.bm_moves)} حرکت`);
  } else if (m.ft_hits !== undefined) {
    /* موج ۱.۲۷.۱۶۲ — ردگیری ماهی درخشان؛ پایان موفق یعنی سه دور کامل شده */
    if (Number.isInteger(m.ft_hits)) parts.push(`${fa(m.ft_hits)} ماهی هدف درست`);
    if (Number.isInteger(m.ft_missed) && m.ft_missed > 0) parts.push(`${fa(m.ft_missed)} جاافتاده`);
  } else if (m.fg_top_level !== undefined) {
    /* موج ۱.۲۷.۱۶۲ — پرش قورباغه؛ پایان موفق یعنی مسیرها تا مرحلهٔ رسیده بازسازی شده */
    if (Number.isInteger(m.fg_top_level)) parts.push(`تا مرحلهٔ ${fa(m.fg_top_level)} از ${fa(9)}`);
  } else if (m.ps_trials !== undefined) {
    /* موج ۱.۲۷.۱۶۲ — نگاه مرکز، نشانهٔ پیرامون؛ پایان موفق یعنی بیست آزمود کامل شده */
    if (Number.isInteger(m.ps_both_correct) && Number.isInteger(m.ps_trials)) parts.push(`${fa(m.ps_both_correct)} از ${fa(m.ps_trials)} آزمودِ کامل`);
  } else if (m.c10_error_ms !== undefined) {
    /* موج ۱.۲۷.۱۶۳ — توقف در ده ثانیه؛ پایان موفق یعنی زمان ثبت‌شده روی نمایشگر فریز شده */
    parts.push(`${fa((m.c10_error_ms / 1000).toFixed(2))} ثانیه خطا نسبت به ده ثانیه`);
  } else if (m.sd_detail !== undefined) {
    parts.push(String(m.sd_detail));
    if (Number.isInteger(m.sd_level)) parts.push(`سطح ${fa(m.sd_level)}`);
  } else if (m.cb_correct !== undefined) {
    /* موج ۱.۲۷.۱۶۳ — شمارش مکعب‌ها؛ پایان موفق یعنی شش سطح کامل شده */
    if (Number.isInteger(m.cb_correct) && Number.isInteger(m.cb_rounds)) parts.push(`${fa(m.cb_correct)} پاسخ درست از ${fa(m.cb_rounds)} سطح`);
  } else {
    if (m.ssrt_valid === 1 && typeof m.ssrt_ms === 'number') parts.push(`زمان ایست ${fa(m.ssrt_ms)} میلی‌ثانیه`);
    if (typeof m.stop_rate === 'number' && Number.isFinite(m.stop_rate)) parts.push(`نرخ ایست ${fa(Math.round(m.stop_rate * 100))} درصد`);
  }
  return parts;
}

/* ردهٔ خط نتیجه از وضعیت پایان و معیارها — metricsRaw رشتهٔ JSON یا شیء آماده می‌پذیرد.
   kind: 'abandoned' ناتمام · 'idle' بی‌نتیجه (completed بی‌معیار یا وضعیت دیگر) · 'done' پایان موفق */
export function arcadeLineOf(endState, metricsRaw) {
  if (endState === 'abandoned') return { kind: 'abandoned', parts: [] };
  if (endState !== 'completed') return { kind: 'idle', parts: [] };
  const m = metricsOf(metricsRaw);
  if (!m) return { kind: 'idle', parts: [] };
  return { kind: 'done', parts: metricPartsFa(m) };
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { arcadeLineOf };
}
