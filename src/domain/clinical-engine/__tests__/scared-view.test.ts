import { describe, it, expect } from 'vitest';
import { scaredViewOf, scaredSchoolAvoidanceOf, newestScaredEventOf, SCARED_V1_KEY, SCARED_V2_KEY } from '../scared-view';
import { hearingReferralClosedBy, hearingRuledOutNoteOf, HEARING_REFERRAL_CLOSED_FA } from '../hearing-closure';
import { basisSuggestionsOf } from '../basis';
import { engineFactsOf, runInference } from '../infer';
import { rulesOf, EVIDENCE_WEIGHTS, SCARED_SCHOOL_CUTOFF } from '../rules';
import { batteryDef } from '../instruments';
import { ruleColor } from '../consensus';
import type { CaseEventBandColor, CaseEventSubscaleScore } from '@domain/case-events';
import type { EvidenceEvent } from '../types';

const T0 = '2026-01-10T08:00:00.000Z';
const T1 = '2026-02-10T08:00:00.000Z';
const T2 = '2026-03-10T08:00:00.000Z';

function subscale(id: string, score: number, max: number, color: CaseEventBandColor | null): CaseEventSubscaleScore {
  return { id, name: id, score, max, band: color === 'danger' ? 'قابل توجه — نیاز به بررسی بیشتر' : color === 'warn' ? 'اجتناب از مدرسه — قابل توجه' : 'در محدوده عادی', color };
}

function scaredEvent(
  toolKey: typeof SCARED_V1_KEY | typeof SCARED_V2_KEY,
  opts: { occurredAt?: string; total?: number; band?: string; gad?: number | null; panic?: number | null; sch?: number | null; status?: string; withAnalysis?: boolean } = {}
): EvidenceEvent {
  const scores: CaseEventSubscaleScore[] = [];
  if (opts.panic !== null && opts.panic !== undefined) scores.push(subscale('panic', opts.panic, toolKey === SCARED_V2_KEY ? 26 : 22, opts.panic >= 7 ? 'danger' : 'ok'));
  if (opts.gad !== null && opts.gad !== undefined) scores.push(subscale('gad', opts.gad, 18, opts.gad >= 9 ? 'danger' : 'ok'));
  if (opts.sch !== null && opts.sch !== undefined) scores.push(subscale('sch', opts.sch, toolKey === SCARED_V2_KEY ? 8 : 6, toolKey === SCARED_V2_KEY ? (opts.sch >= SCARED_SCHOOL_CUTOFF ? 'warn' : 'ok') : null));
  const total = opts.total ?? 30;
  return {
    eventId: `${toolKey}-${opts.occurredAt ?? T0}`,
    toolKey,
    typeTitle: toolKey === SCARED_V2_KEY ? 'SCARED — فرم والد (نسخهٔ دوم)' : 'SCARED — فرم والد',
    status: opts.status ?? 'completed',
    occurredAt: opts.occurredAt ?? T0,
    payload: null,
    analysis: opts.withAnalysis === false ? null : { score: total, band: opts.band ?? (total >= 25 ? 'بالای برش — نیاز به بررسی تخصصی' : 'در محدوده عادی'), answered: 41, total: 41, maxScore: 82, subscaleScores: scores },
    bands: [{ max: 24, label: 'در محدوده عادی', color: 'ok' }, { max: 9999, label: 'بالای برش — نیاز به بررسی تخصصی', color: 'danger' }],
    subscales: null
  };
}

const latestOf = (events: EvidenceEvent[]) => engineFactsOf(events).latest;

describe('scared-view — انتخاب تازه‌ترین رویداد تکمیل‌شده SCARED از میان v1 و v2', () => {
  it('فقط v1 → نمای v1 با نمره کل، باند و زیرمقیاس‌ها', () => {
    const view = scaredViewOf(latestOf([scaredEvent(SCARED_V1_KEY, { occurredAt: T1, total: 31, gad: 10, sch: 3 })]));
    expect(view.key).toBe(SCARED_V1_KEY);
    expect(view.event?.toolKey).toBe(SCARED_V1_KEY);
    expect(view.totalScore).toBe(31);
    expect(view.band).toBe('بالای برش — نیاز به بررسی تخصصی');
    expect(view.gadScore).toBe(10);
    expect(view.schScore).toBe(3);
    expect(view.subscaleIds).toEqual(['gad', 'sch']);
  });

  it('v2 جدیدتر از v1 → نمای v2 با sch/gad واقعی نسخه ۲', () => {
    const v1 = scaredEvent(SCARED_V1_KEY, { occurredAt: T0, total: 40, gad: 12, sch: 6 });
    const v2 = scaredEvent(SCARED_V2_KEY, { occurredAt: T1, total: 22, band: 'در محدوده عادی', gad: 5, panic: 9, sch: 4 });
    const view = scaredViewOf(latestOf([v2, v1]));
    expect(view.key).toBe(SCARED_V2_KEY);
    expect(view.event?.eventId).toBe(v2.eventId);
    expect(view.totalScore).toBe(22);
    expect(view.band).toBe('در محدوده عادی');
    expect(view.schScore).toBe(4);
    expect(view.gadScore).toBe(5);
    expect(view.subscaleIds).toEqual(['panic', 'gad', 'sch']);
    expect(scaredSchoolAvoidanceOf(view)).toBe(true);
  });

  it('v1 جدیدتر از v2 → نمای v1', () => {
    const v1 = scaredEvent(SCARED_V1_KEY, { occurredAt: T2, total: 12, band: 'در محدوده عادی', gad: 2, sch: 1 });
    const v2 = scaredEvent(SCARED_V2_KEY, { occurredAt: T1, total: 40, gad: 12, sch: 6 });
    const view = scaredViewOf(latestOf([v2, v1]));
    expect(view.key).toBe(SCARED_V1_KEY);
    expect(view.totalScore).toBe(12);
    expect(view.schScore).toBe(1);
    expect(scaredSchoolAvoidanceOf(view)).toBe(false);
  });

  it('بدون رویداد، یا فقط رویداد ناتمام/بدون تحلیل → کلید null', () => {
    expect(scaredViewOf(new Map()).key).toBeNull();
    expect(scaredViewOf(new Map()).event).toBeUndefined();
    expect(scaredViewOf(new Map()).subscaleIds).toEqual([]);
    const draft = scaredEvent(SCARED_V2_KEY, { status: 'draft' });
    expect(scaredViewOf(new Map([[SCARED_V2_KEY, draft]])).key).toBeNull();
    const noAnalysis = scaredEvent(SCARED_V2_KEY, { withAnalysis: false });
    expect(newestScaredEventOf(new Map([[SCARED_V2_KEY, noAnalysis]]))).toBeNull();
  });

  it('تاریخ برابر → v2؛ رویداد بدون تاریخ در برابر رویداد تاریخ‌دار می‌بازد', () => {
    const tie = newestScaredEventOf(new Map([[SCARED_V1_KEY, scaredEvent(SCARED_V1_KEY, { occurredAt: T1 })], [SCARED_V2_KEY, scaredEvent(SCARED_V2_KEY, { occurredAt: T1 })]]));
    expect(tie?.key).toBe(SCARED_V2_KEY);
    const undated = newestScaredEventOf(new Map([[SCARED_V1_KEY, scaredEvent(SCARED_V1_KEY, { occurredAt: T1 })], [SCARED_V2_KEY, scaredEvent(SCARED_V2_KEY, { occurredAt: '' })]]));
    expect(undated?.key).toBe(SCARED_V1_KEY);
  });

  it('اجتناب از مدرسه: sch ≥ ۳ درست، sch < ۳ یا بدون sch نادرست', () => {
    expect(SCARED_SCHOOL_CUTOFF).toBe(3);
    expect(scaredSchoolAvoidanceOf(scaredViewOf(latestOf([scaredEvent(SCARED_V2_KEY, { sch: 3 })])))).toBe(true);
    expect(scaredSchoolAvoidanceOf(scaredViewOf(latestOf([scaredEvent(SCARED_V2_KEY, { sch: 2 })])))).toBe(false);
    expect(scaredSchoolAvoidanceOf(scaredViewOf(latestOf([scaredEvent(SCARED_V2_KEY, { sch: null })])))).toBe(false);
    expect(scaredSchoolAvoidanceOf(scaredViewOf(new Map()))).toBe(false);
  });
});

describe('rules — تراز آیتم‌های criteriaMap اضطراب با فرم واقعی هر نسخه', () => {
  const fieldsOf = (key: string) => batteryDef(key)?.fields ?? [];
  const anxiety = rulesOf('anxiety')!;

  it('v2: آیتم‌های anxiety.a1 همه در زیرمقیاس gad فرم v2 هستند (sc13 به‌جای sc16)', () => {
    const a1 = anxiety.criteriaMap.find((m) => m.criterionId === 'anxiety.a1' && m.toolKey === SCARED_V2_KEY)!;
    expect(a1.itemRefs).toEqual(['sc04', 'sc14', 'sc13']);
    for (const ref of a1.itemRefs) expect(fieldsOf(SCARED_V2_KEY).find((f) => f.key === ref)?.subscaleId, ref).toBe('gad');
  });

  it('v2: آیتم‌های anxiety.a3 در فرم v2 به panic/gad تعلق دارند و sc16 (مدرسه) در هیچ ردیف v2 نیست', () => {
    const rows = anxiety.criteriaMap.filter((m) => m.toolKey === SCARED_V2_KEY);
    expect(rows.map((m) => m.criterionId).sort()).toEqual(['anxiety.a1', 'anxiety.a3']);
    const a3 = rows.find((m) => m.criterionId === 'anxiety.a3')!;
    expect(a3.itemRefs).toEqual(['sc02', 'sc11', 'sc21']);
    for (const ref of a3.itemRefs) expect(['panic', 'gad']).toContain(fieldsOf(SCARED_V2_KEY).find((f) => f.key === ref)?.subscaleId);
    expect(rows.some((m) => m.itemRefs.includes('sc16'))).toBe(false);
    expect(fieldsOf(SCARED_V2_KEY).find((f) => f.key === 'sc16')?.subscaleId).toBe('sch');
  });

  it('v1: ردیف‌های criteriaMap دست‌نخورده‌اند و با فرم v1 هم‌ترازند', () => {
    expect(anxiety.criteriaMap.find((m) => m.criterionId === 'anxiety.a1' && m.toolKey === SCARED_V1_KEY)!.itemRefs).toEqual(['sc04', 'sc14', 'sc16']);
    expect(anxiety.criteriaMap.find((m) => m.criterionId === 'anxiety.a3' && m.toolKey === SCARED_V1_KEY)!.itemRefs).toEqual(['sc02', 'sc11', 'sc21']);
    for (const ref of ['sc04', 'sc14', 'sc16']) expect(fieldsOf(SCARED_V1_KEY).find((f) => f.key === ref)?.subscaleId, ref).toBe('gad');
  });

  it('شواهد v2: کل (خطر، ۲) + gad (خطر، ۲) + panic (خطر، ۲) + sch (هشدار، ۱)؛ اولین قاعده v2 همان کل است', () => {
    const v2 = anxiety.evidence.filter((r) => r.toolKey === SCARED_V2_KEY);
    expect(v2.map((r) => r.subscaleId ?? 'total')).toEqual(['total', 'gad', 'panic', 'sch']);
    expect(v2.map((r) => r.band)).toEqual(['danger', 'danger', 'danger', 'warn']);
    expect(v2.map((r) => r.weight)).toEqual([EVIDENCE_WEIGHTS.instrumentDanger, EVIDENCE_WEIGHTS.instrumentDanger, EVIDENCE_WEIGHTS.instrumentDanger, EVIDENCE_WEIGHTS.instrumentWarn]);
    for (const r of v2) expect(r.kind).toBe('instrument');
  });

  it('ruleColor برای sch نسخه ۲ با باند «هشدار» شلیک می‌کند و برای رویداد بدون زیرمقیاس null', () => {
    const schRule = anxiety.evidence.find((r) => r.toolKey === SCARED_V2_KEY && r.subscaleId === 'sch')!;
    expect(ruleColor(schRule, scaredEvent(SCARED_V2_KEY, { sch: 4 }))).toBe('warn');
    expect(ruleColor(schRule, scaredEvent(SCARED_V2_KEY, { sch: 1 }))).toBe('ok');
    expect(ruleColor(schRule, scaredEvent(SCARED_V2_KEY, { gad: 9, panic: 9 }))).toBeNull();
    const gadRule = anxiety.evidence.find((r) => r.toolKey === SCARED_V2_KEY && r.subscaleId === 'gad')!;
    expect(ruleColor(gadRule, scaredEvent(SCARED_V2_KEY, { gad: 9 }))).toBe('danger');
    expect(ruleColor(gadRule, scaredEvent(SCARED_V2_KEY, { gad: 8 }))).toBe('ok');
  });

  it('استنتاج: v2 با gad/panic بالا و sch=۴ وزن ۷ می‌گیرد؛ v1 با همان نمره کل همان وزن ۴ قبلی', () => {
    const v2 = runInference([scaredEvent(SCARED_V2_KEY, { total: 30, gad: 10, panic: 9, sch: 4 })]);
    const hv2 = v2.ranked.find((h) => h.targetKey === 'anxiety')!;
    expect(hv2.score).toBeCloseTo(7, 5);
    expect(hv2.evidenceFa.some((e) => e.includes('SCARED v2'))).toBe(true);
    const v1 = runInference([scaredEvent(SCARED_V1_KEY, { total: 30, gad: 10, sch: 4 })]);
    const hv1 = v1.ranked.find((h) => h.targetKey === 'anxiety')!;
    expect(hv1.score).toBeCloseTo(4, 5);
    expect(hv1.evidenceFa.some((e) => e.includes('v2'))).toBe(false);
  });
});

describe('basis — خواندن نسخه‌ناخواه SCARED', () => {
  const keysOf = (events: EvidenceEvent[]) => basisSuggestionsOf(events).find((b) => b.targetKey === 'anxiety')?.rules.map((r) => r.key) ?? [];

  it('ورودی فقط v2: gad بالا → anxiety_gad؛ sch ≥ ۳ → anxiety_school', () => {
    expect(keysOf([scaredEvent(SCARED_V2_KEY, { occurredAt: T1, gad: 9, sch: 4 })])).toEqual(['anxiety_gad', 'anxiety_school']);
    expect(keysOf([scaredEvent(SCARED_V2_KEY, { occurredAt: T1, gad: 8, sch: 2 })])).toEqual([]);
  });

  it('v2 تازه‌تر از v1 deciding است: v1 gad بالا ولی v2 سالم → قاعده gad فعال نمی‌شود', () => {
    const v1 = scaredEvent(SCARED_V1_KEY, { occurredAt: T0, total: 35, gad: 11, sch: 4 });
    const v2 = scaredEvent(SCARED_V2_KEY, { occurredAt: T1, total: 10, band: 'در محدوده عادی', gad: 3, sch: 0 });
    expect(keysOf([v2, v1])).toEqual([]);
    expect(keysOf([v1])).toEqual(['anxiety_gad', 'anxiety_school']);
  });
});

function speechEvent(spR1: number, occurredAt = T1): EvidenceEvent {
  return {
    eventId: `speech-${occurredAt}`, toolKey: 'ce-speech-criteria-v1', typeTitle: 'چک‌لیست زبان و گفتار', status: 'completed', occurredAt,
    payload: { spR1: { value: String(spR1), label: 'spR1' } }, analysis: null, bands: null, subscales: null
  };
}

function externalNote(values: Record<string, string>, occurredAt = T2, status = 'completed'): EvidenceEvent {
  const payload: Record<string, { value: string; label: string }> = {};
  for (const [k, v] of Object.entries(values)) payload[k] = { value: v, label: v };
  return {
    eventId: `note-${occurredAt}-${status}`, toolKey: 'ce-external-note-v1', typeTitle: 'گزارش بیرونی — مدرسه یا متخصص دیگر', status, occurredAt, payload, analysis: null, bands: null, subscales: null
  };
}

const HEARING_REPORT = { source_type: 'شنوایی‌سنجی', summary: 'شنوایی‌سنجی: هر دو گوش طبیعی', status: 'رد شده' };

describe('hearing-closure — گزارش بیرونی شنوایی‌سنجی، پرچم ارجاع شنوایی را می‌بندد', () => {
  it('بدون گزارش → بسته نمی‌شود', () => {
    const out = hearingReferralClosedBy(latestOf([speechEvent(2)]));
    expect(out).toEqual({ closed: false, noteFa: null });
  });

  it('گزارش شنوایی‌سنجی «رد شده» پس از رویداد گفتار → بسته + یادداشت فارسی', () => {
    const out = hearingReferralClosedBy(latestOf([externalNote(HEARING_REPORT), speechEvent(1)]));
    expect(out.closed).toBe(true);
    expect(out.noteFa).toBe(HEARING_REFERRAL_CLOSED_FA);
    expect(out.noteFa).toContain('شنوایی');
    expect(hearingRuledOutNoteOf(latestOf([externalNote(HEARING_REPORT)]))?.toolKey).toBe('ce-external-note-v1');
  });

  it('همان روز (تاریخ برابر) هم می‌بندد', () => {
    expect(hearingReferralClosedBy(latestOf([externalNote(HEARING_REPORT, T1), speechEvent(2, T1)])).closed).toBe(true);
  });

  it('گزارش زودتر از رویداد گفتار → بسته نمی‌شود', () => {
    const out = hearingReferralClosedBy(latestOf([externalNote(HEARING_REPORT, T0), speechEvent(2, T1)]));
    expect(out).toEqual({ closed: false, noteFa: null });
  });

  it('تاریخ گمشده در گزارش یا رویداد گفتار → بسته نمی‌شود', () => {
    expect(hearingReferralClosedBy(latestOf([externalNote(HEARING_REPORT, ''), speechEvent(2, T1)])).closed).toBe(false);
    expect(hearingReferralClosedBy(latestOf([externalNote(HEARING_REPORT, T2), speechEvent(2, '')])).closed).toBe(false);
  });

  it('مقدار غیر از رد‌شده (مشکل تأییدشده / نامشخص) یا گزارش غیرشنوایی → بسته نمی‌شود', () => {
    expect(hearingReferralClosedBy(latestOf([externalNote({ ...HEARING_REPORT, status: 'مشکل تأییدشده' }), speechEvent(2, T1)])).closed).toBe(false);
    expect(hearingReferralClosedBy(latestOf([externalNote({ ...HEARING_REPORT, status: 'نامشخص' }), speechEvent(2, T1)])).closed).toBe(false);
    expect(hearingReferralClosedBy(latestOf([externalNote({ source_type: 'مدرسه', summary: 'نگرانی مدرسه رد شد', status: 'رد شده' }), speechEvent(2, T1)])).closed).toBe(false);
    expect(hearingReferralClosedBy(latestOf([externalNote({ summary: 'شنوایی طبیعی', status: 'رد شده' }), speechEvent(2, T1)])).closed).toBe(false);
  });

  it('گزارش ناتمام کنار گذاشته می‌شود', () => {
    expect(hearingReferralClosedBy(latestOf([externalNote(HEARING_REPORT, T2, 'draft'), speechEvent(2, T1)])).closed).toBe(false);
  });

  it('بدون نشانه شنوایی در چک‌لیست گفتار (spR1 = ۰ یا بدون رویداد) چیزی برای بستن نیست', () => {
    expect(hearingReferralClosedBy(latestOf([externalNote(HEARING_REPORT), speechEvent(0, T1)])).closed).toBe(false);
    expect(hearingReferralClosedBy(latestOf([externalNote(HEARING_REPORT)])).closed).toBe(false);
  });

  it('شکل فیلد حوزه‌ای طرح (hearing = ruled_out) هم پذیرفته می‌شود', () => {
    expect(hearingReferralClosedBy(latestOf([externalNote({ hearing: 'ruled_out' }), speechEvent(2, T1)])).closed).toBe(true);
    expect(hearingReferralClosedBy(latestOf([externalNote({ hearing: 'confirmed_issue' }), speechEvent(2, T1)])).closed).toBe(false);
  });

  it('ارقام فارسی spR1 هم خوانده می‌شود', () => {
    const fa = { ...speechEvent(0, T1), payload: { spR1: { value: '۲', label: 'spR1' } } };
    expect(hearingReferralClosedBy(latestOf([externalNote(HEARING_REPORT), fa])).closed).toBe(true);
  });
});
