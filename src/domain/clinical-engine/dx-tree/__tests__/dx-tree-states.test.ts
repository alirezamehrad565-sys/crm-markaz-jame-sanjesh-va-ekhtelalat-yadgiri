import { describe, it, expect } from 'vitest';
import type { EvidenceEvent } from '../../types';
import type { DxCriterionValue, DxCriterionStatusValue, DxEvalStatusInput } from '../types';
import { DX_RULE_FA, DX_TIER2_STATUS_CAP } from '../knowledge';
import { toDxCriterionValue } from '../criterion-values';
import { symptomTally } from '../criterion-tally';
import { statusOfCriteria } from '../states';

const IDS6 = ['c1', 'c2', 'c3', 'c4', 'c5', 'c6'];

function evalInput(opts: {
  values: Record<string, DxCriterionValue>;
  requiredIds?: readonly string[];
  decidingExclusionActive?: boolean;
  exclusionRulingComplete?: boolean;
  tier?: 1 | 2;
}): DxEvalStatusInput {
  return {
    values: opts.values,
    requiredIds: opts.requiredIds ?? Object.keys(opts.values),
    decidingExclusionActive: opts.decidingExclusionActive ?? false,
    exclusionRulingComplete: opts.exclusionRulingComplete ?? false,
    tier: opts.tier ?? 1
  };
}

function eventOf(opts: {
  eventId: string;
  toolKey?: string;
  typeTitle?: string;
  informantId?: string | null;
  informantRole?: string | null;
  values?: Record<string, string>;
}): EvidenceEvent {
  const values = opts.values ?? {};
  const payload =
    Object.keys(values).length === 0
      ? null
      : Object.fromEntries(Object.entries(values).map(([k, v]) => [k, { value: v, label: k }]));
  return {
    eventId: opts.eventId,
    toolKey: opts.toolKey ?? 'ce-snap-v1',
    typeTitle: opts.typeTitle ?? 'پرسش‌نامهٔ والد',
    status: 'completed',
    occurredAt: '2026-10-01T08:00:00.000Z',
    payload,
    analysis: null,
    bands: null,
    subscales: null,
    informantId: opts.informantId ?? null,
    informantRole: opts.informantRole ?? null
  };
}

describe('toDxCriterionValue', () => {
  it('نگاشت کامل چهار مقدار ملاک را رعایت می‌کند', () => {
    const table: Array<[DxCriterionStatusValue, DxCriterionValue]> = [
      ['met', 'present'],
      ['not_met', 'absent'],
      ['partial', 'uncertain'],
      ['unknown', 'not_assessed']
    ];
    for (const [status, expected] of table) {
      expect(toDxCriterionValue(status)).toBe(expected);
    }
  });

  it('برای شاهد تک‌منبعی نامشخص برمی‌گرداند نه محقق', () => {
    expect(toDxCriterionValue('partial')).toBe('uncertain');
    expect(toDxCriterionValue('partial')).not.toBe('present');
  });
});

describe('statusOfCriteria سطح اول', () => {
  it('rule-04: همهٔ ملاک‌های ضروری محقق و ruling استثنا کامل است', () => {
    const values = Object.fromEntries(IDS6.map((id) => [id, 'present'])) as Record<string, DxCriterionValue>;
    const result = statusOfCriteria(evalInput({ values, exclusionRulingComplete: true }));
    expect(result.status).toBe('criteria_met_pending_review');
    expect(result.rule).toBe('rule-04');
    expect(result.reasonFa).toContain(DX_RULE_FA['rule-04']);
    expect(result.reasonFa).toContain('۶ ملاک از ۶ محقق است');
  });

  it('rule-04 بدون ruling کامل استثنا به احراز کامل نمی‌رسد و روی rule-03 می‌ماند', () => {
    const values = Object.fromEntries(IDS6.map((id) => [id, 'present'])) as Record<string, DxCriterionValue>;
    const result = statusOfCriteria(evalInput({ values, exclusionRulingComplete: false }));
    expect(result.status).toBe('supported');
    expect(result.rule).toBe('rule-03');
    expect(result.status).not.toBe('criteria_met_pending_review');
  });

  it('rule-10: یک ملاک نامشخص مانع احراز کامل است و خروجی supported با rule-03 است', () => {
    const values: Record<string, DxCriterionValue> = { c1: 'uncertain' };
    for (const id of IDS6.slice(1)) values[id] = 'present';
    const result = statusOfCriteria(evalInput({ values }));
    expect(result.status).toBe('supported');
    expect(result.rule).toBe('rule-03');
    expect(result.status).not.toBe('criteria_met_pending_review');
    expect(result.reasonFa).toContain(DX_RULE_FA['rule-10']);
    expect(result.reasonFa).toContain('۵ ملاک از ۶ محقق است');
  });

  it('rule-08: نیمی یا بیشتر ارزیابی‌نشده یعنی اطلاعات ناکافی', () => {
    const values: Record<string, DxCriterionValue> = { c1: 'present', c2: 'present', c3: 'present' };
    for (const id of IDS6.slice(3)) values[id] = 'not_assessed';
    const result = statusOfCriteria(evalInput({ values }));
    expect(result.status).toBe('insufficient_information');
    expect(result.rule).toBe('rule-08');
    expect(result.reasonFa).toContain(DX_RULE_FA['rule-08']);
    expect(result.reasonFa).toContain('۳ ملاک از ۶ نامشخص یا ارزیابی‌نشده است');
  });

  it('rule-08: یک مقدار ثبت‌شده و بقیه ارزیابی‌نشده هم اطلاعات ناکافی است', () => {
    const values: Record<string, DxCriterionValue> = { c1: 'present' };
    for (const id of IDS6.slice(1)) values[id] = 'not_assessed';
    const result = statusOfCriteria(evalInput({ values }));
    expect(result.status).toBe('insufficient_information');
    expect(result.rule).toBe('rule-08');
  });

  it('rule-06: ملاک هستهٔ محقق‌نشده وضعیت را به not_supported می‌برد', () => {
    const values: Record<string, DxCriterionValue> = { c1: 'absent' };
    for (const id of IDS6.slice(1)) values[id] = 'present';
    const result = statusOfCriteria(evalInput({ values, exclusionRulingComplete: true }));
    expect(result.status).toBe('not_supported');
    expect(result.rule).toBe('rule-06');
    expect(result.reasonFa).toContain(DX_RULE_FA['rule-06']);
    expect(result.reasonFa).toContain('۱ ملاک از ۶ محقق‌نشده است');
  });

  it('rule-06: استثنای تعیین‌کنندهٔ فعال بر همهٔ گذارها مقدم است', () => {
    const values = Object.fromEntries(IDS6.map((id) => [id, 'present'])) as Record<string, DxCriterionValue>;
    const result = statusOfCriteria(evalInput({ values, exclusionRulingComplete: true, decidingExclusionActive: true }));
    expect(result.status).toBe('not_supported');
    expect(result.rule).toBe('rule-06');
    expect(result.reasonFa).toContain('استثنای تعیین‌کننده فعال است');
  });

  it('rule-02: یک مقدار نامشخص با اکثریت ارزیابی‌شده و اقلیت محقق روی under_evaluation می‌ماند', () => {
    const values: Record<string, DxCriterionValue> = {
      c1: 'present',
      c2: 'present',
      c3: 'uncertain',
      c4: 'not_applicable',
      c5: 'not_applicable',
      c6: 'not_applicable'
    };
    const result = statusOfCriteria(evalInput({ values }));
    expect(result.status).toBe('under_evaluation');
    expect(result.rule).toBe('rule-02');
    expect(result.status).not.toBe('insufficient_information');
    expect(result.status).not.toBe('supported');
    expect(result.reasonFa).toContain(DX_RULE_FA['rule-02']);
    expect(result.reasonFa).toContain('۶ ملاک از ۶ مقدار ثبت‌شده دارد');
    expect(result.reasonFa).toContain('۱ ملاک نامشخص یا ارزیابی‌نشده است');
  });

  it('rule-01: همهٔ ملاک‌های ضروری ارزیابی‌نشده یعنی مطرح‌شده بدون پیشرفت', () => {
    const values = Object.fromEntries(IDS6.map((id) => [id, 'not_assessed'])) as Record<string, DxCriterionValue>;
    const result = statusOfCriteria(evalInput({ values }));
    expect(result.status).toBe('candidate');
    expect(result.rule).toBe('rule-01');
    expect(result.reasonFa).toContain(DX_RULE_FA['rule-01']);
  });
});

describe('statusOfCriteria سطح دوم و گاردها', () => {
  it('سقف سطح دوم: هر پنج مقدار محقق هم بالای under_evaluation نمی‌رود', () => {
    const values: Record<string, DxCriterionValue> = {
      s1: 'present',
      s2: 'present',
      s3: 'present',
      s4: 'present',
      s5: 'present'
    };
    const result = statusOfCriteria(evalInput({ values, tier: 2, exclusionRulingComplete: true }));
    expect(result.status).toBe(DX_TIER2_STATUS_CAP);
    expect(result.status).toBe('under_evaluation');
    expect(result.rule).toBe('rule-02');
    expect(result.status).not.toBe('criteria_met_pending_review');
    expect(result.status).not.toBe('supported');
  });

  it('سطح دوم بدون هیچ مقدار ثبت‌شده مطرح‌شده می‌ماند', () => {
    const values: Record<string, DxCriterionValue> = {
      s1: 'not_assessed',
      s2: 'not_assessed',
      s3: 'not_assessed',
      s4: 'not_assessed',
      s5: 'not_assessed'
    };
    const result = statusOfCriteria(evalInput({ values, tier: 2 }));
    expect(result.status).toBe('candidate');
    expect(result.rule).toBe('rule-01');
  });

  it('موتور هرگز سه وضعیت متخصص‌محور را برنمی‌گرداند', () => {
    const values = Object.fromEntries(IDS6.map((id) => [id, 'present'])) as Record<string, DxCriterionValue>;
    const partial: Record<string, DxCriterionValue> = { c1: 'uncertain' };
    for (const id of IDS6.slice(1)) partial[id] = 'present';
    const unclear = Object.fromEntries(IDS6.map((id) => [id, 'not_assessed'])) as Record<string, DxCriterionValue>;
    const inputs: DxEvalStatusInput[] = [
      evalInput({ values, exclusionRulingComplete: true }),
      evalInput({ values, exclusionRulingComplete: true, decidingExclusionActive: true }),
      evalInput({ values: partial }),
      evalInput({ values: unclear }),
      evalInput({ values, tier: 2 }),
      evalInput({ values: unclear, tier: 2 })
    ];
    const forbidden = ['confirmed_by_clinician', 'deferred', 'referred_out'];
    for (const input of inputs) {
      const result = statusOfCriteria(input);
      expect(forbidden).not.toContain(result.status);
    }
  });
});

describe('symptomTally', () => {
  it('دو پرکنندهٔ متفاوت با آیتم‌های هم‌پوشان شمارش یکتا و دو هویت می‌دهد', () => {
    const events = [
      eventOf({ eventId: 'e1', typeTitle: 'پرسش‌نامهٔ والد', informantId: 'inf-1', values: { itemA: '3', itemB: '1' } }),
      eventOf({ eventId: 'e2', typeTitle: 'پرسش‌نامهٔ معلم', informantId: 'inf-2', values: { itemB: '2', itemC: '0' } }),
      eventOf({
        eventId: 'e3',
        toolKey: 'ce-other-v1',
        typeTitle: 'مصاحبهٔ بالینی',
        informantId: 'inf-3',
        values: { itemC: '5' }
      })
    ];
    const result = symptomTally({ events, toolKey: 'ce-snap-v1', itemRefs: ['itemA', 'itemB', 'itemC'], passScore: 2 });
    expect(result.endorsedItems).toEqual(['itemA', 'itemB']);
    expect(result.distinctInformants).toBe(2);
    expect(result.sourcesFa).toEqual(['پرسش‌نامهٔ والد', 'پرسش‌نامهٔ معلم']);
    expect(result.basisFa).toContain('شمار نشانهٔ تأییدشده: ۲ از ۳ آیتم');
    expect(result.basisFa).toContain('پرکننده‌های متمایز: ۲');
  });

  it('دو رویداد از یک پاسخ‌دهنده یک هویت متمایز شمرده می‌شود', () => {
    const events = [
      eventOf({ eventId: 'e1', informantId: 'inf-1', values: { itemA: '3' } }),
      eventOf({ eventId: 'e2', informantId: 'inf-1', values: { itemB: '2' } })
    ];
    const result = symptomTally({ events, toolKey: 'ce-snap-v1', itemRefs: ['itemA', 'itemB'], passScore: 2 });
    expect(result.endorsedItems).toEqual(['itemA', 'itemB']);
    expect(result.distinctInformants).toBe(1);
    expect(result.basisFa).toContain('پرکننده‌های متمایز: ۱');
  });

  it('مقدار فارسی «۳» با آستانهٔ ۲ تأیید می‌شود و نرمال‌سازی اعلام می‌گردد', () => {
    const events = [eventOf({ eventId: 'e1', informantId: 'inf-1', values: { itemA: '۳' } })];
    const result = symptomTally({ events, toolKey: 'ce-snap-v1', itemRefs: ['itemA'], passScore: 2 });
    expect(result.endorsedItems).toEqual(['itemA']);
    expect(result.basisFa).toContain('نرمال‌سازی ارقام فارسی انجام شد');
  });

  it('مقدار عربی «۲» هم با نرمال‌سازی خوانده می‌شود', () => {
    const events = [eventOf({ eventId: 'e1', informantId: 'inf-1', values: { itemA: '٢' } })];
    const result = symptomTally({ events, toolKey: 'ce-snap-v1', itemRefs: ['itemA'], passScore: 2 });
    expect(result.endorsedItems).toEqual(['itemA']);
    expect(result.basisFa).toContain('نرمال‌سازی ارقام فارسی انجام شد');
  });

  it('بدون هیچ پاسخ، بن پایه صادقانه خالی بودن را می‌نویسد', () => {
    const events = [eventOf({ eventId: 'e1', informantId: 'inf-1' }), eventOf({ eventId: 'e2', informantId: 'inf-2' })];
    const result = symptomTally({ events, toolKey: 'ce-snap-v1', itemRefs: ['itemA', 'itemB'], passScore: 2 });
    expect(result.endorsedItems).toEqual([]);
    expect(result.distinctInformants).toBe(0);
    expect(result.basisFa).toBe('هیچ پاسخ ثبت‌شده‌ای برای آیتم‌های این ملاک نیست');
  });

  it('رویداد فقط با نقش، هویت نقشی را می‌شمارد', () => {
    const events = [
      eventOf({ eventId: 'e1', informantRole: 'mother', values: { itemA: '2' } }),
      eventOf({ eventId: 'e2', informantRole: 'teacher', values: { itemA: '3' } })
    ];
    const result = symptomTally({ events, toolKey: 'ce-snap-v1', itemRefs: ['itemA'], passScore: 2 });
    expect(result.distinctInformants).toBe(2);
    expect(result.endorsedItems).toEqual(['itemA']);
    expect(result.basisFa).toContain('پرکننده‌های متمایز: ۲');
  });

  it('دو رویداد بی‌هویت در بن پایه صادقانه با قاعدهٔ دو-منبع قدیمی گزارش می‌شود', () => {
    const events = [
      eventOf({ eventId: 'e1', values: { itemA: '2' } }),
      eventOf({ eventId: 'e2', values: { itemA: '3' } })
    ];
    const result = symptomTally({ events, toolKey: 'ce-snap-v1', itemRefs: ['itemA'], passScore: 2 });
    expect(result.distinctInformants).toBe(0);
    expect(result.endorsedItems).toEqual(['itemA']);
    expect(result.basisFa).toContain('دو رویداد بی‌هویت — مطابق قاعدهٔ دو-منبع قدیمی');
  });

  it('پاسخ زیر آستانه با پاسخ ثبت‌شدهٔ دیگر روی صفر تأیید گزارش می‌شود', () => {
    const events = [eventOf({ eventId: 'e1', informantId: 'inf-1', values: { itemA: '1' } })];
    const result = symptomTally({ events, toolKey: 'ce-snap-v1', itemRefs: ['itemA', 'itemB'], passScore: 2 });
    expect(result.endorsedItems).toEqual([]);
    expect(result.basisFa).toContain('شمار نشانهٔ تأییدشده: ۰ از ۲ آیتم');
    expect(result.basisFa).toContain('پرکننده‌های متمایز: ۱');
  });
});
