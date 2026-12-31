import { faDigits } from '@core/shared';
import type { PathDecision, RankedHypothesis } from './types';
import { evaluateProbeSeries } from './progress';

export interface ValidationPathInput {
  id: string;
  studentId: string;
  targetKey?: string;
  engineHypothesis: RankedHypothesis | null;
  decision: PathDecision | null;
  reassessAt: string | null;
}

export interface ValidationSessionAgg {
  pathwayId: string;
  lastDoneAt: string | null;
  doneCount: number;
}

export interface ValidationProbeAgg {
  pathwayId: string;
  metric: string;
  values: { value: number; takenAt: string }[];
}

export interface ValidationStudentInput {
  id: string;
  createdAt: string;
  firstResultsAt: string | null;
}

export interface KpiShare {
  pct: number | null;
  base: number;
  hit: number;
}

export interface ValidationKpis {
  hypothesisConvergence: KpiShare;
  strictHypothesisConvergence: KpiShare;
  interventionResponse: KpiShare;
  reassessOnTime: KpiShare;
  startToIdentification: { medianDays: number | null; students: number };
  followups?: { sent: number; filled: number } | null;
  generatedAt: string;
}

function shareOf(base: number, hit: number): KpiShare {
  return { pct: base > 0 ? Math.round((hit / base) * 100) : null, base, hit };
}

export function computeValidationKpis(
  paths: ValidationPathInput[],
  sessions: ValidationSessionAgg[],
  probes: ValidationProbeAgg[],
  students: ValidationStudentInput[],
  now: Date
): ValidationKpis {
  const sessionByPath = new Map(sessions.map((s) => [s.pathwayId, s]));

  const decided = paths.filter((p) => p.decision && (p.decision.action === 'confirm' || p.decision.action === 'reject'));
  const converged = decided.filter((p) => p.decision!.action === 'confirm' && p.engineHypothesis !== null);
  const hypothesisConvergence = shareOf(decided.length, converged.length);
  const targetKnown = decided.filter((p) => p.targetKey !== undefined);
  const strictlyConverged = targetKnown.filter(
    (p) => p.decision!.action === 'confirm' && p.engineHypothesis !== null && p.engineHypothesis.targetKey === p.targetKey
  );
  const strictHypothesisConvergence = shareOf(targetKnown.length, strictlyConverged.length);

  const probesByPath = new Map<string, ValidationProbeAgg[]>();
  for (const pr of probes) {
    const list = probesByPath.get(pr.pathwayId);
    if (list) list.push(pr);
    else probesByPath.set(pr.pathwayId, [pr]);
  }
  const withProbes = paths.filter((p) => (probesByPath.get(p.id) ?? []).length > 0);
  let responding = 0;
  for (const p of withProbes) {
    const groups = probesByPath.get(p.id)!;
    const primary = groups.reduce((a, b) => (b.values.length > a.values.length ? b : a), groups[0]);
    const ev = evaluateProbeSeries(primary.values);
    if (ev.verdict.good === 1 || ev.mastery.achieved) responding += 1;
  }
  const interventionResponse = shareOf(withProbes.length, responding);

  const due = paths.filter((p) => p.reassessAt && p.reassessAt <= now.toISOString());
  const onTime = due.filter((p) => {
    const s = sessionByPath.get(p.id);
    return Boolean(s?.lastDoneAt && s.lastDoneAt >= p.reassessAt!);
  });
  const reassessOnTime = shareOf(due.length, onTime.length);

  const createdAtOf = new Map(students.map((s) => [s.id, s.createdAt]));
  const spans: number[] = [];
  for (const s of students) {
    if (!s.firstResultsAt) continue;
    const start = createdAtOf.get(s.id);
    if (!start) continue;
    const days = (Date.parse(s.firstResultsAt) - Date.parse(start)) / 86400000;
    if (days >= 0) spans.push(days);
  }
  spans.sort((a, b) => a - b);
  const median = spans.length
    ? (spans.length % 2 ? spans[(spans.length - 1) / 2] : (spans[spans.length / 2 - 1] + spans[spans.length / 2]) / 2)
    : null;

  return {
    hypothesisConvergence,
    strictHypothesisConvergence,
    interventionResponse,
    reassessOnTime,
    startToIdentification: { medianDays: median === null ? null : Math.round(median * 10) / 10, students: spans.length },
    generatedAt: now.toISOString()
  };
}
