import { describe, expect, it } from 'vitest';
import type { DxHypothesisStatus, DxHypothesisView, DxTreeOutput } from '../types';
import { buildDxOverview } from '../overview';
import type { DxOverviewStudentInput } from '../overview';

function hyp(nodeId: string, status: DxHypothesisStatus, titleFa = `گره ${nodeId}`): DxHypothesisView {
  return {
    nodeId,
    titleFa,
    targetKey: 'adhd',
    tier: 1,
    status,
    activeRule: null,
    criteria: [],
    supportsFa: [],
    againstFa: [],
    insufficientFa: [],
    noteFa: 'یادداشت گره'
  };
}

function viewOf(hypotheses: DxHypothesisView[], warningCount = 0, referralCount = 0): DxTreeOutput {
  const warningCodes = ['wrn-01', 'wrn-02', 'wrn-03', 'wrn-04', 'wrn-05', 'wrn-06', 'wrn-07'] as const;
  return {
    knowledgeVersion: 'dx-knowledge-v1',
    generatedAt: '2026-01-01T00:00:00.000Z',
    warnings: Array.from({ length: warningCount }, (_v, i) => ({
      code: warningCodes[i % warningCodes.length],
      titleFa: 'هشدار',
      stop: 'conditional' as const,
      triggerFa: 'محرک',
      referToFa: 'مقصد',
      reopenFa: 'بازگشایی'
    })),
    complaints: [],
    hypotheses,
    screens: [],
    referrals: Array.from({ length: referralCount }, () => ({ nodeId: null, reasonFa: 'دلیل', targetFa: 'مقصد' })),
    coverageFa: [],
    noteFa: []
  };
}

function student(
  studentId: string,
  studentNameFa: string,
  output: DxTreeOutput,
  decisionStaleNodeIds: string[] = []
): DxOverviewStudentInput {
  return { studentId, studentNameFa, output, decisionStaleNodeIds };
}

const FIXED_NOW = new Date('2026-03-01T08:00:00.000Z');

describe('تجمیع نمای تشخیص کلینیک', () => {
  it('شمارش وضعیت‌ها همهٔ فرضیه‌ها را می‌گیرد جز not_considered و در چند دانش‌آموز جمع می‌شود', () => {
    const out = buildDxOverview(
      [
        student('s1', 'علی محمدی', viewOf([hyp('dx-a3-adhd', 'candidate'), hyp('dx-a6-lang', 'not_considered'), hyp('dx-a5-read', 'insufficient_information')])),
        student('s2', 'سارا احمدی', viewOf([hyp('dx-a3-adhd', 'candidate'), hyp('dx-a10-dcd', 'criteria_met_pending_review')]))
      ],
      () => FIXED_NOW
    );
    expect(out.statusCounts).toEqual({ candidate: 2, insufficient_information: 1, criteria_met_pending_review: 1 });
    expect('not_considered' in out.statusCounts).toBe(false);
    expect(out.studentCount).toBe(2);
    expect(out.hypothesisCount).toBe(5);
    expect(out.generatedAt).toBe('2026-03-01T08:00:00.000Z');
    expect(out.knowledgeVersion).toBe('dx-knowledge-v1');
  });

  it('در انتظار بازبینی = ملاک احرازشده یا گرهٔ عقب‌رفته، با پرچم decisionStale درست', () => {
    const out = buildDxOverview(
      [
        student('s1', 'علی محمدی', viewOf([hyp('dx-a3-adhd', 'criteria_met_pending_review'), hyp('dx-a5-read', 'candidate')]), ['dx-a5-read']),
        student('s2', 'سارا احمدی', viewOf([hyp('dx-a6-lang', 'not_supported'), hyp('dx-a5-math', 'supported')]), ['dx-a5-math'])
      ],
      () => FIXED_NOW
    );
    expect(out.pendingReview).toHaveLength(3);
    expect(out.pendingReview.map((p) => [p.nodeId, p.decisionStale])).toEqual([
      ['dx-a3-adhd', false],
      ['dx-a5-math', true],
      ['dx-a5-read', true]
    ]);
    expect(out.pendingReview[0].studentId).toBe('s1');
    expect(out.pendingReview[0].titleFa).toBe('گره dx-a3-adhd');
    expect(out.pendingReview[1].studentNameFa).toBe('سارا احمدی');
    expect(out.pendingReview[1].decisionStale).toBe(true);
  });

  it('چینش بر اساس رتبهٔ وضعیت نزولی و سپس نام دانش‌آموز', () => {
    const out = buildDxOverview(
      [
        student('s1', 'زهرا کریمی', viewOf([hyp('dx-a3-adhd', 'confirmed_by_clinician')]), ['dx-a3-adhd']),
        student('s2', 'مریم نوری', viewOf([hyp('dx-a5-read', 'criteria_met_pending_review')])),
        student('s3', 'بابک رضایی', viewOf([hyp('dx-a5-math', 'not_supported')]), ['dx-a5-math']),
        student('s4', 'آرش صادقی', viewOf([hyp('dx-a10-dcd', 'insufficient_information')]), ['dx-a10-dcd'])
      ],
      () => FIXED_NOW
    );
    expect(out.pendingReview.map((p) => [p.nodeId, p.status])).toEqual([
      ['dx-a3-adhd', 'confirmed_by_clinician'],
      ['dx-a5-read', 'criteria_met_pending_review'],
      ['dx-a10-dcd', 'insufficient_information'],
      ['dx-a5-math', 'not_supported']
    ]);
  });

  it('سقف بیست مورد در انتظار بازبینی', () => {
    const hypotheses = Array.from({ length: 25 }, (_v, i) => hyp(`dx-a5-read-${i}`, 'criteria_met_pending_review'));
    const out = buildDxOverview([student('s1', 'علی محمدی', viewOf(hypotheses))], () => FIXED_NOW);
    expect(out.pendingReview).toHaveLength(20);
  });

  it('insufficientTopFa پنج عنوان پرتکرار با بیشترین شمارش', () => {
    const out = buildDxOverview(
      [
        student('s1', 'علی محمدی', viewOf([hyp('dx-a5-read', 'insufficient_information', 'خواندن'), hyp('dx-a5-math', 'insufficient_information', 'حساب')])),
        student('s2', 'سارا احمدی', viewOf([hyp('dx-a5-write', 'insufficient_information', 'خواندن'), hyp('dx-a6-lang', 'insufficient_information', 'زبان')])),
        student('s3', 'بابک رضایی', viewOf([hyp('dx-a10-dcd', 'insufficient_information', 'خواندن'), hyp('dx-a3-adhd', 'insufficient_information', 'حساب')])),
        student('s4', 'مریم نوری', viewOf([hyp('dx-a5-read', 'insufficient_information', 'حرکت'), hyp('dx-a5-write', 'insufficient_information', 'حساب')])),
        student('s5', 'آرش صادقی', viewOf([hyp('dx-a5-math', 'insufficient_information', 'نوشتار'), hyp('dx-a6-lang', 'insufficient_information', 'خط')])),
        student('s6', 'شیرین موسوی', viewOf([hyp('dx-a5-read', 'insufficient_information', 'وزن')]))
      ],
      () => FIXED_NOW
    );
    expect(out.insufficientTopFa).toHaveLength(5);
    expect(out.insufficientTopFa[0]).toEqual({ titleFa: 'حساب', count: 3 });
    expect(out.insufficientTopFa[1]).toEqual({ titleFa: 'خواندن', count: 3 });
    const titles = out.insufficientTopFa.map((x) => x.titleFa);
    expect(new Set(titles).size).toBe(5);
    expect(titles).not.toContain('وزن');
  });

  it('شمار هشدار و ارجاع روی همهٔ دانش‌آموزها جمع می‌شود', () => {
    const out = buildDxOverview(
      [
        student('s1', 'علی محمدی', viewOf([hyp('dx-a3-adhd', 'candidate')], 2, 1)),
        student('s2', 'سارا احمدی', viewOf([hyp('dx-a5-read', 'candidate')], 1, 3))
      ],
      () => FIXED_NOW
    );
    expect(out.warningCount).toBe(3);
    expect(out.referralCount).toBe(4);
  });

  it('پایگاه خالی — خروجی صفر با نسخهٔ دانش پیش‌فرض', () => {
    const out = buildDxOverview([], () => FIXED_NOW);
    expect(out.studentCount).toBe(0);
    expect(out.hypothesisCount).toBe(0);
    expect(out.statusCounts).toEqual({});
    expect(out.pendingReview).toEqual([]);
    expect(out.insufficientTopFa).toEqual([]);
    expect(out.warningCount).toBe(0);
    expect(out.referralCount).toBe(0);
    expect(out.knowledgeVersion).toBe('dx-knowledge-v1');
    expect(out.generatedAt).toBe('2026-03-01T08:00:00.000Z');
  });

  it('ورودی دانش‌آموزها دست‌نخورده می‌ماند', () => {
    const input = student('s1', 'علی محمدی', viewOf([hyp('dx-a3-adhd', 'candidate')]), ['dx-a5-read']);
    const before = JSON.stringify(input);
    buildDxOverview([input], () => FIXED_NOW);
    expect(JSON.stringify(input)).toBe(before);
  });
});
