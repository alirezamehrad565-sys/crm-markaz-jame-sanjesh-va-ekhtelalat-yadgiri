import type { AuthContext } from '@core/shared';
import { tehranDayRange } from '@core/shared';
import type { DbClient } from '@core/db';
import { inParamChunks, inPlaceholders } from '@core/db/in-chunks';
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from '@core/errors';
import type { AuditWriter } from '@core/audit';
import type { Logger } from '@core/logger';
import type { CaseEventAnalysis, CaseEventBand, CaseEventSubscale } from '@domain/case-events';
import { IQ_RESULT_OPTIONS } from '@domain/screening';
import type {
  ClinicalNarrative,
  EvidenceEvent,
  IqScreeningSummary,
  InferenceOutput,
  InterventionPathRecord,
  InterventionPathStatus,
  NarrativeCommitteeBlock,
  NarrativePathBlock,
  NarrativeProbeTrend,
  PathDecision,
  PathProbeRecord,
  PathProbeSeries,
  PathProbeSummaryBadge,
  PathStepState,
  PathwayItemType,
  PathwayReport,
  RankedHypothesis
} from './types';
import { buildPathwayReport } from './report';
import { mintFamilySheetToken } from './family-sheet';
import type { FamilySheetModel, FamilySheetPath } from './family-sheet';
import { evaluateProbeSeries, goalLineOf, GOAL_LINE_WINDOW_WEEKS, masteryOf, normalizeProbeDirection, probeTruncationFlagOf, PROBE_SERIES_WINDOW } from './progress';
import type { ProbeDirection, ProbeTruncationFlag } from './progress';
import type { ChecklistPlan } from './recommender';
import { INTERVENTION_PATH_STATUS_LABELS, PATHWAY_ITEM_TYPES, PATHWAY_SESSION_STATUSES } from './types';
import { BATTERY_VERSION } from './types';
import type {
  PathSessionItem,
  PathSessionRecord,
  PathwaySessionStatus,
  PathwayTemplateSession,
  PathwayTemplateStep,
  PathwayTemplateSummary,
  RecentCardRecord,
  PathBasisSnapshot,
  SessionFidelity
} from './types';
import { runInference, anamnesisSignalsOf } from './infer';
import { treeViewOf, DX_KNOWLEDGE_VERSION } from './dx-tree/index';
import type { DxTreeOutput } from './dx-tree/index';
import { applySpecialistDecisions, dxDecisionKeyOf, DX_HYPOTHESIS_ID_RE } from './dx-tree/decisions';
import type { DxDecisionAction, DxDecisionRecordInput } from './dx-tree/decisions';
import { attachEvidenceOpportunities } from './dx-tree/evidence-map';
import { buildDxOverview, type DxOverviewOutput } from './dx-tree/overview';
import { collectDxOverviewInputs } from './dx-tree/overview-service';
import { WECHSLER_W4_EVENT_KEY } from './wechsler-link';
import { linksOf } from '@domain/evidence-core';
import type { ClinicalSignal } from './signals';
import { formulateCase, ageYearsFromBirthDate, formulationEvidenceFromAtoms } from '@domain/case-formulation';
import type { FormulationEvidence, FormulationResult } from '@domain/case-formulation';
import type { GatesOutput, OtProfile } from '@domain/ot-engine/types';
import { HYPOTHESIS_LOG_EVENT_KEY, hypothesisLogFingerprint, hypothesisLogPayload, hypothesisLogSummary } from './hypothesis-log';
import { basisSuggestionsOf, basisSnapshotForTarget, type BasisSuggestion } from './basis';
import { computeValidationKpis, type ValidationKpis, type ValidationPathInput, type ValidationSessionAgg, type ValidationProbeAgg, type ValidationStudentInput } from './validation';
import { checklistPlanContextOf, recommendChecklistPlan } from './recommender';
import { narrativeOf, narrativeOfHypothesis } from './narrative';
import { ALL_TARGETS_INCLUDING_REHAB, targetOf } from './targets';

export const MAX_ACTIVE_PATHS = 2;
export const DECISION_NOTE_MAX = 500;

export const CLINICAL_DECISION_ACTIONS = ['confirm', 'reject', 'note'] as const;
export type ClinicalDecisionAction = (typeof CLINICAL_DECISION_ACTIONS)[number];
export const CLINICAL_DECISION_KEY_RE = /^(?:target|atom|criterion):[A-Za-z0-9_:\-\.]{1,120}$/;

export interface ClinicalDecisionInput {
  decisionKey: string;
  action: ClinicalDecisionAction;
  noteFa?: string | null;
}

export interface ClinicalDecisionRecord {
  id: string;
  decisionKey: string;
  action: ClinicalDecisionAction;
  noteFa: string | null;
  actorId: string;
  actorName: string | null;
  createdAt: string;
  engineStatus?: string | null;
  knowledgeVersion?: string | null;
}

interface DecisionRow {
  id: string;
  decision_key: string;
  action: string;
  note_fa: string | null;
  created_by: string;
  created_at: string;
  actor_name: string | null;
  engine_status: string | null;
  knowledge_version: string | null;
}

interface AnalysisRunRow {
  id: string;
  student_id: string;
  input_hash: string;
  atom_count: number;
  superseded: number;
  output_json: string | null;
  created_by: string;
  created_at: string;
}

export interface AnalysisRunSummary {
  id: string;
  createdAt: string;
  inputHash: string;
  atomCount: number;
  superseded: boolean;
  createdBy: string;
}

export interface AnalysisRunDetail extends AnalysisRunSummary {
  output: Record<string, unknown> | null;
  atoms: unknown[];
}

interface AtomRow {
  id: string;
  target_key: string | null;
  rule_key: string | null;
  canonical_key: string | null;
  dependency_group_id: string | null;
  event_id: string;
  tool_key: string;
  informant_id: string | null;
  informant_role: string | null;
  polarity: string;
  strength: string;
  diagnostic_allowed: number;
  source: string;
  occurred_at: string;
  item_ids_json: string;
  raw_values_json: string;
  summary_fa: string;
}

function djb2Hash(input: string): string {
  let h = 5381;
  for (let i = 0; i < input.length; i++) h = (((h << 5) + h) + input.charCodeAt(i)) >>> 0;
  return h.toString(16).padStart(8, '0');
}

function fnv1aHash(input: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}

export function analysisInputHashOf(events: EvidenceEvent[], studentAgeMonths: number | null): string {
  const parts = events.map((e) =>
    `${e.eventId}|${e.occurredAt}|${e.status}|${JSON.stringify(e.payload)}|${JSON.stringify(e.analysis)}|${e.informantId ?? ''}`
  );
  parts.sort();
  const material = `${parts.join('\u0001')}\u0002age:${studentAgeMonths ?? ''}`;
  return `${djb2Hash(material)}${fnv1aHash(material)}`;
}

export const IQ_SCORE_NORMAL_MIN = 90;
export const IQ_SCORE_IMPAIRED_MAX = 84;

const faDigits = (n: number): string => String(n).replace(/[0-9]/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]);

export function iqContradictionFaOf(resultOption: number, score: number | null): string | null {
  if (score === null || !Number.isFinite(score)) return null;
  if (resultOption === 1 && score <= IQ_SCORE_IMPAIRED_MAX) {
    return `تناقض: نتیجهٔ ثبت‌شده «گروه عادی» است ولی نمرهٔ آزمون (${faDigits(score)}) در بازهٔ غیرعادی (۸۴ و پایین‌تر) قرار دارد — پیش از استناد، ارزیابی بازبینی شود.`;
  }
  if (resultOption >= 2 && resultOption <= 7 && score >= IQ_SCORE_NORMAL_MIN) {
    const label = IQ_RESULT_OPTIONS.find((o) => o.option === resultOption)?.title ?? '';
    return `تناقض: نتیجهٔ ثبت‌شده «${label}» است ولی نمرهٔ آزمون (${faDigits(score)}) در بازهٔ عادی (۹۰ و بالاتر) قرار دارد — پیش از استناد، ارزیابی بازبینی شود.`;
  }
  return null;
}

interface IqEvalLatestRow {
  result_option: number;
  leiter_score: number | null;
  wechsler_verbal_score: number | null;
  goodenough_score: number | null;
  updated_at: string;
  created_at: string;
}

function iqScreeningSummaryOf(row: IqEvalLatestRow | null | undefined): IqScreeningSummary {
  if (!row) return { score: null, verdictLabel: null, recordedAt: null, contradictionFa: null };
  const score = row.wechsler_verbal_score ?? row.leiter_score ?? row.goodenough_score;
  const pick = (v: number | null): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);
  const verdict = IQ_RESULT_OPTIONS.find((o) => o.option === row.result_option) ?? null;
  return {
    score: pick(score),
    verdictLabel: verdict?.title ?? null,
    recordedAt: row.updated_at ?? row.created_at ?? null,
    contradictionFa: iqContradictionFaOf(row.result_option, pick(score))
  };
}

export const PATHWAY_SESSION_TITLE_MAX = 120;
export const PATHWAY_SESSION_PLAN_MAX = 500;
export const PATHWAY_SESSION_NOTE_MAX = 300;
export const PATHWAY_SESSION_CRITERION_MAX = 300;
export const PATHWAY_SESSION_MAX = 200;
export const PATHWAY_TEMPLATE_SESSIONS_MAX = 100;
export const PATHWAY_SESSION_ITEMS_MAX = 10;
export const PATHWAY_SESSION_ITEM_TEXT_MAX = PATHWAY_SESSION_PLAN_MAX;
export const PATHWAY_TEMPLATE_DESC_MAX = 300;
export const PATHWAY_TEMPLATE_STEP_HINT_MAX = 200;
export const PATHWAY_TEMPLATE_KEY_RE = /^[a-z0-9][a-z0-9-]{3,59}$/;
export const PATHWAY_ITEM_LINK_ID_RE = /^[0-9a-fA-F][0-9a-fA-F-]{7,63}$/;
export const PATHWAY_RECENT_CARDS_MAX = 60;
export const PATHWAY_GOAL_MAX = 300;
export const PATHWAY_EXERCISE_IDS_MAX = 20;
const PATHWAY_TEMPLATE_STEP_MAX = 12;
const PATHWAY_TEMPLATE_PROTOCOLS = ['learning', 'slow_learner', 'mental_ot', 'rehab'] as const;

export interface ClinicalPathCreateInput {
  targetKey?: string | null;
  templateKey?: string | null;
  note?: string | null;
  exerciseIds?: string[] | null;
  goal?: string | null;
}

export interface PathTemplateUpsertInput {
  isUpdate: boolean;
  key: string;
  title?: string | null;
  description?: string | null;
  protocol?: string | null;
  targetKey?: string | null;
  steps?: PathwayTemplateStep[] | null;
  sessions?: PathwayTemplateSession[] | null;
  active?: boolean | null;
}

export interface PathSessionAddInput {
  title: string;
  plan?: string | null;
  criterion?: string | null;
  items?: PathSessionItem[] | null;
}

export interface PathSessionUpdateInput {
  status?: string | null;
  title?: string | null;
  plan?: string | null;
  criterion?: string | null;
  outcome?: string | null;
  note?: string | null;
  items?: PathSessionItem[] | null;
  fidelity?: SessionFidelity | null;
}

export interface CaseAuditCreateInput {
  studentId: string;
  reviewerA: string;
  reviewerB: string;
  targetKey?: string | null;
  agreed: boolean;
  note?: string | null;
}

export interface CaseAuditRecord {
  id: string;
  studentId: string;
  studentName: string;
  reviewerA: string;
  reviewerB: string;
  targetKey: string | null;
  agreed: boolean;
  note: string | null;
  createdBy: string;
  createdAt: string;
}

export const CASE_AUDIT_NOTE_MAX = 300;

interface CaseAuditRow {
  id: string;
  student_id: string;
  reviewer_a: string;
  reviewer_b: string;
  target_key: string | null;
  agreed: number;
  note: string | null;
  created_by: string;
  created_at: string;
}

export const PATH_PROBE_METRIC_MAX = 40;
export const PATH_PROBE_UNIT_MAX = 20;
export const PATH_PROBE_NOTE_MAX = 300;
export const PATH_PROBE_VALUE_MAX = 10000;
export const PATH_PROBES_PER_PATH_MAX = 600;
export const PATH_PROBE_SOURCE_MAX = 120;

export interface PathProbeAddInput {
  metric: string;
  value: number;
  unit?: string | null;
  sessionId?: string | null;
  takenAt?: string | null;
  note?: string | null;
  direction?: string | null;
  source?: string | null;
}

export interface PathProbeUpdateInput {
  value?: number | null;
  unit?: string | null;
  note?: string | null;
  sessionId?: string | null;
}

export interface ClinicalPathDecisionInput {
  action: 'confirm' | 'edit' | 'reject' | 'need_info';
  note?: string | null;
  targetKey?: string | null;
  exerciseIds?: string[] | null;
}

export interface ClinicalEngineDeps {
  db: DbClient;
  audit: AuditWriter;
  logger: Logger;
  now?: () => Date;
  publicBaseUrl?: string | null;
  exerciseIdsExist?: (ids: string[]) => Promise<Set<string>>;
  formulationOt?: {
    gatesOf: (studentId: string, actor: AuthContext) => Promise<GatesOutput>;
    otProfileOf: (studentId: string, actor: AuthContext) => Promise<OtProfile>;
  };
}

interface StudentRow {
  id: string;
  first_name: string;
  last_name: string;
  grade: string | null;
  owner_staff_id: string | null;
}

interface EventJoinRow {
  id: string;
  tool_key: string;
  type_title: string;
  status: string;
  occurred_at: string;
  payload: string | null;
  analysis: string | null;
  type_bands: string | null;
  type_subscales: string | null;
  informant_id: string | null;
  informant_role: string | null;
}

interface PathRow {
  id: string;
  student_id: string;
  student_first: string;
  student_last: string;
  target_key: string;
  status: string;
  engine_hypothesis: string | null;
  decision: string | null;
  steps: string;
  exercise_ids: string;
  template_key: string | null;
  template_title: string | null;
  reassess_at: string | null;
  goal: string | null;
  goal_basis: string | null;
  target_metric: string | null;
  target_direction: string | null;
  target_value: number | null;
  created_by: string;
  created_at: string;
  updated_at: string;
}

interface PathProbeRow {
  id: string;
  pathway_id: string;
  session_id: string | null;
  target_key: string;
  metric: string;
  value: number;
  unit: string | null;
  taken_at: string;
  taken_by: string;
  note: string | null;
  direction: string | null;
  source: string | null;
  created_at: string;
}

interface PathSessionRow {
  id: string;
  pathway_id: string;
  ord: number;
  title: string;
  plan: string | null;
  criterion: string | null;
  outcome: string | null;
  items_json: string;
  status: string;
  done_at: string | null;
  note: string | null;
  fidelity: string | null;
  created_by: string;
  created_at: string;
  updated_at: string;
}

interface TemplateRow {
  key: string;
  title: string;
  description: string | null;
  protocol: string | null;
  target_key: string | null;
  steps: string;
  sessions_json: string | null;
  is_system: number;
  active: number;
  created_by: string | null;
}

function parseJson<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function parseText(v: string | null | undefined, max: number): string | null {
  const t = v?.trim();
  return t ? t.slice(0, max) : null;
}

export function sanitizeSessionItems(raw: unknown): PathSessionItem[] {
  if (!Array.isArray(raw)) return [];
  const out: PathSessionItem[] = [];
  for (const it of raw) {
    const t = (it ?? {}) as { type?: unknown; text?: unknown; done?: unknown; linkId?: unknown };
    if (typeof t.type !== 'string' || !PATHWAY_ITEM_TYPES.includes(t.type as PathwayItemType)) continue;
    const text = typeof t.text === 'string' ? t.text.trim() : '';
    if (!text) continue;
    const linkId = typeof t.linkId === 'string' && PATHWAY_ITEM_LINK_ID_RE.test(t.linkId.trim()) ? t.linkId.trim() : null;
    out.push({
      type: t.type as PathwayItemType,
      text: text.slice(0, PATHWAY_SESSION_ITEM_TEXT_MAX),
      done: t.done === true,
      linkId
    });
    if (out.length >= PATHWAY_SESSION_ITEMS_MAX) break;
  }
  return out;
}

export function sanitizeTemplateSessions(raw: unknown): PathwayTemplateSession[] {
  if (!Array.isArray(raw)) return [];
  const out: PathwayTemplateSession[] = [];
  for (const s of raw) {
    const title = typeof (s as { title?: unknown })?.title === 'string' ? ((s as { title: string }).title.trim()) : '';
    if (!title) continue;
    out.push({
      title: title.slice(0, PATHWAY_SESSION_TITLE_MAX),
      plan: parseText(typeof (s as { plan?: unknown })?.plan === 'string' ? (s as { plan: string }).plan : null, PATHWAY_SESSION_PLAN_MAX),
      criterion: parseText(typeof (s as { criterion?: unknown })?.criterion === 'string' ? (s as { criterion: string }).criterion : null, PATHWAY_SESSION_CRITERION_MAX),
      items: sanitizeSessionItems((s as { items?: unknown })?.items).map((it) => ({ ...it, done: false }))
    });
    if (out.length >= PATHWAY_TEMPLATE_SESSIONS_MAX) break;
  }
  return out;
}

export function sanitizeTemplateSteps(raw: unknown): PathwayTemplateStep[] {
  if (!Array.isArray(raw)) return [];
  const out: PathwayTemplateStep[] = [];
  for (const s of raw) {
    const key = typeof (s as { key?: unknown })?.key === 'string' ? (s as { key: string }).key.trim().slice(0, 80) : '';
    const title = typeof (s as { title?: unknown })?.title === 'string' ? (s as { title: string }).title.trim().slice(0, PATHWAY_SESSION_TITLE_MAX) : '';
    if (!key || !title) continue;
    const hint = typeof (s as { hint?: unknown })?.hint === 'string' && (s as { hint: string }).hint.trim()
      ? (s as { hint: string }).hint.trim().slice(0, PATHWAY_TEMPLATE_STEP_HINT_MAX)
      : undefined;
    out.push(hint ? { key, title, hint } : { key, title });
    if (out.length >= PATHWAY_TEMPLATE_STEP_MAX) break;
  }
  return out;
}

export function createClinicalEngineService(deps: ClinicalEngineDeps) {
  const { db, audit, logger } = deps;
  const exerciseIdsExist = deps.exerciseIdsExist ?? null;
  const formulationOt = deps.formulationOt ?? null;
  const log = logger.child('clinical-engine');
  const now = deps.now ?? (() => new Date());
  const iso = () => now().toISOString();

  async function assertCardLinksExist(items: PathSessionItem[]): Promise<void> {
    if (!exerciseIdsExist) return;
    const ids = [...new Set(items.map((it) => it.linkId).filter((x): x is string => Boolean(x)))];
    if (!ids.length) return;
    const found = await exerciseIdsExist(ids);
    const missing = ids.filter((id) => !found.has(id));
    if (missing.length) {
      throw new ValidationError('یکی از کارت‌های پیوسته به تمرینی حذف‌شده یا ناموجود وصل است — لینک آن کارت را بردارید');
    }
  }

  async function loadStudent(studentId: string): Promise<StudentRow> {
    const row = await db.queryOne<StudentRow>(
      `SELECT id, first_name, last_name, grade, owner_staff_id FROM students WHERE id = ?`,
      [studentId]
    );
    if (!row) throw new NotFoundError('دانش‌آموز');
    return row;
  }

  function studentNameOf(s: Pick<StudentRow, 'first_name' | 'last_name'>): string {
    return `${s.first_name} ${s.last_name}`.trim();
  }

  function assertCanView(student: StudentRow, actor: AuthContext): void {
    if (actor.role === 'manager' || actor.role === 'secretary') return;
    if (actor.role === 'therapist' && student.owner_staff_id === actor.staffId) return;
    throw new ForbiddenError('تفسیر بالینی فقط برای مدیر، منشی یا درمانگرِ مسئول پرونده قابل مشاهده است');
  }

  function assertCanDecide(student: StudentRow, actor: AuthContext): void {
    if (actor.role === 'manager') return;
    if (actor.role === 'therapist' && student.owner_staff_id === actor.staffId) return;
    throw new ForbiddenError('ثبت تصمیم فقط توسط مدیر یا درمانگرِ مسئول پرونده مجاز است');
  }

  async function loadEvidenceEvents(studentId: string): Promise<EvidenceEvent[]> {
    const rows = await db.query<EventJoinRow>(
      `SELECT e.id,
              t.key            AS tool_key,
              t.title          AS type_title,
              e.status,
              e.occurred_at,
              e.payload,
              e.analysis,
              e.informant_id,
              e.informant_role,
              t.bands          AS type_bands,
              t.subscales      AS type_subscales
         FROM case_events e
         JOIN case_event_types t ON t.id = e.event_type_id
        WHERE e.student_id = ?
          AND e.status = 'completed'
          AND e.deleted_at IS NULL
          AND t.key != ? -- لج فرضیه خروجی موتور است، نه شاهد ورودی آن
        ORDER BY e.occurred_at DESC, e.created_at DESC
        LIMIT 200`,
      [studentId, HYPOTHESIS_LOG_EVENT_KEY]
    );
    return rows.map((r) => ({
      eventId: r.id,
      toolKey: r.tool_key,
      typeTitle: r.type_title,
      status: r.status,
      occurredAt: r.occurred_at,
      payload: parseJson<Record<string, { value: string; label: string }> | null>(r.payload, null),
      analysis: parseJson<CaseEventAnalysis | null>(r.analysis, null),
      bands: parseJson<CaseEventBand[] | null>(r.type_bands, null),
      subscales: parseJson<CaseEventSubscale[] | null>(r.type_subscales, null),
      informantId: r.informant_id ?? null,
      informantRole: r.informant_role ?? null
    }));
  }

  async function persistHypothesisLogIfChanged(studentId: string, actor: AuthContext, result: InferenceOutput): Promise<void> {
    try {
      if (actor.role === 'supervisor') return;
      if (!result.ranked.length) return;
      const type = await db.queryOne<{ id: string }>(
        `SELECT id FROM case_event_types WHERE key = ? AND deleted_at IS NULL`,
        [HYPOTHESIS_LOG_EVENT_KEY]
      );
      if (!type) return;
      const last = await db.queryOne<{ payload: string | null }>(
        `SELECT e.payload
           FROM case_events e
           JOIN case_event_types t ON t.id = e.event_type_id
          WHERE e.student_id = ? AND t.key = ? AND e.status = 'completed' AND e.deleted_at IS NULL
          ORDER BY e.occurred_at DESC, e.created_at DESC LIMIT 1`,
        [studentId, HYPOTHESIS_LOG_EVENT_KEY]
      );
      const fingerprint = hypothesisLogFingerprint(result.ranked);
      const lastFingerprint = last?.payload
        ? (parseJson<{ fingerprint?: string } | null>(last.payload, null)?.fingerprint ?? null)
        : null;
      if (lastFingerprint === fingerprint) return;
      const id = crypto.randomUUID();
      const at = now().toISOString();
      await db.execute(
        `INSERT INTO case_events (id, event_type_id, student_id, staff_id, appointment_id, occurred_at,
                                  status, payload, analysis, summary, created_by, created_at, updated_at)
         VALUES (?, ?, ?, ?, NULL, ?, 'completed', ?, NULL, ?, ?, ?, ?)`,
        [id, type.id, studentId, actor.staffId, at, JSON.stringify(hypothesisLogPayload(result.ranked, at)), hypothesisLogSummary(result.ranked), actor.staffId, at, at]
      );
      await audit.log({
        actorId: actor.staffId,
        action: 'clinical_insights.hypothesis_log',
        resourceType: 'student',
        resourceId: studentId,
        changes: { fingerprint: { from: lastFingerprint, to: fingerprint } }
      });
      log.debug('hypothesis log appended', { studentId, fingerprint });
    } catch (err) {
      log.warn('hypothesis log write failed', { studentId, error: String(err) });
    }
  }

  async function persistAnalysisRun(
    studentId: string,
    actor: AuthContext,
    events: EvidenceEvent[],
    studentAgeMonths: number | null,
    result: InferenceOutput
  ): Promise<{ runId: string | null; reused: boolean }> {
    try {
      const inputHash = analysisInputHashOf(events, studentAgeMonths);
      const last = await db.queryOne<AnalysisRunRow>(
        `SELECT id, student_id, input_hash, atom_count, superseded, output_json, created_by, created_at
           FROM case_analysis_runs
          WHERE student_id = ?
          ORDER BY created_at DESC, rowid DESC
          LIMIT 1`,
        [studentId]
      );
      if (last && last.superseded === 0 && last.input_hash === inputHash) {
        return { runId: last.id, reused: true };
      }
      const at = iso();
      const id = `run_${djb2Hash(`${studentId}|${inputHash}`)}${fnv1aHash(at)}`;
      const outputJson = JSON.stringify({
        batteryVersion: result.batteryVersion,
        generatedAt: result.generatedAt,
        ranked: result.ranked,
        atoms: result.atoms,
        agreements: result.agreements,
        conflictFa: result.conflictFa,
        convergence: result.convergence,
        discrepancies: result.discrepancies,
        nextActions: result.nextActions,
        referralFlags: result.referralFlags,
        dataCoverage: result.dataCoverage
      });
      await db.execute(
        `INSERT INTO case_analysis_runs (id, student_id, input_hash, engine_version, output_json, atom_count, superseded, created_by, created_at)
         VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?)`,
        [id, studentId, inputHash, BATTERY_VERSION, outputJson, result.atoms.length, actor.staffId, at]
      );
      for (const atom of result.atoms) {
        await db.execute(
          `INSERT INTO evidence_atoms (id, student_id, run_id, target_key, rule_key, canonical_key, dependency_group_id,
             event_id, tool_key, informant_id, informant_role, polarity, strength, diagnostic_allowed, source,
             occurred_at, item_ids_json, raw_values_json, summary_fa, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [String(atom.id), studentId, id, atom.targetKey ?? null, atom.ruleKey ?? null, atom.canonicalKey ?? null,
            atom.dependencyGroupId ?? null, String(atom.eventId), String(atom.toolKey), atom.informantId ?? null,
            atom.informantRole ?? null, String(atom.polarity), String(atom.strength), atom.diagnosticAllowed ? 1 : 0,
            String(atom.source), String(atom.occurredAt), JSON.stringify(atom.itemIds ?? []),
            typeof atom.rawValuesJson === 'string' && atom.rawValuesJson.length > 0 ? atom.rawValuesJson : '{}',
            String(atom.summaryFa), at]
        );
        for (const link of linksOf(atom)) {
          await db.execute(
            `INSERT OR IGNORE INTO evidence_links (atom_id, run_id, kind, ref_key) VALUES (?, ?, ?, ?)`,
            [String(atom.id), id, String(link.kind), String(link.refKey)]
          );
        }
      }
      await db.execute(
        `UPDATE case_analysis_runs SET superseded = 1 WHERE student_id = ? AND id <> ? AND superseded = 0`,
        [studentId, id]
      );
      await audit.log({
        actorId: actor.staffId,
        action: 'clinical_insights.analysis_run',
        resourceType: 'student',
        resourceId: studentId,
        changes: { runId: { from: null, to: id }, atomCount: { from: null, to: result.atoms.length } }
      });
      log.debug('analysis run persisted', { studentId, runId: id, atoms: result.atoms.length });
      return { runId: id, reused: false };
    } catch (err) {
      log.warn('analysis run persistence failed', { studentId, error: String(err) });
      return { runId: null, reused: false };
    }
  }

  async function listClinicalDecisionsOf(studentId: string): Promise<ClinicalDecisionRecord[]> {
    const rows = await db.query<DecisionRow>(
      `SELECT d.id, d.decision_key, d.action, d.note_fa, d.created_by, d.created_at,
              d.engine_status, d.knowledge_version,
              s.full_name AS actor_name
         FROM clinician_decisions d
         LEFT JOIN staff s ON s.id = d.created_by
        WHERE d.student_id = ?
        ORDER BY d.created_at DESC, d.rowid DESC
        LIMIT 400`,
      [studentId]
    );
    const seen = new Set<string>();
    const out: ClinicalDecisionRecord[] = [];
    for (const r of rows) {
      if (seen.has(r.decision_key)) continue;
      seen.add(r.decision_key);
      out.push({
        id: r.id,
        decisionKey: r.decision_key,
        action: r.action as ClinicalDecisionAction,
        noteFa: r.note_fa,
        actorId: r.created_by,
        actorName: r.actor_name && r.actor_name.length > 0 ? r.actor_name : null,
        createdAt: r.created_at,
        engineStatus: r.engine_status,
        knowledgeVersion: r.knowledge_version
      });
    }
    return out;
  }

  async function addClinicalDecision(studentId: string, input: ClinicalDecisionInput, actor: AuthContext): Promise<ClinicalDecisionRecord> {
    const student = await loadStudent(studentId);
    assertCanDecide(student, actor);
    const decisionKey = (input.decisionKey ?? '').trim();
    if (!CLINICAL_DECISION_KEY_RE.test(decisionKey)) {
      throw new ValidationError('کلید تصمیم نامعتبر است — الگوی مجاز: target:… یا atom:… یا criterion:…');
    }
    if (!CLINICAL_DECISION_ACTIONS.includes(input.action)) {
      throw new ValidationError('اقدام تصمیم باید یکی از confirm/reject/note باشد');
    }
    const noteFa = input.noteFa && input.noteFa.trim() ? input.noteFa.trim().slice(0, DECISION_NOTE_MAX) : null;
    const at = iso();
    const id = `dec_${djb2Hash(`${studentId}|${decisionKey}|${input.action}|${noteFa ?? ''}`)}${fnv1aHash(at)}`;
    await db.execute(
      `INSERT INTO clinician_decisions (id, student_id, decision_key, action, note_fa, created_by, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [id, studentId, decisionKey, input.action, noteFa, actor.staffId, at]
    );
    await audit.log({
      actorId: actor.staffId,
      action: 'clinical.decision_logged',
      resourceType: 'student',
      resourceId: studentId,
      changes: { decisionKey: { from: null, to: decisionKey }, action: { from: null, to: input.action } }
    });
    log.debug('clinical decision logged', { studentId, decisionKey, action: input.action });
    const nameRow = await db.queryOne<{ actor_name: string | null }>(
      `SELECT full_name AS actor_name FROM staff WHERE id = ?`,
      [actor.staffId]
    );
    return { id, decisionKey, action: input.action, noteFa, actorId: actor.staffId, actorName: nameRow?.actor_name || null, createdAt: at };
  }

  async function addDxTreeDecision(studentId: string, input: { hypothesisId: string; action: DxDecisionAction; noteFa: string | null }, actor: AuthContext): Promise<ClinicalDecisionRecord> {
    const student = await loadStudent(studentId);
    assertCanDecide(student, actor);
    const hypothesisId = input.hypothesisId.trim();
    if (!DX_HYPOTHESIS_ID_RE.test(hypothesisId)) {
      throw new ValidationError('شناسهٔ فرضیه نامعتبر است');
    }
    if (!CLINICAL_DECISION_ACTIONS.includes(input.action)) {
      throw new ValidationError('اقدام تصمیم باید یکی از confirm/reject/note باشد');
    }
    const noteFa = input.noteFa && input.noteFa.trim() ? input.noteFa.trim().slice(0, DECISION_NOTE_MAX) : null;
    const [events, studentAgeMonths] = await Promise.all([loadEvidenceEvents(studentId), studentAgeMonthsOf(studentId)]);
    const tree = treeViewOf(events, { now, studentAgeMonths });
    const hypothesis = tree.hypotheses.find((h) => h.nodeId === hypothesisId);
    if (!hypothesis) throw new ValidationError('این فرضیه در درخت فعلی پرونده یافت نشد');
    const decisionKey = dxDecisionKeyOf(hypothesisId);
    const engineStatus = hypothesis.status;
    const at = iso();
    const id = `dec_${djb2Hash(`${studentId}|${decisionKey}|${input.action}|${noteFa ?? ''}`)}${fnv1aHash(at)}`;
    await db.execute(
      `INSERT INTO clinician_decisions (id, student_id, decision_key, action, note_fa, created_by, created_at, engine_status, knowledge_version)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [id, studentId, decisionKey, input.action, noteFa, actor.staffId, at, engineStatus, DX_KNOWLEDGE_VERSION]
    );
    await audit.log({
      actorId: actor.staffId,
      action: 'clinical.decision_logged',
      resourceType: 'student',
      resourceId: studentId,
      changes: { decisionKey: { from: null, to: decisionKey }, action: { from: null, to: input.action } }
    });
    log.debug('dx-tree decision logged', { studentId, decisionKey, action: input.action, engineStatus });
    const nameRow = await db.queryOne<{ actor_name: string | null }>(
      `SELECT full_name AS actor_name FROM staff WHERE id = ?`,
      [actor.staffId]
    );
    return { id, decisionKey, action: input.action, noteFa, actorId: actor.staffId, actorName: nameRow?.actor_name || null, createdAt: at, engineStatus };
  }

  async function listClinicalDecisions(studentId: string, actor: AuthContext): Promise<ClinicalDecisionRecord[]> {
    const student = await loadStudent(studentId);
    assertCanView(student, actor);
    return listClinicalDecisionsOf(studentId);
  }

  async function listAnalysisRuns(studentId: string, actor: AuthContext): Promise<AnalysisRunSummary[]> {
    const student = await loadStudent(studentId);
    assertCanView(student, actor);
    const rows = await db.query<AnalysisRunRow>(
      `SELECT id, student_id, input_hash, atom_count, superseded, output_json, created_by, created_at
         FROM case_analysis_runs
        WHERE student_id = ?
        ORDER BY created_at DESC, rowid DESC
        LIMIT 20`,
      [studentId]
    );
    return rows.map((r) => ({
      id: r.id,
      createdAt: r.created_at,
      inputHash: r.input_hash,
      atomCount: r.atom_count,
      superseded: r.superseded === 1,
      createdBy: r.created_by
    }));
  }

  async function getAnalysisRun(studentId: string, runId: string, actor: AuthContext): Promise<AnalysisRunDetail> {
    const student = await loadStudent(studentId);
    assertCanView(student, actor);
    const row = await db.queryOne<AnalysisRunRow>(
      `SELECT id, student_id, input_hash, atom_count, superseded, output_json, created_by, created_at
         FROM case_analysis_runs WHERE id = ?`,
      [runId]
    );
    if (!row || row.student_id !== studentId) throw new NotFoundError('ران تحلیل');
    let atoms: unknown[] = [];
    const atomRows = await db.query<AtomRow>(
      `SELECT id, target_key, rule_key, canonical_key, dependency_group_id, event_id, tool_key,
              informant_id, informant_role, polarity, strength, diagnostic_allowed, source, occurred_at,
              item_ids_json, raw_values_json, summary_fa
         FROM evidence_atoms WHERE run_id = ? ORDER BY created_at, rowid`,
      [runId]
    );
    atoms = atomRows.map((r) => ({
      id: r.id,
      studentId,
      targetKey: r.target_key,
      ruleKey: r.rule_key,
      canonicalKey: r.canonical_key,
      dependencyGroupId: r.dependency_group_id,
      eventId: r.event_id,
      toolKey: r.tool_key,
      typeTitle: null,
      informantId: r.informant_id,
      informantRole: r.informant_role,
      polarity: r.polarity,
      strength: r.strength,
      diagnosticAllowed: r.diagnostic_allowed === 1,
      weight: null,
      source: r.source,
      occurredAt: r.occurred_at,
      itemIds: parseJson<string[]>(r.item_ids_json, []),
      rawValuesJson: r.raw_values_json,
      summaryFa: r.summary_fa
    }));
    let output: Record<string, unknown> | null = null;
    if (row.output_json) {
      try {
        output = JSON.parse(row.output_json) as Record<string, unknown>;
      } catch {
        output = null;
      }
    }
    if (atoms.length === 0 && Array.isArray(output?.atoms)) atoms = (output?.atoms ?? []) as unknown[];
    return {
      id: row.id,
      createdAt: row.created_at,
      inputHash: row.input_hash,
      atomCount: row.atom_count,
      superseded: row.superseded === 1,
      createdBy: row.created_by,
      output,
      atoms
    };
  }

  async function studentAgeMonthsOf(studentId: string): Promise<number | null> {
    const row = await db.queryOne<{ birth_date: string | null }>(`SELECT birth_date FROM students WHERE id = ?`, [studentId]);
    const years = ageYearsFromBirthDate(row?.birth_date ?? null);
    return years === undefined ? null : years * 12;
  }

  async function getInsights(studentId: string, actor: AuthContext): Promise<Omit<InferenceOutput, 'anamnesisSignals'> & {
    basis: BasisSuggestion[];
    student: { id: string; name: string; grade: string | null };
    narrative: ReturnType<typeof narrativeOf>['text'];
    ranked: (InferenceOutput['ranked'][number] & { narrative: ReturnType<typeof narrativeOfHypothesis> })[];
    anamnesisSignals: ClinicalSignal[] | null;
    iqScreening: IqScreeningSummary;
    decisions: ClinicalDecisionRecord[];
  }> {
    const student = await loadStudent(studentId);
    assertCanView(student, actor);
    const [events, studentAgeMonths, iqRow] = await Promise.all([
      loadEvidenceEvents(studentId),
      studentAgeMonthsOf(studentId),
      db.queryOne<IqEvalLatestRow>(
        `SELECT i.result_option, i.leiter_score, i.wechsler_verbal_score, i.goodenough_score, i.updated_at, i.created_at
           FROM iq_evaluations i
           JOIN screening_entries s ON s.id = i.screening_entry_id
          WHERE s.name = ? AND i.deleted_at IS NULL
          ORDER BY i.updated_at DESC, i.created_at DESC
          LIMIT 1`,
        [studentNameOf(student)]
      ).catch(() => null)
    ]);
    const result = runInference(events, { now, studentAgeMonths });
    const anamSignals = anamnesisSignalsOf(events.find((e) => e.toolKey === 'ce-anamnesis-v3'));
    await persistHypothesisLogIfChanged(studentId, actor, result);
    const run = await persistAnalysisRun(studentId, actor, events, studentAgeMonths, result);
    let decisions: ClinicalDecisionRecord[] = [];
    try {
      decisions = await listClinicalDecisionsOf(studentId);
    } catch {
      decisions = [];
    }
    log.debug('insights computed', { studentId, ranked: result.ranked.length, runId: run.runId });
    const { anamnesisSignals: _engineAnamSignals, ...resultLegacy } = result;
    return {
      ...resultLegacy,
      runId: run.runId,
      ranked: result.ranked.map((h) => ({ ...h, narrative: narrativeOfHypothesis(h) })),
      basis: basisSuggestionsOf(events),
      student: { id: student.id, name: studentNameOf(student), grade: student.grade },
      narrative: narrativeOf(result).text,
      anamnesisSignals: anamSignals.length > 0 ? anamSignals : null,
      iqScreening: iqScreeningSummaryOf(iqRow),
      decisions
    };
  }

  async function getChecklistPlan(studentId: string, actor: AuthContext): Promise<ChecklistPlan> {
    const student = await loadStudent(studentId);
    assertCanView(student, actor);
    const events = await loadEvidenceEvents(studentId);
    const plan = recommendChecklistPlan(checklistPlanContextOf(events));
    log.debug('checklist plan computed', { studentId, planType: plan.planType, items: plan.items.length });
    return plan;
  }

  async function getDxTree(studentId: string, actor: AuthContext): Promise<DxTreeOutput> {
    const student = await loadStudent(studentId);
    assertCanView(student, actor);
    const [events, studentAgeMonths] = await Promise.all([loadEvidenceEvents(studentId), studentAgeMonthsOf(studentId)]);
    const view = treeViewOf(events, { now, studentAgeMonths });
    let decisions: ClinicalDecisionRecord[] = [];
    try {
      decisions = await listClinicalDecisionsOf(studentId);
    } catch {
      decisions = [];
    }
    const records: DxDecisionRecordInput[] = decisions.map((d) => ({ decisionKey: d.decisionKey, action: d.action, noteFa: d.noteFa, actorName: d.actorName, createdAt: d.createdAt, engineStatus: d.engineStatus ?? null }));
    const enriched = applySpecialistDecisions(view, records);
    log.debug('dx-tree view computed', { studentId, hypotheses: enriched.hypotheses.length, screens: enriched.screens.length, warnings: enriched.warnings.length, decisions: records.length });
    return attachEvidenceOpportunities(enriched, events);
  }

  async function getDxOverview(actor: AuthContext): Promise<DxOverviewOutput> {
    if (actor.role !== 'manager') {
      throw new ForbiddenError('نمای تشخیص کلینیک فقط برای مدیر قابل مشاهده است');
    }
    const inputs = await collectDxOverviewInputs({ db, log, now, loadEvidenceEvents, studentNameOf });
    const overview = buildDxOverview(inputs, now);
    log.info('dx overview computed', { studentCount: overview.studentCount, pendingReview: overview.pendingReview.length });
    return overview;
  }

  async function getCaseFormulation(studentId: string, actor: AuthContext): Promise<FormulationResult> {
    const student = await loadStudent(studentId);
    assertCanView(student, actor);
    const events = await loadEvidenceEvents(studentId);
    const [birthRow, wechslerRow] = await Promise.all([
      db.queryOne<{ birth_date: string | null }>(`SELECT birth_date FROM students WHERE id = ?`, [studentId]),
      db.queryOne<{ payload: string | null }>(
        `SELECT e.payload
           FROM case_events e
           JOIN case_event_types t ON t.id = e.event_type_id
          WHERE e.student_id = ? AND t.key = ? AND e.status = 'completed' AND e.deleted_at IS NULL
          ORDER BY e.occurred_at DESC, e.created_at DESC LIMIT 1`,
        [studentId, WECHSLER_W4_EVENT_KEY]
      )
    ]);
    let wechsler: FormulationEvidence['wechsler'] = null;
    const payloadRaw = wechslerRow?.payload ? parseJson<{ engine_output?: { value?: string } | null } | null>(wechslerRow.payload, null) : null;
    const engineRaw = payloadRaw?.engine_output?.value?.trim();
    if (engineRaw) {
      try {
        const parsed = JSON.parse(engineRaw) as { ok?: unknown } | null;
        if (parsed && typeof parsed === 'object' && parsed.ok) wechsler = parsed as FormulationEvidence['wechsler'];
      } catch {}
    }
    const ot = formulationOt ? await formulationOt.otProfileOf(studentId, actor) : null;
    const gates = formulationOt ? await formulationOt.gatesOf(studentId, actor) : null;
    const ageYears = ageYearsFromBirthDate(birthRow?.birth_date ?? null);
    const evidence: FormulationEvidence = {
      events: events as unknown as FormulationEvidence['events'],
      wechsler,
      ot,
      gates,
      child: { id: student.id, ageYears, grade: student.grade }
    };
    const result = formulateCase(evidence, { now });
    const inf = runInference(events, { now, studentAgeMonths: ageYears === undefined ? null : Math.round(ageYears * 12) });
    const evidenceDigest = formulationEvidenceFromAtoms(
      inf.atoms,
      events,
      { targetTitlesFa: Object.fromEntries((result.inferenceRanked ?? []).map((h) => [h.targetKey, h.targetTitle])) }
    );
    log.debug('case formulation computed', { studentId, constructs: result.constructs.length, coverage: result.dataCoverage.percent, digestTargets: evidenceDigest.targets.length });
    return { ...result, evidenceDigest };
  }

  async function homeMonitorFocusOf(studentId: string, actor: AuthContext) {
    const result = await getCaseFormulation(studentId, actor);
    const items = result.constructs
      .filter((c) => c.level === 'قابل‌توجه' || c.level === 'هم‌گرا-بالا')
      .sort((a, b) => b.score - a.score)
      .slice(0, 4)
      .map((c) => ({ key: c.key, titleFa: c.titleFa, level: c.level, score: c.score }));
    return { generatedAt: result.generatedAt, coherence: result.coherence, items };
  }

  function sessionRowToRecord(r: PathSessionRow): PathSessionRecord {
    const status: PathwaySessionStatus = PATHWAY_SESSION_STATUSES.includes(r.status as PathwaySessionStatus)
      ? (r.status as PathwaySessionStatus)
      : 'planned';
    return {
      id: r.id,
      pathwayId: r.pathway_id,
      ord: r.ord,
      title: r.title,
      plan: r.plan,
      criterion: r.criterion ?? null,
      outcome: r.outcome ?? null,
      items: sanitizeSessionItems(parseJson<PathSessionItem[]>(r.items_json ?? '[]', [])),
      status,
      doneAt: r.done_at,
      note: r.note,
      fidelity: parseJson<SessionFidelity | null>(r.fidelity ?? null, null),
      createdBy: r.created_by,
      createdAt: r.created_at,
      updatedAt: r.updated_at
    };
  }

  async function loadPathSessions(pathwayId: string): Promise<PathSessionRecord[]> {
    const rows = await db.query<PathSessionRow>(
      `SELECT * FROM pathway_sessions WHERE pathway_id = ? ORDER BY ord ASC, created_at ASC`,
      [pathwayId]
    );
    return rows.map(sessionRowToRecord);
  }

  async function loadSessionsOfPaths(pathIds: string[]): Promise<Map<string, PathSessionRecord[]>> {
    const map = new Map<string, PathSessionRecord[]>();
    if (pathIds.length === 0) return map;
    const rows: PathSessionRow[] = [];
    for (const chunk of inParamChunks(pathIds)) {
      rows.push(...await db.query<PathSessionRow>(
        `SELECT * FROM pathway_sessions
        WHERE pathway_id IN (${inPlaceholders(chunk.length)})
        ORDER BY ord ASC, created_at ASC`,
        chunk
      ));
    }
    for (const r of rows) {
      const list = map.get(r.pathway_id);
      const rec = sessionRowToRecord(r);
      if (list) list.push(rec);
      else map.set(r.pathway_id, [rec]);
    }
    return map;
  }

  /* تمرین‌های تجویز روی مسیر — اعتبارسنجی وجود شناسه در بانک تمرین و عنوان فارسی برای نمایش.
     نخستین شناسه ناشناخته ۴۰۰ فارسی می‌گیرد؛ تمرین حذف‌شده (deleted_at) هم ناشناخته شمرده می‌شود. */
  async function exerciseTitlesOf(ids: string[]): Promise<Map<string, string>> {
    const out = new Map<string, string>();
    const clean = [...new Set(ids.filter((x) => typeof x === 'string' && x.length > 0))];
    if (clean.length === 0) return out;
    for (const chunk of inParamChunks(clean)) {
      const rows = await db.query<{ id: string; title: string }>(
        `SELECT id, title FROM exercises WHERE id IN (${inPlaceholders(chunk.length)}) AND deleted_at IS NULL`,
        chunk
      );
      for (const r of rows) out.set(r.id, r.title);
    }
    return out;
  }

  async function sanitizePathwayExerciseIds(rawIds: string[] | null | undefined): Promise<string[]> {
    const ids = (rawIds ?? []).filter((x) => typeof x === 'string' && x.length > 0).slice(0, PATHWAY_EXERCISE_IDS_MAX);
    const titles = await exerciseTitlesOf(ids);
    const firstUnknown = ids.find((id) => !titles.has(id));
    if (firstUnknown) {
      throw new ValidationError(`تمرین با شناسه «${firstUnknown}» در بانک تمرین یافت نشد — تمرین‌های مسیر را از بانک تمرین انتخاب کنید`);
    }
    return ids;
  }

  /* عنوان فارسی سنجه‌های پراپ از دفترچه game_metrics — سنجه بی‌ثبت در دفترچه عنوانی ندارد
     و لایه گزارش به شناسه خام برمی‌گردد (fallback قراردادی). */
  async function metricTitlesOf(ids: string[]): Promise<Map<string, string>> {
    const out = new Map<string, string>();
    const clean = [...new Set(ids.filter((x) => typeof x === 'string' && x.length > 0))];
    if (clean.length === 0) return out;
    for (const chunk of inParamChunks(clean)) {
      const rows = await db.query<{ id: string; title_fa: string }>(
        `SELECT id, title_fa FROM game_metrics WHERE id IN (${inPlaceholders(chunk.length)})`,
        chunk
      );
      for (const r of rows) out.set(r.id, r.title_fa);
    }
    return out;
  }

  function pathRowToRecord(r: PathRow, sessions: PathSessionRecord[] = [], probeSummary: PathProbeSummaryBadge | null = null, exerciseTitleMap: Map<string, string> | null = null): InterventionPathRecord {
    const exerciseIds = parseJson<string[]>(r.exercise_ids, []);
    const rec: InterventionPathRecord = {
      id: r.id,
      studentId: r.student_id,
      studentName: `${r.student_first} ${r.student_last}`.trim(),
      targetKey: r.target_key,
      targetTitle: targetOf(r.target_key)?.title ?? r.target_key,
      status: r.status as InterventionPathStatus,
      engineHypothesis: parseJson<RankedHypothesis | null>(r.engine_hypothesis, null),
      decision: parseJson<PathDecision | null>(r.decision, null),
      steps: parseJson<PathStepState[]>(r.steps, []),
      exerciseIds,
      templateKey: r.template_key ?? null,
      templateTitle: r.template_title ?? null,
      sessions,
      probeSummary,
      reassessAt: r.reassess_at,
      goal: r.goal ?? null,
      goalBasis: parseJson<PathBasisSnapshot | null>(r.goal_basis, null),
      targetMetric: r.target_metric ?? null,
      targetDirection: normalizeProbeDirection(r.target_direction),
      targetValue: r.target_value ?? null,
      createdBy: r.created_by,
      createdAt: r.created_at,
      updatedAt: r.updated_at
    };
    /* فیلد اختیاری هم‌تراز با exerciseIds — تمرین حذف‌شده از بانک با شناسه خام برچسب می‌خورد */
    if (exerciseTitleMap) rec.exerciseTitles = exerciseIds.map((id) => exerciseTitleMap.get(id) ?? id);
    return rec;
  }

  async function loadPathRow(pathId: string): Promise<PathRow> {
    const row = await db.queryOne<PathRow>(
      `SELECT p.*, s.first_name AS student_first, s.last_name AS student_last
         FROM intervention_paths p
         JOIN students s ON s.id = p.student_id
        WHERE p.id = ? AND p.deleted_at IS NULL`,
      [pathId]
    );
    if (!row) throw new NotFoundError('مسیر مداخله');
    return row;
  }

  async function loadProbeSummariesOfPaths(pathIds: string[]): Promise<Map<string, PathProbeSummaryBadge & ProbeTruncationFlag>> {
    const map = new Map<string, PathProbeSummaryBadge & ProbeTruncationFlag>();
    if (pathIds.length === 0) return map;
    const rows: { pathway_id: string; metric: string; value: number; taken_at: string }[] = [];
    let truncated = false;
    for (const chunk of inParamChunks(pathIds)) {
      const chunkRows = await db.query<{ pathway_id: string; metric: string; value: number; taken_at: string }>(
        `SELECT pathway_id, metric, value, taken_at FROM pathway_probes
        WHERE pathway_id IN (${inPlaceholders(chunk.length)})
        ORDER BY taken_at DESC
        LIMIT ${PROBE_SERIES_WINDOW + 1}`,
        chunk
      );
      truncated = truncated || chunkRows.length > PROBE_SERIES_WINDOW;
      rows.push(...chunkRows.slice(0, PROBE_SERIES_WINDOW));
    }
    rows.sort((a, b) => (a.taken_at < b.taken_at ? 1 : a.taken_at > b.taken_at ? -1 : 0));
    truncated = truncated || rows.length > PROBE_SERIES_WINDOW;
    rows.length = Math.min(rows.length, PROBE_SERIES_WINDOW);
    type MetricSeries = { points: { value: number; takenAt: string }[]; lastAt: string };
    const byPathMetric = new Map<string, Map<string, MetricSeries>>();
    const counts = new Map<string, number>();
    for (const r of rows) {
      counts.set(r.pathway_id, (counts.get(r.pathway_id) ?? 0) + 1);
      let metrics = byPathMetric.get(r.pathway_id);
      if (!metrics) {
        metrics = new Map();
        byPathMetric.set(r.pathway_id, metrics);
      }
      const s = metrics.get(r.metric) ?? { points: [], lastAt: r.taken_at };
      s.points.push({ value: r.value, takenAt: r.taken_at });
      s.lastAt = r.taken_at;
      metrics.set(r.metric, s);
    }
    for (const [pathId, metrics] of byPathMetric) {
      let masteredMetric: string | null = null;
      let masteredAt = '';
      for (const [metric, s] of metrics) {
        const asc = [...s.points].reverse();
        if (masteryOf(asc).achieved && s.lastAt > masteredAt) {
          masteredMetric = metric;
          masteredAt = s.lastAt;
        }
      }
      map.set(pathId, { count: counts.get(pathId) ?? 0, masteredMetric, ...probeTruncationFlagOf(truncated) });
    }
    return map;
  }

  async function listPaths(studentId: string, actor: AuthContext): Promise<InterventionPathRecord[]> {
    const student = await loadStudent(studentId);
    assertCanView(student, actor);
    const rows = await db.query<PathRow>(
      `SELECT p.*, s.first_name AS student_first, s.last_name AS student_last
         FROM intervention_paths p
         JOIN students s ON s.id = p.student_id
        WHERE p.student_id = ? AND p.deleted_at IS NULL
        ORDER BY p.created_at DESC`,
      [studentId]
    );
    const sessionsByPath = await loadSessionsOfPaths(rows.map((r) => r.id));
    const probesByPath = await loadProbeSummariesOfPaths(rows.map((r) => r.id));
    const exerciseTitleMap = await exerciseTitlesOf(rows.flatMap((r) => parseJson<string[]>(r.exercise_ids, [])));
    return rows.map((r) => pathRowToRecord(r, sessionsByPath.get(r.id) ?? [], probesByPath.get(r.id) ?? null, exerciseTitleMap));
  }

  async function createPath(
    studentId: string,
    input: ClinicalPathCreateInput,
    actor: AuthContext
  ): Promise<InterventionPathRecord> {
    const student = await loadStudent(studentId);
    assertCanDecide(student, actor);

    let targetKey = input.targetKey?.trim() ?? null;
    let templateKey: string | null = null;
    let templateTitle: string | null = null;
    let steps: PathStepState[];
    let tplSessions: PathwayTemplateSession[] = [];
    if (input.templateKey) {
      const tpl = await db.queryOne<TemplateRow>(
        `SELECT * FROM pathway_templates WHERE key = ? AND active = 1`,
        [input.templateKey]
      );
      if (!tpl) throw new ValidationError('قالب مسیر یافت نشد یا غیرفعال است');
      targetKey = targetKey ?? tpl.target_key;
      templateKey = tpl.key;
      templateTitle = tpl.title;
      const tplSteps = parseJson<PathwayTemplateStep[]>(tpl.steps, []);
      steps = tplSteps.map((s) => ({ key: s.key, title: s.title, hint: s.hint, doneAt: null }));
      tplSessions = sanitizeTemplateSessions(parseJson<PathwayTemplateSession[] | null>(tpl.sessions_json ?? null, []));
    } else {
      steps = [];
    }
    if (!targetKey) throw new ValidationError('هدف انتخابی لازم است — این قالب هدف پیش‌فرض ندارد');
    const target = targetOf(targetKey);
    if (!target) throw new ValidationError('هدف انتخابی در فهرست شناخته‌شده سامانه نیست');

    const [events, studentAgeMonths] = await Promise.all([loadEvidenceEvents(studentId), studentAgeMonthsOf(studentId)]);
    const result = runInference(events, { now, studentAgeMonths });
    const hypothesis = result.ranked.find((h) => h.targetKey === targetKey) ?? null;
    const goalBasis = basisSnapshotForTarget(events, targetKey);
    const goal = input.goal?.trim() ? input.goal.trim().slice(0, PATHWAY_GOAL_MAX) : null;

    const id = crypto.randomUUID();
    if (steps.length === 0) {
      steps = target.path.map((s) => ({ key: s.key, title: s.title, doneAt: null }));
    }
    const exerciseIds = await sanitizePathwayExerciseIds(input.exerciseIds);

    await db.execute(
      `INSERT INTO intervention_paths (id, student_id, target_key, status, engine_hypothesis, steps, exercise_ids, template_key, template_title, goal, goal_basis, created_by, created_at, updated_at)
       VALUES (?, ?, ?, 'suggested', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [id, studentId, targetKey, hypothesis ? JSON.stringify(hypothesis) : null, JSON.stringify(steps), JSON.stringify(exerciseIds), templateKey, templateTitle, goal, goalBasis ? JSON.stringify(goalBasis) : null, actor.staffId, iso(), iso()]
    );
    await audit.log({
      actorId: actor.staffId,
      action: 'clinical_path.create',
      resourceType: 'intervention_path',
      resourceId: id,
      changes: {
        target_key: { from: null, to: targetKey },
        ...(templateKey ? { template_key: { from: null, to: templateKey } } : {})
      }
    });
    for (const [i, ts] of tplSessions.entries()) {
      if (i >= PATHWAY_SESSION_MAX) break;
      await db.execute(
        `INSERT INTO pathway_sessions (id, pathway_id, ord, title, plan, criterion, items_json, status, created_by, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, 'planned', ?, ?, ?)`,
        [crypto.randomUUID(), id, i + 1, ts.title, ts.plan, ts.criterion, JSON.stringify(ts.items), actor.staffId, iso(), iso()]
      );
    }
    log.info('path created', { studentId, targetKey, template: templateKey, engine: hypothesis !== null, goal: Boolean(goal), sessionsSeeded: tplSessions.length });
    const createdRow = await loadPathRow(id);
    return pathRowToRecord(createdRow, await loadPathSessions(id), null, await exerciseTitlesOf(exerciseIds));
  }

  async function decidePath(
    pathId: string,
    input: ClinicalPathDecisionInput,
    actor: AuthContext
  ): Promise<InterventionPathRecord> {
    const row = await loadPathRow(pathId);
    const student = await loadStudent(row.student_id);
    assertCanDecide(student, actor);

    const status = row.status as InterventionPathStatus;
    if (status === 'active' || status === 'closed') {
      throw new ConflictError(`این مسیر در وضعیت «${INTERVENTION_PATH_STATUS_LABELS[status]}» است و تصمیم جدید نمی‌پذیرد`);
    }

    const note = input.note?.trim() ? input.note.trim().slice(0, DECISION_NOTE_MAX) : null;
    if (input.action === 'reject' && !note) {
      throw new ValidationError('رد فرضیه بدون یادداشت مجاز نیست — دلیل رد برای بهبود جمع‌بندی‌های بعدی لازم است');
    }

    let newStatus: InterventionPathStatus;
    let targetKey = row.target_key;
    let exerciseIds = parseJson<string[]>(row.exercise_ids, []);
    const changes: Record<string, { from: unknown; to: unknown }> = {};

    switch (input.action) {
      case 'confirm':
        newStatus = 'active';
        if (input.exerciseIds) {
          const ids = await sanitizePathwayExerciseIds(input.exerciseIds);
          exerciseIds = ids;
          changes.exercise_ids = { from: parseJson<string[]>(row.exercise_ids, []), to: ids };
        }
        break;
      case 'edit':
        newStatus = 'reviewed';
        if (!input.targetKey) throw new ValidationError('اصلاح فرضیه بدون هدف جدید مجاز نیست');
        if (!targetOf(input.targetKey)) throw new ValidationError('هدف جدید در فهرست شناخته‌شده سامانه نیست');
        changes.target_key = { from: row.target_key, to: input.targetKey };
        targetKey = input.targetKey;
        break;
      case 'reject':
        newStatus = 'closed';
        break;
      case 'need_info':
        newStatus = 'reviewed';
        break;
    }
    changes.status = { from: status, to: newStatus };

    const decision: PathDecision = {
      action: input.action,
      by: actor.staffId,
      byName: actor.displayName,
      at: iso(),
      note
    };

    const REASSESS_WINDOW_DAYS = 35;
    const reassessAt = newStatus === 'active'
      ? new Date(Date.now() + REASSESS_WINDOW_DAYS * 86400000).toISOString()
      : (row.reassess_at ?? null);
    if (newStatus === 'active') {
      changes.reassess_at = { from: row.reassess_at ?? null, to: reassessAt };
    }

    // یافتهٔ دور ۷ — گارد رقابتی اتمیک، الگوی runGuardedUpdate فینانس: شرط وضعیت
    // (AND status IN ('suggested','reviewed')) و شرط سقف مسیر فعال هر دو داخل همان UPDATE مشروط
    // می‌نشینند و meta.changes از همان دستهٔ اتمیک db.batch خوانده می‌شود — صفر بودنش یعنی وضعیت یا
    // سقف بین خواندن و نوشتن دست‌خورده و باید ۴۰۹ برگردد، نه موفقِ جعلی. رخداد audit هم در همان دسته است.
    const capClause = newStatus === 'active'
      ? ` AND (SELECT COUNT(*) FROM intervention_paths
               WHERE student_id = ? AND status = 'active' AND deleted_at IS NULL AND id != ?) < ?`
      : '';
    const capParams: unknown[] = newStatus === 'active' ? [row.student_id, pathId, MAX_ACTIVE_PATHS] : [];
    const stmts: ReturnType<DbClient['prepare']>[] = [
      db.prepare(
        `UPDATE intervention_paths
            SET status = ?, target_key = ?, decision = ?, steps = ?, exercise_ids = ?, reassess_at = ?, updated_at = ?
          WHERE id = ? AND status IN ('suggested', 'reviewed')${capClause}`,
        [newStatus, targetKey, JSON.stringify(decision), row.steps, JSON.stringify(exerciseIds), reassessAt, iso(), pathId, ...capParams]
      )
    ];
    const collector = {
      execute: (sql: string, params: unknown[] = []) => {
        stmts.push(db.prepare(sql, params));
        return Promise.resolve({ success: true, meta: {} });
      }
    } as unknown as DbClient;
    await audit.logInTransaction(collector, {
      actorId: actor.staffId,
      action: 'clinical_path.decision',
      resourceType: 'intervention_path',
      resourceId: pathId,
      changes
    });
    const batchResults = await db.batch(stmts);
    const decisionChanges = Number((batchResults[0]?.meta as { changes?: unknown } | undefined)?.changes ?? 0);
    if (decisionChanges === 0) {
      const fresh = await db.queryOne<{ status: string }>(`SELECT status FROM intervention_paths WHERE id = ?`, [pathId]);
      const freshStatus = (fresh?.status ?? status) as InterventionPathStatus;
      const statusOpen = freshStatus === 'suggested' || freshStatus === 'reviewed';
      throw new ConflictError(
        statusOpen
          ? `حداکثر ${MAX_ACTIVE_PATHS} مسیر فعال هم‌زمان مجاز است — یکی را ببندید`
          : `این مسیر در وضعیت «${INTERVENTION_PATH_STATUS_LABELS[freshStatus] ?? freshStatus}» است و تصمیم جدید نمی‌پذیرد`
      );
    }

    log.info('path decision', { pathId, action: input.action, status: newStatus });
    const decidedRow = await loadPathRow(pathId);
    return pathRowToRecord(decidedRow, [], null, await exerciseTitlesOf(parseJson<string[]>(decidedRow.exercise_ids, [])));
  }

  async function toggleStep(pathId: string, stepKey: string, actor: AuthContext): Promise<InterventionPathRecord> {
    const row = await loadPathRow(pathId);
    const student = await loadStudent(row.student_id);
    assertCanDecide(student, actor);

    const status = row.status as InterventionPathStatus;
    if (status !== 'active') {
      throw new ConflictError(`علامت‌زدن گام فقط برای مسیر فعال مجاز است — این مسیر «${INTERVENTION_PATH_STATUS_LABELS[status]}» است`);
    }

    const steps = parseJson<PathStepState[]>(row.steps, []);
    const step = steps.find((s) => s.key === stepKey);
    if (!step) throw new NotFoundError('گام مسیر');
    step.doneAt = step.doneAt ? null : iso();

    await db.transaction(async (tx) => {
      await tx.execute(
        `UPDATE intervention_paths SET steps = ?, updated_at = ? WHERE id = ?`,
        [JSON.stringify(steps), iso(), pathId]
      );
      await audit.logInTransaction(tx, {
        actorId: actor.staffId,
        action: 'clinical_path.step_toggle',
        resourceType: 'intervention_path',
        resourceId: pathId,
        changes: { step_key: { from: !step.doneAt, to: Boolean(step.doneAt) } }
      });
    });
    log.info('path step toggled', { pathId, stepKey, done: Boolean(step.doneAt) });
    return pathRowToRecord(await loadPathRow(pathId));
  }

  async function getPath(pathId: string, actor: AuthContext): Promise<InterventionPathRecord> {
    const row = await loadPathRow(pathId);
    const student = await loadStudent(row.student_id);
    assertCanView(student, actor);
    return pathRowToRecord(row);
  }

  async function listTargets(): Promise<{ key: string; title: string; group: string }[]> {
    return ALL_TARGETS_INCLUDING_REHAB.map((t) => ({ key: t.key, title: t.title, group: t.group }));
  }

  function templateRowToSummary(r: TemplateRow): PathwayTemplateSummary {
    return {
      key: r.key,
      title: r.title,
      description: r.description,
      protocol: r.protocol,
      targetKey: r.target_key,
      steps: parseJson<PathwayTemplateStep[]>(r.steps, []),
      sessions: sanitizeTemplateSessions(parseJson<PathwayTemplateSession[] | null>(r.sessions_json ?? null, [])),
      isSystem: r.is_system === 1,
      active: r.active === 1,
      createdBy: r.created_by ?? null
    };
  }

  async function listPathTemplates(): Promise<PathwayTemplateSummary[]> {
    const rows = await db.query<TemplateRow>(
      `SELECT * FROM pathway_templates WHERE active = 1 ORDER BY is_system DESC, created_at ASC`
    );
    return rows.map(templateRowToSummary);
  }

  async function upsertPathTemplate(input: PathTemplateUpsertInput, actor: AuthContext): Promise<PathwayTemplateSummary> {
    const key = input.key.trim();
    if (!PATHWAY_TEMPLATE_KEY_RE.test(key)) {
      throw new ValidationError('کلید قالب باید ۴ تا ۶۰ نویسه لاتین کوچک، رقم یا خط تیره باشد');
    }
    const existing = await db.queryOne<TemplateRow>(
      `SELECT * FROM pathway_templates WHERE key = ?`,
      [key]
    );
    if (input.isUpdate && !existing) throw new NotFoundError('قالب مسیر');
    if (!input.isUpdate && existing) throw new ConflictError('کلید قالب تکراری است');
    if (input.isUpdate && existing?.is_system === 1 && actor.role !== 'manager') {
      throw new ForbiddenError('قالب سیستمی فقط توسط مدیر ویرایش یا غیرفعال می‌شود');
    }

    const title = input.title !== undefined
      ? (input.title?.trim() ? input.title.trim().slice(0, PATHWAY_SESSION_TITLE_MAX) : '')
      : existing?.title ?? '';
    if (!title) throw new ValidationError('عنوان قالب لازم است');
    const description = input.description !== undefined ? parseText(input.description, PATHWAY_TEMPLATE_DESC_MAX) : existing?.description ?? null;
    const protocol = input.protocol !== undefined
      ? (input.protocol && (PATHWAY_TEMPLATE_PROTOCOLS as readonly string[]).includes(input.protocol) ? input.protocol : null)
      : existing?.protocol ?? null;
    const targetKey = input.targetKey !== undefined ? parseText(input.targetKey, 40) : existing?.target_key ?? null;
    if (targetKey && !targetOf(targetKey)) {
      throw new ValidationError('هدف پیش‌فرض در فهرست شناخته‌شده سامانه نیست');
    }
    const steps = input.steps !== undefined ? sanitizeTemplateSteps(input.steps) : parseJson<PathwayTemplateStep[]>(existing?.steps ?? '[]', []);
    const sessions = input.sessions !== undefined
      ? sanitizeTemplateSessions(input.sessions)
      : sanitizeTemplateSessions(parseJson<PathwayTemplateSession[] | null>(existing?.sessions_json ?? null, []));
    await assertCardLinksExist(sessions.flatMap((s) => s.items));
    const active = input.active !== undefined ? (input.active ? 1 : 0) : existing?.active ?? 1;

    if (existing) {
      await db.execute(
        `UPDATE pathway_templates
            SET title = ?, description = ?, protocol = ?, target_key = ?, steps = ?, sessions_json = ?, active = ?, updated_at = ?
          WHERE key = ?`,
        [title, description, protocol, targetKey, JSON.stringify(steps), sessions.length ? JSON.stringify(sessions) : null, active, iso(), key]
      );
      await audit.log({
        actorId: actor.staffId,
        action: 'pathway_template.update',
        resourceType: 'pathway_template',
        resourceId: key,
        changes: {
          sessions_count: { from: null, to: sessions.length },
          active: { from: existing.active === 1, to: active === 1 }
        }
      });
      log.info('pathway template updated', { key, sessions: sessions.length });
    } else {
      await db.execute(
        `INSERT INTO pathway_templates (id, key, title, description, protocol, target_key, steps, sessions_json, is_system, active, created_by, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, 1, ?, ?, ?)`,
        [crypto.randomUUID(), key, title, description, protocol, targetKey, JSON.stringify(steps), sessions.length ? JSON.stringify(sessions) : null, actor.staffId, iso(), iso()]
      );
      await audit.log({
        actorId: actor.staffId,
        action: 'pathway_template.create',
        resourceType: 'pathway_template',
        resourceId: key,
        changes: { sessions_count: { from: null, to: sessions.length } }
      });
      log.info('pathway template created', { key, sessions: sessions.length });
    }
    const row = await db.queryOne<TemplateRow>(`SELECT * FROM pathway_templates WHERE key = ?`, [key]);
    return templateRowToSummary(row as TemplateRow);
  }

  async function listPathSessions(pathId: string, actor: AuthContext): Promise<PathSessionRecord[]> {
    const row = await loadPathRow(pathId);
    const student = await loadStudent(row.student_id);
    assertCanView(student, actor);
    return loadPathSessions(pathId);
  }

  async function addPathSession(pathId: string, input: PathSessionAddInput, actor: AuthContext): Promise<PathSessionRecord> {
    const row = await loadPathRow(pathId);
    const student = await loadStudent(row.student_id);
    assertCanDecide(student, actor);
    if (row.status === 'closed') {
      throw new ConflictError('مسیر بسته‌شده جلسه جدید نمی‌پذیرد');
    }
    const count = await db.queryOne<{ n: number }>(
      `SELECT COUNT(*) AS n FROM pathway_sessions WHERE pathway_id = ?`,
      [pathId]
    );
    if ((count?.n ?? 0) >= PATHWAY_SESSION_MAX) {
      throw new ConflictError(`حداکثر ${PATHWAY_SESSION_MAX} جلسه برای یک مسیر مجاز است`);
    }
    const ord = (count?.n ?? 0) + 1;
    const id = crypto.randomUUID();
    const title = input.title.trim().slice(0, PATHWAY_SESSION_TITLE_MAX);
    const plan = parseText(input.plan, PATHWAY_SESSION_PLAN_MAX);
    const criterion = parseText(input.criterion, PATHWAY_SESSION_CRITERION_MAX);
    const items = sanitizeSessionItems(input.items);
    await assertCardLinksExist(items);
    await db.execute(
      `INSERT INTO pathway_sessions (id, pathway_id, ord, title, plan, criterion, items_json, status, created_by, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'planned', ?, ?, ?)`,
      [id, pathId, ord, title, plan, criterion, JSON.stringify(items), actor.staffId, iso(), iso()]
    );
    await audit.log({
      actorId: actor.staffId,
      action: 'clinical_path.session_add',
      resourceType: 'intervention_path',
      resourceId: pathId,
      changes: { session_ord: { from: null, to: ord } }
    });
    log.info('path session added', { pathId, ord });
    const created = await db.queryOne<PathSessionRow>(`SELECT * FROM pathway_sessions WHERE id = ?`, [id]);
    return sessionRowToRecord(created as PathSessionRow);
  }

  async function updatePathSession(pathId: string, sessionId: string, input: PathSessionUpdateInput, actor: AuthContext): Promise<PathSessionRecord> {
    const row = await loadPathRow(pathId);
    const student = await loadStudent(row.student_id);
    assertCanDecide(student, actor);
    if (row.status === 'closed') {
      throw new ConflictError('مسیر بسته‌شده ویرایش جلسه نمی‌پذیرد');
    }
    const session = await db.queryOne<PathSessionRow>(
      `SELECT * FROM pathway_sessions WHERE id = ? AND pathway_id = ?`,
      [sessionId, pathId]
    );
    if (!session) throw new NotFoundError('جلسه برنامه');

    const nextTitle = input.title !== undefined && input.title !== null
      ? (input.title.trim() ? input.title.trim().slice(0, PATHWAY_SESSION_TITLE_MAX) : session.title)
      : session.title;
    const nextPlan = input.plan !== undefined ? parseText(input.plan, PATHWAY_SESSION_PLAN_MAX) : session.plan;
    const nextCriterion = input.criterion !== undefined ? parseText(input.criterion, PATHWAY_SESSION_CRITERION_MAX) : session.criterion ?? null;
    const nextOutcome = input.outcome !== undefined ? parseText(input.outcome, PATHWAY_SESSION_CRITERION_MAX) : session.outcome ?? null;
    const nextNote = input.note !== undefined ? parseText(input.note, PATHWAY_SESSION_NOTE_MAX) : session.note;
    const nextItems = input.items !== undefined ? sanitizeSessionItems(input.items) : sanitizeSessionItems(parseJson<PathSessionItem[]>(session.items_json ?? '[]', []));
    if (input.items !== undefined) {
      await assertCardLinksExist(nextItems);
    }
    let nextFidelity: SessionFidelity | null;
    if (input.fidelity !== undefined) {
      nextFidelity = input.fidelity
        ? { protocol: Boolean(input.fidelity.protocol), homework: Boolean(input.fidelity.homework), parent: Boolean(input.fidelity.parent) }
        : null;
    } else {
      nextFidelity = parseJson<SessionFidelity | null>(session.fidelity ?? null, null);
    }
    let nextStatus = session.status;
    let nextDoneAt = session.done_at;
    if (input.status && input.status !== session.status) {
      nextStatus = input.status;
      nextDoneAt = input.status === 'done' ? iso() : null;
    }
    await db.execute(
      `UPDATE pathway_sessions SET title = ?, plan = ?, criterion = ?, outcome = ?, items_json = ?, status = ?, done_at = ?, note = ?, fidelity = ?, updated_at = ? WHERE id = ?`,
      [nextTitle, nextPlan, nextCriterion, nextOutcome, JSON.stringify(nextItems), nextStatus, nextDoneAt, nextNote, nextFidelity ? JSON.stringify(nextFidelity) : null, iso(), sessionId]
    );
    await audit.log({
      actorId: actor.staffId,
      action: 'clinical_path.session_update',
      resourceType: 'intervention_path',
      resourceId: pathId,
      changes: {
        session_id: { from: null, to: sessionId },
        ...(input.status && input.status !== session.status ? { status: { from: session.status, to: nextStatus } } : {})
      }
    });
    const updated = await db.queryOne<PathSessionRow>(`SELECT * FROM pathway_sessions WHERE id = ?`, [sessionId]);
    return sessionRowToRecord(updated as PathSessionRow);
  }

  async function deletePathSession(pathId: string, sessionId: string, actor: AuthContext): Promise<void> {
    const row = await loadPathRow(pathId);
    const student = await loadStudent(row.student_id);
    assertCanDecide(student, actor);
    if (row.status === 'closed') {
      throw new ConflictError('مسیر بسته‌شده حذف جلسه نمی‌پذیرد');
    }
    const session = await db.queryOne<PathSessionRow>(
      `SELECT * FROM pathway_sessions WHERE id = ? AND pathway_id = ?`,
      [sessionId, pathId]
    );
    if (!session) throw new NotFoundError('جلسه برنامه');
    await db.execute(`DELETE FROM pathway_sessions WHERE id = ?`, [sessionId]);
    await audit.log({
      actorId: actor.staffId,
      action: 'clinical_path.session_delete',
      resourceType: 'intervention_path',
      resourceId: pathId,
      changes: { session_ord: { from: session.ord, to: null } }
    });
    log.info('path session deleted', { pathId, sessionId });
  }

  async function reorderPathSessions(pathId: string, orderedIds: string[], actor: AuthContext): Promise<PathSessionRecord[]> {
    const row = await loadPathRow(pathId);
    const student = await loadStudent(row.student_id);
    assertCanDecide(student, actor);
    if (row.status === 'closed') {
      throw new ConflictError('مسیر بسته‌شده جابه‌جایی جلسات نمی‌پذیرد');
    }
    const sessions = await db.query<PathSessionRow>(
      `SELECT * FROM pathway_sessions WHERE pathway_id = ? ORDER BY ord ASC`,
      [pathId]
    );
    if (orderedIds.length !== sessions.length) {
      throw new ValidationError('فهرست ترتیب باید شامل همه جلسات مسیر باشد');
    }
    if (new Set(orderedIds).size !== orderedIds.length) {
      throw new ValidationError('شناسه تکراری در فهرست ترتیب مجاز نیست');
    }
    const byId = new Map(sessions.map((s) => [s.id, s]));
    for (const id of orderedIds) {
      if (!byId.has(id)) throw new NotFoundError('جلسه برنامه');
    }
    const beforeOrder = [...sessions].sort((a, b) => a.ord - b.ord).map((s) => s.id);
    const changed = orderedIds.some((id, i) => beforeOrder[i] !== id);
    if (!changed) return loadPathSessions(pathId);
    await db.transaction(async (tx) => {
      for (const [i, id] of orderedIds.entries()) {
        await tx.execute(
          `UPDATE pathway_sessions SET ord = ?, updated_at = ? WHERE id = ?`,
          [i + 1, iso(), id]
        );
      }
      await audit.logInTransaction(tx, {
        actorId: actor.staffId,
        action: 'clinical_path.sessions_reorder',
        resourceType: 'intervention_path',
        resourceId: pathId,
        changes: { order: { from: beforeOrder, to: [...orderedIds] } }
      });
    });
    log.info('path sessions reordered', { pathId, count: orderedIds.length });
    return loadPathSessions(pathId);
  }

  function probeRowToRecord(r: PathProbeRow): PathProbeRecord {
    return {
      id: r.id,
      pathwayId: r.pathway_id,
      sessionId: r.session_id,
      targetKey: r.target_key,
      metric: r.metric,
      value: r.value,
      unit: r.unit,
      takenAt: r.taken_at,
      takenBy: r.taken_by,
      note: r.note,
      direction: normalizeProbeDirection(r.direction),
      source: r.source ?? null,
      createdAt: r.created_at
    };
  }

  function ceilingBoundOf(unit: string | null): number | null {
    return unit && unit.includes('درصد') ? 100 : null;
  }

  function probeSeriesOf(list: PathProbeRow[], row: PathRow, threshold?: number | null): PathProbeSeries {
    const metric = list[0].metric;
    const direction = normalizeProbeDirection(list[0]?.direction);
    const points = list.map((r) => ({ value: r.value, takenAt: r.taken_at }));
    const ev = evaluateProbeSeries(points, threshold ?? undefined, { direction, ceiling: ceilingBoundOf(list[0]?.unit ?? null) });
    const goalLine = row.target_metric && row.target_value != null && row.target_metric === metric
      ? goalLineOf(points, row.target_value, GOAL_LINE_WINDOW_WEEKS, row.target_direction)
      : null;
    return {
      metric,
      unit: list[0].unit,
      count: ev.count,
      firstAt: list[0].taken_at,
      lastAt: list[list.length - 1].taken_at,
      latestValue: ev.latestValue,
      slope: ev.slope,
      verdict: ev.verdict,
      mastery: ev.mastery,
      monitor: ev.monitor,
      points,
      direction,
      limitWarning: ev.limitWarning,
      goalLine
    };
  }

  async function addPathProbe(pathId: string, input: PathProbeAddInput, actor: AuthContext): Promise<PathProbeRecord> {
    const row = await loadPathRow(pathId);
    const student = await loadStudent(row.student_id);
    assertCanDecide(student, actor);
    if (row.status === 'closed') {
      throw new ConflictError('مسیر بسته‌شده پراپ جدید نمی‌پذیرد');
    }
    if (input.sessionId) {
      const session = await db.queryOne<{ id: string }>(
        `SELECT id FROM pathway_sessions WHERE id = ? AND pathway_id = ?`,
        [input.sessionId, pathId]
      );
      if (!session) throw new NotFoundError('جلسه برنامه');
    }
    let takenAt = iso();
    if (input.takenAt) {
      const t = new Date(input.takenAt);
      if (Number.isNaN(t.getTime())) throw new ValidationError('تاریخ پراپ معتبر نیست');
      takenAt = t.toISOString();
    }
    const metric = input.metric.trim();
    const direction: ProbeDirection = normalizeProbeDirection(input.direction);
    const source = input.source?.trim().slice(0, PATH_PROBE_SOURCE_MAX) || null;
    if (source) {
      const dup = await db.queryOne<{ id: string }>(
        `SELECT id FROM pathway_probes WHERE pathway_id = ? AND metric = ? AND source = ?`,
        [pathId, metric, source]
      );
      if (dup) {
        log.info('path probe dedup skipped', { pathId, metric, source });
        const existing = await db.queryOne<PathProbeRow>(`SELECT * FROM pathway_probes WHERE id = ?`, [dup.id]);
        return probeRowToRecord(existing as PathProbeRow);
      }
    }
    const count = await db.queryOne<{ n: number }>(
      `SELECT COUNT(*) AS n FROM pathway_probes WHERE pathway_id = ?`,
      [pathId]
    );
    if ((count?.n ?? 0) >= PATH_PROBES_PER_PATH_MAX) {
      throw new ConflictError(`حداکثر ${PATH_PROBES_PER_PATH_MAX} پراپ برای یک مسیر مجاز است`);
    }
    const id = crypto.randomUUID();
    const unit = parseText(input.unit, PATH_PROBE_UNIT_MAX);
    const note = parseText(input.note, PATH_PROBE_NOTE_MAX);
    await db.execute(
      `INSERT INTO pathway_probes (id, pathway_id, session_id, target_key, metric, value, unit, taken_at, taken_by, note, direction, source, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [id, pathId, input.sessionId ?? null, row.target_key, metric, input.value, unit, takenAt, actor.staffId, note, direction, source, iso(), iso()]
    );
    await audit.log({
      actorId: actor.staffId,
      action: 'clinical_path.probe_add',
      resourceType: 'intervention_path',
      resourceId: pathId,
      changes: { metric: { from: null, to: metric }, value: { from: null, to: input.value } }
    });
    log.info('path probe added', { pathId, metric, value: input.value });
    const created = await db.queryOne<PathProbeRow>(`SELECT * FROM pathway_probes WHERE id = ?`, [id]);
    return probeRowToRecord(created as PathProbeRow);
  }

  async function listPathProbes(
    pathId: string,
    actor: AuthContext,
    opts?: { metric?: string | null; threshold?: number | null }
  ): Promise<{ metrics: PathProbeSeries[]; total: number }> {
    const row = await loadPathRow(pathId);
    const student = await loadStudent(row.student_id);
    assertCanView(student, actor);
    const conds = ['pathway_id = ?'];
    const params: string[] = [pathId];
    if (opts?.metric) {
      conds.push('metric = ?');
      params.push(opts.metric.trim());
    }
    const rows = await db.query<PathProbeRow>(
      `SELECT * FROM pathway_probes WHERE ${conds.join(' AND ')} ORDER BY taken_at ASC, created_at ASC`,
      params
    );
    const groups = new Map<string, PathProbeRow[]>();
    for (const r of rows) {
      const list = groups.get(r.metric);
      if (list) list.push(r);
      else groups.set(r.metric, [r]);
    }
    const threshold = opts?.threshold ?? undefined;
    const metrics: PathProbeSeries[] = [...groups.entries()].map(([, list]) => probeSeriesOf(list, row, threshold));
    return { metrics, total: rows.length };
  }

  async function updatePathProbe(pathId: string, probeId: string, input: PathProbeUpdateInput, actor: AuthContext): Promise<PathProbeRecord> {
    const row = await loadPathRow(pathId);
    const student = await loadStudent(row.student_id);
    assertCanDecide(student, actor);
    if (row.status === 'closed') {
      throw new ConflictError('مسیر بسته‌شده ویرایش پراپ نمی‌پذیرد');
    }
    const probe = await db.queryOne<PathProbeRow>(
      `SELECT * FROM pathway_probes WHERE id = ? AND pathway_id = ?`,
      [probeId, pathId]
    );
    if (!probe) throw new NotFoundError('پراپ');

    const nextValue = input.value !== undefined ? input.value : probe.value;
    const nextUnit = input.unit !== undefined ? parseText(input.unit, PATH_PROBE_UNIT_MAX) : probe.unit;
    const nextNote = input.note !== undefined ? parseText(input.note, PATH_PROBE_NOTE_MAX) : probe.note;
    let nextSessionId = probe.session_id;
    if (input.sessionId !== undefined) {
      if (input.sessionId === null) {
        nextSessionId = null;
      } else {
        const session = await db.queryOne<{ id: string }>(
          `SELECT id FROM pathway_sessions WHERE id = ? AND pathway_id = ?`,
          [input.sessionId, pathId]
        );
        if (!session) throw new NotFoundError('جلسه برنامه');
        nextSessionId = input.sessionId;
      }
    }
    await db.execute(
      `UPDATE pathway_probes SET value = ?, unit = ?, note = ?, session_id = ?, updated_at = ? WHERE id = ?`,
      [nextValue, nextUnit, nextNote, nextSessionId, iso(), probeId]
    );
    await audit.log({
      actorId: actor.staffId,
      action: 'clinical_path.probe_update',
      resourceType: 'intervention_path',
      resourceId: pathId,
      changes: {
        probe_id: { from: null, to: probeId },
        value: { from: probe.value, to: nextValue }
      }
    });
    log.info('path probe updated', { pathId, probeId, from: probe.value, to: nextValue });
    const updated = await db.queryOne<PathProbeRow>(`SELECT * FROM pathway_probes WHERE id = ?`, [probeId]);
    return probeRowToRecord(updated as PathProbeRow);
  }

  async function getPathwayReport(
    pathId: string,
    query: { from: string | null; to: string | null },
    actor: AuthContext
  ): Promise<PathwayReport> {
    const row = await loadPathRow(pathId);
    const student = await loadStudent(row.student_id);
    assertCanView(student, actor);
    const startAt = query.from ? tehranDayRange(query.from).start : null;
    const endAt = query.to ? tehranDayRange(query.to).end : null;
    if (startAt && endAt && startAt > endAt) {
      throw new ValidationError('بازه گزارش نامعتبر است — تاریخ «از» بعد از «تا» است');
    }
    const conds = ['pathway_id = ?'];
    const params: string[] = [pathId];
    if (startAt) {
      conds.push('done_at >= ?');
      params.push(startAt);
    }
    if (endAt) {
      conds.push('done_at <= ?');
      params.push(endAt);
    }
    const sessions = (await db.query<PathSessionRow>(
      `SELECT * FROM pathway_sessions WHERE ${conds.join(' AND ')} ORDER BY ord ASC, created_at ASC`,
      params
    )).map(sessionRowToRecord);
    log.info('pathway report built', {
      pathId,
      period: query.from || query.to ? `${query.from ?? ''}..${query.to ?? ''}` : 'full',
      sessions: sessions.length
    });
    const probeRows = await db.query<PathProbeRow>(
      `SELECT * FROM pathway_probes WHERE pathway_id = ? ORDER BY taken_at ASC, created_at ASC`,
      [pathId]
    );
    const probeGroups = new Map<string, PathProbeRow[]>();
    for (const r of probeRows) {
      const list = probeGroups.get(r.metric);
      if (list) list.push(r);
      else probeGroups.set(r.metric, [r]);
    }
    const metrics: PathProbeSeries[] = [...probeGroups.entries()].map(([, list]) => probeSeriesOf(list, row));
    return buildPathwayReport(pathRowToRecord(row), sessions, { from: query.from, to: query.to }, metrics, await metricTitlesOf(metrics.map((m) => m.metric)));
  }

  async function listRecentCards(): Promise<RecentCardRecord[]> {
    const tplRows = await db.query<{ sessions_json: string | null; updated_at: string }>(
      `SELECT sessions_json, updated_at FROM pathway_templates WHERE active = 1 AND sessions_json IS NOT NULL`
    );
    const sesRows = await db.query<{ items_json: string; updated_at: string }>(
      `SELECT ps.items_json, ps.updated_at
         FROM pathway_sessions ps
         JOIN intervention_paths ip ON ip.id = ps.pathway_id
        WHERE ip.deleted_at IS NULL
        ORDER BY ps.updated_at DESC
        LIMIT 400`
    );
    const seen = new Map<string, RecentCardRecord>();
    const absorb = (items: PathSessionItem[], usedAt: string) => {
      for (const it of items) {
        const key = `${it.type}\u0000${it.text}`;
        const prev = seen.get(key);
        if (prev) {
          prev.usageCount += 1;
          if (usedAt > prev.lastUsedAt) prev.lastUsedAt = usedAt;
        } else {
          seen.set(key, { type: it.type, text: it.text, linkId: it.linkId, usageCount: 1, lastUsedAt: usedAt });
        }
      }
    };
    for (const r of sesRows) {
      absorb(sanitizeSessionItems(parseJson<unknown[]>(r.items_json ?? '[]', [])), r.updated_at ?? '');
    }
    for (const r of tplRows) {
      const usedAt = r.updated_at ?? '';
      for (const s of sanitizeTemplateSessions(parseJson<unknown[]>(r.sessions_json ?? '[]', []))) {
        absorb(s.items, usedAt);
      }
    }
    return [...seen.values()]
      .sort((a, b) => b.usageCount - a.usageCount || b.lastUsedAt.localeCompare(a.lastUsedAt))
      .slice(0, PATHWAY_RECENT_CARDS_MAX);
  }

  async function updatePathGoal(pathId: string, goal: string | null, actor: AuthContext): Promise<InterventionPathRecord> {
    const row = await loadPathRow(pathId);
    const student = await loadStudent(row.student_id);
    assertCanDecide(student, actor);
    const text = goal?.trim() ? goal.trim().slice(0, PATHWAY_GOAL_MAX) : null;
    await db.execute(
      `UPDATE intervention_paths SET goal = ?, updated_at = ? WHERE id = ?`,
      [text, iso(), pathId]
    );
    await audit.log({
      actorId: actor.staffId,
      action: 'clinical_path.goal',
      resourceType: 'intervention_path',
      resourceId: pathId,
      changes: { goal: { from: row.goal ?? null, to: text } }
    });
    log.info('path goal updated', { pathId, hasGoal: Boolean(text) });
    return pathRowToRecord(await loadPathRow(pathId), await loadPathSessions(pathId));
  }

  async function updatePathTarget(
    pathId: string,
    input: { metric?: string | null; direction?: string | null; value?: number | null },
    actor: AuthContext
  ): Promise<InterventionPathRecord> {
    const row = await loadPathRow(pathId);
    const student = await loadStudent(row.student_id);
    assertCanDecide(student, actor);
    const metric = input.metric?.trim() ? input.metric.trim().slice(0, PATH_PROBE_METRIC_MAX) : null;
    const value = metric && input.value != null && Number.isFinite(input.value) && input.value >= 0 && input.value <= PATH_PROBE_VALUE_MAX
      ? input.value
      : null;
    if (metric && value == null) {
      throw new ValidationError('برای سنجهٔ هدف، مقدار هدف معتبر (۰ تا ۱۰۰۰۰) لازم است');
    }
    const direction = normalizeProbeDirection(input.direction);
    await db.execute(
      `UPDATE intervention_paths SET target_metric = ?, target_direction = ?, target_value = ?, updated_at = ? WHERE id = ?`,
      [metric, direction, value, iso(), pathId]
    );
    await audit.log({
      actorId: actor.staffId,
      action: 'clinical_path.target',
      resourceType: 'intervention_path',
      resourceId: pathId,
      changes: {
        target_metric: { from: row.target_metric ?? null, to: metric },
        target_value: { from: row.target_value ?? null, to: value },
        target_direction: { from: row.target_direction ?? null, to: direction }
      }
    });
    log.info('path target updated', { pathId, metric, direction, value });
    return pathRowToRecord(await loadPathRow(pathId), await loadPathSessions(pathId));
  }


  // کش ۶۰ثانیه‌ای داشبورد اعتبارسنجی به‌ازای هر binding DB:
  // این بردار ~۶ کوئری سنگین (شامل اسکن ۵۰۰۰ پراپ و همهٔ پرونده‌ها) می‌کشد و پیش‌تر در
  // هر بار شدن داشبورد مدیر تکرار می‌شد. برای اطمینان از تازگی، هر hit با «یک» کوئری
  // اثرانگشت ارزان (COUNT/MAX روی جدول‌های درگیر) اعتبارسنجی می‌شود — تغییر هر ردیف
  // مرتبط اثرانگشت را عوض می‌کند و کش بی‌درنگ بازسازی می‌شود؛ پس هرگز داده کهنه سرو نمی‌شود.
  const VALIDATION_KPI_TTL_MS = 60_000;
  const validationKpiCache = new WeakMap<object, { at: number; fp: string; kpis: ValidationKpis }>();

  async function validationFingerprint(): Promise<string> {
    const row = await db.queryOne<Record<string, string | number>>(
      `SELECT
         (SELECT COUNT(*) FROM intervention_paths WHERE deleted_at IS NULL) AS a,
         (SELECT COALESCE(MAX(updated_at),'')||'#'||COALESCE(MAX(created_at),'') FROM intervention_paths WHERE deleted_at IS NULL) AS b,
         (SELECT COUNT(*) FROM pathway_sessions WHERE status = 'done') AS c,
         (SELECT COALESCE(MAX(done_at),'')||'#'||COALESCE(MAX(updated_at),'') FROM pathway_sessions WHERE status = 'done') AS d,
         (SELECT COUNT(*) FROM pathway_probes) AS e,
         (SELECT COALESCE(MAX(taken_at),'')||'#'||COALESCE(MAX(updated_at),'') FROM pathway_probes) AS f,
         (SELECT COUNT(*) FROM case_events WHERE deleted_at IS NULL) AS g,
         (SELECT COALESCE(MAX(updated_at),'')||'#'||COALESCE(MAX(occurred_at),'') FROM case_events WHERE deleted_at IS NULL) AS h,
         (SELECT COUNT(*) FROM students) AS i,
         (SELECT COALESCE(MAX(created_at),'') FROM students) AS j`
    );
    return row ? Object.values(row).map(String).join('|') : '';
  }

  async function getValidationKpis(actor: AuthContext): Promise<ValidationKpis> {
    if (actor.role !== 'manager') {
      throw new ForbiddenError('داشبورد اعتبارسنجی فقط برای مدیر قابل مشاهده است');
    }
    const nowMs = Date.now();
    const cached = validationKpiCache.get(db as unknown as object);
    if (cached && nowMs - cached.at < VALIDATION_KPI_TTL_MS) {
      const fp = await validationFingerprint();
      if (fp === cached.fp) return cached.kpis;
    }
    const paths = (await db.query<{
      id: string; student_id: string; target_key: string; engine_hypothesis: string | null; decision: string | null; reassess_at: string | null;
    }>(`SELECT id, student_id, target_key, engine_hypothesis, decision, reassess_at FROM intervention_paths WHERE deleted_at IS NULL`))
      .map((r): ValidationPathInput => ({
        id: r.id,
        studentId: r.student_id,
        targetKey: r.target_key,
        engineHypothesis: parseJson<RankedHypothesis | null>(r.engine_hypothesis, null),
        decision: parseJson<PathDecision | null>(r.decision, null),
        reassessAt: r.reassess_at
      }));
    const sessions = (await db.query<{ pathway_id: string; last_done: string | null; n: number }>(
      `SELECT pathway_id, MAX(done_at) AS last_done, COUNT(*) AS n FROM pathway_sessions
        WHERE status = 'done' AND done_at IS NOT NULL GROUP BY pathway_id`
    )).map((r): ValidationSessionAgg => ({ pathwayId: r.pathway_id, lastDoneAt: r.last_done, doneCount: r.n }));
    // یافتهٔ دور ۷ — خواندن کل pathway_probes برای کل مرکز بی‌سقف بود؛ سقف سخت ۵۰۰۰ پراپ آخر
    // (جدیدترین‌ها، سپس بازچینش صعودی برای حفظ ترتیب سری‌ها). سری‌های خیلی قدیمی‌تر از محاسبهٔ
    // slope/verdict داشبورد خارج می‌شوند ولی داشبورد دیگر با چند هزار پراپ فول‌اسکن نمی‌کند؛
    // خروجی قرارداد getValidationKpis دست‌نخورده است.
    const probeRows = (await db.query<{ pathway_id: string; metric: string; value: number; taken_at: string }>(
      `SELECT pathway_id, metric, value, taken_at FROM pathway_probes
        ORDER BY taken_at DESC, created_at DESC LIMIT 5000`
    )).reverse();
    const probeGroups = new Map<string, ValidationProbeAgg>();
    for (const r of probeRows) {
      const g = probeGroups.get(`${r.pathway_id}\u0000${r.metric}`);
      if (g) g.values.push({ value: r.value, takenAt: r.taken_at });
      else probeGroups.set(`${r.pathway_id}\u0000${r.metric}`, { pathwayId: r.pathway_id, metric: r.metric, values: [{ value: r.value, takenAt: r.taken_at }] });
    }
    const resultsRows = await db.query<{ student_id: string; first_at: string }>(
      `SELECT e.student_id, MIN(e.occurred_at) AS first_at
         FROM case_events e
         JOIN case_event_types t ON t.id = e.event_type_id
        WHERE t.key = 'ce-results-v1' AND e.status = 'completed' AND e.deleted_at IS NULL
        GROUP BY e.student_id`
    );
    const firstResultsOf = new Map(resultsRows.map((r) => [r.student_id, r.first_at]));
    const students = (await db.query<{ id: string; created_at: string }>(`SELECT id, created_at FROM students`))
      .map((r): ValidationStudentInput => ({ id: r.id, createdAt: r.created_at, firstResultsAt: firstResultsOf.get(r.id) ?? null }));
    const kpis = computeValidationKpis(paths, sessions, [...probeGroups.values()], students, now());
    log.info('validation kpis computed', {
      decided: kpis.hypothesisConvergence.base,
      withProbes: kpis.interventionResponse.base,
      dueReassess: kpis.reassessOnTime.base
    });
    const fuRow = await db.queryOne<{ sent: number; filled: number }>(
      `SELECT COUNT(*) AS sent,
              SUM(CASE WHEN e.status = 'completed' THEN 1 ELSE 0 END) AS filled
         FROM case_events e JOIN case_event_types t ON t.id = e.event_type_id
        WHERE t.key = 'ce-followup-3m-v1' AND e.deleted_at IS NULL`
    );
    const result: ValidationKpis = { ...kpis, followups: { sent: fuRow?.sent ?? 0, filled: fuRow?.filled ?? 0 } };
    validationKpiCache.set(db as unknown as object, { at: nowMs, fp: await validationFingerprint(), kpis: result });
    return result;
  }

  async function createCaseAudit(input: CaseAuditCreateInput, actor: AuthContext): Promise<CaseAuditRecord> {
    if (actor.role !== 'manager' && actor.role !== 'secretary') {
      throw new ForbiddenError('ثبت حسابرسی موردی فقط توسط مدیر یا منشی مجاز است');
    }
    const student = await loadStudent(input.studentId);
    const id = crypto.randomUUID();
    await db.execute(
      `INSERT INTO case_audits (id, student_id, reviewer_a, reviewer_b, target_key, agreed, note, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [id, student.id, input.reviewerA.trim(), input.reviewerB.trim(), input.targetKey?.trim() || null, input.agreed ? 1 : 0, input.note?.trim()?.slice(0, CASE_AUDIT_NOTE_MAX) ?? null, actor.staffId]
    );
    await audit.log({
      actorId: actor.staffId,
      action: 'case_audit.create',
      resourceType: 'student',
      resourceId: student.id,
      changes: { agreed: { from: null, to: input.agreed }, reviewers: { from: null, to: `${input.reviewerA} / ${input.reviewerB}` } }
    });
    return caseAuditRowToRecord(await db.queryOne<CaseAuditRow & { student_first: string; student_last: string }>(
      `SELECT a.*, s.first_name AS student_first, s.last_name AS student_last FROM case_audits a JOIN students s ON s.id = a.student_id WHERE a.id = ?`,
      [id]
    ) as CaseAuditRow & { student_first: string; student_last: string });
  }

  async function listCaseAudits(actor: AuthContext, studentId: string | null): Promise<CaseAuditRecord[]> {
    if (actor.role === 'therapist') {
      const rows = await db.query<CaseAuditRow & { student_first: string; student_last: string }>(
        `SELECT a.*, s.first_name AS student_first, s.last_name AS student_last
           FROM case_audits a JOIN students s ON s.id = a.student_id
          WHERE (s.owner_staff_id = ? OR EXISTS (
                  SELECT 1 FROM appointments ap
                    JOIN appointment_students asn ON asn.appointment_id = ap.id
                   WHERE ap.staff_id = ? AND asn.student_id = s.id
                 ))
          ORDER BY a.created_at DESC LIMIT 50`,
        [actor.staffId, actor.staffId]
      );
      return rows.map((r) => caseAuditRowToRecord(r));
    }
    if (actor.role !== 'manager' && actor.role !== 'secretary') {
      throw new ForbiddenError('حسابرسی موردی فقط برای دفتر مرکز و درمانگرِ همان پرونده قابل مشاهده است');
    }
    const rows = studentId
      ? await db.query<CaseAuditRow & { student_first: string; student_last: string }>(
          `SELECT a.*, s.first_name AS student_first, s.last_name AS student_last
             FROM case_audits a JOIN students s ON s.id = a.student_id
            WHERE a.student_id = ? ORDER BY a.created_at DESC LIMIT 50`,
          [studentId]
        )
      : await db.query<CaseAuditRow & { student_first: string; student_last: string }>(
          `SELECT a.*, s.first_name AS student_first, s.last_name AS student_last
             FROM case_audits a JOIN students s ON s.id = a.student_id
            ORDER BY a.created_at DESC LIMIT 50`
        );
    return rows.map((r) => caseAuditRowToRecord(r));
  }

  function caseAuditRowToRecord(r: CaseAuditRow & { student_first: string; student_last: string }): CaseAuditRecord {
    return {
      id: r.id,
      studentId: r.student_id,
      studentName: `${r.student_first} ${r.student_last}`.trim(),
      reviewerA: r.reviewer_a,
      reviewerB: r.reviewer_b,
      targetKey: r.target_key,
      agreed: r.agreed === 1,
      note: r.note,
      createdBy: r.created_by,
      createdAt: r.created_at
    };
  }

  async function getClinicalNarrative(studentId: string, actor: AuthContext): Promise<ClinicalNarrative & ProbeTruncationFlag> {
    const student = await loadStudent(studentId);
    assertCanView(student, actor);
    const paths = await listPaths(studentId, actor);

    const committeeRows = await db.query<{ id: string; topic: string; decision: string | null; decision_status: string; meeting_title: string; meeting_date: string; meeting_status: string }>(
      `SELECT ci.id, ci.topic, ci.decision, ci.decision_status,
              m.title AS meeting_title, m.meeting_date, m.status AS meeting_status
         FROM committee_items ci
         JOIN committee_meetings m ON m.id = ci.meeting_id AND m.deleted_at IS NULL
        WHERE ci.student_id = ? AND ci.deleted_at IS NULL
        ORDER BY m.meeting_date ASC, ci.created_at ASC`,
      [studentId]
    );

    const pathIds = paths.map((p) => p.id);
    const probeRows: { pathway_id: string; metric: string; unit: string | null; value: number; taken_at: string }[] = [];
    let probesTruncated = false;
    for (const chunk of inParamChunks(pathIds)) {
      const chunkRows = await db.query<{ pathway_id: string; metric: string; unit: string | null; value: number; taken_at: string }>(
        `SELECT pathway_id, metric, unit, value, taken_at FROM pathway_probes
          WHERE pathway_id IN (${inPlaceholders(chunk.length)})
          ORDER BY taken_at DESC
          LIMIT ${PROBE_SERIES_WINDOW + 1}`,
        chunk
      );
      probesTruncated = probesTruncated || chunkRows.length > PROBE_SERIES_WINDOW;
      probeRows.push(...chunkRows.slice(0, PROBE_SERIES_WINDOW));
    }
    const byPathMetric = new Map<string, Map<string, { unit: string | null; points: { value: number; taken_at: string }[] }>>();
    for (const r of probeRows) {
      let metrics = byPathMetric.get(r.pathway_id);
      if (!metrics) { metrics = new Map(); byPathMetric.set(r.pathway_id, metrics); }
      const s = metrics.get(r.metric) ?? { unit: r.unit, points: [] };
      s.points.push({ value: r.value, taken_at: r.taken_at });
      metrics.set(r.metric, s);
    }
    const trends = new Map<string, NarrativeProbeTrend>();
    for (const [pathId, metrics] of byPathMetric) {
      let primaryMetric: string | null = null;
      let primaryLastAt = '';
      for (const [metric, s] of metrics) {
        const lastAt = s.points[0]?.taken_at ?? '';
        if (lastAt > primaryLastAt) { primaryLastAt = lastAt; primaryMetric = metric; }
      }
      if (!primaryMetric) continue;
      const s = metrics.get(primaryMetric)!;
      const asc = [...s.points].reverse();
      const first = asc.length > 0 ? asc[0].value : null;
      const last = asc.length > 0 ? asc[asc.length - 1].value : null;
      trends.set(pathId, {
        count: asc.length,
        metric: primaryMetric,
        unit: s.unit,
        first,
        last,
        firstAt: asc.length > 0 ? asc[0].taken_at : null,
        lastAt: asc.length > 0 ? asc[asc.length - 1].taken_at : null,
        improved: first !== null && last !== null ? last > first : null
      });
    }

    const pathBlocks: NarrativePathBlock[] = paths.map((p) => {
      const done = p.sessions.filter((s) => s.status === 'done');
      return {
        id: p.id,
        targetKey: p.targetKey,
        targetTitle: p.targetTitle,
        status: p.status,
        createdAt: p.createdAt,
        engineHypothesis: p.engineHypothesis,
        decision: p.decision,
        sessionsPlanned: p.sessions.length,
        sessionsDone: done.length,
        sessionsSkipped: p.sessions.filter((s) => s.status === 'skipped').length,
        lastSessionDoneAt: done.length > 0 ? done[done.length - 1].doneAt ?? null : null,
        probeTrend: trends.get(p.id) ?? null,
        probeSummary: p.probeSummary,
        reassessAt: p.reassessAt
      };
    });

    const committee: NarrativeCommitteeBlock[] = committeeRows.map((r) => ({
      id: r.id,
      topic: r.topic,
      decision: r.decision,
      decisionStatus: r.decision_status,
      meetingTitle: r.meeting_title,
      meetingDate: r.meeting_date,
      meetingStatus: r.meeting_status
    }));

    const stamps = [
      ...committee.map((c) => c.meetingDate),
      ...pathBlocks.map((p) => p.createdAt.slice(0, 10)),
      ...pathBlocks.map((p) => p.probeTrend?.lastAt?.slice(0, 10) ?? '')
    ].filter(Boolean).sort();
    return {
      student: { id: student.id, firstName: student.first_name, lastName: student.last_name },
      committee,
      paths: pathBlocks,
      storyFrom: stamps[0] ?? null,
      storyTo: stamps[stamps.length - 1] ?? null,
      ...probeTruncationFlagOf(probesTruncated)
    };
  }

  async function getFamilyProgressSheet(studentId: string, actor: AuthContext | null): Promise<FamilySheetModel & ProbeTruncationFlag> {
    const student = await loadStudent(studentId);
    if (actor) assertCanView(student, actor);
    const rows = await db.query<PathRow>(
      `SELECT p.* FROM intervention_paths p WHERE p.student_id = ? AND p.deleted_at IS NULL ORDER BY p.created_at DESC`,
      [studentId]
    );
    const pathIds = rows.map((r) => r.id);

    const sessMap = new Map<string, { planned: number; done: number }>();
    for (const chunk of inParamChunks(pathIds)) {
      const srows = await db.query<{ pathway_id: string; planned: number; done: number }>(
        `SELECT pathway_id, COUNT(*) AS planned, SUM(CASE WHEN status = 'done' THEN 1 ELSE 0 END) AS done
           FROM pathway_sessions WHERE pathway_id IN (${inPlaceholders(chunk.length)}) GROUP BY pathway_id`,
        chunk
      );
      for (const s of srows) sessMap.set(s.pathway_id, { planned: s.planned, done: s.done });
    }

    const probeRows: { pathway_id: string; metric: string; unit: string | null; value: number; taken_at: string }[] = [];
    let truncated = false;
    for (const chunk of inParamChunks(pathIds)) {
      const chunkRows = await db.query<{ pathway_id: string; metric: string; unit: string | null; value: number; taken_at: string }>(
        `SELECT pathway_id, metric, unit, value, taken_at FROM pathway_probes
          WHERE pathway_id IN (${inPlaceholders(chunk.length)})
          ORDER BY taken_at DESC
          LIMIT ${PROBE_SERIES_WINDOW + 1}`,
        chunk
      );
      truncated = truncated || chunkRows.length > PROBE_SERIES_WINDOW;
      probeRows.push(...chunkRows.slice(0, PROBE_SERIES_WINDOW));
    }
    probeRows.sort((a, b) => (a.taken_at < b.taken_at ? 1 : a.taken_at > b.taken_at ? -1 : 0));
    truncated = truncated || probeRows.length > PROBE_SERIES_WINDOW;
    probeRows.length = Math.min(probeRows.length, PROBE_SERIES_WINDOW);

    const byPath = new Map<string, Map<string, { unit: string | null; points: { value: number; taken_at: string }[] }>>();
    for (const r of probeRows) {
      let metrics = byPath.get(r.pathway_id);
      if (!metrics) { metrics = new Map(); byPath.set(r.pathway_id, metrics); }
      const s = metrics.get(r.metric) ?? { unit: r.unit, points: [] };
      s.points.push({ value: r.value, taken_at: r.taken_at });
      metrics.set(r.metric, s);
    }

    const paths: FamilySheetPath[] = rows.map((r) => {
      const metrics = byPath.get(r.id);
      const sess = sessMap.get(r.id) ?? { planned: 0, done: 0 };
      let metric: string | null = null;
      let unit: string | null = null;
      let points: { value: number; taken_at: string }[] = [];
      let first: number | null = null;
      let last: number | null = null;
      let improved: boolean | null = null;
      let mastered = false;
      if (metrics) {
        let primaryLastAt = '';
        for (const [m, s] of metrics) {
          const lastAt = s.points[0]?.taken_at ?? '';
          if (lastAt > primaryLastAt) { primaryLastAt = lastAt; metric = m; }
        }
        if (metric) {
          const s = metrics.get(metric)!;
          unit = s.unit;
          points = [...s.points].reverse();
          first = points[0]?.value ?? null;
          last = points[points.length - 1]?.value ?? null;
          improved = first !== null && last !== null ? last > first : null;
          mastered = masteryOf(points.map((p) => ({ value: p.value, takenAt: p.taken_at }))).achieved;
        }
      }
      const hypothesis = parseJson<RankedHypothesis | null>(r.engine_hypothesis, null);
      return {
        id: r.id,
        targetTitle: hypothesis?.targetTitle ?? targetOf(r.target_key)?.title ?? r.target_key,
        status: r.status as InterventionPathStatus,
        sessionsPlanned: sess.planned,
        sessionsDone: sess.done,
        metric,
        unit,
        points: points.map((p) => ({ value: p.value, takenAt: p.taken_at })),
        first,
        last,
        improved,
        mastered,
        reassessAt: r.reassess_at ?? null
      };
    });

    return {
      studentName: `${student.first_name} ${student.last_name}`.trim(),
      grade: student.grade ?? null,
      generatedAt: iso(),
      paths,
      ...probeTruncationFlagOf(truncated)
    };
  }

  async function mintProgressSheetLink(studentId: string, actor: AuthContext, secret: string): Promise<{ token: string; url: string; expiresAt: string }> {
    const student = await loadStudent(studentId);
    assertCanView(student, actor);
    const base = deps.publicBaseUrl?.trim() || null;
    if (!base) throw new ValidationError('آدرس عمومی سامانه (PUBLIC_BASE_URL) تنظیم نشده است — ساخت پیوند برگه خانواده ممکن نیست.');
    const { token, expiresAt } = await mintFamilySheetToken(studentId, secret);
    return { token, url: `${base.replace(/\/+$/, '')}/public/family/progress-sheet/${token}`, expiresAt };
  }

  return { getInsights, getCaseFormulation, homeMonitorFocusOf, getChecklistPlan, getDxTree, getDxOverview, addDxTreeDecision, listPaths, createPath, decidePath, getPath, listTargets, toggleStep, listPathTemplates, upsertPathTemplate, listPathSessions, addPathSession, updatePathSession, deletePathSession, reorderPathSessions, listRecentCards, getPathwayReport, addPathProbe, listPathProbes, updatePathProbe, updatePathGoal, updatePathTarget, getValidationKpis, createCaseAudit, listCaseAudits, getClinicalNarrative, getFamilyProgressSheet, mintProgressSheetLink, listAnalysisRuns, getAnalysisRun, addClinicalDecision, listClinicalDecisions };
}

export type ClinicalEngineService = ReturnType<typeof createClinicalEngineService>;
