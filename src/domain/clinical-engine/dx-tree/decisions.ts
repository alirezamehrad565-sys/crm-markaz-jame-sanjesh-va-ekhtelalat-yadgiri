import type { DxHypothesisDecisionAction, DxHypothesisDecisionView, DxHypothesisStatus, DxTreeOutput } from './types';

export type DxDecisionAction = DxHypothesisDecisionAction;
export type DxDecisionView = DxHypothesisDecisionView;

export interface DxDecisionRecordInput {
  decisionKey: string;
  action: string;
  noteFa: string | null;
  actorName: string | null;
  createdAt: string;
  engineStatus: string | null;
}

export const DX_DECISION_KEY_PREFIX = 'target:';
export const DX_HYPOTHESIS_ID_RE = /^dx-[a-z0-9-]{1,80}$/;

const DX_DECISION_TARGET_KEY_RE = /^target:(dx-[a-z0-9-]{1,80})$/;
const DX_DECISION_ACTIONS: readonly string[] = ['confirm', 'reject', 'note'];
const DX_DECISION_CONFIRM_RULE = 'rule-05';
const DX_DECISION_REJECT_RULE = 'rule-07';
const DX_DECISION_CONFIRM_STALE_FA = ' — شاهد جدید وضعیت را عقب برد — بازبینی تصمیم متخصص لازم است';
const DX_DECISION_REJECT_STALE_FA = ' — شاهد جدید وضعیت را پیش برد — بازبینی رد متخصص لازم است';

const DX_DECISION_STATUS_RANK: Partial<Record<DxHypothesisStatus, number>> = {
  not_considered: 0,
  not_supported: 1,
  ruled_out: 1,
  insufficient_information: 2,
  candidate: 3,
  under_evaluation: 4,
  supported: 5,
  criteria_met_pending_review: 6,
  confirmed_by_clinician: 7
};

export function dxHypothesisIdOfKey(decisionKey: string): string | null {
  const match = DX_DECISION_TARGET_KEY_RE.exec(decisionKey);
  return match ? match[1] : null;
}

export function dxDecisionKeyOf(nodeId: string): string {
  return `${DX_DECISION_KEY_PREFIX}${nodeId}`;
}

function rankOf(status: string): number | null {
  const rank = DX_DECISION_STATUS_RANK[status as DxHypothesisStatus];
  return rank === undefined ? null : rank;
}

export function dxDecisionStatusRankOf(status: string): number | null {
  return rankOf(status);
}

export function dxDecisionStaleOf(action: string, currentStatus: DxHypothesisStatus, engineStatus: string | null): boolean {
  if (action !== 'confirm' && action !== 'reject') return false;
  return staleOf(action, currentStatus, engineStatus);
}

function staleOf(action: DxDecisionAction, currentStatus: DxHypothesisStatus, engineStatus: string | null): boolean {
  if (action === 'note' || engineStatus === null) return false;
  const snapshotRank = rankOf(engineStatus);
  const currentRank = rankOf(currentStatus);
  if (snapshotRank === null || currentRank === null) return false;
  return action === 'confirm' ? currentRank < snapshotRank : currentRank > snapshotRank;
}

export function applySpecialistDecisions(view: DxTreeOutput, records: readonly DxDecisionRecordInput[]): DxTreeOutput {
  const latest = new Map<string, DxDecisionRecordInput>();
  for (const record of records) {
    if (!DX_DECISION_ACTIONS.includes(record.action)) continue;
    const hypothesisId = dxHypothesisIdOfKey(record.decisionKey);
    if (hypothesisId === null) continue;
    const current = latest.get(hypothesisId);
    if (current === undefined || record.createdAt >= current.createdAt) latest.set(hypothesisId, record);
  }
  if (latest.size === 0) return view;
  const hypotheses = view.hypotheses.map((h) => {
    const record = latest.get(h.nodeId);
    if (record === undefined) return h;
    const action = record.action as DxDecisionAction;
    const actorName = record.actorName && record.actorName.length > 0 ? record.actorName : 'متخصص';
    const stale = staleOf(action, h.status, record.engineStatus);
    let status = h.status;
    let activeRule = h.activeRule;
    let rule: string | null = null;
    let reasonFa = '';
    if (action === 'confirm') {
      status = 'confirmed_by_clinician';
      activeRule = DX_DECISION_CONFIRM_RULE;
      rule = DX_DECISION_CONFIRM_RULE;
      reasonFa = `تصمیم متخصص ثبت شد — تأیید فرضیه توسط ${actorName}`;
    } else if (action === 'reject') {
      status = 'not_supported';
      activeRule = DX_DECISION_REJECT_RULE;
      rule = DX_DECISION_REJECT_RULE;
      reasonFa = `رد صریح متخصص ثبت شد — فرضیه از سوی ${actorName} رد شد`;
    } else {
      reasonFa = 'یادداشت متخصص ثبت شد';
    }
    if (stale) reasonFa += action === 'confirm' ? DX_DECISION_CONFIRM_STALE_FA : DX_DECISION_REJECT_STALE_FA;
    const decision: DxHypothesisDecisionView = {
      action,
      rule,
      stale,
      reasonFa,
      actorName: record.actorName,
      createdAt: record.createdAt,
      noteFa: record.noteFa
    };
    return { ...h, status, activeRule, decision };
  });
  return { ...view, hypotheses };
}
