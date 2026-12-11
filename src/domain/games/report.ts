import type { SessionMetricOutcome, SessionValidity, ArcadeResultRow } from './types';
import { SESSION_ARCADE_GAMES } from './types';
import { STAGE_RULES_VERSION } from './stages';
import { TERM_FA, metricUnitFa } from './glossary';
import { jalaliLabel, tehranYmdOf } from '@core/shared';
import { SLUG_GROUP, LIVE_GROUP_ORDER, LEGACY_GROUP } from './progress';
import { buildGameAnalyses, STATUS_LABELS } from './analysis/index';
import { GROUP_TITLES_FA } from './recommender';
import { calibrationCsvLines } from './report-calibration';

export { CALIBRATION_CSV_HEADER, calibrationOf } from './report-calibration';

export interface ReportRawAttempt {
  item_id: string;
  phase: 'train' | 'probe';
  response: unknown;
  correct: boolean | null;
  rt_ms: number | null;
  rt_valid: boolean;
  created_at: string;
  evidence: Record<string, number | null>;
}

export interface ReportComputedSession {
  session_id: string;
  purpose: string;
  validity: SessionValidity;
  quality_verdict: string;
  started_at: string | null;
  ended_at: string | null;
  summary: unknown | null;
  metrics: SessionMetricOutcome[] | null;
}

export interface ReportSession {
  session_id: string;
  mission_ref: string;
  mission_title: string;
  purpose: string;
  started_at: string | null;
  computed: ReportComputedSession | null;
  raw: {
    attempt_count: number;
    attempts: ReportRawAttempt[];
    sequence: unknown | null;
  };
  adaptive: unknown | null;
}

export interface ChildGameReport {
  child_id: string;
  generated_at: string;
  session_count: number;
  sessions: ReportSession[];
  comparison: {
    by_metric: Array<{ metric_id: string; unit: string; points: Array<{ session_id: string; value: number; at: string | null }> }>;
  };
  /** قاعده بازنگری تجویز (G2 — موج ۱.۲۷.۱۵۴): دو جلسه پیاپی زیر ملاک گذارِ همان پله؛
   *  برچسب اجباری «آموزشی، نه بالینی» — تصمیم نهایی با درمانگر. */
  review: ReportReviewItem[];
  review_rules: {
    version: string;
    stage_rules_version: string;
    failing_sessions_for_review: number;
    calibration_excluded: number;
    disclaimer_fa: string;
  };
  disclaimer: 'no_clinical_conclusion';
}

export function buildComparison(
  sessions: Array<{ session_id: string; started_at: string | null; metrics: SessionMetricOutcome[] | null }>
): ChildGameReport['comparison'] {
  const byMetric = new Map<string, { unit: string; points: Array<{ session_id: string; value: number; at: string | null }> }>();
  for (const s of sessions) {
    if (!s.metrics) continue;
    for (const m of s.metrics) {
      const rec = byMetric.get(m.metricId) ?? { unit: m.unit, points: [] };
      rec.points.push({ session_id: s.session_id, value: m.value, at: s.started_at });
      byMetric.set(m.metricId, rec);
    }
  }
  return {
    by_metric: Array.from(byMetric.entries())
      .map(([metric_id, rec]) => ({ metric_id, unit: rec.unit, points: rec.points }))
      .sort((a, b) => (a.metric_id < b.metric_id ? -1 : 1))
  };
}

export const REVIEW_RULES_VERSION = '1.0.0';

export const REVIEW_RULE = {
  failing_sessions_for_review: 2,
  /** نخستین جلسه کاملِ هر تمرین (mission_ref) از شمارش بازنگری مستثناست — artifact منحنی یادگیری (G3). */
  calibration_excluded: 1
} as const;

export const REVIEW_RULE_DISCLAIMER_FA = 'آموزشی، نه بالینی — تصمیم بازنگری با درمانگر است.';

export interface ReportReviewItem {
  mission_ref: string;
  stage_id: string | null;
  stage_title: string | null;
  failing_sessions: number;
  session_ids: string[];
  message_fa: string;
}

interface StageSummaryLike {
  stage?: { id?: unknown; title_fa?: unknown; passed?: unknown };
}

function stageOf(summary: unknown): { id: string; title: string | null; passed: boolean } | null {
  if (!summary || typeof summary !== 'object') return null;
  const stage = (summary as StageSummaryLike).stage;
  if (!stage || typeof stage !== 'object') return null;
  if (typeof stage.passed !== 'boolean') return null;
  const id = typeof stage.id === 'string' && stage.id !== '' ? stage.id : null;
  if (id === null) return null;
  return { id, title: typeof stage.title_fa === 'string' && stage.title_fa !== '' ? stage.title_fa : null, passed: stage.passed };
}

function startedTsOf(s: ReportSession): number {
  const t = Date.parse(s.started_at ?? '');
  return Number.isFinite(t) ? t : 0;
}

/* قاعده بازنگری تجویز (سند متخصص بند ۵-۳، P0):
 *  · فقط جلسه‌های کامل و معتبرِ دارای پله
 *  · گروه‌بندی بر (mission_ref، شناسه پله) — کف گذر همان گیت پله موجود است، بدون آستانه نو
 *  · نخستین جلسه کاملِ هر تمرین = کالیبراسیون، از شمارش خارج (G3)
 *  · دنباله پایانیِ شکست‌ها در یک پله ≥۲ → ردیف بازنگری؛ هر گذرِ موفق دنباله را صفر می‌کند */
export function buildReviewItems(sessions: ReportSession[]): ReportReviewItem[] {
  const ordered = [...sessions].sort((a, b) => startedTsOf(a) - startedTsOf(b) || a.session_id.localeCompare(b.session_id));
  // نخستین جلسه کاملِ هر تمرین — کالیبراسیون
  const calibrationSessionId = new Map<string, string>();
  for (const s of ordered) {
    if (s.computed?.validity !== 'valid') continue;
    if (!calibrationSessionId.has(s.mission_ref)) calibrationSessionId.set(s.mission_ref, s.session_id);
  }
  type StageEntry = { s: ReportSession; stageTitle: string | null; passed: boolean };
  const byStage = new Map<string, StageEntry[]>();
  for (const s of ordered) {
    if (s.computed?.validity !== 'valid') continue;
    if (s.mission_ref === '') continue;
    const stage = stageOf(s.computed?.summary);
    if (!stage) continue;
    if (calibrationSessionId.get(s.mission_ref) === s.session_id) continue;
    const key = `${s.mission_ref}\u0000${stage.id}`;
    const list = byStage.get(key) ?? [];
    list.push({ s, stageTitle: stage.title, passed: stage.passed });
    byStage.set(key, list);
  }
  const items: ReportReviewItem[] = [];
  for (const [key, list] of byStage) {
    // دنباله پایانی شکست‌ها — نخستین گذرِ موفق از انتها، دنباله را می‌بندد
    let streak = 0;
    const ids: string[] = [];
    for (let i = list.length - 1; i >= 0; i--) {
      if (list[i].passed) break;
      streak += 1;
      ids.push(list[i].s.session_id);
    }
    if (streak < REVIEW_RULE.failing_sessions_for_review) continue;
    const ref = key.split('\u0000')[0];
    const stageTitle = list[0].stageTitle;
    items.push({
      mission_ref: ref,
      stage_id: key.split('\u0000')[1] ?? null,
      stage_title: stageTitle,
      failing_sessions: streak,
      session_ids: ids.reverse(),
      message_fa: `${faNumFa(String(streak))} جلسه پیاپیِ آخر در پله «${stageTitle ?? ref}» ملاک گذار را کامل نکردند — بازنگری تجویز پیشنهاد می‌شود (${REVIEW_RULE_DISCLAIMER_FA})`
    });
  }
  // ترتیب: تازه‌ترین جلسه شکستِ دنباله، اول — همان ترتیب صعودی زمانیِ جلسه‌ها
  return items.sort((a, b) => a.session_ids[0].localeCompare(b.session_ids[0]) || a.mission_ref.localeCompare(b.mission_ref));
}

export const REVIEW_RULES_SUMMARY = {
  version: REVIEW_RULES_VERSION,
  stage_rules_version: STAGE_RULES_VERSION,
  failing_sessions_for_review: REVIEW_RULE.failing_sessions_for_review,
  calibration_excluded: REVIEW_RULE.calibration_excluded,
  disclaimer_fa: REVIEW_RULE_DISCLAIMER_FA
} as const;

function csvEsc(v: unknown): string {
  const s = String(v ?? '');
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/* بخش تمرین‌های مستقل: جدول دوم پس از جدول نشست‌ها (خط خالی + سرستون تازه) —
   سرستون و ردیف‌های جدول نشست‌ها بیت‌به‌بیت دست‌نخورده می‌مانند (مستند سرستون ثابت
   در docs/games/design/GAMES-MODULE-FLOW.fa.md) و ستون‌های تازه فقط پس از آن می‌نشینند. */
function arcadeCsvLines(arcadeRows: ArcadeResultRow[]): string[] {
  if (arcadeRows.length === 0) return [];
  const lines: string[] = ['', ARCADE_CSV_HEADER.join(',')];
  const trendBySlug = new Map(arcadeTrendOf(arcadeRows).map((t) => [t.slug, t]));
  const rowsBySlug = new Map<string, ArcadeResultRow[]>();
  for (const r of arcadeRows) {
    if (!r || typeof r.game_slug !== 'string' || r.game_slug === '') continue;
    const list = rowsBySlug.get(r.game_slug) ?? [];
    list.push(r);
    rowsBySlug.set(r.game_slug, list);
  }
  for (const g of arcadePerSlugSummary(arcadeRows)) {
    const t = trendBySlug.get(g.slug);
    const latest = (rowsBySlug.get(g.slug) ?? []).slice().sort((a, b) => String(a.created_at ?? '').localeCompare(String(b.created_at ?? ''))).pop();
    lines.push([
      g.slug,
      g.name_fa,
      g.sessions,
      g.done,
      g.abandoned,
      g.idle,
      g.last_played_iso ?? '',
      g.last_metric_fa,
      t?.metric ?? '',
      t ? String(t.first) : '',
      t ? String(t.last) : '',
      t ? String(t.sessions) : '',
      t && t.sd != null ? String(t.sd) : '',
      t && t.stableLevel != null ? String(t.stableLevel) : '',
      t?.version ?? '',
      latest ? arcadeRowTimeGateFa(latest) : ''
    ].map(csvEsc).join(','));
  }
  return lines;
}

export function reportToCsv(report: ChildGameReport, arcadeRows: ArcadeResultRow[] = []): string {
  const num = (v: number | null | undefined): string => (typeof v === 'number' ? String(v) : '');
  type SessionSum = {
    totals?: { total?: number };
    pct?: Record<string, number | null>;
    rt?: { median?: number | null };
    stage?: { title_fa?: string; stars?: number };
    nback?: { match_pct?: number | null; false_alarm_pct?: number | null; miss_pct?: number | null };
  };
  const header = [
    'session_id', 'mission_ref', 'mission_title', 'purpose', 'validity', 'quality_verdict',
    'started_at', 'ended_at', 'total', 'correct_go_pct', 'correct_nogo_pct', 'commission_pct',
    'omission_pct', 'median_rt_ms', 'stage_title', 'stage_stars', 'attempt_count',
    'nback_match_pct', 'nback_false_alarm_pct', 'nback_miss_pct'
  ];
  const lines = [header.join(',')];
  for (const s of report.sessions) {
    const sum = (s.computed?.summary ?? null) as SessionSum | null;
    lines.push([
      s.session_id,
      s.mission_ref,
      s.mission_title ?? '',
      s.purpose,
      s.computed?.validity ?? '',
      s.computed?.quality_verdict ?? '',
      s.started_at ?? '',
      s.computed?.ended_at ?? '',
      num(sum?.totals?.total),
      num(sum?.pct?.correct_go),
      num(sum?.pct?.correct_nogo),
      num(sum?.pct?.commission),
      num(sum?.pct?.omission),
      num(sum?.rt?.median),
      sum?.stage?.title_fa ?? '',
      typeof sum?.stage?.stars === 'number' ? String(sum.stage.stars) : '',
      String(s.raw.attempt_count),
      num(sum?.nback?.match_pct),
      num(sum?.nback?.false_alarm_pct),
      num(sum?.nback?.miss_pct)
    ].map(csvEsc).join(','));
  }
  lines.push(...arcadeCsvLines(arcadeRows));
  lines.push(...calibrationCsvLines(report.sessions));
  return '\uFEFF' + lines.join('\r\n') + '\r\n';
}

/* ---------- تمرین‌های مستقل (آرکید و باشگاه سیناپس‌دوجو) ----------
   مرز گزارش — قرارداد ثابت: فقط داده و آمار توصیفی و پرچم کیفیت؛ هیچ تفسیر بالینی خودکاری
   انجام نمی‌شود؛ تفسیر با درمانگر است. روند صرفاً جهتِ تغییر عدد را نشان می‌دهد: بدون آستانه،
   بدون رنگ خوب/بد، و فقط با دست‌کم دو اجرای کاملِ حامل همان سنجه.
   منبع نام فارسی: SESSION_ARCADE_GAMES در types.ts — تک‌منبع سرور (۱۶ آرکید + ۴۰ باشگاه). */

const ARCADE_NAME_FA = new Map(SESSION_ARCADE_GAMES.map((g) => [g.slug, g.titleFa]));

export function arcadeSlugNameFa(slug: string): string {
  return ARCADE_NAME_FA.get(slug) ?? slug;
}

/* ترتیب اولویت سنجه روند — برای هر تمرین نخستین سنجه‌ای که در دو اجرای کامل مقدار عددی معتبر دارد؛
   پوشش کامل سنجه اصلی هر ۱۶ تمرین آرکید (هم‌ارز PRIMARY_METRIC در progress.ts) به‌علاوه sd_level برای باشگاه:
   srt_median_ms و ssrt_ms (میلی‌ثانیه — کوچک‌تر روان‌تر/سریع‌تر؛ توصیف بدون آستانه)،
   vg_inhib_rate و nb_accuracy و pb_accuracy و tt_accuracy (کسر ۰ تا ۱ که در نمایش به درصد گرد می‌شود)،
   pr_on_target_mean (درصد ۰ تا ۱۰۰)، tr_wrong_taps (شمار)، sd_level (سطح باشگاه). */
export type ArcadeTrendMetric = 'srt_median_ms' | 'vg_inhib_rate' | 'nb_accuracy' | 'sd_level' | 'ssrt_ms' | 'tr_wrong_taps' | 'pr_on_target_mean' | 'pb_accuracy' | 'tt_accuracy' | 'bm_moves' | 'ft_hits' | 'fg_top_level' | 'ps_both_correct' | 'cb_correct' | 'c10_error_ms';
export const ARCADE_TREND_METRICS: readonly ArcadeTrendMetric[] = ['srt_median_ms', 'vg_inhib_rate', 'nb_accuracy', 'sd_level', 'ssrt_ms', 'tr_wrong_taps', 'pr_on_target_mean', 'pb_accuracy', 'tt_accuracy', 'bm_moves', 'ft_hits', 'fg_top_level', 'ps_both_correct', 'cb_correct', 'c10_error_ms'];

export interface ArcadePerSlugSummary {
  slug: string;
  name_fa: string;
  sessions: number;
  done: number;
  abandoned: number;
  idle: number;
  last_played_iso: string | null;
  last_metric_fa: string;
}

export interface ArcadeTrend {
  slug: string;
  name_fa: string;
  metric: ArcadeTrendMetric;
  first: number;
  last: number;
  sessions: number;
  /** انحراف معیار نمونه‌ای مقادیر (≥۳ اجرا) — مدل §۶ «روند نسبت به پایه + SD»؛ کمتر → null */
  sd?: number | null;
  /** بلندترین پله پایدار برای سنجه‌های پله‌محور (sd_level/fg_top_level): بلندترین مقدارِ تکرارشده در ≥۲ اجرا */
  stableLevel?: number | null;
  /** نسخه سنجه ردیف‌های مبنای روند — روند فقط درون یک نسخه ساخته می‌شود (صداقت با نسخه قدیم) */
  version?: string | null;
}

/* سرستون بخش تمرین‌های مستقل در CSV — ستون‌های تازه، همیشه پس از جدول نشست‌ها */
export const ARCADE_CSV_HEADER = [
  'arcade_slug', 'arcade_name_fa', 'arcade_sessions', 'arcade_done', 'arcade_abandoned', 'arcade_idle',
  'arcade_last_played_at', 'arcade_last_metric_fa',
  'arcade_trend_metric', 'arcade_trend_from', 'arcade_trend_to', 'arcade_trend_sessions',
  'arcade_trend_sd', 'arcade_stable_level', 'arcade_metrics_version', 'arcade_time_gate'
] as const;

/** سنجه‌های پله‌محور روند — «بلندترین پله پایدار» مدل §۶ فقط برای این‌ها معنا دارد. */
const LEVEL_TREND_METRICS: ReadonlySet<string> = new Set(['sd_level', 'fg_top_level']);

function sampleSdOf(values: number[]): number | null {
  if (values.length < 3) return null;
  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  const variance = values.reduce((a, b) => a + (b - mean) * (b - mean), 0) / (values.length - 1);
  return Math.round(Math.sqrt(variance) * 100) / 100;
}

function stableLevelOf(metric: string, values: number[]): number | null {
  if (!LEVEL_TREND_METRICS.has(metric) || values.length < 2) return null;
  const counts = new Map<number, number>();
  for (const v of values) counts.set(v, (counts.get(v) ?? 0) + 1);
  let best: number | null = null;
  for (const [v, n] of counts) {
    if (n >= 2 && (best === null || v > best)) best = v;
  }
  return best;
}

function arcadeMetricsOf(row: ArcadeResultRow): Record<string, unknown> | null {
  if (typeof row.metrics_json !== 'string' || row.metrics_json === '') return null;
  try {
    const m = JSON.parse(row.metrics_json) as unknown;
    return m && typeof m === 'object' && !Array.isArray(m) ? (m as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

function finiteNum(v: unknown): v is number {
  return typeof v === 'number' && Number.isFinite(v);
}

function intVal(v: unknown): v is number {
  return Number.isInteger(v);
}

/* ارقام فارسی برای خط «آخرین سنجه» — الگوی faNum مرورگر؛ فقط همین خط به ارقام فارسی نیاز دارد */
const FA_DIGITS_FA = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];
function faNumFa(v: string): string {
  return String(v).replace(/[0-9]/g, (d) => FA_DIGITS_FA[Number(d)]).replace('.', '٫');
}

/* رده ردیف با همان قرارداد arcade-lines.js (نمای فرانت): done پایان موفق با معیار،
   abandoned رهاشده، idle پایان بدون معیار ثبت‌شده */
function arcadeRowKind(row: ArcadeResultRow): 'done' | 'abandoned' | 'idle' {
  if (row.end_state === 'abandoned') return 'abandoned';
  if (row.end_state === 'completed' && arcadeMetricsOf(row) !== null) return 'done';
  return 'idle';
}

/* خط توصیفی فشرده «آخرین سنجه» — آینه ترتیب شاخه‌های metricPartsFa در arcade-lines.js
   (نسخه تک‌خطیِ سرور؛ آن ماژول صرفاً در مرورگر در دسترس است و از اینجا ایمپورت نمی‌شود). */
export function arcadeLastMetricFa(row: ArcadeResultRow): string {
  const m = arcadeMetricsOf(row);
  if (!m) return '';
  const parts: string[] = [];
  if (intVal(m.levels_done) || intVal(m.moves_total)) {
    if (intVal(m.levels_done)) parts.push(`${faNumFa(String(m.levels_done))} سطح`);
    if (intVal(m.moves_total)) parts.push(`${faNumFa(String(m.moves_total))} حرکت`);
  } else if (intVal(m.best_tile)) {
    parts.push(`کاشی ${faNumFa(String(m.best_tile))}`);
    if (intVal(m.moves_count)) parts.push(`${faNumFa(String(m.moves_count))} حرکت`);
  } else if (m.srt_median_ms !== undefined) {
    if (finiteNum(m.srt_median_ms)) parts.push(`${TERM_FA.srt_median_ms} ${faNumFa(String(m.srt_median_ms))} ${metricUnitFa.ms}`);
    if (finiteNum(m.srt_omission_rate)) parts.push(`${TERM_FA.srt_omission_rate} ${faNumFa(String(Math.round(m.srt_omission_rate * 100)))} درصد`);
  } else if (intVal(m.mm_flips) || intVal(m.mm_pairs)) {
    if (intVal(m.mm_pairs)) parts.push(`${faNumFa(String(m.mm_pairs))} جفت`);
    if (intVal(m.mm_flips)) parts.push(`${faNumFa(String(m.mm_flips))} برگشت کارت`);
  } else if (finiteNum(m.pr_on_target_mean)) {
    parts.push(`همراهی هدف ${faNumFa(String(m.pr_on_target_mean))} درصد`);
  } else if (m.nb_n_level !== undefined) {
    if (intVal(m.nb_n_level)) parts.push(m.nb_n_level === 1 ? 'یک‌پشتی (ان‌بک)' : m.nb_n_level === 2 ? 'دوپشتی (ان‌بک)' : `${faNumFa(String(m.nb_n_level))}پشتی (ان‌بک)`);
    if (finiteNum(m.nb_accuracy)) parts.push(`دقت ${faNumFa(String(Math.round(m.nb_accuracy * 100)))} درصد`);
  } else if (intVal(m.tg_levels_done)) {
    parts.push(`${faNumFa(String(m.tg_levels_done))} سطح`);
    if (intVal(m.tg_pieces_total) && intVal(m.tg_pieces_placed)) parts.push(`${faNumFa(String(m.tg_pieces_placed))} قطعه جاافتاده`);
  } else if (intVal(m.tr_wrong_taps)) {
    if (intVal(m.tr_steps_total)) parts.push(`${faNumFa(String(m.tr_steps_total))} گام`);
    if (intVal(m.tr_wrong_taps)) parts.push(`${faNumFa(String(m.tr_wrong_taps))} لمس نادرست`);
  } else if (finiteNum(m.vg_inhib_rate)) {
    parts.push(`${TERM_FA.vg_inhib_rate} ${faNumFa(String(Math.round(m.vg_inhib_rate * 100)))} درصد`);
    if (finiteNum(m.vg_omission_rate)) parts.push(`${TERM_FA.vg_omission_rate} ${faNumFa(String(Math.round(m.vg_omission_rate * 100)))} درصد`);
  } else if (intVal(m.pb_rounds)) {
    if (finiteNum(m.pb_accuracy)) parts.push(`پیش‌گویی درست ${faNumFa(String(Math.round(m.pb_accuracy * 100)))} درصد`);
    if (intVal(m.pb_rounds)) parts.push(`${faNumFa(String(m.pb_rounds))} دور`);
    if (intVal(m.pb_best_size) && intVal(m.pb_best_bumpers)) parts.push(`تخته ${faNumFa(String(m.pb_best_size))}×${faNumFa(String(m.pb_best_bumpers))}`);
  } else if (intVal(m.tt_trains)) {
    if (intVal(m.tt_correct)) parts.push(`رساندن درست ${faNumFa(String(m.tt_correct))} از ${faNumFa(String(m.tt_trains))} قطار`);
    if (finiteNum(m.tt_accuracy)) parts.push(`دقت ${faNumFa(String(Math.round(m.tt_accuracy * 100)))} درصد`);
  } else if (m.st_wrong_taps !== undefined) {
    /* موج ۱.۲۷.۱۶۰ — جدول شولته؛ پایان موفق یعنی همه ۲۵ عدد پیدا شده است (آینه arcade-lines.js) */
    if (intVal(m.st_wrong_taps)) parts.push(m.st_wrong_taps === 0 ? 'جدول کامل شد، بی‌خطا' : `${faNumFa(String(m.st_wrong_taps))} لمس نادرست`);
  } else if (m.rs_wrong_taps !== undefined) {
    /* موج ۱.۲۷.۱۶۰ — شولته چرخان؛ پایان موفق یعنی همه ۴۲ عدد پیدا شده است */
    if (intVal(m.rs_wrong_taps)) parts.push(m.rs_wrong_taps === 0 ? 'حلقه‌ها کامل شد، بی‌خطا' : `${faNumFa(String(m.rs_wrong_taps))} لمس نادرست`);
  } else if (m.bm_moves !== undefined) {
    /* موج ۱.۲۷.۱۶۲ — جفت‌یابی بچه‌جانوران؛ پایان موفق یعنی همه جفت‌ها پیدا شده */
    if (intVal(m.bm_pairs) && intVal(m.bm_moves)) parts.push(`${faNumFa(String(m.bm_pairs))} جفت در ${faNumFa(String(m.bm_moves))} حرکت`);
  } else if (m.ft_hits !== undefined) {
    /* موج ۱.۲۷.۱۶۲ — ردگیری ماهی درخشان؛ پایان موفق یعنی سه دور کامل شده */
    if (intVal(m.ft_hits)) parts.push(`${faNumFa(String(m.ft_hits))} ماهی هدف درست`);
    if (intVal(m.ft_missed) && m.ft_missed > 0) parts.push(`${faNumFa(String(m.ft_missed))} جاافتاده`);
  } else if (m.fg_top_level !== undefined) {
    /* موج ۱.۲۷.۱۶۲ — پرش قورباغه؛ پایان موفق یعنی مسیرها تا مرحله رسیده بازسازی شده */
    if (intVal(m.fg_top_level)) parts.push(`تا مرحله ${faNumFa(String(m.fg_top_level))} از ${faNumFa('9')}`);
  } else if (m.ps_trials !== undefined) {
    /* موج ۱.۲۷.۱۶۲ — نگاه مرکز، نشانه پیرامون؛ پایان موفق یعنی بیست آزمود کامل شده */
    if (intVal(m.ps_both_correct) && intVal(m.ps_trials)) parts.push(`${faNumFa(String(m.ps_both_correct))} از ${faNumFa(String(m.ps_trials))} آزمودِ کامل`);
  } else if (finiteNum(m.c10_error_ms)) {
    /* موج ۱.۲۷.۱۶۳ — توقف در ده ثانیه؛ فاصله ثانیه‌ای از هدف ده ثانیه */
    parts.push(`خطای ${faNumFa((m.c10_error_ms / 1000).toFixed(2))} ثانیه‌ای نسبت به ده ثانیه`);
  } else if (typeof m.sd_detail === 'string' && m.sd_detail !== '') {
    parts.push(m.sd_detail);
    if (intVal(m.sd_level)) parts.push(`سطح ${faNumFa(String(m.sd_level))}`);
  } else if (intVal(m.cb_correct)) {
    /* موج ۱.۲۷.۱۶۳ — شمارش مکعب‌ها؛ پاسخ درست از شش سطح (ارقام فارسی هم‌آوا با arcade-lines.js) */
    if (intVal(m.cb_correct) && intVal(m.cb_rounds)) parts.push(`${faNumFa(String(m.cb_correct))} پاسخ درست از ${faNumFa(String(m.cb_rounds))} سطح`);
  } else {
    if (m.ssrt_valid === 1 && finiteNum(m.ssrt_ms)) parts.push(`زمان ایست ${faNumFa(String(m.ssrt_ms))} میلی‌ثانیه`);
    if (finiteNum(m.stop_rate)) parts.push(`نرخ ایست ${faNumFa(String(Math.round(m.stop_rate * 100)))} درصد`);
  }
  return parts.join(' · ');
}

/** گروه‌بندی هر اسلاگ: شمارش‌ها، آخرین اجرا و خط آخرین سنجه؛ خروجی: تازه‌ترین فعالیت اول */
export function arcadePerSlugSummary(rows: ArcadeResultRow[]): ArcadePerSlugSummary[] {
  const asc = rows.slice().sort((a, b) => String(a.created_at ?? '').localeCompare(String(b.created_at ?? '')));
  const groups = new Map<string, ArcadePerSlugSummary>();
  for (const row of asc) {
    if (!row || typeof row.game_slug !== 'string' || row.game_slug === '') continue;
    const g = groups.get(row.game_slug) ?? {
      slug: row.game_slug,
      name_fa: arcadeSlugNameFa(row.game_slug),
      sessions: 0,
      done: 0,
      abandoned: 0,
      idle: 0,
      last_played_iso: null,
      last_metric_fa: ''
    };
    g.sessions += 1;
    const kind = arcadeRowKind(row);
    if (kind === 'abandoned') g.abandoned += 1;
    else if (kind === 'done') {
      g.done += 1;
      const line = arcadeLastMetricFa(row);
      if (line !== '') g.last_metric_fa = line;
    } else {
      g.idle += 1;
    }
    if (typeof row.created_at === 'string' && row.created_at !== '') g.last_played_iso = row.created_at;
    groups.set(row.game_slug, g);
  }
  return Array.from(groups.values())
    .sort((a, b) => String(b.last_played_iso ?? '').localeCompare(String(a.last_played_iso ?? '')) || a.slug.localeCompare(b.slug));
}

/** روند توصیفی هر تمرین — فقط با دست‌کم دو اجرای کاملِ حامل همان سنجه؛ first کهنه‌ترین، last تازه‌ترین.
 *  صداقت با نسخه قدیم: مقادیر فقط از ردیف‌های با آخرین metrics_version آن تمرین می‌آیند؛
 *  نسخه کهنه در روند ورود ندارد و نسخه مبنای روند در خروجی ثبت می‌شود. */
export function arcadeTrendOf(rows: ArcadeResultRow[]): ArcadeTrend[] {
  const asc = rows.slice().sort((a, b) => String(a.created_at ?? '').localeCompare(String(b.created_at ?? '')));
  const perSlug = new Map<string, { lastAt: string; values: Array<Record<string, unknown>>; versions: string[] }>();
  for (const row of asc) {
    if (!row || typeof row.game_slug !== 'string' || row.game_slug === '') continue;
    if (arcadeRowKind(row) !== 'done') continue;
    const m = arcadeMetricsOf(row);
    if (!m) continue;
    const rec = perSlug.get(row.game_slug) ?? { lastAt: '', values: [], versions: [] };
    rec.lastAt = typeof row.created_at === 'string' ? row.created_at : '';
    rec.values.push(m);
    rec.versions.push(typeof row.metrics_version === 'string' && row.metrics_version !== '' ? row.metrics_version : '?');
    perSlug.set(row.game_slug, rec);
  }
  const out: ArcadeTrend[] = [];
  for (const [slug, rec] of perSlug) {
    const latestVersion = rec.versions[rec.versions.length - 1] ?? null;
    const currentRows = rec.values.filter((_, i) => rec.versions[i] === latestVersion);
    for (const metric of ARCADE_TREND_METRICS) {
      const vals = currentRows.map((m) => m[metric]).filter(finiteNum);
      if (vals.length < 2) continue;
      out.push({
        slug,
        name_fa: arcadeSlugNameFa(slug),
        metric,
        first: vals[0],
        last: vals[vals.length - 1],
        sessions: vals.length,
        sd: sampleSdOf(vals),
        stableLevel: stableLevelOf(metric, vals),
        version: latestVersion
      });
      break;
    }
  }
  return out.sort((a, b) => {
    const aa = perSlug.get(a.slug)?.lastAt ?? '';
    const bb = perSlug.get(b.slug)?.lastAt ?? '';
    return bb.localeCompare(aa) || a.slug.localeCompare(b.slug);
  });
}

/** مقدار سنجه در جمله روند — واحد از خود سنجه می‌آید؛ بدون قضاوت؛ ارقام فارسی (متن درمانگر) */
export function arcadeTrendValueFa(metric: ArcadeTrendMetric, v: number): string {
  const n = finiteNum(v) ? v : 0;
  if (metric === 'srt_median_ms' || metric === 'ssrt_ms' || metric === 'c10_error_ms') return `${faNumFa(String(Math.round(n)))} ${metricUnitFa.ms}`;
  if (metric === 'pr_on_target_mean') return `${faNumFa(String(Math.round(n)))} ${metricUnitFa.percent}`;
  if (metric === 'vg_inhib_rate' || metric === 'nb_accuracy' || metric === 'pb_accuracy' || metric === 'tt_accuracy') return `${faNumFa(String(Math.round(n * 100)))} ${metricUnitFa.percent}`;
  if (metric === 'tr_wrong_taps' || metric === 'bm_moves') return `${faNumFa(String(Math.round(n)))} ${metricUnitFa.count}`;
  if (metric === 'ft_hits' || metric === 'ps_both_correct' || metric === 'cb_correct') return `${faNumFa(String(Math.round(n)))} ${metricUnitFa.count}`;
  if (metric === 'fg_top_level') return `سطح ${faNumFa(String(Math.round(n)))}`;
  if (metric === 'sd_level') return `سطح ${faNumFa(String(Math.round(n)))}`;
  return faNumFa(String(Math.round(n)));
}

/** جمله خنثای روند: «از X به Y در n جلسه» */
export function arcadeTrendFa(t: ArcadeTrend): string {
  return `از ${arcadeTrendValueFa(t.metric, t.first)} به ${arcadeTrendValueFa(t.metric, t.last)} در ${faNumFa(String(t.sessions))} جلسه`;
}

/** خط پایه فردی درون‌تمرین (مدل §۶): پایه = نخستین اجرای کاملِ حامل سنجه؛ تغییر نسبت به پایه؛
 *  SD با ≥۳ اجرا؛ بلندترین پله پایدار برای سنجه‌های پله‌محور. نمونه کم صادقانه بی‌عدد می‌ماند. */
export function arcadeBaselineFa(t: ArcadeTrend | undefined): string {
  if (!t) return 'نمونه کم — پایه ثبت نشد';
  const change = Math.round((t.last - t.first) * 100) / 100;
  const parts = [`پایه ${arcadeTrendValueFa(t.metric, t.first)}`, `اکنون ${arcadeTrendValueFa(t.metric, t.last)}`];
  if (change !== 0) parts.push(`تغییر ${change > 0 ? '+' : '−'}${faNumFa(String(Math.abs(change)).replace('.', '٫'))}`);
  if (t.sd != null) parts.push(`SD ${faNumFa(String(t.sd).replace('.', '٫'))}`);
  if (t.stableLevel != null) parts.push(`پله پایدار ${faNumFa(String(t.stableLevel))}`);
  return parts.join(' · ');
}

/** مُهر گیت زمان سرور (موج ۱.۲۷.۱۷۹) روی تازه‌ترین ردیف تمرین — خالی یعنی ردیف پیش از موج مُهر ندارد. */
export function arcadeRowTimeGateFa(row: ArcadeResultRow): string {
  const m = arcadeMetricsOf(row);
  if (!m) return '—';
  const timingOk = m.ctx_timing_ok === false || m.sd_ctx_timing_ok === false;
  const rtFlag = typeof m.ctx_rt_flag === 'string' && m.ctx_rt_flag !== '' ? m.ctx_rt_flag
    : typeof m.sd_ctx_rt_flag === 'string' && m.sd_ctx_rt_flag !== '' ? m.sd_ctx_rt_flag : null;
  if (timingOk) return 'زمان نامعتبر';
  if (rtFlag) return 'سنجه زمانی نال شد';
  return '—';
}

/** بافت اجرا (موج ۱.۲۷.۱۷۷): نسخه سنجه، نسخه پروتکل باشگاه، سن و حالت آرام ×۱٫۴. */
export function arcadeRowContextFa(row: ArcadeResultRow): string {
  const m = arcadeMetricsOf(row);
  const version = typeof row.metrics_version === 'string' && row.metrics_version !== '' ? row.metrics_version : '?';
  const parts = [`نسخه سنجه ${faNumFa(`v${version}`)}`];
  if (m && intVal(m.sd_protocol_version)) parts.push(`پروتکل ${faNumFa(String(m.sd_protocol_version))}`);
  if (typeof row.age_years === 'number' && Number.isFinite(row.age_years)) parts.push(`${faNumFa(String(row.age_years))} ساله`);
  else parts.push('سن ثبت‌نشده');
  if (m && m.sd_relaxed === true) parts.push('آرام ×۱٫۴');
  return parts.join(' · ');
}

/** خلاصه دامنه‌ها (مدل §۶): پوشش هر گروه REHACOM روی ردیف‌های arcade — جلسات، دقیقه‌ها و آخرین اجرا؛
 *  اسلاگ بیرون کاتالوگ → «میراث». ترتیب: فهرست رسمی گروه‌های زنده + میراث در صورت وجود. */
export interface ArcadeDomainSummary {
  group: string;
  title_fa: string;
  runs: number;
  minutes_total: number;
  last_run_iso: string | null;
}

export function arcadeDomainSummaryOf(rows: ArcadeResultRow[]): ArcadeDomainSummary[] {
  const agg = new Map<string, { runs: number; ms: number; last: string | null }>();
  for (const row of Array.isArray(rows) ? rows : []) {
    if (!row || typeof row.game_slug !== 'string' || row.game_slug === '') continue;
    const group = SLUG_GROUP[row.game_slug] ?? LEGACY_GROUP;
    const cur = agg.get(group) ?? { runs: 0, ms: 0, last: null };
    cur.runs += 1;
    cur.ms += typeof row.duration_ms === 'number' && Number.isFinite(row.duration_ms) && row.duration_ms > 0 ? row.duration_ms : 0;
    if (typeof row.created_at === 'string' && row.created_at !== '' && String(row.created_at) > String(cur.last ?? '')) cur.last = row.created_at;
    agg.set(group, cur);
  }
  const keys = [...LIVE_GROUP_ORDER, ...(agg.has(LEGACY_GROUP) ? [LEGACY_GROUP] : [])];
  return keys.map((group) => ({
    group,
    title_fa: group === LEGACY_GROUP ? 'میراث (بیرون کاتالوگ)' : GROUP_TITLES_FA[group] ?? group,
    runs: agg.get(group)?.runs ?? 0,
    minutes_total: agg.has(group) ? Math.round((agg.get(group)!.ms) / 60_000) : 0,
    last_run_iso: agg.get(group)?.last ?? null
  }));
}

/** بخش تمرین‌های مستقل در نمای چاپی HTML — با همان استایل جدول‌های موجود؛ خالی → رشته خالی */
export function arcadeHtmlSection(rows: ArcadeResultRow[]): string {
  if (!Array.isArray(rows) || rows.length === 0) return '';
  const esc = (v: unknown): string =>
    String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const summaries = arcadePerSlugSummary(rows);
  const trendBySlug = new Map(arcadeTrendOf(rows).map((t) => [t.slug, t]));
  const rowsBySlug = new Map<string, ArcadeResultRow[]>();
  for (const r of rows) {
    if (!r || typeof r.game_slug !== 'string' || r.game_slug === '') continue;
    const list = rowsBySlug.get(r.game_slug) ?? [];
    list.push(r);
    rowsBySlug.set(r.game_slug, list);
  }
  const latestRowOf = (slug: string): ArcadeResultRow | undefined =>
    (rowsBySlug.get(slug) ?? []).slice().sort((a, b) => String(a.created_at ?? '').localeCompare(String(b.created_at ?? ''))).pop();
  const lastRunFa = (iso: string | null): string => {
    if (!iso) return '—';
    const ymd = tehranYmdOf(iso.includes('T') || iso.includes('Z') ? iso : `${iso.replace(' ', 'T')}Z`);
    return Number.isFinite(Date.parse(ymd)) ? jalaliLabel(ymd) : iso;
  };
  const domainBody = arcadeDomainSummaryOf(rows).map((d) =>
    `<tr><td>${esc(d.title_fa)}</td><td>${esc(faNumFa(String(d.runs)))}</td><td>${esc(faNumFa(String(d.minutes_total)))}</td><td>${esc(lastRunFa(d.last_run_iso))}</td></tr>`
  ).join('');
  const body = summaries.map((g) => {
    const t = trendBySlug.get(g.slug);
    const latest = latestRowOf(g.slug);
    return `<tr><td>${esc(g.name_fa)}</td><td>${esc(g.sessions)}</td><td>${esc(g.done)}</td><td>${esc(g.abandoned + g.idle)}</td>` +
      `<td>${esc(lastRunFa(g.last_played_iso))}</td><td>${esc(g.last_metric_fa || '—')}</td>` +
      `<td>${esc(arcadeBaselineFa(t))}</td><td>${esc(t ? arcadeTrendFa(t) : '—')}</td>` +
      `<td>${esc(latest ? arcadeRowContextFa(latest) : '—')}</td><td>${esc(latest ? arcadeRowTimeGateFa(latest) : '—')}</td></tr>`;
  }).join('');
  /* موج «نتایج برای درمانگر به‌شدت ساده» — به‌جای پاراگراف‌های چندخطی، جدول سه‌ستونی:
   * تمرین | وضعیت تک‌واژه‌ای | یک جملهٔ بی‌اصطلاح؛ جزئیات فنی lines_fa در API می‌ماند. */
  const analysisBySlug = new Map(buildGameAnalyses(rows).map((a) => [a.slug, a]));
  const simpleBody = summaries
    .map((g) => {
      const a = analysisBySlug.get(g.slug);
      const headline = typeof a?.headline_fa === 'string' && a.headline_fa.trim() !== '' ? a.headline_fa.trim() : null;
      if (headline === null) return '';
      const statusFa = a?.status_fa ?? '';
      return `<tr><td>${esc(g.name_fa)}</td><td>${esc(statusFa)}</td><td>${esc(headline)}</td></tr>`;
    })
    .filter((r) => r !== '')
    .join('');
  const analysisSection = simpleBody !== ''
    ? `<h2>وضعیت تمرین‌ها به زبان ساده</h2>
<table><thead><tr><th>تمرین</th><th>وضعیت</th><th>جملهٔ ساده</th></tr></thead>
<tbody>${simpleBody}</tbody></table>
<p class="muted">هر تمرین فقط یک جمله — مهم‌ترین مشاهدهٔ تحلیل خودکار نسبت به خودِ کودک؛ جزئیات فنی در پنل پیشرفت محفوظ است و تفسیر با درمانگر است.</p>`
    : '';
  return `<h2>خلاصه دامنه‌ها (پوشش گروه‌های تمرین)</h2>
<table><thead><tr><th>دامنه</th><th>جلسات</th><th>دقیقه</th><th>آخرین اجرا</th></tr></thead>
<tbody>${domainBody}</tbody></table>
<h2>تمرین‌های مستقل</h2>
<table><thead><tr><th>تمرین</th><th>جلسات</th><th>کامل</th><th>ناتمام</th><th>آخرین اجرا</th><th>آخرین سنجه</th><th>خط پایه فردی</th><th>روند</th><th>نسخه و بافت</th><th>گیت زمان</th></tr></thead>
<tbody>${body}</tbody></table>
${analysisSection}
<p class="muted">فقط داده و آمار توصیفی؛ پایه فردی = نخستین اجرای کاملِ حامل سنجه و روند با دست‌کم دو اجرای کامل درون یک نسخه سنجه ساخته می‌شود — هیچ تفسیر بالینی خودکاری انجام نمی‌شود؛ تفسیر با درمانگر است.</p>`;
}
