import type { CaseEventField, CaseEventSubscale, CaseEventBand, CaseEventCategory, CaseEventAudience, CaseEventAnalysis } from '@domain/case-events';
import type { EvidenceAtom, TargetAgreement } from '@domain/evidence-core';
import type { ClinicalSignal } from './signals';
import type { ConvergenceItem } from './convergence';
import type { ProbeVerdict, ProbeMasteryEvaluation, ProbePointLike, ProbeMonitor, ProbeDirection, ProbeLimitWarning, GoalLineSpec, ProbeLimitKey } from './progress';

export const BATTERY_VERSION = 'battery-v1' as const;
export type BatteryVersion = typeof BATTERY_VERSION;

export interface DsmCriterion {
  id: string;
  group: 'A' | 'B' | 'C' | 'D' | 'E';
  textFa: string;
}

export interface DsmRecord {
  nameFa: string;
  nameEn: string;
  icd: string;
  criteria: DsmCriterion[];
  durationFa: string;
  onsetFa: string;
  exclusionsFa: string[];
  referralFa: string[];
}

export type TargetGroup = 'clinical' | 'support';

export interface ExerciseSpec {
  title: string;
  description: string;
  minutes: number;
}

export interface PathStep {
  key: string;
  title: string;
}

export interface TargetTexts {
  saw: string;
  means: string;
  next: string;
}

export interface ClinicalTarget {
  key: string;
  group: TargetGroup;
  title: string;
  dsm?: DsmRecord;
  coreDeficit: string;
  homeSigns: string[];
  schoolSigns: string[];
  differentials: string[];
  instruments: string[];
  probes: string[];
  exercises: ExerciseSpec[];
  path: PathStep[];
  texts: TargetTexts;
}

export type EvidenceKind = 'instrument' | 'probe' | 'sdq' | 'consensus' | 'anamnesis' | 'wechsler';

export interface EvidenceRule {
  kind: EvidenceKind;
  toolKey: string;
  subscaleId?: string;
  band: 'warn' | 'danger';
  weight: number;
  fa: string;
}

export interface CriterionMapEntry {
  criterionId: string;
  toolKey: string;
  itemRefs: string[];
  passScore: number;
}

export interface DifferentialRule {
  targetKey: string;
  fa: string;
}

export type CriterionVoteMode = 'majority' | 'any_distinct';

export interface RuleSet {
  targetKey: string;
  batteryVersion: BatteryVersion;
  evidence: EvidenceRule[];
  consensus?: { parent: string; teacher: string };
  criteriaMap: CriterionMapEntry[];
  voteMode?: CriterionVoteMode;
  differentials: DifferentialRule[];
  nextInstrument: string[];
}

export interface DsmCriterionStatus {
  criterionId: string;
  status: 'met' | 'partial' | 'not_met' | 'unknown';
  sources: string[];
  exclusionsFa?: string[];
}

export interface EvidenceEvent {
  eventId: string;
  toolKey: string;
  typeTitle: string;
  status: string;
  occurredAt: string;
  payload: Record<string, { value: string; label: string }> | null;
  analysis: CaseEventAnalysis | null;
  bands: CaseEventBand[] | null;
  subscales: CaseEventSubscale[] | null;
  informantId?: string | null;
  informantRole?: string | null;
}

export type ConfidenceLevel = 'کم' | 'متوسط' | 'زیاد';

export type ExclusionFactorKey =
  | 'id_deficit'
  | 'sensory'
  | 'insufficient_education'
  | 'absenteeism'
  | 'bilingualism'
  | 'psychosocial'
  | 'family_stress'
  | 'sleep';

export interface ExclusionHit {
  key: ExclusionFactorKey;
  titleFa: string;
  strength: 'warn' | 'danger';
  weight: number;
  evidenceFa: string;
}

export interface RankedHypothesis {
  targetKey: string;
  targetTitle: string;
  confidence: ConfidenceLevel;
  score: number;
  evidenceFa: string[];
  missingFa: string[];
  differentialsFa: string[];
  criteriaSummary: { met: number; partial: number; unknown: number; notMet: number };
  exclusionsFa: string[];
  exclusionPenalty: number;
  needsExclusionRuling: boolean;
  atomIds: string[];
  confidenceBasisFa?: string;
  familyFa?: string;
  familyOrder?: number;
}

export interface InferenceOutput {
  batteryVersion: BatteryVersion;
  generatedAt: string;
  criteria: (DsmCriterionStatus & { targetKey: string; textFa: string; group: DsmCriterion['group'] })[];
  ranked: RankedHypothesis[];
  discrepancies: string[];
  nextActions: string[];
  dataCoverage: { seen: string[]; seenTitles: string[] };
  referralFlags: string[];
  anamnesisSignals: ClinicalSignal[];
  convergence: ConvergenceItem[];
  exclusions: ExclusionHit[];
  atoms: EvidenceAtom[];
  runId: string | null;
  agreements: TargetAgreement[];
  conflictFa: string | null;
}

export interface IqScreeningSummary {
  score: number | null;
  verdictLabel: string | null;
  recordedAt: string | null;
  contradictionFa: string | null;
}

export interface PathDecision {
  action: 'confirm' | 'edit' | 'reject' | 'need_info';
  by: string;
  byName: string;
  at: string;
  note: string | null;
}

export interface PathStepState {
  key: string;
  title: string;
  doneAt: string | null;
  hint?: string | null;
}

export const PATHWAY_SESSION_STATUSES = ['planned', 'done', 'skipped'] as const;
export type PathwaySessionStatus = (typeof PATHWAY_SESSION_STATUSES)[number];

export const PATHWAY_ITEM_TYPES = ['exercise', 'homework', 'game', 'instruction', 'event', 'probe', 'family'] as const;
export type PathwayItemType = (typeof PATHWAY_ITEM_TYPES)[number];

export interface PathSessionItem {
  type: PathwayItemType;
  text: string;
  done: boolean;
  linkId: string | null;
}

export interface PathSessionRecord {
  id: string;
  pathwayId: string;
  ord: number;
  title: string;
  plan: string | null;
  criterion: string | null;
  outcome: string | null;
  items: PathSessionItem[];
  status: PathwaySessionStatus;
  doneAt: string | null;
  note: string | null;
  fidelity: SessionFidelity | null;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface SessionFidelity {
  protocol: boolean;
  homework: boolean;
  parent: boolean;
}

export interface PathwayTemplateStep {
  key: string;
  title: string;
  hint?: string | null;
}

export interface PathwayTemplateSession {
  title: string;
  plan: string | null;
  criterion: string | null;
  items: PathSessionItem[];
}

export interface PathwayTemplateSummary {
  key: string;
  title: string;
  description: string | null;
  protocol: string | null;
  targetKey: string | null;
  steps: PathwayTemplateStep[];
  sessions: PathwayTemplateSession[];
  isSystem: boolean;
  active: boolean;
  createdBy: string | null;
}

export const INTERVENTION_PATH_STATUSES = ['suggested', 'reviewed', 'active', 'closed'] as const;
export type InterventionPathStatus = (typeof INTERVENTION_PATH_STATUSES)[number];

export const INTERVENTION_PATH_STATUS_LABELS: Record<InterventionPathStatus, string> = {
  suggested: 'پیشنهاد سامانه',
  reviewed: 'بازبینی‌شده',
  active: 'در مداخله',
  closed: 'بسته‌شده'
};

export interface RecentCardRecord {
  type: PathwayItemType;
  text: string;
  linkId: string | null;
  usageCount: number;
  lastUsedAt: string;
}

export interface InterventionPathRecord {
  id: string;
  studentId: string;
  studentName: string;
  targetKey: string;
  targetTitle: string;
  status: InterventionPathStatus;
  engineHypothesis: RankedHypothesis | null;
  decision: PathDecision | null;
  steps: PathStepState[];
  exerciseIds: string[];
  /* فیلد اختیاری (سازگار رو به جلو) — عنوان فارسی تمرین‌های بانک، هم‌تراز با exerciseIds؛
     تمرین حذف‌شده از بانک با شناسه خام پر می‌شود و مسیرهای بی‌تمرین آرایه خالی می‌گیرند */
  exerciseTitles?: string[];
  templateKey: string | null;
  templateTitle: string | null;
  sessions: PathSessionRecord[];
  probeSummary: PathProbeSummaryBadge | null;
  reassessAt: string | null;
  goal: string | null;
  goalBasis: PathBasisSnapshot | null;
  targetMetric?: string | null;
  targetDirection?: ProbeDirection;
  targetValue?: number | null;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface PathBasisSnapshot {
  targetKey: string;
  rules: { key: string; ifFa: string; thenFa: string; sourceFa: string }[];
}

export interface PathProbeSummaryBadge {
  count: number;
  masteredMetric: string | null;
}

export interface NarrativeProbeTrend {
  count: number;
  metric: string;
  unit: string | null;
  first: number | null;
  last: number | null;
  firstAt: string | null;
  lastAt: string | null;
  improved: boolean | null;
}

export interface NarrativePathBlock {
  id: string;
  targetKey: string;
  targetTitle: string;
  status: InterventionPathStatus;
  createdAt: string;
  engineHypothesis: RankedHypothesis | null;
  decision: PathDecision | null;
  sessionsPlanned: number;
  sessionsDone: number;
  sessionsSkipped: number;
  lastSessionDoneAt: string | null;
  probeTrend: NarrativeProbeTrend | null;
  probeSummary: PathProbeSummaryBadge | null;
  reassessAt: string | null;
}

export interface NarrativeCommitteeBlock {
  id: string;
  topic: string;
  decision: string | null;
  decisionStatus: string;
  meetingTitle: string;
  meetingDate: string;
  meetingStatus: string;
}

export interface ClinicalNarrative {
  student: { id: string; firstName: string; lastName: string };
  committee: NarrativeCommitteeBlock[];
  paths: NarrativePathBlock[];
  storyFrom: string | null;
  storyTo: string | null;
}

export interface PathProbeRecord {
  id: string;
  pathwayId: string;
  sessionId: string | null;
  targetKey: string;
  metric: string;
  value: number;
  unit: string | null;
  takenAt: string;
  takenBy: string;
  note: string | null;
  direction: ProbeDirection;
  source: string | null;
  createdAt: string;
}

export interface PathProbeSeries {
  metric: string;
  unit: string | null;
  count: number;
  firstAt: string | null;
  lastAt: string | null;
  latestValue: number | null;
  slope: number;
  verdict: ProbeVerdict;
  mastery: ProbeMasteryEvaluation;
  monitor: ProbeMonitor;
  points: ProbePointLike[];
  direction?: ProbeDirection;
  limitWarning?: ProbeLimitWarning | null;
  goalLine?: GoalLineSpec | null;
}

export interface PathwayReportPeriod {
  from: string | null;
  to: string | null;
}

export interface PathwayReportPathway {
  id: string;
  studentId: string;
  studentName: string;
  targetKey: string;
  targetTitle: string;
  goal: string | null;
  status: InterventionPathStatus;
  templateTitle: string | null;
  createdAt: string;
  reassessAt: string | null;
}

export interface PathwayReportSummary {
  sessionsTotal: number;
  sessionsDone: number;
  sessionsSkipped: number;
  sessionsPlanned: number;
  outcomeCoverage: number | null;
  cardsTotal: number;
  cardsDone: number;
  cardsDonePct: number | null;
  probeCardsPlanned: number;
  probeCardsDone: number;
  firstOutcome: string | null;
  latestOutcome: string | null;
  doneDateFirst: string | null;
  doneDateLast: string | null;
}

export interface PathwayReportSession {
  ord: number;
  title: string;
  status: PathwaySessionStatus;
  goal: string | null;
  criterion: string | null;
  outcome: string | null;
  doneAt: string | null;
  cards: PathSessionItem[];
  cardsDone: number;
  cardsTotal: number;
}

export interface PathwayReport {
  pathway: PathwayReportPathway;
  period: PathwayReportPeriod;
  summary: PathwayReportSummary;
  sessions: PathwayReportSession[];
  monitoring: PathwayReportMonitoring;
  parent: ReportParentVariant;
  school: ReportSchoolVariant;
  familySummary: string;
}

export interface ReportParentVariant {
  headline: string;
  paragraphs: string[];
  tips: string[];
}

export interface ReportSchoolVariant {
  headline: string;
  performance: string[];
  actions: string[];
}

export interface PathwayReportMonitoring {
  metric: string | null;
  /* عنوان فارسی سنجه از دفترچه game_metrics — سنجه بی‌ثبت null می‌ماند و کلاینت به شناسه خام برمی‌گردد */
  metricTitle: string | null;
  points: number;
  masteryPct: number | null;
  masteryAchieved: boolean | null;
  slopePerSession: number | null;
  trendKey: string | null;
  fourPointKey: string | null;
  decision: string | null;
  decisionLabel: string | null;
  dosePlanned: number;
  doseDone: number;
  doseAdherencePct: number | null;
  fidelityPct: number | null;
  direction: ProbeDirection | null;
  limitKey: ProbeLimitKey | null;
}

export interface ProbeDef {
  toolKey: string;
  valueField: string;
  gradeField: string;
  norm: Record<string, number>;
  fa: string;
}

export interface BatteryDef {
  key: string;
  title: string;
  description?: string;
  category: CaseEventCategory;
  icon: string;
  familyFillable: boolean;
  audience: CaseEventAudience;
  source: string;
  batteryCategory?: string;
  tags: string[];
  fields?: CaseEventField[];
  subscales?: CaseEventSubscale[] | null;
  bands?: CaseEventBand[] | null;
  sameItemsAs?: string;
}
