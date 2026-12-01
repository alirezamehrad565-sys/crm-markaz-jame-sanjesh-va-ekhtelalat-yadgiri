import { describe, it, expect } from 'vitest';
import { schoolYearOfYmd, currentSchoolYear } from '../time';

describe('سال تحصیلی مهر-محور', () => {
  it('مهر به بعد → سال جلالی جاری', () => {
    expect(schoolYearOfYmd('2026-09-25')).toBe(1405);
    expect(schoolYearOfYmd('2026-11-20')).toBe(1405);
    expect(schoolYearOfYmd('2026-12-31')).toBe(1405);
    expect(schoolYearOfYmd('2026-01-10')).toBe(1404);
  });

  it('فروردین تا شهریور → سال قبل', () => {
    expect(schoolYearOfYmd('2026-03-25')).toBe(1404);
    expect(schoolYearOfYmd('2026-09-01')).toBe(1404);
    expect(schoolYearOfYmd('2026-08-20')).toBe(1404);
  });

  it('currentSchoolYear رشتهٔ سالِ امروزِ تهران است', () => {
    expect(currentSchoolYear(new Date('2026-11-20T09:00:00Z'))).toBe('1405');
    expect(currentSchoolYear(new Date('2026-06-15T09:00:00Z'))).toBe('1404');
  });
});
