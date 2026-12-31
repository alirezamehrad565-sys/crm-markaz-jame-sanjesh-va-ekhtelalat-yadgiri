import { z } from 'zod';
import type { AuthContext, TemplateVars } from '@core/shared';
import type { DbClient } from '@core/db';
import type { AuditWriter } from '@core/audit';
import type { Logger } from '@core/logger';
import type { ProtocolSnapshot } from './protocol';
import type { ChildGameReport } from './report';
import type { AttemptMetricRow, SessionResult } from './results';
import type { ArcadeResultReportSchema } from './arcade-schema';

export type MetricFormula =
  | 'accuracy'
  | 'numline_error'
  | 'median_rt'
  | 'commission'
  | 'omission'
  | 'correct_go_pct'
  | 'correct_nogo_pct'
  | 'commission_pct'
  | 'omission_pct'
  | 'scan_fa'
  | 'scan_miss'
  | 'congruent_acc'
  | 'incongruent_acc'
  | 'interference_ms'
  | 'nback_match'
  | 'nback_nonmatch'
  | 'nback_fa'
  | 'nback_miss'
  | 'span_max'
  | 'none';
export type MetricUnit = 'percent' | 'count' | 'ms' | 'score';
export type MetricSource = 'auto' | 'human';
export type EvidenceLevel = 'A' | 'B' | 'C';
export type PackageStatus = 'draft' | 'review' | 'published' | 'retired';
export type LinkState = 'parent_pre' | 'child_active' | 'child_done' | 'parent_gate' | 'parent_post' | 'closed';
export type SessionValidity = 'valid' | 'partial' | 'invalid';
export type MissionStatus = 'pending' | 'in_progress' | 'done' | 'expired';

export interface GameDose {
  days_per_week: number;
  minutes: number;
  max_missions_per_day: number;
  min_weeks: number;
}

export type PackageMode = 'training' | 'assessment';

export interface PackageProtocolRef {
  id: string;
  version: string;
}

export interface MissionItem {
  id: string;
  phase: 'train' | 'probe';
  type: 'choice' | 'numline' | 'touch_report' | 'scan' | 'stroop' | 'flanker' | 'nback'
    | 'corsi' | 'span' | 'simon';
  prompt?: string;
  options?: { label: string }[];
  correct?: number | number[];
  tolerance?: number;
  correct_touch?: boolean;
  range?: [number, number];
  stim?: Record<string, unknown>;
  media?: { image?: string; audio?: string } | null;
}

export interface MissionConfig {
  id: string;
  game: string;
  goal: string;
  metric: string;
  metrics?: string[];
  title?: string;
  rt_floor_ms?: number;
  probe?: { items: number; feedback: boolean; position: 'start' | 'end' };
  mastery?: { threshold: number | null; sessions?: number };
  items: MissionItem[];
}

export interface PackageBody {
  package_id: string;
  goals: string[];
  mode?: PackageMode;
  protocol?: PackageProtocolRef;
  adaptive_enabled?: boolean;
  stages_enabled?: boolean;
  age?: { min: number; max: number };
  mastery?: { threshold: number | null; sessions?: number };
  tone_rules?: string[];
  pa_phonemic?: boolean;
  missions: MissionConfig[];
  parent_copy?: Record<string, unknown>;
}

export interface RegistryMetric {
  id: string;
  title_fa: string;
  unit: MetricUnit;
  higher_is_better: boolean;
  source: MetricSource;
  formula: MetricFormula;
}

export interface RegistryGoal {
  id: string;
  title_fa: string;
  package_id: string;
  metric_id: string;
  age_min: number | null;
  age_max: number | null;
}

export interface PackageUpsertInput {
  packageId: string;
  version: string;
  titleFa: string;
  evidenceLevel: EvidenceLevel;
  dose: GameDose;
  body: PackageBody;
}

export interface PackageRecord {
  id: string;
  version: string;
  titleFa: string;
  evidenceLevel: EvidenceLevel;
  dose: GameDose;
  status: PackageStatus;
  body: PackageBody;
  reviewedBy: string | null;
  reviewedAt: string | null;
  createdAt: string;
}

export interface PrescriptionCreateInput {
  childId: string;
  packageId: string;
  packageVersion: string;
  goalId: string;
  pathwayId?: string | null;
  doseOverride?: Partial<GameDose> | null;
  suggestedBy?: 'recommender' | 'therapist';
}

export interface PrescriptionRecord {
  id: string;
  childId: string;
  packageId: string;
  packageVersion: string;
  goalId: string;
  pathwayId: string | null;
  doseOverride: Partial<GameDose> | null;
  suggestedBy: 'recommender' | 'therapist';
  approvedBy: string;
  status: string;
  createdAt: string;
}

export interface MissionScheduleInput {
  prescriptionId: string;
  missionRef: string;
  scheduledFor: string;
}

export interface MissionRecord {
  id: string;
  prescriptionId: string;
  scheduledFor: string;
  missionRef: string;
  status: MissionStatus;
  title?: string | null;
  link?: { jti: string; expiresAt: string } | null;
}

export type PrescriptionListQuery = {
  childId?: string;
  status?: string;
  limit?: number;
  offset?: number;
};

export interface PrescriptionListRecord extends PrescriptionRecord {
  childName: string | null;
  packageTitleFa: string | null;
  goalTitleFa: string | null;
  missionTotal: number;
  missionDone: number;
  missionLive: number;
}

export type FollowupReason = 'never_scheduled' | 'stalled' | 'pending_overdue' | 'today_unlinked';

export interface FollowupRow {
  prescriptionId: string;
  childId: string;
  childName: string | null;
  packageId: string | null;
  packageVersion: string | null;
  packageTitleFa: string | null;
  goalId: string | null;
  goalTitleFa: string | null;
  status: string;
  missionTotal: number;
  missionDone: number;
  pendingOverdue: number;
  todayUnlinked: number;
  idleDays: number | null;
  reasons: FollowupReason[];
}

export interface ItemView {
  id: string;
  phase: 'train' | 'probe';
  type: MissionItem['type'];
  prompt?: string;
  options?: { label: string }[];
  range?: [number, number];
  stim?: Record<string, unknown>;
  media?: { image?: string; audio?: string } | null;
}

export interface AttemptDraftInput {
  item_id: string;
  response: unknown;
  rt_ms?: number | null;
  idem_key: string;
}

export interface AttemptFeedback {
  recorded: boolean;
  phase: 'train' | 'probe';
  correct?: boolean;
  answer_display?: string | null;
  message?: string | null;
  replay_audio?: boolean;
}

export interface PlayHint {
  go: { label: string; stim: Record<string, unknown> };
  nogo: { label: string; stim: Record<string, unknown> } | null;
  scan?: { label: string; stim: Record<string, unknown> } | null;
  stroop?: { label: string; stim: Record<string, unknown> } | null;
  flanker?: { label: string; stim: Record<string, unknown> } | null;
  nback?: { label: string; stim: Record<string, unknown> } | null;
  corsi?: { label: string; stim: Record<string, unknown> } | null;
  span?: { label: string; stim: Record<string, unknown> } | null;
  simon?: { label: string; stim: Record<string, unknown> } | null;
}

export interface PublicStageMeta {
  id: string;
  index: number;
  total: number;
  title_fa: string;
  goal_fa: string;
  difficulty: number;
  best_stars: number;
}

export interface PublicStageResult {
  id: string;
  index: number;
  title_fa: string;
  stars: number;
  passed: boolean;
  next_title_fa: string | null;
  stars_total: number;
}

export interface PublicStateView {
  state: LinkState | 'expired' | 'revoked';
  missionRef: string;
  missionTitle: string;
  packageTitle: string;
  expiresAt: string;
  validity?: SessionValidity;
  adherenceConfirmed?: boolean;
  playGame?: string;
  playHint?: PlayHint | null;
  playProtocol?: ProtocolSnapshot;
  playStage?: PublicStageMeta;
  playStageResult?: PublicStageResult;
  playResume?: { done: number; total: number } | null;
  parentCopyBefore?: string | null;
  parentPost?: {
    sessions_week: number;
    attempts_today: number;
    tomorrow_fa: string;
  };
}

export interface LinkIssueOutcome {
  jti: string;
  token: string;
  url: string;
  expiresAt: string;
}

export interface PreviewIssueOutcome {
  jti: string;
  token: string;
  url: string;
  expiresAt: string;
}

export interface PreviewStateView {
  packageTitle: string;
  missionTitle: string;
  game: string;
  hint: PlayHint | null;
  protocol: ProtocolSnapshot;
  mode: PackageMode;
}

export interface SessionMetricOutcome {
  metricId: string;
  value: number;
  unit: MetricUnit;
  probeCount: number;
  injected: boolean;
}

export interface PathProbeInjector {
  (
    pathId: string,
    input: { metric: string; value: number; unit?: string | null; sessionId?: string | null; takenAt?: string | null; note?: string | null; direction?: 'higher_better' | 'lower_better' | null; source?: string | null },
    actor: AuthContext
  ): Promise<unknown>;
}

export interface GameFinishHost {
  waitUntil?: ((task: Promise<unknown>) => void) | null;
}

export interface SessionLinkItemInput {
  ref: string;
  slot: number;
  order: number;
  /* موج ۱.۲۷.۱۷۵ — حکم دور ۴، مدل C: آیتم = ارجاع + پله اختیاری؛ بدون پله عین قرارداد کهن */
  stage_id?: string | null;
}

export type SessionItemType = 'arcade' | 'pkg';

export interface SessionQueueItem {
  ref: string;
  slot: number;
  order: number;
  type?: SessionItemType | 'kind';
  /* موج ۱.۲۷.۱۷۵ — پله پین‌شده برای تطبیق دو-سری نتایج؛ بی‌پله عین صف کهن */
  stage_id?: string | null;
}

/* موج ۱.۲۷.۱۴۱ — چهار تکراری قدیمی (عددخانه/تنگرام/برج/جفت‌یاب چهره‌ها) حذف شدند؛ نسخه زنده
   همان پارادایم در باشگاه ذهن هست (sd-game2048/sd-tangram/sd-towers/sd-memoria). عناوین نتایج
   قدیمی با LEGACY_ARCADE_TITLES در rehacom.js خوانده می‌شود — صفر مایگریشن، داده‌ها دست‌نخورده. */
/* موج ۱.۲۷.۱۷۶ — چهار بازی به حکم کارفرما بازنشسته شدند (ترمز، بساط بازار، ماهی درخشان، نگاه پیرامون):
   ردیف‌ها از قرارداد تک‌منبع حذف شدند؛ نتایج قدیمی با LEGACY_ARCADE_TITLES در rehacom.js خوانده می‌شود. */
export const SESSION_ARCADE_GAMES: ReadonlyArray<{ slug: string; titleFa: string }> = [
  { slug: 'alertness-fa', titleFa: 'چراغ واکنش' },
  { slug: 'vigilance-fa', titleFa: 'نگهبان توجه' },
  { slug: 'spatial-nback-fa', titleFa: 'حافظه مکان' },
  { slug: 'trail-fa', titleFa: 'مسیر پیوند' },
  { slug: 'pursuit-rotor-fa', titleFa: 'دنبال‌رو' },
  /* موج ۱.۲۷.۱۴۵ — «آینه‌های پنهان»؛ پورت وفادار open-pinball-recall (ISC) با منطق خالص
     pinball-core.js؛ حافظه کاری دیداری–فضایی؛ نتیجه از پل استاندارد arcade به arcade_results. */
  { slug: 'pinball-recall-fa', titleFa: 'آینه‌های پنهان' },
  /* موج ۱.۲۷.۱۴۷ — «قطار افکار»؛ پورت وفادار Train of Thoughts (MNaguib2611) با منطق خالص
     train-core.js؛ توجه تقسیم‌شده با هدایت هم‌زمان چند قطار به ایستگاه هم‌رنگ؛
     نتیجه از پل استاندارد arcade به arcade_results. */
  { slug: 'train-of-thoughts-fa', titleFa: 'قطار افکار: مسیرگردان' },
  /* موج ۱.۲۷.۱۳۷ — ۴۰ تمرین سیناپس‌دوجو؛ اجرا از مسیر یکنواخت /arcade/sd-<id>-fa/ (ریدایرکت به دیپ‌لینک SPA با intent ?ex= در /play/sd/ — موج ۱.۲۷.۱۳۹؛ قالب game.html وندور در این مخزن بدنه ندارد)
     و نتیجه از پل استاندارد arcade به arcade_results — قرارداد: docs/games/SD-RESULTS-BRIDGE.fa.md */
  { slug: 'sd-glance-fa', titleFa: 'یک نگاه' },
  { slug: 'sd-path-fa', titleFa: 'مسیر اعداد' },
  { slug: 'sd-reaction-fa', titleFa: 'واکنش ساده' },
  { slug: 'sd-reflex-fa', titleFa: 'واکنش انتخابی' },
  { slug: 'sd-binding-fa', titleFa: 'رنگ و شکل' },
  { slug: 'sd-flanker-fa', titleFa: 'آزمون فلنکر' },
  { slug: 'sd-gonogo-fa', titleFa: 'برو / نرو' },
  { slug: 'sd-msit-fa', titleFa: 'رقم فریبکار' },
  { slug: 'sd-pilot-fa', titleFa: 'خلبان' },
  { slug: 'sd-radar-fa', titleFa: 'رادار' },
  { slug: 'sd-digits-fa', titleFa: 'رقم‌های آخر' },
  { slug: 'sd-echo-fa', titleFa: 'پژواک مکان' },
  { slug: 'sd-grid-fa', titleFa: 'شبکه نور' },
  { slug: 'sd-span-fa', titleFa: 'فراخنای ارقام' },
  { slug: 'sd-memoria-fa', titleFa: 'کارت‌های حافظه' },
  { slug: 'sd-pairs-fa', titleFa: 'جفت‌ها' },
  { slug: 'sd-stories-fa', titleFa: 'حافظه داستان' },
  { slug: 'sd-vault-fa', titleFa: 'گنجینه واژه‌ها' },
  { slug: 'sd-clash-fa', titleFa: 'تداخل رنگ‌ها' },
  { slug: 'sd-sorting-fa', titleFa: 'دسته‌بندی کارت‌ها' },
  { slug: 'sd-switch-fa', titleFa: 'تغییر قانون' },
  { slug: 'sd-matrix-fa', titleFa: 'ماتریس فضایی' },
  { slug: 'sd-nonogram-fa', titleFa: 'نونوگرام' },
  { slug: 'sd-rotate-fa', titleFa: 'چرخش‌ها' },
  { slug: 'sd-tangram-fa', titleFa: 'تانگرام' },
  { slug: 'sd-crackTheCode-fa', titleFa: 'رمزگشایی' },
  { slug: 'sd-game2048-fa', titleFa: '2048' },
  { slug: 'sd-odd-fa', titleFa: 'مورد متفاوت' },
  { slug: 'sd-towers-fa', titleFa: 'برج‌ها' },
  { slug: 'sd-anagrams-fa', titleFa: 'حروف درهم' },
  { slug: 'sd-dots-fa', titleFa: 'تخمین نقطه‌ها' },
  { slug: 'sd-fluency-fa', titleFa: 'شکار واژه' },
  { slug: 'sd-math-fa', titleFa: 'حساب سریع' },
  { slug: 'sd-reading-fa', titleFa: 'تندخوانی' },
  { slug: 'sd-crossMove-fa', titleFa: 'حرکات ضربدری' },
  { slug: 'sd-dualTask-fa', titleFa: 'تکلیف دوگانه دوطرفه' },
  { slug: 'sd-rhythm-fa', titleFa: 'ریتم دوطرفه' },
  { slug: 'sd-swipePattern-fa', titleFa: 'کشیدن دوطرفه' },
  { slug: 'sd-tapSeq-fa', titleFa: 'ضربه دوطرفه' },
  /* موج ۱.۲۷.۱۶۰ — دو شولته تازه؛ پورت وفادار FreeFocusGames (AGPL-3.0) بی‌تایمر با ارقام فارسی:
     جدول شولته ۵×۵ و شولته چرخان سه‌حلقه‌ای ۶+۱۲+۲۴=۴۲؛ نتیجه از پل استاندارد arcade به arcade_results. */
  { slug: 'schulte-table-fa', titleFa: 'جدول شولته' },
  { slug: 'rotating-schulte-fa', titleFa: 'شولته چرخان' },
  /* موج ۱.۲۷.۱۶۲ — چهار کاندید بالا و میانه §۸ سند ممیزی کتابخانه؛ پورت وفادار FreeFocusGames
     (AGPL-3.0) با پورت مشاهده‌محور بدون کپی سورس: جفت‌یابی کارت، ردگیری ماهی، پرش قورباغه،
     و تصمیم دوگانه مرکز+پیرامون؛ نتیجه از پل استاندارد arcade به arcade_results. */
  /* موج ۱.۲۷.۱۷۶ — ماهی درخشان و نگاه پیرامون بازنشسته شدند؛ جفت‌یابی بچه‌جانوران و پرش قورباغه پابرجایند */
  { slug: 'baby-animal-fa', titleFa: 'جفت‌یابی بچه‌جانوران' },
  { slug: 'frog-memory-fa', titleFa: 'پرش قورباغه' },
  /* موج ۱.۲۷.۱۶۳ — کاندید میانه §۸ سند ممیزی کتابخانه */
  { slug: 'counting-boxes-fa', titleFa: 'شمارش مکعب‌ها' },
  { slug: 'challenge-10-seconds-fa', titleFa: 'توقف در ده ثانیه' },
];

export interface SessionLinkAddress {
  index: number;
  ref: string;
  slot: number;
  order: number;
  type: SessionItemType;
  mission_id: string | null;
  session_id: string | null;
  token: string | null;
  url: string;
  expires_at: string | null;
  no_record: boolean;
}

export interface SessionGroupIssueOutcome {
  session_id: string;
  token: string;
  seq: SessionLinkAddress[];
  expires_at: string;
  /* موج D-4 — پیوند اختیاری به هدف درمانی و نوبت؛ در ردیف نشست هم می‌نشیند (0166) */
  goal_id: string | null;
  appointment_id: string | null;
}

/* موج D-4 «ارسال بازی به دانش‌آموز» — مشاهده‌گر اعلان (الگوی setSendObserver بانک تمرین):
   دامنه فقط خط اعلان را می‌شناسد؛ ثبت ردیف notifications و ارسال به کانال در لایه application رخ می‌دهد
   (composition.ts با enqueueToMany) و تعداد اعلان‌های واقعاً ثبت‌شده (غیرتکراری) برمی‌گردد. */
export interface GameNotifyInput {
  studentId: string;
  chats: string[];
  template: 'game_sent' | 'game_result_reported';
  vars: TemplateVars;
  dedupBase: string;
}
export type GameNotifyObserver = (input: GameNotifyInput) => Promise<number>;

/* نتیجه ارسال بازی: بدون چت متصل خطا نیست — هشدار UI و لینک کپی‌شدنی (قرارداد D-4) */
export interface SessionLinkSendOutcome {
  sent: boolean;
  targets: number;
  url: string;
}

export interface SessionGroupResultAttempt {
  item_id: string;
  phase: 'train' | 'probe';
  correct: boolean | null;
  rt_ms: number | null;
  rt_valid: boolean;
  created_at: string;
  metrics: AttemptMetricRow[];
}

export interface SessionGroupStageInfo {
  id: string;
  index: number;
  title_fa: string;
  passed: boolean;
  stars: number;
}

export interface SessionGroupResultItem {
  order: number;
  activity_index: number | null;
  session_id: string | null;
  mission_ref: string | null;
  ref: string | null;
  title: string | null;
  type: SessionItemType;
  no_record: boolean;
  state: string | null;
  attempt_count: number;
  stage: SessionGroupStageInfo | null;
  attempts: SessionGroupResultAttempt[];
  result?: ArcadeResultRow | null;
}

export type ArcadeResultReportPayload = z.infer<typeof ArcadeResultReportSchema>;

export interface ArcadeResultRow {
  id: string;
  group_id: string;
  child_id: string;
  game_slug: string;
  activity_index: number | null;
  end_state: 'completed' | 'abandoned';
  duration_ms: number | null;
  score_raw: number | null;
  age_years: number | null;
  metrics_json: string;
  metrics_version: string;
  updated_at: string;
  created_at: string;
}

export interface SessionGroupResults {
  session_id: string;
  items: SessionGroupResultItem[];
  stars_total: number;
}

export interface SessionSummaryOutcome {
  session_result: SessionResult;
  activity_lines_fa: string[];
  session_line_fa: string;
  trend_lines_fa: string[];
  disclaimer_fa: string;
}

export interface GamesDeps {
  db: DbClient;
  audit: AuditWriter;
  logger: Logger;
  publicBaseUrl?: string | null;
  now?: () => Date;
  linkTtlHours?: number;
  injectPathProbe?: PathProbeInjector;
}

export interface SessionEvidenceFromClient {
  pause_count?: number | null;
  pause_total_ms?: number | null;
}

export interface GamesService {
  upsertMetric(input: { id: string; titleFa: string; unit: MetricUnit; higherIsBetter: boolean; source: MetricSource; formula: MetricFormula }, actor: AuthContext): Promise<RegistryMetric>;
  listMetrics(): Promise<RegistryMetric[]>;
  upsertGoal(input: { id: string; titleFa: string; packageId: string; metricId: string; ageMin?: number | null; ageMax?: number | null }, actor: AuthContext): Promise<RegistryGoal>;
  listGoals(): Promise<RegistryGoal[]>;
  upsertPackage(input: PackageUpsertInput, actor: AuthContext): Promise<PackageRecord>;
  listPackages(status?: PackageStatus): Promise<PackageRecord[]>;
  publishPackage(packageId: string, version: string, reviewedByStaffId: string | null, actor: AuthContext): Promise<PackageRecord>;
  retirePackage(packageId: string, version: string, actor: AuthContext): Promise<PackageRecord>;

  createPrescription(input: PrescriptionCreateInput, actor: AuthContext): Promise<PrescriptionRecord>;
  assertChildAccess(actor: AuthContext, childId: string): Promise<void>;
  assertPrescriptionAccess(actor: AuthContext, prescriptionId: string): Promise<void>;
  listPrescriptions(query?: string | PrescriptionListQuery): Promise<PrescriptionListRecord[]>;
  listFollowups(): Promise<FollowupRow[]>;
  setPrescriptionStatus(id: string, action: 'pause' | 'resume' | 'stop' | 'complete', actor: AuthContext): Promise<PrescriptionRecord>;
  scheduleMission(input: MissionScheduleInput, actor: AuthContext): Promise<MissionRecord>;
  listMissions(prescriptionId: string): Promise<MissionRecord[]>;
  issueLink(missionId: string, actor: AuthContext): Promise<LinkIssueOutcome>;
  revokeLink(jti: string, actor: AuthContext): Promise<{ ok: true }>;
  auditReportExport(childId: string, format: string, actor: AuthContext): Promise<void>;

  maintenance(): Promise<{ swept_missions: number; removed_links: number; removed_preview_tokens: number }>;

  issuePreview(packageId: string, version: string, actor: AuthContext): Promise<PreviewIssueOutcome>;
  previewState(token: string): Promise<PreviewStateView | null>;
  previewItem(token: string, position: number): Promise<{ item: ItemView | null; progress: { done: number; total: number } }>;
  previewFeedback(token: string, itemId: string, response: unknown, rtMs: number | null): Promise<AttemptFeedback>;
  getSessionDetail(missionId: string): Promise<{ sessions: unknown[]; attempts: unknown[] }>;
  getChildReport(childId: string): Promise<ChildGameReport>;

  getState(token: string): Promise<PublicStateView>;
  start(token: string, sessionGroupId?: string): Promise<PublicStateView>;
  nextItem(token: string): Promise<{ item: ItemView | null; progress: { done: number; total: number } }>;
  submitAttempt(token: string, draft: AttemptDraftInput): Promise<AttemptFeedback>;
  finish(token: string, sessionEvidence?: SessionEvidenceFromClient, host?: GameFinishHost): Promise<{ state: PublicStateView; metrics: SessionMetricOutcome[] }>;
  parentGate(token: string, solve: boolean): Promise<PublicStateView>;
  confirm(token: string): Promise<PublicStateView>;

  createSessionGroup(input: { childId: string; items: SessionLinkItemInput[]; goalId?: string | null; appointmentId?: string | null }, actor: AuthContext): Promise<SessionGroupIssueOutcome>;
  sessionGroupResults(sessionId: string, queue?: SessionQueueItem[]): Promise<SessionGroupResults>;
  /* موج D-4 — ارسال بازی به چت‌های ولیّ؛ بدون چت متصل { sent:false, targets:0 } با کد ۲۰۰ می‌آید، نه خطا */
  sendSessionLink(sessionId: string, input: { note?: string | null }, actor: AuthContext): Promise<SessionLinkSendOutcome>;
  setNotifyObserver(fn: GameNotifyObserver | null): void;
  arcadeResultReport(token: string, payload: ArcadeResultReportPayload): Promise<ArcadeResultRow>;
  arcadeResultsOfChild(childId: string): Promise<ArcadeResultRow[]>;
  /* خواندن فقط‌خواندنی برای گزارش درمانگر — افزودنی؛ برخلاف arcadeResultsOfChild، نبودِ ردیف خطا نیست */
  arcadeResultsOfChildReport(childId: string, limit?: number): Promise<ArcadeResultRow[]>;

  /* موج ۱۹ — گزارش پیشرفت جلسه‌به‌جلسه و توصیه‌گر بر پایه پرونده (فقط-خواندنی) */
  childProgressReport(childId: string, weeks?: number): Promise<import('./progress').ChildProgressReportPayload>;
  childRecommendations(childId: string): Promise<import('./recommender').ChildRecommendationPayload>;
  childSessionEngine(childId: string, lastQueueRefs: string[]): Promise<import('./session-engine').SessionEngineDraft & { child_id: string; generated_at: string }>;
  gameEvidenceOfChild(childId: string): Promise<import('./evidence').GameEvidencePanel>;
  revokeSessionGroup(sessionId: string, actor: AuthContext): Promise<{ ok: true; revoked: number }>;
  computeSessionSummary(input: { sessionIds: string[]; persist?: boolean }, actor: AuthContext): Promise<SessionSummaryOutcome>;
}
