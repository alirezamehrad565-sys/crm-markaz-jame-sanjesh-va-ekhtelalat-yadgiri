import { describe, it, expect } from 'vitest';
import { runInference } from '../infer';
import { RULES, rulesOf, EVIDENCE_WEIGHTS } from '../rules';
import { convergenceSourceOfTool } from '../convergence';
import { BASIS_RULES, basisSuggestionsOf } from '../basis';
import { dcdqDangerCutoffFor } from '../instruments';
import type { EvidenceEvent, InferenceOutput } from '../types';

function ev(toolKey: string, opts: Partial<EvidenceEvent> = {}): EvidenceEvent {
  return {
    eventId: opts.eventId ?? `ev-${toolKey}-${Math.random().toString(36).slice(2, 8)}`,
    toolKey,
    typeTitle: opts.typeTitle ?? toolKey,
    status: opts.status ?? 'completed',
    occurredAt: opts.occurredAt ?? '2026-10-03T08:00:00.000Z',
    payload: opts.payload ?? null,
    analysis: opts.analysis ?? null,
    bands: opts.bands ?? null,
    subscales: opts.subscales ?? null
  };
}

function payloadOf(values: Record<string, number>): EvidenceEvent['payload'] {
  const out: Record<string, { value: string; label: string }> = {};
  for (const [k, v] of Object.entries(values)) out[k] = { value: String(v), label: k };
  return out;
}

const PROBE_V2_TITLE = 'آزمون کوتاه خواندن — نسخهٔ دوم (تخمین داخلی)';
const CLASS_T_TITLE = 'ملاک‌های کلاسی خواندن/نوشتن/حساب — فرم معلم';
const SCARED_V2_TITLE = 'SCARED — فرم والد (نسخهٔ دوم)';

function probeV2Event(opts: { color?: 'ok' | 'warn' | 'danger'; score?: number } = {}): EvidenceEvent {
  const color = opts.color ?? 'danger';
  const score = opts.score ?? 42;
  const bandLabel = color === 'danger' ? 'زیر انتظار پایه' : color === 'warn' ? 'نزدیک انتظار پایه' : 'در انتظار پایه';
  return ev('ce-probe-read-v2', {
    eventId: `probe-v2-${color}`,
    typeTitle: PROBE_V2_TITLE,
    analysis: {
      score,
      band: bandLabel,
      answered: 4,
      total: 4,
      maxScore: 100,
      subscaleScores: [{ id: 'main', name: 'مقیاس اصلی', score, max: 100, band: bandLabel, color }]
    }
  });
}

function classTEvent(sldRead: 'ok' | 'danger'): EvidenceEvent {
  return ev('ce-sld-class-t-v1', {
    eventId: `class-t-${sldRead}`,
    typeTitle: CLASS_T_TITLE,
    payload: payloadOf({ t01: 0, t02: 0, t03: 0, t04: 0, t05: 0, t06: 0, t07: 0, t08: 0, t09: 0, t10: 0, t11: 0, t12: 0 }),
    analysis: {
      score: sldRead === 'danger' ? 9 : 0,
      band: sldRead === 'danger' ? 'قابل توجه — نیاز به بررسی بیشتر' : 'در محدوده عادی',
      answered: 12,
      total: 12,
      maxScore: 24,
      subscaleScores: [
        { id: 'sld_read', name: 'خواندن در کلاس', score: sldRead === 'danger' ? 9 : 0, max: 8, band: sldRead === 'danger' ? 'قابل توجه — نیاز به بررسی بیشتر' : 'در محدوده عادی', color: sldRead },
        { id: 'sld_write', name: 'نوشتن و املاء در کلاس', score: 0, max: 8, band: 'در محدوده عادی', color: 'ok' },
        { id: 'sld_calc', name: 'حساب در کلاس', score: 0, max: 8, band: 'در محدوده عادی', color: 'ok' }
      ]
    }
  });
}

function scaredV2Event(opts: { danger?: boolean; withItems?: boolean } = {}): EvidenceEvent {
  const danger = opts.danger ?? true;
  const payload = opts.withItems ? payloadOf({ sc04: 2, sc14: 2, sc16: 2, sc02: 0, sc11: 0, sc21: 0 }) : null;
  return ev('ce-scared-p-v2', {
    eventId: `scared-v2-${danger}`,
    typeTitle: SCARED_V2_TITLE,
    payload,
    analysis: { score: danger ? 30 : 8, band: danger ? 'بالای مرز ۲۵' : 'در بازه عادی', answered: 41, total: 41, maxScore: 123 },
    bands: [
      { max: 25, label: 'در بازه عادی', color: 'ok' },
      { max: 9999, label: 'بالای مرز ۲۵', color: 'danger' }
    ]
  });
}

function dysOf(out: InferenceOutput) {
  return out.ranked.find((h) => h.targetKey === 'dyslexia');
}

describe('round-2 — قواعد v2 پروب روی اهداف SLD', () => {
  it('خطر پروب خواندن v2 (زیرمقیاس main) با وزن ۲ شاهد نارساخوانی می‌سازد', () => {
    const rule = rulesOf('dyslexia')!.evidence.find((r) => r.toolKey === 'ce-probe-read-v2')!;
    expect(rule).toBeTruthy();
    expect(rule.kind).toBe('instrument');
    expect(rule.subscaleId).toBe('main');
    expect(rule.band).toBe('danger');
    expect(rule.weight).toBe(EVIDENCE_WEIGHTS.probeDanger);
    expect(rule.weight).toBe(2);
    expect(rule.fa).toContain('تخمین داخلی');

    const out = runInference([probeV2Event()]);
    const h = dysOf(out)!;
    expect(h).toBeDefined();
    expect(h.score).toBeCloseTo(2, 5);
    expect(h.confidence).toBe('متوسط');
    expect(h.evidenceFa.some((e) => e.includes('پروب خواندن v2'))).toBe(true);
    expect(out.dataCoverage.seen).toContain('ce-probe-read-v2');
  });

  it('پروب v2 سالم → هیچ فرضیه نارساخوانی از پروب ساخته نمی‌شود', () => {
    expect(runInference([probeV2Event({ color: 'ok', score: 90 })]).ranked).toHaveLength(0);
  });

  it('نسخهٔ اول دست‌نخورده است — قاعدهٔ probe و وزن‌های round-1', () => {
    const dys = rulesOf('dyslexia')!;
    const v1 = dys.evidence.find((r) => r.toolKey === 'ce-probe-read-v1')!;
    expect(v1.kind).toBe('probe');
    expect(v1.band).toBe('danger');
    expect(v1.weight).toBe(EVIDENCE_WEIGHTS.probeDanger);
    expect(v1.fa).toContain('پروب خواندن');
    expect(dys.nextInstrument).toContain('ce-probe-read-v1');
    expect(dys.nextInstrument).toContain('ce-probe-read-v2');
    expect(rulesOf('dysgraphia')!.nextInstrument).toContain('ce-probe-write-v2');
    expect(rulesOf('dyscalculia')!.nextInstrument).toContain('ce-probe-calc-v2');
    expect(RULES.filter((r) => r.targetKey === 'odd').every((r) => r.voteMode === 'any_distinct')).toBe(true);
    expect([dcdqDangerCutoffFor(7), dcdqDangerCutoffFor(9), dcdqDangerCutoffFor(12)]).toEqual([31, 40, 42]);
  });
});

describe('round-2 — فرم معلم کلاسی (ce-sld-class-t-v1)', () => {
  it('زیرمقیاس sld_read خطر → شاهد وزن ۱ و هم‌گرایی نشان «مدرسه»', () => {
    const rule = rulesOf('dyslexia')!.evidence.find((r) => r.toolKey === 'ce-sld-class-t-v1')!;
    expect(rule.subscaleId).toBe('sld_read');
    expect(rule.band).toBe('danger');
    expect(rule.weight).toBe(EVIDENCE_WEIGHTS.instrumentWarn);
    expect(rule.weight).toBe(1);
    expect(rule.fa).toContain('فرم معلم کلاسی');

    const out = runInference([classTEvent('danger')]);
    const h = dysOf(out)!;
    expect(h.score).toBeCloseTo(1, 5);
    expect(h.evidenceFa.some((e) => e.includes('فرم معلم کلاسی'))).toBe(true);
    const conv = out.convergence.find((c) => c.targetKey === 'dyslexia')!;
    expect(conv).toBeDefined();
    expect(conv.state).toBe('تنها');
    expect(conv.implicationFa).toContain('مدرسه');
  });

  it('سه زیرمقیاس معلم روی سه هدف جدا شلیک می‌کنند', () => {
    const rules = [
      rulesOf('dyslexia')!.evidence.find((r) => r.toolKey === 'ce-sld-class-t-v1'),
      rulesOf('dysgraphia')!.evidence.find((r) => r.toolKey === 'ce-sld-class-t-v1'),
      rulesOf('dyscalculia')!.evidence.find((r) => r.toolKey === 'ce-sld-class-t-v1')
    ];
    expect(rules.map((r) => r!.subscaleId)).toEqual(['sld_read', 'sld_write', 'sld_calc']);
    expect(rules.every((r) => r!.weight === EVIDENCE_WEIGHTS.instrumentWarn)).toBe(true);
  });

  it('فرم معلم سالم → شاهدی نمی‌سازد', () => {
    expect(runInference([classTEvent('ok')]).ranked).toHaveLength(0);
  });
});

describe('round-2 — SCARED v2 روی هدف اضطراب', () => {
  it('نمره کل خطر → شاهد وزن ۲؛ ملاک anxiety.a1 با آیتم‌های v2 ناقص برآورده می‌شود', () => {
    const rule = rulesOf('anxiety')!.evidence.find((r) => r.toolKey === 'ce-scared-p-v2')!;
    expect(rule.kind).toBe('instrument');
    expect(rule.band).toBe('danger');
    expect(rule.weight).toBe(EVIDENCE_WEIGHTS.instrumentDanger);
    expect(rule.fa).toContain('SCARED v2');

    const out = runInference([scaredV2Event({ withItems: true })]);
    const h = out.ranked.find((x) => x.targetKey === 'anxiety')!;
    expect(h).toBeDefined();
    expect(h.score).toBeCloseTo(2, 5);
    expect(h.evidenceFa.some((e) => e.includes('SCARED v2'))).toBe(true);
    const a1 = out.criteria.find((c) => c.targetKey === 'anxiety' && c.criterionId === 'anxiety.a1')!;
    expect(a1.status).toBe('partial');
    expect(a1.sources).toContain(SCARED_V2_TITLE);
    expect(out.convergence.find((c) => c.targetKey === 'anxiety')).toBeDefined();
  });

  it('criteriaMap اضطراب هر دو کلید v1 و v2 را دارد و nextInstrument کامل است', () => {
    const anxiety = rulesOf('anxiety')!;
    expect(anxiety.criteriaMap.filter((m) => m.criterionId === 'anxiety.a1').map((m) => m.toolKey).sort())
      .toEqual(['ce-scared-p-v1', 'ce-scared-p-v2']);
    expect(anxiety.criteriaMap.filter((m) => m.criterionId === 'anxiety.a3').map((m) => m.toolKey).sort())
      .toEqual(['ce-scared-p-v1', 'ce-scared-p-v2']);
    expect(anxiety.nextInstrument).toEqual(['ce-scared-p-v1', 'ce-scared-p-v2']);
    const v2a1 = anxiety.criteriaMap.find((m) => m.toolKey === 'ce-scared-p-v2' && m.criterionId === 'anxiety.a1')!;
    expect(v2a1.itemRefs).toEqual(['sc04', 'sc14', 'sc13']);
  });

  it('SCARED v2 سالم → فرضیه اضطراب ساخته نمی‌شود', () => {
    expect(runInference([scaredV2Event({ danger: false })]).ranked).toHaveLength(0);
  });
});

describe('round-2 — نقش هم‌گرایی منابع جدید', () => {
  it('نقشهٔ منبع: پروب‌های v2 → پروب؛ فرم معلم کلاسی → مدرسه؛ SCARED v2 → خانواده', () => {
    expect(convergenceSourceOfTool('ce-probe-read-v2')).toBe('probe');
    expect(convergenceSourceOfTool('ce-probe-write-v2')).toBe('probe');
    expect(convergenceSourceOfTool('ce-probe-calc-v2')).toBe('probe');
    expect(convergenceSourceOfTool('ce-sld-class-t-v1')).toBe('teacher');
    expect(convergenceSourceOfTool('ce-scared-p-v2')).toBe('family');
    expect(convergenceSourceOfTool('ce-probe-read-v1')).toBe('probe');
    expect(convergenceSourceOfTool('ce-scared-p-v1')).toBe('family');
  });

  it('دو منبع مستقل (پروب v2 + فرم معلم) → هم‌گرا', () => {
    const out = runInference([probeV2Event(), classTEvent('danger')]);
    const conv = out.convergence.find((c) => c.targetKey === 'dyslexia')!;
    expect(conv.state).toBe('هم‌گرا');
    expect(conv.implicationFa).toContain('پروب عملکردی');
    expect(conv.implicationFa).toContain('مدرسه');
  });
});

describe('round-2 — قواعد مبنای مداخله (basis)', () => {
  it('کلیدهای جدید در BASIS_RULES ثبت شده‌اند', () => {
    const keys = BASIS_RULES.map((r) => r.key);
    for (const k of ['dyslexia_probe_v2', 'dysgraphia_probe_v2', 'dyscalculia_probe_v2', 'dyslexia_class_teacher', 'dysgraphia_class_teacher', 'dyscalculia_class_teacher']) {
      expect(keys, k).toContain(k);
    }
  });

  it('پروب v2 خطر → پیشنهاد مبنای «کالیبراسیون با پروب نرمال‌دار»؛ فرم معلم → پیشنهاد هماهنگی کلاسی', () => {
    const fromV2 = basisSuggestionsOf([probeV2Event()]).find((b) => b.targetKey === 'dyslexia')!;
    expect(fromV2.rules.some((r) => r.key === 'dyslexia_probe_v2' && r.thenFa.includes('پروب نرمال‌دار'))).toBe(true);
    const fromTeacher = basisSuggestionsOf([classTEvent('danger')]).find((b) => b.targetKey === 'dyslexia')!;
    expect(fromTeacher.rules.some((r) => r.key === 'dyslexia_class_teacher' && r.sourceFa === 'فرم معلم کلاسی')).toBe(true);
    const fromCalc = basisSuggestionsOf([{
      ...classTEvent('danger'),
      analysis: {
        score: 9, band: 'قابل توجه — نیاز به بررسی بیشتر', answered: 12, total: 12, maxScore: 24,
        subscaleScores: [
          { id: 'sld_read', name: 'خواندن در کلاس', score: 0, max: 8, band: 'در محدوده عادی', color: 'ok' },
          { id: 'sld_write', name: 'نوشتن و املاء در کلاس', score: 0, max: 8, band: 'در محدوده عادی', color: 'ok' },
          { id: 'sld_calc', name: 'حساب در کلاس', score: 9, max: 8, band: 'قابل توجه — نیاز به بررسی بیشتر', color: 'danger' }
        ]
      }
    }]).find((b) => b.targetKey === 'dyscalculia')!;
    expect(fromCalc.rules.some((r) => r.key === 'dyscalculia_class_teacher')).toBe(true);
  });
});
