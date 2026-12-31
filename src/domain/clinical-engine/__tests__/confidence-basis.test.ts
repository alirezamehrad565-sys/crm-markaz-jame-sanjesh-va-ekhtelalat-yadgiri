import { describe, it, expect } from 'vitest';
import { CONFIDENCE_BASIS, confidenceBasisFaOf } from '../confidence-basis';
import { CONFIDENCE_THRESHOLDS } from '../rules';
import type { RankedHypothesis } from '../types';

describe('مبنای اطمینان قابل‌توضیح — confidenceBasisFaOf', () => {
  it('آستانه‌ها از همان CONFIDENCE_THRESHOLDS موتور خوانده می‌شوند', () => {
    expect(CONFIDENCE_BASIS).toEqual({ mediumAt: CONFIDENCE_THRESHOLDS.medium, highAt: CONFIDENCE_THRESHOLDS.high });
    expect(CONFIDENCE_BASIS).toEqual({ mediumAt: 2, highAt: 3.5 });
  });

  it('امتیاز ۲٫۵ با جریمهٔ ۰٫۵: عدد فارسی، شمار قاعده‌ها، بند جریمه، هر دو آستانه و ملاک تحقق‌یافته', () => {
    const s = confidenceBasisFaOf(2.5, 0.5, 3, 2);
    expect(s).toContain('امتیاز ۲٫۵');
    expect(s).toContain('۳ قاعدهٔ فعال');
    expect(s).toContain('جریمهٔ استثنا ۰٫۵');
    expect(s).toContain('آستانهٔ «متوسط» ۲ و «زیاد» ۳٫۵');
    expect(s).toContain('از آستانهٔ «متوسط» گذشته ولی به آستانهٔ «زیاد» نرسیده');
    expect(s).toContain('۲ ملاک تحقق‌یافته');
    expect(s).not.toMatch(/[0-9]/);
    expect(s).not.toContain('.');
  });

  it('زیر آستانهٔ متوسط: جمله صریح می‌گوید به «متوسط» نرسیده', () => {
    const s = confidenceBasisFaOf(1, 0, 1, 0);
    expect(s).toContain('امتیاز ۱');
    expect(s).toContain('به آستانهٔ «متوسط» نرسیده است');
    expect(s).not.toContain('گذشته');
    expect(s).toContain('۰ ملاک تحقق‌یافته');
  });

  it('از آستانهٔ زیاد گذشته: بند هر دو آستانه', () => {
    expect(confidenceBasisFaOf(3.5, 0, 2, 4)).toContain('از هر دو آستانه گذشته است');
    expect(confidenceBasisFaOf(4, 0.8, 2, 1)).toContain('امتیاز ۴');
  });

  it('جریمهٔ صفر: بند جریمهٔ استثنا در جمله نمی‌آید', () => {
    const s = confidenceBasisFaOf(2.5, 0, 3, 2);
    expect(s).not.toContain('جریمه');
    expect(s).toContain('امتیاز ۲٫۵ (۳ قاعدهٔ فعال)');
  });

  it('فیلد اختیاری confidenceBasisFa روی RankedHypothesis جا می‌خورد و اعداد اعشاری را با ممیز فارسی می‌نویسد', () => {
    const h: RankedHypothesis = {
      targetKey: 'dyslexia',
      targetTitle: 'نارساخوانی',
      confidence: 'متوسط',
      score: 2.5,
      evidenceFa: ['الف', 'ب', 'ج'],
      missingFa: [],
      differentialsFa: [],
      criteriaSummary: { met: 2, partial: 0, unknown: 1, notMet: 0 },
      exclusionsFa: [],
      exclusionPenalty: 0.5,
      needsExclusionRuling: false,
      atomIds: [],
      confidenceBasisFa: confidenceBasisFaOf(2.5, 0.5, 3, 2)
    };
    expect(h.confidenceBasisFa).toContain('امتیاز ۲٫۵ (۳ قاعدهٔ فعال، جریمهٔ استثنا ۰٫۵');
  });
});
