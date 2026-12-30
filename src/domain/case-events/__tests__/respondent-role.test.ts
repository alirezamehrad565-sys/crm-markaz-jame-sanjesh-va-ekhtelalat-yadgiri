import { describe, it, expect } from 'vitest';
import { respondentRoleOf, toolVersionOf, ageAtEventMonthsOf } from '../pure';

const BINDING = { teacher_binding: { name: 'مریم احمدی', teacherId: 'tch-1' } };
const TEACHER_NAME_ONLY = { q1: { value: '۱', label: 'آیتم' }, teacher_name: { value: 'مریم احمدی', label: 'پاسخ معلم' } };

describe('respondentRoleOf — تقدم نقش پرکننده (هم‌ارز backfill مایگریشن ۰۱۶۶)', () => {
  it('فرم خانواده‌پرکن با مخاطب family → parent؛ حتی با اتصال معلم یا ثبت‌کننده درمانگر', () => {
    expect(respondentRoleOf({ audience: 'family', familyFillable: true, payload: null, staffId: 's1' })).toBe('parent');
    expect(respondentRoleOf({ audience: 'family', familyFillable: true, payload: BINDING, staffId: 's1' })).toBe('parent');
    expect(respondentRoleOf({ audience: 'family', familyFillable: true, payload: null, staffId: null })).toBe('parent');
  });

  it('فرم خانواده‌پرکن با مخاطب teacher → teacher', () => {
    expect(respondentRoleOf({ audience: 'teacher', familyFillable: true, payload: null, staffId: 's1' })).toBe('teacher');
    expect(respondentRoleOf({ audience: 'teacher', familyFillable: true, payload: BINDING, staffId: null })).toBe('teacher');
  });

  it('مخاطب both: اتصال معلم → teacher؛ بدون اتصال با ثبت‌کننده → clinician؛ بدون هیچ شواهد → null (حدس خانواده ممنوع)', () => {
    expect(respondentRoleOf({ audience: 'both', familyFillable: true, payload: BINDING, staffId: null })).toBe('teacher');
    expect(respondentRoleOf({ audience: 'both', familyFillable: true, payload: { q1: { value: '1', label: 'x' } }, staffId: 's1' })).toBe('clinician');
    expect(respondentRoleOf({ audience: 'both', familyFillable: true, payload: null, staffId: null })).toBeNull();
    expect(respondentRoleOf({ audience: 'both', familyFillable: true, payload: { q1: { value: '1', label: 'x' } }, staffId: null })).toBeNull();
  });

  it('ابزار ثبت درمانگر (غیر خانواده‌پرکن) با مخاطب پیش‌فرض family → clinician نه parent', () => {
    expect(respondentRoleOf({ audience: 'family', familyFillable: false, payload: null, staffId: 's1' })).toBe('clinician');
    expect(respondentRoleOf({ audience: 'staff', familyFillable: false, payload: null, staffId: 's1' })).toBe('clinician');
    expect(respondentRoleOf({ audience: 'teacher', familyFillable: false, payload: null, staffId: 's1' })).toBe('clinician');
    expect(respondentRoleOf({ audience: 'family', familyFillable: undefined, payload: null, staffId: 's1' })).toBe('clinician');
    expect(respondentRoleOf({ audience: null, familyFillable: false, payload: null, staffId: null })).toBeNull();
    expect(respondentRoleOf({ audience: 'family', familyFillable: true, payload: null, staffId: 's1' })).toBe('parent');
  });

  it('teacher_name باقی‌مانده از فرم پرشده (بدون teacher_binding) → teacher؛ نام نامعتبر نادیده', () => {
    expect(respondentRoleOf({ audience: 'both', familyFillable: true, payload: TEACHER_NAME_ONLY, staffId: null })).toBe('teacher');
    expect(respondentRoleOf({ audience: 'both', familyFillable: true, payload: { teacher_name: { value: 'م', label: 'x' } }, staffId: 's1' })).toBe('clinician');
    expect(respondentRoleOf({ audience: 'both', familyFillable: true, payload: { teacher_binding: { name: 'م', teacherId: 't' } }, staffId: 's1' })).toBe('clinician');
    expect(respondentRoleOf({ audience: 'both', familyFillable: true, payload: { teacher_binding: { teacherId: 't' } }, staffId: 's1' })).toBe('clinician');
    expect(respondentRoleOf({ audience: null, familyFillable: undefined, payload: 'not-json', staffId: undefined })).toBeNull();
    expect(respondentRoleOf({ audience: null, familyFillable: undefined, payload: [1, 2], staffId: undefined })).toBeNull();
  });
});

describe('toolVersionOf — پسوند -vN از کلید ابزار', () => {
  it('یک تا سه رقمی', () => {
    expect(toolVersionOf('ce-sld-read-v1')).toBe('v1');
    expect(toolVersionOf('ce-probe-calc-v12')).toBe('v12');
    expect(toolVersionOf('ce-wechsler-w4-v123')).toBe('v123');
    expect(toolVersionOf('ce-v1')).toBe('v1');
  });

  it('بدون نسخه یا پسوند ناقص → null', () => {
    expect(toolVersionOf('t-abc123')).toBeNull();
    expect(toolVersionOf('anamnesis')).toBeNull();
    expect(toolVersionOf('ce-v1x')).toBeNull();
    expect(toolVersionOf('ce-V1')).toBeNull();
    expect(toolVersionOf('ce-vx')).toBeNull();
    expect(toolVersionOf('')).toBeNull();
  });
});

describe('ageAtEventMonthsOf — سن زمان رویداد با تقویم ۳۰٫۴۳۷۵ روز', () => {
  it('تولد معتبر → ماه کامل بریده‌شده (هم‌ارز CAST SQL)', () => {
    expect(ageAtEventMonthsOf('2015-05-10', '2026-10-02T07:00:00.000Z')).toBe(136);
    expect(ageAtEventMonthsOf('2015-10-02', '2026-10-02T07:00:00.000Z')).toBe(132);
    expect(ageAtEventMonthsOf('2015-05-10', '2015-05-10')).toBe(0);
  });

  it('بدون تاریخ تولد، قالب نامعتبر یا زمان نامعتبر → null', () => {
    expect(ageAtEventMonthsOf(null, '2026-10-02T07:00:00.000Z')).toBeNull();
    expect(ageAtEventMonthsOf(undefined, '2026-10-02T07:00:00.000Z')).toBeNull();
    expect(ageAtEventMonthsOf('', '2026-10-02T07:00:00.000Z')).toBeNull();
    expect(ageAtEventMonthsOf('2015/05/10', '2026-10-02T07:00:00.000Z')).toBeNull();
    expect(ageAtEventMonthsOf('نامشخص', '2026-10-02T07:00:00.000Z')).toBeNull();
    expect(ageAtEventMonthsOf('2015-05-10', 'not-a-date')).toBeNull();
    expect(ageAtEventMonthsOf('2015-05-10', '')).toBeNull();
  });
});
