import { describe, it, expect } from 'vitest';
import { PURPOSE_FA, QUALITY_FA, TERM_FA, VALIDITY_FA, metricUnitFa } from '../glossary';
import { ARCADE_TREND_METRICS } from '../report';

/* پوشش کامل واژه‌نامهٔ گزارش — سنجهٔ اصلی هر ۱۴ تمرین برچسب دارند (بازخورد درمانگر:
 * برچسب فارسی + اصطلاح فنی در پرانتز، بدون واژهٔ transliteratedِ بی‌توضیح). */

const TREND_KEYS = [
  'srt_median_ms', 'vg_inhib_rate', 'nb_accuracy', 'sd_level',
  'ssrt_ms', 'tr_wrong_taps', 'pr_on_target_mean', 'pb_accuracy', 'tt_accuracy',
  'bm_moves', 'ft_hits', 'fg_top_level', 'ps_both_correct', 'cb_correct', 'c10_error_ms'
] as const;

describe('واژه‌نامهٔ گزارش — TERM_FA', () => {
  it('هر ۱۵ سنجهٔ روند (سنجهٔ اصلی تمرین‌ها) برچسب دارند', () => {
    expect(ARCADE_TREND_METRICS).toEqual(TREND_KEYS);
    for (const key of TREND_KEYS) {
      expect(TERM_FA[key], `برچسب برای ${key}`).toBeTruthy();
    }
  });

  it('برچسب‌های پین‌شدهٔ واژه‌نامه — الگوی «فارسی (اصطلاح فنی)»', () => {
    expect(TERM_FA.commission_pct).toBe('خطای پاسخ به غیرهدف (کمیسیون)');
    expect(TERM_FA.omission_pct).toBe('خطای حذف (اومیشن)');
    expect(TERM_FA.srt_median_ms).toBe('میانهٔ زمان واکنش (RT)');
    expect(TERM_FA.srt_omission_rate).toBe('خطای حذف (اومیشن)');
    expect(TERM_FA.vg_inhib_rate).toBe('نرخ مهار پاسخ نادرست');
    expect(TERM_FA.vg_omission_rate).toBe('خطای حذف (اومیشن)');
    expect(TERM_FA.ssrt_ms).toBe('زمان ایست پاسخ (SSRT)');
    expect(TERM_FA.stop_rate).toBe('نرخ ایست موفق');
    expect(TERM_FA.nb_n_level).toBe('سطح ان‌بک');
    expect(TERM_FA.nb_accuracy).toBe('دقت ان‌بک');
    expect(TERM_FA.sd_level).toBe('سطح تمرین باشگاه');
    expect(TERM_FA.sd_detail).toBe('شرح سطح تمرین');
    expect(TERM_FA.tt_correct).toBe('تحویل درست قطار');
    expect(TERM_FA.tt_accuracy).toBe('دقت رساندن قطار');
    expect(TERM_FA.tt_wrong).toBe('تحویل نادرست قطار');
    expect(TERM_FA.pb_accuracy).toBe('دقت پیش‌گویی مسیر');
    expect(TERM_FA.tr_wrong_taps).toBe('خطای لمس نادرست مسیر');
    expect(TERM_FA.pr_on_target_mean).toBe('میانهٔ ماندن روی هدف');
    expect(TERM_FA.c10_error_ms).toBe('خطای زمان در توقف ده ثانیه');
    expect(TERM_FA.cb_correct).toBe('پاسخ درست شمارش مکعب‌ها');
    expect(TERM_FA.score_raw).toBe('امتیاز تمرین');
    expect(TERM_FA.mm_flips).toBe('شمار برگرداندن کارت');
    expect(TERM_FA.tg_levels_done).toBe('پازل‌های انجام‌شده');
    expect(TERM_FA.levels_done).toBe('مرحله‌های انجام‌شده');
    expect(TERM_FA.best_tile).toBe('بزرگ‌ترین کاشی');
    expect(Object.keys(TERM_FA)).toHaveLength(29);
  });

  it('واژهٔ transliteratedِ بی‌توضیح (اُمیشن) در هیچ برچسبی نیست', () => {
    for (const label of Object.values(TERM_FA)) {
      expect(label.includes('اُمیشن')).toBe(false);
      expect(label.includes('میانگین واکنش')).toBe(false);
    }
  });
});

describe('واژه‌نامهٔ گزارش — وضعیت و واحد', () => {
  it('هدف، اعتبار و کیفیت به فارسی برچسب می‌خورند', () => {
    expect(PURPOSE_FA.training).toBe('تمرینی');
    expect(PURPOSE_FA.assessment).toBe('ارزیابی');
    expect(VALIDITY_FA.valid).toBe('معتبر');
    expect(VALIDITY_FA.partial).toBe('نیمه‌معتبر');
    expect(VALIDITY_FA.invalid).toBe('نامعتبر');
    expect(QUALITY_FA.explainable).toBe('قابل اتکا');
    expect(QUALITY_FA.needs_caution).toBe('نیازمند احتیاط');
    expect(QUALITY_FA.incomplete_or_invalid).toBe('ناقص/نامعتبر');
  });

  it('واحدها برای هر نوع سنجه تعریف شده‌اند', () => {
    expect(metricUnitFa.percent).toBe('درصد');
    expect(metricUnitFa.ms).toBe('میلی‌ثانیه');
    expect(metricUnitFa.count).toBe('شمار');
    expect(metricUnitFa.score).toBe('امتیاز');
  });
});
