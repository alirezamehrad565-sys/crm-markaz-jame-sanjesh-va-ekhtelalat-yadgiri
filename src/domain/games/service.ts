import type { AuthContext } from '@core/shared';
import { tehranDayRange, tehranTodayYmd } from '@core/shared';
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from '@core/errors';
import type { AuditWriter } from '@core/audit';
import type { Logger } from '@core/logger';
import type { DbClient } from '@core/db';
import { inParamChunks, inPlaceholders } from '@core/db/in-chunks';
import { SESSION_ARCADE_GAMES } from './types';
import { buildProgressReport, type ChildProgressReportPayload, type ProgressRow } from './progress';
import { recommendGames, type ChildRecommendationPayload } from './recommender';
import { composeSession, kindOfPackageId, type SessionEngineDraft } from './session-engine';
import {
  computeMetricValue,
  decideValidity,
  runPublishGates,
  scoreAttempt,
  answerDisplayOf,
  previewMissionOf,
  previewItemAt,
  stimLabelOf,
  stripAnswerKeys,
  numlineFeedbackOf,
  scanMissedCsv,
  SCAN_FB_ALL,
  toItemView
} from './pure';
import { protocolForAge, protocolSnapshotOf, bandForAge, applyNbackProtocol } from './protocol';
import type { ProtocolMode } from './protocol';
import { WINDOW_MAX_MS, WINDOW_MIN_MS } from './adaptive';
import {
  applyStageOverrides,
  currentStageOf,
  itemInStageFor,
  stageById,
  stageByIndex,
  stageFindingOfKind,
  stageFindingRowsOfGame,
  stageGameRefKeyOf,
  stageHistoryRowOfChildSession,
  stageOutcomeFor,
  stageProgressOfKind,
  stageStimViewOf,
  scanStageWaveMs,
  STAGE_ID_PATTERN,
  STAGE_RULES_VERSION,
  STAGE_TOTAL,
  type GameKind,
  type StageChildSessionRow,
  type StageDef,
  type StageFinding,
  type StageHistoryRow,
  type StageProgress
} from './stages';
import { buildEvidenceDossier } from './evidence';
import { summarizeAttempts } from './scoring';
import { assessQuality, serializeQuality, type QualityInput, type QualityVerdict } from './quality';
import { buildComparison, buildReviewItems, REVIEW_RULES_SUMMARY, type ChildGameReport, type ReportRawAttempt, type ReportSession } from './report';
import { decideAdaptive, applyAdaptiveLevel, serializeDecision, type AdaptiveSessionInput, type AdaptiveDecision } from './adaptive';
import { generateSequence, serializeSequence, parseSequenceRecord, nbackRotationOffsetOf, nbackOrderedItems, serializeNbackRotation, parseNbackRotation } from './stimulus';
import { ENGINE_METRICS, ENGINE_ONLY_FORMULAS, mergeEngineMetrics } from './registry-extra';
import { gameKindOf } from './registry';
import {
  RESULTS_ENGINE_VERSION,
  RESULTS_DISCLAIMER_FA,
  TREND_EPSILON_PERCENT,
  DEFAULT_BLOCK_SIZE,
  aggregateActivity,
  attemptMetricsOf,
  activityLineFa,
  combineSessionActivities,
  overallTrendFa,
  scoreActivityForAge,
  sessionLineFa,
  sessionTrendOf,
  trendLineFa,
  type ActivityStageInfo,
  type AgeScoredActivity,
  type SessionResult
} from './results';
import { faDigits, jalaliLabel, tehranYmdOf } from '@core/shared';
import type {
  ArcadeResultReportPayload,
  ArcadeResultRow,
  AttemptDraftInput,
  SessionEvidenceFromClient,
  AttemptFeedback,
  GamesDeps,
  GamesService,
  ItemView,
  LinkIssueOutcome,
  MissionConfig,
  MissionItem,
  MissionRecord,
  MissionStatus,
  PackageBody,
  PackageRecord,
  PackageUpsertInput,
  PrescriptionCreateInput,
  PrescriptionListQuery,
  PrescriptionListRecord,
  PrescriptionRecord,
  FollowupRow,
  FollowupReason,
  GameNotifyInput,
  GameNotifyObserver,
  PublicStateView,
  PreviewIssueOutcome,
  PreviewStateView,
  RegistryGoal,
  RegistryMetric,
  SessionGroupIssueOutcome,
  SessionGroupResultAttempt,
  SessionGroupResultItem,
  SessionGroupResults,
  SessionGroupStageInfo,
  SessionLinkAddress,
  SessionLinkItemInput,
  SessionMetricOutcome,
  SessionQueueItem,
  SessionSummaryOutcome,
  SessionLinkSendOutcome,
  SessionValidity
} from './types';

const LINK_URL_PATH = '/m/';
const PREVIEW_URL_PATH = '/play/preview/';
const PREVIEW_TTL_MINUTES = 30;
const FEEDBACK_OK = 'گرفتی!';
const FEEDBACK_WITHHOLD = 'عالی، صبر کردی!';
const FEEDBACK_RETRY = 'این یکی سخته؛ بیا با هم دوباره نگاهش کنیم.';
const MAX_RT_MS = 120000;
const STALE_SESSION_MS = 6 * 3600 * 1000;
const STALL_DAYS = 7;
const SESSION_LINK_TTL_MINUTES = 120;
/* موج ۱.۲۷.۱۷۵ — حکم دور ۴: سقف نرم شش (گرم‌کننده + سه پله اصلی + خاتمه) — سه سد کهن
   (ترتیب سرویس ۱۸۷۴، اسکیما ۱۲۱، خلاصه ۱۲۲۳۳) هم‌موج گشوده شدند؛ حداقل یک پابرجاست. */
const SESSION_GROUP_MAX_ITEMS = 6;
/* موج ۱.۲۷.۱۷۹ — لایه زمان سروری: بخشش پنج‌ثانیه‌ای پنجره «صفحه پایان و ارسال» بین
   پایان اجرا و وصول گزارش؛ بدون آن هر گزارش سالمِ دیررسِ چندثانیه‌ای ctx_timing_ok=false می‌گرفت. */
const ARCADE_TIMING_GRACE_MS = 5000;
const SESSION_ARCADE_URL_PREFIX = '/arcade/';
const SESSION_GROUP_ID_PATTERN = /^[A-Za-z0-9_-]{8,64}$/;
const VALIDITY_RANK: Record<string, number> = { valid: 0, partial: 1, invalid: 2 };
const QUALITY_RANK: Record<string, number> = { explainable: 0, needs_caution: 1, incomplete_or_invalid: 2 };

interface LinkRow {
  jti: string;
  mission_id: string;
  token_hash: string;
  expires_at: string;
  revoked_at: string | null;
}

interface ArcadeBridgeTokenRow {
  token_hash: string;
  group_id: string;
  child_id: string;
  game_slug: string;
  activity_index: number;
  issued_by: string;
  expires_at: string;
  revoked_at: string | null;
  created_at: string;
}

interface MissionRow {
  id: string;
  prescription_id: string;
  scheduled_for: string;
  mission_ref: string;
  status: MissionStatus;
}

interface PrescriptionRow {
  id: string;
  child_id: string;
  package_id: string;
  package_version: string;
  goal_id: string;
  pathway_id: string | null;
  dose_override: string | null;
  suggested_by: string;
  created_by: string;
  approved_by: string;
  status: string;
  created_at: string;
}

type PrescriptionListRow = PrescriptionRow & {
  child_name: string | null;
  goal_title_fa: string | null;
  package_title_fa: string | null;
  mission_total: number;
  mission_done: number;
  mission_live: number;
};

interface SessionRow {
  id: string;
  mission_id: string;
  state: string;
  validity: string;
  purpose?: string;
  sequence_json?: string | null;
  started_at: string | null;
  ended_at: string | null;
  last_activity_at: string | null;
  metrics_json: string | null;
  summary_json?: string | null;
  adaptive_json?: string | null;
  quality_json?: string | null;
  stage_id?: string | null;
  session_group_id?: string | null;
  activity_index?: number | null;
  results_json?: string | null;
  results_version?: string | null;
  link_jti?: string | null;
}

interface AttemptRow {
  id: string;
  session_id: string;
  item_id: string;
  phase: string;
  response_json: string;
  correct: number | null;
  rt_ms: number | null;
  rt_valid: number;
  idem_key: string;
  presented_at_ms?: number | null;
  frame_drops?: number | null;
  max_frame_delta_ms?: number | null;
  touch_count?: number | null;
  premature_count?: number | null;
  multiple_count?: number | null;
  out_of_surface_count?: number | null;
  window_ms?: number | null;
  created_at: string;
}

function isoOf(d: Date): string {
  return d.toISOString();
}

async function sha256Hex(input: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(input));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

function randomSecret(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function parseJson<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function mergedDose(base: { days_per_week: number; minutes: number; max_missions_per_day: number; min_weeks: number }, override: Partial<typeof base> | null): typeof base {
  const ov = override ?? {};
  return { ...base, ...Object.fromEntries(Object.entries(ov).filter(([, v]) => v !== null && v !== undefined)) } as typeof base;
}

/* موج ۱۹ — دو متد فقط-خواندنی گزارش پیشرفت و توصیه‌گر؛ امضای رسمی در GamesService (types.ts). */

/** باند سنی توصیه‌گر (کلیدهای PATHWAY_SUGGEST) از سن تقریبی؛ سن نامعلوم → null. */
function recBandOfAge(age: number | null): 'band4_6' | 'band7_12' | 'band13_15' | null {
  if (age === null) return null;
  if (age <= 6) return 'band4_6';
  if (age <= 12) return 'band7_12';
  return 'band13_15';
}

export function createGamesService(deps: GamesDeps): GamesService {
  const { db, audit, logger } = deps;
  const now = deps.now ?? (() => new Date());
  const linkTtlHours = deps.linkTtlHours ?? 12;

  /* موج D-4 — مشاهده‌گر اعلان (الگوی setSendObserver بانک تمرین/رویداد پرونده): پیش از سیم صفر است
     و در لایه application (composition / games-standalone) با enqueueToMany سیم می‌شود؛
     بی‌سیم، مسیرهای اعلان‌دار خطا می‌دهند نه سکوت. */
  let notifyFn: GameNotifyObserver | null = null;


  async function upsertMetric(input: { id: string; titleFa: string; unit: RegistryMetric['unit']; higherIsBetter: boolean; source: RegistryMetric['source']; formula: RegistryMetric['formula'] }, actor: AuthContext): Promise<RegistryMetric> {
    const id = input.id.trim();
    if (!/^[a-z][a-z0-9_]{2,63}$/.test(id)) throw new ValidationError('شناسه سنجه باید الگوی لاتین snake_case داشته باشد');
    if (ENGINE_ONLY_FORMULAS.includes(input.formula)) {
      throw new ValidationError('سنجه‌های درصدی گو/نوگو از موتور می‌آیند و دستی ثبت نمی‌شوند');
    }
    await db.execute(
      `INSERT INTO game_metrics (id, title_fa, unit, higher_is_better, source, formula) VALUES (?,?,?,?,?,?)
       ON CONFLICT(id) DO UPDATE SET title_fa=excluded.title_fa, unit=excluded.unit,
         higher_is_better=excluded.higher_is_better, source=excluded.source, formula=excluded.formula`,
      [id, input.titleFa.trim(), input.unit, input.higherIsBetter ? 1 : 0, input.source, input.formula]
    );
    await audit.log({ actorId: actor.staffId, action: 'game_metric_upsert', resourceType: 'game_metric', resourceId: id });
    return (await db.queryOne<RegistryMetric>(`SELECT id, title_fa, unit, higher_is_better != 0 AS higher_is_better, source, formula FROM game_metrics WHERE id = ?`, [id]))!;
  }

  async function listMetrics(): Promise<RegistryMetric[]> {
    const rows = await db.query<RegistryMetric>(
      `SELECT id, title_fa, unit, higher_is_better != 0 AS higher_is_better, source, formula FROM game_metrics ORDER BY id`
    );
    return mergeEngineMetrics(rows);
  }

  async function upsertGoal(input: { id: string; titleFa: string; packageId: string; metricId: string; ageMin?: number | null; ageMax?: number | null }, actor: AuthContext): Promise<RegistryGoal> {
    const id = input.id.trim();
    if (!/^[a-z][a-z0-9_]{2,63}$/.test(id)) throw new ValidationError('شناسه هدف باید الگوی لاتین snake_case داشته باشد');
    const metric = await db.queryOne<{ id: string }>(`SELECT id FROM game_metrics WHERE id = ?`, [input.metricId]);
    if (!metric) throw new NotFoundError('سنجه');
    await db.execute(
      `INSERT INTO game_goals (id, title_fa, package_id, metric_id, age_min, age_max) VALUES (?,?,?,?,?,?)
       ON CONFLICT(id) DO UPDATE SET title_fa=excluded.title_fa, package_id=excluded.package_id,
         metric_id=excluded.metric_id, age_min=excluded.age_min, age_max=excluded.age_max`,
      [id, input.titleFa.trim(), input.packageId.trim(), input.metricId, input.ageMin ?? null, input.ageMax ?? null]
    );
    await audit.log({ actorId: actor.staffId, action: 'game_goal_upsert', resourceType: 'game_goal', resourceId: id });
    return (await db.queryOne<RegistryGoal>(`SELECT id, title_fa, package_id, metric_id, age_min, age_max FROM game_goals WHERE id = ?`, [id]))!;
  }

  async function listGoals(): Promise<RegistryGoal[]> {
    return db.query<RegistryGoal>(`SELECT id, title_fa, package_id, metric_id, age_min, age_max FROM game_goals ORDER BY id`);
  }


  async function packageRowToRecord(row: { id: string; version: string; title_fa: string; evidence_level: string; dose_json: string; status: string; body_json: string; reviewed_by: string | null; reviewed_at: string | null; created_at: string }): Promise<PackageRecord> {
    return {
      id: row.id,
      version: row.version,
      titleFa: row.title_fa,
      evidenceLevel: row.evidence_level as PackageRecord['evidenceLevel'],
      dose: parseJson(row.dose_json, { days_per_week: 0, minutes: 0, max_missions_per_day: 0, min_weeks: 0 }),
      status: row.status as PackageRecord['status'],
      body: parseJson<PackageBody>(row.body_json, { package_id: row.id, goals: [], missions: [] }),
      reviewedBy: row.reviewed_by,
      reviewedAt: row.reviewed_at,
      createdAt: row.created_at
    };
  }

  async function upsertPackage(input: PackageUpsertInput, actor: AuthContext): Promise<PackageRecord> {
    if (!/^\d+\.\d+\.\d+$/.test(input.version)) throw new ValidationError('نسخه باید شکل semver داشته باشد (مثل 1.0.0)');
    if (input.body.package_id !== input.packageId) throw new ValidationError('package_id بدنه با شناسه بسته یکی نیست');
    if (!Array.isArray(input.body.missions) || input.body.missions.length === 0) throw new ValidationError('بسته حداقل یک مأموریت لازم دارد');
    const existing = await db.queryOne<{ status: string }>(
      `SELECT status FROM game_packages WHERE id = ? AND version = ?`,
      [input.packageId, input.version]
    );
    if (existing && existing.status !== 'draft') {
      throw new ConflictError('نسخه منتشرشده تغییرناپذیر است؛ نسخه جدید بسازید');
    }
    await db.execute(
      `INSERT INTO game_packages (id, version, title_fa, evidence_level, dose_json, status, body_json, updated_at)
       VALUES (?,?,?,?,?,'draft',?, datetime('now'))
       ON CONFLICT(id, version) DO UPDATE SET title_fa=excluded.title_fa, evidence_level=excluded.evidence_level,
         dose_json=excluded.dose_json, body_json=excluded.body_json, updated_at=datetime('now')`,
      [input.packageId, input.version, input.titleFa.trim(), input.evidenceLevel, JSON.stringify(input.dose), JSON.stringify(input.body)]
    );
    await audit.log({ actorId: actor.staffId, action: 'game_package_upsert', resourceType: 'game_package', resourceId: `${input.packageId}@${input.version}` });
    return loadPackage(input.packageId, input.version);
  }

  async function loadPackage(id: string, version: string): Promise<PackageRecord> {
    const row = await db.queryOne<Parameters<typeof packageRowToRecord>[0]>(
      `SELECT id, version, title_fa, evidence_level, dose_json, status, body_json, reviewed_by, reviewed_at, created_at
       FROM game_packages WHERE id = ? AND version = ?`,
      [id, version]
    );
    if (!row) throw new NotFoundError('بسته محتوا');
    return packageRowToRecord(row);
  }

  async function listPackages(status?: string): Promise<PackageRecord[]> {
    const rows = status
      ? await db.query<Parameters<typeof packageRowToRecord>[0]>(
          `SELECT id, version, title_fa, evidence_level, dose_json, status, body_json, reviewed_by, reviewed_at, created_at
           FROM game_packages WHERE status = ? ORDER BY id, version DESC`,
          [status]
        )
      : await db.query<Parameters<typeof packageRowToRecord>[0]>(
          `SELECT id, version, title_fa, evidence_level, dose_json, status, body_json, reviewed_by, reviewed_at, created_at
           FROM game_packages ORDER BY id, version DESC`
        );
    return Promise.all(rows.map(packageRowToRecord));
  }

  async function publishPackage(packageId: string, version: string, reviewedByStaffId: string | null, actor: AuthContext): Promise<PackageRecord> {
    const record = await loadPackage(packageId, version);
    if (record.status === 'published') return record;
    if (record.status === 'retired') throw new ConflictError('بسته بازنشسته منتشر نمی‌شود');
    const [metrics, goals] = await Promise.all([listMetrics(), listGoals()]);
    const errors = runPublishGates(
      record.body,
      record.dose,
      record.evidenceLevel,
      { metricIds: new Set(metrics.map((m) => m.id)), goalIds: new Set(goals.map((g) => g.id)) }
    );
    if (errors.length > 0) {
      throw new ValidationError(`گیت انتشار رد شد: ${errors.map((e) => e.message).join(' · ')}`);
    }
    const reviewer = reviewedByStaffId ?? actor.staffId;
    const reviewerRow = await db.queryOne<{ id: string }>(`SELECT id FROM staff WHERE id = ? AND active = 1`, [reviewer]);
    if (!reviewerRow) throw new NotFoundError('بازبین بالینی');
    await db.execute(
      `UPDATE game_packages SET status = 'published', reviewed_by = ?, reviewed_at = ?, updated_at = datetime('now')
       WHERE id = ? AND version = ?`,
      [reviewer, isoOf(now()), packageId, version]
    );
    await audit.log({
      actorId: actor.staffId,
      action: 'game_package_publish',
      resourceType: 'game_package',
      resourceId: `${packageId}@${version}`,
      changes: { status: { from: record.status, to: 'published' }, reviewed_by: { from: null, to: reviewer } }
    });
    logger.info('games.package.published', { packageId, version, reviewer });
    return loadPackage(packageId, version);
  }

  async function retirePackage(packageId: string, version: string, actor: AuthContext): Promise<PackageRecord> {
    const record = await loadPackage(packageId, version);
    if (record.status === 'retired') return record;
    await db.execute(
      `UPDATE game_packages SET status = 'retired', updated_at = datetime('now') WHERE id = ? AND version = ?`,
      [packageId, version]
    );
    await audit.log({
      actorId: actor.staffId,
      action: 'game_package_retire',
      resourceType: 'game_package',
      resourceId: `${packageId}@${version}`,
      changes: { status: { from: record.status, to: 'retired' } }
    });
    logger.info('games.package.retired', { packageId, version });
    return loadPackage(packageId, version);
  }


  async function createPrescription(input: PrescriptionCreateInput, actor: AuthContext): Promise<PrescriptionRecord> {
    const child = await db.queryOne<{ id: string; owner_staff_id: string | null }>(`SELECT id, owner_staff_id FROM students WHERE id = ? AND active = 1`, [input.childId]);
    if (!child) throw new NotFoundError('کودک');
    if (actor.role === 'therapist' && child.owner_staff_id !== actor.staffId) {
      throw new ForbiddenError('تجویز بازی فقط برای مدیر یا درمانگرِ مسئول پرونده مجاز است');
    }
    let pkg: PackageRecord;
    try {
      pkg = await loadPackage(input.packageId, input.packageVersion);
    } catch {
      throw new ValidationError('بسته یا نسخه آن یافت نشد');
    }
    if (pkg.status !== 'published') throw new ValidationError('ارسال به دانش‌آموز فقط از بسته منتشرشده ممکن است');
    const goal = await db.queryOne<{ id: string; package_id: string }>(`SELECT id, package_id FROM game_goals WHERE id = ?`, [input.goalId]);
    if (!goal) throw new NotFoundError('هدف');
    if (goal.package_id !== input.packageId) throw new ValidationError('هدف به این بسته تعلق ندارد');
    if (input.pathwayId) {
      const path = await db.queryOne<{ id: string; student_id: string; status: string }>(
        `SELECT id, student_id, status FROM intervention_paths WHERE id = ? AND deleted_at IS NULL`,
        [input.pathwayId]
      );
      if (!path) throw new NotFoundError('مسیر مداخله');
      if (path.student_id !== input.childId) throw new ValidationError('مسیر مداخله به این کودک تعلق ندارد');
      if (path.status === 'closed') throw new ConflictError('مسیر بسته‌شده تجویز بازی نمی‌پذیرد');
    }
    if (input.doseOverride) {
      const keys = Object.keys(input.doseOverride);
      const allowed = ['days_per_week', 'minutes', 'max_missions_per_day', 'min_weeks'];
      if (keys.some((k) => !allowed.includes(k))) throw new ValidationError('کلید دوز ناشناخته است');
      if (keys.some((k) => typeof (input.doseOverride as Record<string, unknown>)[k] !== 'number')) {
        throw new ValidationError('مقادیر دوز باید عدد باشند');
      }
    }
    const id = crypto.randomUUID();
    const suggestedBy = input.suggestedBy ?? 'therapist';
    await db.execute(
      `INSERT INTO game_prescriptions (id, child_id, package_id, package_version, goal_id, pathway_id, dose_override,
        suggested_by, created_by, approved_by, approved_at, status) VALUES (?,?,?,?,?,?,?,?,?,?,?,'active')`,
      [id, input.childId, input.packageId, input.packageVersion, input.goalId, input.pathwayId ?? null,
        input.doseOverride ? JSON.stringify(input.doseOverride) : null, suggestedBy, actor.staffId, actor.staffId, isoOf(now())]
    );
    await audit.log({ actorId: actor.staffId, action: 'game_prescription_create', resourceType: 'game_prescription', resourceId: id });
    return (await loadPrescription(id))!;
  }

  async function loadPrescription(id: string): Promise<PrescriptionRecord | null> {
    const row = await db.queryOne<PrescriptionRow>(`SELECT * FROM game_prescriptions WHERE id = ?`, [id]);
    if (!row) return null;
    return prescriptionRowToRecord(row);
  }

  /* گام ۱.۳۰.۱۷ — محدودسازی درمانگر به دانش‌آموزان خودش (owner_staff_id) در مسیر بازی‌های تعاملی */
  async function assertChildScope(actor: AuthContext, childId: string): Promise<void> {
    if (actor.role !== 'therapist') return;
    const child = await db.queryOne<{ owner_staff_id: string | null }>(
      `SELECT owner_staff_id FROM students WHERE id = ?`, [childId]
    );
    if (!child) throw new NotFoundError('کودک');
    if (child.owner_staff_id !== actor.staffId) {
      throw new ForbiddenError('این کودک در پروندهٔ شما نیست — ارسال بازی و مشاهدهٔ نتایج فقط برای دانش‌آموزان خودتان مجاز است');
    }
  }

  async function assertPrescriptionScope(actor: AuthContext, prescriptionId: string): Promise<void> {
    if (actor.role !== 'therapist') return;
    const row = await db.queryOne<{ child_id: string }>(
      `SELECT child_id FROM game_prescriptions WHERE id = ?`, [prescriptionId]
    );
    if (!row) throw new NotFoundError('ارسال');
    await assertChildScope(actor, row.child_id);
  }

  function prescriptionRowToRecord(row: PrescriptionRow): PrescriptionRecord {
    return {
      id: row.id,
      childId: row.child_id,
      packageId: row.package_id,
      packageVersion: row.package_version,
      goalId: row.goal_id,
      pathwayId: row.pathway_id,
      doseOverride: parseJson(row.dose_override, null as PrescriptionRecord['doseOverride']),
      suggestedBy: row.suggested_by as PrescriptionRecord['suggestedBy'],
      approvedBy: row.approved_by,
      status: row.status,
      createdAt: row.created_at
    };
  }

  async function expireStaleMissions(): Promise<number> {
    try {
      const cutoff = isoOf(new Date(now().getTime() - STALE_SESSION_MS));
      const res = await db.execute(
        `UPDATE game_missions SET status = 'pending' WHERE status = 'in_progress' AND id IN
          (SELECT m.id FROM game_missions m JOIN game_sessions s ON s.mission_id = m.id
           WHERE s.state = 'child_active' AND s.last_activity_at < ?)`,
        [cutoff]
      );
      const changed = typeof res?.meta?.changes === 'number' ? res.meta.changes : 0;
      if (changed > 0) logger.info('games.sweep.stale_missions', { restored: changed });
      return changed;
    } catch (err) {
      logger.warn('games.sweep.failed', { error: err instanceof Error ? err.message : String(err) });
      return 0;
    }
  }

  async function maintenance(): Promise<{ swept_missions: number; removed_links: number; removed_preview_tokens: number }> {
    const sweptMissions = await expireStaleMissions();
    let removedLinks = 0;
    let removedPreviews = 0;
    const cutoff = isoOf(now());
    try {
      const links = await db.execute(`DELETE FROM game_links WHERE expires_at < ?`, [cutoff]);
      removedLinks = typeof links?.meta?.changes === 'number' ? links.meta.changes : 0;
    } catch (err) {
      logger.warn('games.maintenance.links.failed', { error: err instanceof Error ? err.message : String(err) });
    }
    try {
      const previews = await db.execute(`DELETE FROM game_preview_tokens WHERE expires_at < ?`, [cutoff]);
      removedPreviews = typeof previews?.meta?.changes === 'number' ? previews.meta.changes : 0;
    } catch (err) {
      logger.warn('games.maintenance.previews.failed', { error: err instanceof Error ? err.message : String(err) });
    }
    if (removedLinks > 0 || removedPreviews > 0) {
      logger.info('games.maintenance.done', { removed_links: removedLinks, removed_preview_tokens: removedPreviews });
    }
    return { swept_missions: sweptMissions, removed_links: removedLinks, removed_preview_tokens: removedPreviews };
  }

  async function listPrescriptions(query?: string | PrescriptionListQuery): Promise<PrescriptionListRecord[]> {
    // سوییپ مأموریت‌های رهاشده فقط در مسیر نگهداشت (maintenance → cron digest) انجام می‌شود؛ مسیرهای خواندن باید فقط‌خواندنی بمانند.
    const q: PrescriptionListQuery = typeof query === 'string' ? { childId: query } : (query ?? {});
    const limit = Math.min(Math.max(Math.trunc(q.limit ?? 50), 1), 200);
    const offset = Math.max(Math.trunc(q.offset ?? 0), 0);
    const where: string[] = [];
    const params: unknown[] = [];
    if (q.childId) { where.push('p.child_id = ?'); params.push(q.childId); }
    if (q.status) { where.push('p.status = ?'); params.push(q.status); }
    const whereSql = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';
    const rows = await db.query<PrescriptionListRow>(
      `SELECT p.*,
        (s.first_name || ' ' || s.last_name) AS child_name,
        g.title_fa AS goal_title_fa,
        pk.title_fa AS package_title_fa,
        (SELECT COUNT(*) FROM game_missions m WHERE m.prescription_id = p.id) AS mission_total,
        (SELECT COUNT(*) FROM game_missions m WHERE m.prescription_id = p.id AND m.status = 'done') AS mission_done,
        (SELECT COUNT(*) FROM game_missions m WHERE m.prescription_id = p.id AND m.status IN ('pending','in_progress')) AS mission_live
      FROM game_prescriptions p
      LEFT JOIN students s ON s.id = p.child_id
      LEFT JOIN game_goals g ON g.id = p.goal_id
      LEFT JOIN game_packages pk ON pk.id = p.package_id AND pk.version = p.package_version
      ${whereSql}
      ORDER BY p.created_at DESC
      LIMIT ${limit} OFFSET ${offset}`,
      params
    );
    return rows.map((row) => ({
      ...prescriptionRowToRecord(row),
      childName: row.child_name ?? null,
      packageTitleFa: row.package_title_fa ?? null,
      goalTitleFa: row.goal_title_fa ?? null,
      missionTotal: row.mission_total,
      missionDone: row.mission_done,
      missionLive: row.mission_live
    }));
  }

  async function listFollowups(): Promise<FollowupRow[]> {
    const today = tehranTodayYmd(now());
    const rows = await db.query<{
      id: string; child_id: string; child_name: string | null; package_id: string; package_version: string; goal_id: string;
      package_title_fa: string | null;
      goal_title_fa: string | null; status: string; created_at: string;
      mission_total: number; mission_done: number;
      pending_overdue: number; today_unlinked: number;
      last_session_at: string | null;
    }>(
      `SELECT p.id, p.child_id, p.package_id, p.package_version, p.goal_id, p.status, p.created_at,
        (s.first_name || ' ' || s.last_name) AS child_name,
        pk.title_fa AS package_title_fa,
        g.title_fa AS goal_title_fa,
        (SELECT COUNT(*) FROM game_missions m WHERE m.prescription_id = p.id) AS mission_total,
        (SELECT COUNT(*) FROM game_missions m WHERE m.prescription_id = p.id AND m.status = 'done') AS mission_done,
        (SELECT COUNT(*) FROM game_missions m WHERE m.prescription_id = p.id AND m.status = 'pending' AND m.scheduled_for < ?) AS pending_overdue,
        (SELECT COUNT(*) FROM game_missions m WHERE m.prescription_id = p.id AND m.status = 'pending' AND m.scheduled_for = ?
           AND NOT EXISTS (SELECT 1 FROM game_links l WHERE l.mission_id = m.id AND l.revoked_at IS NULL AND l.expires_at > ?)) AS today_unlinked,
        (SELECT MAX(x.started_at) FROM game_sessions x JOIN game_missions m2 ON m2.id = x.mission_id
           WHERE m2.prescription_id = p.id AND x.state IN ('child_done','closed')) AS last_session_at
      FROM game_prescriptions p
      LEFT JOIN students s ON s.id = p.child_id
      LEFT JOIN game_goals g ON g.id = p.goal_id
      LEFT JOIN game_packages pk ON pk.id = p.package_id AND pk.version = p.package_version
      WHERE p.status = 'active'
      ORDER BY p.created_at ASC
      LIMIT 200`,
      [today, today, isoOf(now())]
    );
    const nowT = now().getTime();
    const out: FollowupRow[] = [];
    for (const r of rows) {
      const reasons: FollowupReason[] = [];
      const anchor = r.last_session_at ?? r.created_at;
      const idleDays = anchor
        ? Math.max(0, Math.floor((nowT - new Date(anchor).getTime()) / (24 * 3600 * 1000)))
        : null;
      if (r.mission_total === 0) reasons.push('never_scheduled');
      if (r.mission_total > 0 && r.mission_done < r.mission_total && idleDays !== null && idleDays >= STALL_DAYS) reasons.push('stalled');
      if (r.pending_overdue > 0) reasons.push('pending_overdue');
      if (r.today_unlinked > 0) reasons.push('today_unlinked');
      if (reasons.length === 0) continue;
      out.push({
        prescriptionId: r.id,
        childId: r.child_id,
        childName: r.child_name,
        packageId: r.package_id,
        packageVersion: r.package_version,
        packageTitleFa: r.package_title_fa,
        goalId: r.goal_id,
        goalTitleFa: r.goal_title_fa,
        status: r.status,
        missionTotal: r.mission_total,
        missionDone: r.mission_done,
        pendingOverdue: r.pending_overdue,
        todayUnlinked: r.today_unlinked,
        idleDays,
        reasons
      });
    }
    out.sort((a, b) =>
      (b.idleDays ?? -1) - (a.idleDays ?? -1) ||
      b.pendingOverdue - a.pendingOverdue ||
      b.todayUnlinked - a.todayUnlinked
    );
    return out;
  }

  async function setPrescriptionStatus(id: string, action: 'pause' | 'resume' | 'stop' | 'complete', actor: AuthContext): Promise<PrescriptionRecord> {
    const row = await db.queryOne<PrescriptionRow>(`SELECT * FROM game_prescriptions WHERE id = ?`, [id]);
    if (!row) throw new NotFoundError('ارسال');
    await assertPrescriptionScope(actor, id);
    const to = { pause: 'paused', resume: 'active', stop: 'stopped', complete: 'completed' }[action];
    await db.execute(`UPDATE game_prescriptions SET status = ?, updated_at = datetime('now') WHERE id = ?`, [to, id]);
    await audit.log({
      actorId: actor.staffId, action: 'game_prescription_status', resourceType: 'game_prescription', resourceId: id,
      changes: { status: { from: row.status, to } }
    });
    return (await loadPrescription(id))!;
  }


  function missionRowToRecord(row: MissionRow): MissionRecord {
    return { id: row.id, prescriptionId: row.prescription_id, scheduledFor: row.scheduled_for, missionRef: row.mission_ref, status: row.status };
  }

  async function missionsOnDateForChild(childId: string, scheduledFor: string, statuses: string[]): Promise<number> {
    const row = await db.queryOne<{ n: number }>(
      `SELECT COUNT(*) AS n FROM game_missions m JOIN game_prescriptions p ON p.id = m.prescription_id
       WHERE p.child_id = ? AND m.scheduled_for = ? AND m.status IN (${statuses.map(() => '?').join(',')})`,
      [childId, scheduledFor, ...statuses]
    );
    return row?.n ?? 0;
  }

  async function scheduleMission(input: { prescriptionId: string; missionRef: string; scheduledFor: string }, actor: AuthContext): Promise<MissionRecord> {
    const rx = await loadPrescription(input.prescriptionId);
    if (!rx) throw new NotFoundError('ارسال');
    await assertPrescriptionScope(actor, input.prescriptionId);
    if (rx.status !== 'active') throw new ConflictError('ارسال فعال نیست');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(input.scheduledFor)) throw new ValidationError('تاریخ مأموریت باید YYYY-MM-DD باشد');
    const pkg = await loadPackage(rx.packageId, rx.packageVersion);
    const mission = pkg.body.missions.find((m) => m.id === input.missionRef);
    if (!mission) throw new ValidationError('مأموریت با این شناسه در بسته نیست');
    const pkgDose = await loadPackageDose(rx.packageId, rx.packageVersion, rx.doseOverride);
    const scheduled = await missionsOnDateForChild(rx.childId, input.scheduledFor, ['pending', 'in_progress', 'done']);
    if (scheduled >= pkgDose.max_missions_per_day) {
      throw new ConflictError('سقف مأموریت‌های این روز پر است');
    }
    const id = crypto.randomUUID();
    const capSql = `(SELECT COUNT(*) FROM game_missions m JOIN game_prescriptions p ON p.id = m.prescription_id
       WHERE p.child_id = ? AND m.scheduled_for = ? AND m.status IN ('pending','in_progress','done'))`;
    const inserted = await db.execute(
      `INSERT INTO game_missions (id, prescription_id, scheduled_for, mission_ref, status)
       SELECT ?,?,?,?, 'pending' WHERE ${capSql} < ?`,
      [id, input.prescriptionId, input.scheduledFor, input.missionRef, rx.childId, input.scheduledFor, pkgDose.max_missions_per_day]
    );
    if ((inserted?.meta?.changes ?? 0) === 0) throw new ConflictError('سقف مأموریت‌های این روز پر است');
    await audit.log({ actorId: actor.staffId, action: 'game_mission_schedule', resourceType: 'game_mission', resourceId: id });
    return missionRowToRecord((await db.queryOne<MissionRow>(`SELECT * FROM game_missions WHERE id = ?`, [id]))!);
  }

  async function loadPackageDose(packageId: string, packageVersion: string, override: Partial<{ days_per_week: number; minutes: number; max_missions_per_day: number; min_weeks: number }> | null): Promise<{ days_per_week: number; minutes: number; max_missions_per_day: number; min_weeks: number }> {
    const pkg = await loadPackage(packageId, packageVersion);
    return mergedDose(pkg.dose, override);
  }

  async function listMissions(prescriptionId: string): Promise<MissionRecord[]> {
    const rows = await db.query<MissionRow>(`SELECT * FROM game_missions WHERE prescription_id = ? ORDER BY scheduled_for, created_at`, [prescriptionId]);
    let titles = new Map<string, string>();
    const rx = await loadPrescription(prescriptionId);
    if (rx) {
      try {
        const pkg = await loadPackage(rx.packageId, rx.packageVersion);
        titles = new Map(pkg.body.missions.map((m) => [m.id, m.title ?? m.id]));
      } catch {}
    }
    const linkByMission = new Map<string, { jti: string; expiresAt: string }>();
    if (rows.length > 0) {
      const liveLinks: { mission_id: string; jti: string; expires_at: string }[] = [];
      for (const chunk of inParamChunks(rows.map((r) => r.id))) {
        liveLinks.push(...await db.query<{ mission_id: string; jti: string; expires_at: string }>(
          `SELECT mission_id, jti, expires_at FROM game_links
         WHERE mission_id IN (${inPlaceholders(chunk.length)}) AND revoked_at IS NULL AND expires_at > ?`,
          [...chunk, isoOf(now())]
        ));
      }
      for (const l of liveLinks) linkByMission.set(l.mission_id, { jti: l.jti, expiresAt: l.expires_at });
    }
    return rows.map((row) => ({
      ...missionRowToRecord(row),
      title: titles.get(row.mission_ref) ?? null,
      link: linkByMission.get(row.id) ?? null
    }));
  }


  async function issueLinkForMission(missionId: string, actor: AuthContext, ttlMinutes: number, opts: { revokeExistingLinks?: boolean } = {}): Promise<LinkIssueOutcome> {
    const missionRow = await db.queryOne<MissionRow>(`SELECT * FROM game_missions WHERE id = ?`, [missionId]);
    if (!missionRow) throw new NotFoundError('مأموریت');
    const rxRow = await db.queryOne<PrescriptionRow>(`SELECT * FROM game_prescriptions WHERE id = ?`, [missionRow.prescription_id]);
    if (!rxRow) throw new NotFoundError('ارسال');
    await assertChildScope(actor, rxRow.child_id);
    if (rxRow.status !== 'active') throw new ConflictError('ارسال فعال نیست');
    const today = tehranTodayYmd(now());
    if (missionRow.scheduled_for < today) {
      await db.execute(`UPDATE game_missions SET status = 'expired' WHERE id = ? AND status = 'pending'`, [missionId]);
      throw new ConflictError('مأموریت منقضی شده است');
    }
    if (missionRow.status === 'done' || missionRow.status === 'expired') {
      throw new ConflictError('این مأموریت قابل صدور لینک نیست');
    }
    const dose = await loadPackageDose(rxRow.package_id, rxRow.package_version, parseJson(rxRow.dose_override, null as PrescriptionRecord['doseOverride']));
    const executed = await missionsOnDateForChild(rxRow.child_id, missionRow.scheduled_for, ['in_progress', 'done']);
    if (executed >= dose.max_missions_per_day) {
      throw new ConflictError('سقف مأموریت‌های امروز پر است؛ پیام پایان آرام نشان داده می‌شود');
    }
    /* موج ۱.۲۷.۱۷۵ — حکم دور ۴: در نشست چندفعالیتی با دو برش از یک مأموریت (پله متفاوت)،
       صدور برش دوم نباید لینک برش نخست را باطل کند؛ پیش‌فرض رفتار کهن باقی است (صدور = باطل‌کردن لینک‌های قبلی همان مأموریت). */
    if (opts.revokeExistingLinks !== false) {
      await db.execute(`UPDATE game_links SET revoked_at = ? WHERE mission_id = ? AND revoked_at IS NULL`, [isoOf(now()), missionId]);
    }
    const jti = crypto.randomUUID();
    const secret = randomSecret();
    const token = `${jti}.${secret}`;
    const issuedAt = now();
    const endOfDay = tehranDayRange(missionRow.scheduled_for).end;
    const ttlEnd = new Date(issuedAt.getTime() + ttlMinutes * 60 * 1000);
    const expiresAt = new Date(Math.min(new Date(endOfDay).getTime(), ttlEnd.getTime()));
    const executedCapSql = `(SELECT COUNT(*) FROM game_missions m JOIN game_prescriptions p ON p.id = m.prescription_id
       WHERE p.child_id = ? AND m.scheduled_for = ? AND m.status IN ('in_progress','done'))`;
    const linkInserted = await db.execute(
      `INSERT INTO game_links (jti, mission_id, token_hash, issued_by, expires_at)
       SELECT ?,?,?,?,? WHERE ${executedCapSql} < ?`,
      [jti, missionId, await sha256Hex(token), actor.staffId, isoOf(expiresAt), rxRow.child_id, missionRow.scheduled_for, dose.max_missions_per_day]
    );
    if ((linkInserted?.meta?.changes ?? 0) === 0) {
      throw new ConflictError('سقف مأموریت‌های امروز پر است؛ پیام پایان آرام نشان داده می‌شود');
    }
    await audit.log({ actorId: actor.staffId, action: 'game_link_issue', resourceType: 'game_link', resourceId: jti });
    const base = deps.publicBaseUrl?.replace(/\/+$/, '') ?? '';
    return { jti, token, url: `${base}${LINK_URL_PATH}${token}`, expiresAt: isoOf(expiresAt) };
  }

  async function issueLink(missionId: string, actor: AuthContext): Promise<LinkIssueOutcome> {
    return issueLinkForMission(missionId, actor, linkTtlHours * 60);
  }

  async function revokeLink(jti: string, actor: AuthContext): Promise<{ ok: true }> {
    const row = await db.queryOne<LinkRow>(`SELECT * FROM game_links WHERE jti = ?`, [jti]);
    if (!row) throw new NotFoundError('لینک');
    await db.execute(`UPDATE game_links SET revoked_at = ? WHERE jti = ? AND revoked_at IS NULL`, [isoOf(now()), jti]);
    await audit.log({ actorId: actor.staffId, action: 'game_link_revoke', resourceType: 'game_link', resourceId: jti });
    return { ok: true };
  }


  interface PreviewTokenRow {
    jti: string;
    package_id: string;
    package_version: string;
    token_hash: string;
    issued_by: string;
    expires_at: string;
    revoked_at: string | null;
  }

  async function issuePreview(packageId: string, version: string, actor: AuthContext): Promise<PreviewIssueOutcome> {
    const row = await db.queryOne<{ id: string; version: string; status: string }>(
      `SELECT id, version, status FROM game_packages WHERE id = ? AND version = ?`, [packageId, version]
    );
    if (!row) throw new NotFoundError('بسته');
    if (row.status !== 'published') throw new ConflictError('پیش‌نمایش فقط برای بسته منتشرشده است');
    const jti = crypto.randomUUID();
    const token = `${jti}.${randomSecret()}`;
    const expiresAt = new Date(now().getTime() + PREVIEW_TTL_MINUTES * 60 * 1000);
    await db.execute(
      `INSERT INTO game_preview_tokens (jti, package_id, package_version, token_hash, issued_by, expires_at, created_at) VALUES (?,?,?,?,?,?,?)`,
      [jti, packageId, version, await sha256Hex(token), actor.staffId, isoOf(expiresAt), isoOf(now())]
    );
    await audit.log({ actorId: actor.staffId, action: 'game_preview_issue', resourceType: 'game_preview', resourceId: jti });
    const base = deps.publicBaseUrl?.replace(/\/+$/, '') ?? '';
    return { jti, token, url: `${base}${PREVIEW_URL_PATH}${token}`, expiresAt: isoOf(expiresAt) };
  }

  async function resolvePreview(token: string): Promise<PackageRecord | null> {
    const dot = token.indexOf('.');
    if (dot <= 0) return null;
    const row = await db.queryOne<PreviewTokenRow>(`SELECT * FROM game_preview_tokens WHERE jti = ?`, [token.slice(0, dot)]);
    if (!row) return null;
    if ((await sha256Hex(token)) !== row.token_hash) return null;
    if (row.revoked_at) return null;
    if (new Date(row.expires_at).getTime() <= now().getTime()) return null;
    const pkgRow = await db.queryOne<{ id: string; version: string; title_fa: string; evidence_level: string; dose_json: string; status: string; body_json: string; reviewed_by: string | null; reviewed_at: string | null; created_at: string }>(
      `SELECT * FROM game_packages WHERE id = ? AND version = ?`, [row.package_id, row.package_version]
    );
    if (!pkgRow || pkgRow.status !== 'published') return null;
    return packageRowToRecord(pkgRow);
  }

  async function previewState(token: string): Promise<PreviewStateView | null> {
    const pkg = await resolvePreview(token);
    if (!pkg) return null;
    const mission = previewMissionOf(pkg.body);
    if (!mission) return null;
    const mode: ProtocolMode = pkg.body.mode ?? 'training';
    const previewStageId = mode === 'training' && pkg.body.stages_enabled !== false ? 's1' : null;
    const snap = protocolSnapshotOf(protocolForAge(mode, null));
    // موج ۱.۲۷.۱۶۷ — حمله جاسوس‌ها محصول نهایی شد (دستور کارفرما: «مکانیک‌های ستاره/بازخورد حذف بشه») — سبد ستاره برای kind=scan
    // همچنان خاموش است. موج بازخورد خانم زمان‌زارعی («فیدبک نیمده») — نیمهٔ سبز/قرمزِ هر دست بازگشت:
    // پیش‌نمایش درمانگر هم عین تجربه کودک با بازخورد پایانی هر دست اجرا می‌شود؛ payload و دیگر بانک‌ها دست‌نخورده.
    if (mission.game === 'scan') {
      snap.behavior = { ...snap.behavior, star_basket: false, feedback_in_main: true };
    }
    return {
      packageTitle: pkg.titleFa,
      missionTitle: mission.title ?? mission.id,
      game: mission.game,
      hint: playHintOf(mission, previewStageId) ?? null,
      protocol: snap,
      mode
    };
  }

  async function previewItem(token: string, position: number): Promise<{ item: ItemView | null; progress: { done: number; total: number } }> {
    const pkg = await resolvePreview(token);
    if (!pkg) throw new NotFoundError('پیش‌نمایش');
    const mission = previewMissionOf(pkg.body);
    if (!mission) throw new NotFoundError('مأموریت در بسته');
    const mode: ProtocolMode = pkg.body.mode ?? 'training';
    const touchItems = (mission.items ?? []).filter((it) => it.type === 'touch_report');
    const hasProtocol = mode === 'assessment' || pkg.body.protocol != null;
    let seq: ReturnType<typeof parseSequenceRecord> = null;
    if (hasProtocol && touchItems.length >= 4) {
      const prot = protocolForAge(mode, null);
      const poolRatio = touchItems.length > 0
        ? touchItems.filter((it) => it.correct_touch === true).length / touchItems.length
        : null;
      seq = parseSequenceRecord(serializeSequence(generateSequence({
        seed: `preview:${pkg.id}@${pkg.version}`,
        count: touchItems.length,
        goRatio: poolRatio ?? prot.params.go_ratio.value,
        maxConsecutiveSame: prot.params.max_consecutive_same.value,
        blockSize: prot.params.block_size.value
      })));
    }
    const at = previewItemAt(mission, seq, position);
    let view = at.item ? toItemView(at.item) : null;
    if (view && view.type === 'touch_report' && mode === 'training' && pkg.body.stages_enabled !== false) {
      const authored = (mission.items ?? []).find((it) => it.id === view!.id);
      view = { ...view, stim: stageStimViewOf(authored?.stim, authored?.correct_touch === true, 's1') };
    }
    return { item: view, progress: at.progress };
  }

  async function previewFeedback(token: string, itemId: string, response: unknown, rtMs: number | null): Promise<AttemptFeedback> {
    const pkg = await resolvePreview(token);
    if (!pkg) throw new NotFoundError('پیش‌نمایش');
    const mission = previewMissionOf(pkg.body);
    if (!mission) throw new NotFoundError('مأموریت در بسته');
    const item = (mission.items ?? []).find((it) => it.id === itemId);
    if (!item) throw new ValidationError('آیتم به این بسته تعلق ندارد');
    const rt = typeof rtMs === 'number' && Number.isFinite(rtMs)
      ? (rtMs < 0 ? null : rtMs > MAX_RT_MS ? null : Math.round(rtMs))
      : null;
    const scored = scoreAttempt(item, mission, response, rt);
    return feedbackOf(item, scored.correct, response);
  }

  interface ResolvedLink {
    link: LinkRow;
    mission: MissionRow;
    rx: PrescriptionRow;
    pkg: PackageRecord;
    session: SessionRow | null;
  }

  async function resolveLink(token: string): Promise<ResolvedLink | null> {
    const dot = token.indexOf('.');
    if (dot <= 0) return null;
    const jti = token.slice(0, dot);
    const link = await db.queryOne<LinkRow>(`SELECT * FROM game_links WHERE jti = ?`, [jti]);
    if (!link) return null;
    const hash = await sha256Hex(token);
    if (hash !== link.token_hash) return null;
    const mission = await db.queryOne<MissionRow>(`SELECT * FROM game_missions WHERE id = ?`, [link.mission_id]);
    if (!mission) return null;
    const rx = await db.queryOne<PrescriptionRow>(`SELECT * FROM game_prescriptions WHERE id = ?`, [mission.prescription_id]);
    if (!rx) return null;
    const pkg = await loadPackage(rx.package_id, rx.package_version);
    /* موج ۱.۲۷.۱۷۵ — نشستِ خودِ این لینک اول، وگرنه قرارداد کهن (آخرین نشست مأموریت) — مایگریشن 0162:
       دو برش هم‌مأموریت با دو پله در یک نشست چندفعالیتی اکنون هرکدام نشست مستقل خود را می‌رانند. */
    const session = await db.queryOne<SessionRow>(
      `SELECT * FROM game_sessions WHERE mission_id = ? AND link_jti = ? ORDER BY created_at DESC LIMIT 1`,
      [mission.id, link.jti]
    ) ?? await db.queryOne<SessionRow>(
      `SELECT * FROM game_sessions WHERE mission_id = ? ORDER BY created_at DESC LIMIT 1`,
      [mission.id]
    );
    return { link, mission, rx, pkg, session };
  }

  function linkStateOf(res: ResolvedLink): PublicStateView['state'] {
    if (res.link.revoked_at) return 'revoked';
    if (new Date(res.link.expires_at).getTime() < now().getTime()) return 'expired';
    if (!res.session) return 'parent_pre';
    return res.session.state as PublicStateView['state'];
  }

  function missionConfigOf(res: ResolvedLink): MissionConfig {
    const m = res.pkg.body.missions.find((x) => x.id === res.mission.mission_ref);
    if (!m) throw new NotFoundError('مأموریت در بسته');
    return m;
  }

  function playHintOf(mission: MissionConfig, stageId: string | null = null): PublicStateView['playHint'] {
    const train = (mission.items ?? []).filter((it) => it.phase === 'train' && it.type === 'touch_report');
    const go = train.find((it) => it.correct_touch === true);
    const nogo = train.find((it) => it.correct_touch === false);
    const scanTrain = (mission.items ?? []).find((it) => it.phase === 'train' && it.type === 'scan');
    if (scanTrain && !go && !nogo) {
      const stim = (scanTrain.stim ?? {}) as Record<string, unknown>;
      const sig = typeof stim.signature === 'number' && Number.isInteger(stim.signature) && stim.signature > 0 ? stim.signature : 2;
      const label = typeof scanTrain.prompt === 'string' && scanTrain.prompt.trim() !== ''
        ? scanTrain.prompt
        : 'جاسوس‌ها ربات‌هایی با ' + sig + ' آنتن‌اند';
      return {
        go: { label: 'جاسوس — ربات ' + sig + ' آنتن', stim: stripAnswerKeys({ signature: sig }) },
        nogo: null,
        scan: { label, stim: stripAnswerKeys({ signature: sig }) }
      };
    }
    const newTrain = (mission.items ?? []).find((it) =>
      it.phase === 'train' && (it.type === 'stroop' || it.type === 'flanker' || it.type === 'nback'
        || it.type === 'corsi' || it.type === 'span' || it.type === 'simon'));
    if (newTrain && !go && !nogo) {
      const kindKey = newTrain.type as 'stroop' | 'flanker' | 'nback' | 'corsi' | 'span' | 'simon';
      const stim = stripAnswerKeys((newTrain.stim ?? {}) as Record<string, unknown>);
      const label = typeof newTrain.prompt === 'string' && newTrain.prompt.trim() !== '' ? newTrain.prompt : '';
      return {
        go: { label, stim },
        nogo: null,
        [kindKey]: { label, stim }
      };
    }
    if (!go && !nogo) return null;
    const goStim = stripAnswerKeys(stageStimViewOf(go?.stim, true, stageId));
    const nogoStim = nogo ? stripAnswerKeys(stageStimViewOf(nogo.stim, false, stageId)) : null;
    return {
      go: { label: stimLabelOf(goStim), stim: goStim },
      nogo: nogoStim ? { label: stimLabelOf(nogoStim), stim: nogoStim } : null
    };
  }

  async function childAgeOf(childId: string): Promise<number | null> {
    try {
      const row = await db.queryOne<{ birth_date: string | null }>(
        `SELECT birth_date FROM students WHERE id = ?`,
        [childId]
      );
      if (!row?.birth_date) return null;
      const bd = new Date(row.birth_date);
      if (Number.isNaN(bd.getTime())) return null;
      const age = Math.floor((now().getTime() - bd.getTime()) / (365.2425 * 24 * 3600 * 1000));
      return age >= 0 && age <= 25 ? age : null;
    } catch {
      return null;
    }
  }

  async function stateViewOf(res: ResolvedLink): Promise<PublicStateView> {
    const m = missionConfigOf(res);
    const kind = gameKindOf(m.game);
    const adherence = await db.queryOne<{ confirm2_at: string | null }>(`SELECT confirm2_at FROM game_adherence WHERE mission_id = ?`, [res.mission.id]);
    const state = linkStateOf(res);
    const mode: ProtocolMode = res.pkg.body.mode ?? 'training';
    const childAge = state === 'child_active' ? await childAgeOf(res.rx.child_id) : null;
    let snap = protocolSnapshotOf(protocolForAge(mode, childAge));
    if (kind === 'nback') snap = applyNbackProtocol(snap, bandForAge(childAge).band);
    let stage: StageDef | null = null;
    let progress: StageProgress | null = null;
    if (state === 'child_active' && mode === 'training') {
      const sctx = await stageContextOf(res.rx.id, childAge, res.pkg.body, kind, res.session?.stage_id ?? null);
      if (sctx) {
        stage = sctx.stage;
        progress = sctx.progress;
        snap = { ...snap, params: applyStageOverrides(snap.params, stage) };
      }
    }
    if (state === 'child_active' && mode === 'training' && res.pkg.body.protocol != null && res.pkg.body.adaptive_enabled !== false) {
      const { decision } = await latestAdaptiveDecisionOf(res.rx.id);
      if (decision?.change && decision.change.param === 'response_window_go_ms') {
        const offset = decision.change.to - decision.change.from;
        const w = Math.min(WINDOW_MAX_MS, Math.max(WINDOW_MIN_MS, Math.round(snap.params.response_window_go_ms + offset)));
        snap = { ...snap, params: { ...snap.params, response_window_go_ms: w } };
      }
    }
    /* موج ۱.۲۷.۱۷۸ — زنجیره R8-BL: ارزیابی روی پله ثابتِ رکورد پله‌یابی سنجیده می‌شود.
       فقط پارامترهای پروتکل هم‌تراز می‌شود؛ پله نه در state می‌آید، نه در صفحه (C1 دست‌نخورده). */
    if (state === 'child_active' && mode === 'assessment' && res.pkg.body.stages_enabled !== false) {
      const calStage = await assessmentCalibrationOf(res);
      if (calStage) snap = { ...snap, params: applyStageOverrides(snap.params, calStage) };
    }
    let stageResult: PublicStateView['playStageResult'] = undefined;
    if (state === 'child_done' && mode === 'training' && res.session?.stage_id && res.pkg.body.stages_enabled !== false) {
      const sum = parseJson<{ stage?: { id?: string; index?: number; title_fa?: string; passed?: boolean; stars?: number } } | null>(res.session.summary_json, null);
      const st = sum?.stage;
      if (st && typeof st.stars === 'number' && typeof st.index === 'number') {
        const prog = stageProgressOfKind(kind, await stageHistoryOf(res.rx.id));
        const next = stageByIndex('7-12', st.index + 1, kind);
        stageResult = {
          id: st.id ?? res.session.stage_id,
          index: st.index,
          title_fa: st.title_fa ?? 'مرحله',
          stars: st.stars,
          passed: st.passed === true,
          next_title_fa: next ? next.title_fa : null,
          stars_total: prog.stars_total
        };
      }
    }
    let resumeMeta: PublicStateView['playResume'] = null;
    if (state === 'child_active' && res.session) {
      try {
        const doneRow = await db.queryOne<{ n: number }>(
          `SELECT COUNT(*) AS n FROM game_attempts WHERE session_id = ?`, [res.session.id]);
        const doneN = doneRow?.n ?? 0;
        if (doneN > 0) {
          const inStg = (it: MissionItem): boolean => itemInStageFor(kind, it, res.session!.stage_id);
          resumeMeta = { done: doneN, total: (m.items ?? []).filter(inStg).length };
        }
      } catch { resumeMeta = null; }
    }
    let parentPost: PublicStateView['parentPost'] = undefined;
    if (state === 'parent_post') {
      try {
        const weekAgoIso = isoOf(new Date(now().getTime() - 7 * 24 * 60 * 60 * 1000));
        const weekRow = await db.queryOne<{ n: number }>(
          `SELECT COUNT(*) AS n FROM game_sessions s JOIN game_missions mm ON mm.id = s.mission_id
           WHERE mm.prescription_id = ? AND s.started_at >= ?`, [res.rx.id, weekAgoIso]);
        const todayRow = res.session
          ? await db.queryOne<{ n: number }>(
              `SELECT COUNT(*) AS n FROM game_attempts WHERE session_id = ?`, [res.session.id])
          : null;
        const parentCopy = (res.pkg.body.parent_copy ?? {}) as Record<string, unknown>;
        const afterFa = typeof parentCopy.after === 'string' && parentCopy.after.trim() !== ''
          ? parentCopy.after.trim()
          : 'فردا یک مأموریت تازه در راه است؛ هر روز چند دقیقه کافی است.';
        parentPost = {
          sessions_week: weekRow?.n ?? 0,
          attempts_today: todayRow?.n ?? 0,
          tomorrow_fa: afterFa
        };
      } catch { parentPost = undefined; }
    }
    return {
      state,
      missionRef: m.id,
      missionTitle: m.title ?? m.id,
      packageTitle: res.pkg.titleFa,
      playGame: m.game,
      expiresAt: res.link.expires_at,
      validity: res.session ? (res.session.validity as PublicStateView['validity']) : undefined,
      adherenceConfirmed: adherence?.confirm2_at != null,
      parentCopyBefore: typeof (res.pkg.body.parent_copy as Record<string, unknown> | undefined)?.before === 'string'
        ? ((res.pkg.body.parent_copy as Record<string, unknown>).before as string) : null,
      ...(state === 'child_active' ? {
        playHint: playHintOf(m, res.session?.stage_id ?? stage?.id ?? null),
        playProtocol: snap,
        playResume: resumeMeta,
        ...(stage && progress ? {
          playStage: {
            id: stage.id, index: stage.index, total: STAGE_TOTAL,
            title_fa: stage.title_fa, goal_fa: stage.goal_fa, difficulty: stage.difficulty,
            best_stars: progress.best[stage.id]?.stars ?? 0
          }
        } : {})
      } : {}),
      ...(stageResult ? { playStageResult: stageResult } : {}),
      ...(parentPost ? { parentPost } : {})
    };
  }

  async function requireActiveToken(token: string): Promise<ResolvedLink> {
    const res = await resolveLink(token);
    if (!res) throw new NotFoundError('این پیوند پیدا نشد');
    const state = linkStateOf(res);
    if (state === 'revoked') throw new ConflictError('این پیوند باطل شده است');
    if (state === 'expired') throw new ConflictError('این پیوند منقضی شده است');
    return res;
  }

  function requireSessionIn(res: ResolvedLink, states: string[]): SessionRow {
    if (!res.session) throw new ConflictError('جلسه آغاز نشده است');
    if (!states.includes(res.session.state)) throw new ConflictError('گذار وضعیت مجاز نیست');
    return res.session;
  }


  async function getState(token: string): Promise<PublicStateView> {
    const res = await resolveLink(token);
    if (!res) throw new NotFoundError('این پیوند پیدا نشد');
    return stateViewOf(res);
  }

  async function latestAdaptiveDecisionOf(prescriptionId: string): Promise<{ decision: AdaptiveDecision | null; history: AdaptiveSessionInput[] }> {
    try {
      const rows = await db.query<{ adaptive_json: string | null; summary_json: string | null; validity: string; id: string }>(
        `SELECT s.adaptive_json, s.summary_json, s.validity, s.id
         FROM game_sessions s JOIN game_missions m ON m.id = s.mission_id
         WHERE m.prescription_id = ?
         ORDER BY s.created_at DESC LIMIT 10`,
        [prescriptionId]
      );
      let decision: AdaptiveDecision | null = null;
      const history: AdaptiveSessionInput[] = [];
      for (const r of rows) {
        if (r.adaptive_json) {
          const d = parseJson<AdaptiveDecision | null>(r.adaptive_json, null);
          if (d && typeof d.action === 'string') decision = d;
        }
        const sum = parseJson<{ totals?: Record<string, number>; pct?: Record<string, number | null>; rt?: { median: number | null; cv: number | null }; behavior?: { premature_total?: number } } | null>(r.summary_json, null);
        if (sum && sum.totals && sum.pct) {
          history.push({
            session_id: r.id,
            validity: (r.validity as 'valid' | 'partial' | 'invalid') ?? 'valid',
            correct_go_pct: sum.pct.correct_go ?? null,
            correct_nogo_pct: sum.pct.correct_nogo ?? null,
            commission_pct: sum.pct.commission ?? null,
            omission_pct: sum.pct.omission ?? null,
            median_rt: sum.rt?.median ?? null,
            rt_cv: sum.rt?.cv ?? null,
            premature_total: sum.behavior?.premature_total ?? 0
          });
        }
      }
      return { decision, history };
    } catch {
      return { decision: null, history: [] };
    }
  }

  async function stageHistoryOf(prescriptionId: string): Promise<StageHistoryRow[]> {
    try {
      const rows = await db.query<{ stage_id: string | null; validity: string; summary_json: string | null }>(
        `SELECT s.stage_id, s.validity, s.summary_json
         FROM game_sessions s JOIN game_missions m ON m.id = s.mission_id
         WHERE m.prescription_id = ? AND s.stage_id IS NOT NULL AND s.summary_json IS NOT NULL
         ORDER BY s.created_at ASC`,
        [prescriptionId]
      );
      return rows.map((r) => stageHistoryRowOfChildSession(r));
    } catch {
      return [];
    }
  }

  /* موج ۱.۲۷.۱۷۸ — رکورد پله‌یابی به‌کودک (نه به‌نسخه تجویز) برای زنجیره R8-BL:
     سنجش ارزیابی باید روی پله ثابتِ ثبت‌شده تمرین بنشیند و تاریخچه تمرین می‌تواند در نسخه تجویزی دیگر باشد.
     برش زمانی started_at جلسه ارزیابی: قرارداد «پله ثابت» از لحظه آغاز سنجش قفل می‌شود و در طول نشست جابه‌جا نمی‌شود.
     نوع بازی در ستون جدول نیست — از مأموریت‌های بدنه بسته هر تجویز خوانده می‌شود تا فقط هم‌نوع‌ها وارد رکورد شوند.
     موج نهایی‌ساز r10 — واکشی مشترک برای شکستن الگوی N+1: پرس‌وجوی جلسات و بسته‌ها یک‌بار بیرون حلقه kind انجام می‌شود
     و پالایش هم‌نوع‌ها در حافظه با stageFindingRowsOfGame خالص (عین رفتار پیشین، از جمله fallback گونوگوی ارجاع ناشناخته). */
  async function stageFindingDataOfChild(childId: string, beforeIso: string): Promise<{ rows: StageChildSessionRow[]; gameOfRef: Map<string, string> }> {
    try {
      const rows = await db.query<StageChildSessionRow>(
        `SELECT s.stage_id, s.validity, s.summary_json, m.mission_ref, p.package_id, p.package_version
         FROM game_sessions s
         JOIN game_missions m ON m.id = s.mission_id
         JOIN game_prescriptions p ON p.id = m.prescription_id
         WHERE p.child_id = ? AND s.stage_id IS NOT NULL AND s.summary_json IS NOT NULL AND s.created_at <= ?
         ORDER BY s.created_at ASC`,
        [childId, beforeIso]
      );
      if (rows.length === 0) return { rows: [], gameOfRef: new Map() };
      const pkgRows = await db.query<{ package_id: string; version: string; body_json: string }>(
        `SELECT DISTINCT pk.id AS package_id, pk.version, pk.body_json
         FROM game_packages pk
         JOIN game_prescriptions p ON p.package_id = pk.id AND p.package_version = pk.version
         WHERE p.child_id = ?`,
        [childId]
      );
      const gameOfRef = new Map<string, string>();
      for (const pk of pkgRows) {
        const body = parseJson<{ missions?: Array<{ id?: string; game?: string }> } | null>(pk.body_json, null);
        for (const m of body?.missions ?? []) {
          if (m && typeof m.id === 'string') gameOfRef.set(stageGameRefKeyOf(pk.package_id, pk.version, m.id), String(m.game ?? ''));
        }
      }
      return { rows, gameOfRef };
    } catch {
      return { rows: [], gameOfRef: new Map() };
    }
  }

  async function stageFindingRowsOfChild(childId: string, kind: GameKind, beforeIso: string): Promise<StageHistoryRow[]> {
    const { rows, gameOfRef } = await stageFindingDataOfChild(childId, beforeIso);
    return stageFindingRowsOfGame(rows, gameOfRef, kind);
  }

  /* موج ۱.۲۷.۱۷۸ — کالیبراسیون ارزیابی روی پله ثابتِ رکورد پله‌یابی (R8-BL).
     پله هرگز به ارزیابی نمایش داده نمی‌شود (C1 پابرجا) — فقط پارامترهای پروتکل هم‌تراز پله ثابت می‌شود
     و برچسب آن در summary_json پایان می‌نشیند تا خط پایه پله‌محور بالاخره رکورد پله داشته باشد. */
  async function assessmentCalibrationOf(res: ResolvedLink): Promise<StageDef | null> {
    try {
      if (res.pkg.body.stages_enabled === false) return null;
      const session = res.session;
      if (!session) return null;
      const cut = session.started_at ?? isoOf(now());
      const kind = gameKindOf(missionConfigOf(res).game);
      const band = bandForAge(await childAgeOf(res.rx.child_id)).band;
      const finding = stageFindingOfKind(kind, band, await stageFindingRowsOfChild(res.rx.child_id, kind, cut));
      if (finding.fixed_index === null) return null;
      return stageByIndex(band, finding.fixed_index, kind);
    } catch {
      return null;
    }
  }

  async function stageContextOf(
    prescriptionId: string,
    childAge: number | null,
    body: { stages_enabled?: boolean },
    kind: GameKind = 'gonogo',
    fixedStageId: string | null = null
  ): Promise<{ progress: StageProgress; stage: StageDef; finding: StageFinding } | null> {
    if (body.stages_enabled === false) return null;
    const band = bandForAge(childAge).band;
    const history = await stageHistoryOf(prescriptionId);
    const progress = stageProgressOfKind(kind, history);
    /* موج ۱.۲۷.۱۷۸ — R8-BL: سقف مردود=۲ روی پله جاری، کاهش خودکار یک پله با کف ۱ و سقف باند */
    const finding = stageFindingOfKind(kind, band, history);
    const stage = fixedStageId ? stageById(band, fixedStageId, kind) : stageByIndex(band, finding.proposal_index, kind);
    if (!stage) return null;
    return { progress, stage, finding };
  }

  function normalizeGroupId(raw: string | undefined | null): string | undefined {
    if (raw === undefined || raw === null || raw === '') return undefined;
    const v = String(raw).trim();
    if (!SESSION_GROUP_ID_PATTERN.test(v)) {
      throw new ValidationError('شناسه گروه جلسه باید ۸ تا ۶۴ نویسه لاتین، رقم یا خط تیره باشد');
    }
    return v;
  }

  async function nextGroupIndexOf(groupId: string): Promise<number> {
    const row = await db.queryOne<{ n: number }>(
      `SELECT COUNT(*) AS n FROM game_sessions WHERE session_group_id = ?`, [groupId]
    );
    return row?.n ?? 0;
  }

  async function stampSessionGroup(sessionId: string, groupId: string, current: SessionRow | null): Promise<void> {
    if (current?.session_group_id) return;
    const hasIndex = current?.activity_index !== null && current?.activity_index !== undefined;
    const idx = hasIndex ? (current?.activity_index as number) : await nextGroupIndexOf(groupId);
    await db.execute(
      `UPDATE game_sessions SET session_group_id = ?, activity_index = COALESCE(activity_index, ?) WHERE id = ?`,
      [groupId, idx, sessionId]
    );
  }

  async function sessionSeedOf(res: ResolvedLink, sessionId: string, pinnedStageId?: string): Promise<{ mode: ProtocolMode; sequenceJson: string | null; stageId: string | null }> {
    const mode: ProtocolMode = res.pkg.body.mode ?? 'training';
    const mission = missionConfigOf(res);
    const touchItems = (mission.items ?? []).filter((it) => it.type === 'touch_report');
    const hasProtocol = mode === 'assessment' || res.pkg.body.protocol != null;
    const poolGo = touchItems.filter((it) => it.correct_touch === true).length;
    const poolRatio = touchItems.length > 0 ? poolGo / touchItems.length : null;
    let stageId: string | null = null;
    if (mode === 'training') {
      const sctx = await stageContextOf(res.rx.id, await childAgeOf(res.rx.child_id), res.pkg.body, gameKindOf(mission.game));
      stageId = sctx?.stage.id ?? null;
      /* موج ۱.۲۷.۱۷۵ — پله پین‌شده درمانگر بر گزاره خودکار پیشرفت می‌نشیند؛
         وجود پله برای kind/باند سنی در createSessionGroup پیش از صدور لینک اعتبارسنجی شده است. */
      if (pinnedStageId) stageId = pinnedStageId;
    }
    let sequenceJson: string | null = null;
    const missionKind = gameKindOf(mission.game);
    if (missionKind === 'nback') {
      const flowItems = (mission.items ?? []).filter((it) => itemInStageFor(missionKind, it, stageId));
      const trainCount = flowItems.filter((it) => it.phase === 'train').length;
      const probeSuffix = flowItems.slice(trainCount);
      const anchors = probeSuffix
        .map((it, i) => ((it.stim ?? {}) as Record<string, unknown>).rot_start === true ? i : -1)
        .filter((i) => i >= 0);
      const offset = nbackRotationOffsetOf(sessionId, anchors);
      sequenceJson = serializeNbackRotation({
        kind: 'nback', v: 1, seed: sessionId,
        train_count: trainCount, probe_count: probeSuffix.length, offset
      });
    } else if (hasProtocol && touchItems.length >= 4) {
      const prot = protocolForAge(mode, await childAgeOf(res.rx.child_id));
      const seq = generateSequence({
        seed: sessionId,
        count: touchItems.length,
        goRatio: poolRatio ?? prot.params.go_ratio.value,
        maxConsecutiveSame: prot.params.max_consecutive_same.value,
        blockSize: prot.params.block_size.value
      });
      sequenceJson = serializeSequence(seq);
    }
    return { mode, sequenceJson, stageId };
  }

  async function start(token: string, sessionGroupId?: string): Promise<PublicStateView> {
    const groupRef = normalizeGroupId(sessionGroupId);
    const res = await requireActiveToken(token);
    if (res.session) {
      if (res.session.state === 'child_active') {
        if (groupRef) await stampSessionGroup(res.session.id, groupRef, res.session);
        return stateViewOf(res);
      }
      if (res.session.state !== 'parent_pre') throw new ConflictError('گذار وضعیت مجاز نیست');
    }
    const rxStatusOk = res.rx.status === 'active';
    if (!rxStatusOk) throw new ConflictError('ارسال فعال نیست');
    if (res.session && res.session.state === 'parent_pre') {
      if (groupRef) await stampSessionGroup(res.session.id, groupRef, res.session);
      const nowIso = isoOf(now());
      const flipped = await db.execute(
        `UPDATE game_sessions SET state = 'child_active', started_at = COALESCE(started_at, ?), last_activity_at = ? WHERE id = ? AND state = 'parent_pre'`,
        [nowIso, nowIso, res.session.id]
      );
      if ((flipped?.meta?.changes ?? 0) === 0) {
        return stateViewOf((await resolveLink(token))!);
      }
      await db.execute(`UPDATE game_missions SET status = 'in_progress' WHERE id = ? AND status = 'pending'`, [res.mission.id]);
      const fresh = await resolveLink(token);
      return stateViewOf(fresh!);
    }
    if (!res.session) {
      const id = crypto.randomUUID();
      const seed = await sessionSeedOf(res, id);
      const nowIso = isoOf(now());
      const groupIdx = groupRef ? await nextGroupIndexOf(groupRef) : null;
      const inserted = await db.execute(
        `INSERT INTO game_sessions (id, mission_id, state, validity, purpose, sequence_json, stage_id, started_at, last_activity_at, session_group_id, activity_index, link_jti)
         SELECT ?,?,'child_active','valid',?,?,?,?,?,?,?,?
         WHERE NOT EXISTS (SELECT 1 FROM game_sessions WHERE mission_id = ? AND link_jti = ?)`,
        [id, res.mission.id, seed.mode, seed.sequenceJson, seed.stageId, nowIso, nowIso, groupRef ?? null, groupIdx, res.link.jti, res.mission.id, res.link.jti]
      );
      if ((inserted?.meta?.changes ?? 0) === 0) {
        return stateViewOf((await resolveLink(token))!);
      }
    }
    await db.execute(`UPDATE game_missions SET status = 'in_progress' WHERE id = ? AND status = 'pending'`, [res.mission.id]);
    const fresh = await resolveLink(token);
    return stateViewOf(fresh!);
  }

  async function nextItem(token: string): Promise<{ item: ItemView | null; progress: { done: number; total: number } }> {
    const res = await requireActiveToken(token);
    const session = requireSessionIn(res, ['child_active']);
    const mission = missionConfigOf(res);
    const kind = gameKindOf(mission.game);
    const attempts = await db.query<AttemptRow>(`SELECT * FROM game_attempts WHERE session_id = ?`, [session.id]);
    const doneIds = new Set(attempts.map((a) => a.item_id));
    const inStage = (it: MissionItem): boolean => itemInStageFor(kind, it, session.stage_id);
    const stageItems = (mission.items ?? []).filter(inStage);
    const total = stageItems.length;
    const unansweredOf = (pred: (it: MissionItem) => boolean): MissionItem | undefined =>
      stageItems.find((it) => !doneIds.has(it.id) && pred(it));

    const seq = parseSequenceRecord(session.sequence_json);
    let next: MissionItem | undefined;
    if (seq && doneIds.size < seq.trials.length) {
      const kindTrial = seq.trials[doneIds.size].kind;
      next = unansweredOf((it) => (it.correct_touch === true) === (kindTrial === 'go'))
        ?? unansweredOf(() => true);
    }
    if (!next) {
      const rot = kind === 'nback' ? parseNbackRotation(session.sequence_json) : null;
      const flow = rot
        ? nbackOrderedItems(stageItems, { train_count: rot.train_count, offset: rot.offset })
        : stageItems;
      next = flow.find((it) => !doneIds.has(it.id));
    }

    await db.execute(`UPDATE game_sessions SET last_activity_at = ? WHERE id = ?`, [isoOf(now()), session.id]);

    let view: ItemView | null = null;
    if (next) {
      let display = next;
      if (next.type === 'touch_report' && (res.pkg.body.mode ?? 'training') === 'training' && res.pkg.body.stages_enabled !== false) {
        display = { ...next, stim: stageStimViewOf(next.stim, next.correct_touch === true, session.stage_id) };
      }
      if (next.type === 'scan' && (res.pkg.body.mode ?? 'training') === 'training' && res.pkg.body.stages_enabled !== false) {
        const s = (next.stim ?? {}) as Record<string, unknown>;
        const wave = scanStageWaveMs(typeof s.wave_ms === 'number' ? s.wave_ms : null, session.stage_id);
        if (wave !== null) display = { ...next, stim: { ...s, wave_ms: wave } };
      }
      view = toItemView(display);
    }
    return { item: view, progress: { done: doneIds.size, total } };
  }

  async function submitAttempt(token: string, draft: AttemptDraftInput): Promise<AttemptFeedback> {
    const res = await requireActiveToken(token);
    const session = requireSessionIn(res, ['child_active']);
    const mission = missionConfigOf(res);
    const item = mission.items.find((it) => it.id === draft.item_id);
    if (!item) throw new ValidationError('آیتم به این مأموریت تعلق ندارد');
    if (!draft.idem_key || draft.idem_key.length > 100) throw new ValidationError('idem_key لازم است');
    const rtMs = typeof draft.rt_ms === 'number' && Number.isFinite(draft.rt_ms)
      ? (draft.rt_ms < 0 ? null : draft.rt_ms > MAX_RT_MS ? null : Math.round(draft.rt_ms))
      : null;
    const scored = scoreAttempt(item, mission, draft.response, rtMs);
    const evidence = trialEvidenceOf(draft.response);
    const existing = await db.queryOne<AttemptRow>(`SELECT * FROM game_attempts WHERE session_id = ? AND idem_key = ?`, [session.id, draft.idem_key]);
    if (existing) return feedbackOf(item, existing.correct === 1, parseJson(existing.response_json, {}));
    const answered = await db.queryOne<{ correct: number | null; response_json: string }>(
      `SELECT correct, response_json FROM game_attempts WHERE session_id = ? AND item_id = ?`,
      [session.id, item.id]
    );
    if (answered) return feedbackOf(item, answered.correct === 1, parseJson(answered.response_json, {}));
    const insertAttempt = (idemKey: string): Promise<unknown> => db.execute(
      `INSERT INTO game_attempts (id, session_id, item_id, phase, response_json, correct, rt_ms, rt_valid, idem_key,
          presented_at_ms, frame_drops, max_frame_delta_ms, touch_count, premature_count, multiple_count,
          out_of_surface_count, window_ms, created_at)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      [crypto.randomUUID(), session.id, item.id, item.phase, JSON.stringify(draft.response ?? {}), scored.correct ? 1 : 0,
        scored.rtMs, scored.rtValid ? 1 : 0, idemKey,
        evidence.presented_at_ms, evidence.frame_drops, evidence.max_frame_delta_ms, evidence.touch_count,
        evidence.premature_count, evidence.multiple_count, evidence.out_of_surface_count, evidence.window_ms,
        isoOf(now())]
    );
    try {
      await insertAttempt(draft.idem_key);
    } catch (err) {
      const winner = await db.queryOne<AttemptRow>(
        `SELECT * FROM game_attempts WHERE session_id = ? AND (idem_key = ? OR item_id = ?)
         ORDER BY created_at LIMIT 1`,
        [session.id, draft.idem_key, item.id]
      );
      if (winner) return feedbackOf(item, winner.correct === 1, parseJson(winner.response_json, {}));
      await insertAttempt(`srv-${crypto.randomUUID()}`);
    }
    await db.execute(`UPDATE game_sessions SET last_activity_at = ? WHERE id = ?`, [isoOf(now()), session.id]);
    return feedbackOf(item, scored.correct, draft.response);
  }

  type AttemptEvidenceRow = {
    presented_at_ms: number | null; frame_drops: number | null; max_frame_delta_ms: number | null;
    touch_count: number | null; premature_count: number | null; multiple_count: number | null;
    out_of_surface_count: number | null; window_ms: number | null;
  };

  function attemptEvidenceOf(a: AttemptRow): AttemptEvidenceRow {
    return {
      presented_at_ms: a.presented_at_ms ?? null,
      frame_drops: a.frame_drops ?? null,
      max_frame_delta_ms: a.max_frame_delta_ms ?? null,
      touch_count: a.touch_count ?? null,
      premature_count: a.premature_count ?? null,
      multiple_count: a.multiple_count ?? null,
      out_of_surface_count: a.out_of_surface_count ?? null,
      window_ms: a.window_ms ?? null
    };
  }

  function trialEvidenceOf(response: unknown): AttemptEvidenceRow {
    const res = (response ?? {}) as Record<string, unknown>;
    const intOf = (v: unknown): number | null =>
      typeof v === 'number' && Number.isFinite(v) && v >= 0 && v < 1e9 ? Math.round(v) : null;
    return {
      presented_at_ms: intOf(res.presented_at),
      frame_drops: intOf(res.frame_drops),
      max_frame_delta_ms: intOf(res.max_frame_delta),
      touch_count: intOf(res.touch_count),
      premature_count: intOf(res.premature_count),
      multiple_count: intOf(res.multiple_count),
      out_of_surface_count: intOf(res.out_of_surface_count),
      window_ms: intOf(res.window_ms)
    };
  }

  function feedbackOf(item: MissionItem, correct: boolean, response: unknown): AttemptFeedback {
    if (item.phase === 'probe') {
      return { recorded: true, phase: 'probe' };
    }
    const touched = (response ?? {}) === Object(response)
      ? (response as Record<string, unknown>).touched === true
      : false;
    const message = item.type === 'touch_report' && correct && !touched
      ? FEEDBACK_WITHHOLD
      : item.type === 'numline' && correct
        ? (numlineFeedbackOf(item, true, response) ?? FEEDBACK_OK)
        : item.type === 'scan' && correct
          ? SCAN_FB_ALL
          : correct
            ? FEEDBACK_OK
            : FEEDBACK_RETRY;
    return {
      recorded: true,
      phase: 'train',
      correct,
      answer_display: correct ? null : (item.type === 'scan' ? scanMissedCsv(item, response) : answerDisplayOf(item)),
      message,
      replay_audio: !correct
    };
  }

  async function finish(token: string, sessionEvidence?: SessionEvidenceFromClient): Promise<{ state: PublicStateView; metrics: SessionMetricOutcome[] }> {
    const res = await requireActiveToken(token);
    if (res.session && res.session.state === 'child_done') {
      return { state: await stateViewOf(res), metrics: parseJson<SessionMetricOutcome[]>(res.session.metrics_json, []) };
    }
    const session = requireSessionIn(res, ['child_active']);
    const mission = missionConfigOf(res);
    const attempts = await db.query<AttemptRow>(`SELECT * FROM game_attempts WHERE session_id = ? ORDER BY created_at`, [session.id]);
    const nowIso = isoOf(now());

    const finishKind = gameKindOf(mission.game);
    const finishStage = finishKind !== 'gonogo'
      ? stageById('7-12', session.stage_id, finishKind)
      : null;
    const finishTotal = finishStage
      ? mission.items.filter((it) => itemInStageFor(finishKind, it, finishStage.id)).length
      : mission.items.length;
    const activity = [res.session?.started_at ?? null, ...attempts.map((a) => a.created_at), nowIso]
      .filter((v): v is string => typeof v === 'string')
      .map((v) => new Date(v).getTime());
    const validity = decideValidity(activity, attempts.length, finishTotal);

    const metricIds = mission.metrics && mission.metrics.length > 0 ? mission.metrics : [mission.metric];
    const scoredRows = attempts.map((a) => ({
      a,
      scored: scoreAttempt(
        mission.items.find((it) => it.id === a.item_id) ?? ({ id: a.item_id, phase: 'probe', type: 'choice' } as MissionItem),
        mission,
        parseJson(a.response_json, {}),
        a.rt_ms
      )
    }));
    const probeScored = scoredRows.filter((r) => r.a.phase === 'probe').map((r) => r.scored);
    const summary = summarizeAttempts(
      scoredRows.map((r) => r.scored),
      scoredRows.map((r) => attemptEvidenceOf(r.a)),
      protocolForAge(res.pkg.body.mode ?? 'training', null).params.block_size.value
    );
    const metrics: SessionMetricOutcome[] = [];
    const higherIsBetterById = new Map<string, boolean>();
    for (const metricId of metricIds) {
      const metricRow = (await db.queryOne<RegistryMetric>(`SELECT id, title_fa, unit, higher_is_better != 0 AS higher_is_better, source, formula FROM game_metrics WHERE id = ?`, [metricId]))
        ?? ENGINE_METRICS.find((m) => m.id === metricId) ?? null;
      if (!metricRow) continue;
      const value = computeMetricValue(metricRow.formula, probeScored);
      if (value !== null && Number.isFinite(value)) {
        metrics.push({ metricId: metricRow.id, value, unit: metricRow.unit, probeCount: probeScored.length, injected: false });
        // ستون higher_is_better در بانک 0/1 است ولی تایپ آن boolean است — صادقانه باریک می‌کنیم
        const hb = metricRow.higher_is_better as unknown as boolean | number;
        higherIsBetterById.set(metricRow.id, hb === true || hb === 1);
      }
    }

    if (metrics.length > 0 && res.rx.pathway_id && deps.injectPathProbe) {
      const actor = await staffActorOf(res.rx.created_by);
      if (actor) {
        for (const outcome of metrics) {
          if (higherIsBetterById.get(outcome.metricId) !== true) {
            logger.warn('games.probe.inject_skipped_lower_is_better', { metric: outcome.metricId, session_id: session.id });
            continue;
          }
          try {
            await deps.injectPathProbe(res.rx.pathway_id, {
              metric: outcome.metricId,
              value: outcome.value,
              unit: unitFa(outcome.unit),
              takenAt: nowIso,
              note: `بازی «${mission.title ?? mission.id}» — جلسه بازی ${session.id.slice(0, 8)}${validity === 'partial' ? ' (ناقص)' : ''} — خودکار`
            }, actor);
            outcome.injected = true;
          } catch (err) {
            logger.warn('games.probe.inject_failed', { error: err instanceof Error ? err.message : String(err) });
          }
        }
      }
    }

    const idleGapMax = activity.length > 1
      ? Math.max(...activity.slice(1).map((t, i) => t - activity[i]))
      : null;
    const quality = assessQuality({
      validity,
      total_items: finishTotal,
      done_items: attempts.length,
      idle_gap_max_ms: idleGapMax,
      pause_count: typeof sessionEvidence?.pause_count === 'number' && Number.isFinite(sessionEvidence.pause_count) ? Math.max(0, Math.round(sessionEvidence.pause_count)) : null,
      pause_total_ms: typeof sessionEvidence?.pause_total_ms === 'number' && Number.isFinite(sessionEvidence.pause_total_ms) ? Math.max(0, Math.round(sessionEvidence.pause_total_ms)) : null,
      out_of_surface_total: summary.behavior.out_of_surface_total,
      premature_total: summary.behavior.premature_total,
      frame_drops_total: summary.behavior.frame_drops_total,
      max_frame_delta_ms: summary.behavior.max_frame_delta_ms,
      evidence_coverage: summary.behavior.evidence_coverage,
      rt_floor_violations: attempts.filter((a) => a.rt_valid === 0).length
    });
    const sessionMode: ProtocolMode = res.pkg.body.mode ?? 'training';
    const stagesOn = sessionMode === 'training' && res.pkg.body.stages_enabled !== false;
    const ageFin = stagesOn ? await childAgeOf(res.rx.child_id) : null;
    const sessionKind = gameKindOf(mission.game);
    const sessionStage = stagesOn && session.stage_id
      ? stageById(bandForAge(ageFin).band, session.stage_id, sessionKind)
      : null;
    let summaryBody: unknown = summary;
    let stageInfo: ActivityStageInfo | null = null;
    if (sessionStage && validity === 'valid') {
      const outcome = stageOutcomeFor(sessionKind, summary);
      const evidence = buildEvidenceDossier(sessionKind, summary, outcome.passed);
      stageInfo = {
        id: sessionStage.id,
        index: sessionStage.index,
        title_fa: sessionStage.title_fa,
        passed: outcome.passed,
        stars: outcome.stars
      };
      summaryBody = {
        ...summary,
        evidence,
        stage: {
          id: sessionStage.id,
          index: sessionStage.index,
          title_fa: sessionStage.title_fa,
          passed: outcome.passed,
          stars: outcome.stars,
          rules_version: STAGE_RULES_VERSION
        }
      };
    }
    /* موج ۱.۲۷.۱۷۸ — برچسب کالیبراسیون R8-BL در پایان ارزیابی: خط پایه پله‌محور رکورد پله می‌گیرد.
      پله از همان برش started_at مشتق می‌شود که پارامترهای اجرا با آن هم‌تراز شده‌اند — قرارداد «پله ثابت». */
    if (sessionMode === 'assessment' && res.pkg.body.stages_enabled !== false) {
      const calStage = await assessmentCalibrationOf(res);
      if (calStage) {
        summaryBody = {
          ...(summaryBody as Record<string, unknown>),
          calibration: {
            stage_id: calStage.id,
            stage_index: calStage.index,
            title_fa: calStage.title_fa,
            goal_fa: calStage.goal_fa,
            rules_version: STAGE_RULES_VERSION,
            source: 'R8-BL'
          }
        };
      }
    }
    await db.execute(
      `UPDATE game_sessions SET state = 'child_done', validity = ?, ended_at = ?, last_activity_at = ?, metrics_json = ?, summary_json = ?, quality_json = ? WHERE id = ?`,
      [validity, nowIso, nowIso, metrics.length > 0 ? JSON.stringify(metrics) : null, JSON.stringify(summaryBody), serializeQuality(quality), session.id]
    );
    try {
      const resultsAge = stagesOn ? ageFin : await childAgeOf(res.rx.child_id);
      const aggregate = aggregateActivity({
        kind: sessionKind,
        mission_ref: mission.id,
        mission_title_fa: mission.title ?? null,
        scored: scoredRows.map((r) => r.scored),
        evidence: scoredRows.map((r) => attemptEvidenceOf(r.a)),
        stage: stageInfo,
        activity_index: session.activity_index ?? null,
        block_size: protocolForAge(sessionMode, null).params.block_size.value
      });
      const aged = scoreActivityForAge(aggregate, resultsAge);
      const result = combineSessionActivities({
        activities: [aged],
        purpose: sessionMode === 'assessment' ? 'assessment' : 'training',
        validity,
        quality_verdict: quality.verdict,
        age: resultsAge
      });
      const dateFa = session.started_at ? jalaliLabel(tehranYmdOf(session.started_at)) : null;
      const payload = {
        engine_version: RESULTS_ENGINE_VERSION,
        session_result: result,
        activity_lines_fa: [activityLineFa(aged)],
        session_line_fa: sessionLineFa(result, dateFa),
        trend_lines_fa: [] as string[],
        disclaimer_fa: RESULTS_DISCLAIMER_FA
      };
      await db.execute(
        `UPDATE game_sessions SET results_json = ?, results_version = ? WHERE id = ?`,
        [JSON.stringify(payload), RESULTS_ENGINE_VERSION, session.id]
      );
    } catch (err) {
      logger.warn('games.results.write_failed', { session_id: session.id, error: err instanceof Error ? err.message : String(err) });
    }
    const adaptiveEnabled = sessionMode === 'training' && res.pkg.body.protocol != null && res.pkg.body.adaptive_enabled !== false;
    if (adaptiveEnabled) {
      const prot = protocolForAge('training', ageFin);
      const stageBase = sessionStage
        ? applyStageOverrides(
            Object.fromEntries(Object.entries(prot.params).map(([k, v]) => [k, v.value])),
            sessionStage
          ).response_window_go_ms
        : prot.params.response_window_go_ms.value;
      const { decision: priorDecision, history } = await latestAdaptiveDecisionOf(res.rx.id);
      const current = applyAdaptiveLevel(
        { response_window_go_ms: stageBase, level: 0 },
        priorDecision
      );
      const decision = decideAdaptive(history, current, { adaptiveEnabled: prot.behavior.adaptive });
      await db.execute(`UPDATE game_sessions SET adaptive_json = ? WHERE id = ?`, [
        serializeDecision(decision, session.id, 'training'), session.id
      ]);
    }
    await db.execute(`UPDATE game_missions SET status = 'done' WHERE id = ?`, [res.mission.id]);
    const fresh = await resolveLink(token);
    return { state: await stateViewOf(fresh!), metrics };
  }

  function unitFa(unit: RegistryMetric['unit'] | undefined): string | null {
    switch (unit) {
      case 'percent': return 'درصد';
      case 'count': return 'تعداد';
      case 'ms': return 'میلی‌ثانیه';
      case 'score': return 'امتیاز';
      default: return null;
    }
  }

  async function staffActorOf(staffId: string): Promise<AuthContext | null> {
    const row = await db.queryOne<{ id: string; email: string; role: string; full_name: string }>(
      `SELECT id, email, COALESCE(role_ext, role) AS role, full_name FROM staff WHERE id = ? AND active = 1`,
      [staffId]
    );
    if (!row) return null;
    return { staffId: row.id, email: row.email, role: row.role as AuthContext['role'], displayName: row.full_name };
  }

  async function parentGate(token: string, solve: boolean): Promise<PublicStateView> {
    const res = await requireActiveToken(token);
    const session = requireSessionIn(res, solve ? ['parent_gate'] : ['child_done']);
    await db.execute(`UPDATE game_sessions SET state = ?, last_activity_at = ? WHERE id = ?`,
      [solve ? 'parent_post' : 'parent_gate', isoOf(now()), session.id]);
    const fresh = await resolveLink(token);
    return stateViewOf(fresh!);
  }

  async function confirm(token: string): Promise<PublicStateView> {
    const res = await requireActiveToken(token);
    const session = requireSessionIn(res, ['parent_post']);
    const adherence = await db.queryOne<{ confirm1_at: string | null; confirm2_at: string | null }>(
      `SELECT confirm1_at, confirm2_at FROM game_adherence WHERE mission_id = ?`,
      [res.mission.id]
    );
    const nowIso = isoOf(now());
    if (!adherence || adherence.confirm1_at === null) {
      await db.execute(
        `INSERT INTO game_adherence (mission_id, confirm1_at) VALUES (?, ?)
         ON CONFLICT(mission_id) DO UPDATE SET confirm1_at = COALESCE(game_adherence.confirm1_at, excluded.confirm1_at)`,
        [res.mission.id, nowIso]
      );
    } else if (adherence.confirm2_at === null) {
      await db.execute(`UPDATE game_adherence SET confirm2_at = ? WHERE mission_id = ?`, [nowIso, res.mission.id]);
      await db.execute(`UPDATE game_sessions SET state = 'closed', last_activity_at = ? WHERE id = ?`, [nowIso, session.id]);
    }
    const fresh = await resolveLink(token);
    return stateViewOf(fresh!);
  }

  async function getSessionDetail(missionId: string): Promise<{ sessions: unknown[]; attempts: unknown[] }> {
    const sessions = await db.query<SessionRow>(`SELECT * FROM game_sessions WHERE mission_id = ? ORDER BY created_at DESC`, [missionId]);
    const sessionIds = sessions.map((s) => s.id);
    const attempts: AttemptRow[] = [];
    for (const chunk of inParamChunks(sessionIds)) {
      attempts.push(...await db.query<AttemptRow>(
        `SELECT * FROM game_attempts WHERE session_id IN (${inPlaceholders(chunk.length)}) ORDER BY created_at`,
        chunk
      ));
    }
    return {
      sessions: sessions.map((s) => ({
        id: s.id, state: s.state, validity: s.validity, purpose: s.purpose ?? 'training',
        startedAt: s.started_at, endedAt: s.ended_at,
        sequence: s.sequence_json ? parseJson<unknown>(s.sequence_json, null) : null,
        metrics: parseJson<unknown>(s.metrics_json, null),
        summary: s.summary_json ? parseJson<unknown>(s.summary_json, null) : null,
        quality: s.quality_json ? parseJson<unknown>(s.quality_json, null) : null
      })),
      attempts: attempts.map((a) => ({
        id: a.id, sessionId: a.session_id, itemId: a.item_id, phase: a.phase,
        response: stripAnswerKeys(parseJson(a.response_json, {})),
        correct: a.correct === null ? null : a.correct === 1,
        rtMs: a.rt_ms, rtValid: a.rt_valid === 1, createdAt: a.created_at,
        evidence: attemptEvidenceOf(a)
      }))
    };
  }

  async function getChildReport(childId: string): Promise<ChildGameReport> {
    const sessions = await db.query<SessionRow & { mission_ref: string; package_id: string; package_version: string }>(
      `SELECT s.*, m.mission_ref, p.package_id, p.package_version
       FROM game_sessions s
       JOIN game_missions m ON m.id = s.mission_id
       JOIN game_prescriptions p ON p.id = m.prescription_id
       WHERE p.child_id = ? AND s.state IN ('child_done','closed')
       ORDER BY s.created_at`,
      [childId]
    );
    const missionRows = await db.query<{ id: string; mission_ref: string; prescription_id: string }>(
      `SELECT id, mission_ref, prescription_id FROM game_missions WHERE prescription_id IN
        (SELECT id FROM game_prescriptions WHERE child_id = ?)`,
      [childId]
    );
    const missionRefOf = new Map(missionRows.map((m) => [m.id, m.mission_ref]));
    /* عنوان فارسی مأموریت از بدنه بسته همان ارسال — الگوی listMissions؛ کش per (بسته،نسخه) */
    const titleCache = new Map<string, Map<string, string>>();
    const missionTitlesOf = async (packageId: string, packageVersion: string): Promise<Map<string, string>> => {
      const key = `${packageId}@${packageVersion}`;
      let titles = titleCache.get(key);
      if (!titles) {
        titles = new Map<string, string>();
        try {
          const pkg = await loadPackage(packageId, packageVersion);
          titles = new Map(pkg.body.missions.map((m) => [m.id, m.title ?? m.id]));
        } catch {}
        titleCache.set(key, titles);
      }
      return titles;
    };
    const sessionIds = sessions.map((s) => s.id);
    const attempts: AttemptRow[] = [];
    for (const chunk of inParamChunks(sessionIds)) {
      attempts.push(...await db.query<AttemptRow>(
        `SELECT * FROM game_attempts WHERE session_id IN (${inPlaceholders(chunk.length)}) ORDER BY created_at`,
        chunk
      ));
    }

    const reportSessions: ReportSession[] = [];
    const comparisonInput: Array<{ session_id: string; started_at: string | null; metrics: SessionMetricOutcome[] | null }> = [];
    for (const s of sessions) {
      const sessAttempts = attempts.filter((a) => a.session_id === s.id);
      const metrics = parseJson<SessionMetricOutcome[] | null>(s.metrics_json, null);
      comparisonInput.push({ session_id: s.id, started_at: s.started_at, metrics });
      const raw: ReportRawAttempt[] = sessAttempts.map((a) => ({
        item_id: a.item_id,
        phase: (a.phase as 'train' | 'probe') ?? 'train',
        response: stripAnswerKeys(parseJson(a.response_json, {})),
        correct: a.correct === null ? null : a.correct === 1,
        rt_ms: a.rt_ms,
        rt_valid: a.rt_valid === 1,
        created_at: a.created_at,
        evidence: attemptEvidenceOf(a)
      }));
      const quality = parseJson<{ verdict?: string } | null>(s.quality_json ?? null, null);
      const titles = await missionTitlesOf(s.package_id, s.package_version);
      reportSessions.push({
        session_id: s.id,
        mission_ref: missionRefOf.get(s.mission_id) ?? '',
        mission_title: titles.get(missionRefOf.get(s.mission_id) ?? '') ?? '',
        purpose: s.purpose ?? 'training',
        started_at: s.started_at,
        computed: {
          session_id: s.id,
          purpose: s.purpose ?? 'training',
          validity: (s.validity as SessionValidity) ?? 'valid',
          quality_verdict: quality?.verdict ?? 'unknown',
          started_at: s.started_at,
          ended_at: s.ended_at,
          summary: parseJson<unknown>(s.summary_json ?? null, null),
          metrics
        },
        raw: {
          attempt_count: raw.length,
          attempts: raw,
          sequence: s.sequence_json ? parseJson<unknown>(s.sequence_json, null) : null
        },
        adaptive: s.adaptive_json ? parseJson<unknown>(s.adaptive_json, null) : null
      });
    }

    return {
      child_id: childId,
      generated_at: isoOf(now()),
      session_count: reportSessions.length,
      sessions: reportSessions,
      comparison: buildComparison(comparisonInput),
      review: buildReviewItems(reportSessions),
      review_rules: { ...REVIEW_RULES_SUMMARY },
      disclaimer: 'no_clinical_conclusion'
    };
  }

  async function auditReportExport(childId: string, format: string, actor: AuthContext): Promise<void> {
    await audit.log({
      actorId: actor.staffId,
      action: 'game_report_export',
      resourceType: 'game_report',
      resourceId: childId,
      changes: { format: { from: null, to: format === 'csv' || format === 'html' ? format : 'json' } }
    });
  }

  function stageInfoOf(row: SessionRow): ActivityStageInfo | null {
    const sum = parseJson<{ stage?: { id?: string; index?: number; title_fa?: string; passed?: boolean; stars?: number } } | null>(row.summary_json ?? null, null);
    const st = sum?.stage;
    if (!st || typeof st.index !== 'number' || typeof st.stars !== 'number') return null;
    return {
      id: st.id ?? row.stage_id ?? '',
      index: st.index,
      title_fa: st.title_fa ?? 'مرحله',
      passed: st.passed === true,
      stars: st.stars
    };
  }

  function groupStageInfoOf(row: SessionRow): SessionGroupStageInfo | null {
    const st = stageInfoOf(row);
    return st ? { id: st.id, index: st.index, title_fa: st.title_fa, passed: st.passed, stars: st.stars } : null;
  }

  function qualityVerdictOf(row: SessionRow): QualityVerdict {
    const q = parseJson<{ verdict?: string } | null>(row.quality_json ?? null, null);
    const v = q?.verdict;
    return v === 'needs_caution' || v === 'incomplete_or_invalid' ? v : 'explainable';
  }

  async function pkgForSession(row: { prescription_id: string }, pkgCache: Map<string, PackageRecord>): Promise<PackageRecord> {
    const rx = await db.queryOne<PrescriptionRow>(`SELECT * FROM game_prescriptions WHERE id = ?`, [row.prescription_id]);
    if (!rx) throw new NotFoundError('ارسال');
    const key = `${rx.package_id}@${rx.package_version}`;
    let pkg = pkgCache.get(key);
    if (!pkg) {
      pkg = await loadPackage(rx.package_id, rx.package_version);
      pkgCache.set(key, pkg);
    }
    return pkg;
  }

  async function activityOfSession(
    row: SessionRow & { mission_ref: string },
    age: number | null,
    pkg: PackageRecord
  ): Promise<AgeScoredActivity> {
    const mission = pkg.body.missions.find((m) => m.id === row.mission_ref);
    if (!mission) throw new NotFoundError('مأموریت در بسته');
    const attempts = await db.query<AttemptRow>(`SELECT * FROM game_attempts WHERE session_id = ? ORDER BY created_at`, [row.id]);
    const scored = attempts.map((a) => scoreAttempt(
      mission.items.find((it) => it.id === a.item_id) ?? ({ id: a.item_id, phase: 'probe', type: 'choice' } as MissionItem),
      mission,
      parseJson(a.response_json, {}),
      a.rt_ms
    ));
    const aggregate = aggregateActivity({
      kind: gameKindOf(mission.game),
      mission_ref: row.mission_ref,
      mission_title_fa: mission.title ?? null,
      scored,
      evidence: attempts.map((a) => attemptEvidenceOf(a)),
      stage: stageInfoOf(row),
      activity_index: row.activity_index ?? null,
      block_size: DEFAULT_BLOCK_SIZE
    });
    return scoreActivityForAge(aggregate, age);
  }

  async function previousSessionRowOf(row: { prescription_id: string; mission_ref: string; id: string }): Promise<(SessionRow & { mission_ref: string }) | null> {
    return db.queryOne<SessionRow & { mission_ref: string }>(
      `SELECT s.*, m.mission_ref FROM game_sessions s JOIN game_missions m ON m.id = s.mission_id
       WHERE m.prescription_id = ? AND m.mission_ref = ? AND s.id <> ?
         AND s.state IN ('child_done','closed') AND s.validity <> 'invalid'
         AND s.rowid < (SELECT rowid FROM game_sessions WHERE id = ?)
       ORDER BY s.rowid DESC LIMIT 1`,
      [row.prescription_id, row.mission_ref, row.id, row.id]
    );
  }

  function sessionArcadeOf(ref: string): { slug: string; titleFa: string } | null {
    return SESSION_ARCADE_GAMES.find((g) => g.slug === ref) ?? null;
  }

  async function createSessionGroup(input: { childId: string; items: SessionLinkItemInput[]; goalId?: string | null; appointmentId?: string | null }, actor: AuthContext): Promise<SessionGroupIssueOutcome> {
    const child = await db.queryOne<{ id: string }>(`SELECT id FROM students WHERE id = ? AND active = 1`, [input.childId]);
    if (!child) throw new NotFoundError('کودک');
    await assertChildScope(actor, input.childId);
    /* موج D-4 — پیوند اختیاری هدف درمانی/نوبت؛ رشته خالی همان بدون‌پیوند است (بدون اعتبارسنجی وجود ردیف:
       صدور لینک نباید به ترتیب‌های بیرونی گره بخورد — ستون‌های 0166 بدون REFERENCES هستند) */
    const goalId = typeof input.goalId === 'string' && input.goalId.trim() !== '' ? input.goalId.trim() : null;
    const appointmentId = typeof input.appointmentId === 'string' && input.appointmentId.trim() !== '' ? input.appointmentId.trim() : null;
    const items = Array.isArray(input.items) ? input.items : [];
    if (items.length < 1 || items.length > SESSION_GROUP_MAX_ITEMS) {
      throw new ValidationError('نشست با ۱ تا ۶ فعالیت ساخته می‌شود');
    }
    for (const it of items) {
      if (!it || typeof it.ref !== 'string' || it.ref.trim() === '' || it.ref.length > 64) {
        throw new ValidationError('شناسه فعالیت نامعتبر است');
      }
      if (!Number.isInteger(it.slot) || it.slot < 0 || it.slot > 2) throw new ValidationError('اسلات فعالیت باید ۰ تا ۲ باشد');
      if (!Number.isInteger(it.order) || it.order < 0 || it.order > 5) throw new ValidationError('ترتیب فعالیت باید ۰ تا ۵ باشد');
      if (it.stage_id !== undefined && it.stage_id !== null && !STAGE_ID_PATTERN.test(it.stage_id)) {
        throw new ValidationError('پله فعالیت باید s1 تا s6 باشد');
      }
    }
    /* موج ۱.۲۷.۱۷۵ — کلید تکراری‌ستیزی حکم دور ۴ (مدل A+C): arcade=ref (قفل تکرار arcade تا موج ۳ حفظ می‌شود)،
       kind/pkg=ref:stage_id — دو برش از یک تمرین با پله متفاوت دو آیتم مستقل است؛ هم‌پله یا دو بی‌پله تکراری رد می‌شود. */
    const seenKeys = new Set<string>();
    const ordered = items.map((it) => {
      const ref = it.ref.trim();
      const stageId = it.stage_id ?? null;
      const key = sessionArcadeOf(ref) ? `a:${ref}` : stageId ? `k:${ref}|${stageId}` : `k:${ref}`;
      if (seenKeys.has(key)) throw new ValidationError('فعالیت تکراری در نشست مجاز نیست');
      seenKeys.add(key);
      return { ref, slot: it.slot, order: it.order, stage_id: stageId };
    }).sort((a, b) => a.order - b.order);
    const groupId = crypto.randomUUID();
    const today = tehranTodayYmd(now());
    const addresses: SessionLinkAddress[] = [];
    /* موج ۱.۲۷.۱۷۵ — گام پیش‌حل مأموریت: ردیف مأموریت هر آیتم pkg پیش از هر صدوری resolve می‌شود تا
       هم اعتبارسنجی پله پین‌شده پیش از صدور توکن ممکن شود و هم برش‌های هم‌مأموریت (دو پله از یک تمرین)
       صدورشان لینک یکدیگر را باطل نکند. پیام «مأموریت یافت نشد» عین کهن و پیش از هر نوشتن است. */
    const missionRows = new Map<number, MissionRow>();
    const missionIdCount = new Map<string, number>();
    for (let i = 0; i < ordered.length; i++) {
      const item = ordered[i];
      if (sessionArcadeOf(item.ref)) continue;
      let missionRow = await db.queryOne<MissionRow>(
        `SELECT m.* FROM game_missions m JOIN game_prescriptions p ON p.id = m.prescription_id
         WHERE p.child_id = ? AND m.mission_ref = ? AND p.status = 'active' AND m.status IN ('pending','in_progress')
         ORDER BY CASE WHEN m.scheduled_for >= ? THEN 0 ELSE 1 END, m.scheduled_for, m.created_at LIMIT 1`,
        [input.childId, item.ref, today]
      );
      if (!missionRow) {
        missionRow = await db.queryOne<MissionRow>(
          `SELECT m.* FROM game_missions m JOIN game_prescriptions p ON p.id = m.prescription_id
           WHERE p.child_id = ? AND p.package_id = ? AND p.status = 'active' AND m.status IN ('pending','in_progress')
           ORDER BY CASE WHEN m.scheduled_for >= ? THEN 0 ELSE 1 END, m.scheduled_for, m.created_at LIMIT 1`,
          [input.childId, item.ref, today]
        );
      }
      if (!missionRow) throw new ValidationError(`برای فعالیت «${item.ref}» مأموریت زمان‌بندی‌شده‌ای یافت نشد`);
      missionRows.set(i, missionRow);
      missionIdCount.set(missionRow.id, (missionIdCount.get(missionRow.id) ?? 0) + 1);
    }
    const multiCutMissionIds = new Set(
      [...missionIdCount.entries()].filter(([, n]) => n > 1).map(([id]) => id)
    );
    for (let i = 0; i < ordered.length; i++) {
      const item = ordered[i];
      const arcade = sessionArcadeOf(item.ref);
      if (arcade) {
        const bridgeToken = randomSecret();
        const bridgeHash = await sha256Hex(bridgeToken);
        const bridgeExpiresAt = isoOf(new Date(now().getTime() + SESSION_LINK_TTL_MINUTES * 60000));
        await db.execute(
          `INSERT INTO arcade_bridge_tokens (token_hash, group_id, child_id, game_slug, activity_index, issued_by, expires_at)
           VALUES (?,?,?,?,?,?,?)`,
          [bridgeHash, groupId, input.childId, item.ref, i, actor.staffId, bridgeExpiresAt]
        );
        const arcadeBase = `${SESSION_ARCADE_URL_PREFIX}${item.ref}/`;
        addresses.push({
          index: i,
          ref: item.ref,
          slot: item.slot,
          order: item.order,
          type: 'arcade',
          mission_id: null,
          session_id: null,
          token: null,
          url: `${arcadeBase}${arcadeBase.includes('?') ? '&' : '?'}bridge=${bridgeToken}&ai=${i}`,
          expires_at: null,
          no_record: true
        });
        continue;
      }
      const missionRow = missionRows.get(i);
      if (!missionRow) throw new NotFoundError('مأموریت');
      const sessionId = crypto.randomUUID();
      const rx = await db.queryOne<PrescriptionRow>(`SELECT * FROM game_prescriptions WHERE id = ?`, [missionRow.prescription_id]);
      if (!rx) throw new NotFoundError('ارسال');
      const pkg = await loadPackage(rx.package_id, rx.package_version);
      /* موج ۱.۲۷.۱۷۵ — اعتبارسنجی پله پین‌شده پیش از صدور هر توکن؛ ارزیابی هرگز stage_id نمی‌گیرد (C1 مایگریشن 0096). */
      if (item.stage_id) {
        const mission = pkg.body.missions.find((m) => m.id === missionRow.mission_ref);
        if (!mission) throw new NotFoundError('مأموریت در بسته');
        const kind = gameKindOf(mission.game);
        if ((pkg.body.mode ?? 'training') !== 'training') throw new ValidationError('انتخاب پله فقط برای تمرین آموزشی معنا دارد');
        if (pkg.body.stages_enabled === false) throw new ValidationError('این تمرین پله‌بندی ندارد');
        const band = bandForAge(await childAgeOf(input.childId)).band;
        if (!stageById(band, item.stage_id, kind)) throw new ValidationError('پله انتخابی برای این تمرین وجود ندارد');
      }
      const outcome = await issueLinkForMission(missionRow.id, actor, SESSION_LINK_TTL_MINUTES, { revokeExistingLinks: !multiCutMissionIds.has(missionRow.id) });
      const linkRow = await db.queryOne<LinkRow>(`SELECT * FROM game_links WHERE jti = ?`, [outcome.jti]);
      if (!linkRow) throw new NotFoundError('لینک');
      const seed = await sessionSeedOf({ link: linkRow, mission: missionRow, rx, pkg, session: null }, sessionId, item.stage_id ?? undefined);
      await db.execute(
        `INSERT INTO game_sessions (id, mission_id, state, validity, purpose, sequence_json, stage_id, session_group_id, activity_index, link_jti, goal_id, appointment_id)
         VALUES (?,?,'parent_pre','valid',?,?,?,?,?,?,?,?)`,
        [sessionId, missionRow.id, seed.mode, seed.sequenceJson, seed.stageId, groupId, i, outcome.jti, goalId, appointmentId]
      );
      addresses.push({
        index: i,
        ref: item.ref,
        slot: item.slot,
        order: item.order,
        type: 'pkg',
        mission_id: missionRow.id,
        session_id: sessionId,
        token: outcome.token,
        url: outcome.url,
        expires_at: outcome.expiresAt,
        no_record: false
      });
    }
    await audit.log({
      actorId: actor.staffId,
      action: 'game_session_group_issue',
      resourceType: 'game_session_group',
      resourceId: groupId,
      changes: { items: { from: null, to: ordered.length } }
    });
    const firstTokened = addresses.find((a) => a.token) ?? null;
    return {
      session_id: groupId,
      token: firstTokened?.token ?? '',
      seq: addresses,
      expires_at: firstTokened?.expires_at ?? '',
      goal_id: goalId,
      appointment_id: appointmentId
    };
  }

  /* موج D-4 «ارسال بازی به دانش‌آموز» — چت‌های ولیّ (الگوی guardianChatsOf بانک تمرین و case-events):
     اتصال بات (bot_links) ∪ تنظیم اطلاع‌رسانی (notification_prefs با کانال بله)؛ یکتا با Set */
  async function guardianChatsOf(studentId: string): Promise<string[]> {
    const linkRows = await db.query<{ chat_id: string }>(
      `SELECT DISTINCT chat_id FROM bot_links
        WHERE student_id = ? AND status = 'linked' AND chat_id IS NOT NULL`,
      [studentId]
    );
    const prefRows = await db.query<{ chat_id: string }>(
      `SELECT chat_id FROM notification_prefs
        WHERE student_id = ? AND chat_id IS NOT NULL AND channel = 'bale'`,
      [studentId]
    );
    return [...new Set([...linkRows.map((r) => r.chat_id), ...prefRows.map((r) => r.chat_id)])];
  }

  function absoluteUrlOf(url: string): string {
    if (!url.startsWith('/')) return url;
    const base = deps.publicBaseUrl?.replace(/\/+$/, '') ?? '';
    return `${base}${url}`;
  }

  /* موج D-4 «ارسال بازی به دانش‌آموز» — پیام فارسی با عنوان بازی‌ها و لینک تازه‌صادر.
     توکن پل و لینک مأموریت فقط هش‌شده می‌نشینند و از زمان ساخت بازسازی‌شدنی نیستند؛ پس در هر ارسال
     برای هر آیتم توکن تازه با همان TTL صدور نشست صادر می‌شود (همان مکانیک ساخت گروه) تا پیام لینکِ
     واقعاً کارکنان بدهد و مهلت آن با تاریخ جلالی در پیام بیاید. بدون چت متصل خطا نیست —
     { sent:false, targets:0 } با کد ۲۰۰ می‌آید (قرارداد D-4: هشدار UI + لینک کپی‌شدنی). */
  async function sendSessionLink(sessionId: string, input: { note?: string | null }, actor: AuthContext): Promise<SessionLinkSendOutcome> {
    if (!notifyFn) throw new ConflictError('سرویس اعلان در دسترس نیست');
    const clean = typeof sessionId === 'string' ? sessionId.trim() : '';
    if (clean === '' || !SESSION_GROUP_ID_PATTERN.test(clean)) throw new ValidationError('شناسه نشست نامعتبر است');
    const note = typeof input?.note === 'string' && input.note.trim() !== '' ? input.note.trim() : null;
    const bridgeRows = await db.query<ArcadeBridgeTokenRow>(
      `SELECT * FROM arcade_bridge_tokens WHERE group_id = ? ORDER BY activity_index, created_at`, [clean]
    );
    const sessions = await db.query<SessionRow & { mission_ref: string }>(
      `SELECT s.*, m.mission_ref FROM game_sessions s JOIN game_missions m ON m.id = s.mission_id
       WHERE s.session_group_id = ? ORDER BY (s.activity_index IS NULL), s.activity_index`, [clean]
    );
    if (bridgeRows.length === 0 && sessions.length === 0) throw new NotFoundError('نشست');
    /* گارد ابطال: ابطال گروه همه لینک‌ها/توکن‌های زنده‌اش را می‌بندد؛ هر ردیف باطل‌شده یعنی گروه باطل شده
       و نباید لینک تازه بگیرد (لینک منقضی اما بی‌ابطال، ارسال دوباره مجاز است). */
    const missionIds = [...new Set(sessions.map((s) => s.mission_id))];
    let revoked = bridgeRows.some((r) => Boolean(r.revoked_at));
    for (const chunk of inParamChunks(missionIds)) {
      if (revoked) break;
      const row = await db.queryOne<{ ok: number }>(
        `SELECT 1 AS ok FROM game_links WHERE revoked_at IS NOT NULL AND mission_id IN (${inPlaceholders(chunk.length)}) LIMIT 1`,
        chunk
      );
      if (row) revoked = true;
    }
    if (revoked) throw new ConflictError('این نشست باطل شده است — لینک تازه برای آن صادر نمی‌شود');

    const childId = bridgeRows[0]?.child_id
      ?? (sessions.length > 0
        ? ((await db.queryOne<{ child_id: string }>(
            `SELECT p.child_id FROM game_missions m JOIN game_prescriptions p ON p.id = m.prescription_id WHERE m.id = ?`,
            [sessions[0].mission_id]
          ))?.child_id ?? null)
        : null);
    if (!childId) throw new NotFoundError('کودک');
    await assertChildScope(actor, childId);

    /* صدور تازه هر آیتم به ترتیب activity_index — عنوان arcade از کاتالوگ و عنوان pkg از مأموریت بسته */
    interface SendItem { title: string; url: string; expiresAt: string }
    const items: SendItem[] = [];
    for (const b of bridgeRows) {
      const title = sessionArcadeOf(b.game_slug)?.titleFa ?? b.game_slug;
      const token = randomSecret();
      const expiresAt = isoOf(new Date(now().getTime() + SESSION_LINK_TTL_MINUTES * 60000));
      await db.execute(
        `INSERT INTO arcade_bridge_tokens (token_hash, group_id, child_id, game_slug, activity_index, issued_by, expires_at)
         VALUES (?,?,?,?,?,?,?)`,
        [await sha256Hex(token), clean, childId, b.game_slug, b.activity_index, actor.staffId, expiresAt]
      );
      items.push({
        title,
        url: absoluteUrlOf(`${SESSION_ARCADE_URL_PREFIX}${b.game_slug}/?bridge=${token}&ai=${b.activity_index}`),
        expiresAt
      });
    }
    for (const s of sessions) {
      const missionRow = await db.queryOne<MissionRow>(`SELECT * FROM game_missions WHERE id = ?`, [s.mission_id]);
      if (!missionRow) throw new NotFoundError('مأموریت');
      const rx = await db.queryOne<PrescriptionRow>(`SELECT * FROM game_prescriptions WHERE id = ?`, [missionRow.prescription_id]);
      if (!rx) throw new NotFoundError('ارسال');
      const pkg = await loadPackage(rx.package_id, rx.package_version);
      const title = pkg.body.missions.find((m) => m.id === missionRow.mission_ref)?.title ?? missionRow.mission_ref;
      /* صدور تازه با حفظ لینک‌های زنده قبلی (revoke=false — هم‌تراز برش‌های هم‌مأموریت موج ۱.۲۷.۱۷۵)؛
         نشستِ این برش به لینک تازه سنجاق می‌شود (0162) تا لینک پیام دقیقاً همان نشست را باز کند */
      const outcome = await issueLinkForMission(missionRow.id, actor, SESSION_LINK_TTL_MINUTES, { revokeExistingLinks: false });
      await db.execute(`UPDATE game_sessions SET link_jti = ? WHERE id = ?`, [outcome.jti, s.id]);
      items.push({ title, url: absoluteUrlOf(outcome.url), expiresAt: outcome.expiresAt });
    }
    const url = items[0]?.url ?? '';

    const chats = await guardianChatsOf(childId);
    if (chats.length === 0) {
      logger.info('games.send.no_chats', { session_id: clean, child_id: childId });
      return { sent: false, targets: 0, url };
    }

    const expiryFa = jalaliLabel(tehranYmdOf(items.reduce((acc, it) => (it.expiresAt > acc ? it.expiresAt : acc), items[0]?.expiresAt ?? isoOf(now()))));
    const lines: string[] = [];
    for (const item of items) {
      lines.push(`• ${item.title}`, `لینک بازی: ${item.url}`);
    }
    lines.push(`مهلت استفاده: تا ${expiryFa}`);
    if (note) lines.push(`یادداشت: ${note}`);

    const minuteBucket = Math.floor(now().getTime() / 60_000);
    const sent = await notifyFn({
      studentId: childId,
      chats,
      template: 'game_sent',
      vars: { studentName: await childNameOf(childId), extra: lines.join('\n') },
      dedupBase: `gs:${clean}:${minuteBucket}`
    });
    await audit.log({
      actorId: actor.staffId,
      action: 'game_session_link_sent',
      resourceType: 'game_session_group',
      resourceId: clean,
      changes: { targets: { from: null, to: chats.length }, sent: { from: null, to: sent } }
    });
    logger.info('games.send.sent', { session_id: clean, targets: chats.length, sent });
    return { sent: sent > 0, targets: chats.length, url };
  }

  async function childNameOf(childId: string): Promise<string> {
    const row = await db.queryOne<{ first_name: string; last_name: string }>(
      `SELECT first_name, last_name FROM students WHERE id = ?`, [childId]
    );
    const name = row ? `${row.first_name ?? ''} ${row.last_name ?? ''}`.trim() : '';
    return name !== '' ? name : 'دانش‌آموز';
  }

  async function sessionGroupResults(sessionId: string, queue?: SessionQueueItem[]): Promise<SessionGroupResults> {
    const sessions = await db.query<SessionRow & { mission_ref: string }>(
      `SELECT s.*, m.mission_ref FROM game_sessions s JOIN game_missions m ON m.id = s.mission_id
       WHERE s.session_group_id = ?
       ORDER BY (s.activity_index IS NULL), s.activity_index, s.created_at`,
      [sessionId]
    );
    const queueClean = sanitizeQueue(queue);
    if (sessions.length === 0 && !queueClean.length) throw new NotFoundError('نشست');
    const pkgCache = new Map<string, PackageRecord>();
    const items: SessionGroupResultItem[] = [];
    let starsTotal = 0;
    const pushPkgItem = async (s: SessionRow & { mission_ref: string }, order: number): Promise<void> => {
      const missionRow = await db.queryOne<MissionRow>(`SELECT * FROM game_missions WHERE id = ?`, [s.mission_id]);
      const rx = missionRow ? await db.queryOne<PrescriptionRow>(`SELECT * FROM game_prescriptions WHERE id = ?`, [missionRow.prescription_id]) : null;
      let attemptsOut: SessionGroupResultAttempt[] = [];
      let missionTitle: string | null = null;
      if (missionRow && rx) {
        const pkg = await pkgForSession({ prescription_id: rx.id }, pkgCache);
        const mission = pkg.body.missions.find((m) => m.id === s.mission_ref) ?? null;
        missionTitle = mission?.title ?? null;
        const attemptRows = await db.query<AttemptRow>(`SELECT * FROM game_attempts WHERE session_id = ? ORDER BY created_at`, [s.id]);
        attemptsOut = attemptRows.map((a) => {
          const item = mission
            ? (mission.items.find((it) => it.id === a.item_id) ?? ({ id: a.item_id, phase: 'probe', type: 'choice' } as MissionItem))
            : ({ id: a.item_id, phase: (a.phase as 'train' | 'probe') ?? 'probe', type: 'choice' } as MissionItem);
          const missionForScore = mission ?? ({ id: s.mission_ref, game: 'gonogo', goal: 'g', metric: 'm', items: [] } as MissionConfig);
          const scored = scoreAttempt(item, missionForScore, parseJson(a.response_json, {}), a.rt_ms);
          return {
            item_id: a.item_id,
            phase: (a.phase as 'train' | 'probe') ?? 'probe',
            correct: a.correct === null ? null : a.correct === 1,
            rt_ms: a.rt_ms,
            rt_valid: a.rt_valid === 1,
            created_at: a.created_at,
            metrics: attemptMetricsOf(scored, attemptEvidenceOf(a))
          };
        });
      }
      const stage = groupStageInfoOf(s);
      if (stage) starsTotal += stage.stars;
      items.push({
        order,
        activity_index: s.activity_index ?? null,
        session_id: s.id,
        mission_ref: s.mission_ref,
        ref: s.mission_ref,
        title: missionTitle,
        type: 'pkg',
        no_record: false,
        state: s.state,
        attempt_count: attemptsOut.length,
        stage,
        attempts: attemptsOut
      });
    };
    if (queueClean.length) {
      /* موج ۱.۲۷.۱۷۵ — تطبیق دو-سری حکم دور ۴: آیتم پله‌دار با کلید ref|stage و بی‌پله با ref تنها؛
         صف بی‌پله عین رفتار کهن (اولین نشست هم‌ref، مابقی در حلقه پس‌ماند) می‌ماند. */
      const byRef = new Map(sessions.map((s) => [s.mission_ref, s]));
      const byRefStage = new Map(sessions.map((s) => [`${s.mission_ref}|${s.stage_id ?? ''}`, s]));
      const keyOfSession = (s: SessionRow & { mission_ref: string }): string => `${s.mission_ref}|${s.stage_id ?? ''}`;
      const queuedKeys = new Set<string>();
      for (const q of queueClean) {
        const arcade = sessionArcadeOf(q.ref);
        if (arcade) {
          const arcadeResultRow = await db.queryOne<ArcadeResultRow>(
            `SELECT * FROM arcade_results WHERE group_id = ? AND game_slug = ?`,
            [sessionId, q.ref]
          );
          items.push({
            order: items.length,
            activity_index: items.length,
            session_id: null,
            mission_ref: null,
            ref: q.ref,
            title: arcade.titleFa,
            type: 'arcade',
            no_record: !arcadeResultRow,
            state: null,
            attempt_count: 0,
            stage: null,
            attempts: [],
            result: arcadeResultRow ?? null
          });
          continue;
        }
        const s = q.stage_id ? (byRefStage.get(`${q.ref}|${q.stage_id}`) ?? byRef.get(q.ref)) : byRef.get(q.ref);
        if (!s || queuedKeys.has(keyOfSession(s))) continue;
        queuedKeys.add(keyOfSession(s));
        await pushPkgItem(s, items.length);
      }
      for (const s of sessions) {
        if (queuedKeys.has(keyOfSession(s))) continue;
        await pushPkgItem(s, items.length);
      }
    } else {
      for (let i = 0; i < sessions.length; i++) {
        await pushPkgItem(sessions[i], i);
      }
    }
    return { session_id: sessionId, items, stars_total: starsTotal };
  }

  function sanitizeQueue(queue?: SessionQueueItem[]): SessionQueueItem[] {
    if (!Array.isArray(queue)) return [];
    /* موج ۱.۲۷.۱۷۵ — کلید تکراری‌ستیزی صف: بی‌پله عین کهن (ref)، پله‌دار ref|stage با پله بی‌قالب ریزش‌خورده */
    const seen = new Set<string>();
    const out: SessionQueueItem[] = [];
    for (const q of queue) {
      const ref = typeof q?.ref === 'string' ? q.ref.trim() : '';
      if (!ref || ref.length > 64) continue;
      const stage = typeof q?.stage_id === 'string' && STAGE_ID_PATTERN.test(q.stage_id) ? q.stage_id : undefined;
      const key = stage ? `${ref}|${stage}` : ref;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({
        ref,
        slot: Number.isInteger(q?.slot) ? q.slot : 0,
        order: Number.isInteger(q?.order) ? q.order : out.length,
        type: q.type,
        stage_id: stage
      });
    }
    return out.sort((a, b) => a.order - b.order);
  }

  async function revokeSessionGroup(sessionId: string, actor: AuthContext): Promise<{ ok: true; revoked: number }> {
    const sessions = await db.query<{ mission_id: string }>(
      `SELECT mission_id FROM game_sessions WHERE session_group_id = ?`, [sessionId]
    );
    if (actor.role === 'therapist' && sessions.length > 0) {
      const firstMission = sessions[0].mission_id;
      const rx = await db.queryOne<{ child_id: string }>(
        `SELECT p.child_id FROM game_missions m JOIN game_prescriptions p ON p.id = m.prescription_id WHERE m.id = ?`,
        [firstMission]
      );
      if (rx) await assertChildScope(actor, rx.child_id);
    }
    const bridgeTokens = await db.query<{ token_hash: string }>(
      `SELECT token_hash FROM arcade_bridge_tokens WHERE group_id = ? AND revoked_at IS NULL`, [sessionId]
    );
    if (sessions.length === 0 && bridgeTokens.length === 0) throw new NotFoundError('نشست');
    let revoked = 0;
    for (const chunk of inParamChunks(sessions.map((s) => s.mission_id))) {
      const res = await db.execute(
        `UPDATE game_links SET revoked_at = ? WHERE revoked_at IS NULL AND mission_id IN (${inPlaceholders(chunk.length)})`,
        [isoOf(now()), ...chunk]
      );
      revoked += typeof res?.meta?.changes === 'number' ? res.meta.changes : 0;
    }
    if (bridgeTokens.length > 0) {
      const bridgeRes = await db.execute(
        `UPDATE arcade_bridge_tokens SET revoked_at = ? WHERE group_id = ? AND revoked_at IS NULL`,
        [isoOf(now()), sessionId]
      );
      revoked += typeof bridgeRes?.meta?.changes === 'number' ? bridgeRes.meta.changes : 0;
    }
    await audit.log({
      actorId: actor.staffId,
      action: 'game_session_group_revoke',
      resourceType: 'game_session_group',
      resourceId: sessionId,
      changes: { revoked: { from: null, to: revoked } }
    });
    return { ok: true, revoked };
  }

  async function arcadeResultReport(token: string, payload: ArcadeResultReportPayload): Promise<ArcadeResultRow> {
    const clean = typeof token === 'string' ? token.trim() : '';
    if (clean === '' || clean.length > 256) throw new ValidationError('توکن پل نامعتبر است');
    const hash = await sha256Hex(clean);
    const bridge = await db.queryOne<ArcadeBridgeTokenRow>(
      `SELECT * FROM arcade_bridge_tokens WHERE token_hash = ?`, [hash]
    );
    if (!bridge) throw new NotFoundError('توکن پل');
    if (bridge.revoked_at) throw new ConflictError('توکن پل باطل شده است');
    const expiresMs = new Date(bridge.expires_at).getTime();
    if (!Number.isFinite(expiresMs) || expiresMs <= now().getTime()) throw new ConflictError('توکن پل منقضی شده است');
    if (payload.game_slug !== bridge.game_slug) {
      throw new ValidationError('اسلاگ بازی بارنامه با اسلاگ توکن پل هم‌خوان نیست');
    }
    const id = crypto.randomUUID();
    const updatedAt = isoOf(now());
    /* موج ۱.۲۷.۱۷۹ — لایه زمان سروری (W2 دور ۸، قلم ۵): پنجره زمانی که سرور خودش می‌بیند
       (از صدور توکن پل تا وصول گزارش) کنار زمان ادعاییِ کلاینت می‌نشیند — شولته جدولی،
       شولته چرخان و دنبال‌رو که سنجه‌شان زمان‌محور است با پشتوانه ساعت سرور به باتری
       خط پایه می‌آیند. مُهر فقط-افزودنی است؛ هرگز گزارش را رد نمی‌کند — ناهم‌خوانی فقط
       با ctx_timing_ok=false صادقانه ثبت می‌شود (ساعت دستگاه، پخش دوباره صفحه، صف). */
    const issuedMs = new Date(bridge.created_at).getTime();
    const serverElapsedMs = Number.isFinite(issuedMs) ? Math.max(0, now().getTime() - issuedMs) : null;
    const timingOk = serverElapsedMs !== null
      && typeof payload.duration_ms === 'number' && Number.isFinite(payload.duration_ms)
      && payload.duration_ms >= 0
      && payload.duration_ms <= serverElapsedMs + ARCADE_TIMING_GRACE_MS;
    const stampPrefix = bridge.game_slug.startsWith('sd-') ? 'sd_ctx_' : 'ctx_';
    const stampedMetrics = {
      ...(payload.metrics as Record<string, unknown>),
      [stampPrefix + 'server_elapsed_ms']: serverElapsedMs,
      [stampPrefix + 'timing_ok']: timingOk
    } as ArcadeResultReportPayload['metrics'];
    await db.execute(
      `INSERT INTO arcade_results (id, group_id, child_id, game_slug, activity_index, end_state, duration_ms, score_raw, age_years, metrics_json, metrics_version, updated_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?)
       ON CONFLICT(group_id, game_slug) DO UPDATE SET
         end_state=excluded.end_state, duration_ms=excluded.duration_ms, score_raw=excluded.score_raw,
         age_years=excluded.age_years, metrics_json=excluded.metrics_json, metrics_version=excluded.metrics_version,
         activity_index=excluded.activity_index, updated_at=excluded.updated_at
       WHERE arcade_results.end_state <> 'completed'`,
      [id, bridge.group_id, bridge.child_id, bridge.game_slug, bridge.activity_index, payload.end_state,
        payload.duration_ms, payload.score_raw, payload.age_years, JSON.stringify(stampedMetrics), '1', updatedAt]
    );
    const saved = await db.queryOne<ArcadeResultRow>(
      `SELECT * FROM arcade_results WHERE group_id = ? AND game_slug = ?`, [bridge.group_id, bridge.game_slug]
    );
    if (!saved) throw new NotFoundError('نتیجه arcade');
    await audit.log({
      actorId: bridge.issued_by,
      action: 'game_arcade_result_report',
      resourceType: 'game_arcade_result',
      resourceId: saved.id,
      changes: {
        group_id: { from: null, to: bridge.group_id },
        game_slug: { from: null, to: saved.game_slug },
        end_state: { from: null, to: saved.end_state },
        duration_ms: { from: null, to: saved.duration_ms }
      }
    });
    /* موج D-4 — خبر نتیجه برای خانواده (تلاش-خوب): شکست اعلان هرگز گزارش نتیجه را نمی‌شکند و فقط در
       لاگ هشدار می‌نشیند. کلید dedup «ff:game:<id نتیجه>» پایدار است — id ردیف arcade_results در
       upsert پخش‌دوباره تغییر نمی‌کند، پس بازگشت دوبارهٔ همان گزارش ردیف اعلان تکراری نمی‌سازد.
       ردیف notifications با student_id می‌نشیند و در تایم‌لاین دانش‌آموز (kind notification) و تب ارتباطات دیده می‌شود. */
    try {
      if (notifyFn) {
        const chats = await guardianChatsOf(bridge.child_id);
        if (chats.length > 0) {
          await notifyFn({
            studentId: bridge.child_id,
            chats,
            template: 'game_result_reported',
            vars: {
              studentName: await childNameOf(bridge.child_id),
              gameTitle: sessionArcadeOf(saved.game_slug)?.titleFa ?? saved.game_slug,
              endStateFa: saved.end_state === 'completed' ? 'کامل شد' : 'نیمه‌کاره',
              score: saved.score_raw === null || saved.score_raw === undefined ? undefined : faDigits(String(saved.score_raw))
            },
            dedupBase: `ff:game:${saved.id}`
          });
        }
      }
    } catch (err) {
      logger.warn('games.result.notify_failed', { result_id: saved.id, error: err instanceof Error ? err.message : String(err) });
    }
    return saved;
  }

  async function arcadeResultsOfChild(childId: string): Promise<ArcadeResultRow[]> {
    const clean = typeof childId === 'string' ? childId.trim() : '';
    if (clean === '' || clean.length > 64) throw new ValidationError('شناسه دانش‌آموز نامعتبر است');
    const child = await db.queryOne<{ id: string }>(`SELECT id FROM students WHERE id = ?`, [clean]);
    if (!child) throw new NotFoundError('کودک');
    return db.query<ArcadeResultRow>(
      `SELECT * FROM arcade_results WHERE child_id = ? ORDER BY created_at DESC, id DESC LIMIT 50`,
      [clean]
    );
  }

  /* خواندن فقط‌خواندنی برای گزارش درمانگر (report.ts) — همان SELECT مسیر پروفایل با سقف تنظیم‌پذیر.
     عمداً بدون گارد وجود دانش‌آموز: مسیر گزارش برای شناسه بی‌ردیف هم پاسخ ۲۰۰ با گزارش خالی می‌سازد
     و قرارداد آن با این تابع نباید تغییر کند. */
  async function arcadeResultsOfChildReport(childId: string, limit = 50): Promise<ArcadeResultRow[]> {
    const clean = typeof childId === 'string' ? childId.trim() : '';
    if (clean === '' || clean.length > 64) throw new ValidationError('شناسه دانش‌آموز نامعتبر است');
    const lim = Number.isInteger(limit) && limit >= 1 ? Math.min(limit, 200) : 50;
    return db.query<ArcadeResultRow>(
      `SELECT * FROM arcade_results WHERE child_id = ? ORDER BY created_at DESC, id DESC LIMIT ${lim}`,
      [clean]
    );
  }


  /* موج ۱۹ — موتور گزارش پیشرفت و توصیه‌گر: دو متد نازک فقط‌خواندنی؛ منطق در progress.ts/recommender.ts خالص است.
     موج r10b (ممیزی ۱.۲۸.۱): age_years و metrics_version هم با ردیف می‌آیند — ورودی مقایسه‌پذیری §۶
     (باند سنی/صداقت با نسخه) که از موج ۱۷۷ در جدول ثبت می‌شود، تا تحلیل بالادستی به آن دسترسی داشته باشد. */
  async function arcadeRowsOfChild(childId: string): Promise<ProgressRow[]> {
    // موج ۱.۲۹.۱ — سقف داخلی: فقط ۵۰۰ ردیف آخرِ زمانی (progress/توصیه‌گر/موتور جلسه روی آخرین تاریخچه‌اند)؛ ترتیب خروجی صعودی می‌ماند.
    // رفع شکاف e2e طلایی: ستون id باید در پروجکشن داخلی هم بیاید وگرنه ORDER BY id بیرونی «no such column: id» می‌دهد
    // و هر سه مسیر فقط‌خواندنی progress/recommendations/session-engine با ۵۰۰ می‌شکند (رفتار پیش از سقف، صرفاً بازیابی).
    return db.query<ProgressRow>(
      `SELECT * FROM (SELECT id, game_slug, end_state, duration_ms, score_raw, metrics_json, created_at, age_years, metrics_version FROM arcade_results WHERE child_id = ? ORDER BY created_at DESC, id DESC LIMIT 500) ORDER BY created_at ASC, id ASC`,
      [childId]
    );
  }

  async function childProgressReport(childId: string, weeks = 12): Promise<ChildProgressReportPayload> {
    const clean = typeof childId === 'string' ? childId.trim() : '';
    if (clean === '' || clean.length > 64) throw new ValidationError('شناسه دانش‌آموز نامعتبر است');
    const child = await db.queryOne<{ id: string }>(`SELECT id FROM students WHERE id = ?`, [clean]);
    if (!child) throw new NotFoundError('کودک');
    const rows = await arcadeRowsOfChild(clean);
    const report = buildProgressReport(rows, { weeks, now: isoOf(now()) });
    return { child_id: clean, generated_at: isoOf(now()), ...report };
  }

  async function childRecommendations(childId: string): Promise<ChildRecommendationPayload> {
    const clean = typeof childId === 'string' ? childId.trim() : '';
    if (clean === '' || clean.length > 64) throw new ValidationError('شناسه دانش‌آموز نامعتبر است');
    const child = await db.queryOne<{ id: string }>(`SELECT id FROM students WHERE id = ?`, [clean]);
    if (!child) throw new NotFoundError('کودک');
    const age = await childAgeOf(clean);
    const focusRows = await db.query<{ focus_key: string }>(
      `SELECT focus_key FROM student_focus_links WHERE student_id = ?`,
      [clean]
    );
    const rows = await arcadeRowsOfChild(clean);
    const rxRows = await db.query<{ package_id: string; status: string }>(
      `SELECT package_id, status FROM game_prescriptions WHERE child_id = ?`,
      [clean]
    );
    const set = recommendGames({
      ageYears: age,
      band: recBandOfAge(age),
      focusKeys: focusRows.map((r) => r.focus_key),
      arcadeRows: rows,
      prescriptions: rxRows.map((r) => ({ ref: r.package_id, status: r.status }))
    });
    return { child_id: clean, generated_at: isoOf(now()), ...set };
  }

  /* موتور جلسه درمانی — ترکیب‌گر RehaCom‌گونه: همان داده توصیه‌گر + چرخش ماژول نسبت به
     جلسه پیشِ گزارش‌شده کلاینت و پیوستگی پله ثبت‌شده R8-BL برای kindهای تجویز فعال.
     صفر نوشتن؛ صفر اسکیما — فقط خواندن و ترکیب. تشخیص نهایی با درمانگر است. */
  async function childSessionEngine(childId: string, lastQueueRefs: string[]): Promise<SessionEngineDraft & { child_id: string; generated_at: string }> {
    const clean = typeof childId === 'string' ? childId.trim() : '';
    if (clean === '' || clean.length > 64) throw new ValidationError('شناسه دانش‌آموز نامعتبر است');
    const child = await db.queryOne<{ id: string }>(`SELECT id FROM students WHERE id = ?`, [clean]);
    if (!child) throw new NotFoundError('کودک');
    const age = await childAgeOf(clean);
    const focusRows = await db.query<{ focus_key: string }>(
      `SELECT focus_key FROM student_focus_links WHERE student_id = ?`,
      [clean]
    );
    const rows = await arcadeRowsOfChild(clean);
    const rxRows = await db.query<{ package_id: string; status: string }>(
      `SELECT package_id, status FROM game_prescriptions WHERE child_id = ?`,
      [clean]
    );
    // پیوستگی پله (R8-BL): پله پیشنهاد تمرین بعدی برای هر kind تجویز فعال — همان موتور کاهش خودکار پس از دو مردود.
    const kindStageHints: Record<string, string> = {};
    try {
      const band = bandForAge(age).band;
      const activeKinds = [...new Set(
        rxRows.filter((r) => r.status === 'active')
          .map((r) => kindOfPackageId(r.package_id))
          .filter((k): k is NonNullable<ReturnType<typeof kindOfPackageId>> => k !== null)
      )];
      const stageData = await stageFindingDataOfChild(clean, isoOf(now()));
      for (const kind of activeKinds) {
        const history = stageFindingRowsOfGame(stageData.rows, stageData.gameOfRef, kind);
        const finding = stageFindingOfKind(kind, band, history);
        if (Number.isInteger(finding.proposal_index) && finding.proposal_index >= 1 && finding.proposal_index <= 6) {
          kindStageHints[kind] = `s${finding.proposal_index}`;
        }
      }
    } catch {
      /* پیوستگی پله بهای حالت خطا نیست — موتور بدون سرنخ پله هم پیش‌نویس می‌چیند. */
    }
    const draft = composeSession({
      ageYears: age,
      band: recBandOfAge(age),
      focusKeys: focusRows.map((r) => r.focus_key),
      arcadeRows: rows,
      prescriptions: rxRows.map((r) => ({ ref: r.package_id, status: r.status })),
      lastQueueRefs,
      kindStageHints
    });
    return { child_id: clean, generated_at: isoOf(now()), ...draft };
  }

  async function computeSessionSummary(input: { sessionIds: string[]; persist?: boolean }, actor: AuthContext): Promise<SessionSummaryOutcome> {
    const ids = Array.isArray(input.sessionIds) ? input.sessionIds.map((x) => String(x).trim()).filter((x) => x !== '') : [];
    if (ids.length < 1 || ids.length > SESSION_GROUP_MAX_ITEMS) throw new ValidationError('بیشتر از ۶ جلسه در یک خلاصه مجاز نیست');
    if (new Set(ids).size !== ids.length) throw new ValidationError('شناسه جلسه تکراری است');
    const rows = await db.query<SessionRow & { mission_ref: string; prescription_id: string; child_id: string }>(
      `SELECT s.*, m.mission_ref, m.prescription_id, p.child_id
       FROM game_sessions s
       JOIN game_missions m ON m.id = s.mission_id
       JOIN game_prescriptions p ON p.id = m.prescription_id
       WHERE s.id IN (${inPlaceholders(ids.length)})`,
      ids
    );
    for (const id of ids) {
      if (!rows.some((r) => r.id === id)) throw new NotFoundError('جلسه');
    }
    const ordered = ids.map((id) => rows.find((r) => r.id === id)!);
    if (new Set(ordered.map((r) => r.child_id)).size !== 1) {
      throw new ValidationError('جلسه‌های انتخابی به یک کودک تعلق ندارند');
    }
    for (const r of ordered) {
      if (r.state !== 'child_done' && r.state !== 'closed') throw new ValidationError('این جلسه هنوز پایان نیافته است');
    }
    const age = await childAgeOf(ordered[0].child_id);
    const pkgCache = new Map<string, PackageRecord>();
    const activities: AgeScoredActivity[] = [];
    const prevPerSession: Array<{ row: SessionRow & { mission_ref: string }; activity: AgeScoredActivity } | null> = [];
    for (const r of ordered) {
      const pkg = await pkgForSession(r, pkgCache);
      activities.push(await activityOfSession(r, age, pkg));
      const prev = await previousSessionRowOf(r);
      prevPerSession.push(prev ? { row: prev, activity: await activityOfSession(prev, age, pkg) } : null);
    }
    const purpose = ordered[0].purpose === 'assessment' ? 'assessment' as const : 'training' as const;
    const validity = ordered
      .map((r) => (VALIDITY_RANK[r.validity] !== undefined ? r.validity : 'valid'))
      .reduce((a, b) => ((VALIDITY_RANK[b] ?? 0) > (VALIDITY_RANK[a] ?? 0) ? b : a)) as SessionValidity;
    const qualityVerdict = ordered
      .map((r) => qualityVerdictOf(r))
      .reduce((a, b) => (QUALITY_RANK[b] > QUALITY_RANK[a] ? b : a));
    const result = combineSessionActivities({ activities, purpose, validity, quality_verdict: qualityVerdict, age });
    const prevRows = prevPerSession.filter((p): p is { row: SessionRow & { mission_ref: string }; activity: AgeScoredActivity } => p !== null);
    const prevResult = prevRows.length > 0
      ? combineSessionActivities({
          activities: prevRows.map((p) => p.activity),
          purpose,
          validity: prevRows
            .map((p) => (VALIDITY_RANK[p.row.validity] !== undefined ? p.row.validity : 'valid'))
            .reduce((a, b) => ((VALIDITY_RANK[b] ?? 0) > (VALIDITY_RANK[a] ?? 0) ? b : a)) as SessionValidity,
          quality_verdict: prevRows.map((p) => qualityVerdictOf(p.row)).reduce((a, b) => (QUALITY_RANK[b] > QUALITY_RANK[a] ? b : a)),
          age
        })
      : null;
    const trendLines = sessionTrendOf(result, prevResult, TREND_EPSILON_PERCENT).map(trendLineFa);
    const activityLines = result.activities.map(activityLineFa);
    const dateFa = ordered[0].started_at ? jalaliLabel(tehranYmdOf(ordered[0].started_at)) : null;
    const trendFa = prevResult ? overallTrendFa(result, prevResult) : null;
    const sessionLine = sessionLineFa(result, dateFa, prevResult ? trendFa : null);
    if (input.persist !== false) {
      for (let i = 0; i < ordered.length; i++) {
        try {
          const r = ordered[i];
          const single = combineSessionActivities({
            activities: [activities[i]],
            purpose: r.purpose === 'assessment' ? 'assessment' as const : 'training' as const,
            validity: (VALIDITY_RANK[r.validity] !== undefined ? r.validity : 'valid') as SessionValidity,
            quality_verdict: qualityVerdictOf(r),
            age
          });
          const prevEntry = prevPerSession[i];
          const prevSingle = prevEntry
            ? combineSessionActivities({
                activities: [prevEntry.activity],
                purpose: prevEntry.row.purpose === 'assessment' ? 'assessment' as const : 'training' as const,
                validity: (VALIDITY_RANK[prevEntry.row.validity] !== undefined ? prevEntry.row.validity : 'valid') as SessionValidity,
                quality_verdict: qualityVerdictOf(prevEntry.row),
                age
              })
            : null;
          const perDate = r.started_at ? jalaliLabel(tehranYmdOf(r.started_at)) : null;
          const payload = {
            engine_version: RESULTS_ENGINE_VERSION,
            session_result: single,
            activity_lines_fa: [activityLineFa(activities[i])],
            session_line_fa: sessionLineFa(single, perDate, prevSingle ? overallTrendFa(single, prevSingle) : null),
            trend_lines_fa: sessionTrendOf(single, prevSingle, TREND_EPSILON_PERCENT).map(trendLineFa),
            disclaimer_fa: RESULTS_DISCLAIMER_FA
          };
          await db.execute(
            `UPDATE game_sessions SET results_json = ?, results_version = ? WHERE id = ?`,
            [JSON.stringify(payload), RESULTS_ENGINE_VERSION, r.id]
          );
        } catch (err) {
          logger.warn('games.results.summary_persist_failed', { session_id: ordered[i].id, error: err instanceof Error ? err.message : String(err) });
        }
      }
    }
    await audit.log({
      actorId: actor.staffId,
      action: 'games_session_summary_compute',
      resourceType: 'game_session',
      resourceId: ids.join(','),
      changes: { persist: { from: null, to: input.persist === false ? 'no' : 'yes' }, sessions: { from: null, to: ids.length } }
    });
    return {
      session_result: result,
      activity_lines_fa: activityLines,
      session_line_fa: sessionLine,
      trend_lines_fa: trendLines,
      disclaimer_fa: RESULTS_DISCLAIMER_FA
    };
  }

  return {
    upsertMetric, listMetrics, upsertGoal, listGoals, upsertPackage, listPackages, publishPackage,
    createPrescription, listPrescriptions, listFollowups, setPrescriptionStatus, scheduleMission, listMissions,
    retirePackage, auditReportExport, maintenance,
    assertChildAccess: assertChildScope, assertPrescriptionAccess: assertPrescriptionScope,
    issueLink, revokeLink, getSessionDetail, getChildReport,
    issuePreview, previewState, previewItem, previewFeedback,
    getState, start, nextItem, submitAttempt, finish, parentGate, confirm,
    createSessionGroup, sendSessionLink, sessionGroupResults, revokeSessionGroup, computeSessionSummary, arcadeResultReport,
    arcadeResultsOfChild, arcadeResultsOfChildReport,
    childProgressReport, childRecommendations, childSessionEngine,

    setNotifyObserver(fn: GameNotifyObserver | null): void {
      notifyFn = fn;
    }
  };
}
