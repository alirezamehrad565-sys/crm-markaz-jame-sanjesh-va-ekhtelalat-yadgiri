import { describe, expect, it } from 'vitest';
import type { DxHypothesisStatus, DxHypothesisView, DxTreeOutput } from '../types';
import { applySpecialistDecisions, DX_DECISION_KEY_PREFIX, DX_HYPOTHESIS_ID_RE, dxDecisionKeyOf, dxHypothesisIdOfKey } from '../decisions';
import type { DxDecisionRecordInput } from '../decisions';

function hyp(nodeId: string, status: DxHypothesisStatus, activeRule: string | null = null): DxHypothesisView {
  return {
    nodeId,
    titleFa: `گره ${nodeId}`,
    targetKey: `tg_${nodeId}`,
    tier: 1,
    status,
    activeRule,
    criteria: [],
    supportsFa: [],
    againstFa: [],
    insufficientFa: [],
    noteFa: 'یادداشت گره'
  };
}

function viewOf(hypotheses: DxHypothesisView[]): DxTreeOutput {
  return {
    knowledgeVersion: 'dx-knowledge-v1',
    generatedAt: '2026-01-01T00:00:00.000Z',
    warnings: [],
    complaints: [],
    hypotheses,
    screens: [],
    referrals: [],
    coverageFa: [],
    noteFa: []
  };
}

function rec(
  decisionKey: string,
  action: string,
  engineStatus: string | null,
  createdAt: string,
  overrides: Partial<DxDecisionRecordInput> = {}
): DxDecisionRecordInput {
  return { decisionKey, action, noteFa: null, actorName: 'دکتر مریم رضایی', createdAt, engineStatus, ...overrides };
}

const T1 = '2026-02-01T10:00:00.000Z';
const T2 = '2026-02-01T11:00:00.000Z';

describe('کلید و شناسهٔ فرضیه درختی', () => {
  it('پیشوند کلید ثابت target است و dxDecisionKeyOf با dxHypothesisIdOfKey متقارن است', () => {
    expect(DX_DECISION_KEY_PREFIX).toBe('target:');
    expect(dxDecisionKeyOf('dx-b1-adhd')).toBe('target:dx-b1-adhd');
    expect(dxHypothesisIdOfKey('target:dx-b1-adhd')).toBe('dx-b1-adhd');
    expect(dxHypothesisIdOfKey(dxDecisionKeyOf('dx-b2-autism'))).toBe('dx-b2-autism');
  });

  it('کلیدهای خارج از الگوی target:dx-… شناسه نمی‌دهند', () => {
    expect(dxHypothesisIdOfKey('target:adhd')).toBeNull();
    expect(dxHypothesisIdOfKey('target:dx')).toBeNull();
    expect(dxHypothesisIdOfKey('atom:dx-b1-adhd')).toBeNull();
    expect(dxHypothesisIdOfKey('criterion:target:dx-b1-adhd')).toBeNull();
    expect(dxHypothesisIdOfKey('')).toBeNull();
  });

  it('الگوی شناسهٔ فرضیه فقط حروف کوچک، رقم و خط تیره تا ۸۰ نویسه می‌پذیرد', () => {
    expect(DX_HYPOTHESIS_ID_RE.test('dx-b1-adhd')).toBe(true);
    expect(DX_HYPOTHESIS_ID_RE.test('dx-a')).toBe(true);
    expect(DX_HYPOTHESIS_ID_RE.test('DX-B1')).toBe(false);
    expect(DX_HYPOTHESIS_ID_RE.test('adhd')).toBe(false);
    expect(DX_HYPOTHESIS_ID_RE.test('dx-b1 adhd')).toBe(false);
    expect(DX_HYPOTHESIS_ID_RE.test(`dx-${'a'.repeat(81)}`)).toBe(false);
    expect(DX_HYPOTHESIS_ID_RE.test(`dx-${'a'.repeat(80)}`)).toBe(true);
  });
});

describe('اعمال تصمیم متخصص روی نمای درخت مادر', () => {
  it('تأیید متخصص — وضعیت confirmed_by_clinician با rule-05 و نام پرکننده در دلیل', () => {
    const view = viewOf([hyp('dx-b1-adhd', 'candidate', 'rule-03')]);
    const out = applySpecialistDecisions(view, [rec('target:dx-b1-adhd', 'confirm', 'candidate', T1)]);
    const h = out.hypotheses[0];
    expect(h.status).toBe('confirmed_by_clinician');
    expect(h.activeRule).toBe('rule-05');
    expect(h.decision?.action).toBe('confirm');
    expect(h.decision?.rule).toBe('rule-05');
    expect(h.decision?.stale).toBe(false);
    expect(h.decision?.reasonFa).toContain('دکتر مریم رضایی');
    expect(h.decision?.actorName).toBe('دکتر مریم رضایی');
    expect(h.decision?.createdAt).toBe(T1);
  });

  it('تأیید بدون نام پرکننده — دلیل به «متخصص» برمی‌گردد و بقیهٔ فیلدها حفظ است', () => {
    const view = viewOf([hyp('dx-b2-autism', 'supported', 'rule-03')]);
    const out = applySpecialistDecisions(view, [rec('target:dx-b2-autism', 'confirm', 'supported', T1, { actorName: null })]);
    expect(out.hypotheses[0].decision?.reasonFa).toContain('توسط متخصص');
    expect(out.hypotheses[0].decision?.actorName).toBeNull();
    expect(out.hypotheses[0].decision?.noteFa).toBeNull();
  });

  it('رد صریح متخصص — وضعیت not_supported با rule-07 و نام ردکننده در دلیل', () => {
    const view = viewOf([hyp('dx-b2-autism', 'criteria_met_pending_review', 'rule-04')]);
    const out = applySpecialistDecisions(view, [rec('target:dx-b2-autism', 'reject', 'criteria_met_pending_review', T1)]);
    const h = out.hypotheses[0];
    expect(h.status).toBe('not_supported');
    expect(h.activeRule).toBe('rule-07');
    expect(h.decision?.action).toBe('reject');
    expect(h.decision?.rule).toBe('rule-07');
    expect(h.decision?.reasonFa).toContain('دکتر مریم رضایی');
  });

  it('یادداشت — وضعیت و قاعدهٔ موتور دست‌نخورده می‌ماند و rule تهی است', () => {
    const view = viewOf([hyp('dx-b1-adhd', 'candidate', 'rule-03')]);
    const out = applySpecialistDecisions(view, [rec('target:dx-b1-adhd', 'note', 'candidate', T1, { noteFa: 'نیاز به بازبینی والد' })]);
    const h = out.hypotheses[0];
    expect(h.status).toBe('candidate');
    expect(h.activeRule).toBe('rule-03');
    expect(h.decision?.action).toBe('note');
    expect(h.decision?.rule).toBeNull();
    expect(h.decision?.stale).toBe(false);
    expect(h.decision?.reasonFa).toBe('یادداشت متخصص ثبت شد');
    expect(h.decision?.noteFa).toBe('نیاز به بازبینی والد');
  });

  it('کشف وضعیت عقب‌رفته در تأیید — اسنپ‌شات supported و فعلی not_supported، پرچم rule-11 می‌آید', () => {
    const view = viewOf([hyp('dx-b1-adhd', 'not_supported', 'rule-06')]);
    const out = applySpecialistDecisions(view, [rec('target:dx-b1-adhd', 'confirm', 'supported', T1)]);
    const h = out.hypotheses[0];
    expect(h.decision?.stale).toBe(true);
    expect(h.decision?.reasonFa).toContain('شاهد جدید وضعیت را عقب برد');
    expect(h.decision?.reasonFa).toContain('بازبینی تصمیم متخصص لازم است');
    expect(h.decision?.rule).toBe('rule-05');
  });

  it('تأیید با اسنپ‌شات کهن‌تر — وضعیت فعلی supported و اسنپ‌شات candidate، stale=false', () => {
    const view = viewOf([hyp('dx-b1-adhd', 'supported', 'rule-03')]);
    const out = applySpecialistDecisions(view, [rec('target:dx-b1-adhd', 'confirm', 'candidate', T1)]);
    expect(out.hypotheses[0].decision?.stale).toBe(false);
    expect(out.hypotheses[0].decision?.reasonFa).not.toContain('شاهد جدید');
  });

  it('تأیید هم‌رتبه — وضعیت فعلی و اسنپ‌شات هر دو supported، stale=false', () => {
    const view = viewOf([hyp('dx-b1-adhd', 'supported', 'rule-03')]);
    const out = applySpecialistDecisions(view, [rec('target:dx-b1-adhd', 'confirm', 'supported', T1)]);
    expect(out.hypotheses[0].decision?.stale).toBe(false);
  });

  it('رد با وضعیت پیش‌رفته — اسنپ‌شات candidate و فعلی criteria_met_pending_review، پرچم بازبینی رد می‌آید', () => {
    const view = viewOf([hyp('dx-b2-autism', 'criteria_met_pending_review', 'rule-04')]);
    const out = applySpecialistDecisions(view, [rec('target:dx-b2-autism', 'reject', 'candidate', T1)]);
    const h = out.hypotheses[0];
    expect(h.decision?.stale).toBe(true);
    expect(h.decision?.reasonFa).toContain('شاهد جدید وضعیت را پیش برد');
    expect(h.decision?.reasonFa).toContain('بازبینی رد متخصص لازم است');
  });

  it('رد هم‌رتبه — رتبهٔ ruled_out و not_supported برابر است و stale=false می‌ماند', () => {
    const view = viewOf([hyp('dx-b2-autism', 'not_supported', 'rule-06')]);
    const out = applySpecialistDecisions(view, [rec('target:dx-b2-autism', 'reject', 'ruled_out', T1)]);
    expect(out.hypotheses[0].decision?.stale).toBe(false);
  });

  it('اسنپ‌شات تهی — stale=false و پسوند rule-11 نمی‌آید', () => {
    const view = viewOf([hyp('dx-b1-adhd', 'not_supported', 'rule-06')]);
    const out = applySpecialistDecisions(view, [rec('target:dx-b1-adhd', 'confirm', null, T1)]);
    expect(out.hypotheses[0].decision?.stale).toBe(false);
    expect(out.hypotheses[0].decision?.reasonFa).not.toContain('شاهد جدید');
  });

  it('وضعیت اسنپ‌شات ناشناخته — stale=false و وضعیت‌های خارج از نقشهٔ رتبه هم پرچم نمی‌گیرند', () => {
    const view = viewOf([hyp('dx-b1-adhd', 'not_considered', null), hyp('dx-b2-autism', 'deferred', null)]);
    const out = applySpecialistDecisions(view, [
      rec('target:dx-b1-adhd', 'confirm', 'weird_status', T1),
      rec('target:dx-b2-autism', 'reject', 'referred_out', T1)
    ]);
    expect(out.hypotheses[0].decision?.stale).toBe(false);
    expect(out.hypotheses[1].decision?.stale).toBe(false);
    expect(out.hypotheses[0].status).toBe('confirmed_by_clinician');
    expect(out.hypotheses[1].status).toBe('not_supported');
  });

  it('آخرین تصمیم برنده است — دو رکورد هم‌کلید با createdAt متفاوت', () => {
    const view = viewOf([hyp('dx-b1-adhd', 'candidate', 'rule-03')]);
    const out = applySpecialistDecisions(view, [
      rec('target:dx-b1-adhd', 'confirm', 'candidate', T1),
      rec('target:dx-b1-adhd', 'note', 'candidate', T2)
    ]);
    const h = out.hypotheses[0];
    expect(h.decision?.action).toBe('note');
    expect(h.decision?.createdAt).toBe(T2);
    expect(h.status).toBe('candidate');
  });

  it('هم‌زمانی کامل رکوردها — رکورد با موقعیت آرایه‌ای بعدی برنده است', () => {
    const view = viewOf([hyp('dx-b1-adhd', 'candidate', 'rule-03')]);
    const out = applySpecialistDecisions(view, [
      rec('target:dx-b1-adhd', 'confirm', 'candidate', T1),
      rec('target:dx-b1-adhd', 'reject', 'candidate', T1)
    ]);
    expect(out.hypotheses[0].decision?.action).toBe('reject');
    expect(out.hypotheses[0].status).toBe('not_supported');
  });

  it('کلیدهای غیر هدف-درختی نادیده گرفته می‌شوند — atom و target بدون پیشوند dx', () => {
    const view = viewOf([hyp('dx-b1-adhd', 'candidate', 'rule-03')]);
    const out = applySpecialistDecisions(view, [
      rec('atom:adhd', 'confirm', 'candidate', T1),
      rec('target:adhd', 'confirm', 'candidate', T1),
      rec('target:dx-b1-adhd-extra', 'confirm', 'candidate', T1)
    ]);
    expect('decision' in out.hypotheses[0]).toBe(false);
    expect(out.hypotheses[0].status).toBe('candidate');
  });

  it('اقدام ناشناخته نادیده گرفته می‌شود و تصمیم معتبر همان کلید اثر می‌کند', () => {
    const view = viewOf([hyp('dx-b1-adhd', 'candidate', 'rule-03'), hyp('dx-b2-autism', 'supported', 'rule-03')]);
    const out = applySpecialistDecisions(view, [
      rec('target:dx-b1-adhd', 'defer', 'candidate', T1),
      rec('target:dx-b2-autism', 'confirm', 'supported', T1)
    ]);
    expect('decision' in out.hypotheses[0]).toBe(false);
    expect(out.hypotheses[0].status).toBe('candidate');
    expect(out.hypotheses[1].status).toBe('confirmed_by_clinician');
  });

  it('نمای ورودی دست‌نخورده می‌ماند — فرضیهٔ بدون تصمیم با همان مرجع بازمی‌گردد', () => {
    const untouched = hyp('dx-b2-autism', 'supported', 'rule-03');
    const view = viewOf([hyp('dx-b1-adhd', 'candidate', 'rule-03'), untouched]);
    const before = JSON.stringify(view);
    const out = applySpecialistDecisions(view, [rec('target:dx-b1-adhd', 'confirm', 'candidate', T1)]);
    expect(JSON.stringify(view)).toBe(before);
    expect(out).not.toBe(view);
    expect(out.hypotheses).not.toBe(view.hypotheses);
    expect(out.hypotheses[1]).toBe(untouched);
    expect(out.knowledgeVersion).toBe('dx-knowledge-v1');
    expect(out.screens).toBe(view.screens);
    expect(out.referrals).toBe(view.referrals);
  });

  it('فرضیه بدون تصمیم فیلد decision ندارد و بقیهٔ فیلدها عیناً حفظ می‌شود', () => {
    const view = viewOf([hyp('dx-b1-adhd', 'insufficient_information', 'rule-08')]);
    const out = applySpecialistDecisions(view, [rec('target:dx-b2-autism', 'confirm', 'candidate', T1)]);
    const h = out.hypotheses[0];
    expect('decision' in h).toBe(false);
    expect(h.nodeId).toBe('dx-b1-adhd');
    expect(h.status).toBe('insufficient_information');
    expect(h.activeRule).toBe('rule-08');
    expect(h.noteFa).toBe('یادداشت گره');
  });
});
