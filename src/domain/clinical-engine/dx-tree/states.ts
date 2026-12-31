import type { DxEvalStatusInput, DxStatusResult, DxHypothesisStatus } from './types';
import { DX_RULE_FA, DX_STATUS_FA, DX_TIER2_STATUS_CAP } from './knowledge';

const FA_DIGITS = '۰۱۲۳۴۵۶۷۸۹';
const FORBIDDEN_STATUSES: readonly DxHypothesisStatus[] = ['confirmed_by_clinician', 'deferred', 'referred_out'];

function faNum(s: string | number): string {
  return String(s).replace(/[0-9]/g, (d) => FA_DIGITS[Number(d)]);
}

function promoteRankOf(status: DxHypothesisStatus): number {
  if (status === 'candidate') return 1;
  if (status === 'under_evaluation') return 2;
  if (status === 'supported') return 3;
  if (status === 'criteria_met_pending_review') return 4;
  if (status === 'confirmed_by_clinician') return 5;
  return 0;
}

function candidateResult(assessedCount: number, total: number): DxStatusResult {
  return {
    status: 'candidate',
    rule: 'rule-01',
    reasonFa: `${DX_RULE_FA['rule-01']} — ${faNum(assessedCount)} ملاک از ${faNum(total)} ارزیابی‌شده است`
  };
}

function underEvaluationResult(assessedCount: number, total: number, extra: string | null): DxStatusResult {
  const extraFa = extra === null ? '' : ` و ${extra}`;
  return {
    status: 'under_evaluation',
    rule: 'rule-02',
    reasonFa: `${DX_RULE_FA['rule-02']} — ${faNum(assessedCount)} ملاک از ${faNum(total)} مقدار ثبت‌شده دارد${extraFa}`
  };
}

interface StatusCounts {
  total: number; presentCount: number; absentCount: number; unclearCount: number; assessedCount: number;
  anyRecorded: boolean; majorityUnclear: boolean; majorityPresent: boolean; ceilHalf: number;
}

function countsOf(input: DxEvalStatusInput): StatusCounts {
  const ids = input.requiredIds;
  const total = ids.length;
  const values = ids.map((id) => input.values[id] ?? 'not_assessed');
  const presentCount = values.filter((v) => v === 'present').length;
  const absentCount = values.filter((v) => v === 'absent').length;
  const notAssessedCount = values.filter((v) => v === 'not_assessed').length;
  const unclearCount = values.filter((v) => v === 'uncertain').length + notAssessedCount;
  const assessedCount = total - notAssessedCount;
  return {
    total, presentCount, absentCount, unclearCount, assessedCount,
    anyRecorded: assessedCount > 0, majorityUnclear: unclearCount * 2 >= total,
    majorityPresent: presentCount * 2 >= total, ceilHalf: Math.ceil(total / 2)
  };
}

function tier1ResultOf(input: DxEvalStatusInput, m: StatusCounts): DxStatusResult {
  if (m.absentCount > 0 || input.decidingExclusionActive) {
    const causes: string[] = [];
    if (m.absentCount > 0) causes.push(`${faNum(m.absentCount)} ملاک از ${faNum(m.total)} محقق‌نشده است`);
    if (input.decidingExclusionActive) causes.push('استثنای تعیین‌کننده فعال است');
    return {
      status: 'not_supported',
      rule: 'rule-06',
      reasonFa: `${DX_RULE_FA['rule-06']} — ${causes.join(' و ')}`
    };
  }
  if (m.total > 0 && m.majorityUnclear && m.anyRecorded) {
    return {
      status: 'insufficient_information',
      rule: 'rule-08',
      reasonFa: `${DX_RULE_FA['rule-08']} — ${faNum(m.unclearCount)} ملاک از ${faNum(m.total)} نامشخص یا ارزیابی‌نشده است`
    };
  }
  if (m.unclearCount > 0) {
    if (m.majorityPresent) {
      return {
        status: 'supported',
        rule: 'rule-03',
        reasonFa: `${DX_RULE_FA['rule-10']} — ${DX_RULE_FA['rule-03']} — ${faNum(m.presentCount)} ملاک از ${faNum(m.total)} محقق است و احراز کامل با ملاک نامشخص یا ارزیابی‌نشده باز می‌ایستد`
      };
    }
    if (m.anyRecorded) return underEvaluationResult(m.assessedCount, m.total, `${faNum(m.unclearCount)} ملاک نامشخص یا ارزیابی‌نشده است`);
    return candidateResult(m.assessedCount, m.total);
  }
  if (m.total > 0 && m.presentCount === m.total && input.exclusionRulingComplete && !input.decidingExclusionActive) {
    return {
      status: 'criteria_met_pending_review',
      rule: 'rule-04',
      reasonFa: `${DX_RULE_FA['rule-04']} — ${faNum(m.presentCount)} ملاک از ${faNum(m.total)} محقق است`
    };
  }
  if (m.total > 0 && m.presentCount >= m.ceilHalf && !input.decidingExclusionActive) {
    return {
      status: 'supported',
      rule: 'rule-03',
      reasonFa: `${DX_RULE_FA['rule-03']} — ${faNum(m.presentCount)} ملاک از ${faNum(m.total)} محقق است`
    };
  }
  if (m.anyRecorded) return underEvaluationResult(m.assessedCount, m.total, null);
  return candidateResult(m.assessedCount, m.total);
}

export function statusOfCriteria(input: DxEvalStatusInput): DxStatusResult {
  const m = countsOf(input);
  let result: DxStatusResult;
  if (input.tier === 2) {
    result = m.anyRecorded
      ? {
          status: 'under_evaluation',
          rule: 'rule-02',
          reasonFa: `${DX_RULE_FA['rule-02']} — ${faNum(m.assessedCount)} ملاک از ${faNum(m.total)} مقدار ثبت‌شده دارد و گره سطح دوم از ${DX_STATUS_FA[DX_TIER2_STATUS_CAP]} بالاتر نمی‌رود`
        }
      : candidateResult(m.assessedCount, m.total);
  } else {
    result = tier1ResultOf(input, m);
  }
  if (FORBIDDEN_STATUSES.includes(result.status)) {
    return {
      status: 'criteria_met_pending_review',
      rule: result.rule,
      reasonFa: 'تصمیم متخصص خارج از توان موتور است'
    };
  }
  if (input.tier === 2 && promoteRankOf(result.status) > promoteRankOf(DX_TIER2_STATUS_CAP)) {
    return {
      status: DX_TIER2_STATUS_CAP,
      rule: 'rule-02',
      reasonFa: `${DX_RULE_FA['rule-02']} — سقف دائمی گره سطح دوم رعایت شد و وضعیت از ${DX_STATUS_FA[DX_TIER2_STATUS_CAP]} بالاتر نمی‌رود`
    };
  }
  return result;
}
