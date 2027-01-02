import { NotFoundError, ForbiddenError, ConflictError, ValidationError } from '@core/errors';
import { addDaysYmd, FAMILY_SURVEY_EVENT_KEYS, FOLLOWUP_DEFAULT_DUE_DAYS, HOME_MONITOR_EVENT_KEY, SURVEY_KIND_EVENT_KEYS, tehranDayRange, tehranTodayYmd } from '@core/shared';
import type { AuthContext } from '@core/shared';
import type { DbClient } from '@core/db';
import { inPlaceholders } from '@core/db/in-chunks';
import { TOOL_REGISTRY, toolOf, analyzeToolEventWithCtx, EXERCISE_BRIDGE_CHIP_KEY, ODD_V2_KEY } from '@domain/tools';
import type {
  CaseEventAnalysis, CaseEventAudience, CaseEventBand, CaseEventDeps, CaseEventField, CaseEventFileMeta,
  CaseEventInput, CaseEventRecord, CaseEventStatus, CaseEventSubscale, CaseEventTypeInput, CaseEventTypeRecord,
  CaseEventsService, ChecklistSuggestion, FillObserver, FillObserverInput, MonitorFocusProvider, NewCaseEventFileInput, PendingChecklist, ProbeSeries, ProbeSeriesPoint, RespondentRole, SendObserver,
  SurveyCreateInput, SurveyEventItem
} from './types';
import { CASE_EVENT_STATUSES } from './types';
import {
  ageAtEventMonthsOf, analyzeChecklist, analyzeProbe, analyzeRehabFx, analyzeReadCore, analyzeSensoryChip, base64ToBytes, buildEventPayload, buildProbePayload, buildReadCorePayload,
  buildRehabFxPayload, buildSensoryChipPayload, buildSummary, canTransitionStatus, estimateBase64Bytes, EVENT_FILES_MAX,
  extractFollowUpAction, PROBE_AREA_KEYS, PROBE_BANDS, probeAnalysisOf,
  READ_CORE_BANDS, READ_CORE_FIELDS, READ_CORE_KEY, READ_CORE_SUBSCALES,
  READ_CORE_TYPE_ID, rehabFxAnalysisOf, rehabFxTypeFields, REHAB_FX_BANDS, REHAB_FX_KEY, REHAB_FX_TYPE_ID, resolveBand, resolveBandV2, respondentRoleOf, SENSORY_CHIP_BANDS, SENSORY_CHIP_FIELDS, SENSORY_CHIP_KEY, SENSORY_CHIP_SUBSCALES,
  SENSORY_CHIP_TYPE_ID, sanitizeFilename, sanitizeTeacherName, stripDataUrlPrefix, teacherBindingOfPayload, toolVersionOf,
  validateFileInput, validateProbeValues, validateReadCoreLevels, validateRehabFxValues, validateSensoryChipLevels, validateTypeDefinition, withTeacherName
} from './pure';
import type { PayloadEntry, ProbeArea } from './pure';
import { anonymizeSurveyInsightsForSelf, applySurveyStructuredAnalysis, buildSurveyInsights, buildSurveyStructuredInsight, surveyKindOfEventKey, surveyStructuredSummaryFa } from './survey-insights';
import type { SurveyInsightRow } from './survey-insights';
import { applyWechslerEngineToPayload, WISC4_EVENT_KEY } from '../wechsler-engine';

type PayloadMap = Record<string, { value: string; label: string }>;

interface StudentContext {
  id: string | null;
  birthDate: string | null;
  grade: string | null;
}

async function studentContextOf(db: DbClient, studentId: string): Promise<StudentContext> {
  const row = await db.queryOne<{ id: string; birth_date: string | null; grade: string | null }>(
    `SELECT id, birth_date, grade FROM students WHERE id = ?`,
    [studentId]
  );
  return { id: row?.id ?? null, birthDate: row?.birth_date ?? null, grade: row?.grade ?? null };
}

interface EventContextFields {
  informantId: string | null;
  informantRole: RespondentRole | null;
  toolVersion: string | null;
  ageAtEventMonths: number | null;
  gradeAtEvent: string | null;
}

function contextFieldsOf(input: {
  type: Pick<CaseEventTypeRecord, 'key' | 'audience' | 'familyFillable'>;
  student: StudentContext;
  occurredAt: string;
  payload: unknown;
  staffId: string | null;
  filledById: string | null;
}): EventContextFields {
  const grade = (input.student.grade ?? '').trim();
  return {
    informantId: input.filledById ?? input.staffId ?? null,
    informantRole: respondentRoleOf({
      audience: input.type.audience,
      familyFillable: input.type.familyFillable,
      payload: input.payload,
      staffId: input.staffId
    }),
    toolVersion: toolVersionOf(input.type.key),
    ageAtEventMonths: ageAtEventMonthsOf(input.student.birthDate, input.occurredAt),
    gradeAtEvent: grade || null
  };
}

const EVENT_CONTEXT_COLUMNS = `informant_id, informant_role, tool_version, age_at_event_months, grade_at_event`;

const eventContextParams = (ctx: EventContextFields): unknown[] => [
  ctx.informantId, ctx.informantRole, ctx.toolVersion, ctx.ageAtEventMonths, ctx.gradeAtEvent
];

function summarySafePayload(payload: PayloadMap): PayloadMap {
  const { engine_output: _engineOutput, ...rest } = payload;
  return rest;
}

const PROBE_V2_KEY_RE = /^ce-probe-(read|write|calc)-v2$/;
const PROBE_CHIP_KEYS_RE = /^(chip_|norm_fa|fa_summary|advice_)/;

function isProbeV2Key(key: string): boolean {
  return PROBE_V2_KEY_RE.test(key) && Boolean(toolOf(key)?.analyze);
}

interface ToolEventContext {
  studentId: string;
  occurredAt: string;
  informantId: string | null;
}

interface ProbeWiring {
  payload: PayloadMap;
  analysis: CaseEventAnalysis;
}

async function probeV2WiringOf(db: DbClient, typeKey: string, payload: PayloadMap, eventCtx: ToolEventContext): Promise<ProbeWiring | null> {
  if (!isProbeV2Key(typeKey) && typeKey !== ODD_V2_KEY && typeKey !== 'ce-external-note-v1') return null;
  const out = await analyzeToolEventWithCtx(typeKey, payload, {
    db,
    studentId: eventCtx.studentId,
    occurredAt: eventCtx.occurredAt,
    informantId: eventCtx.informantId
  });
  if (!out) return null;
  const next: PayloadMap = { ...payload };
  out.chips.filter((chip) => chip.key !== EXERCISE_BRIDGE_CHIP_KEY).forEach((chip, i) => {
    next[`chip_metric_${i + 1}`] = { value: chip.value, label: chip.label };
  });
  const bridgeChip = out.chips.find((chip) => chip.key === EXERCISE_BRIDGE_CHIP_KEY) ?? null;
  if (bridgeChip) next[EXERCISE_BRIDGE_CHIP_KEY] = { value: bridgeChip.value, label: bridgeChip.label };
  const band = out.band?.label ?? null;
  if (band) next['chip_band'] = { value: band, label: 'باند' };
  if (out.normFa) next['norm_fa'] = { value: out.normFa, label: 'انتظار پایه (تخمین داخلی مرکز)' };
  const fa = out.interpretation[0] ?? band ?? '';
  if (fa) next['fa_summary'] = { value: fa, label: 'خلاصه تحلیل ابزار' };
  const main = out.subscaleScores.find((s) => s.id === 'main') ?? null;
  const analysis: CaseEventAnalysis = {
    score: out.score ?? main?.score ?? 0,
    band,
    answered: out.answered,
    total: out.total,
    maxScore: out.maxScore,
    subscaleScores: out.subscaleScores.map((s) => ({
      id: s.id, name: s.name ?? s.id, score: s.score, max: s.max ?? 0, band: null, color: s.color ?? null
    })),
    flags: out.flags.length > 0
      ? out.flags.map((f, i) => ({ key: `tool_${i + 1}`, label: f.label, value: 1, ...(f.kind ? { kind: f.kind } : {}) }))
      : undefined,
    interpretation: out.interpretation.length > 0 ? out.interpretation.join('\n') : null,
    dataStatus: out.dataStatus,
    chips: out.chips,
    normFa: out.normFa,
    limitationFa: out.limitationFa
  };
  return { payload: next, analysis };
}

function v1ProbeWiringOf(area: ProbeArea, payload: PayloadMap): ProbeWiring | null {
  const raw: Record<string, string> = {};
  for (const [k, entry] of Object.entries(payload)) {
    if (PROBE_CHIP_KEYS_RE.test(k)) continue;
    raw[k] = entry.value;
  }
  let values: Record<string, string | number>;
  try {
    values = validateProbeValues(area, raw);
  } catch {
    return null;
  }
  const result = analyzeProbe(area, values);
  const canonical = buildProbePayload(area, values, result);
  const next: PayloadMap = { ...payload };
  for (const [k, v] of Object.entries(canonical)) {
    if (PROBE_CHIP_KEYS_RE.test(k)) next[k] = v;
  }
  return { payload: next, analysis: probeAnalysisOf(area, values, result) };
}

const PROBE_SERIES_FALLBACK: Record<string, { label: string; unit: string }> = {
  'ce-probe-read-v1': { label: 'واژه درست در دقیقه', unit: 'واژه/دقیقه' },
  'ce-probe-write-v1': { label: 'حروف درست در ۱۵ ثانیه', unit: 'حرف/۱۵ثانیه' },
  'ce-probe-calc-v1': { label: 'ارقام درست در دو دقیقه', unit: 'رقم/۲دقیقه' },
  'ce-probe-read-v2': { label: 'روانی خواندن (٪)', unit: '٪' },
  'ce-probe-write-v2': { label: 'املای درست (٪)', unit: '٪' },
  'ce-probe-calc-v2': { label: 'روانی محاسبه (٪)', unit: '٪' }
};

interface ProbeSeriesRow {
  id: string;
  occurred_at: string;
  payload: string | null;
  analysis: string | null;
  type_key: string;
}

function seriesNumOf(entry: { value: string } | undefined): number | null {
  if (!entry || typeof entry.value !== 'string') return null;
  const n = Number(entry.value.trim().replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d))));
  return Number.isFinite(n) ? n : null;
}

function probeSeriesPointOf(row: ProbeSeriesRow): { point: ProbeSeriesPoint; label: string; unit: string } | null {
  const payload = parseJson<Record<string, { value: string; label: string }> | null>(row.payload, null);
  const analysis = parseJson<CaseEventAnalysis | null>(row.analysis, null);
  if (row.type_key.endsWith('-v2')) {
    const main = analysis?.subscaleScores?.find((s) => s.id === 'main') ?? null;
    const score = Number(main?.score);
    if (!main || !Number.isFinite(score)) return null;
    return {
      point: {
        eventId: row.id,
        takenAt: row.occurred_at,
        value: score,
        unit: '٪',
        band: analysis?.band ?? null,
        color: main.color ?? null
      },
      label: `${main.name ?? 'نمره اصلی'} (٪)`,
      unit: '٪'
    };
  }
  const spec = PROBE_SERIES_FALLBACK[row.type_key];
  if (!spec) return null;
  let value: number | null = null;
  let label = spec.label;
  let unit = spec.unit;
  if (row.type_key === 'ce-probe-read-v1') {
    value = seriesNumOf(payload?.['wcpm']);
  } else if (row.type_key === 'ce-probe-write-v1') {
    const spelling = seriesNumOf(payload?.['spelling_pct']);
    if (spelling !== null) {
      value = spelling;
      label = 'دقت املایی (٪)';
      unit = '٪';
    } else {
      value = seriesNumOf(payload?.['alpha15s']);
    }
  } else {
    value = seriesNumOf(payload?.['digits2min']);
  }
  if (value === null) return null;
  const score = Number(analysis?.score);
  const color = Number.isFinite(score) ? resolveBandV2(score, PROBE_BANDS)?.color ?? null : null;
  return {
    point: { eventId: row.id, takenAt: row.occurred_at, value, unit, band: analysis?.band ?? null, color },
    label,
    unit
  };
}

interface SurveyListRow {
  id: string;
  student_id: string;
  staff_id: string | null;
  student_name: string | null;
  staff_name: string | null;
  status: string;
  occurred_at: string;
  created_at: string;
  fill_expires_at: string | null;
  sent_at: string | null;
  fill_token: string | null;
  analysis: string | null;
  payload: string | null;
  type_key: string;
  type_title: string;
}

function surveyKindOfKey(key: string): SurveyEventItem['kind'] {
  if (key === SURVEY_KIND_EVENT_KEYS.progress) return 'progress';
  if (key === SURVEY_KIND_EVENT_KEYS.discharge) return 'discharge';
  return 'general';
}

function isFamilySurveyKey(key: string): boolean {
  return (FAMILY_SURVEY_EVENT_KEYS as readonly string[]).includes(key);
}

function surveyItemOf(r: SurveyListRow, publicBaseUrl: string | null): SurveyEventItem {
  const a = parseJson<{ subscaleScores?: { id: string; score?: number; max?: number }[] } | null>(r.analysis, null);
  const sub = (id: string) => a?.subscaleScores?.find((s) => s.id === id) ?? null;
  const pct = (id: string): number | null => {
    const s = sub(id);
    if (!s || !Number.isFinite(Number(s.score)) || !s.max || s.max <= 0) return null;
    return Math.round((Number(s.score) / s.max) * 100);
  };
  const nps = sub('nps');
  const payload = parseJson<Record<string, { value?: string; label?: string } | null> | null>(r.payload, null);
  const link = publicBaseUrl && r.status === 'pending_family' && r.fill_token
    ? `${publicBaseUrl.replace(/\/+$/, '')}/public/case-events/${r.id}/fill?token=${r.fill_token}`
    : null;
  return {
    id: r.id,
    studentId: r.student_id,
    studentName: r.student_name ?? '',
    therapistId: r.staff_id,
    therapistName: r.staff_name,
    status: (CASE_EVENT_STATUSES.includes(r.status as CaseEventStatus) ? r.status : 'pending_family') as CaseEventStatus,
    occurredAt: r.occurred_at,
    createdAt: r.created_at,
    fillExpiresAt: r.fill_expires_at,
    sentAt: r.sent_at,
    link,
    kind: surveyKindOfKey(r.type_key),
    typeKey: r.type_key,
    typeTitle: r.type_title,
    centerScore: pct('center'),
    therapistScore: pct('therapist'),
    progressScore: pct('progress'),
    nps: nps && Number.isFinite(Number(nps.score)) ? Number(nps.score) : null,
    note: payload?.['sv_note']?.value ?? null
  };
}

interface SurveyInsightDbRow {
  id: string;
  student_name: string | null;
  staff_id: string | null;
  staff_name: string | null;
  status: string;
  filled_by_chat_id: string | null;
  fill_expires_at: string | null;
  created_at: string;
  analysis: string | null;
  payload: string | null;
  type_key: string;
}

function insightRowOf(r: SurveyInsightDbRow, nowMs: number): SurveyInsightRow {
  const a = parseJson<{ subscaleScores?: { id?: unknown; score?: unknown; max?: unknown }[] } | null>(r.analysis, null);
  const sub = (id: string): { score?: unknown; max?: unknown } | null => a?.subscaleScores?.find((s) => s.id === id) ?? null;
  const pctOf = (id: string): number | null => {
    const s = sub(id);
    const score = Number(s?.score);
    const max = Number(s?.max);
    if (!Number.isFinite(score) || !Number.isFinite(max) || max <= 0) return null;
    return Math.round((score / max) * 100);
  };
  const nps = sub('nps');
  const npsVal = Number(nps?.score);
  const payload = parseJson<Record<string, { value?: string } | null> | null>(r.payload, null);
  const noteRaw = payload?.['sv_note']?.value ?? null;
  const answered = r.status === 'completed' && Boolean(r.filled_by_chat_id);
  const expireMs = r.fill_expires_at ? Date.parse(r.fill_expires_at) : NaN;
  return {
    id: r.id,
    kind: surveyKindOfEventKey(r.type_key),
    answered,
    expired: !answered && r.status === 'pending_family' && Number.isFinite(expireMs) && expireMs < nowMs,
    createdAt: r.created_at,
    staffId: r.staff_id,
    staffName: r.staff_name,
    studentName: r.student_name,
    center: answered ? pctOf('center') : null,
    therapist: answered ? pctOf('therapist') : null,
    progress: answered ? pctOf('progress') : null,
    nps: answered && Number.isFinite(npsVal) ? npsVal : null,
    note: answered ? noteRaw : null
  };
}

async function applyWechslerHook(
  db: DbClient,
  typeKey: string,
  payload: PayloadMap,
  studentId: string,
  occurredAtIso: string
): Promise<PayloadMap> {
  if (typeKey !== WISC4_EVENT_KEY) return payload;
  const birthDate = (await studentContextOf(db, studentId)).birthDate;
  const hook = applyWechslerEngineToPayload(payload, birthDate, occurredAtIso);
  if (!hook.ran) return payload;
  if (!hook.result?.ok) {
    const msgs = (hook.result?.validation?.errors ?? []).map((e) => e.message);
    throw new ValidationError(msgs.length ? `موتور وکسلر ۴: ${msgs[0]}${msgs.length > 1 ? ` (+${msgs.length - 1} خطای دیگر)` : ''}` : 'موتور وکسلر ۴: ورودی نامعتبر است');
  }
  return hook.payload as PayloadMap;
}

interface TypeRow {
  id: string;
  key: string;
  title: string;
  description: string | null;
  category: string;
  icon: string | null;
  family_fillable: number;
  fields: string;
  bands: string | null;
  tags: string | null;
  audience: string | null;
  tool_source: string | null;
  tool_norm: string | null;
  subscales: string | null;
  active: number;
  is_system: number;
  created_at: string;
  updated_at: string;
}

interface EventRow {
  id: string;
  event_type_id: string;
  student_id: string;
  staff_id: string | null;
  staff_name: string | null;
  appointment_id: string | null;
  occurred_at: string;
  status: string;
  payload: string | null;
  analysis: string | null;
  summary: string | null;
  fill_expires_at: string | null;
  sent_at: string | null;
  sent_count: number;
  filled_by_chat_id: string | null;
  created_by: string;
  created_at: string;
  informant_id: string | null;
  informant_role: string | null;
  tool_version: string | null;
  age_at_event_months: number | null;
  grade_at_event: string | null;
  type_title: string;
  type_key: string;
  type_category: string;
  type_icon: string | null;
  type_bands: string | null;
  type_audience: string | null;
  type_family_fillable: number;
  student_name?: string;
}

interface EventFileRow {
  id: string;
  case_event_id: string;
  filename: string;
  mime_type: string;
  size_bytes: number;
  content_b64?: string;
  created_by: string | null;
  created_at: string;
}

interface EnsureTypeSpec {
  typeId: string;
  key: string;
  title: string;
  description: string;
  icon: string;
  category: string;
  audience: string;
  fieldsJson: string;
  bandsJson: string;
  subscalesJson: string | null;
  failMessage: string;
}

interface MicroEventInsert {
  studentId: string;
  student: StudentContext;
  actor: AuthContext;
  type: CaseEventTypeRecord;
  payload: Record<string, PayloadEntry>;
  analysis: CaseEventAnalysis;
  summary: string | null;
  occurredAt?: string | null;
  auditAction: string;
  auditChanges: Record<string, { from: unknown; to: unknown }>;
  logEvent: string;
  logData: Record<string, unknown>;
}

function fileRowToMeta(row: EventFileRow): CaseEventFileMeta {
  return {
    id: row.id,
    caseEventId: row.case_event_id,
    filename: row.filename,
    mimeType: row.mime_type,
    sizeBytes: row.size_bytes,
    createdBy: row.created_by,
    createdAt: row.created_at
  };
}

function parseJson<T>(raw: string | null, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function typeRowToRecord(r: TypeRow): CaseEventTypeRecord {
  return {
    id: r.id,
    key: r.key,
    title: r.title,
    description: r.description ?? null,
    category: r.category as CaseEventTypeRecord['category'],
    icon: r.icon,
    familyFillable: r.family_fillable === 1,
    fields: parseJson<CaseEventField[]>(r.fields, []),
    bands: r.bands ? parseJson<CaseEventBand[] | null>(r.bands, null) : null,
    subscales: r.subscales ? parseJson<CaseEventSubscale[] | null>(r.subscales, null) : null,
    tags: r.tags ? parseJson<string[]>(r.tags, []) : [],
    audience: (r.audience as CaseEventTypeRecord['audience']) ?? 'family',
    toolSource: r.tool_source ?? null,
    toolNorm: r.tool_norm ?? null,
    active: r.active === 1,
    isSystem: r.is_system === 1,
    createdAt: r.created_at,
    updatedAt: r.updated_at
  };
}

function eventRowToRecord(r: EventRow): CaseEventRecord {
  return {
    id: r.id,
    eventTypeId: r.event_type_id,
    typeKey: r.type_key,
    typeTitle: r.type_title,
    typeCategory: r.type_category as CaseEventRecord['typeCategory'],
    typeIcon: r.type_icon,
    typeBands: r.type_bands ? parseJson<CaseEventBand[] | null>(r.type_bands, null) : null,
    typeAudience: (r.type_audience as CaseEventRecord['typeAudience']) ?? 'family',
    typeFamilyFillable: r.type_family_fillable === 1,
    studentId: r.student_id,
    staffId: r.staff_id,
    staffName: r.staff_name,
    appointmentId: r.appointment_id,
    occurredAt: r.occurred_at,
    status: r.status as CaseEventStatus,
    payload: r.payload ? parseJson<Record<string, { value: string; label: string }> | null>(r.payload, null) : null,
    analysis: r.analysis ? parseJson<CaseEventAnalysis | null>(r.analysis, null) : null,
    summary: r.summary,
    fillExpiresAt: r.fill_expires_at,
    sentAt: r.sent_at ?? null,
    sentCount: r.sent_count ?? 0,
    filledByChatId: r.filled_by_chat_id ?? null,
    informantId: r.informant_id ?? null,
    informantRole: (r.informant_role as RespondentRole | null) ?? null,
    toolVersion: r.tool_version ?? null,
    ageAtEventMonths: r.age_at_event_months ?? null,
    gradeAtEvent: r.grade_at_event ?? null,
    createdAt: r.created_at
  };
}

function newTypeKey(): string {
  const rnd = crypto.randomUUID().replace(/-/g, '').slice(0, 10);
  return `t-${rnd}`;
}

function assertNotSystemType(row: TypeRow, action: string): void {
  if (row.is_system === 1) {
    throw new ConflictError(`این ابزار سیستمیِ باتری بالینی است و ${action} آن از پنل مجاز نیست — تغییر ملاک فقط با نسخه جدید سامانه`);
  }
}

export function createCaseEventsService(deps: CaseEventDeps): CaseEventsService {
  const { db, audit, logger } = deps;
  const log = logger.child('case-events');
  const now = deps.now ?? (() => new Date());
  const fillExpiryHours = deps.fillExpiryHours ?? 168;
  const occurredAtOf = (raw: string | null | undefined): string | null => {
    if (raw === undefined || raw === null || String(raw).trim() === '') return null;
    const s = String(raw).trim();
    if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,3})?Z$/.test(s) || !Number.isFinite(Date.parse(s))) {
      throw new ValidationError('تاریخ رویداد باید ISO UTC معتبر باشد — مثال: 2026-12-01T09:30:00.000Z');
    }
    if (Date.parse(s) > now().getTime() + 60_000) {
      throw new ValidationError('تاریخ رویداد نمی‌تواند در آینده باشد');
    }
    return s;
  };
  let sendFn: SendObserver | null = null;
  let fillFn: FillObserver | null = null;
  let focusFn: MonitorFocusProvider | null = null;

  const EVENT_SELECT = `
    SELECT e.id, e.event_type_id, e.student_id, e.staff_id, s.full_name AS staff_name,
           e.appointment_id, e.occurred_at, e.status, e.payload, e.analysis, e.summary,
           e.fill_expires_at, e.sent_at, e.sent_count, e.filled_by_chat_id, e.created_by, e.created_at,
           e.informant_id, e.informant_role, e.tool_version, e.age_at_event_months, e.grade_at_event,
           t.title AS type_title, t.key AS type_key, t.category AS type_category, t.icon AS type_icon, t.bands AS type_bands,
           t.audience AS type_audience, t.family_fillable AS type_family_fillable
      FROM case_events e
      JOIN case_event_types t ON t.id = e.event_type_id
      LEFT JOIN staff s ON s.id = e.staff_id
     WHERE e.deleted_at IS NULL`;

  async function loadTypeRow(id: string): Promise<TypeRow> {
    const row = await db.queryOne<TypeRow>(
      `SELECT * FROM case_event_types WHERE id = ? AND deleted_at IS NULL`,
      [id]
    );
    if (!row) throw new NotFoundError('نوع رویداد');
    return row;
  }

  async function loadTypeRowByKey(key: string): Promise<TypeRow | null> {
    return db.queryOne<TypeRow>(
      `SELECT * FROM case_event_types WHERE key = ? AND deleted_at IS NULL`,
      [key]
    );
  }

  /* گام ۱.۳۰.۱۷ — گیت مالکیت ارسال: درمانگر فقط برای دانش‌آموزانِ مالکِ خودش فرم/پرسش‌نامه ارسال می‌کند
     (ثبت گزارش جلسه همچنان برای همهٔ پرونده‌ها باز است — مالکیت فقط ارسال را محدود می‌کند) */
  async function assertTherapistOwnsStudent(actor: AuthContext | null | undefined, studentId: string): Promise<void> {
    if (!actor || actor.role !== 'therapist') return;
    const row = await db.queryOne<{ owner_staff_id: string | null }>(
      `SELECT owner_staff_id FROM students WHERE id = ?`, [studentId]
    );
    if (!row) throw new NotFoundError('دانش‌آموز');
    if (row.owner_staff_id !== actor.staffId) {
      throw new ForbiddenError('این دانش‌آموز در پروندهٔ شما نیست — ارسال فرم فقط برای دانش‌آموزان خودتان مجاز است');
    }
  }

  async function assertStudent(studentId: string): Promise<StudentContext> {
    const ctx = await studentContextOf(db, studentId);
    if (!ctx.id) throw new NotFoundError('دانش‌آموز');
    return ctx;
  }

  async function ensureTypeRow(key: string, build: () => EnsureTypeSpec): Promise<TypeRow> {
    const existing = await loadTypeRowByKey(key);
    if (existing) return existing;
    const spec = build();
    await db.execute(
      `INSERT OR IGNORE INTO case_event_types
         (id, key, title, description, category, icon, family_fillable, fields, bands, subscales, tags, audience, active, created_by, is_system, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?, ?, NULL, ?, 0, 'seed-', 1, ?, ?)`,
      [
        spec.typeId, spec.key, spec.title, spec.description, spec.category, spec.icon,
        spec.fieldsJson, spec.bandsJson, spec.subscalesJson, spec.audience,
        now().toISOString(), now().toISOString()
      ]
    );
    const row = await loadTypeRowByKey(spec.key);
    if (!row) throw new ConflictError(spec.failMessage);
    return row;
  }

  async function ensureSensoryChipType(): Promise<TypeRow> {
    return ensureTypeRow(SENSORY_CHIP_KEY, () => ({
      typeId: SENSORY_CHIP_TYPE_ID,
      key: SENSORY_CHIP_KEY,
      title: 'چیپ غربالگری حسی — ثبت درمانگر',
      description: 'سه مشاهده کوتاه حسی (صدا، نور، لمس و بافت) در سه سطح — ابزار میکروی دوکلیکی تب شناسایی؛ جایگزین ابزار استاندارد حسی نیست.',
      icon: 'گفت‌وگو',
      category: 'checklist',
      audience: 'family',
      fieldsJson: JSON.stringify(SENSORY_CHIP_FIELDS),
      bandsJson: JSON.stringify(SENSORY_CHIP_BANDS),
      subscalesJson: JSON.stringify(SENSORY_CHIP_SUBSCALES),
      failMessage: 'ثبت type چیپ حسی ممکن نشد'
    }));
  }

  async function ensureReadCoreType(): Promise<TypeRow> {
    return ensureTypeRow(READ_CORE_KEY, () => ({
      typeId: READ_CORE_TYPE_ID,
      key: READ_CORE_KEY,
      title: 'چیپ هسته خواندن — ثبت درمانگر',
      description: 'پنج مؤلفه هسته خواندن (آگاهی واج‌شناختی، رمزگشایی، روانی، واژگان، درک مطلب) در سه سطح — ابزار میکروی مرحله مهارت‌ها؛ پس از ثبت، پیشنهاد شرطی گام بعد بر پایه الگوی مؤلفه‌ها ساخته می‌شود. جایگزین ارزیابی جامع خواندن نیست.',
      icon: 'آموزش',
      category: 'checklist',
      audience: 'family',
      fieldsJson: JSON.stringify(READ_CORE_FIELDS),
      bandsJson: JSON.stringify(READ_CORE_BANDS),
      subscalesJson: JSON.stringify(READ_CORE_SUBSCALES),
      failMessage: 'ثبت type چیپ هسته خواندن ممکن نشد'
    }));
  }

  async function ensureRehabFxType(): Promise<TypeRow> {
    return ensureTypeRow(REHAB_FX_KEY, () => ({
      typeId: REHAB_FX_TYPE_ID,
      key: REHAB_FX_KEY,
      title: 'ارزیابی عملکردی توانبخشی ذهنی — ثبت درمانگر',
      description: 'شش حیطه شناختی پایه (توجه پایدار، توجه انتخابی، حافظه کاری، بازداری، انعطاف ذهنی، حل مسئله) با داده خام عددی و سطح راهنمای هر حیطه — آزمونِ درمانگر در مرکز حین جلسه؛ ملاک‌ها از معیار قبولی مهارت‌های چک‌لیست ۷ حیطه‌ای (رشدی-ملاکی). خط پایه مسیر توانبخشی و مبنای مقایسه جلسه‌به‌جلسه.',
      icon: 'شناختی',
      category: 'session',
      audience: 'staff',
      fieldsJson: JSON.stringify(rehabFxTypeFields()),
      bandsJson: JSON.stringify(REHAB_FX_BANDS),
      subscalesJson: null,
      failMessage: 'ثبت type ارزیابی عملکردی توانبخشی ممکن نشد'
    }));
  }

  function assertEditor(actor: AuthContext, creatorId: string): void {
    if (actor.role === 'manager') return;
    if (actor.staffId === creatorId) return;
    throw new ForbiddenError('ویرایش رویداد فقط توسط ثبت‌کننده یا مدیر مجاز است');
  }

  async function getEventRow(id: string): Promise<EventRow> {
    const row = await db.queryOne<EventRow>(`${EVENT_SELECT} AND e.id = ?`, [id]);
    if (!row) throw new NotFoundError('رویداد');
    return row;
  }

  async function runFollowUpHook(
    tx: Parameters<Parameters<typeof db.transaction>[0]>[0],
    event: { id: string; student_id: string },
    fields: CaseEventField[],
    payload: Record<string, { value: string; label: string }> | null,
    actor: AuthContext
  ): Promise<void> {
    if (!deps.followups) return;
    if (!extractFollowUpAction(fields, payload)) return;
    const name = deps.studentNameOf ? await deps.studentNameOf(event.student_id) : null;
    await deps.followups.createWithinTx(
      tx as never,
      {
        entityType: 'case_event',
        entityId: event.id,
        studentId: event.student_id,
        title: name ? `پیگیری اقدام بعدی جلسه — ${name}` : 'پیگیری اقدام بعدی جلسه',
        assigneeId: actor.staffId,
        dueAt: new Date(now().getTime() + FOLLOWUP_DEFAULT_DUE_DAYS * 24 * 60 * 60 * 1000).toISOString()
      },
      actor
    );
  }

  async function bindTeacherToEvent(row: EventRow, teacher: { name: string; teacherId: string | null }): Promise<void> {
    const current = parseJson<Record<string, unknown> | null>(row.payload, null) ?? {};
    current['teacher_binding'] = { name: teacher.name, teacherId: teacher.teacherId };
    const role = respondentRoleOf({
      audience: row.type_audience,
      familyFillable: row.type_family_fillable === 1,
      payload: current,
      staffId: row.staff_id
    });
    await db.execute(
      `UPDATE case_events SET payload = ?, informant_role = ?, updated_at = ? WHERE id = ?`,
      [JSON.stringify(current), role, now().toISOString(), row.id]
    );
  }

  async function notifyFillResult(input: FillObserverInput): Promise<void> {
    if (!fillFn) return;
    try {
      await fillFn(input);
    } catch (err) {
      log.warn('event.fill_observer_failed', { eventId: input.eventId, err: err instanceof Error ? err.message : String(err) });
    }
  }

  async function insertCompletedMicroEvent(spec: MicroEventInsert): Promise<CaseEventRecord> {
    const id = crypto.randomUUID();
    const occurredAt = spec.occurredAt ?? now().toISOString();
    const ctx = contextFieldsOf({
      type: spec.type, student: spec.student, occurredAt, payload: spec.payload, staffId: spec.actor.staffId, filledById: null
    });
    await db.transaction(async (tx) => {
      await tx.execute(
        `INSERT INTO case_events (id, event_type_id, student_id, staff_id, appointment_id, occurred_at,
                                  status, payload, analysis, summary, fill_token, fill_expires_at, created_by, created_at, updated_at,
                                  ${EVENT_CONTEXT_COLUMNS})
         VALUES (?, ?, ?, ?, NULL, ?, 'completed', ?, ?, ?, NULL, NULL, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [id, spec.type.id, spec.studentId, spec.actor.staffId, occurredAt, JSON.stringify(spec.payload), JSON.stringify(spec.analysis), spec.summary, spec.actor.staffId, occurredAt, occurredAt, ...eventContextParams(ctx)]
      );
      await audit.logInTransaction(tx, {
        actorId: spec.actor.staffId,
        action: spec.auditAction,
        resourceType: 'case_event',
        resourceId: id,
        changes: spec.auditChanges
      });
    });
    log.info(spec.logEvent, { id, ...spec.logData });
    return eventRowToRecord(await getEventRow(id));
  }

  return {

    async listTypes(filters) {
      const conds: string[] = ['deleted_at IS NULL'];
      const params: unknown[] = [];
      if (filters?.activeOnly) conds.push('active = 1');
      if (filters?.category) {
        conds.push('category = ?');
        params.push(filters.category);
      }
      const rows = await db.query<TypeRow>(
        `SELECT * FROM case_event_types WHERE ${conds.join(' AND ')} ORDER BY category, created_at`,
        params
      );
      return rows.map(typeRowToRecord);
    },

    async getTypeById(id) {
      try {
        const row = await loadTypeRow(id);
        return typeRowToRecord(row);
      } catch {
        return null;
      }
    },

    async createType(input, actor) {
      validateTypeDefinition({ category: input.category, fields: input.fields, bands: input.bands ?? null, familyFillable: input.familyFillable, subscales: input.subscales ?? null });
      const id = crypto.randomUUID();
      const key = newTypeKey();
      await db.execute(
        `INSERT INTO case_event_types (id, key, title, description, category, icon, family_fillable, fields, bands, subscales, tags, audience, tool_source, tool_norm, active, created_by, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?)`,
        [
          id, key, input.title, input.description?.trim() || null, input.category, input.icon ?? null,
          input.familyFillable ? 1 : 0,
          JSON.stringify(input.fields),
          input.bands && input.bands.length > 0 ? JSON.stringify(input.bands) : null,
          input.subscales && input.subscales.length > 0 ? JSON.stringify(input.subscales) : null,
          input.tags && input.tags.length > 0 ? JSON.stringify(input.tags) : null,
          input.audience ?? 'family',
          input.toolSource?.trim() || null,
          input.toolNorm?.trim() || null,
          actor.staffId, now().toISOString(), now().toISOString()
        ]
      );
      await audit.log({
        actorId: actor.staffId,
        action: 'case_event.type.created',
        resourceType: 'case_event_type',
        resourceId: id,
        changes: {
          title: { from: null, to: input.title },
          category: { from: null, to: input.category },
          fieldCount: { from: null, to: input.fields.length }
        }
      });
      log.info('type.created', { id, key, category: input.category });
      const row = await loadTypeRow(id);
      return typeRowToRecord(row);
    },

    async updateType(id, input, actor) {
      const row = await loadTypeRow(id);
      assertNotSystemType(row, 'ویرایش');
      const current = typeRowToRecord(row);
      const next = {
        title: input.title ?? current.title,
        description: input.description !== undefined ? input.description?.trim() || null : current.description,
        category: input.category ?? current.category,
        icon: input.icon !== undefined ? input.icon ?? null : current.icon,
        familyFillable: input.familyFillable ?? current.familyFillable,
        fields: input.fields ?? current.fields,
        bands: input.bands !== undefined ? input.bands ?? null : current.bands,
        subscales: input.subscales !== undefined ? input.subscales ?? null : current.subscales,
        tags: input.tags !== undefined ? input.tags ?? [] : current.tags,
        audience: input.audience !== undefined ? input.audience ?? 'family' : current.audience,
        toolSource: input.toolSource !== undefined ? input.toolSource?.trim() || null : current.toolSource,
        toolNorm: input.toolNorm !== undefined ? input.toolNorm?.trim() || null : current.toolNorm
      };
      validateTypeDefinition({ category: next.category, fields: next.fields, bands: next.bands, familyFillable: next.familyFillable, subscales: next.subscales });
      await db.execute(
        `UPDATE case_event_types
            SET title = ?, description = ?, category = ?, icon = ?, family_fillable = ?, fields = ?, bands = ?, subscales = ?, tags = ?, audience = ?, tool_source = ?, tool_norm = ?, updated_at = ?
          WHERE id = ?`,
        [
          next.title, next.description, next.category, next.icon, next.familyFillable ? 1 : 0,
          JSON.stringify(next.fields), next.bands ? JSON.stringify(next.bands) : null,
          next.subscales && next.subscales.length > 0 ? JSON.stringify(next.subscales) : null,
          next.tags.length > 0 ? JSON.stringify(next.tags) : null, next.audience,
          next.toolSource, next.toolNorm,
          now().toISOString(), id
        ]
      );
      await audit.log({
        actorId: actor.staffId,
        action: 'case_event.type.updated',
        resourceType: 'case_event_type',
        resourceId: id,
        changes: {
          title: { from: current.title, to: next.title },
          fieldCount: { from: current.fields.length, to: next.fields.length }
        }
      });
      log.info('type.updated', { id });
      return typeRowToRecord(await loadTypeRow(id));
    },

    async deactivateType(id, actor) {
      const row = await loadTypeRow(id);
      assertNotSystemType(row, 'غیرفعال‌سازی');
      await db.execute(
        `UPDATE case_event_types SET active = 0, updated_at = ? WHERE id = ?`,
        [now().toISOString(), id]
      );
      await audit.log({
        actorId: actor.staffId,
        action: 'case_event.type.deactivated',
        resourceType: 'case_event_type',
        resourceId: id,
        changes: { active: { from: row.active, to: 0 } }
      });
      log.info('type.deactivated', { id });
      return true;
    },

    async deleteType(id, actor) {
      if (actor.role !== 'manager') {
        throw new ForbiddenError('حذف قالب فقط برای مدیر مجاز است');
      }
      const row = await loadTypeRow(id);
      assertNotSystemType(row, 'حذف');
      const used = await db.queryOne<{ n: number }>(
        `SELECT COUNT(*) AS n FROM case_events WHERE event_type_id = ?`,
        [id]
      );
      if ((used?.n ?? 0) > 0) {
        throw new ConflictError('به این قالب رویداد ثبت شده — به‌جای حذف، غیرفعال‌سازی کنید (سابقه پرونده حفظ می‌شود)');
      }
      await db.execute(
        `UPDATE case_event_types SET deleted_at = ?, active = 0, updated_at = ? WHERE id = ?`,
        [now().toISOString(), now().toISOString(), id]
      );
      await audit.log({
        actorId: actor.staffId,
        action: 'case_event.type.deleted',
        resourceType: 'case_event_type',
        resourceId: id,
        changes: { title: { from: row.title, to: null } }
      });
      log.info('type.deleted', { id });
      return true;
    },

    async listEventsByStudent(studentId, filters) {
      const limit = Math.min(Math.max(filters?.limit ?? 50, 1), 200);
      const rows = await db.query<EventRow>(
        `${EVENT_SELECT} AND e.student_id = ? ORDER BY e.occurred_at DESC, e.created_at DESC LIMIT ?`,
        [studentId, limit]
      );
      return rows.map(eventRowToRecord);
    },

    async listEventsByAppointment(appointmentId, actor) {
      const appt = await db.queryOne<{ staff_id: string }>(
        `SELECT staff_id FROM appointments WHERE id = ?`,
        [appointmentId]
      );
      if (!appt) throw new NotFoundError('نوبت');
      if (actor.role !== 'manager' && appt.staff_id !== actor.staffId) {
        throw new ForbiddenError('رویدادهای یک نوبت فقط برای همکارِ همان نوبت یا مدیر قابل مشاهده است');
      }
      const rows = await db.query<EventRow>(
        `${EVENT_SELECT} AND e.appointment_id = ? ORDER BY e.occurred_at DESC, e.created_at DESC`,
        [appointmentId]
      );
      return rows.map(eventRowToRecord);
    },

    async listEventsByAppointments(appointmentIds) {
      const ids = [...new Set(appointmentIds)].filter((x) => typeof x === 'string' && x.length > 0).slice(0, 100);
      if (ids.length === 0) return new Map();
      const rows = await db.query<EventRow>(
        `${EVENT_SELECT} AND e.appointment_id IN (${ids.map(() => '?').join(', ')})
          ORDER BY e.occurred_at DESC, e.created_at DESC`,
        ids
      );
      const map = new Map<string, CaseEventRecord[]>();
      for (const r of rows) {
        const rec = eventRowToRecord(r);
        const arr = map.get(rec.appointmentId ?? '') ?? [];
        arr.push(rec);
        map.set(rec.appointmentId ?? '', arr);
      }
      return map;
    },

    async probeSeries(studentId, keys) {
      const cleaned = [...new Set((keys ?? []).map((k) => String(k).trim()).filter((k) => TOOL_REGISTRY[k]?.familyKey?.startsWith('probe-')))];
      if (cleaned.length === 0) throw new ValidationError('کلید معتبری برای سری زمانی پروب داده نشده است');
      const rows = await db.query<ProbeSeriesRow>(
        `SELECT e.id, e.occurred_at, e.payload, e.analysis, t.key AS type_key
           FROM case_events e
           JOIN case_event_types t ON t.id = e.event_type_id
          WHERE e.student_id = ? AND e.status = 'completed' AND e.deleted_at IS NULL
            AND t.key IN (${inPlaceholders(cleaned.length)})
          ORDER BY e.occurred_at ASC, e.created_at ASC`,
        [studentId, ...cleaned]
      );
      const byKey = new Map<string, { point: ProbeSeriesPoint; label: string; unit: string }[]>(cleaned.map((k) => [k, []]));
      for (const r of rows) {
        const item = probeSeriesPointOf(r);
        if (item) byKey.get(r.type_key)?.push(item);
      }
      return cleaned.map((key) => {
        const items = byKey.get(key) ?? [];
        const last = items[items.length - 1];
        const fallback = PROBE_SERIES_FALLBACK[key];
        return {
          key,
          metricLabel: last?.label ?? fallback?.label ?? key,
          unit: last?.unit ?? fallback?.unit ?? null,
          points: items.map((it) => it.point)
        };
      });
    },

    async getEventById(id) {
      try {
        return eventRowToRecord(await getEventRow(id));
      } catch {
        return null;
      }
    },

    async createEvent(input, actor) {
      const student = await assertStudent(input.studentId);
      const type = typeRowToRecord(await loadTypeRow(input.eventTypeId));
      if (!type.active) throw new ConflictError('این نوع رویداد غیرفعال است');

      const isChecklist = type.category === 'checklist';
      const asDraft = Boolean(input.draft) && !isChecklist;
      let status: CaseEventStatus = 'completed';
      let payload: Record<string, { value: string; label: string }> | null = null;
      let analysis: CaseEventAnalysis | null = null;
      let summary: string | null = null;
      let fillToken: string | null = null;
      let fillExpires: string | null = null;

      if (isChecklist) {
        status = 'pending_family';
        fillToken = crypto.randomUUID();
        fillExpires = new Date(now().getTime() + fillExpiryHours * 3600_000).toISOString();
      } else {
        payload = buildEventPayload(type.fields, input.values ?? {}, !asDraft);
        if (!asDraft) {
          payload = await applyWechslerHook(db, type.key, payload, input.studentId, input.occurredAt ?? now().toISOString());
          const wiring = await probeV2WiringOf(db, type.key, payload, {
            studentId: input.studentId,
            occurredAt: input.occurredAt ?? now().toISOString(),
            informantId: actor.staffId ?? null
          });
          if (wiring) {
            payload = wiring.payload;
            analysis = wiring.analysis;
          }
        }
        summary = buildSummary(summarySafePayload(payload), analysis);
        if (asDraft) status = 'draft';
      }

      const id = crypto.randomUUID();
      const occurredAt = input.occurredAt ?? now().toISOString();
      const ctx = contextFieldsOf({ type, student, occurredAt, payload, staffId: actor.staffId, filledById: null });
      await db.transaction(async (tx) => {
        await tx.execute(
          `INSERT INTO case_events (id, event_type_id, student_id, staff_id, appointment_id, occurred_at,
                                    status, payload, analysis, summary, fill_token, fill_expires_at, created_by, created_at, updated_at,
                                    ${EVENT_CONTEXT_COLUMNS})
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            id, type.id, input.studentId, actor.staffId, input.appointmentId ?? null, occurredAt,
            status, payload ? JSON.stringify(payload) : null, analysis ? JSON.stringify(analysis) : null, summary,
            fillToken, fillExpires, actor.staffId, now().toISOString(), now().toISOString(), ...eventContextParams(ctx)
          ]
        );
        await audit.logInTransaction(tx, {
          actorId: actor.staffId,
          action: 'case_event.created',
          resourceType: 'case_event',
          resourceId: id,
          changes: {
            eventTypeId: { from: null, to: type.id },
            studentId: { from: null, to: input.studentId },
            status: { from: null, to: status },
            fieldCount: { from: null, to: type.fields.length }
          }
        });
        if (!asDraft) {
          await runFollowUpHook(tx, { id, student_id: input.studentId }, type.fields, payload, actor);
        }
      });
      log.info('event.created', { id, type: type.key, studentId: input.studentId, status });
      return eventRowToRecord(await getEventRow(id));
    },

    async createSensoryChipEvent(studentId, input, actor) {
      const student = await assertStudent(studentId);
      const levels = validateSensoryChipLevels(input.levels);
      const type = typeRowToRecord(await ensureSensoryChipType());
      const payload = buildSensoryChipPayload(levels);
      const analysis = analyzeSensoryChip(levels);
      const summary = buildSummary(payload, analysis);
      return insertCompletedMicroEvent({
        studentId,
        student,
        actor,
        type,
        payload,
        analysis,
        summary,
        auditAction: 'case_event.sensory_chip_created',
        auditChanges: {
          eventTypeId: { from: null, to: type.id },
          studentId: { from: null, to: studentId },
          total: { from: null, to: analysis.score },
          band: { from: null, to: analysis.band }
        },
        logEvent: 'event.sensory_chip_created',
        logData: { studentId, score: analysis.score, band: analysis.band }
      });
    },

    async createReadCoreEvent(studentId, input, actor) {
      const student = await assertStudent(studentId);
      const levels = validateReadCoreLevels(input.levels);
      const type = typeRowToRecord(await ensureReadCoreType());
      const payload = buildReadCorePayload(levels);
      const analysis = analyzeReadCore(levels);
      const summary = buildSummary(payload, analysis);
      return insertCompletedMicroEvent({
        studentId,
        student,
        actor,
        type,
        payload,
        analysis,
        summary,
        auditAction: 'case_event.read_core_created',
        auditChanges: {
          eventTypeId: { from: null, to: type.id },
          studentId: { from: null, to: studentId },
          total: { from: null, to: analysis.score },
          band: { from: null, to: analysis.band }
        },
        logEvent: 'event.read_core_created',
        logData: { studentId, score: analysis.score, band: analysis.band }
      });
    },

    async createProbeEvent(studentId, input, actor) {
      const student = await assertStudent(studentId);
      const areaRaw = String(input.area ?? '').trim();
      if (!(areaRaw in PROBE_AREA_KEYS)) {
        throw new ValidationError('حوزه آزمون نامعتبر است — خواندن، نوشتن یا حساب');
      }
      const area = areaRaw as ProbeArea;
      const values = validateProbeValues(area, input.values);
      const occurredAt = occurredAtOf(input.occurredAt);
      const typeRow = await loadTypeRowByKey(PROBE_AREA_KEYS[area]);
      if (!typeRow) throw new ConflictError('ابزار آزمون عملکرد در کتابخانه فرم نیست');
      const type = typeRowToRecord(typeRow);
      const result = analyzeProbe(area, values);
      const payload = buildProbePayload(area, values, result);
      const analysis = probeAnalysisOf(area, values, result);
      const summary = buildSummary(payload, analysis);
      return insertCompletedMicroEvent({
        studentId,
        student,
        actor,
        type,
        payload,
        analysis,
        summary,
        occurredAt,
        auditAction: 'case_event.probe_created',
        auditChanges: {
          eventTypeId: { from: null, to: type.id },
          studentId: { from: null, to: studentId },
          area: { from: null, to: area },
          pct: { from: null, to: result.pct },
          band: { from: null, to: result.band.label }
        },
        logEvent: 'event.probe_created',
        logData: { studentId, area, pct: result.pct, band: result.band.label }
      });
    },

    async createRehabFxEvent(studentId, input, actor) {
      const student = await assertStudent(studentId);
      const values = validateRehabFxValues(input.values);
      const type = typeRowToRecord(await ensureRehabFxType());
      const result = analyzeRehabFx(values);
      const payload = buildRehabFxPayload(values, result);
      const analysis = rehabFxAnalysisOf(values, result);
      const summary = buildSummary(payload, analysis);
      return insertCompletedMicroEvent({
        studentId,
        student,
        actor,
        type,
        payload,
        analysis,
        summary,
        auditAction: 'case_event.rehab_fx_created',
        auditChanges: {
          eventTypeId: { from: null, to: type.id },
          studentId: { from: null, to: studentId },
          ok: { from: null, to: result.counts.ok },
          weak: { from: null, to: result.counts.weak },
          band: { from: null, to: result.band.label }
        },
        logEvent: 'event.rehab_fx_created',
        logData: { studentId, ok: result.counts.ok, weak: result.counts.weak, band: result.band.label }
      });
    },

    async updateEvent(id, input, actor) {
      const row = await getEventRow(id);
      assertEditor(actor, row.staff_id ?? row.created_by);
      if (row.status !== 'completed' && row.status !== 'draft') {
        throw new ConflictError('فقط رویداد ثبت‌شده یا پیش‌نویس قابل ویرایش است');
      }
      const type = typeRowToRecord(await loadTypeRow(row.event_type_id));
      const mergedValues: Record<string, string | number | null> = {};
      const currentPayload = parseJson<Record<string, { value: string; label: string }> | null>(row.payload, null) ?? {};
      for (const f of type.fields) {
        if (input.values && f.key in input.values) {
          mergedValues[f.key] = input.values[f.key];
        } else if (f.key in currentPayload) {
          mergedValues[f.key] = currentPayload[f.key].value;
        } else {
          mergedValues[f.key] = null;
        }
      }
      let payload = buildEventPayload(type.fields, mergedValues, row.status !== 'draft');
      let rebuiltAnalysis: CaseEventAnalysis | null = null;
      let analysisRebuilt = false;
      if (row.status !== 'draft') {
        payload = await applyWechslerHook(db, type.key, payload, row.student_id, row.occurred_at);
        const v1Area = (Object.keys(PROBE_AREA_KEYS) as ProbeArea[]).find((a) => PROBE_AREA_KEYS[a] === type.key) ?? null;
        const wiring = v1Area
          ? v1ProbeWiringOf(v1Area, payload)
          : await probeV2WiringOf(db, type.key, payload, {
              studentId: row.student_id,
              occurredAt: row.occurred_at,
              informantId: row.informant_id ?? null
            });
        if (wiring) {
          payload = wiring.payload;
          rebuiltAnalysis = wiring.analysis;
          analysisRebuilt = true;
        }
      }
      const summary = input.summary?.trim() ? input.summary.trim() : buildSummary(summarySafePayload(payload), analysisRebuilt ? rebuiltAnalysis : null);
      if (analysisRebuilt) {
        await db.execute(
          `UPDATE case_events SET payload = ?, analysis = ?, summary = ?, updated_at = ? WHERE id = ?`,
          [JSON.stringify(payload), JSON.stringify(rebuiltAnalysis), summary, now().toISOString(), id]
        );
      } else {
        await db.execute(
          `UPDATE case_events SET payload = ?, summary = ?, updated_at = ? WHERE id = ?`,
          [JSON.stringify(payload), summary, now().toISOString(), id]
        );
      }
      await audit.log({
        actorId: actor.staffId,
        action: 'case_event.updated',
        resourceType: 'case_event',
        resourceId: id,
        changes: { fieldsEdited: { from: null, to: input.values ? Object.keys(input.values).length : 0 } }
      });
      log.info('event.updated', { id });
      return eventRowToRecord(await getEventRow(id));
    },

    async finalizeEvent(id, actor) {
      await db.transaction(async (tx) => {
        const row = await tx.queryOne<EventRow>(`${EVENT_SELECT} AND e.id = ?`, [id]);
        if (!row) throw new NotFoundError('رویداد');
        assertEditor(actor, row.staff_id ?? row.created_by);
        if (row.status !== 'draft') {
          throw new ConflictError('فقط پیش‌نویس قابل نهایی‌سازی است');
        }
        const type = typeRowToRecord(await loadTypeRow(row.event_type_id));
        const currentPayload = parseJson<Record<string, { value: string; label: string }> | null>(row.payload, null) ?? {};
        const mergedValues: Record<string, string | number | null> = {};
        for (const f of type.fields) {
          mergedValues[f.key] = f.key in currentPayload ? currentPayload[f.key].value : null;
        }
        const payload = buildEventPayload(type.fields, mergedValues, true);
        const hookedPayload = await applyWechslerHook(db, type.key, payload, row.student_id, row.occurred_at);
        const wiring = await probeV2WiringOf(db, type.key, hookedPayload, {
          studentId: row.student_id,
          occurredAt: row.occurred_at,
          informantId: row.informant_id ?? null
        });
        if (wiring) {
          const summary = buildSummary(summarySafePayload(wiring.payload), wiring.analysis);
          await tx.execute(
            `UPDATE case_events SET status = 'completed', payload = ?, analysis = ?, summary = ?, updated_at = ? WHERE id = ?`,
            [JSON.stringify(wiring.payload), JSON.stringify(wiring.analysis), summary, now().toISOString(), id]
          );
        } else {
          const summary = buildSummary(summarySafePayload(hookedPayload), null);
          await tx.execute(
            `UPDATE case_events SET status = 'completed', payload = ?, summary = ?, updated_at = ? WHERE id = ?`,
            [JSON.stringify(hookedPayload), summary, now().toISOString(), id]
          );
        }
        await audit.logInTransaction(tx, {
          actorId: actor.staffId,
          action: 'case_event.finalized',
          resourceType: 'case_event',
          resourceId: id,
          changes: { status: { from: 'draft', to: 'completed' } }
        });
        await runFollowUpHook(tx, { id, student_id: row.student_id }, type.fields, payload, actor);
        log.info('event.finalized', { id });
      });
      return eventRowToRecord(await getEventRow(id));
    },

    async cancelEvent(id, actor) {
      const row = await getEventRow(id);
      if (isFamilySurveyKey(row.type_key) && actor.role !== 'manager') {
        throw new ForbiddenError('لغو نظرسنجی خانواده فقط از دسترسی مدیر مجاز است');
      }
      assertEditor(actor, row.staff_id ?? row.created_by);
      if (!canTransitionStatus(row.status, 'cancelled')) {
        throw new ConflictError('این رویداد در وضعیت فعلی قابل لغو نیست');
      }
      await db.execute(
        `UPDATE case_events SET status = 'cancelled', updated_at = ? WHERE id = ?`,
        [now().toISOString(), id]
      );
      await audit.log({
        actorId: actor.staffId,
        action: 'case_event.cancelled',
        resourceType: 'case_event',
        resourceId: id,
        changes: { status: { from: row.status, to: 'cancelled' } }
      });
      log.info('event.cancelled', { id });
      return eventRowToRecord(await getEventRow(id));
    },

    async deleteEvent(id, actor) {
      if (actor.role !== 'manager') {
        throw new ForbiddenError('حذف رویداد فقط برای مدیر مجاز است');
      }
      const row = await getEventRow(id);
      await db.execute(
        `UPDATE case_events SET deleted_at = ?, deleted_by = ?, updated_at = ? WHERE id = ?`,
        [now().toISOString(), actor.staffId, now().toISOString(), id]
      );
      await audit.log({
        actorId: actor.staffId,
        action: 'case_event.deleted',
        resourceType: 'case_event',
        resourceId: id,
        changes: {
          typeTitle: { from: row.type_title, to: null },
          studentId: { from: row.student_id, to: null },
          status: { from: row.status, to: 'deleted' }
        }
      });
      log.info('event.deleted', { id, deletedBy: actor.staffId });
    },

    async addEventFile(eventId, input, actor) {
      const check = validateFileInput(input);
      if (!check.ok) throw new ValidationError(check.reason);

      const contentB64 = stripDataUrlPrefix(input.contentB64);
      const filename = sanitizeFilename(input.filename);

      return db.transaction(async (tx) => {
        const row = await tx.queryOne<{ status: string }>(
          `SELECT status FROM case_events WHERE id = ?`,
          [eventId]
        );
        if (!row) throw new NotFoundError('رویداد');
        if (row.status === 'cancelled') throw new ConflictError('رویداد لغوشده پیوست نمی‌پذیرد');

        const count = await tx.queryOne<{ n: number }>(
          `SELECT COUNT(*) AS n FROM case_event_files WHERE case_event_id = ?`,
          [eventId]
        );
        if ((count?.n ?? 0) >= EVENT_FILES_MAX) {
          throw new ConflictError(`حداکثر ${EVENT_FILES_MAX} پیوست برای هر رویداد مجاز است`);
        }

        const id = crypto.randomUUID();
        const sizeBytes = estimateBase64Bytes(contentB64);
        await tx.execute(
          `INSERT INTO case_event_files (id, case_event_id, filename, mime_type, size_bytes, content_b64, created_by)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [id, eventId, filename, input.mimeType.toLowerCase(), sizeBytes, contentB64, actor.staffId]
        );
        await audit.logInTransaction(tx, {
          actorId: actor.staffId,
          action: 'case_event.file.add',
          resourceType: 'case_event',
          resourceId: eventId,
          changes: { filename: { from: null, to: filename }, sizeBytes: { from: null, to: sizeBytes } }
        });
        return {
          id,
          caseEventId: eventId,
          filename,
          mimeType: input.mimeType.toLowerCase(),
          sizeBytes,
          createdBy: actor.staffId,
          createdAt: now().toISOString()
        };
      });
    },

    async listEventFiles(eventId) {
      const rows = await db.query<EventFileRow>(
        `SELECT id, case_event_id, filename, mime_type, size_bytes, created_by, created_at
           FROM case_event_files WHERE case_event_id = ? ORDER BY created_at`,
        [eventId]
      );
      return rows.map(fileRowToMeta);
    },

    async getEventFile(eventId, fileId) {
      const row = await db.queryOne<EventFileRow>(
        `SELECT id, case_event_id, filename, mime_type, size_bytes, content_b64, created_by, created_at
           FROM case_event_files WHERE id = ? AND case_event_id = ?`,
        [fileId, eventId]
      );
      if (!row) throw new NotFoundError('پیوست');
      return { ...fileRowToMeta(row), bytes: base64ToBytes(stripDataUrlPrefix(row.content_b64 ?? '')) };
    },

    async deleteEventFile(eventId, fileId, actor) {
      await db.transaction(async (tx) => {
        const row = await tx.queryOne<EventFileRow>(
          `SELECT id, case_event_id, filename, mime_type, size_bytes, content_b64, created_by, created_at
             FROM case_event_files WHERE id = ? AND case_event_id = ?`,
          [fileId, eventId]
        );
        if (!row) throw new NotFoundError('پیوست');
        const event = await tx.queryOne<{ staff_id: string | null; created_by: string }>(
          `SELECT staff_id, created_by FROM case_events WHERE id = ?`,
          [eventId]
        );
        if (event) assertEditor(actor, event.staff_id ?? event.created_by);

        await tx.execute(`DELETE FROM case_event_files WHERE id = ?`, [fileId]);
        await audit.logInTransaction(tx, {
          actorId: actor.staffId,
          action: 'case_event.file.delete',
          resourceType: 'case_event',
          resourceId: eventId,
          changes: { filename: { from: row.filename, to: null } }
        });
      });
    },

    async guardianChats(studentId) {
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
    },

    async assertFamilyChat(studentId, chatId) {
      const chats = await this.guardianChats(studentId);
      return chats.includes(chatId);
    },

    async teacherChats(studentId) {
      const rows = await db.query<{ chat_id: string }>(
        `SELECT DISTINCT l.chat_id
           FROM class_bot_links l
           JOIN students s ON s.class_id = l.class_id
          WHERE s.id = ? AND l.status = 'linked' AND l.chat_id IS NOT NULL`,
        [studentId]
      );
      return [...new Set(rows.map((r) => r.chat_id))];
    },

    async suggestTypesForStudent(studentId) {
      const [tagRows, typeRows] = await Promise.all([
        db.query<{ id: string; name: string }>(
          `SELECT t.id, t.name
             FROM student_tags st
             JOIN tags t ON t.id = st.tag_id
            WHERE st.student_id = ? AND t.active = 1`,
          [studentId]
        ),
        db.query<TypeRow>(
          `SELECT * FROM case_event_types
            WHERE deleted_at IS NULL AND active = 1
              AND category = 'checklist'
            ORDER BY created_at`
        )
      ]);
      const studentTagIds = new Set(tagRows.map((r) => r.id));
      const tagNames = new Map(tagRows.map((r) => [r.id, r.name] as const));
      const items: ChecklistSuggestion[] = typeRows.map((row) => {
        const type = typeRowToRecord(row);
        const matched = type.tags
          .filter((id) => studentTagIds.has(id))
          .map((id) => ({ id, name: tagNames.get(id) ?? '' }))
          .filter((m) => m.name.length > 0);
        return { type, matched, score: matched.length };
      });
      const audienceRank: Record<string, number> = { both: 0, family: 1, teacher: 2 };
      items.sort(
        (a, b) =>
          b.score - a.score ||
          (audienceRank[a.type.audience] ?? 3) - (audienceRank[b.type.audience] ?? 3) ||
          a.type.title.localeCompare(b.type.title, 'fa')
      );
      return items;
    },

    async listPendingChecklists(ownerStaffId?: string | null) {
      const ownerFilter = ownerStaffId ? `AND st.owner_staff_id = ?` : '';
      const params: (string | null)[] = ownerStaffId ? [...FAMILY_SURVEY_EVENT_KEYS, ownerStaffId] : [...FAMILY_SURVEY_EVENT_KEYS];
      const rows = await db.query<EventRow>(
        `SELECT e.id, e.event_type_id, e.student_id, e.staff_id, s.full_name AS staff_name,
                e.appointment_id, e.occurred_at, e.status, e.payload, e.analysis, e.summary,
                e.fill_expires_at, e.sent_at, e.sent_count, e.created_by, e.created_at,
                e.filled_by_chat_id, e.informant_id, e.informant_role, e.tool_version, e.age_at_event_months, e.grade_at_event,
                t.title AS type_title, t.category AS type_category, t.icon AS type_icon,
                t.bands AS type_bands, t.audience AS type_audience,
                t.family_fillable AS type_family_fillable,
                st.first_name || ' ' || st.last_name AS student_name
           FROM case_events e
           JOIN case_event_types t ON t.id = e.event_type_id
           LEFT JOIN staff s ON s.id = e.staff_id
           JOIN students st ON st.id = e.student_id
          WHERE e.status = 'pending_family'
            AND t.category = 'checklist'
            AND t.key NOT IN (${FAMILY_SURVEY_EVENT_KEYS.map(() => '?').join(', ')})
            AND e.deleted_at IS NULL
            ${ownerFilter}
          ORDER BY e.occurred_at DESC LIMIT 100`,
      params
      );
      const nowMs = now().getTime();
      return rows.map((r) => {
        const rec = eventRowToRecord(r);
        return {
          id: rec.id,
          studentId: rec.studentId,
          studentName: r.student_name ?? '',
          typeId: rec.eventTypeId,
          typeTitle: rec.typeTitle,
          typeIcon: rec.typeIcon,
          typeAudience: (r.type_audience as CaseEventAudience) ?? 'family',
          occurredAt: rec.occurredAt,
          fillExpiresAt: rec.fillExpiresAt,
          sentAt: rec.sentAt,
          sentCount: rec.sentCount,
          expired: rec.fillExpiresAt ? new Date(rec.fillExpiresAt).getTime() < nowMs : false
        };
      });
    },

    async sendChecklistLink(eventId, input, actor) {
      if (!sendFn) throw new ConflictError('سرویس اعلان در دسترس نیست');
      const row = await getEventRow(eventId);
      await assertTherapistOwnsStudent(actor, row.student_id);
      const type = typeRowToRecord(await loadTypeRow(row.event_type_id));
      if (isFamilySurveyKey(row.type_key) && actor.role !== 'manager') {
        throw new ForbiddenError('ارسال نظرسنجی خانواده فقط از دسترسی مدیر مجاز است');
      }
      if (row.type_category !== 'checklist') throw new ValidationError('این رویداد چک‌لیست نیست');
      if (row.status !== 'pending_family') throw new ConflictError('این چک‌لیست در انتظار پاسخ نیست (قبلاً پر یا لغو شده)');
      if (!type.familyFillable) throw new ValidationError('این فرم برای پر کردن از سمت گیرنده طراحی نشده است');

      const teacherName = sanitizeTeacherName(input.teacherName ?? null);
      if (input.teacherName != null && String(input.teacherName).trim() !== '' && !teacherName) {
        throw new ValidationError('نام معلم برای اتصال لینک نامعتبر است');
      }
      const teacher = teacherName ? { name: teacherName, teacherId: input.teacherId ?? null } : null;
      if (teacher) await bindTeacherToEvent(row, teacher);

      const wanted: CaseEventAudience = input.audience ?? type.audience ?? (teacher ? 'teacher' : 'family');
      const familyChats = wanted === 'family' || wanted === 'both' ? await this.guardianChats(row.student_id) : [];
      const teacherList = wanted === 'teacher' || wanted === 'both' ? await this.teacherChats(row.student_id) : [];
      const chats = [...new Set([...familyChats, ...teacherList])];
      if (chats.length === 0) {
        throw new ConflictError(
          wanted === 'teacher'
            ? 'معلمی برای این پرونده به بله وصل نیست — اگر معلم تازه است، نامش را در همین فرم بنویسید تا لینک جداگانه بگیرد'
            : 'هنوز گفت‌وگویی به بله وصل نیست — ولیّ یا معلم باید با «کد اتصال» یک‌بار به بات پیام بدهد تا فرم برسد'
        );
      }

      const base = deps.publicBaseUrl?.trim() || null;
      if (!base) throw new ConflictError('آدرس عمومی سایت تنظیم نشده است — ساخت لینک فرم ممکن نیست');
      const link = await this.mintFillLink(eventId, base);
      if (!link) throw new ConflictError('ساخت لینک فرم ممکن نیست');

      if (type.key === HOME_MONITOR_EVENT_KEY && focusFn) {
        try {
          const focus = await focusFn(row.student_id, actor);
          if (focus) {
            const focusPayload = JSON.stringify({ _monitor_focus: { value: JSON.stringify(focus), label: 'کانون‌های پایش' } });
            await db.execute(`UPDATE case_events SET payload = ?, updated_at = ? WHERE id = ?`, [focusPayload, now().toISOString(), eventId]);
          }
        } catch (err) {
          log.warn('event.monitor_focus_failed', { eventId, err: err instanceof Error ? err.message : 'خطای نامشخص' });
        }
      }

      const studentName = (await deps.studentNameOf?.(row.student_id)) ?? 'دانش‌آموز';
      const note = input.note?.trim() ? input.note.trim() : null;
      const kindLabel = 'چک‌لیست';
      const extra = [
        `${kindLabel} «${type.title}»`,
        note ? `یادداشت: ${note}` : null,
        'فرم امن (۷ روز اعتبار):',
        link
      ].filter((x): x is string => Boolean(x)).join('\n');

      const minuteBucket = Math.floor(now().getTime() / 60_000);
      const template = teacher ? 'bot_teacher_checklist_link' as const : 'bot_checklist_link' as const;
      const sent = await sendFn({
        studentId: row.student_id,
        chats,
        template,
        vars: { studentName, extra, ...(teacher ? { teacherName: teacher.name } : {}) },
        dedupBase: `ce:${eventId}:${minuteBucket}`
      });

      const sentAt = now().toISOString();
      await db.execute(
        `UPDATE case_events SET sent_at = ?, sent_count = sent_count + ?, updated_at = ? WHERE id = ?`,
        [sentAt, sent, sentAt, eventId]
      );
      await audit.log({
        actorId: actor.staffId,
        action: 'case_event.link_sent',
        resourceType: 'case_event',
        resourceId: eventId,
        changes: {
          audience: { from: null, to: wanted },
          targets: { from: null, to: chats.length },
          sent: { from: null, to: sent },
          ...(teacher ? { teacherName: { from: null, to: teacher.name } } : {})
        }
      });
      log.info('event.link_sent', { eventId, wanted, targets: chats.length, sent, teacher: teacher?.name ?? null });
      return { sent, targets: chats, link };
    },

    async issueTeacherFillLink(eventId, input, actor) {
      const row = await getEventRow(eventId);
      await assertTherapistOwnsStudent(actor, row.student_id);
      const type = typeRowToRecord(await loadTypeRow(row.event_type_id));
      if (row.type_category !== 'checklist') throw new ValidationError('این رویداد چک‌لیست نیست');
      if (row.status !== 'pending_family') throw new ConflictError('این چک‌لیست در انتظار پاسخ نیست (قبلاً پر یا لغو شده)');
      if (!type.familyFillable) throw new ValidationError('این فرم برای پر کردن از سمت گیرنده طراحی نشده است');
      const teacherName = sanitizeTeacherName(input.teacherName ?? null);
      if (!teacherName) throw new ValidationError('نام معلم برای صدور لینک الزامی است');
      await bindTeacherToEvent(row, { name: teacherName, teacherId: input.teacherId ?? null });
      const base = deps.publicBaseUrl?.trim() || null;
      if (!base) throw new ConflictError('آدرس عمومی سایت تنظیم نشده است — ساخت لینک فرم ممکن نیست');
      const link = await this.mintFillLink(eventId, base);
      if (!link) throw new ConflictError('ساخت لینک فرم ممکن نیست');
      await audit.log({
        actorId: actor.staffId,
        action: 'case_event.teacher_link_issued',
        resourceType: 'case_event',
        resourceId: eventId,
        changes: { teacherName: { from: null, to: teacherName }, typeKey: { from: null, to: type.key } }
      });
      log.info('event.teacher_link_issued', { eventId, teacherName, typeKey: type.key });
      return { link, teacherName };
    },

    setSendObserver(fn) {
      sendFn = fn;
    },

    setFillObserver(fn) {
      fillFn = fn;
    },

    setMonitorFocusProvider(fn) {
      focusFn = fn;
    },

    async verifyFillToken(id, token) {
      if (!token || token.length < 8) return false;
      const row = await db.queryOne<{ fill_token: string | null }>(
        `SELECT fill_token FROM case_events WHERE id = ?`,
        [id]
      );
      return row?.fill_token === token;
    },

    async mintFillLink(id, publicBaseUrl) {
      const row = await db.queryOne<{ fill_token: string | null; status: string }>(
        `SELECT fill_token, status FROM case_events WHERE id = ?`,
        [id]
      );
      if (!row || row.status !== 'pending_family' || !row.fill_token) return null;
      const base = publicBaseUrl.replace(/\/+$/, '');
      return `${base}/public/case-events/${id}/fill?token=${row.fill_token}`;
    },

    async fillByFamily(id, input, actor) {
      const row = await getEventRow(id);
      const anchorType = typeRowToRecord(await loadTypeRow(row.event_type_id));
      if (row.type_category !== 'checklist') {
        throw new ValidationError('این رویداد چک‌لیست خانواده نیست');
      }
      if (row.status === 'cancelled') throw new ConflictError('این چک‌لیست لغو شده است');
      if (row.status !== 'pending_family') throw new ConflictError('این چک‌لیست قبلاً پاسخ گرفته است');
      if (input.viaWeb) {
        if (!row.fill_expires_at || new Date(row.fill_expires_at).getTime() < now().getTime()) {
          throw new ConflictError('مهلت پر کردن این چک‌لیست تمام شده است');
        }
      }

      const type = anchorType;
      const bands = type.bands;
      const subscales = type.subscales;
      const values = input.values;
      const scoredKeys = new Set(type.fields.filter((f) => f.type === 'scale' || f.type === 'single').map((f) => f.key));
      for (const f of type.fields) {
        if (f.type === 'longtext' || f.type === 'text') {
          if (f.required && String(values[f.key] ?? '').trim() === '') {
            throw new ValidationError(`آیتم «${f.label}» بی‌پاسخ مانده است`);
          }
          continue;
        }
        if (values[f.key] === undefined || values[f.key] === null) {
          throw new ValidationError(`آیتم «${f.label}» بی‌پاسخ مانده است`);
        }
      }
      const numericValues: Record<string, number> = Object.fromEntries(
        Object.entries(values)
          .filter(([k]) => scoredKeys.has(k))
          .map(([k, v]) => [k, Number(v)])
      );
      let analysis = analyzeChecklist(type.fields, bands, numericValues, subscales);
      const structured = buildSurveyStructuredInsight(type.fields, numericValues, subscales);
      if (structured && analysis.band === null) applySurveyStructuredAnalysis(analysis, structured);
      const teacher = teacherBindingOfPayload(parseJson<unknown>(row.payload, null));
      let payload = withTeacherName((() => {
        const p: Record<string, { value: string; label: string }> = {};
        for (const f of type.fields) {
          const raw = values[f.key];
          if (raw === undefined || raw === null || String(raw).trim() === '') continue;
          const display = f.type === 'single'
            ? (f.scoredOptions?.[Number(raw)]?.label ?? String(raw))
            : String(raw);
          p[f.key] = { value: display, label: f.label };
        }
        return p;
      })(), teacher);
      const previous = parseJson<Record<string, { value: string; label: string }> | null>(row.payload, null) ?? {};
      for (const [k, v] of Object.entries(previous)) {
        if (k.startsWith('_') && v && !payload[k]) payload[k] = v;
      }
      const sourceTag = input.viaWeb ? `web:${now().toISOString()}` : (input.sourceChatId ?? 'unknown');
      if (type.key === ODD_V2_KEY) {
        const wiring = await probeV2WiringOf(db, type.key, payload, {
          studentId: row.student_id,
          occurredAt: row.occurred_at,
          informantId: sourceTag
        });
        if (wiring) {
          payload = wiring.payload;
          analysis = wiring.analysis;
        }
      }
      const baseSummary = buildSummary(payload, analysis);
      const summary = analysis.survey
        ? (analysis.maxScore === 0
          ? surveyStructuredSummaryFa(analysis.survey)
          : [baseSummary, surveyStructuredSummaryFa(analysis.survey)].filter(Boolean).join(' — '))
        : baseSummary;
      const ctx = contextFieldsOf({
        type, student: await studentContextOf(db, row.student_id), occurredAt: row.occurred_at, payload, staffId: null, filledById: sourceTag
      });

      // گارد دابل‌سابمیت بات/وب — UPDATE مشروط به وضعیت؛ صفر بودن changes یعنی یکی دیگر
      // همین حالا فرم را پر کرده و باید ۴۰۹ برگردد، نه موفقِ جعلی (الگوی runGuardedUpdate فینانس).
      const fillRes = await db.execute(
        `UPDATE case_events
            SET status = 'completed', payload = ?, analysis = ?, summary = ?,
                filled_by_chat_id = ?, informant_id = ?, informant_role = ?,
                tool_version = COALESCE(tool_version, ?), age_at_event_months = COALESCE(age_at_event_months, ?), grade_at_event = COALESCE(grade_at_event, ?),
                updated_at = ?
          WHERE id = ? AND status = 'pending_family'`,
        [
          JSON.stringify(payload), JSON.stringify(analysis), summary, sourceTag, ctx.informantId, ctx.informantRole,
          ctx.toolVersion, ctx.ageAtEventMonths, ctx.gradeAtEvent, now().toISOString(), id
        ]
      );
      if (Number((fillRes.meta as { changes?: unknown } | undefined)?.changes ?? 0) === 0) {
        throw new ConflictError('این چک‌لیست قبلاً پاسخ گرفته است');
      }
      await audit.log({
        actorId: actor.staffId,
        action: 'case_event.family_filled',
        resourceType: 'case_event',
        resourceId: id,
        changes: {
          studentId: { from: null, to: row.student_id },
          answered: { from: null, to: analysis.answered },
          via: { from: null, to: input.viaWeb ? 'web' : 'bot' }
        }
      });
      log.info('event.family_filled', { id, answered: analysis.answered, score: analysis.score, via: input.viaWeb ? 'web' : 'bot' });
      await notifyFillResult({
        eventId: id,
        studentId: row.student_id,
        staffId: row.staff_id,
        formTitle: type.title,
        score: analysis.score,
        band: analysis.band ?? null,
        teacherName: teacher?.name ?? null,
        via: input.viaWeb ? 'web' : 'bot'
      });
      return eventRowToRecord(await getEventRow(id));
    },

    async createSurveyEvents(input, actor) {
      const typeKey = SURVEY_KIND_EVENT_KEYS[input.kind];
      const typeRow = await loadTypeRowByKey(typeKey);
      if (!typeRow || !typeRow.active) throw new ConflictError('نوع نظرسنجی در کتابخانه فعال نیست (migration 0105)');
      const type = typeRowToRecord(typeRow);
      const ids = [...new Set(input.studentIds.map((x) => String(x).trim()).filter(Boolean))];
      if (ids.length === 0) throw new ValidationError('هیچ دانش‌آموزی انتخاب نشده است');

      let therapistId: string | null = null;
      if (input.therapistId && String(input.therapistId).trim() !== '') {
        const t = await db.queryOne<{ id: string; active: number }>(
          `SELECT id, active FROM staff WHERE id = ?`,
          [String(input.therapistId).trim()]
        );
        if (!t) throw new NotFoundError('درمانگر');
        therapistId = t.id;
      }

      const base = deps.publicBaseUrl?.trim() || null;
      const created: SurveyEventItem[] = [];
      const nowIso = now().toISOString();
      const fillExpires = new Date(now().getTime() + fillExpiryHours * 3600_000).toISOString();

      for (const studentId of ids) {
        const student = await assertStudent(studentId);
        const id = crypto.randomUUID();
        const token = crypto.randomUUID();
        const ctx = contextFieldsOf({ type, student, occurredAt: nowIso, payload: null, staffId: therapistId ?? actor.staffId, filledById: null });
        await db.transaction(async (tx) => {
          await tx.execute(
            `INSERT INTO case_events (id, event_type_id, student_id, staff_id, appointment_id, occurred_at,
                                      status, payload, analysis, summary, fill_token, fill_expires_at, created_by, created_at, updated_at,
                                      ${EVENT_CONTEXT_COLUMNS})
             VALUES (?, ?, ?, ?, NULL, ?, 'pending_family', NULL, NULL, NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [id, type.id, studentId, therapistId ?? actor.staffId, nowIso, token, fillExpires, actor.staffId, nowIso, nowIso, ...eventContextParams(ctx)]
          );
          await audit.logInTransaction(tx, {
            actorId: actor.staffId,
            action: 'case_event.survey_created',
            resourceType: 'case_event',
            resourceId: id,
            changes: {
              studentId: { from: null, to: studentId },
              therapistId: { from: null, to: therapistId ?? actor.staffId },
              typeKey: { from: null, to: type.key },
              surveyKind: { from: null, to: input.kind }
            }
          });
        });
        created.push({
          id,
          studentId,
          studentName: (await deps.studentNameOf?.(studentId)) ?? '',
          therapistId: therapistId ?? actor.staffId,
          therapistName: null,
          status: 'pending_family',
          occurredAt: nowIso,
          createdAt: nowIso,
          fillExpiresAt: fillExpires,
          sentAt: null,
          link: base ? `${base.replace(/\/+$/, '')}/public/case-events/${id}/fill?token=${token}` : null,
          kind: input.kind,
          typeKey: type.key,
          typeTitle: type.title,
          centerScore: null,
          therapistScore: null,
          progressScore: null,
          nps: null,
          note: null
        });
      }
      log.info('event.surveys_created', { count: created.length, therapistId });
      return { created };
    },

    async listSurveys() {
      const placeholders = FAMILY_SURVEY_EVENT_KEYS.map(() => '?').join(', ');
      const rows = await db.query<SurveyListRow>(
        `SELECT e.id, e.student_id, e.staff_id, st.first_name || ' ' || st.last_name AS student_name, s.full_name AS staff_name,
                e.status, e.occurred_at, e.created_at, e.fill_expires_at, e.sent_at, e.fill_token, e.analysis, e.payload,
                t.key AS type_key, t.title AS type_title
           FROM case_events e
           JOIN case_event_types t ON t.id = e.event_type_id
           JOIN students st ON st.id = e.student_id
           LEFT JOIN staff s ON s.id = e.staff_id
          WHERE t.key IN (${placeholders}) AND e.deleted_at IS NULL
          ORDER BY e.created_at DESC LIMIT 500`,
        [...FAMILY_SURVEY_EVENT_KEYS]
      );
      const base = deps.publicBaseUrl?.trim() || null;
      return rows.map((r) => surveyItemOf(r, base));
    },

    async surveyInsights(days, opts) {
      const nowMs = now().getTime();
      const todayYmd = tehranTodayYmd(now());
      const firstYmd = addDaysYmd(todayYmd, -(days - 1));
      const earliestYmd = addDaysYmd(firstYmd, -days);
      const fromIso = tehranDayRange(earliestYmd).start;
      const toIso = tehranDayRange(todayYmd).end;
      const placeholders = FAMILY_SURVEY_EVENT_KEYS.map(() => '?').join(', ');
      const rows = await db.query<SurveyInsightDbRow>(
        `SELECT e.id, st.first_name || ' ' || st.last_name AS student_name, e.staff_id, s.full_name AS staff_name, e.status, e.filled_by_chat_id, e.fill_expires_at,
                e.created_at, e.analysis, e.payload, t.key AS type_key
           FROM case_events e
           JOIN case_event_types t ON t.id = e.event_type_id
           JOIN students st ON st.id = e.student_id
           LEFT JOIN staff s ON s.id = e.staff_id
          WHERE t.key IN (${placeholders}) AND e.deleted_at IS NULL AND e.created_at >= ? AND e.created_at <= ?
          ORDER BY e.created_at DESC LIMIT 2000`,
        [...FAMILY_SURVEY_EVENT_KEYS, fromIso, toIso]
      );
      const selfStaffId = typeof opts?.selfStaffId === 'string' && opts.selfStaffId.length > 0 ? opts.selfStaffId : null;
      const scoped = selfStaffId ? rows.filter((r) => r.staff_id === selfStaffId) : rows;
      const insights = buildSurveyInsights(scoped.map((r) => insightRowOf(r, nowMs)), { days, now: now() });
      return selfStaffId ? anonymizeSurveyInsightsForSelf(insights) : insights;
    }
  };
}
