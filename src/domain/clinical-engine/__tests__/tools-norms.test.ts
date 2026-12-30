import { describe, expect, it } from 'vitest';
import { ALPHA_15S_NORM, DIGITS_2MIN_NORM, WCPM_NORM_50TH } from '../instruments';
import {
  ALPHA_15S_NORM as ALPHA_FROM_TOOLS,
  DIGITS_2MIN_NORM as DIGITS_FROM_TOOLS,
  PROBE_DANGER_RATIO,
  PROBE_NORM_CONFIG,
  WCPM_NORM_50TH as WCPM_FROM_TOOLS,
  analyzeToolEvent,
  toolOf
} from '@domain/tools';

describe('کانفیگ legacyV۱ — برابری بایت‌به‌بایت با ملاک نسخه ۱', () => {
  it('legacyV1.wcpm50 دقیقاً مقادیر ثابت فعلی است', () => {
    expect(PROBE_NORM_CONFIG.legacyV1.wcpm50).toEqual({
      'اول': 60, 'دوم': 89, 'سوم': 107, 'چهارم': 123, 'پنجم': 139, 'ششم': 150, 'هفتم': 150, 'هشتم': 150
    });
  });

  it('legacyV1.alpha15s دقیقاً مقادیر ثابت فعلی است', () => {
    expect(PROBE_NORM_CONFIG.legacyV1.alpha15s).toEqual({
      'اول': 20, 'دوم': 35, 'سوم': 45, 'چهارم': 50, 'پنجم': 55, 'ششم': 60, 'هفتم': 60, 'هشتم': 60
    });
  });

  it('legacyV1.digits2min دقیقاً مقادیر ثابت فعلی است', () => {
    expect(PROBE_NORM_CONFIG.legacyV1.digits2min).toEqual({
      'اول': 15, 'دوم': 25, 'سوم': 35, 'چهارم': 45, 'پنجم': 55, 'ششم': 55, 'هفتم': 55, 'هشتم': 55
    });
  });

  it('نسبت خطر legacy دقیقاً ۰٫۸ است', () => {
    expect(PROBE_NORM_CONFIG.legacyV1.dangerRatio).toBe(0.8);
    expect(PROBE_DANGER_RATIO).toBe(0.8);
  });
});

describe('instruments.ts — باز-صادر هنجارها از @domain/tools', () => {
  it('WCPM_NORM_50TH صادری از instruments با کانفیگ legacy برابر است', () => {
    expect(WCPM_NORM_50TH).toEqual(WCPM_FROM_TOOLS);
    expect(WCPM_NORM_50TH).toEqual(PROBE_NORM_CONFIG.legacyV1.wcpm50);
    expect(Object.keys(WCPM_NORM_50TH).length).toBe(8);
  });

  it('ALPHA_15S_NORM و DIGITS_2MIN_NORM همان برابری را دارند', () => {
    expect(ALPHA_15S_NORM).toEqual(ALPHA_FROM_TOOLS);
    expect(ALPHA_15S_NORM).toEqual(PROBE_NORM_CONFIG.legacyV1.alpha15s);
    expect(DIGITS_2MIN_NORM).toEqual(DIGITS_FROM_TOOLS);
    expect(DIGITS_2MIN_NORM).toEqual(PROBE_NORM_CONFIG.legacyV1.digits2min);
  });

  it('قاعده danger قاعده‌گذار v۱ با همین مقادیر هنوز سرِ جایش است', () => {
    expect(40).toBeLessThan(WCPM_NORM_50TH['دوم'] * PROBE_DANGER_RATIO);
    expect(WCPM_NORM_50TH['سوم'] * PROBE_DANGER_RATIO).toBeCloseTo(85.6, 10);
  });
});

describe('رجیستری ابزار — اعزام تحلیل و شاخه lifecycle', () => {
  it('تحلیل‌گر v۲ از رجیستری اعزام می‌شود و باند می‌سازد', () => {
    const out = analyzeToolEvent('ce-probe-read-v2', { grade: 'سوم', words_total: 80, errors: 5 });
    expect(out).not.toBeNull();
    expect(out?.dataStatus).toBe('complete');
    expect(out?.band?.color).toBe('ok');
    const write = analyzeToolEvent('ce-probe-write-v2', { grade: 'دوم', dict_words_total: 20, dict_words_correct: 12 });
    expect(write?.band?.color).toBe('danger');
    const calc = analyzeToolEvent('ce-probe-calc-v2', { grade: 'سوم', calc_correct_2min: 18 });
    expect(calc?.score).toBe(100);
  });

  it('کلیدهای v۱ فقط فراداده legacy_readonly با cutoffs کانفیگ‌اند — بدون تحلیل‌گر', () => {
    const read = toolOf('ce-probe-read-v1');
    const write = toolOf('ce-probe-write-v1');
    const calc = toolOf('ce-probe-calc-v1');
    expect(read?.lifecycle).toBe('legacy_readonly');
    expect(write?.lifecycle).toBe('legacy_readonly');
    expect(calc?.lifecycle).toBe('legacy_readonly');
    expect(read?.analyze).toBeUndefined();
    expect(read?.cutoffs.normByGrade).toEqual(PROBE_NORM_CONFIG.legacyV1.wcpm50);
    expect(read?.cutoffs.dangerRatio).toBe(0.8);
    expect(write?.cutoffs.normByGrade).toEqual(PROBE_NORM_CONFIG.legacyV1.alpha15s);
    expect(calc?.cutoffs.normByGrade).toEqual(PROBE_NORM_CONFIG.legacyV1.digits2min);
    expect(analyzeToolEvent('ce-probe-read-v1', { wcpm: 40 })).toBeNull();
  });

  it('کلید ناشناخته null برمی‌گرداند و کلیدهای v۲ فعال‌اند', () => {
    expect(analyzeToolEvent('ce-probe-nope', {})).toBeNull();
    expect(toolOf('ce-probe-nope')).toBeUndefined();
    expect(toolOf('ce-probe-read-v2')?.lifecycle).toBe('active');
    expect(toolOf('ce-probe-write-v2')?.normTag).toBe('estimated_internal');
    expect(toolOf('ce-probe-calc-v2')?.lane).toBe('clinical_evidence');
  });
});
