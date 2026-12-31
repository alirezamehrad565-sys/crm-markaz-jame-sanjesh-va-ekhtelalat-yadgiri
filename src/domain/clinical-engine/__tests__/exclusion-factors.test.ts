import { describe, it, expect } from 'vitest';
import {
  collectExclusions,
  exclusionsForTarget,
  exclusionPenaltyOf,
  needsExclusionRulingOf,
  sensoryChipConcernOf,
  EXCLUSION_APPLIES,
  EXCLUSION_FACTORS
} from '../exclusions';
import { runInference } from '../infer';
import type { EvidenceEvent, ExclusionHit } from '../types';

const CHIP_KEY = 'ce-sensory-chip-v1';
const CHIP_LEVEL_LABELS = ['بدون حساسیت', 'حساسیت جزئی', 'حساسیت آزارنده'];

function anamEvent(values: Record<string, string>): EvidenceEvent {
  const payload: Record<string, { value: string; label: string }> = {};
  for (const [k, v] of Object.entries(values)) payload[k] = { value: v, label: k };
  return {
    eventId: 'anam',
    toolKey: 'ce-anamnesis-v3',
    typeTitle: 'شرح‌حال ساخت‌یافته v3',
    status: 'completed',
    occurredAt: '2026-10-01T07:00:00.000Z',
    payload,
    analysis: null,
    bands: null,
    subscales: null
  };
}

function chipEvent(levels: Partial<Record<'sound' | 'light' | 'touch', number>>, toolKey = CHIP_KEY): EvidenceEvent {
  const payload: Record<string, { value: string; label: string }> = {};
  let total = 0;
  for (const [k, v] of Object.entries(levels)) {
    payload[k] = { value: CHIP_LEVEL_LABELS[v!], label: k };
    total += v!;
  }
  const band = total <= 1 ? 'بدون نشان' : total <= 3 ? 'حساسیت جزئی' : 'حساسیت قابل توجه';
  payload['chip_total'] = { value: String(total), label: 'نمره کل' };
  payload['chip_band'] = { value: band, label: 'باند' };
  return {
    eventId: 'chip',
    toolKey,
    typeTitle: 'چیپ غربالگری حسی — ثبت درمانگر',
    status: 'completed',
    occurredAt: '2026-10-02T07:00:00.000Z',
    payload,
    analysis: { score: total, band, answered: 3, total: 3, maxScore: 6, subscaleScores: [] },
    bands: null,
    subscales: null
  };
}

function sldEvent(): EvidenceEvent {
  const payload: Record<string, { value: string; label: string }> = {};
  for (const k of ['rA1', 'rA2', 'rA3', 'rA4', 'rA5', 'rA6', 'rB1', 'rB2', 'rC1', 'rD1']) payload[k] = { value: '2', label: k };
  return {
    eventId: 'sld1',
    toolKey: 'ce-sld-read-v1',
    typeTitle: 'چک‌لیست ملاکی نارساخوانی',
    status: 'completed',
    occurredAt: '2026-10-01T08:00:00.000Z',
    payload,
    analysis: {
      score: 20,
      band: null,
      answered: 10,
      total: 10,
      maxScore: 20,
      subscaleScores: [{ id: 'crita', name: 'ملاک A', score: 12, max: 12, band: null, color: 'danger' }]
    },
    bands: null,
    subscales: null
  };
}

function snapParentIaDanger(): EvidenceEvent {
  return {
    eventId: 'snap-p',
    toolKey: 'ce-snap-iv-p-v1',
    typeTitle: 'SNAP-IV والد',
    status: 'completed',
    occurredAt: '2026-10-03T08:00:00.000Z',
    payload: {},
    analysis: {
      score: 18,
      band: null,
      answered: 9,
      total: 9,
      maxScore: 18,
      subscaleScores: [{ id: 'ia', name: 'کم‌توجهی', score: 18, max: 18, band: null, color: 'danger' }]
    },
    bands: null,
    subscales: null
  };
}

const hit = (key: ExclusionHit['key'], strength: ExclusionHit['strength'], weight: number, evidenceFa: string): ExclusionHit => {
  const titleFa = EXCLUSION_FACTORS.find((f) => f.key === key)!.titleFa;
  return { key, titleFa, strength, weight, evidenceFa };
};

describe('عوامل استثنا — جدول عوامل', () => {
  it('هشت عامل: شش عامل قدیمی با عنوان/وزن دست‌نخورده و دو عامل جدید با وزن ۱', () => {
    expect(EXCLUSION_FACTORS).toEqual([
      { key: 'id_deficit', titleFa: 'نقص ذهنی', weight: 2 },
      { key: 'sensory', titleFa: 'نقص حسی', weight: 1.5 },
      { key: 'insufficient_education', titleFa: 'آموزش ناکافی', weight: 1.5 },
      { key: 'absenteeism', titleFa: 'غیبت', weight: 1.5 },
      { key: 'bilingualism', titleFa: 'دوزبانگی', weight: 1.5 },
      { key: 'psychosocial', titleFa: 'عامل روانی-اجتماعی', weight: 1 },
      { key: 'family_stress', titleFa: 'فشار خانوادگی', weight: 1 },
      { key: 'sleep', titleFa: 'خواب نامناسب', weight: 1 }
    ]);
  });

  it('شمول: فشار خانوادگی مثل روانی-اجتماعی روی ADHD/اضطراب/ODD؛ خواب روی ADHD و اضطراب؛ هیچ‌کدام روی SLD/دیرآموز/زبان', () => {
    expect(EXCLUSION_APPLIES.family_stress).toEqual(['adhd', 'anxiety', 'odd']);
    expect(EXCLUSION_APPLIES.sleep).toEqual(['adhd', 'anxiety']);
    expect(EXCLUSION_APPLIES.psychosocial).toEqual(['adhd', 'anxiety', 'odd']);
    expect(EXCLUSION_APPLIES.id_deficit).toEqual(['dyslexia', 'dysgraphia', 'dyscalculia']);
    expect(EXCLUSION_APPLIES.bilingualism).toEqual(['dyslexia', 'dysgraphia', 'dyscalculia', 'speech_language']);
    const newHits = [hit('family_stress', 'danger', 1, 'x'), hit('sleep', 'warn', 0.5, 'x')];
    for (const t of ['dyslexia', 'dysgraphia', 'dyscalculia', 'speech_language', 'slow_learner', 'autism', 'motor_coordination', 'family_stress']) {
      expect(exclusionsForTarget(newHits, t), t).toHaveLength(0);
    }
    expect(exclusionsForTarget(newHits, 'adhd')).toHaveLength(2);
    expect(exclusionsForTarget(newHits, 'anxiety')).toHaveLength(2);
    expect(exclusionsForTarget(newHits, 'odd').map((h) => h.key)).toEqual(['family_stress']);
  });

  it('عوامل قدیمی: متن و وزن هر hit بدون چیپ و بدون فیلدهای جدید دست‌نخورده', () => {
    const hits = collectExclusions({
      anamV3: anamEvent({ home_language: 'غیرفارسی', absence_level: 'بیش از سه ماه', school_change: 'سه بار یا بیشتر', sensory_concern: 'زیاد — نگران‌کننده', crisis_event: 'بله — برای خود کودک' }),
      fsiq: 65,
      adaptLow: false
    });
    expect(hits).toEqual([
      hit('id_deficit', 'danger', 2, 'هوش‌بهر کل ۶۵ (۷۰ یا کمتر)'),
      hit('sensory', 'danger', 1.5, 'حساسیت حسی در شرح‌حال بالا — شنوایی/بینایی رد نشده'),
      hit('insufficient_education', 'danger', 1.5, 'تغییر مکرر مدرسه در سه سال اخیر — پیوستگی آموزش مختل'),
      hit('absenteeism', 'danger', 1.5, 'غیبت طولانی از مدرسه در شرح‌حال'),
      hit('bilingualism', 'danger', 1.5, 'زبان گفت‌وگوی خانه غیرفارسی/دوزبانه'),
      hit('psychosocial', 'danger', 1, 'رویداد بحرانی اخیر در شرح‌حال')
    ]);
    expect(collectExclusions({ anamV3: undefined, fsiq: null, adaptLow: false })).toEqual([]);
    expect(collectExclusions({ anamV3: undefined, fsiq: null, adaptLow: false, sensoryChip: chipEvent({ sound: 0, light: 0, touch: 0 }) })).toEqual([]);
  });
});

describe('عوامل استثنا — family_stress از شرح‌حال v3', () => {
  it('«چند مورد» → danger با وزن ۱؛ «طلاق یا جدایی والدین» → warn با وزن ۰٫۵', () => {
    const danger = collectExclusions({ anamV3: anamEvent({ family_stress: 'چند مورد' }), fsiq: null, adaptLow: false });
    expect(danger).toEqual([hit('family_stress', 'danger', 1, 'فشار خانوادگی در یک سال اخیر در شرح‌حال — طلاق/جدایی، فقدان، بیماری یا بحران مالی')]);
    expect(needsExclusionRulingOf(danger)).toBe(true);
    const warn = collectExclusions({ anamV3: anamEvent({ family_stress: 'طلاق یا جدایی والدین' }), fsiq: null, adaptLow: false });
    expect(warn).toEqual([hit('family_stress', 'warn', 0.5, 'فشار خانوادگی در یک سال اخیر در شرح‌حال — طلاق/جدایی، فقدان، بیماری یا بحران مالی')]);
    expect(collectExclusions({ anamV3: anamEvent({ family_stress: 'از دست دادن عزیز' }), fsiq: null, adaptLow: false })[0].strength).toBe('warn');
  });

  it('«ندارد» / «جابه‌جایی» / «بیماری یا بحران مالی» / گزینهٔ نامعلوم → هیچ hit', () => {
    for (const label of ['ندارد', 'جابه‌جایی/مهاجرت', 'بیماری یا بحران مالی', 'گزینه آینده']) {
      expect(collectExclusions({ anamV3: anamEvent({ family_stress: label }), fsiq: null, adaptLow: false }), label).toEqual([]);
    }
  });
});

describe('عوامل استثنا — sleep از شرح‌حال v3', () => {
  it('«به‌سختی می‌خوابد» → warn با وزن ۰٫۵؛ «کابوس یا هراس شبانه» → warn', () => {
    const warn = collectExclusions({ anamV3: anamEvent({ sleep: 'به‌سختی می‌خوابد' }), fsiq: null, adaptLow: false });
    expect(warn).toEqual([hit('sleep', 'warn', 0.5, 'خواب شبانه نامناسب در شرح‌حال — کم‌خوابی می‌تواند بی‌توجهی یا بی‌قراری روزانه را تشدید کند')]);
    expect(needsExclusionRulingOf(warn)).toBe(false);
    expect(collectExclusions({ anamV3: anamEvent({ sleep: 'کابوس یا هراس شبانه دارد' }), fsiq: null, adaptLow: false })[0]).toMatchObject({ key: 'sleep', strength: 'warn' });
  });

  it('«بیدارهای شبانه زیاد است» → danger با وزن ۱؛ «عادی» / گزینهٔ نامعلوم → هیچ hit', () => {
    const danger = collectExclusions({ anamV3: anamEvent({ sleep: 'بیدارهای شبانه زیاد است' }), fsiq: null, adaptLow: false });
    expect(danger).toEqual([hit('sleep', 'danger', 1, 'خواب شبانه نامناسب در شرح‌حال — کم‌خوابی می‌تواند بی‌توجهی یا بی‌قراری روزانه را تشدید کند')]);
    expect(collectExclusions({ anamV3: anamEvent({ sleep: 'عادی' }), fsiq: null, adaptLow: false })).toEqual([]);
    expect(collectExclusions({ anamV3: anamEvent({ sleep: 'گزینه آینده' }), fsiq: null, adaptLow: false })).toEqual([]);
  });

  it('ترتیب hitها: عوامل جدید بعد از عوامل قدیمی می‌آیند', () => {
    const hits = collectExclusions({ anamV3: anamEvent({ home_language: 'غیرفارسی', family_stress: 'چند مورد', sleep: 'به‌سختی می‌خوابد' }), fsiq: null, adaptLow: false });
    expect(hits.map((h) => h.key)).toEqual(['bilingualism', 'family_stress', 'sleep']);
    expect(exclusionPenaltyOf(hits)).toBe(3);
  });
});

describe('عوامل استثنا — چیپ حسی ce-sensory-chip-v1', () => {
  it('معنای payload: مجراهای sound/light/touch با برچسب سه‌سطحی؛ مجرای بالا (≥ جزئی) شمرده می‌شود', () => {
    expect(sensoryChipConcernOf(chipEvent({ sound: 2, light: 0, touch: 0 }))).toEqual({ elevated: ['صدا'], levels: [2, 0, 0] });
    expect(sensoryChipConcernOf(chipEvent({ sound: 0, light: 1, touch: 2 }))).toEqual({ elevated: ['نور', 'لمس و بافت'], levels: [0, 1, 2] });
    expect(sensoryChipConcernOf(chipEvent({ sound: 0, light: 0, touch: 0 }))).toEqual({ elevated: [], levels: [0, 0, 0] });
    expect(sensoryChipConcernOf(undefined)).toBeNull();
    expect(sensoryChipConcernOf(chipEvent({ sound: 1 }, 'ce-anamnesis-v3'))).toBeNull();
    expect(sensoryChipConcernOf({ ...chipEvent({ sound: 1 }), payload: { sound: { value: 'نامعلوم', label: 'x' } } })).toBeNull();
  });

  it('تک‌مجرا → sensory warn؛ چندمجرا → sensory danger؛ بدون نگرانی → هیچ', () => {
    const single = collectExclusions({ anamV3: undefined, fsiq: null, adaptLow: false, sensoryChip: chipEvent({ sound: 2, light: 0, touch: 0 }) });
    expect(single).toEqual([hit('sensory', 'warn', 0.75, 'حساسیت حسی در مشاهده درمانگر (چیپ حسی) — الگوی تک‌مجرا در صدا؛ شنوایی/بینایی رد نشده')]);
    const singleSlight = collectExclusions({ anamV3: undefined, fsiq: null, adaptLow: false, sensoryChip: chipEvent({ touch: 1 }) });
    expect(singleSlight).toEqual([hit('sensory', 'warn', 0.75, 'حساسیت حسی در مشاهده درمانگر (چیپ حسی) — الگوی تک‌مجرا در لمس و بافت؛ شنوایی/بینایی رد نشده')]);
    const multi = collectExclusions({ anamV3: undefined, fsiq: null, adaptLow: false, sensoryChip: chipEvent({ sound: 2, light: 1, touch: 0 }) });
    expect(multi).toEqual([hit('sensory', 'danger', 1.5, 'حساسیت حسی در مشاهده درمانگر (چیپ حسی) — الگوی چندمجرا در صدا، نور؛ شنوایی/بینایی رد نشده')]);
    expect(needsExclusionRulingOf(multi)).toBe(true);
    expect(collectExclusions({ anamV3: undefined, fsiq: null, adaptLow: false, sensoryChip: chipEvent({ sound: 0, light: 0, touch: 0 }) })).toEqual([]);
    expect(collectExclusions({ anamV3: undefined, fsiq: null, adaptLow: false, sensoryChip: chipEvent({}) })).toEqual([]);
  });

  it('هم‌زمانی شرح‌حال و چیپ: فقط یک hit حسی؛ قوی‌تر برنده و متن از منبع بالابرنده', () => {
    const anamWarn = { anamV3: anamEvent({ sensory_concern: 'متوسط' }), fsiq: null, adaptLow: false };
    expect(collectExclusions({ ...anamWarn, sensoryChip: chipEvent({ sound: 0, light: 0, touch: 0 }) })).toEqual([hit('sensory', 'warn', 0.75, 'حساسیت حسی در شرح‌حال بالا — شنوایی/بینایی رد نشده')]);
    expect(collectExclusions({ ...anamWarn, sensoryChip: chipEvent({ sound: 1 }) })).toEqual([hit('sensory', 'warn', 0.75, 'حساسیت حسی در شرح‌حال بالا — شنوایی/بینایی رد نشده')]);
    expect(collectExclusions({ ...anamWarn, sensoryChip: chipEvent({ sound: 1, light: 1 }) })).toEqual([hit('sensory', 'danger', 1.5, 'حساسیت حسی در مشاهده درمانگر (چیپ حسی) — الگوی چندمجرا در صدا، نور؛ شنوایی/بینایی رد نشده')]);
    const anamDanger = { anamV3: anamEvent({ sensory_concern: 'زیاد — نگران‌کننده' }), fsiq: null, adaptLow: false };
    expect(collectExclusions({ ...anamDanger, sensoryChip: chipEvent({ sound: 1 }) })).toEqual([hit('sensory', 'danger', 1.5, 'حساسیت حسی در شرح‌حال بالا — شنوایی/بینایی رد نشده')]);
  });

  it('شمول حسی چیپ مثل شرح‌حال: فقط روی نارساخوانی/نارسانویسی/نارساحساب', () => {
    const multi = collectExclusions({ anamV3: undefined, fsiq: null, adaptLow: false, sensoryChip: chipEvent({ sound: 2, light: 2, touch: 0 }) });
    expect(exclusionsForTarget(multi, 'dyslexia')).toHaveLength(1);
    expect(exclusionsForTarget(multi, 'adhd')).toHaveLength(0);
  });
});

describe('عوامل استثنا — اثر بر runInference', () => {
  it('فشار خانوادگی «چند مورد» + خواب شبانه → ADHD و اضطراب مالک پررنگ می‌گیرند؛ نارساخوانی دست‌نخورده', () => {
    const events = [
      anamEvent({ chief_complaint: 'بی‌قرار است', family_stress: 'چند مورد', sleep: 'بیدارهای شبانه زیاد است', morning_somatic: 'بیشتر روزها — بدون علت پزشکی' }),
      snapParentIaDanger(),
      sldEvent()
    ];
    const out = runInference(events, { now: () => new Date('2026-10-13T06:00:00.000Z') });
    expect(out.exclusions.map((x) => x.key)).toEqual(['family_stress', 'sleep']);
    const adhd = out.ranked.find((h) => h.targetKey === 'adhd')!;
    expect(adhd).toBeDefined();
    expect(adhd.exclusionPenalty).toBe(2);
    expect(adhd.needsExclusionRuling).toBe(true);
    expect(adhd.exclusionsFa.some((x) => x.includes('فشار خانوادگی'))).toBe(true);
    expect(adhd.exclusionsFa.some((x) => x.includes('خواب نامناسب'))).toBe(true);
    const anxiety = out.ranked.find((h) => h.targetKey === 'anxiety')!;
    expect(anxiety.needsExclusionRuling).toBe(true);
    const dys = out.ranked.find((h) => h.targetKey === 'dyslexia')!;
    expect(dys).toBeDefined();
    expect(dys.exclusionPenalty).toBe(0);
    expect(dys.needsExclusionRuling).toBe(false);
    expect(out.nextActions.some((a) => a.includes('فشار خانوادگی') && a.includes('رد یا تأیید'))).toBe(true);
  });

  it('خواب «به‌سختی می‌خوابد» فقط warn است — سقف اطمینان نمی‌خورد', () => {
    const out = runInference([anamEvent({ chief_complaint: 'نگران است', sleep: 'به‌سختی می‌خوابد', morning_somatic: 'بیشتر روزها — بدون علت پزشکی' })], { now: () => new Date('2026-10-13T06:00:00.000Z') });
    const anxiety = out.ranked.find((h) => h.targetKey === 'anxiety')!;
    expect(anxiety.exclusionsFa.some((x) => x.includes('خواب نامناسب'))).toBe(true);
    expect(anxiety.exclusionPenalty).toBe(0.5);
    expect(anxiety.needsExclusionRuling).toBe(false);
  });
});
