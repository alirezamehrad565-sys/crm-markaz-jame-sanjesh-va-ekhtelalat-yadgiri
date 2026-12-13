/*
  progress-lines.js — متن‌ساز خالص «گزارش پیشرفت» (موج ۱۹)
  مصرف‌کننده: views/progress-panel.js. آستانه‌های روند قرارداد §۵ موج ۱۹ هستند — تغییر نکنید.
  قرارداد حکم: 'up' همیشه «بهبود» است (در سنجه lower، کاهش عدد یعنی up) — جهت در خودِ تابع حل می‌شود.
  خالص: بدون DOM، بدون fetch، بدون ایمپورت rehacom (نام‌گذاری دامنه با پارامتر ctx می‌آید).
  الگوی گارد Node عین arcade-lines.js.
*/

import { fa, formatJalaliNumeric, tehranYmdOfIso } from './format.js';

export const TREND_THRESHOLDS = { relPct: 0.05, msAbs: 25, numericAbs: 0.5 };

export const METRIC_LABELS = {
  srt_median_ms: 'میانه زمان واکنش (RT)', vg_inhib_rate: 'نرخ مهار پاسخ نادرست', ssrt_ms: 'زمان ایست پاسخ (SSRT)',
  nb_accuracy: 'دقت ان‌بک', tr_wrong_taps: 'خطای لمس نادرست مسیر', pr_on_target_mean: 'میانه ماندن روی هدف', score_raw: 'امتیاز تمرین',
  pb_accuracy: 'دقت پیش‌گویی مسیر', tt_accuracy: 'دقت رساندن قطار', sd_level: 'سطح تمرین باشگاه'
};
const METRIC_UNIT_WORDS = { tr_wrong_taps: 'لمس', score_raw: 'امتیاز' };

/* نقشه عنوان فعالیت‌های نوع kind در دستور جلسه (طرح کارت توصیه‌گر — بند الف-۲-۲ سند توصیه‌گر) */
export const KIND_RECIPE_TITLES = {
  gonogo: 'برو / نرو', scan: 'جست‌وجوی توجه', stroop: 'تداخل رنگ-واژه (استروپ)', flanker: 'حذف مزاحم (فلانکر)',
  nback: 'حافظه کاری توالی (ان‌بک)', corsi: 'بلوک‌های مکان (کورسی)', span: 'فراخنای ارقام'
};

/* نوع واحد از پسوند کلید — قاعده بسته روی کلیدهای §۴ موج */
export function metricUnitOf(key) {
  const k = String(key ?? '');
  if (/_ms$/.test(k)) return 'ms';
  if (/_rate$/.test(k) || /(^|_)accuracy$/.test(k) || /_on_target_mean$/.test(k)) return 'pct';
  return 'count';
}

/* برچسب سنجه — کلید ناشناخته هرگز خام نشان داده نمی‌شود */
export function metricLabelFa(key) { return METRIC_LABELS[key] ?? 'سنجه جانبی'; }

const faInt = (n) => fa(Math.round(n));

/* رندر مقدار اصلی با واحد فارسی — جدول §۳ سند طراحی؛ مقدار نامعتبر → '—' */
export function formatPrimaryFa(key, value) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return '—';
  const unit = metricUnitOf(key);
  if (unit === 'ms') return `${faInt(value)} میلی‌ثانیه`;
  if (unit === 'pct') return `${faInt(value * 100)}٪`;
  const word = METRIC_UNIT_WORDS[key];
  if (key === 'tr_wrong_taps') return `${faInt(value)} لمس نادرست`;
  if (key === 'score_raw') return `امتیاز ${faInt(value)}`;
  if (key === 'sd_level') return `سطح ${faInt(value)}`;
  return word ? `${faInt(value)} ${word}` : `مقدار ${faInt(value)}`;
}

/* مقدار سنجه یک اجرا — فقط عدد متناهی معتبر؛ metrics می‌تواند شیء باشد.
   کلید score_raw (۴۰ تمرین باشگاه) در metrics نمی‌آید و از score_raw سطح ردیف
   (قرارداد progress.ts سرور) خوانده می‌شود. */
export function primaryValueOf(run, key) {
  if (key === 'score_raw') {
    const s = run?.score_raw;
    if (typeof s === 'number' && Number.isFinite(s)) return s;
  }
  const v = run?.metrics?.[key];
  return (typeof v === 'number' && Number.isFinite(v)) ? v : null;
}

function validRunsOf(series, key) {
  return (Array.isArray(series) ? series : [])
    .filter((r) => r?.end_state === 'completed' && primaryValueOf(r, key) !== null)
    .sort((a, b) => String(a.at).localeCompare(String(b.at)));
}

/* مقدار درون جمله/aria — درصد با ٪، میلی‌ثانیه با واحد فقط روی مقدار دوم، بقیه عدد تنها (§۲.۱) */
export function valueSpanFa(key, value, isLast = false) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return '—';
  const unit = metricUnitOf(key);
  if (unit === 'pct') return `${faInt(value * 100)}٪`;
  if (unit === 'ms') return isLast ? `${faInt(value)} میلی‌ثانیه` : faInt(value);
  return faInt(value);
}

/* حکم روند — خروجی {kind:'up'|'down'|'flat'|null, deltaFa}؛ <۲ نقطه معتبر → kind:null */
export function trendVerdict(series, primary) {
  const key = primary?.key;
  const runs = validRunsOf(series, key);
  if (runs.length < 2) return { kind: null, deltaFa: null };
  const first = primaryValueOf(runs[0], key);
  const last = primaryValueOf(runs[runs.length - 1], key);
  const diff = last - first;
  const unit = metricUnitOf(key);
  let significant;
  if (unit === 'ms') significant = Math.abs(diff) >= TREND_THRESHOLDS.msAbs;
  else if (unit === 'pct') significant = Math.abs(first) < 0.01
    ? Math.abs(diff) >= TREND_THRESHOLDS.relPct
    : Math.abs(diff) / Math.abs(first) >= TREND_THRESHOLDS.relPct;
  else significant = Math.abs(diff) >= TREND_THRESHOLDS.numericAbs;
  if (!significant) return { kind: 'flat', deltaFa: 'ثبات' };
  const improved = primary?.direction === 'lower' ? diff < 0 : diff > 0;
  return { kind: improved ? 'up' : 'down', deltaFa: deltaFaOf(key, diff) };
}

function deltaFaOf(key, diff) {
  const abs = Math.abs(diff);
  const unit = metricUnitOf(key);
  if (unit === 'ms') return `${faInt(abs)} میلی‌ثانیه`;
  if (unit === 'pct') return `${faInt(abs * 100)} واحد درصد`;
  const word = METRIC_UNIT_WORDS[key];
  return word ? `${faInt(abs)} ${word}` : faInt(abs);
}

/* حکم به‌صورت عبارت فارسی — برای چیپ و aria-label */
export function verdictFaOf(verdict) {
  if (!verdict?.kind || verdict.kind === 'flat') return 'ثبات';
  return `${verdict.kind === 'up' ? 'بهبود' : 'افت'} ${verdict.deltaFa}`;
}

/* نقاط نرمال ۰..۱۰۰ برای SVG — فقط اجرای کامل دارای مقدار؛ قدیمی‌ترین x=0؛ یکسان‌بودن → y=50 */
export function sparkPoints(series, primary) {
  const runs = validRunsOf(series, primary?.key);
  const values = runs.map((r) => primaryValueOf(r, primary.key));
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min;
  return runs.map((r, i) => ({
    x: runs.length === 1 ? 0 : Math.round((i / (runs.length - 1)) * 100),
    y: span === 0 ? 50 : Math.round(((values[i] - min) / span) * 100)
  }));
}

/* خط دوز — §۲.۲ سند طراحی؛ runs===0 → null */
export function doseLineFa(report) {
  const t = report?.totals;
  if (!t || !(t.runs > 0)) return null;
  const weeks = report.weeks ?? 12;
  const avgRaw = t.runs_per_week_avg ?? 0;
  const avgText = Number.isInteger(avgRaw) ? fa(avgRaw) : fa(avgRaw.toFixed(1).replace('.', '٫'));
  const head = t.minutes_total > 0
    ? `دوز: ${fa(t.minutes_total)} دقیقه تمرین در ${fa(weeks)} هفته اخیر`
    : `دوز: ${fa(t.runs)} اجرا در ${fa(weeks)} هفته اخیر`;
  const last = t.last_run_at ? formatJalaliNumeric(tehranYmdOfIso(t.last_run_at)) : '—';
  return `${head}؛ میانگین ${avgText} اجرا در هفته؛ آخرین اجرا ${last}`; /* گیت ۶۳ hallmark */
}

/* اندازه نسبی دلتا برای مرتب‌سازی جمله‌ها (فقط ترتیب؛ نمایش داده نمی‌شود) */
function relDeltaOf(key, first, last) {
  const unit = metricUnitOf(key);
  const floor = unit === 'pct' ? 0.01 : 1;
  return Math.abs(last - first) / Math.max(Math.abs(first), floor);
}

/* جمله‌های روند — §۲.۱ و §۴ سند طراحی؛ خروجی حداکثر ۳ جمله.
   ctx.scopeTitleOf(game) → نام دامنه جمله (گروه یا عنوان بازی) — پیش‌فرض عنوان بازی.
   ctx.gameTitleOf(slug) / ctx.slugGroupOf(slug) / ctx.groupTitleOf(gid) → نام‌گذاری گروهی:
   اگر در یک گروه فقط یک بازی روند دارد، عنوان گروه می‌آید؛ وگرنه عنوان بازی. */
export function progressSummaryFa(report, ctx = {}) {
  const totals = report?.totals ?? {};
  if (!(totals.runs > 0)) {
    return ['هنوز نتیجه‌ای ثبت نشده است؛ اولین جلسه را از «حالت جلسه» اجرا کنید.'];
  }
  const games = Array.isArray(report?.games) ? report.games : [];
  const completedTotal = totals.completed ?? games.reduce((s, g) => s + (g?.completed ?? 0), 0);
  const rows = [];
  let anyTwoValid = false;
  for (const game of games) {
    const key = game?.primary?.key;
    if (!key) continue;
    const runs = validRunsOf(game?.series, key);
    if (runs.length >= 2) anyTwoValid = true;
    const verdict = trendVerdict(game?.series, game?.primary);
    if (verdict.kind !== 'up' && verdict.kind !== 'down') continue;
    const first = primaryValueOf(runs[0], key);
    const last = primaryValueOf(runs[runs.length - 1], key);
    rows.push({ game, key, count: runs.length, verdict, first, last, rel: relDeltaOf(key, first, last) });
  }
  if (!(completedTotal > 0)) {
    return [`تمام ${fa(totals.runs)} اجرای ثبت‌شده ناتمام مانده‌اند؛ ستون «وضعیت» جزئیات هر اجرا را نشان می‌دهد.`];
  }
  if (!anyTwoValid) {
    return ['تنها یک اجرا ثبت شده است؛ پس از دومین اجرا، روند اینجا نشان داده می‌شود.'];
  }
  const groupCount = new Map();
  for (const row of rows) {
    row.group = ctx.slugGroupOf ? ctx.slugGroupOf(row.game?.slug) : null;
    if (row.group) groupCount.set(row.group, (groupCount.get(row.group) ?? 0) + 1);
  }
  const scopeOf = (row) => {
    if (ctx.scopeTitleOf) return ctx.scopeTitleOf(row.game);
    if (row.group && ctx.groupTitleOf && groupCount.get(row.group) === 1) return ctx.groupTitleOf(row.group);
    return ctx.gameTitleOf ? ctx.gameTitleOf(row.game?.slug) : String(row.game?.slug ?? '—');
  };
  const sentenceOf = (row) => {
    const dir = row.game?.primary?.direction === 'lower' ? 'lower' : 'higher';
    const improved = row.verdict.kind === 'up';
    const label = metricLabelFa(row.key);
    const a = valueSpanFa(row.key, row.first, false);
    const b = valueSpanFa(row.key, row.last, true);
    const body = dir === 'higher'
      ? (improved
        ? `روند بهبود دیده می‌شود: ${label} از ${a} به ${b} رسیده است.`
        : `افت دیده می‌شود: ${label} از ${a} به ${b} رسیده است.`)
      : (improved
        ? `روند بهبود دیده می‌شود: ${label} از ${a} به ${b} کاهش یافته است.`
        : `افت دیده می‌شود: ${label} از ${a} به ${b} افزایش یافته است.`);
    const suffix = row.count === 2 ? ' (بر پایه دو اجرا)' : '';
    return `در ${scopeOf(row)} ${body}${suffix}`;
  };
  const ups = rows.filter((r) => r.verdict.kind === 'up').sort((a, b) => b.rel - a.rel);
  const downs = rows.filter((r) => r.verdict.kind === 'down').sort((a, b) => b.rel - a.rel);
  const sentences = [...ups, ...downs].slice(0, 3).map(sentenceOf);
  if (sentences.length === 0) {
    return ['تغییر معناداری در سنجه‌های این بازه دیده نمی‌شود.'];
  }
  return sentences;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { TREND_THRESHOLDS, METRIC_LABELS, KIND_RECIPE_TITLES, metricUnitOf, metricLabelFa,
    formatPrimaryFa, primaryValueOf, valueSpanFa, trendVerdict, verdictFaOf, sparkPoints,
    doseLineFa, progressSummaryFa };
}
