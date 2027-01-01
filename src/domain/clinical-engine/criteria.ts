import type { DsmCriterionStatus, EvidenceEvent, RuleSet } from './types';
import { rulesOf } from './rules';
import { dcdqDangerCutoffFor } from './instruments';

export const DCDQ_TOOL_KEY = 'ce-dcdq-v1';

export function num(value: string | null | undefined): number | null {
  if (value === null || value === undefined || value === '') return null;
  const n = Number(String(value).replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d))));
  return Number.isFinite(n) ? n : null;
}

export interface CriterionContext {
  studentAgeMonths: number | null;
}

export function ageYearsOfMonths(months: number | null | undefined): number | null {
  if (months === null || months === undefined || !Number.isFinite(months) || months < 0) return null;
  return Math.floor(months / 12);
}

export function dcdCriterionStatus(perTool: Map<string, EvidenceEvent[]>, ctx: CriterionContext): DsmCriterionStatus {
  const event = [...(perTool.get(DCDQ_TOOL_KEY) ?? [])].sort((a, b) =>
    String(b.occurredAt ?? '').localeCompare(String(a.occurredAt ?? ''))
  )[0];
  if (!event?.analysis) return { criterionId: 'dcd.a', status: 'unknown', sources: [] };
  const score = Number(event.analysis.score);
  const ageYears = ageYearsOfMonths(ctx.studentAgeMonths);
  if (!Number.isFinite(score) || ageYears === null) return { criterionId: 'dcd.a', status: 'unknown', sources: [event.typeTitle] };
  return {
    criterionId: 'dcd.a',
    status: score < dcdqDangerCutoffFor(ageYears) ? 'met' : 'not_met',
    sources: [event.typeTitle]
  };
}

function informantIdOf(event: EvidenceEvent): string | null {
  const id = typeof event.informantId === 'string' ? event.informantId.trim() : '';
  return id ? `id:${id}` : null;
}

function informantRoleOf(event: EvidenceEvent): string | null {
  const role = typeof event.informantRole === 'string' ? event.informantRole.trim() : '';
  return role ? `role:${role}` : null;
}

export function criterionStatus(criterionId: string, ruleSet: RuleSet, perTool: Map<string, EvidenceEvent[]>, ctx: CriterionContext): DsmCriterionStatus {
  if (ruleSet.targetKey === 'motor_coordination' && criterionId === 'dcd.a') {
    return dcdCriterionStatus(perTool, ctx);
  }
  const anyDistinct = ruleSet.voteMode === 'any_distinct';
  const entries = ruleSet.criteriaMap.filter((m) => m.criterionId === criterionId);
  let metCount = 0;
  let unknownEndorsers = 0;
  let answeredEvents = 0;
  let zeroOnly = true;
  const knownEndorsers = new Set<string>();
  const roleEndorsers = new Set<string>();
  const sources: string[] = [];

  for (const entry of entries) {
    for (const event of perTool.get(entry.toolKey) ?? []) {
      const values = entry.itemRefs.map((k) => num(event.payload?.[k]?.value));
      if (!values.some((v) => v !== null)) continue;
      answeredEvents += 1;
      const endorsed = values.some((v) => v !== null && v >= entry.passScore);
      const partial = values.some((v) => v !== null && v > 0 && v < entry.passScore);
      if (endorsed) {
        metCount += 1;
        zeroOnly = false;
        const identity = informantIdOf(event);
        if (identity !== null) knownEndorsers.add(identity);
        else {
          const role = informantRoleOf(event);
          if (role !== null) roleEndorsers.add(role);
          else unknownEndorsers += 1;
        }
      } else if (partial) {
        zeroOnly = false;
      }
      if (!sources.includes(event.typeTitle)) sources.push(event.typeTitle);
    }
  }

  const identified = knownEndorsers.size > 0;
  const distinct = identified ? knownEndorsers.size : roleEndorsers.size;
  const anonymous = unknownEndorsers + (identified ? roleEndorsers.size : 0);
  const met = anyDistinct
    ? metCount >= 1
    : distinct >= 2 || (distinct === 0 && anonymous >= 2);
  if (met) return { criterionId, status: 'met', sources };
  if (metCount >= 1) return { criterionId, status: 'partial', sources };
  if (answeredEvents > 0 && zeroOnly) return { criterionId, status: 'not_met', sources };
  return { criterionId, status: 'unknown', sources };
}

export function fullCriteriaCount(targetKey: string, perTool: Map<string, EvidenceEvent[]>, ctx: CriterionContext): number {
  const ruleSet = rulesOf(targetKey);
  if (!ruleSet) return 0;
  const ids = [...new Set(ruleSet.criteriaMap.map((m) => m.criterionId))].filter((id) => id.startsWith(`${targetKey}.a`));
  return ids.filter((id) => criterionStatus(id, ruleSet, perTool, ctx).status === 'met').length;
}

export function autismPattern(perTool: Map<string, EvidenceEvent[]>, ctx: CriterionContext): { allA: boolean; bMet: number } {
  const ruleSet = rulesOf('autism');
  if (!ruleSet) return { allA: false, bMet: 0 };
  const status = (id: string) => criterionStatus(id, ruleSet, perTool, ctx).status;
  const allA = ['autism.a1', 'autism.a2', 'autism.a3'].every((id) => status(id) === 'met');
  const bMet = ['autism.b1', 'autism.b2', 'autism.b3', 'autism.b4'].filter((id) => status(id) === 'met').length;
  return { allA, bMet };
}
