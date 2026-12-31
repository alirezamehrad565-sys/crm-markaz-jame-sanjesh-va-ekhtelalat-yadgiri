import { describe, it, expect } from 'vitest';
import { runInference, ANAMNESIS_V2_KEY, ANAMNESIS_V3_KEY, ANAM_FLAG_FIELDS, ANAM_RULE_SIGNAL } from '../infer';
import { RULES, rulesOf, EVIDENCE_WEIGHTS } from '../rules';
import { ANAM_V3_SIGNALS } from '../anamnesis-signals';
import type { EvidenceEvent, InferenceOutput } from '../types';

function anamV3(fields: Record<string, string>): EvidenceEvent {
  const payload: EvidenceEvent['payload'] = {};
  for (const [k, v] of Object.entries(fields)) payload[k] = { value: v, label: k };
  return {
    eventId: 'anam-v3',
    toolKey: ANAMNESIS_V3_KEY,
    typeTitle: 'گفت‌وگوی اول — شرح‌حال کودک (نسخه ۳)',
    status: 'completed',
    occurredAt: '2026-10-03T07:00:00.000Z',
    payload,
    analysis: null,
    bands: null,
    subscales: null
  };
}

function anamV2(chiefComplaint: string): EvidenceEvent {
  return {
    eventId: 'anam-v2',
    toolKey: ANAMNESIS_V2_KEY,
    typeTitle: 'گفت‌وگوی اول — شرح‌حال کودک',
    status: 'completed',
    occurredAt: '2026-10-03T07:00:00.000Z',
    payload: { chief_complaint: { value: chiefComplaint, label: 'شکایت اصلی' } },
    analysis: null,
    bands: null,
    subscales: null
  };
}

function w4(fsiq: number): EvidenceEvent {
  return {
    eventId: 'w1',
    toolKey: 'ce-wechsler-w4-v1',
    typeTitle: 'وکسلر ۴ — پرونده تفسیر موتور',
    status: 'completed',
    occurredAt: '2026-10-03T08:00:00.000Z',
    payload: { fsiq: { value: String(fsiq), label: 'هوشبهر کلی' } },
    analysis: null,
    bands: null,
    subscales: null
  };
}

function hypOf(out: InferenceOutput, targetKey: string) {
  return out.ranked.find((h) => h.targetKey === targetKey);
}

function atomsOf(out: InferenceOutput, targetKey: string) {
  return out.atoms.filter((a) => a.targetKey === targetKey);
}

describe('round-8 — سیم‌کشی سیگنال‌های شرح‌حال v3 به قواعد شواهد', () => {
  it('ADHD: توجه «متوسط» → شاهد شرح‌حال با وزن پرچم و اتم غیرتشخیصی؛ «کم» → هیچ', () => {
    const out = runInference([anamV3({ attention_concern: 'متوسط' })]);
    const adhd = hypOf(out, 'adhd')!;
    expect(adhd).toBeDefined();
    expect(adhd.score).toBeCloseTo(EVIDENCE_WEIGHTS.anamnesisFlag, 5);
    expect(adhd.evidenceFa.some((e) => e.includes('شرح حال'))).toBe(true);
    expect(adhd.evidenceFa.some((e) => e.includes('توجه و تمرکز'))).toBe(true);
    expect(adhd.evidenceFa.some((e) => e.includes('بی‌قراری'))).toBe(false);
    const sparse = atomsOf(out, 'adhd').find((a) => String(a.summaryFa).includes('توجه و تمرکز'));
    expect(sparse).toBeDefined();
    expect(sparse!.diagnosticAllowed).toBe(false);
    expect(sparse!.weight).toBe(EVIDENCE_WEIGHTS.anamnesisFlag);
    expect(sparse!.eventId).toBe('anam-v3');
    expect(hypOf(runInference([anamV3({ attention_concern: 'کم' })]), 'adhd')).toBeUndefined();
  });

  it('ADHD: بی‌قراری «متوسط» → فقط ردیف تکانش شلیک می‌کند؛ هر دو «متوسط» → دو شاهد و دو اتم', () => {
    const hyper = runInference([anamV3({ hyper_concern: 'متوسط' })]);
    const h = hypOf(hyper, 'adhd')!;
    expect(h.score).toBeCloseTo(1, 5);
    expect(h.evidenceFa.some((e) => e.includes('بی‌قراری و تکانش'))).toBe(true);
    expect(h.evidenceFa.some((e) => e.includes('توجه و تمرکز'))).toBe(false);
    const both = runInference([anamV3({ attention_concern: 'متوسط', hyper_concern: 'متوسط' })]);
    const hb = hypOf(both, 'adhd')!;
    expect(hb.score).toBeCloseTo(2, 5);
    expect(hb.evidenceFa.filter((e) => e.includes('شرح حال'))).toHaveLength(2);
    expect(atomsOf(both, 'adhd').filter((a) => a.diagnosticAllowed === false)).toHaveLength(2);
  });

  it('اضطراب امتحان: «زیاد — نگران‌کننده» → فرضیهٔ پشتیبان از شرح‌حال؛ «کم» → هیچ', () => {
    const ta = hypOf(runInference([anamV3({ exam_anxiety: 'زیاد — نگران‌کننده' })]), 'test_anxiety')!;
    expect(ta).toBeDefined();
    expect(ta.score).toBeCloseTo(1, 5);
    expect(ta.evidenceFa.some((e) => e.includes('شرح حال'))).toBe(true);
    expect(runInference([anamV3({ exam_anxiety: 'کم' })]).ranked).toHaveLength(0);
  });

  it('فشار خانوادگی: بحران «بله — برای خانواده» (۰٫۷۵) → فرضیه؛ «نه» → هیچ', () => {
    const fs = hypOf(runInference([anamV3({ crisis_event: 'بله — برای خانواده' })]), 'family_stress')!;
    expect(fs).toBeDefined();
    expect(fs.score).toBeCloseTo(1, 5);
    expect(fs.evidenceFa.some((e) => e.includes('رویداد بحرانی'))).toBe(true);
    expect(hypOf(runInference([anamV3({ crisis_event: 'نه' })]), 'family_stress')).toBeUndefined();
  });

  it('دو سناریوی قدیمی دست‌نخورده‌اند: دیرآموزی (v3 و v2) و اضطراب صبحگاهی (v2 و آستانهٔ ۰٫۵)', () => {
    const slow = hypOf(runInference([w4(80), anamV3({ decline_scope: 'بیشترِ درس‌ها افت کرده‌اند' })]), 'slow_learner')!;
    expect(slow.score).toBeCloseTo(3, 5);
    expect(slow.evidenceFa.some((e) => e.includes('افت تحصیلی تدریجی'))).toBe(true);
    const slowV2 = hypOf(runInference([w4(80), anamV2('از سال گذشته در بیشترِ درس‌ها افت کرده‌اند')]), 'slow_learner')!;
    expect(slowV2.score).toBeCloseTo(3, 5);
    expect(slowV2.evidenceFa.some((e) => e.includes('شرح حال'))).toBe(true);
    const anxV2 = hypOf(runInference([anamV2('صبح‌ها دل‌درد دارد و گاهی تهوع پیش از مدرسه')]), 'anxiety')!;
    expect(anxV2.score).toBeCloseTo(1, 5);
    expect(anxV2.evidenceFa.some((e) => e.includes('نشانه جسمانی صبحگاهی'))).toBe(true);
    const anxHalf = hypOf(runInference([anamV3({ morning_somatic: 'گاهی' })]), 'anxiety')!;
    expect(anxHalf.score).toBeCloseTo(1, 5);
    expect(hypOf(runInference([anamV3({ morning_somatic: 'نه' })]), 'anxiety')).toBeUndefined();
  });

  it('نشانهٔ SLD فقط روی مجموعهٔ قواعد خودش شلیک می‌کند', () => {
    const read = runInference([anamV3({ sld_read_concern: 'متوسط' })]);
    expect(hypOf(read, 'dyslexia')!.score).toBeCloseTo(1, 5);
    expect(hypOf(read, 'dysgraphia')).toBeUndefined();
    expect(hypOf(read, 'dyscalculia')).toBeUndefined();
    const write = runInference([anamV3({ sld_write_concern: 'متوسط' })]);
    expect(hypOf(write, 'dysgraphia')!.score).toBeCloseTo(1, 5);
    expect(hypOf(write, 'dyslexia')).toBeUndefined();
    const calc = runInference([anamV3({ sld_calc_concern: 'متوسط' })]);
    expect(hypOf(calc, 'dyscalculia')!.score).toBeCloseTo(1, 5);
    expect(hypOf(calc, 'dyslexia')).toBeUndefined();
  });

  it('هر ردیف شرح‌حال در RULES با جدول پرچم و نگاشت سیگنال هم‌تراز است', () => {
    for (const ruleSet of RULES) {
      const rows = ruleSet.evidence.filter((r) => r.kind === 'anamnesis');
      const specs = ANAM_FLAG_FIELDS[ruleSet.targetKey] ?? [];
      expect(specs.length, ruleSet.targetKey).toBe(rows.length);
      for (const row of rows) {
        expect(row.toolKey, ruleSet.targetKey).toBe('ce-anamnesis-v3');
        expect(row.band).toBe('danger');
        expect(row.weight).toBe(EVIDENCE_WEIGHTS.anamnesisFlag);
      }
      for (const spec of specs) {
        const signal = ANAM_V3_SIGNALS.find((s) => s.fieldKey === spec.fieldKey);
        expect(signal, spec.fieldKey).toBeDefined();
        expect(ANAM_RULE_SIGNAL[spec.fieldKey], spec.fieldKey).toBe(signal!.sigKey);
      }
    }
    expect(ANAM_FLAG_FIELDS.slow_learner![0].min).toBe(0.67);
    expect(ANAM_FLAG_FIELDS.anxiety![0].min).toBe(0.5);
    expect(rulesOf('adhd')!.evidence.filter((r) => r.kind === 'anamnesis')).toHaveLength(2);
    expect(rulesOf('test_anxiety')!.evidence.filter((r) => r.kind === 'anamnesis')).toHaveLength(1);
    expect(rulesOf('family_stress')!.evidence.filter((r) => r.kind === 'anamnesis')).toHaveLength(1);
  });
});
