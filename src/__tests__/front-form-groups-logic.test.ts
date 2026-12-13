import { describe, it, expect, beforeAll, afterAll } from 'vitest';

interface TypeLike {
  key: string;
  category: string;
  isSystem: boolean;
  audience: string;
  active: boolean;
  title: string;
}

const C = (key: string, category: string, isSystem: boolean, audience = 'family'): TypeLike =>
  ({ key, category, isSystem, audience, active: true, title: `قالب آزمون ${key}` });

const PROD_33: TypeLike[] = [
  C('ce-anamnesis-v3', 'session', true),
  C('ce-sld-calc-v1', 'checklist', true, 'both'),
  C('ce-sld-class-t-v1', 'checklist', true, 'teacher'),
  C('ce-sld-read-v1', 'checklist', true, 'both'),
  C('ce-sld-wri-v1', 'checklist', true, 'both'),
  C('ce-probe-calc-v1', 'session', true),
  C('ce-probe-read-v1', 'session', true),
  C('ce-probe-write-v1', 'session', true),
  C('ce-dcdq-v1', 'checklist', true),
  C('ce-scared-p-v1', 'checklist', true),
  C('ce-sdq-p-v1', 'checklist', true),
  C('ce-sdq-t-v1', 'checklist', true, 'teacher'),
  C('ce-snap-iv-p-v1', 'checklist', true),
  C('ce-snap-iv-t-v1', 'checklist', true, 'teacher'),
  C('ce-home-monitor-v2', 'checklist', true),
  C('ce-id-adapt-v1', 'checklist', true),
  C('ce-followup-3m-v1', 'checklist', true),
  C('ce-survey-discharge-v1', 'checklist', true),
  C('ce-survey-progress-v1', 'checklist', true),
  C('ce-asd-criteria-v1', 'checklist', true, 'both'),
  C('ce-odd-criteria-v1', 'checklist', true, 'both'),
  C('ce-speech-criteria-v1', 'checklist', true, 'both'),
  C('ce-rehab-adl-v1', 'checklist', true, 'staff'),
  C('ce-rehab-cog-v1', 'checklist', true, 'staff'),
  C('ce-rehab-motor-v1', 'checklist', true, 'staff'),
  C('ce-clinical-suspicion-v1', 'note', true, 'staff'),
  C('ce-hypothesis-log-v1', 'note', true),
  C('ce-needs-v1', 'note', true, 'staff'),
  C('ce-results-v1', 'note', true, 'staff'),
  C('ce-ot-session-v1', 'session', true, 'staff'),
  C('ce-wechsler-w4-v1', 'session', true, 'staff'),
  C('intervention', 'session', true),
  C('t-9fa42a382d', 'checklist', false)
];

describe('دسته‌بندی کشویی کتابخانه فرم‌ها (case-event-types.js — behavioral)', () => {
  // @ts-ignore
  let V: typeof import('../../public/assets/js/views/case-event-types.js');

  beforeAll(async () => {
    (globalThis as Record<string, unknown>).sessionStorage = {
      getItem: () => null, setItem: () => {}, removeItem: () => {}
    };
    (globalThis as Record<string, unknown>).localStorage = {
      getItem: () => null, setItem: () => {}, removeItem: () => {}
    };
    // @ts-ignore
    V = await import('../../public/assets/js/views/case-event-types.js');
  });
  afterAll(() => {
    delete (globalThis as Record<string, unknown>).sessionStorage;
    delete (globalThis as Record<string, unknown>).localStorage;
  });

  it('۳۳ قالب واقعی → ۸ دسته با شمارش‌های دقیق، بدون گم‌شدن یا تکرار', () => {
    const groups = V.categoryGroups(PROD_33) as Array<{ id: string; label: string; items: TypeLike[] }>;
    expect(groups.map((g) => g.id)).toEqual(
      ['intake', 'sld', 'scales', 'family', 'monitor', 'comorbid', 'clinic', 'custom']);
    expect(groups.map((g) => g.items.length)).toEqual([1, 7, 6, 2, 3, 3, 10, 1]);
    const total = groups.reduce((s, g) => s + g.items.length, 0);
    expect(total).toBe(33);
    const keys = groups.flatMap((g) => g.items.map((t) => t.key));
    expect(new Set(keys).size).toBe(33);
    for (const g of groups) expect(g.label.length).toBeGreaterThan(0);
  });

  it('formCategoryOf — مشتق از خانواده واقعی کلیدها، نه طبقه‌بندی موازی', () => {
    expect(V.formCategoryOf(C('ce-anamnesis-v3', 'session', true))).toBe('intake');
    expect(V.formCategoryOf(C('ce-comp-family-v2', 'session', true))).toBe('intake');
    expect(V.formCategoryOf(C('ce-comp-teacher-v2', 'session', true))).toBe('intake');
    expect(V.formCategoryOf(C('ce-sld-read-v1', 'checklist', true))).toBe('sld');
    expect(V.formCategoryOf(C('ce-sld-class-t-v1', 'checklist', true))).toBe('sld');
    expect(V.formCategoryOf(C('ce-probe-calc-v1', 'session', true))).toBe('sld');
    expect(V.formCategoryOf(C('ce-sdq-p-v1', 'checklist', true))).toBe('scales');
    expect(V.formCategoryOf(C('ce-snap-iv-t-v1', 'checklist', true))).toBe('scales');
    expect(V.formCategoryOf(C('ce-dcdq-v1', 'checklist', true))).toBe('scales');
    expect(V.formCategoryOf(C('quick-multi-v1', 'checklist', true))).toBe('scales');
    expect(V.formCategoryOf(C('ce-home-monitor-v2', 'checklist', true))).toBe('family');
    expect(V.formCategoryOf(C('ce-id-adapt-v1', 'checklist', true))).toBe('family');
    expect(V.formCategoryOf(C('ce-survey-discharge-v1', 'checklist', true))).toBe('monitor');
    expect(V.formCategoryOf(C('ce-followup-3m-v1', 'checklist', true))).toBe('monitor');
    expect(V.formCategoryOf(C('ce-asd-criteria-v1', 'checklist', true))).toBe('comorbid');
    expect(V.formCategoryOf(C('ce-odd-criteria-v1', 'checklist', true))).toBe('comorbid');
    expect(V.formCategoryOf(C('ce-speech-criteria-v1', 'checklist', true))).toBe('comorbid');
    expect(V.formCategoryOf(C('ce-results-v1', 'note', true))).toBe('clinic');
    expect(V.formCategoryOf(C('ce-wechsler-w4-v1', 'session', true))).toBe('clinic');
    expect(V.formCategoryOf(C('ce-rehab-motor-v1', 'checklist', true))).toBe('clinic');
    expect(V.formCategoryOf(C('intervention', 'session', true))).toBe('clinic');
    expect(V.formCategoryOf(C('t-9fa42a382d', 'checklist', false))).toBe('custom');
    expect(V.formCategoryOf(C('t-new-one', 'session', false))).toBe('custom');
    expect(V.formCategoryOf(C('ce-future-tool-v1', 'checklist', true))).toBe('monitor');
    expect(V.formCategoryOf(undefined as unknown as TypeLike)).toBe('custom');
  });

  it('فیلتر دسته — چیپ هر دسته فقط همان دسته را می‌گذارد؛ «همه» ۳۳تای کامل', () => {
    const all = (grp: string) => PROD_33.filter((t) => V.typeMatchesFilter(t, { grp, aud: 'all', q2: '' }));
    expect(all('all').length).toBe(33);
    expect(all('scales').map((t) => t.key).sort()).toEqual(
      ['ce-dcdq-v1', 'ce-scared-p-v1', 'ce-sdq-p-v1', 'ce-sdq-t-v1', 'ce-snap-iv-p-v1', 'ce-snap-iv-t-v1'].sort());
    expect(all('comorbid').every((t) => V.formCategoryOf(t) === 'comorbid')).toBe(true);
    expect(all('comorbid').length).toBe(3);
    expect(all('custom').map((t) => t.key)).toEqual(['t-9fa42a382d']);
    const scalesTeacher = PROD_33.filter((t) => V.typeMatchesFilter(t, { grp: 'scales', aud: 'teacher', q2: '' }));
    expect(scalesTeacher.map((t) => t.key).sort()).toEqual(['ce-sdq-t-v1', 'ce-snap-iv-t-v1'].sort());
  });

  it('فیلتر مخاطب و جستجو — هر دو مخاطب و مخالفِ عنوان حذف می‌شوند؛ غیرفعال هرگز', () => {
    const aud = (a: string) => PROD_33.filter((t) => V.typeMatchesFilter(t, { grp: 'all', aud: a, q2: '' }));
    const bothCount = PROD_33.filter((t) => t.audience === 'both').length;
    expect(aud('teacher').length).toBe(bothCount + PROD_33.filter((t) => t.audience === 'teacher').length);
    expect(aud('staff').length).toBe(bothCount + PROD_33.filter((t) => t.audience === 'staff').length);
    const search = PROD_33.filter((t) => V.typeMatchesFilter({ ...t, title: 'پرسش‌نامه رفتار کودک — فرم خانواده (SDQ)' }, { grp: 'all', aud: 'all', q2: 'رفتار کودک' }));
    expect(search.length).toBe(33);
    expect(PROD_33.filter((t) => V.typeMatchesFilter({ ...t, title: 'گزارش جلسه مداخله' }, { grp: 'all', aud: 'all', q2: 'رفتار کودک' })).length).toBe(0);
    const inactive = V.typeMatchesFilter({ ...PROD_33[0], active: false }, { grp: 'all', aud: 'all', q2: '' });
    expect(inactive).toBe(false);
  });

  it('ترتیب درون‌دسته‌ای = ترتیب ورودی سرور — دست‌نخورده', () => {
    const groups = V.categoryGroups(PROD_33) as Array<{ id: string; items: TypeLike[] }>;
    const sld = groups.find((g) => g.id === 'sld') as { items: TypeLike[] };
    expect(sld.items.map((t) => t.key)).toEqual(
      ['ce-sld-calc-v1', 'ce-sld-class-t-v1', 'ce-sld-read-v1', 'ce-sld-wri-v1', 'ce-probe-calc-v1', 'ce-probe-read-v1', 'ce-probe-write-v1']);
    const clinic = groups.find((g) => g.id === 'clinic') as { items: TypeLike[] };
    expect(clinic.items.map((t) => t.key)).toEqual(
      ['ce-rehab-adl-v1', 'ce-rehab-cog-v1', 'ce-rehab-motor-v1', 'ce-clinical-suspicion-v1', 'ce-hypothesis-log-v1', 'ce-needs-v1', 'ce-results-v1', 'ce-ot-session-v1', 'ce-wechsler-w4-v1', 'intervention']);
  });
});

describe('ردیف‌های شناسنامه کارت فرم — typeIdentityRows (case-event-types.js — behavioral)', () => {
  // @ts-ignore
  let V2: typeof import('../../public/assets/js/views/case-event-types.js');

  beforeAll(async () => {
    (globalThis as Record<string, unknown>).sessionStorage = {
      getItem: () => null, setItem: () => {}, removeItem: () => {}
    };
    (globalThis as Record<string, unknown>).localStorage = {
      getItem: () => null, setItem: () => {}, removeItem: () => {}
    };
    // @ts-ignore
    V2 = await import('../../public/assets/js/views/case-event-types.js');
  });
  afterAll(() => {
    delete (globalThis as Record<string, unknown>).sessionStorage;
    delete (globalThis as Record<string, unknown>).localStorage;
  });

  const checklistType = {
    key: 'ce-identity-test', category: 'checklist', isSystem: true, audience: 'teacher', active: true,
    title: 'قالب آزمون شناسنامه',
    fields: [
      { key: 'a', label: 'الف', type: 'scale', scaleMax: 3, subscaleId: 's1' },
      { key: 'b', label: 'ب', type: 'scale', scaleMax: 3, subscaleId: 's1' },
      { key: 'c', label: 'پ', type: 'scale', scaleMax: 3 }
    ],
    subscales: [{ id: 's1', name: 'حیطه یک' }],
    bands: [{ max: 9, label: 'در محدوده مطلوب', color: 'ok' }],
    familyFillable: true,
    toolSource: 'ابزار درون‌مرکزی — بازآفرینی فارسی',
    toolNorm: 'هنجار ۶–۱۱ سال'
  };

  it('چک‌لیست خانواده‌پرکن: گزاره، نمره، زیرمقیاس، باند، پرکردن توسط خانواده با نگاشت مخاطب فارسی', () => {
    const rows = V2.typeIdentityRows(checklistType) as Array<{ label: string; value: string }>;
    const map = new Map(rows.map((r) => [r.label, r.value]));
    expect(map.get('تعداد گزاره‌ها')).toBe('۳ گزاره');
    expect(map.get('نمره‌گذاری')).toBe('تا ۹ نمره — تحلیل خودکار');
    expect(map.get('زیرمقیاس‌ها')).toBe('۱ حیطه');
    expect(map.get('باند تفسیر')).toBe('۱ باند برای تفسیر نتیجه');
    expect(map.get('پرکردن توسط خانواده')).toBe('بله — معلم کلاس با پیام بله');
  });

  it('نمای درمانگر بدون توضیحات فنی است — مبدأ ابزار/هنجار و روایی/دسته باتری ردیف نمی‌سازد', () => {
    // موج مناسب‌سازی: داده ممیزی (toolSource/toolNorm/batteryCategory) در DB و API می‌ماند
    // ولی در شناسنامه‌ی روبروی درمانگر ردیف نمی‌شود؛ متن علمی هر ابزار از TOOL_GUIDES می‌آید.
    const rows = V2.typeIdentityRows({ ...checklistType, batteryCategory: 'توجه/اجرایی' }) as Array<{ label: string }>;
    const labels = rows.map((r) => r.label);
    expect(labels).not.toContain('مرجع ابزار');
    expect(labels).not.toContain('هنجار و روایی');
    expect(labels).not.toContain('دسته باتری');
  });

  it('مقدار خالی ردیف نمی‌سازد؛ فرم درمانگر و مخاطب خانواده درست نگاشت می‌شود', () => {
    const therapistType = {
      key: 'ce-identity-empty', category: 'note', isSystem: false, audience: 'family', active: true,
      title: 'یادداشت جلسه', fields: [{ key: 'x', label: 'متن', type: 'longtext' }],
      subscales: [], bands: [], familyFillable: false, toolSource: null, toolNorm: null
    };
    const rows = V2.typeIdentityRows(therapistType) as Array<{ label: string; value: string }>;
    const labels = rows.map((r) => r.label);
    expect(labels).toEqual(['تعداد گزاره‌ها', 'نمره‌گذاری', 'پرکردن توسط خانواده']);
    const map = new Map(rows.map((r) => [r.label, r.value]));
    expect(map.get('نمره‌گذاری')).toBe('بدون نمره — یادداشت بالینی درمانگر');
    expect(map.get('پرکردن توسط خانواده')).toBe('خیر — درمانگر در پرونده پر می‌کند');
    const familyFillable = V2.typeIdentityRows({ ...therapistType, category: 'checklist', familyFillable: true }) as Array<{ label: string; value: string }>;
    expect(new Map(familyFillable.map((r) => [r.label, r.value])).get('پرکردن توسط خانواده')).toBe('بله — خانواده با پیام بله');
  });

  it('دسته باتری حتی وقتی ثبت شده هم در نمای درمانگر ردیف نمی‌سازد (حذف کتابخانه باتری از فرم‌ها و پرسش‌نامه‌ها)', () => {
    const withBattery = V2.typeIdentityRows({ ...checklistType, batteryCategory: 'توجه/اجرایی' }) as Array<{ label: string }>;
    expect(withBattery.some((r) => r.label === 'دسته باتری')).toBe(false);
    const withoutBattery = V2.typeIdentityRows(checklistType) as Array<{ label: string }>;
    expect(withoutBattery.some((r) => r.label === 'دسته باتری')).toBe(false);
  });
});
