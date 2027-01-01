import { describe, it, expect } from 'vitest';
import { runInference } from '../infer';
import { rulesOf } from '../rules';
import { consensusInputsOf, PROBES } from '../consensus';
import { basisSuggestionsOf } from '../basis';
import { criterionStatus } from '../criteria';
import { checklistPlanContextOf, recommendChecklistPlan, PLAN_TOOL_KEYS } from '../recommender';
import { computeSuspicion, isFresh } from '../../ot-engine/service';
import { targetOf } from '../targets';
import { PROBE_AREA_V1_V2_KEYS, hasProbeEventOfAnyVersion, probeV2KeyOfV1 } from '../probe-keys';
import { fsiqBandOf } from '../signals';
import type { EvidenceEvent } from '../types';

const ODD_V1_TITLE = 'چک‌لیست ملاکی نافرمانی مقابله‌ای';
const ODD_V2_TITLE = 'چکلیست کوتاه نافرمانی — مکمل SNAP';
const ASD_TITLE = 'چک‌لیست ملاکی اتیسم — فرم والد و معلم';
const SCARED_V2_TITLE = 'SCARED — فرم والد (نسخهٔ دوم)';
const MISSING_PROBE_READ_V1 = 'پروب روانی‌خواندن هنوز گرفته نشده است.';
const ctx = { studentAgeMonths: 108 };

function payloadOf(values: Record<string, number | string>): EvidenceEvent['payload'] {
  const out: Record<string, { value: string; label: string }> = {};
  for (const [k, v] of Object.entries(values)) out[k] = { value: String(v), label: k };
  return out;
}

function ev(toolKey: string, opts: Partial<EvidenceEvent> = {}): EvidenceEvent {
  const event: EvidenceEvent = {
    eventId: opts.eventId ?? `ev-${toolKey}-${Math.random().toString(36).slice(2, 8)}`,
    toolKey,
    typeTitle: opts.typeTitle ?? toolKey,
    status: opts.status ?? 'completed',
    occurredAt: opts.occurredAt ?? '2026-10-06T08:00:00.000Z',
    payload: opts.payload ?? null,
    analysis: opts.analysis ?? null,
    bands: opts.bands ?? null,
    subscales: opts.subscales ?? null,
    informantId: opts.informantId ?? null,
    informantRole: opts.informantRole ?? null
  };
  return event;
}

function perToolOf(events: EvidenceEvent[]): Map<string, EvidenceEvent[]> {
  const map = new Map<string, EvidenceEvent[]>();
  for (const e of events) map.set(e.toolKey, [...(map.get(e.toolKey) ?? []), e]);
  return map;
}

function oddV2Event(eventId: string, informantId: string | null, informantRole: string | null): EvidenceEvent {
  return ev('ce-odd-criteria-v2', {
    eventId,
    typeTitle: ODD_V2_TITLE,
    payload: payloadOf({ oB1: 2, oC1: 2, oD1: 2 }),
    analysis: {
      score: 6,
      band: 'بالای حد انتظار',
      answered: 3,
      total: 3,
      maxScore: 6,
      subscaleScores: [{ id: 'main', name: 'مقیاس اصلی', score: 6, max: 6, band: 'بالای حد انتظار', color: 'danger' }]
    },
    informantId,
    informantRole
  });
}

function oddV1Event(eventId: string, informantId: string | null, informantRole: string | null): EvidenceEvent {
  return ev('ce-odd-criteria-v1', {
    eventId,
    typeTitle: ODD_V1_TITLE,
    payload: payloadOf({ oA1: 2, oA2: 2, oA3: 2, oA4: 2, oA5: 2, oA6: 2, oA7: 2, oA8: 2, oB1: 2, oC1: 2, oD1: 0 }),
    analysis: {
      score: 18,
      band: null,
      answered: 11,
      total: 11,
      maxScore: 22,
      subscaleScores: [{ id: 'crita', name: 'ملاک A', score: 16, max: 16, band: null, color: 'danger' }]
    },
    informantId,
    informantRole
  });
}

function probeV1Event(value: number, grade: string | null): EvidenceEvent {
  const def = PROBES.find((p) => p.toolKey === 'ce-probe-read-v1')!;
  const payload: Record<string, { value: string; label: string }> = {
    [def.valueField]: { value: String(value), label: String(value) }
  };
  if (grade !== null) payload[def.gradeField] = { value: grade, label: grade };
  return ev('ce-probe-read-v1', { eventId: `probe-v1-${value}-${grade ?? 'nograde'}`, typeTitle: def.fa, payload });
}

function probeV2Event(color: 'ok' | 'danger' = 'danger'): EvidenceEvent {
  const score = color === 'danger' ? 42 : 92;
  const bandLabel = color === 'danger' ? 'زیر انتظار پایه' : 'در انتظار پایه';
  return ev('ce-probe-read-v2', {
    eventId: `probe-v2-${color}`,
    typeTitle: 'آزمون کوتاه خواندن — نسخهٔ دوم (تخمین داخلی)',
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

function anamV3Event(fields: Record<string, string>): EvidenceEvent {
  return ev('ce-anamnesis-v3', { eventId: 'anam-v3', payload: payloadOf(fields) });
}

function asdEvent(eventId: string, informantId: string | null, aC1: string, aD1: string): EvidenceEvent {
  const values: Record<string, string> = {};
  for (let i = 1; i <= 6; i++) values[`aA${i}`] = '2';
  for (let i = 1; i <= 7; i++) values[`aB${i}`] = '2';
  values['aC1'] = aC1;
  values['aD1'] = aD1;
  return ev('ce-asd-criteria-v1', {
    eventId,
    typeTitle: ASD_TITLE,
    payload: payloadOf(values),
    informantId,
    informantRole: null
  });
}

function wechslerEngine(): Record<string, unknown> {
  const idx = (v: number) => ({ scaled: v, percentile: null });
  const acidCodes = ['AR', 'CD', 'IN', 'DS'];
  return {
    ok: true,
    engineVersion: '',
    snapshot: {
      fsiq: 90,
      indexScatter: 12,
      indices: { VCI: idx(100), PRI: idx(100), WMI: idx(88), PSI: idx(88), FSIQ: idx(90) },
      subtests: acidCodes.map((code) => ({ code, scaled: 6 }))
    },
    profile: {
      vci: idx(100),
      pri: idx(100),
      wmi: idx(88),
      psi: idx(88),
      fsiq: 90,
      gai: null,
      gaiValidity: null,
      indexScatter: 12,
      fsiqBand: fsiqBandOf(90),
      acid: { codes: acidCodes, scaled: { AR: 6, CD: 6, IN: 6, DS: 6 } },
      cad: null,
      step5: { strengths: [], weaknesses: [] },
      substitutes: [],
      flags: []
    },
    hypotheses: [],
    signals: []
  };
}

function wechslerEvent(): EvidenceEvent {
  return ev('ce-wechsler-w4-v1', {
    eventId: 'w-engine',
    payload: { engine_output: { value: JSON.stringify(wechslerEngine()), label: 'خروجی موتور تفسیر' } }
  });
}

const NOW = () => new Date('2026-11-25T12:00:00Z');
const freshIso = (iso: string) => isFresh(iso, NOW);

function scaredOtEvent(toolKey: 'ce-scared-p-v1' | 'ce-scared-p-v2', score: number): EvidenceEvent {
  return ev(toolKey, {
    eventId: `${toolKey}-${score}`,
    occurredAt: '2026-08-01T10:00:00Z',
    analysis: {
      score,
      band: null,
      answered: 41,
      total: 41,
      maxScore: 123,
      subscaleScores: [{ id: 'gad', name: 'اضطراب فراگیر', score: 9, max: 9, band: 'بالا', color: 'danger' }]
    }
  });
}

describe('سازگاری بازنشستگی — اسم مستعار اجماع نسخهٔ دوم (ODD و SCARED)', () => {
  it('ODD — بدون رویداد v1، رویدادهای v2 زیر کلید v1 برای ورودی اجماع نشسته می‌شوند', () => {
    const v2Events = [oddV2Event('o-v2-1', 'chat:madar', 'parent'), oddV2Event('o-v2-2', 'chat:moallem', 'teacher')];
    const perTool = perToolOf(v2Events);
    const out = consensusInputsOf(rulesOf('odd')!, perTool);
    expect(out.get('ce-odd-criteria-v1')).toEqual(v2Events);
    expect(out.get('ce-odd-criteria-v2')).toEqual(v2Events);
    expect(out.get('ce-scared-p-v1')).toBeUndefined();
  });

  it('SCARED — اسم مستعار پیشین دست‌نخورده می‌ماند و کلیدهای دیگر کپی نمی‌شوند', () => {
    const v2Event = ev('ce-scared-p-v2', { eventId: 's-v2-1', analysis: { score: 30, band: null, answered: 41, total: 41, maxScore: 123 } });
    const perTool = perToolOf([v2Event]);
    const out = consensusInputsOf(rulesOf('anxiety')!, perTool);
    expect(out.get('ce-scared-p-v1')).toEqual([v2Event]);
    expect(out.get('ce-odd-criteria-v1')).toBeUndefined();
  });

  it('رویداد v1 موجود یا v2 غایب → همان نقشهٔ ورودی بدون کپی برمی‌گردد', () => {
    const withV1 = perToolOf([oddV1Event('o-v1-1', 'chat:madar', 'parent'), oddV2Event('o-v2-3', 'chat:moallem', 'teacher')]);
    expect(consensusInputsOf(rulesOf('odd')!, withV1)).toBe(withV1);
    const withoutAny = perToolOf([ev('ce-sld-read-v1', { eventId: 'x1' })]);
    expect(consensusInputsOf(rulesOf('odd')!, withoutAny)).toBe(withoutAny);
    expect(consensusInputsOf(rulesOf('adhd')!, withoutAny)).toBe(withoutAny);
  });
});

describe('سازگاری بازنشستگی — مسیر ODD فقط با نسخهٔ دوم', () => {
  it('دو فرم کوتاه v2 از دو پرکننده → فرضیه نافرمانی با ملاک‌های B/C/D برآورده؛ بدون ناهم‌رأیی و بدون شاهد اجماع', () => {
    const out = runInference([
      oddV2Event('o-v2-p', 'chat:madar', 'parent'),
      oddV2Event('o-v2-t', 'chat:moallem', 'teacher')
    ]);
    const odd = out.ranked.find((h) => h.targetKey === 'odd');
    expect(odd).toBeDefined();
    const crit = Object.fromEntries(out.criteria.filter((c) => c.targetKey === 'odd').map((c) => [c.criterionId, c.status]));
    expect(crit['odd.b']).toBe('met');
    expect(crit['odd.c']).toBe('met');
    expect(crit['odd.d']).toBe('met');
    expect(crit['odd.a1']).toBe('unknown');
    expect(odd!.evidenceFa.some((e) => e.includes('گزارش خانه و مدرسه هم‌رأی است'))).toBe(false);
    expect(out.discrepancies.every((d) => !d.includes('نافرمانی'))).toBe(true);
  });

  it('جفت معادل v1 (والد+معلم) → شاهد اجماع «هم‌رأی» و ملاک A کامل — مقایسه با جفت v2', () => {
    const out = runInference([
      oddV1Event('o-v1-p', 'chat:madar', 'parent'),
      oddV1Event('o-v1-t', 'chat:moallem', 'teacher')
    ]);
    const odd = out.ranked.find((h) => h.targetKey === 'odd')!;
    expect(odd).toBeDefined();
    expect(odd.evidenceFa.some((e) => e.includes('گزارش خانه و مدرسه هم‌رأی است'))).toBe(true);
    expect(odd.evidenceFa.some((e) => e.includes('ملاک A نافرمانی'))).toBe(true);
    const crit = Object.fromEntries(out.criteria.filter((c) => c.targetKey === 'odd').map((c) => [c.criterionId, c.status]));
    expect(crit['odd.a1']).toBe('met');
    expect(crit['odd.b']).toBe('met');
    expect(crit['odd.c']).toBe('met');
  });
});

describe('سازگاری بازنشستگی — اقناع پروب با نسخهٔ دوم در پوشش و پیشنهادها', () => {
  it('فقط پروب v2 → ناگ «پروب هنوز گرفته نشده» برای حوزه خواندن حذف می‌شود؛ ناگ چک‌لیست می‌ماند', () => {
    const out = runInference([probeV2Event('danger')]);
    const dys = out.ranked.find((h) => h.targetKey === 'dyslexia')!;
    expect(dys).toBeDefined();
    expect(dys.missingFa.every((m) => !m.includes('پروب'))).toBe(true);
    expect(dys.missingFa.length).toBeGreaterThanOrEqual(1);
    expect(dys.missingFa[0]).toContain('چک‌لیست');
    expect(out.nextActions.every((a) => !a.includes(MISSING_PROBE_READ_V1))).toBe(true);
  });

  it('فقط پروب v1 → رفتار پیشین: بدون ناگ v1، با ناگ نسخهٔ دوم', () => {
    const out = runInference([probeV1Event(40, 'دوم')]);
    const dys = out.ranked.find((h) => h.targetKey === 'dyslexia')!;
    expect(dys.missingFa.some((m) => m.includes(MISSING_PROBE_READ_V1))).toBe(false);
    expect(dys.missingFa.some((m) => m.includes('نسخه ۲') && m.includes('ثبت نشده'))).toBe(true);
  });

  it('بدون هیچ پروب → ناگ نسخهٔ دوم سر جایش است و پیشنهاد v1 نمی‌آید', () => {
    const out = runInference([anamV3Event({ chief_complaint: 'خواندن کند است', sld_read_concern: 'زیاد — نگران‌کننده' })]);
    const dys = out.ranked.find((h) => h.targetKey === 'dyslexia')!;
    expect(dys).toBeDefined();
    expect(dys.missingFa.some((m) => m.includes('نسخه ۲') && m.includes('ثبت نشده'))).toBe(true);
    expect(dys.missingFa.some((m) => m.includes(MISSING_PROBE_READ_V1))).toBe(false);
  });

  it('کمکی‌های کلید پروب — نگاشت سه حوزه و شناسایی هر دو نسخه در فهرست رویدادها', () => {
    expect(probeV2KeyOfV1('ce-probe-read-v1')).toBe('ce-probe-read-v2');
    expect(probeV2KeyOfV1('ce-probe-calc-v2')).toBeNull();
    expect(probeV2KeyOfV1('ce-sld-read-v1')).toBeNull();
    const v2Only = [probeV2Event('ok')];
    expect(hasProbeEventOfAnyVersion(v2Only, 'read')).toBe(true);
    expect(hasProbeEventOfAnyVersion(v2Only, 'write')).toBe(false);
    expect(hasProbeEventOfAnyVersion([probeV1Event(40, 'دوم')], 'read')).toBe(true);
    expect(hasProbeEventOfAnyVersion([], 'calc')).toBe(false);
    expect(PROBE_AREA_V1_V2_KEYS.write).toEqual({ v1Key: 'ce-probe-write-v1', v2Key: 'ce-probe-write-v2' });
  });
});

describe('سازگاری بازنشستگی — پیشنهاد مبنای پایهٔ خارج از پوشش هنجار', () => {
  const rulesOfKey = (out: ReturnType<typeof basisSuggestionsOf>, targetKey: string) =>
    out.find((b) => b.targetKey === targetKey)?.rules ?? [];

  it('فقط v1 با پایهٔ بیرون از پوشش → پیشنهاد ارتقا به نسخهٔ دوم', () => {
    const out = basisSuggestionsOf([probeV1Event(10, 'نهم')]);
    const caveat = rulesOfKey(out, 'dyslexia').find((r) => r.key === 'dyslexia_probe_grade_uncovered');
    expect(caveat).toBeDefined();
    expect(caveat!.thenFa).toContain('نسخهٔ دوم');
  });

  it('پروب v2 همان حوزه موجود → پیشنهاد پایهٔ بیرون از پوشش تکرار نمی‌شود', () => {
    const out = basisSuggestionsOf([probeV1Event(10, 'نهم'), probeV2Event('danger')]);
    expect(rulesOfKey(out, 'dyslexia').some((r) => r.key.endsWith('_probe_grade_uncovered'))).toBe(false);
  });
});

describe('سازگاری بازنشستگی — قاعدهٔ پایه توصیه‌گر (r2) پروب نسخهٔ دوم را پیشنهاد می‌کند', () => {
  it('پرونده تازه با گپ شاخصی و الگوی ACID → پروب خواندن نسخهٔ دوم core، بدون کلید v1', () => {
    const plan = recommendChecklistPlan(checklistPlanContextOf([wechslerEvent()]));
    const probe = plan.items.find((i) => i.toolKey === PLAN_TOOL_KEYS.probeReadV2);
    expect(probe).toBeDefined();
    expect(probe!.priority).toBe('core');
    expect(probe!.hypothesisKeys).toContain('r2');
    expect(plan.items.map((i) => i.toolKey)).not.toContain(PLAN_TOOL_KEYS.probeRead);
    expect(plan.items.map((i) => i.toolKey)).toContain(PLAN_TOOL_KEYS.sldRead);
  });
});

describe('سازگاری بازنشستگی — موتور کاردرمانی با SCARED نسخهٔ دوم', () => {
  const signalsOf = (events: EvidenceEvent[]) =>
    computeSuspicion(events as unknown as Parameters<typeof computeSuspicion>[0], null, freshIso).signals
      .filter((s) => s.construct === 'anxiety');

  it('v2 با نمرهٔ کل و زیرمقیاس gad → خروجی اضطراب بایت‌به‌بایت برابر v1 معادل', () => {
    const fromV1 = signalsOf([scaredOtEvent('ce-scared-p-v1', 30)]);
    const fromV2 = signalsOf([scaredOtEvent('ce-scared-p-v2', 30)]);
    expect(fromV1).toHaveLength(1);
    expect(JSON.stringify(fromV1)).toBe(JSON.stringify(fromV2));
    expect(fromV2[0].level).toBe('high');
    expect(fromV2[0].sources).toEqual(['parent']);
  });

  it('باندهای v2 — ۲۴ هشدار، ۱۹ بی‌سگنال؛ v1 تنها هم دست‌نخورده', () => {
    expect(signalsOf([scaredOtEvent('ce-scared-p-v2', 24)])[0]?.level).toBe('watch');
    expect(signalsOf([scaredOtEvent('ce-scared-p-v2', 19)])).toHaveLength(0);
    expect(signalsOf([scaredOtEvent('ce-scared-p-v1', 30)])[0]?.level).toBe('high');
    expect(signalsOf([scaredOtEvent('ce-scared-p-v1', 19)])).toHaveLength(0);
  });
});

describe('سازگاری بازنشستگی — ملاک‌های C و D اتیسم از چک‌لیست ملاکی', () => {
  it('نگاشت autism.c و autism.d با آیتم aC1/aD1 و برش ۲ ثبت شده؛ autism.e بدون نگاشت می‌ماند', () => {
    const autism = rulesOf('autism')!;
    const mapped = autism.criteriaMap.filter((m) => m.criterionId === 'autism.c' || m.criterionId === 'autism.d');
    expect(mapped).toEqual([
      { criterionId: 'autism.c', toolKey: 'ce-asd-criteria-v1', itemRefs: ['aC1'], passScore: 2 },
      { criterionId: 'autism.d', toolKey: 'ce-asd-criteria-v1', itemRefs: ['aD1'], passScore: 2 }
    ]);
    expect(autism.criteriaMap.some((m) => m.criterionId === 'autism.e')).toBe(false);
  });

  it('دو پرکنندهٔ متمایز با aC1=۲ و aD1=۲ → هر دو ملاک برآورده', () => {
    const events = [
      asdEvent('asd-p', 'web:1', '2', '2'),
      asdEvent('asd-t', 'web:2', '2', '2')
    ];
    const perTool = perToolOf(events);
    expect(criterionStatus('autism.c', rulesOf('autism')!, perTool, ctx).status).toBe('met');
    expect(criterionStatus('autism.d', rulesOf('autism')!, perTool, ctx).status).toBe('met');
  });

  it('یک پرکننده → ناقص؛ پاسخ همه‌صفر → برآورده‌نشده؛ autism.e نامشخص می‌ماند', () => {
    const single = perToolOf([asdEvent('asd-one', 'web:1', '2', '2')]);
    expect(criterionStatus('autism.c', rulesOf('autism')!, single, ctx).status).toBe('partial');
    const zeros = perToolOf([asdEvent('asd-zero', 'web:1', '0', '0')]);
    expect(criterionStatus('autism.c', rulesOf('autism')!, zeros, ctx).status).toBe('not_met');
    expect(criterionStatus('autism.d', rulesOf('autism')!, zeros, ctx).status).toBe('not_met');
    expect(criterionStatus('autism.e', rulesOf('autism')!, perToolOf([asdEvent('asd-e', 'web:1', '2', '2')]), ctx).status).toBe('unknown');
  });
});

describe('سازگاری بازنشستگی — فهرست‌های دوگانهٔ ابزار در هدف‌ها', () => {
  it('پروب‌های SLD و SCARED و ODD هر دو نسخه را دارند؛ اتیسم و شرح‌حال دست‌نخورده', () => {
    expect(targetOf('dyslexia')!.probes).toEqual(['ce-probe-read-v1', 'ce-probe-read-v2']);
    expect(targetOf('dysgraphia')!.probes).toEqual(['ce-probe-write-v1', 'ce-probe-write-v2']);
    expect(targetOf('dyscalculia')!.probes).toEqual(['ce-probe-calc-v1', 'ce-probe-calc-v2']);
    expect(targetOf('anxiety')!.instruments).toEqual(['ce-scared-p-v1', 'ce-scared-p-v2']);
    expect(targetOf('test_anxiety')!.instruments).toEqual(['ce-scared-p-v1', 'ce-scared-p-v2']);
    expect(targetOf('odd')!.instruments).toEqual(['ce-odd-criteria-v1', 'ce-odd-criteria-v2']);
    expect(targetOf('autism')!.instruments).toEqual(['ce-asd-criteria-v1']);
    expect(targetOf('transition')!.instruments).toEqual(['ce-anamnesis-v3']);
  });
});
