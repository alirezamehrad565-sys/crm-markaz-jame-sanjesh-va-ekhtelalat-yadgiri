/* موتور تحلیل بازی‌به‌بازی — هستهٔ مشترک (موج «توسعهٔ موتور تحلیل»)
 *
 * قراردادهای حاکم:
 *  · تحلیل فقط توصیفی است — هیچ حکم بالینی تازه‌ای ساخته نمی‌شود؛ تفسیر با درمانگر است
 *    (اصل سراسری «تشخیص نهایی با درمانگر»، عین توصیه‌گر و موتور جلسه).
 *  · آستانه‌های به‌کاررفته فقط «آستانه‌های پروتکل خود بازی» یا مقایسهٔ نسبیِ خودِ کودک‌اند،
 *    نه معیار رشد/ناهنجاری — هم‌راستا با «بدون آستانهٔ بالینی» در گزارش W6.
 *  · ورودی ساختاریِ حداقلی است تا ProgressRow (progress.ts) و ArcadeResultRow (types.ts)
 *    هر دو بی‌تبدیل پذیرفته شوند — صفر وابستگی به ماژول‌های دیگر.
 *  · خروجی فقط-افزودنی روی گزارش پیشرفت (کلید analysis) — هیچ کلید موجودی تغییر نمی‌کند.
 */

export const GAME_ANALYSIS_VERSION = '1.1.0';

export type AnalysisSignalKind = 'positive' | 'watch' | 'alert' | 'info';

export interface AnalysisSignal {
  kind: AnalysisSignalKind;
  label_fa: string;
  detail_fa: string;
}

/* موج «نتایج برای درمانگر به‌شدت ساده» — وضعیت تک‌واژه‌ای و سرخطِ یک‌جمله‌ای بی‌اصطلاح.
 *  · status_kind: پایهٔ چیپ رنگی چهارحالته؛ همیشه هم‌معنا با headline_fa است.
 *  · headline_fa: یک جملهٔ فارسی ساده (بدون d′ و CV و میلی‌ثانیه و آستانه) — یکی مهم‌ترین
 *    مشاهدهٔ تحلیل‌گر؛ بقیهٔ جزئیات در lines_fa/signals برای مصرف‌کنندهٔ پیشرفته می‌ماند.
 */
export type AnalysisStatus = 'good' | 'watch' | 'steady' | 'nodata';

export const STATUS_LABELS: Record<AnalysisStatus, string> = {
  good: 'روند خوب',
  watch: 'جای دیده‌بانی',
  steady: 'پایدار',
  nodata: 'دادهٔ کم'
};

/** وضعیت پیش‌فرض از روی سیگنال‌ها — تحلیل‌گرها می‌توانند صریح‌تر هم‌راستا با سرخط بدهند. */
export function statusKindOf(completedCount: number, signals: AnalysisSignal[]): AnalysisStatus {
  if (!(completedCount > 0)) return 'nodata';
  if (signals.some((s) => s.kind === 'alert' || s.kind === 'watch')) return 'watch';
  if (signals.some((s) => s.kind === 'positive')) return 'good';
  return 'steady';
}

export interface GameAnalysis {
  slug: string;
  engine_version: string;
  runs: number;
  completed: number;
  abandoned: number;
  /** ردیف‌ای با دادهٔ درون‌جلسه (دور-به-دور/خانه-به-خانه) در تاریخچه دیده شده است؟ */
  has_detail: boolean;
  summary_fa: string;
  lines_fa: string[];
  signals: AnalysisSignal[];
  status_kind: AnalysisStatus;
  status_fa: string;
  headline_fa: string;
}

/** ردیف حداقلی — ProgressRow و ArcadeResultRow هر دو این شکل را دارند. */
export interface AnalysisInputRow {
  game_slug: string;
  end_state: 'completed' | 'abandoned';
  score_raw: number | null;
  duration_ms: number | null;
  metrics_json: string | object | null;
  created_at: string;
}

type MetricsObj = Record<string, unknown>;

export interface AnalyzerCtx {
  /** کل تاریخچهٔ اسلاگ، صعودی زمانی */
  rows: AnalysisInputRow[];
  /** فقط اجراهای کامل، صعودی زمانی */
  completed: AnalysisInputRow[];
  /** سنجه‌های هر اجرای کامل، هم‌تراز با completed */
  metrics: MetricsObj[];
}

export interface AnalyzerOut {
  summary_fa: string;
  lines_fa: string[];
  signals: AnalysisSignal[];
  has_detail: boolean;
  /** سرخط سادهٔ یک‌جمله‌ای — اگر تحلیل‌گر نداد، تهی می‌ماند و پنل خط را نشان نمی‌دهد. */
  headline_fa?: string;
  /** وضعیت هم‌معنا با سرخط — اگر نداد از سیگنال‌ها مشتق می‌شود. */
  status_kind?: AnalysisStatus;
}

/** جملهٔ روند ساده از سه شاخهٔ آماده — صفرِ هر شاخه یعنی آن شاخه جمله ندارد. */
export function trendHeadlineFa(
  kind: 'up' | 'down' | 'flat' | null,
  fa: { up?: string; down?: string; flat?: string }
): string {
  if (kind === 'up') return fa.up ?? '';
  if (kind === 'down') return fa.down ?? '';
  if (kind === 'flat') return fa.flat ?? '';
  return '';
}

/** سرخط حالت بی‌داده/یک‌اجرا — دو پایانی مشترک همهٔ بازی‌ها. */
export const HEADLINE_NO_DATA = 'اجرای کامل ثبت نشده است';
export const HEADLINE_BASELINE = 'پایه‌اش ساخته می‌شود';

export type Analyzer = (ctx: AnalyzerCtx) => AnalyzerOut;

/* ─── کمکی‌های عددی ─── */

export function numOrNull(v: unknown): number | null {
  return typeof v === 'number' && Number.isFinite(v) ? v : null;
}

export function meanOf(xs: number[]): number | null {
  if (xs.length === 0) return null;
  return xs.reduce((a, b) => a + b, 0) / xs.length;
}

export function medianOf(xs: number[]): number | null {
  if (xs.length === 0) return null;
  const s = xs.slice().sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 === 1 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

/** انحراف معیار جامعه‌ای — برای توصیف پراکندگی */
export function sdOf(xs: number[]): number | null {
  if (xs.length < 2) return null;
  const m = meanOf(xs)!;
  const v = xs.reduce((a, b) => a + (b - m) * (b - m), 0) / xs.length;
  return Math.sqrt(v);
}

/** ضریب تغییرات — مقیاس‌آزاد؛ پایهٔ جمله‌های «پراکندگی» */
export function cvOf(xs: number[]): number | null {
  const m = meanOf(xs);
  const sd = sdOf(xs);
  if (m === null || sd === null || m === 0) return null;
  return sd / Math.abs(m);
}

/* ─── ارقام فارسی و واحدها ─── */

const FA_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];

export function faNum(input: number | string): string {
  return String(input).replace(/[0-9]/g, (d) => FA_DIGITS[Number(d)]).replace('.', '٫');
}

export const U_MS = (v: number): string => `${faNum(Math.round(v))} میلی‌ثانیه`;
export const U_PCT = (v: number): string => `${faNum(Math.round(v))}٪`;
export const U_RATE01 = (v: number): string => `${faNum(Math.round(v * 100))}٪`;
export const U_COUNT = (v: number): string => faNum(Math.round(v));
export const U_LEVEL = (v: number): string => `سطح ${faNum(Math.round(v))}`;

/* ─── استخراج سری‌ها ─── */

export function metricsObjectOf(row: AnalysisInputRow): MetricsObj {
  const raw = row.metrics_json;
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) return raw as MetricsObj;
  if (typeof raw === 'string' && raw.trim() !== '') {
    try {
      const parsed = JSON.parse(raw) as unknown;
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) return parsed as MetricsObj;
    } catch {
      return {};
    }
  }
  return {};
}

export function completedOf(rows: AnalysisInputRow[]): AnalysisInputRow[] {
  return rows.filter((r) => r.end_state === 'completed');
}

/** مقدارهای عددی متناهی یک سنجه از اجراهای کامل — صعودی زمانی */
export function metricValues(metrics: MetricsObj[], key: string): number[] {
  const out: number[] = [];
  for (const m of metrics) {
    const v = numOrNull(m[key]);
    if (v !== null) out.push(v);
  }
  return out;
}

export function scoreValues(rows: AnalysisInputRow[]): number[] {
  const out: number[] = [];
  for (const r of completedOf(rows)) {
    const v = numOrNull(r.score_raw);
    if (v !== null) out.push(v);
  }
  return out;
}

/* ─── جمله‌سازهای مشترک ─── */

/** «از X به Y در N جلسه» — کمتر از دو مقدار → تهی */
export function trendPhraseFa(vals: number[], unit: (v: number) => string): string | null {
  if (vals.length < 2) return null;
  return `از ${unit(vals[0])} به ${unit(vals[vals.length - 1])} در ${faNum(vals.length)} جلسه`;
}

/** آستانه‌های همسانی — هم‌تراز با TREND_THRESHOLDS پنل پیشرفت (ms ۲۵ / نرخ ۰٫۰۵ / شمار ۰٫۵ / پله ۰) */
export const TREND_EPS: Record<string, number> = {
  ms: 25,
  rate01: 0.05,
  pct: 5,
  count: 0.5,
  level: 0
};

export function trendKindOf(
  vals: number[],
  direction: 'lower' | 'higher',
  eps: number
): 'up' | 'down' | 'flat' | null {
  if (vals.length < 2) return null;
  const first = vals[0];
  const last = vals[vals.length - 1];
  const d = last - first;
  if (Math.abs(d) <= eps) return 'flat';
  const improved = direction === 'lower' ? d < 0 : d > 0;
  return improved ? 'up' : 'down';
}

/** چیپ روند — توصیفی؛ «بهتر» یعنی نسبت به روند خودِ کودک، نه معیار بیرونی */
export function trendSignalOf(vals: number[], direction: 'lower' | 'higher', eps: number): AnalysisSignal | null {
  const kind = trendKindOf(vals, direction, eps);
  if (kind === null) return null;
  if (kind === 'up') return { kind: 'positive', label_fa: 'روند بهتر', detail_fa: 'آخرین اجرا نسبت به نخستین اجرای کامل، در جهت بهتر است' };
  if (kind === 'down') return { kind: 'watch', label_fa: 'روند افت', detail_fa: 'آخرین اجرا نسبت به نخستین اجرای کامل، در جهت معکوس است — برای مرور با درمانگر' };
  return { kind: 'info', label_fa: 'روند همسان', detail_fa: 'تغییر اجرای نخست تا آخر در بازهٔ همسانی است' };
}

/** استیضاح پراکندگی بین‌جلسه‌ای با CV — ≥۳ اجرا */
export function stabilitySignalOf(vals: number[]): AnalysisSignal | null {
  if (vals.length < 3) return null;
  const cv = cvOf(vals);
  if (cv === null) return null;
  if (cv < 0.15) return { kind: 'positive', label_fa: 'یکدستی خوب', detail_fa: `پراکندگی بین جلسه‌ها کم است (CV ${faNum(Math.round(cv * 100) / 100)})` };
  if (cv >= 0.3) return { kind: 'watch', label_fa: 'پراکندگی زیاد', detail_fa: `پراکندگی بین جلسه‌ها زیاد است (CV ${faNum(Math.round(cv * 100) / 100)}) — الگوی اجرا ناهمگون` };
  return null;
}

/** افت/تندش درون‌جلسه برای سنجه‌های زمانی (بزرگ‌تر = بدتر) — نیمهٔ دوم نسبت به نیمهٔ نخست */
export function driftRtFa(
  firstHalf: number,
  secondHalf: number,
  unit: (v: number) => string
): { line_fa: string; signal: AnalysisSignal } | null {
  if (!(firstHalf > 0) || !(secondHalf > 0)) return null;
  const ratio = secondHalf / firstHalf;
  const pct = Math.round((ratio - 1) * 100);
  if (ratio > 1.1) {
    return {
      line_fa: `در ادامهٔ اجرا کندتر می‌شود: نیمهٔ دوم ${unit(secondHalf)} در برابر ${unit(firstHalf)} (+${faNum(pct)}٪)`,
      signal: { kind: 'watch', label_fa: 'پایش خستگی درون‌جلسه', detail_fa: 'زمان پاسخ در نیمهٔ دوم بیش از ده درصد کندتر است' }
    };
  }
  if (ratio < 0.9) {
    return {
      line_fa: `در ادامهٔ اجرا تندتر می‌شود: نیمهٔ دوم ${unit(secondHalf)} در برابر ${unit(firstHalf)}`,
      signal: { kind: 'info', label_fa: 'گرم‌شدن تدریجی', detail_fa: 'زمان پاسخ در نیمهٔ دوم کوتاه‌تر است — الگوی گرم‌شدن' }
    };
  }
  return {
    line_fa: `تمرکز تا پایان اجرا همسان ماند (${unit(firstHalf)} → ${unit(secondHalf)})`,
    signal: { kind: 'positive', label_fa: 'ثبات درون‌جلسه', detail_fa: 'اختلاف دو نیمهٔ اجرا در بازهٔ همسانی است' }
  };
}

/* ─── d′ (کشف سیگنال) — تصحیح لگ-خطی + تقریب پروبیت آکلام ─── */

/** وارون تابع توزیع نرمال تجمعی برای p در (۰,۱) — تقریب آکلام؛ صرفاً برای d′ توصیفی. */
export function probitOf(p: number): number | null {
  if (!Number.isFinite(p) || p <= 0 || p >= 1) return null;
  const a = [-3.969683028665376e1, 2.209460984245205e2, -2.759285104469687e2, 1.38357751867269e2, -3.066479806614716e1, 2.506628277459239];
  const b = [-5.447609879822406e1, 1.615858368580409e2, -1.556989798598866e2, 6.680131188771972e1, -1.328068155288572e1];
  const c = [-7.784894002430293e-3, -3.223964580411365e-1, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783];
  const d = [7.784695709041462e-3, 3.224671290700398e-1, 2.445134137142996, 3.754408661907416];
  const pl = 0.02425;
  let q: number;
  let r: number;
  if (p < pl) {
    q = Math.sqrt(-2 * Math.log(p));
    return (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) /
      ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
  }
  if (p <= 1 - pl) {
    q = p - 0.5;
    r = q * q;
    return (((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q /
      (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1);
  }
  q = Math.sqrt(-2 * Math.log(1 - p));
  return -(((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) /
    ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
}

/** d′ با تصحیح لگ-خطی (H+۰٫۵ و F+۰٫۵) — ورودی نامعتبر → تهی؛ هیچ حکمی در خروجی نیست. */
export function dPrimeOf(hits: number, misses: number, falseAlarms: number, correctRejections: number): number | null {
  const denomHit = hits + misses;
  const denomFa = falseAlarms + correctRejections;
  if (!Number.isFinite(denomHit) || !Number.isFinite(denomFa) || denomHit < 0 || denomFa < 0) return null;
  const H = (hits + 0.5) / (denomHit + 1);
  const F = (falseAlarms + 0.5) / (denomFa + 1);
  const zh = probitOf(H);
  const zf = probitOf(F);
  if (zh === null || zf === null) return null;
  return Math.round((zh - zf) * 100) / 100;
}

/** ردیف‌های درون‌جلسهٔ تازه‌ترین اجرای کامل حامل کلید — آرایهٔ آبجکت یا خالی */
export function latestDetailOf(metrics: MetricsObj[], key: string): MetricsObj[] {
  for (let i = metrics.length - 1; i >= 0; i--) {
    const v = metrics[i][key];
    if (Array.isArray(v)) return v.filter((x) => x && typeof x === 'object' && !Array.isArray(x)) as MetricsObj[];
  }
  return [];
}

/* ─── تحلیلگر عمومی و باشگاه ذهن ─── */

function runsLineFa(completed: AnalysisInputRow[], total: number): string {
  const abandoned = total - completed.length;
  const parts = [`${faNum(total)} اجرا`, `${faNum(completed.length)} کامل`];
  if (abandoned > 0) parts.push(`${faNum(abandoned)} ناتمام`);
  return parts.join(' · ');
}

function summaryWithTrendFa(ctx: AnalyzerCtx, phrase: string | null, metricLabel: string): string {
  const base = runsLineFa(ctx.completed, ctx.rows.length);
  return phrase ? `${base} — ${metricLabel} ${phrase}` : `${base} — ${metricLabel} هنوز در دو جلسه نیست`;
}

/** تحلیلگر عمومی اسلاگ ناشناخته/میراث — فقط امتیاز خام */
export const genericAnalyzer: Analyzer = (ctx) => {
  const vals = scoreValues(ctx.rows);
  const phrase = trendPhraseFa(vals, U_COUNT);
  const signals: AnalysisSignal[] = [];
  const sig = trendSignalOf(vals, 'higher', TREND_EPS.count);
  if (sig) signals.push(sig);
  const kind = trendKindOf(vals, 'higher', TREND_EPS.count);
  return {
    summary_fa: summaryWithTrendFa(ctx, phrase, 'امتیاز خام'),
    lines_fa: [
      phrase ? `امتیاز خام ${phrase}` : `امتیاز خام: آخرین اجرای کامل ${vals.length > 0 ? U_COUNT(vals[vals.length - 1]) : 'ثبت‌نشده'}`
    ],
    signals,
    has_detail: false,
    headline_fa: simpleOutFa(ctx, kind, { up: 'امتیازش بهتر شده است', down: 'امتیازش افت کرده است', flat: 'امتیازش پایدار است' }),
    status_kind: statusOfSimple(ctx, kind)
  };
};

/* سازندهٔ سرخط/وضعیت مشترک تحلیلگرها — قاعدهٔ واحد: بی‌اجرای کامل → nodata؛
 * مشاهدهٔ پایش‌خور (watchHead) اولویت دارد → watch؛ روند بهتر → good؛ روند افت → watch؛
 * همسان/تک‌اجرا → steady/nodata با جملهٔ پایه. */
export function simpleOutFa(
  ctx: AnalyzerCtx,
  kind: 'up' | 'down' | 'flat' | null,
  fa: { up?: string; down?: string; flat?: string },
  watchHead: string | null = null
): string {
  if (ctx.completed.length === 0) return HEADLINE_NO_DATA;
  if (watchHead !== null && watchHead !== '') return watchHead;
  const th = trendHeadlineFa(kind, fa);
  if (th !== '') return th;
  return HEADLINE_BASELINE;
}

export function statusOfSimple(
  ctx: AnalyzerCtx,
  kind: 'up' | 'down' | 'flat' | null,
  watchHead: string | null = null
): AnalysisStatus {
  if (ctx.completed.length === 0) return 'nodata';
  if (watchHead !== null && watchHead !== '') return 'watch';
  if (kind === 'up') return 'good';
  if (kind === 'down') return 'watch';
  return ctx.completed.length === 1 ? 'nodata' : 'steady';
}

/** تحلیلگر مشترک ۴۰ تمرین باشگاه ذهن (sd-*) — سطح و بافت آرام */
export const sdGenericAnalyzer: Analyzer = (ctx) => {
  const levelVals = metricValues(ctx.metrics, 'sd_level');
  const relaxedRow = ctx.metrics[ctx.metrics.length - 1];
  const signals: AnalysisSignal[] = [];
  const lines: string[] = [];
  const levelPhrase = trendPhraseFa(levelVals, U_LEVEL);
  if (levelPhrase) lines.push(`سطح تمرین ${levelPhrase}`);
  else if (levelVals.length > 0) lines.push(`سطح تمرین: ${U_LEVEL(levelVals[levelVals.length - 1])}`);
  /* پلهٔ پایدار = رایج‌ترین سطح در اجراهای کامل (هم‌معنای stableLevel گزارش W6) */
  if (levelVals.length >= 2) {
    const counts = new Map<number, number>();
    for (const v of levelVals) counts.set(v, (counts.get(v) ?? 0) + 1);
    let plateau: number | null = null;
    for (const [v, n] of counts) if (n >= 2 && (plateau === null || v > plateau)) plateau = v;
    if (plateau !== null) {
      lines.push(`پلهٔ ${U_LEVEL(plateau)} تکرارشده است — جای تثبیت فعلی`);
      signals.push({ kind: 'info', label_fa: 'پلهٔ پایدار', detail_fa: `سطح ${faNum(plateau)} در بیش از یک اجرا تکرار شده است` });
    }
  }
  if (relaxedRow && relaxedRow.sd_relaxed === true) {
    lines.push('آخرین اجرا با پنجرهٔ آرام (×۱٫۴ زمان) انجام شده است');
    signals.push({ kind: 'info', label_fa: 'پنجرهٔ آرام', detail_fa: 'شرط تفسیر زمان در این اجرا ×۱٫۴ بوده است' });
  }
  const sig = trendSignalOf(levelVals, 'higher', TREND_EPS.level);
  if (sig) signals.push(sig);
  const kind = trendKindOf(levelVals, 'higher', TREND_EPS.level);
  return {
    summary_fa: summaryWithTrendFa(ctx, levelPhrase, 'سطح'),
    lines_fa: lines.length > 0 ? lines : ['اجرای باشگاه ذهن ثبت شده است — سنجهٔ سطح در دو اجرا نیست'],
    signals,
    has_detail: false,
    headline_fa: simpleOutFa(ctx, kind, { up: 'سطح تمرین‌هایش بالاتر رفته است', down: 'سطحش پایین‌تر آمده است', flat: 'سطحش پایدار است' }),
    status_kind: statusOfSimple(ctx, kind)
  };
}

/* ─── رجیستری و مدخل اصلی ─── */

function emptyAnalyzerOut(): AnalyzerOut {
  return { summary_fa: '', lines_fa: [], signals: [], has_detail: false };
}

export function analyzerOf(slug: string): Analyzer {
  return ANALYZERS[slug] ?? (slug.startsWith('sd-') ? sdGenericAnalyzer : genericAnalyzer);
}

export function analyzeGameOf(slug: string, rows: AnalysisInputRow[]): GameAnalysis | null {
  if (!Array.isArray(rows) || rows.length === 0) return null;
  const asc = rows
    .filter((r) => r && typeof r.game_slug === 'string')
    .slice()
    .sort((a, b) => String(a.created_at ?? '').localeCompare(String(b.created_at ?? '')));
  if (asc.length === 0) return null;
  const completed = completedOf(asc);
  const metrics = completed.map((r) => metricsObjectOf(r));
  let out: AnalyzerOut;
  try {
    out = analyzerOf(slug)({ rows: asc, completed, metrics }) ?? emptyAnalyzerOut();
  } catch {
    out = emptyAnalyzerOut();
  }
  const headline = typeof out.headline_fa === 'string' ? out.headline_fa.trim() : '';
  const status = out.status_kind ?? (headline !== ''
    ? (completed.length === 0 ? 'nodata' : statusKindOf(completed.length, out.signals))
    : 'steady');
  return {
    slug,
    engine_version: GAME_ANALYSIS_VERSION,
    runs: asc.length,
    completed: completed.length,
    abandoned: asc.length - completed.length,
    has_detail: out.has_detail === true,
    summary_fa: out.summary_fa !== '' ? out.summary_fa : runsLineFa(completed, asc.length),
    lines_fa: Array.isArray(out.lines_fa) ? out.lines_fa : [],
    signals: Array.isArray(out.signals) ? out.signals : [],
    status_kind: status,
    status_fa: STATUS_LABELS[status],
    headline_fa: headline
  };
}

/** تحلیل همهٔ بازی‌های تاریخچه — تازه‌ترین فعالیت اول (هم‌ترتیب بازی‌های گزارش پیشرفت) */
export function buildGameAnalyses(rows: AnalysisInputRow[]): GameAnalysis[] {
  const bySlug = new Map<string, { rows: AnalysisInputRow[]; last: string }>();
  for (const r of Array.isArray(rows) ? rows : []) {
    if (!r || typeof r.game_slug !== 'string' || r.game_slug === '') continue;
    const rec = bySlug.get(r.game_slug) ?? { rows: [], last: '' };
    rec.rows.push(r);
    if (String(r.created_at ?? '') > rec.last) rec.last = String(r.created_at ?? '');
    bySlug.set(r.game_slug, rec);
  }
  const out: GameAnalysis[] = [];
  for (const [slug, rec] of bySlug) {
    const a = analyzeGameOf(slug, rec.rows);
    if (a) out.push(a);
  }
  return out.sort((x, y) => {
    const lx = bySlug.get(x.slug)?.last ?? '';
    const ly = bySlug.get(y.slug)?.last ?? '';
    return ly.localeCompare(lx) || x.slug.localeCompare(y.slug);
  });
}

/** جدول تحلیلگرها — پر شدن در ماژول‌های خانواده‌ها (attention/cognition/flow) */
export const ANALYZERS: Record<string, Analyzer> = {};
