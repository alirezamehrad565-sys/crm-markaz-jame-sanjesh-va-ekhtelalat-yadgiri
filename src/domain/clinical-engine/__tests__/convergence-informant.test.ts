import { describe, expect, it } from 'vitest';
import { convergenceSourceOfEvent, convergenceSourceOfTool } from '../convergence';

describe('convergenceSourceOfEvent — منبع هم‌گرایی بر پایه پرکننده واقعی', () => {
  it('ce-odd-criteria-v1 پرشده توسط والد → خانواده', () => {
    expect(convergenceSourceOfEvent('ce-odd-criteria-v1', { informantRole: 'parent' })).toBe('family');
  });

  it('ce-odd-criteria-v1 پرشده توسط معلم → مدرسه', () => {
    expect(convergenceSourceOfEvent('ce-odd-criteria-v1', { informantRole: 'teacher' })).toBe('teacher');
  });

  it('نقش تهی، رویداد تهی یا بدون نقش → نگاشت ابزار (چک‌لیست ملاکی) بدون تغییر', () => {
    expect(convergenceSourceOfEvent('ce-odd-criteria-v1', { informantRole: null })).toBe('clinician');
    expect(convergenceSourceOfEvent('ce-odd-criteria-v1', null)).toBe('clinician');
    expect(convergenceSourceOfEvent('ce-odd-criteria-v1', undefined)).toBe('clinician');
    expect(convergenceSourceOfEvent('ce-odd-criteria-v1', {})).toBe('clinician');
  });

  it('نقش متخصص روی پروب → پروب عملکردی؛ نقش self → نگاشت ابزار', () => {
    expect(convergenceSourceOfEvent('ce-probe-read-v2', { informantRole: 'clinician' })).toBe('probe');
    expect(convergenceSourceOfEvent('ce-probe-read-v2', { informantRole: 'self' })).toBe('probe');
  });

  it('ابزار ناشناخته با نقش والد → خانواده؛ بدون نقش → null', () => {
    expect(convergenceSourceOfEvent('ce-not-a-tool', { informantRole: 'parent' })).toBe('family');
    expect(convergenceSourceOfEvent('ce-not-a-tool', { informantRole: null })).toBeNull();
  });

  it('تابع پیشین convergenceSourceOfTool دست‌نخورده می‌ماند', () => {
    expect(convergenceSourceOfTool('ce-odd-criteria-v1')).toBe('clinician');
    expect(convergenceSourceOfTool('ce-probe-read-v2')).toBe('probe');
    expect(convergenceSourceOfTool('ce-not-a-tool')).toBeNull();
  });
});
