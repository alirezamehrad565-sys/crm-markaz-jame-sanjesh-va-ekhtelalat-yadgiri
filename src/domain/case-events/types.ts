import type { AuthContext } from '@core/shared';
import type { DbClient } from '@core/db';

export type {
  SurveyInsights,
  SurveyInsightRow,
  SurveyWindowStats,
  SurveyTrendBucket,
  SurveyKindStat,
  SurveyTherapistCard,
  SurveyThemeStat,
  SurveyNoteItem
} from './survey-insights';

export const CASE_EVENT_CATEGORIES = ['session', 'checklist', 'note'] as const;
export type CaseEventCategory = (typeof CASE_EVENT_CATEGORIES)[number];

export const CASE_EVENT_AUDIENCES = ['family', 'teacher', 'both'] as const;
export type CaseEventAudience = (typeof CASE_EVENT_AUDIENCES)[number];

export const CASE_EVENT_INFORMANT_ROLES = ['parent', 'teacher', 'clinician'] as const;
export type RespondentRole = (typeof CASE_EVENT_INFORMANT_ROLES)[number];

export const CASE_EVENT_FIELD_TYPES = ['text', 'longtext', 'number', 'select', 'scale', 'single', 'heading'] as const;
export type CaseEventFieldType = (typeof CASE_EVENT_FIELD_TYPES)[number];

export interface CaseEventScoredOption {
  label: string;
  score: number;
}

export interface CaseEventSubscale {
  id: string;
  name: string;
  excludeFromTotal?: boolean;
  bands?: CaseEventBand[] | null;
}

export const CASE_EVENT_BAND_COLORS = ['ok', 'warn', 'danger'] as const;
export type CaseEventBandColor = (typeof CASE_EVENT_BAND_COLORS)[number];

export const CASE_EVENT_STATUSES = ['draft', 'completed', 'pending_family', 'cancelled'] as const;
export type CaseEventStatus = (typeof CASE_EVENT_STATUSES)[number];

export interface CaseEventField {
  key: string;
  label: string;
  type: CaseEventFieldType;
  options?: string[];
  scoredOptions?: CaseEventScoredOption[];
  scaleMax?: number;
  scaleLabels?: string[];
  required?: boolean;
  reverse?: boolean;
  critical?: boolean;
  criticalMin?: number;
  subscaleId?: string | null;
  hint?: string | null;
  teacherLabel?: string | null;
  teacherHint?: string | null;
}

export interface CaseEventBand {
  max: number;
  label: string;
  color?: CaseEventBandColor | null;
  advice?: string | null;
}

export interface CaseEventAnalysis {
  score: number;
  band: string | null;
  answered: number;
  total: number;
  maxScore: number;
  subscaleScores?: CaseEventSubscaleScore[];
  flags?: CaseEventFlag[];
  interpretation?: string | null;
  survey?: CaseEventSurveyAnalysis | null;
  dataStatus?: 'complete' | 'partial_draft' | 'out_of_range' | 'empty' | 'incomplete' | null;
  chips?: CaseEventChip[] | null;
  normFa?: string | null;
  limitationFa?: string | null;
}

export interface CaseEventChip {
  key: string;
  label: string;
  value: string;
}

export interface CaseEventSurveyDomain {
  id: string | null; name: string;
  items: number; answered: number; concerning: number;
  concern_pct: number;
}

export interface CaseEventSurveyFlag { key: string; question: string; answer: string }

export interface CaseEventSurveyAnalysis {
  grouped_by: 'subscale' | 'heading' | 'none';
  domains: CaseEventSurveyDomain[];
  flagged: CaseEventSurveyFlag[];
  items: number; answered: number; concerning: number; concern_pct: number;
  level: 'low' | 'medium' | 'high' | null;
  level_label: string | null;
  interpretation: string;
}

export interface CaseEventSubscaleScore {
  id: string;
  name: string;
  score: number;
  max: number;
  band: string | null;
  color?: CaseEventBandColor | null;
}

export interface CaseEventFlag {
  key: string;
  label: string;
  value: number;
  kind?: 'referral' | 'info';
}

export interface CaseEventTypeRecord {
  id: string;
  key: string;
  title: string;
  description: string | null;
  category: CaseEventCategory;
  icon: string | null;
  familyFillable: boolean;
  fields: CaseEventField[];
  bands: CaseEventBand[] | null;
  subscales: CaseEventSubscale[] | null;
  tags: string[];
  audience: CaseEventAudience;
  toolSource: string | null;
  toolNorm: string | null;
  batteryCategory?: string | null;
  active: boolean;
  isSystem: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ProbeSeriesPoint {
  eventId: string;
  takenAt: string;
  value: number;
  unit?: string | null;
  band?: string | null;
  color?: string | null;
}

export interface ProbeSeries {
  key: string;
  metricLabel: string;
  unit?: string | null;
  points: ProbeSeriesPoint[];
}

export interface CaseEventFileMeta {
  id: string;
  caseEventId: string;
  filename: string;
  mimeType: string;
  sizeBytes: number;
  createdBy: string | null;
  createdAt: string;
}

export interface CaseEventRecord {
  id: string;
  eventTypeId: string;
  typeKey: string;
  typeTitle: string;
  typeCategory: CaseEventCategory;
  typeIcon: string | null;
  typeBands: CaseEventBand[] | null;
  typeAudience: CaseEventAudience;
  typeFamilyFillable: boolean;
  studentId: string;
  staffId: string | null;
  staffName: string | null;
  appointmentId: string | null;
  occurredAt: string;
  status: CaseEventStatus;
  payload: Record<string, { value: string; label: string }> | null;
  analysis: CaseEventAnalysis | null;
  summary: string | null;
  fillExpiresAt: string | null;
  sentAt: string | null;
  sentCount: number;
  filledByChatId: string | null;
  informantId: string | null;
  informantRole: RespondentRole | null;
  toolVersion: string | null;
  ageAtEventMonths: number | null;
  gradeAtEvent: string | null;
  createdAt: string;
  files?: CaseEventFileMeta[];
}

export interface CaseEventTypeInput {
  title: string;
  description?: string | null;
  category: CaseEventCategory;
  icon?: string | null;
  familyFillable?: boolean;
  fields: CaseEventField[];
  bands?: CaseEventBand[] | null;
  subscales?: CaseEventSubscale[] | null;
  tags?: string[] | null;
  audience?: CaseEventAudience | null;
  toolSource?: string | null;
  toolNorm?: string | null;
}

export interface CaseEventInput {
  eventTypeId: string;
  studentId: string;
  appointmentId?: string | null;
  occurredAt?: string | null;
  values: Record<string, string | number | null>;
  draft?: boolean;
}

export interface NewCaseEventFileInput {
  filename: string;
  mimeType: string;
  contentB64: string;
}

export interface CaseEventFileContent extends CaseEventFileMeta {
  bytes: Uint8Array;
}

export interface CaseEventDeps {
  db: DbClient;
  audit: import('@core/audit').AuditWriter;
  logger: import('@core/logger').Logger;
  fillExpiryHours?: number;
  followups?: Pick<import('@domain/followups').FollowUpsService, 'createWithinTx'>;
  studentNameOf?: (studentId: string) => Promise<string | null>;
  publicBaseUrl?: string | null;
  now?: () => Date;
}

export interface MonitorFocusEntry {
  key: string;
  titleFa: string;
  level: string;
  score: number;
}

export interface MonitorFocusSnapshot {
  generatedAt: string;
  coherence: string;
  items: MonitorFocusEntry[];
}

export type MonitorFocusProvider = (studentId: string, actor: AuthContext) => Promise<MonitorFocusSnapshot | null>;

export type SurveyEventKind = 'general' | 'discharge' | 'progress';

export interface SurveyCreateInput {
  studentIds: string[];
  therapistId?: string | null;
  kind: 'discharge' | 'progress';
}

export interface SurveyEventItem {
  id: string;
  studentId: string;
  studentName: string;
  therapistId: string | null;
  therapistName: string | null;
  status: CaseEventStatus;
  occurredAt: string;
  createdAt: string;
  fillExpiresAt: string | null;
  sentAt: string | null;
  link: string | null;
  kind: SurveyEventKind;
  typeKey: string;
  typeTitle: string;
  centerScore: number | null;
  therapistScore: number | null;
  progressScore: number | null;
  nps: number | null;
  note: string | null;
}

export interface CaseEventsService {
  listTypes(filters: { activeOnly?: boolean; category?: CaseEventCategory }): Promise<CaseEventTypeRecord[]>;
  getTypeById(id: string): Promise<CaseEventTypeRecord | null>;
  createType(input: CaseEventTypeInput, actor: AuthContext): Promise<CaseEventTypeRecord>;
  updateType(id: string, input: Partial<CaseEventTypeInput>, actor: AuthContext): Promise<CaseEventTypeRecord>;
  deactivateType(id: string, actor: AuthContext): Promise<boolean>;
  deleteType(id: string, actor: AuthContext): Promise<boolean>;

  listEventsByStudent(studentId: string, filters?: { limit?: number }): Promise<CaseEventRecord[]>;
  listEventsByAppointment(appointmentId: string, actor: AuthContext): Promise<CaseEventRecord[]>;
  listEventsByAppointments(appointmentIds: string[]): Promise<Map<string, CaseEventRecord[]>>;
  probeSeries(studentId: string, keys: string[]): Promise<ProbeSeries[]>;
  getEventById(id: string): Promise<CaseEventRecord | null>;
  createEvent(input: CaseEventInput, actor: AuthContext): Promise<CaseEventRecord>;
  createSensoryChipEvent(studentId: string, input: { levels: Record<string, unknown> }, actor: AuthContext): Promise<CaseEventRecord>;
  createReadCoreEvent(studentId: string, input: { levels: Record<string, unknown> }, actor: AuthContext): Promise<CaseEventRecord>;
  createProbeEvent(studentId: string, input: { area: string; values: Record<string, unknown>; occurredAt?: string | null }, actor: AuthContext): Promise<CaseEventRecord>;
  createRehabFxEvent(studentId: string, input: { values: Record<string, unknown> }, actor: AuthContext): Promise<CaseEventRecord>;
  updateEvent(id: string, input: { values?: Record<string, string | number | null>; summary?: string }, actor: AuthContext): Promise<CaseEventRecord>;
  finalizeEvent(id: string, actor: AuthContext): Promise<CaseEventRecord>;
  cancelEvent(id: string, actor: AuthContext): Promise<CaseEventRecord>;
  deleteEvent(id: string, actor: AuthContext): Promise<void>;

  addEventFile(eventId: string, input: NewCaseEventFileInput, actor: AuthContext): Promise<CaseEventFileMeta>;
  listEventFiles(eventId: string): Promise<CaseEventFileMeta[]>;
  getEventFile(eventId: string, fileId: string): Promise<CaseEventFileContent>;
  deleteEventFile(eventId: string, fileId: string, actor: AuthContext): Promise<void>;

  guardianChats(studentId: string): Promise<string[]>;
  teacherChats(studentId: string): Promise<string[]>;

  suggestTypesForStudent(studentId: string): Promise<ChecklistSuggestion[]>;
  listPendingChecklists(ownerStaffId?: string | null): Promise<PendingChecklist[]>;
  sendChecklistLink(eventId: string, input: { audience?: CaseEventAudience | null; note?: string | null; teacherName?: string | null; teacherId?: string | null }, actor: AuthContext): Promise<{ sent: number; targets: string[]; link: string | null }>;
  issueTeacherFillLink(eventId: string, input: { teacherName?: string | null; teacherId?: string | null }, actor: AuthContext): Promise<{ link: string; teacherName: string }>;
  setSendObserver(fn: SendObserver | null): void;
  setFillObserver(fn: FillObserver | null): void;
  setMonitorFocusProvider(fn: MonitorFocusProvider | null): void;
  createSurveyEvents(input: SurveyCreateInput, actor: AuthContext): Promise<{ created: SurveyEventItem[] }>;
  listSurveys(): Promise<SurveyEventItem[]>;
  surveyInsights(days: 7 | 30 | 90, opts?: { selfStaffId?: string | null }): Promise<import('./survey-insights').SurveyInsights>;
  assertFamilyChat(studentId: string, chatId: string): Promise<boolean>;
  verifyFillToken(id: string, token: string): Promise<boolean>;
  mintFillLink(id: string, publicBaseUrl: string): Promise<string | null>;
  fillByFamily(id: string, input: { values: Record<string, number | string>; sourceChatId: string | null; viaWeb: boolean }, actor: AuthContext): Promise<CaseEventRecord>;
}

export interface ChecklistSuggestion {
  type: CaseEventTypeRecord;
  matched: { id: string; name: string }[];
  score: number;
}

export interface PendingChecklist {
  id: string;
  studentId: string;
  studentName: string;
  typeId: string;
  typeTitle: string;
  typeIcon: string | null;
  typeAudience: CaseEventAudience;
  occurredAt: string;
  fillExpiresAt: string | null;
  sentAt: string | null;
  sentCount: number;
  expired: boolean;
}

export interface SendObserverInput {
  studentId: string;
  chats: string[];
  template: 'bot_checklist_link' | 'bot_teacher_checklist_link';
  vars: import('@core/shared').TemplateVars;
  dedupBase: string;
}
export type SendObserver = (input: SendObserverInput) => Promise<number>;

export interface FillObserverInput {
  eventId: string;
  studentId: string;
  staffId: string | null;
  formTitle: string;
  score: number | null;
  band: string | null;
  teacherName: string | null;
  via: 'web' | 'bot';
}
export type FillObserver = (input: FillObserverInput) => Promise<void>;
