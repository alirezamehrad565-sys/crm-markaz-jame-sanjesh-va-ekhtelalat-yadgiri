import { dxDecisionStatusRankOf } from './decisions';
import { DX_KNOWLEDGE_VERSION } from './types';
import type { DxHypothesisStatus, DxTreeOutput } from './types';

export interface DxOverviewPendingItem {
  studentId: string;
  studentNameFa: string;
  nodeId: string;
  titleFa: string;
  status: DxHypothesisStatus;
  decisionStale: boolean;
}

export interface DxOverviewStudentInput {
  studentId: string;
  studentNameFa: string;
  output: DxTreeOutput;
  decisionStaleNodeIds: string[];
}

export interface DxOverviewOutput {
  generatedAt: string;
  knowledgeVersion: string;
  studentCount: number;
  hypothesisCount: number;
  statusCounts: Record<string, number>;
  pendingReview: DxOverviewPendingItem[];
  insufficientTopFa: { titleFa: string; count: number }[];
  warningCount: number;
  referralCount: number;
}

const DX_OVERVIEW_PENDING_CAP = 20;
const DX_OVERVIEW_INSUFFICIENT_TOP = 5;
const DX_OVERVIEW_EXCLUDED_STATUS = 'not_considered';

function rankOf(status: DxHypothesisStatus): number {
  return dxDecisionStatusRankOf(status) ?? -1;
}

export function buildDxOverview(students: DxOverviewStudentInput[], now: () => Date): DxOverviewOutput {
  const statusCounts: Record<string, number> = {};
  const pending: DxOverviewPendingItem[] = [];
  const insufficient = new Map<string, number>();
  let hypothesisCount = 0;
  let warningCount = 0;
  let referralCount = 0;
  for (const student of students) {
    warningCount += student.output.warnings.length;
    referralCount += student.output.referrals.length;
    for (const hypothesis of student.output.hypotheses) {
      hypothesisCount += 1;
      if (hypothesis.status !== DX_OVERVIEW_EXCLUDED_STATUS) {
        statusCounts[hypothesis.status] = (statusCounts[hypothesis.status] ?? 0) + 1;
      }
      if (hypothesis.status === 'insufficient_information') {
        insufficient.set(hypothesis.titleFa, (insufficient.get(hypothesis.titleFa) ?? 0) + 1);
      }
      if (hypothesis.status === 'criteria_met_pending_review' || student.decisionStaleNodeIds.includes(hypothesis.nodeId)) {
        pending.push({
          studentId: student.studentId,
          studentNameFa: student.studentNameFa,
          nodeId: hypothesis.nodeId,
          titleFa: hypothesis.titleFa,
          status: hypothesis.status,
          decisionStale: student.decisionStaleNodeIds.includes(hypothesis.nodeId)
        });
      }
    }
  }
  pending.sort((a, b) => {
    const rankDiff = rankOf(b.status) - rankOf(a.status);
    if (rankDiff !== 0) return rankDiff;
    return a.studentNameFa.localeCompare(b.studentNameFa, 'fa');
  });
  const insufficientTopFa = [...insufficient.entries()]
    .map(([titleFa, count]) => ({ titleFa, count }))
    .sort((a, b) => (b.count - a.count) || a.titleFa.localeCompare(b.titleFa, 'fa'))
    .slice(0, DX_OVERVIEW_INSUFFICIENT_TOP);
  return {
    generatedAt: now().toISOString(),
    knowledgeVersion: students[0]?.output.knowledgeVersion ?? DX_KNOWLEDGE_VERSION,
    studentCount: students.length,
    hypothesisCount,
    statusCounts,
    pendingReview: pending.slice(0, DX_OVERVIEW_PENDING_CAP),
    insufficientTopFa,
    warningCount,
    referralCount
  };
}
