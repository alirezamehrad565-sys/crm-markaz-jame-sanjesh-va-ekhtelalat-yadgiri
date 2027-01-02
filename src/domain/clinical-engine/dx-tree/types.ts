import type { DsmCriterionStatus, EvidenceEvent } from '../types';

export const DX_KNOWLEDGE_VERSION = 'dx-knowledge-v1' as const;
export type DxKnowledgeVersion = typeof DX_KNOWLEDGE_VERSION;

export const DX_HYPOTHESIS_STATUSES = [
  'not_considered',
  'candidate',
  'under_evaluation',
  'supported',
  'criteria_met_pending_review',
  'confirmed_by_clinician',
  'not_supported',
  'ruled_out',
  'insufficient_information',
  'deferred',
  'referred_out'
] as const;
export type DxHypothesisStatus = (typeof DX_HYPOTHESIS_STATUSES)[number];

export const DX_CRITERION_VALUES = ['present', 'absent', 'uncertain', 'not_assessed', 'not_applicable'] as const;
export type DxCriterionValue = (typeof DX_CRITERION_VALUES)[number];

export const DX_INSTRUMENT_CLASSES = ['questionnaire', 'test', 'probe', 'observation', 'interview', 'record'] as const;
export type DxInstrumentClass = (typeof DX_INSTRUMENT_CLASSES)[number];

export const DX_COMPLAINT_CODES = [
  'in-read',
  'in-write',
  'in-math',
  'in-academic',
  'in-attn',
  'in-lang',
  'in-social',
  'in-dev',
  'in-motor',
  'in-emotion',
  'in-behavior',
  'in-sleep',
  'in-regression',
  'in-multi',
  'in-tic'
] as const;
export type DxComplaintCode = (typeof DX_COMPLAINT_CODES)[number];

export const DX_WARNING_CODES = ['wrn-01', 'wrn-02', 'wrn-03', 'wrn-04', 'wrn-05', 'wrn-06', 'wrn-07'] as const;
export type DxWarningCode = (typeof DX_WARNING_CODES)[number];

export type DxWarningStop = 'halt' | 'suspend' | 'conditional';

export interface DxAnamnesisFacts {
  complaintTextFa: string;
  seizures: boolean;
  sensoryIssue: boolean;
  medicalNoteFa: string | null;
  prevInterventionFa: string | null;
  onsetNoteFa: string | null;
  regressionSignal: boolean;
  suddenOnsetSignal: boolean;
  safetySignal: boolean;
  crisisSignal: boolean;
  sleepApneaSignal: boolean;
  bullySignal: boolean;
}

export interface DxComplaintHit {
  code: DxComplaintCode;
  basisFa: string;
}

export interface DxWarning {
  code: DxWarningCode;
  titleFa: string;
  stop: DxWarningStop;
  triggerFa: string;
  referToFa: string;
  reopenFa: string;
}

export interface DxActivationResult {
  complaints: DxComplaintHit[];
  nodeIds: string[];
  noteFa: string[];
}

export interface DxActivationInput {
  anam: DxAnamnesisFacts;
}

export interface DxWarningInput {
  anam: DxAnamnesisFacts;
  complaints: DxComplaintCode[];
  hearingVisionScreened: boolean;
  hearingClosed: boolean;
  visionClosed: boolean;
  safetyFlagged: boolean;
}

export interface DxCriterionRecord {
  id: string;
  group: string;
  textFa: string;
  required: boolean;
  thresholdFa: string | null;
  engineCriterionIds: readonly string[];
  witnessToolKeys: readonly string[];
  witnessItemRefs: readonly string[];
  passScore: number | null;
  minSymptoms: number | null;
  tallyMode: 'criteria_status' | 'symptom_count' | 'manual_unavailable' | 'exclusion' | 'anamnesis_v4';
  aggregation: 'all' | 'any';
  gapFa: string | null;
}

export interface DxNodeRecord {
  id: string;
  tier: 1;
  titleFa: string;
  targetKey: string;
  complaints: readonly DxComplaintCode[];
  criteria: readonly DxCriterionRecord[];
  noteFa: string;
}

export interface DxEngineCriteriaCheck {
  kind: 'engine_criteria';
  targetKey: string;
  criterionIdsA: readonly string[];
  minA: number;
  criterionIdsB: readonly string[];
  minB: number | null;
}

export interface DxItemGroup {
  id: string;
  itemRefs: readonly string[];
  passScore: number;
  minEndorsed: number;
}

export interface DxItemGroupsCheck {
  kind: 'item_groups';
  toolKeys: readonly string[];
  groups: readonly DxItemGroup[];
  minGroupsMet: number;
}

export interface DxScoreCheck {
  kind: 'score_at_least';
  toolKeys: readonly string[];
  minScore: number;
}

export type DxScreenCheckSpec = DxEngineCriteriaCheck | DxItemGroupsCheck | DxScoreCheck;

export interface DxScreenNode {
  id: string;
  tier: 2;
  titleFa: string;
  complaints: readonly DxComplaintCode[];
  thresholdFa: string;
  raiseFa: string;
  referFa: string;
  referToFa: string;
  sourceToolKeys: readonly string[];
  subscaleId: string | null;
  cutoff: number | null;
  checkSpec: DxScreenCheckSpec | null;
  alwaysRefer: boolean;
  noteFa: string;
}

export interface DxCriterionView {
  id: string;
  group: string;
  textFa: string;
  required: boolean;
  value: DxCriterionValue;
  sourcesFa: string[];
  basisFa: string;
}

export type DxHypothesisDecisionAction = 'confirm' | 'reject' | 'note';

export interface DxHypothesisDecisionView {
  action: DxHypothesisDecisionAction;
  rule: string | null;
  stale: boolean;
  reasonFa: string;
  actorName: string | null;
  createdAt: string;
  noteFa: string | null;
}

export interface DxHypothesisView {
  nodeId: string;
  titleFa: string;
  targetKey: string;
  tier: 1;
  status: DxHypothesisStatus;
  activeRule: string | null;
  criteria: DxCriterionView[];
  supportsFa: string[];
  againstFa: string[];
  insufficientFa: string[];
  noteFa: string;
  decision?: DxHypothesisDecisionView;
}

export interface DxScreenView {
  nodeId: string;
  titleFa: string;
  status: DxHypothesisStatus;
  raiseFa: string;
  referFa: string;
  referToFa: string;
  basisFa: string;
}

export interface DxReferralView {
  nodeId: string | null;
  reasonFa: string;
  targetFa: string;
  ruleId?: DxReferralRuleId;
}

export const DX_REFERRAL_RULE_ID = 'rule-09' as const;
export type DxReferralRuleId = typeof DX_REFERRAL_RULE_ID;

export interface DxCriterionOpportunity {
  criterionId: string;
  criterionTextFa: string;
  value: DxCriterionValue;
  toolsFa: string[];
  recordedFa: string[];
}

export interface DxOpportunityView {
  nodeId: string;
  titleFa: string;
  kind: 'hypothesis' | 'screen';
  status: DxHypothesisStatus;
  items: DxCriterionOpportunity[];
}

export interface DxInformantRow {
  nodeId: string;
  titleFa: string;
  answeredFa: string[];
  missingFa: string[];
  basisFa: string;
}

export interface DxInformantCoverageView {
  rows: DxInformantRow[];
}

export interface DxTreeOutput {
  knowledgeVersion: DxKnowledgeVersion;
  generatedAt: string;
  warnings: DxWarning[];
  complaints: DxComplaintHit[];
  hypotheses: DxHypothesisView[];
  screens: DxScreenView[];
  referrals: DxReferralView[];
  coverageFa: string[];
  noteFa: string[];
  opportunities?: DxOpportunityView[];
  informants?: DxInformantCoverageView;
}

export interface DxEngineCriterionEntry {
  value: DxCriterionValue;
  sourcesFa: string[];
}

export interface DxScreenCheckResult {
  crossed: boolean;
  basisFa: string | null;
}

export interface DxTreeOptions {
  now?: () => Date;
  studentAgeMonths?: number | null;
}

export interface DxEvalStatusInput {
  values: Record<string, DxCriterionValue>;
  requiredIds: readonly string[];
  decidingExclusionActive: boolean;
  exclusionRulingComplete: boolean;
  tier: 1 | 2;
}

export interface DxStatusResult {
  status: DxHypothesisStatus;
  rule: string | null;
  reasonFa: string;
}

export interface DxTallyInput {
  events: EvidenceEvent[];
  toolKey: string;
  itemRefs: readonly string[];
  passScore: number;
}

export interface DxTallyResult {
  endorsedItems: string[];
  distinctInformants: number;
  anonymousAnswered: number;
  sourcesFa: string[];
  basisFa: string;
}

export type DxCriterionStatusValue = DsmCriterionStatus['status'];
