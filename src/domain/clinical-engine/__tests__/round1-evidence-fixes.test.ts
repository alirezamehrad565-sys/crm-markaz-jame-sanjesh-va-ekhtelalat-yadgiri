import { describe, it, expect } from 'vitest';
import { runInference, engineFactsOf, ANAMNESIS_V2_KEY, ANAMNESIS_V3_KEY, HEARING_REFERRAL_FLAG, DCDQ_AGE_MISSING_FA } from '../infer';
import { RULES, rulesOf } from '../rules';
import { DSM_RECORDS } from '../dsm-criteria';
import { targetOf } from '../targets';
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

function speechEvent(spR1: number, opts: Partial<EvidenceEvent> = {}): EvidenceEvent {
  const defaults = { spL1: 0, spL2: 0, spL3: 0, spL4: 0, spL5: 0, spL6: 0, spS1: 0, spS2: 0, spS3: 0, spF1: 0, spF2: 0, spB1: 0, spR1 };
  return ev('ce-speech-criteria-v1', {
    typeTitle: 'چک‌لیست زبان و گفتار — فرم خانواده و معلم (ملاک‌های DSM)',
    ...opts,
    payload: opts.payload ?? payloadOf(defaults)
  });
}

const DCDQ_TITLE = 'پرسش‌نامه هماهنگی حرکتی — فرم خانواده (DCDQ)';

function dcdqEvent(score: number, opts: { color?: 'ok' | 'warn' | 'danger'; analysis?: boolean } = {}): EvidenceEvent {
  const color = opts.color ?? 'ok';
  const label = color === 'warn' ? 'بسته به سن — با مرزِ سنی مقایسه شود' : color === 'danger' ? 'پایین‌تر از مرز همه گروه‌های سنی — قابل توجه' : 'در انتظار سن یا بالاتر';
  return ev('ce-dcdq-v1', {
    eventId: `dcdq-${score}-${color}`,
    typeTitle: DCDQ_TITLE,
    payload: payloadOf(Object.fromEntries(Array.from({ length: 15 }, (_, i) => [`d${String(i + 1).padStart(2, '0')}`, 1]))),
    analysis: opts.analysis === false ? null : { score, band: label, answered: 15, total: 15, maxScore: 60 },
    bands: [{ max: 31, label: 'پایین‌تر از مرز همه گروه‌های سنی — قابل توجه', color: 'danger' }, { max: 42, label: 'بسته به سن — با مرزِ سنی مقایسه شود', color: 'warn' }, { max: 60, label: 'در انتظار سن یا بالاتر', color: 'ok' }]
  });
}

function dcdqWithItems(score: number, items: Record<string, number>): EvidenceEvent {
  const base = dcdqEvent(score, { color: 'ok' });
  return { ...base, payload: payloadOf({ ...Object.fromEntries(Array.from({ length: 15 }, (_, i) => [`d${String(i + 1).padStart(2, '0')}`, 1])), ...items }) };
}

function dcdA(out: InferenceOutput) {
  return out.criteria.find((c) => c.targetKey === 'motor_coordination' && c.criterionId === 'dcd.a');
}

function motorHypothesis(out: InferenceOutput) {
  return out.ranked.find((h) => h.targetKey === 'motor_coordination');
}

const ODD_TITLE = 'چک‌لیست لجبازی و نافرمانی — فرم خانواده و معلم (ملاک‌های DSM)';
const SNAP_P_TITLE = 'SNAP-IV — فرم والد';
const SNAP_T_TITLE = 'SNAP-IV — فرم معلم';

function oddForm(values: Record<string, number>, eventId = 'odd-form'): EvidenceEvent {
  const crita = Array.from({ length: 8 }, (_, i) => values[`oA${i + 1}`] ?? 0).reduce((s, v) => s + v, 0);
  return ev('ce-odd-criteria-v1', {
    eventId,
    typeTitle: ODD_TITLE,
    payload: payloadOf(values),
    analysis: { score: crita, band: null, answered: 12, total: 12, maxScore: 24, subscaleScores: [{ id: 'crita', name: 'ملاک A', score: crita, max: 16, band: null, color: crita >= 8 ? 'danger' : crita > 0 ? 'warn' : 'ok' }] }
  });
}

function snapOdd(form: 'p' | 't', endorsed: boolean, occurredAt = '2026-10-04T08:00:00.000Z'): EvidenceEvent {
  const items = Object.fromEntries(Array.from({ length: 26 }, (_, i) => [`s${String(i + 1).padStart(2, '0')}`, 0]));
  for (let i = 19; i <= 26; i++) items[`s${i}`] = endorsed ? 2 : 0;
  return ev(form === 'p' ? 'ce-snap-iv-p-v1' : 'ce-snap-iv-t-v1', {
    eventId: `snap-${form}-${endorsed}`,
    typeTitle: form === 'p' ? SNAP_P_TITLE : SNAP_T_TITLE,
    occurredAt,
    payload: payloadOf(items),
    analysis: { score: 0, band: null, answered: 26, total: 26, maxScore: 78, subscaleScores: [{ id: 'odd', name: 'نافرمانی', score: endorsed ? 16 : 0, max: 24, band: null, color: endorsed ? 'danger' : 'ok' }] }
  });
}

function oddCriteria(out: InferenceOutput) {
  return Object.fromEntries(
    out.criteria.filter((c) => c.targetKey === 'odd').map((c) => [c.criterionId, c])
  ) as Record<string, { status: string; sources: string[] }>;
}

const SDQ_P_TITLE = 'پرسش‌نامه توانمندی‌ها و دشواری‌ها (SDQ) — والد';

function sdqParent(toolKey: 'sdq-parent' | 'ce-sdq-p-v1', danger: { hyper?: boolean; emo?: boolean; cond?: boolean }, occurredAt = '2026-10-04T08:00:00.000Z'): EvidenceEvent {
  return ev(toolKey, {
    eventId: `sdq-${toolKey}-${Object.values(danger).join('')}-${occurredAt}`,
    typeTitle: SDQ_P_TITLE,
    occurredAt,
    analysis: {
      score: 10, band: null, answered: 25, total: 25, maxScore: 50,
      subscaleScores: [
        { id: 'hyper', name: 'بیش‌فعالی', score: 8, max: 10, band: null, color: danger.hyper ? 'danger' : 'ok' },
        { id: 'emo', name: 'هیجانی', score: 7, max: 10, band: null, color: danger.emo ? 'danger' : 'ok' },
        { id: 'cond', name: 'رفتاری', score: 6, max: 10, band: null, color: danger.cond ? 'danger' : 'ok' }
      ]
    }
  });
}

function anamEvent(toolKey: string, payload: Record<string, string>): EvidenceEvent {
  const p: EvidenceEvent['payload'] = {};
  for (const [k, v] of Object.entries(payload)) p[k] = { value: v, label: k };
  return ev(toolKey, {
    eventId: `anam-${toolKey}`,
    typeTitle: toolKey === ANAMNESIS_V3_KEY ? 'گفت‌وگوی اول — شرح‌حال کودک (نسخه ۳)' : 'گفت‌وگوی اول — شرح‌حال کودک',
    occurredAt: '2026-10-03T07:00:00.000Z',
    payload: p
  });
}

function w4(fsiq: number): EvidenceEvent {
  return ev('ce-wechsler-w4-v1', {
    eventId: 'w4',
    typeTitle: 'وکسلر ۴ — پرونده تفسیر موتور',
    occurredAt: '2026-10-03T08:00:00.000Z',
    payload: { fsiq: { value: String(fsiq), label: 'هوشبهر کلی' } }
  });
}

describe('speech.e — آیتم شنوایی هرگز ملاک برآورده نمی‌سازد', () => {
  it('criteriaMap زبان/گفتار دیگر speech.e ندارد و رکورد DSM متن ملاک E را نگه داشته است', () => {
    const speech = rulesOf('speech_language')!;
    expect(speech.criteriaMap.some((m) => m.criterionId === 'speech.e')).toBe(false);
    expect(speech.criteriaMap.some((m) => m.itemRefs.includes('spR1'))).toBe(false);
    const e = DSM_RECORDS.speech_language.criteria.find((c) => c.id === 'speech.e')!;
    expect(e.group).toBe('E');
    expect(e.textFa).toContain('کم‌شنوایی');
  });

  it('spR1 = ۲ («آشکار و مکرر») → speech.e «نیاز به بررسی» می‌ماند و پرچم ارجاع شنوایی می‌آید', () => {
    const out = runInference([speechEvent(2)]);
    const e = out.criteria.find((c) => c.targetKey === 'speech_language' && c.criterionId === 'speech.e')!;
    expect(e.status).toBe('unknown');
    expect(e.sources).toEqual([]);
    expect(out.referralFlags).toContain(HEARING_REFERRAL_FLAG);
    expect(out.referralFlags).toContain('ارجاع برای ارزیابی شنوایی');
    const speech = out.ranked.find((h) => h.targetKey === 'speech_language');
    if (speech) expect(speech.criteriaSummary.met).toBe(0);
  });

  it('spR1 = ۱ («کم و گاهی») هم پرچم ارجاع می‌گیرد؛ spR1 = ۰ نه', () => {
    expect(runInference([speechEvent(1)]).referralFlags).toContain(HEARING_REFERRAL_FLAG);
    expect(runInference([speechEvent(0)]).referralFlags).not.toContain(HEARING_REFERRAL_FLAG);
  });

  it('رویداد ناتمام با spR1 = ۲ پرچم نمی‌سازد؛ رویداد تکمیل‌شدهٔ قدیمی‌تر هم پرچم می‌دهد', () => {
    expect(runInference([speechEvent(2, { status: 'pending' })]).referralFlags).not.toContain(HEARING_REFERRAL_FLAG);
    const old = speechEvent(2, { eventId: 'old', occurredAt: '2026-09-01T08:00:00.000Z' });
    const newest = speechEvent(0, { eventId: 'new', occurredAt: '2026-10-10T08:00:00.000Z' });
    const out = runInference([newest, old]);
    expect(out.referralFlags.filter((f) => f === HEARING_REFERRAL_FLAG)).toHaveLength(1);
  });

  it('ملاک‌های دیگر زبان/گفتار با همان ماشین ANY-item کار می‌کنند — حذف spR1 فقط E را خالی گذاشت', () => {
    const out = runInference([speechEvent(2, { payload: payloadOf({ spL1: 2, spL2: 2, spL3: 2, spL4: 2, spL5: 2, spL6: 2, spS1: 0, spS2: 0, spS3: 0, spF1: 0, spF2: 0, spB1: 0, spR1: 2 }) })]);
    const a1 = out.criteria.find((c) => c.targetKey === 'speech_language' && c.criterionId === 'speech.a1')!;
    expect(a1.status).toBe('partial');
  });
});

describe('dcd.a — نمره کل DCDQ در برابر مرزِ گروه سنی', () => {
  it('criteriaMap دیگر ملاک آیتمی dcd.a ندارد و متن هدف مرزها را درست (۳۱/۴۰/۴۲) می‌گوید', () => {
    const motor = rulesOf('motor_coordination')!;
    expect(motor.criteriaMap.some((m) => m.criterionId === 'dcd.a')).toBe(false);
    expect(targetOf('motor_coordination')!.texts.saw).toContain('۳۱/۴۰/۴۲');
    expect(targetOf('motor_coordination')!.texts.saw).not.toContain('۴۱)');
    expect([dcdqDangerCutoffFor(7), dcdqDangerCutoffFor(9), dcdqDangerCutoffFor(12)]).toEqual([31, 40, 42]);
  });

  it('سن ۹ سال (مرز ۴۰): نمره ۳۸ برآورده، ۴۰ برآورده‌نشده (برابرِ مرز خطر نیست)، ۳۹ برآورده', () => {
    const met = runInference([dcdqEvent(38)], { studentAgeMonths: 108 });
    expect(dcdA(met)!.status).toBe('met');
    expect(dcdA(met)!.sources).toEqual([DCDQ_TITLE]);
    const boundary = runInference([dcdqEvent(40)], { studentAgeMonths: 108 });
    expect(dcdA(boundary)!.status).toBe('not_met');
    const justUnder = runInference([dcdqEvent(39)], { studentAgeMonths: 108 });
    expect(dcdA(justUnder)!.status).toBe('met');
  });

  it('مرز با سن عوض می‌شود: ۳۵ برای ۷ساله برآورده‌نشده و برای ۱۲ساله برآورده؛ ۳۱ برابرِ مرز ۷ساله برآورده‌نشده و ۳۰ برآورده؛ ۴۱ برای ۹ساله برآورده‌نشده و برای ۱۲ساله برآورده', () => {
    expect(dcdA(runInference([dcdqEvent(35)], { studentAgeMonths: 84 }))!.status).toBe('not_met');
    expect(dcdA(runInference([dcdqEvent(35)], { studentAgeMonths: 144 }))!.status).toBe('met');
    expect(dcdA(runInference([dcdqEvent(31)], { studentAgeMonths: 84 }))!.status).toBe('not_met');
    expect(dcdA(runInference([dcdqEvent(30)], { studentAgeMonths: 84 }))!.status).toBe('met');
    expect(dcdA(runInference([dcdqEvent(41)], { studentAgeMonths: 108 }))!.status).toBe('not_met');
    expect(dcdA(runInference([dcdqEvent(41)], { studentAgeMonths: 120 }))!.status).toBe('met');
    expect(dcdA(runInference([dcdqEvent(42)], { studentAgeMonths: 120 }))!.status).toBe('not_met');
  });

  it('۹۵ ماه هنوز ۷ ساله است (مرز ۳۱)؛ ۹۶ ماه ۸ ساله (مرز ۴۰)', () => {
    expect(dcdA(runInference([dcdqEvent(35)], { studentAgeMonths: 95 }))!.status).toBe('not_met');
    expect(dcdA(runInference([dcdqEvent(35)], { studentAgeMonths: 96 }))!.status).toBe('met');
    expect(dcdA(runInference([dcdqEvent(31)], { studentAgeMonths: 95 }))!.status).toBe('not_met');
    expect(dcdA(runInference([dcdqEvent(31)], { studentAgeMonths: 96 }))!.status).toBe('met');
    expect(dcdA(runInference([dcdqEvent(30)], { studentAgeMonths: 95 }))!.status).toBe('met');
  });

  it('یک آیتم ۴ با نمره کل بالا (۶۰) دیگر dcd.a را برآورده نمی‌کند — قدیم: ANY-item ≥ ۴', () => {
    const out = runInference([dcdqWithItems(60, { d01: 4, d02: 4 })], { studentAgeMonths: 108 });
    expect(dcdA(out)!.status).toBe('not_met');
    expect(motorHypothesis(out)).toBeUndefined();
  });

  it('بدون سن → dcd.a «نیاز به بررسی» + یادداشت نبودِ تاریخ تولد در missingFa و اقدام بعدی', () => {
    const out = runInference([dcdqEvent(38, { color: 'warn' })]);
    expect(dcdA(out)!.status).toBe('unknown');
    expect(dcdA(out)!.sources).toEqual([DCDQ_TITLE]);
    const h = motorHypothesis(out)!;
    expect(h.missingFa).toContain(DCDQ_AGE_MISSING_FA);
    expect(out.nextActions).toContain(DCDQ_AGE_MISSING_FA);
    expect(h.criteriaSummary.unknown).toBe(4);
    const noAge = runInference([dcdqEvent(38)], { studentAgeMonths: null });
    expect(dcdA(noAge)!.status).toBe('unknown');
    const withAge = runInference([dcdqEvent(38, { color: 'warn' })], { studentAgeMonths: 108 });
    expect(motorHypothesis(withAge)!.missingFa).not.toContain(DCDQ_AGE_MISSING_FA);
    expect(motorHypothesis(withAge)!.criteriaSummary.met).toBe(1);
    expect(motorHypothesis(withAge)!.criteriaSummary.unknown).toBe(3);
  });

  it('بدون رویداد DCDQ یا با تحلیل خالی → «نیاز به بررسی» بدون یادداشت سن', () => {
    const none = runInference([w4(110)]);
    expect(dcdA(none)).toBeUndefined();
    const empty = runInference([dcdqEvent(38, { analysis: false, color: 'warn' })]);
    expect(dcdA(empty)!.status).toBe('unknown');
    expect(dcdA(empty)!.sources).toEqual([]);
    expect(motorHypothesis(empty)).toBeUndefined();
  });

  it('تازه‌ترین DCDQ ملاک را تعیین می‌کند', () => {
    const older = { ...dcdqEvent(20), eventId: 'older', occurredAt: '2026-09-01T08:00:00.000Z' };
    const newer = { ...dcdqEvent(50), eventId: 'newer', occurredAt: '2026-10-01T08:00:00.000Z' };
    expect(dcdA(runInference([older, newer], { studentAgeMonths: 108 }))!.status).toBe('not_met');
    expect(dcdA(runInference([newer, older], { studentAgeMonths: 108 }))!.status).toBe('not_met');
  });
});

describe('شرح‌حال — دامنه افت: هر چهار گزینه', () => {
  const flagsOf = (events: EvidenceEvent[]) => runInference(events).ranked.find((h) => h.targetKey === 'slow_learner');

  it('v3 ساخت‌یافته: «افت محسوسی ندارم» و «فقط یکی دو درس مشخص» بدون شاهد؛ «بیشترِ درس‌ها» و «همه درس‌ها» با شاهد w۱', () => {
    const none = flagsOf([w4(80), anamEvent(ANAMNESIS_V3_KEY, { decline_scope: 'افت محسوسی ندارم' })])!;
    expect(none.score).toBeCloseTo(3, 5);
    const oneOrTwo = flagsOf([w4(80), anamEvent(ANAMNESIS_V3_KEY, { decline_scope: 'فقط یکی دو درس مشخص' })])!;
    expect(oneOrTwo.score).toBeCloseTo(3, 5);
    for (const scope of ['بیشترِ درس‌ها افت کرده‌اند', 'همه درس‌ها با هم افت کرده‌اند']) {
      const hit = flagsOf([w4(80), anamEvent(ANAMNESIS_V3_KEY, { decline_scope: scope })])!;
      expect(hit.score, scope).toBeCloseTo(4, 5);
    }
  });

  it('v2 متن آزاد: «افت محسوسی ندارم» و «فقط یکی دو درس مشخص» بدون شاهد؛ «بیشترِ درس‌ها» و «همه درس‌ها» با شاهد', () => {
    expect(flagsOf([anamEvent(ANAMNESIS_V2_KEY, { chief_complaint: 'افت محسوسی ندارم' })])).toBeUndefined();
    expect(flagsOf([anamEvent(ANAMNESIS_V2_KEY, { chief_complaint: 'فقط یکی دو درس مشخص ضعیف است' })])).toBeUndefined();
    expect(flagsOf([anamEvent(ANAMNESIS_V2_KEY, { weak_subjects: 'فقط یکی دو درس مشخص' })])).toBeUndefined();
    const most = flagsOf([anamEvent(ANAMNESIS_V2_KEY, { chief_complaint: 'از سال گذشته در بیشترِ درس‌ها افت کرده‌اند' })])!;
    expect(most).toBeDefined();
    expect(most.score).toBeCloseTo(1, 5);
    const all = flagsOf([anamEvent(ANAMNESIS_V2_KEY, { chief_complaint: 'همه درس‌ها با هم افت کرده‌اند' })])!;
    expect(all.score).toBeCloseTo(1, 5);
    expect(flagsOf([w4(80), anamEvent(ANAMNESIS_V2_KEY, { chief_complaint: 'افت در بیشتر درس‌ها' })])!.score).toBeCloseTo(4, 5);
  });

  it('بدون واژهٔ «افت» هیچ شاهدی نمی‌آید حتی با «بیشتر»', () => {
    expect(flagsOf([anamEvent(ANAMNESIS_V2_KEY, { chief_complaint: 'بیشتر روزها بی‌حوصله است' })])).toBeUndefined();
  });
});

describe('ODD — رأی‌گیری متمایز (any_distinct)', () => {
  const allOdd = Object.fromEntries(Array.from({ length: 8 }, (_, i) => [`oA${i + 1}`, 2]));
  const fourOdd = { oA1: 2, oA2: 2, oA3: 2, oA4: 2, oA5: 0, oA6: 0, oA7: 0, oA8: 0 };

  it('قاعده ODD voteMode any_distinct دارد و بقیهٔ اهداف_majority می‌مانند', () => {
    expect(rulesOf('odd')!.voteMode).toBe('any_distinct');
    for (const r of RULES) {
      if (r.targetKey !== 'odd') expect(r.voteMode, r.targetKey).toBeUndefined();
    }
  });

  it('هر سه منبع همهٔ نشانه‌ها → ۸ ملاک برآورده (هرگز ۲۴) و شاهد «۸ ملاک A»', () => {
    const out = runInference([oddForm(allOdd), snapOdd('p', true), snapOdd('t', true, '2026-10-05T08:00:00.000Z')]);
    const h = out.ranked.find((x) => x.targetKey === 'odd')!;
    expect(h.criteriaSummary.met).toBe(8);
    expect(h.criteriaSummary.met).toBeLessThanOrEqual(8);
    expect(h.evidenceFa.some((e) => e.includes('۸ ملاک A نافرمانی'))).toBe(true);
    expect(h.evidenceFa.some((e) => e.includes('۲۴'))).toBe(false);
    const c = oddCriteria(out);
    expect(Object.keys(c).filter((id) => c[id].status === 'met')).toHaveLength(8);
    expect(c['odd.a1'].sources.sort()).toEqual([ODD_TITLE, SNAP_P_TITLE, SNAP_T_TITLE].sort());
    expect(c['odd.b'].status).toBe('unknown');
  });

  it('فقط SNAP والد (بدون فرم ملاکی) → ۸ ملاک برآورده با منبع واحد — قدیم: ۸ «ناقص» ولی «۸ ملاک کامل»', () => {
    const out = runInference([snapOdd('p', true)]);
    const h = out.ranked.find((x) => x.targetKey === 'odd')!;
    expect(h.criteriaSummary.met).toBe(8);
    expect(h.criteriaSummary.partial).toBe(0);
    expect(oddCriteria(out)['odd.a3'].sources).toEqual([SNAP_P_TITLE]);
  });

  it('فرم ملاکی ۴ نشانه + SNAP والد ۸ نشانه → همهٔ ۸ برآورده؛ منابع هر ملاک فهرست می‌شوند', () => {
    const out = runInference([oddForm(fourOdd), snapOdd('p', true, '2026-10-04T08:00:00.000Z')]);
    const c = oddCriteria(out);
    expect(c['odd.a1'].status).toBe('met');
    expect(c['odd.a1'].sources.sort()).toEqual([ODD_TITLE, SNAP_P_TITLE].sort());
    expect(c['odd.a8'].status).toBe('met');
    expect(c['odd.a8'].sources.sort()).toEqual([ODD_TITLE, SNAP_P_TITLE].sort());
    const c2 = oddCriteria(runInference([snapOdd('p', true, '2026-10-04T08:00:00.000Z'), snapOdd('t', false, '2026-10-05T08:00:00.000Z')]));
    expect(c2['odd.a8'].status).toBe('met');
    expect(c2['odd.a8'].sources.sort()).toEqual([SNAP_P_TITLE, SNAP_T_TITLE].sort());
    const h = out.ranked.find((x) => x.targetKey === 'odd')!;
    expect(h.evidenceFa.some((e) => e.includes('۸ ملاک A نافرمانی'))).toBe(true);
  });

  it('یک منبع مخالف رأی مثبت را خنثی نمی‌کند؛ همه صفر → برآورده‌نشده', () => {
    const mixed = oddCriteria(runInference([oddForm(fourOdd), snapOdd('p', false, '2026-10-04T08:00:00.000Z')]));
    expect(mixed['odd.a1'].status).toBe('met');
    expect(mixed['odd.a5'].status).toBe('not_met');
    const zeros = oddCriteria(runInference([oddForm({ oA1: 0, oA2: 0 }), snapOdd('p', false)]));
    expect(zeros['odd.a1'].status).toBe('not_met');
    expect(zeros['odd.b'].status).toBe('unknown');
    const none = oddCriteria(runInference([w4(110)]));
    expect(none).toEqual({});
  });

  it('دو بار پرکردن توسط یک منبع یک ملاک را دوبار نمی‌شمارد', () => {
    const first = oddForm({ oA1: 2 }, 'odd-1');
    const second = { ...oddForm({ oA1: 2 }, 'odd-2'), occurredAt: '2026-10-05T08:00:00.000Z' };
    const out = runInference([second, first]);
    const h = out.ranked.find((x) => x.targetKey === 'odd')!;
    expect(h.criteriaSummary.met).toBe(1);
    expect(oddCriteria(out)['odd.a1'].status).toBe('met');
    expect(h.evidenceFa.some((e) => e.includes('۱ ملاک A نافرمانی'))).toBe(false);
  });

  it('حالت majority برای اهداف دیگر دست‌نخورده است — یک مرجع: ناقص، دو مرجع: برآورده', () => {
    const sld = (eventId: string, occurredAt: string) => ev('ce-sld-read-v1', {
      eventId,
      typeTitle: 'چک‌لیست ملاکی نارساخوانی',
      occurredAt,
      payload: payloadOf({ rA1: 2, rA2: 2, rA3: 2, rA4: 2, rA5: 2, rA6: 2, rB1: 2, rB2: 2, rC1: 2, rD1: 0 }),
      analysis: { score: 16, band: null, answered: 10, total: 10, maxScore: 20, subscaleScores: [{ id: 'crita', name: 'ملاک A', score: 12, max: 12, band: null, color: 'danger' }] }
    });
    const one = runInference([sld('e1', '2026-10-01T08:00:00.000Z')]);
    expect(one.criteria.find((c) => c.criterionId === 'dyslexia.a1')!.status).toBe('partial');
    const two = runInference([sld('e1', '2026-10-01T08:00:00.000Z'), sld('e2', '2026-10-02T08:00:00.000Z')]);
    expect(two.criteria.find((c) => c.criterionId === 'dyslexia.a1')!.status).toBe('met');
    const oddB = oddCriteria(runInference([oddForm({ oA1: 2, oB1: 2 }), snapOdd('p', true)]));
    expect(oddB['odd.b'].status).toBe('met');
    expect(oddB['odd.c'].status).toBe('unknown');
  });
});

describe('SDQ والد — نرمال‌سازی کلید قدیمی/جدید', () => {
  it('کلید برندهٔ نرمال‌سازی sdq-parent است و قواعد همان کلید را می‌خوانند', () => {
    const facts = engineFactsOf([sdqParent('ce-sdq-p-v1', { hyper: true })]);
    expect([...facts.latest.keys()]).toEqual(['sdq-parent']);
    const parentSdqRuleKeys = RULES.flatMap((r) => r.evidence).filter((e) => e.kind === 'sdq' && e.toolKey !== 'ce-sdq-t-v1').map((e) => e.toolKey);
    expect(parentSdqRuleKeys).toEqual(['sdq-parent', 'sdq-parent', 'sdq-parent']);
  });

  it('رویداد ce-sdq-p-v1 با زیرمقیاس خطر → قاعدهٔ SDQ والد در ADHD/اضطراب/ODD شلیک می‌شود', () => {
    const adhd = runInference([sdqParent('ce-sdq-p-v1', { hyper: true })]);
    const a = adhd.ranked.find((h) => h.targetKey === 'adhd')!;
    expect(a.evidenceFa.some((e) => e.includes('SDQ والد'))).toBe(true);
    expect(a.score).toBeCloseTo(1, 5);
    expect(adhd.dataCoverage.seen).toContain('sdq-parent');
    expect(adhd.dataCoverage.seen).not.toContain('ce-sdq-p-v1');
    expect(adhd.dataCoverage.seenTitles).toContain(SDQ_P_TITLE);
    const anxiety = runInference([sdqParent('ce-sdq-p-v1', { emo: true })]).ranked.find((h) => h.targetKey === 'anxiety')!;
    expect(anxiety.evidenceFa.some((e) => e.includes('هیجانی SDQ والد'))).toBe(true);
    const odd = runInference([sdqParent('ce-sdq-p-v1', { cond: true })]).ranked.find((h) => h.targetKey === 'odd')!;
    expect(odd.evidenceFa.some((e) => e.includes('رفتاری SDQ والد'))).toBe(true);
  });

  it('رویداد قدیمی sdq-parent بعد از نرمال‌سازی همان قاعده را شلیک می‌کند', () => {
    const out = runInference([sdqParent('sdq-parent', { hyper: true })]);
    const a = out.ranked.find((h) => h.targetKey === 'adhd')!;
    expect(a.score).toBeCloseTo(1, 5);
    expect(a.evidenceFa.some((e) => e.includes('SDQ والد'))).toBe(true);
  });

  it('تازه‌ترین پرکردن می‌برد — قدیمیِ خطرناک با جدیدِ سالم خاموش و جدیدِ خطرناک با قدیمیِ سالم روشن می‌شود', () => {
    const stale = runInference([
      sdqParent('sdq-parent', { hyper: true }, '2026-09-01T08:00:00.000Z'),
      sdqParent('ce-sdq-p-v1', { hyper: false }, '2026-10-05T08:00:00.000Z')
    ]);
    expect(stale.ranked.find((h) => h.targetKey === 'adhd')).toBeUndefined();
    const fresh = runInference([
      sdqParent('sdq-parent', { hyper: false }, '2026-09-01T08:00:00.000Z'),
      sdqParent('ce-sdq-p-v1', { hyper: true }, '2026-10-05T08:00:00.000Z')
    ]);
    expect(fresh.ranked.find((h) => h.targetKey === 'adhd')!.score).toBeCloseTo(1, 5);
    expect(engineFactsOf([sdqParent('sdq-parent', { hyper: true }), sdqParent('ce-sdq-p-v1', { hyper: true }, '2026-10-05T08:00:00.000Z')]).perTool.get('sdq-parent')).toHaveLength(1);
  });

  it('زیرمقیاس سالم → هیچ فرضیه‌ای از SDQ ساخته نمی‌شود', () => {
    expect(runInference([sdqParent('ce-sdq-p-v1', { hyper: false })]).ranked).toHaveLength(0);
  });
});
