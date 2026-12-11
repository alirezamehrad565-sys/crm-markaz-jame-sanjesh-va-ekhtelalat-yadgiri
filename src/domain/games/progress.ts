/* موتور گزارش پیشرفت (موج ۱۹، قرارداد §۴) — خالص و نسخه‌دار؛ صفر وابستگی اجرایی.
 * داده از arcade_results (مهاجرت ۰۱۴۷) می‌آید؛ این ماژول فقط شکل‌دهی است.
 *
 * معناشناسی پنجره هفته‌ها (تصمیم قطعی):
 *  · totals و by_domain فقط روی اجراهای درون پنجره N هفته اخیر حساب می‌شوند.
 *  · games[] و سری هر بازی «کل تاریخچه» را نشان می‌دهند (روند جلسه‌به‌جلسه نباید با پنجره بُرد شود).
 *  · last_run_at و gap_days_since_last و پرچم‌ها روی آخرین اجرای مطلق (کل تاریخچه) حساب می‌شوند؛
 *    first_run_at درون پنجره است (بخشی از totals پنجره‌ای).
 */

export const PROGRESS_VERSION = '19.1.0';

import { buildGameAnalyses, type GameAnalysis } from './analysis/index';

export const DEFAULT_PROGRESS_WEEKS = 12;
export const MAX_PROGRESS_WEEKS = 26;
const DAY_MS = 86_400_000;

/** یک ردیف نتیجه arcade (پرتاب‌شده از service؛ duration در DB تهی‌پذیر است — null = نامعلوم).
 *  age_years/metrics_version از موج ۱۷۷ در جدول ثبت می‌شوند و از ممیزی r10b در واکشی پیشرفت هم می‌آیند
 *  (اختیاری — ردیف‌های آزمون/میراث بدون آن‌ها هم خالص کار می‌کنند). */
export interface ProgressRow {
  game_slug: string;
  end_state: 'completed' | 'abandoned';
  duration_ms: number | null;
  score_raw: number | null;
  metrics_json: string | object | null;
  created_at: string;
  age_years?: number | null;
  metrics_version?: string | null;
}

/** نقشه سنجه اصلی (§۴ موج — ۶ بازی آغاز؛ سپس موج‌های ۱۴۵/۱۴۸/۱۶۲/۱۶۳/۱۶۴؛
 *  دو شولته موج ۱۶۰ هم اکنون صریح‌اند با همان مقدار fallback؛ ۴۰ تمرین sd و اسلاگ‌های ناشناخته/میراث → score_raw/higher). */
export const PRIMARY_METRIC: Record<string, { key: string; direction: 'lower' | 'higher' }> = {
  'alertness-fa': { key: 'srt_median_ms', direction: 'lower' },
  'vigilance-fa': { key: 'vg_inhib_rate', direction: 'higher' },
  /* موج ۱.۲۷.۱۷۶ — ردیف‌های ترمز/ماهی/پیرامون با حذف بازی‌ها برداشته شدند؛ اسلاگ ناشناخته با fallback هم گزارش می‌دهد */
  'spatial-nback-fa': { key: 'nb_accuracy', direction: 'higher' },
  'trail-fa': { key: 'tr_wrong_taps', direction: 'lower' },
  'pursuit-rotor-fa': { key: 'pr_on_target_mean', direction: 'higher' },
  'pinball-recall-fa': { key: 'pb_accuracy', direction: 'higher' },
  'train-of-thoughts-fa': { key: 'tt_accuracy', direction: 'higher' },
  /* موج ۱.۲۷.۱۶۲ — چهار بازی تازه §۸ سند ممیزی — موج ۱.۲۷.۱۷۶: ماهی/پیرامون بازنشسته شدند */
  'baby-animal-fa': { key: 'bm_moves', direction: 'lower' },
  'frog-memory-fa': { key: 'fg_top_level', direction: 'higher' },
  /* موج ۱.۲۷.۱۶۰ — دو شولته؛ سنجه اصلی همان دقت درصدی score_raw است (هم‌ارز عین fallback؛ رفتار یکسان) */
  'schulte-table-fa': { key: 'score_raw', direction: 'higher' },
  'rotating-schulte-fa': { key: 'score_raw', direction: 'higher' },
  /* موج ۱.۲۷.۱۶۳ — دو کاندید میانه §۸ سند ممیزی */
  'counting-boxes-fa': { key: 'cb_correct', direction: 'higher' },
  'challenge-10-seconds-fa': { key: 'c10_error_ms', direction: 'lower' }
};

/** پیش‌فرض اسلاگ ناشناخته (ردیف‌های میراث بازی‌های حذف‌شده هم گزارش می‌دهند). */
export function primaryMetricOf(slug: string): { key: string; direction: 'lower' | 'higher' } {
  return PRIMARY_METRIC[slug] ?? { key: 'score_raw', direction: 'higher' };
}

/* نقشه گروه REHACOM برای ۵۶ اسلاگ زنده = ستون group همان ردیف در ARCADE_GAMES (rehacom.js).
 * آزمون پاریتی با خواندن rehacom.js این جدول را به منبع یگانه می‌بندد (الگوی front-games-ui). */
export const SLUG_GROUP: Record<string, string> = {
  'alertness-fa': 'attention',
  'vigilance-fa': 'attention',
  'spatial-nback-fa': 'memory',
  'trail-fa': 'executive',
  'pursuit-rotor-fa': 'visualmotor',
  'pinball-recall-fa': 'memory',
  'train-of-thoughts-fa': 'attention',
  'sd-glance-fa': 'speed',
  'sd-path-fa': 'executive',
  'sd-reaction-fa': 'speed',
  'sd-reflex-fa': 'speed',
  'sd-binding-fa': 'attention',
  'sd-flanker-fa': 'attention',
  'sd-gonogo-fa': 'attention',
  'sd-msit-fa': 'attention',
  'sd-pilot-fa': 'attention',
  'sd-radar-fa': 'attention',
  'sd-digits-fa': 'memory',
  'sd-echo-fa': 'memory',
  'sd-grid-fa': 'memory',
  'sd-span-fa': 'memory',
  'sd-memoria-fa': 'memory',
  'sd-pairs-fa': 'memory',
  'sd-stories-fa': 'memory',
  'sd-vault-fa': 'memory',
  'sd-clash-fa': 'executive',
  'sd-sorting-fa': 'executive',
  'sd-switch-fa': 'executive',
  'sd-matrix-fa': 'spatial',
  'sd-nonogram-fa': 'spatial',
  'sd-rotate-fa': 'spatial',
  'sd-tangram-fa': 'spatial',
  'sd-crackTheCode-fa': 'numeric',
  'sd-game2048-fa': 'numeric',
  'sd-odd-fa': 'numeric',
  'sd-towers-fa': 'executive',
  'sd-anagrams-fa': 'reading',
  'sd-dots-fa': 'numeric',
  'sd-fluency-fa': 'reading',
  'sd-math-fa': 'numeric',
  'sd-reading-fa': 'reading',
  'sd-crossMove-fa': 'visualmotor',
  'sd-dualTask-fa': 'visualmotor',
  'sd-rhythm-fa': 'visualmotor',
  'sd-swipePattern-fa': 'visualmotor',
  'sd-tapSeq-fa': 'visualmotor',
  /* موج ۱.۲۷.۱۶۰ — دو شولته تازه */
  'schulte-table-fa': 'attention',
  'rotating-schulte-fa': 'attention',
  /* موج ۱.۲۷.۱۶۲ — چهار بازی تازه §۸ سند ممیزی — موج ۱.۲۷.۱۷۶: ماهی/پیرامون بازنشسته شدند */
  'baby-animal-fa': 'memory',
  'frog-memory-fa': 'memory',
  /* موج ۱.۲۷.۱۶۳ — کاندید میانه §۸ سند ممیزی */
  'counting-boxes-fa': 'numeric',
  'challenge-10-seconds-fa': 'general'
};

/** گروه‌های دارای اسلاگ زنده، به‌ترتیب رسمی REHACOM_GROUPS (rehacom.js).
 *  موج ۱.۲۷.۱۶۳: گروه «عمومی» با توقف در ده ثانیه زنده شد — پوشش کامل by_domain وابسته همین فهرست است. */
export const LIVE_GROUP_ORDER: readonly string[] = [
  'attention', 'speed', 'memory', 'executive', 'spatial', 'visualmotor', 'numeric', 'reading', 'general'
];

export const LEGACY_GROUP = 'legacy';

export interface ProgressSeriesPoint {
  at: string;
  duration_ms: number;
  end_state: 'completed' | 'abandoned';
  score_raw: number | null;
  level_index: number | null;
  metrics: Record<string, unknown>;
}

export interface ProgressGameEntry {
  slug: string;
  runs: number;
  completed: number;
  abandoned: number;
  last_played_at: string | null;
  gap_days: number | null;
  series: ProgressSeriesPoint[];
  primary: { key: string; value_last: number | null; value_best: number | null; direction: 'lower' | 'higher' };
}

export interface ProgressDomainEntry {
  group: string;
  runs: number;
  minutes_total: number;
  last_run_at: string | null;
}

export interface ProgressTotals {
  runs: number;
  completed: number;
  abandoned: number;
  abandoned_rate_pct: number;
  minutes_total: number;
  first_run_at: string | null;
  last_run_at: string | null;
  gap_days_since_last: number | null;
  runs_per_week_avg: number;
}

export interface ProgressFlag {
  kind: 'long_gap' | 'abandoned_streak' | 'no_history';
  message_fa: string;
}

export interface ProgressReport {
  weeks: number;
  totals: ProgressTotals;
  by_domain: ProgressDomainEntry[];
  games: ProgressGameEntry[];
  flags: ProgressFlag[];
  /* موج «توسعهٔ موتور تحلیل» — تحلیل بازی‌به‌بازی؛ فقط-افزودنی، بدون تغییر کلیدهای موجود */
  analysis: GameAnalysis[];
  version: string;
}

/** بسته کامل endpoint پیشرفت (service دو کلید child_id/generated_at را می‌افزاید). */
export interface ChildProgressReportPayload extends ProgressReport {
  child_id: string;
  generated_at: string;
}

export const PROGRESS_FLAG_MESSAGES_FA = {
  long_gap: '۲ هفته از آخرین تمرین گذشته است',
  abandoned_streak: 'دو اجرای آخر ناتمام مانده‌اند',
  no_history: 'هنوز نتیجه‌ای برای این پرونده ثبت نشده است'
} as const;

function tsOf(iso: unknown): number | null {
  if (typeof iso !== 'string' || iso === '') return null;
  // بدون منطقه زمانی (قالب datetime('now') اسکیولایت) → UTC، متعین در هر منطقه‌ای.
  if (/^\d{4}-\d{2}-\d{2}([ T]\d{2}:\d{2}(:\d{2}(\.\d+)?)?)?$/.test(iso)) {
    const t = Date.parse(`${iso.replace(' ', 'T')}Z`);
    return Number.isFinite(t) ? t : null;
  }
  const t = Date.parse(iso);
  return Number.isFinite(t) ? t : null;
}

function metricsObjectOf(row: ProgressRow): Record<string, unknown> {
  const raw = row.metrics_json;
  if (raw && typeof raw === 'object') return raw as Record<string, unknown>;
  if (typeof raw === 'string' && raw.trim() !== '') {
    try {
      const parsed = JSON.parse(raw) as unknown;
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) return parsed as Record<string, unknown>;
    } catch {
      /* metrics خراب → خالی، بدون استثنا */
    }
  }
  return {};
}

function finiteOrNull(v: unknown): number | null {
  return typeof v === 'number' && Number.isFinite(v) ? v : null;
}

/** level_index از خود سنجه‌ها (archade_results ستون level ندارد): level_index صریح، sd_level یا nb_n_level. */
function levelIndexOf(metrics: Record<string, unknown>): number | null {
  for (const key of ['level_index', 'sd_level', 'nb_n_level']) {
    const v = finiteOrNull(metrics[key]);
    if (v !== null) return v;
  }
  return null;
}

function primaryValueOf(row: ProgressRow, key: string, metrics: Record<string, unknown>): number | null {
  if (key === 'score_raw') return finiteOrNull(row.score_raw);
  return finiteOrNull(metrics[key]);
}

function clampWeeks(weeks: number | undefined): number {
  const n = typeof weeks === 'number' && Number.isFinite(weeks) ? Math.floor(weeks) : DEFAULT_PROGRESS_WEEKS;
  return Math.min(MAX_PROGRESS_WEEKS, Math.max(1, n));
}

export function buildProgressReport(rows: ProgressRow[], opts: { weeks?: number; now?: string } = {}): ProgressReport {
  const weeks = clampWeeks(opts.weeks);
  const nowMs = tsOf(opts.now) ?? Date.now();

  // ترتیب صعودی زمانی — مبنای سری‌ها، streak و last/first.
  const ordered = (Array.isArray(rows) ? rows : [])
    .filter((r) => r && typeof r.game_slug === 'string')
    .map((r, i) => ({ r, i, ts: tsOf(r.created_at) ?? 0 }))
    .sort((a, b) => a.ts - b.ts || a.i - b.i)
    .map((x) => x.r);

  const totalAll = ordered.length;
  const lastRow = totalAll > 0 ? ordered[totalAll - 1] : null;
  const lastRunTs = lastRow ? tsOf(lastRow.created_at) : null;
  const gapDaysSinceLast = lastRunTs !== null ? Math.max(0, Math.floor((nowMs - lastRunTs) / DAY_MS)) : null;

  const windowStartMs = nowMs - weeks * 7 * DAY_MS;
  const inWindow = ordered.filter((r) => (tsOf(r.created_at) ?? 0) >= windowStartMs);

  const windowRuns = inWindow.length;
  const windowCompleted = inWindow.filter((r) => r.end_state === 'completed').length;
  const windowAbandoned = windowRuns - windowCompleted;
  const windowMinutes = Math.round(inWindow.reduce((sum, r) => sum + (finiteOrNull(r.duration_ms) ?? 0), 0) / 60_000);

  const totals: ProgressTotals = {
    runs: windowRuns,
    completed: windowCompleted,
    abandoned: windowAbandoned,
    abandoned_rate_pct: windowRuns > 0 ? Math.round((windowAbandoned * 100) / windowRuns) : 0,
    minutes_total: windowMinutes,
    first_run_at: inWindow.length > 0 ? inWindow[0].created_at : null,
    last_run_at: lastRow ? lastRow.created_at : null,
    gap_days_since_last: gapDaysSinceLast,
    runs_per_week_avg: windowRuns > 0 ? Math.round((windowRuns / weeks) * 10) / 10 : 0
  };

  // by_domain — پوشش کامل گروه‌های زنده (حتی صفر اجرا) + «میراث» برای اسلاگ‌های خارج از کاتالوگ.
  const domainAgg = new Map<string, { runs: number; ms: number; last_at: string | null; last_ts: number }>();
  for (const r of inWindow) {
    const g = SLUG_GROUP[r.game_slug] ?? LEGACY_GROUP;
    const cur = domainAgg.get(g) ?? { runs: 0, ms: 0, last_at: null, last_ts: Number.NEGATIVE_INFINITY };
    cur.runs += 1;
    cur.ms += finiteOrNull(r.duration_ms) ?? 0;
    const ts = tsOf(r.created_at) ?? 0;
    if (ts >= cur.last_ts) {
      cur.last_ts = ts;
      cur.last_at = r.created_at;
    }
    domainAgg.set(g, cur);
  }
  const domainKeys = [...LIVE_GROUP_ORDER, ...(domainAgg.has(LEGACY_GROUP) ? [LEGACY_GROUP] : [])];
  const by_domain: ProgressDomainEntry[] = domainKeys.map((group) => {
    const agg = domainAgg.get(group);
    return {
      group,
      runs: agg?.runs ?? 0,
      minutes_total: agg ? Math.round(agg.ms / 60_000) : 0,
      last_run_at: agg?.last_at ?? null
    };
  });

  // games[] — کل تاریخچه؛ سری صعودی؛ فقط بازی‌های با ≥۱ اجرا؛ مرتب بر last_played_at نزولی.
  const bySlug = new Map<string, ProgressRow[]>();
  for (const r of ordered) {
    const list = bySlug.get(r.game_slug) ?? [];
    list.push(r);
    bySlug.set(r.game_slug, list);
  }
  const games: ProgressGameEntry[] = [];
  for (const [slug, list] of bySlug) {
    const completed = list.filter((r) => r.end_state === 'completed').length;
    const last = list[list.length - 1];
    const lastTs = tsOf(last.created_at);
    const primary = primaryMetricOf(slug);
    const series: ProgressSeriesPoint[] = [];
    const primaryValues: number[] = [];
    for (const r of list) {
      const metrics = metricsObjectOf(r);
      series.push({
        at: r.created_at,
        duration_ms: finiteOrNull(r.duration_ms) ?? 0,
        end_state: r.end_state,
        score_raw: finiteOrNull(r.score_raw),
        level_index: levelIndexOf(metrics),
        metrics
      });
      /* سنجه اصلی فقط از اجرای کامل — رکورد رهاشده پایه/بهترین/آخرین را نمی‌سازد (ممیزی r10b) */
      if (r.end_state === 'completed') {
        const v = primaryValueOf(r, primary.key, metrics);
        if (v !== null) primaryValues.push(v);
      }
    }
    const valueLast = primaryValues.length > 0 ? primaryValues[primaryValues.length - 1] : null;
    const valueBest = primaryValues.length > 0 ? (primary.direction === 'lower' ? Math.min(...primaryValues) : Math.max(...primaryValues)) : null;
    games.push({
      slug,
      runs: list.length,
      completed,
      abandoned: list.length - completed,
      last_played_at: last.created_at,
      gap_days: lastTs !== null ? Math.max(0, Math.floor((nowMs - lastTs) / DAY_MS)) : null,
      series,
      primary: { key: primary.key, value_last: valueLast, value_best: valueBest, direction: primary.direction }
    });
  }
  games.sort((a, b) => (tsOf(b.last_played_at) ?? 0) - (tsOf(a.last_played_at) ?? 0));

  // پرچم‌ها — روی کل تاریخچه (پیام‌ها عیناً §۴).
  const flags: ProgressFlag[] = [];
  if (gapDaysSinceLast !== null && gapDaysSinceLast >= 14 && totalAll >= 3) {
    flags.push({ kind: 'long_gap', message_fa: PROGRESS_FLAG_MESSAGES_FA.long_gap });
  }
  if (totalAll >= 2 && ordered[totalAll - 1].end_state === 'abandoned' && ordered[totalAll - 2].end_state === 'abandoned') {
    flags.push({ kind: 'abandoned_streak', message_fa: PROGRESS_FLAG_MESSAGES_FA.abandoned_streak });
  }
  if (totalAll === 0) {
    flags.push({ kind: 'no_history', message_fa: PROGRESS_FLAG_MESSAGES_FA.no_history });
  }

  /* تحلیل بازی‌به‌بازی — از همان ردیف‌ها؛ خالص و بی‌اثر بر بقیهٔ گزارش (موج موتور تحلیل) */
  const analysis = buildGameAnalyses(ordered);

  return { weeks, totals, by_domain, games, flags, analysis, version: PROGRESS_VERSION };
}
