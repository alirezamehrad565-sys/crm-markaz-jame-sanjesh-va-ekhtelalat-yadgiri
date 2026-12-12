/* تحلیلگرهای خانوادهٔ توجه — چراغ واکنش، نگهبان توجه، جدول شولته، شولته چرخان
 * همه توصیفی؛ آستانه‌ها فقط آستانهٔ پروتکل خود بازی (pass بازی) یا مقایسهٔ نسبی خودِ کودک.
 * دادهٔ درون‌جلسه از موج «توسعهٔ موتور تحلیل»: srt_rounds / vg_rounds / st_detail / rs_detail.
 */
import {
  type Analyzer,
  type AnalysisSignal,
  type AnalyzerCtx,
  ANALYZERS,
  U_MS,
  U_RATE01,
  U_COUNT,
  TREND_EPS,
  cvOf,
  metricValues,
  trendPhraseFa,
  trendSignalOf,
  trendKindOf,
  stabilitySignalOf,
  driftRtFa,
  simpleOutFa,
  statusOfSimple,
  dPrimeOf,
  latestDetailOf,
  meanOf,
  medianOf,
  faNum,
  numOrNull
} from './analyzer-core';

/* ─── چراغ واکنش (alertness-fa) ─── */

function splitTwo<T>(xs: T[]): { first: T[]; second: T[] } | null {
  if (xs.length < 4) return null;
  const mid = Math.floor(xs.length / 2);
  return { first: xs.slice(0, mid), second: xs.slice(mid) };
}

export const alertnessAnalyzer: Analyzer = (ctx) => {
  const lines: string[] = [];
  const signals: AnalysisSignal[] = [];
  let hasDetail = false;
  /* سرخط ساده — اولویت: پایش‌ها > روند > پایه (موج «به‌شدت ساده») */
  let watchHead: string | null = null;

  const medians = metricValues(ctx.metrics, 'srt_median_ms');
  const phrase = trendPhraseFa(medians, U_MS);
  if (phrase) lines.push(`میانهٔ زمان واکنش ${phrase}`);
  else if (medians.length > 0) lines.push(`میانهٔ زمان واکنش آخرین اجرا: ${U_MS(medians[medians.length - 1])}`);
  const sig = trendSignalOf(medians, 'lower', TREND_EPS.ms);
  if (sig) signals.push(sig);
  const stab = stabilitySignalOf(medians);
  if (stab) signals.push(stab);

  /* حذفی‌ها — آستانهٔ پروتکل خود بازی: پاس با حذفی ≤۲۰٪ */
  const omRates = metricValues(ctx.metrics, 'srt_omission_rate');
  const omMean = meanOf(omRates);
  if (omMean !== null) {
    lines.push(`میانگین حذفی‌ها ${U_RATE01(omMean)} از فرصت‌ها (آستانهٔ پاس بازی ۲۰٪)`);
    if (omMean > 0.2) {
      watchHead = watchHead ?? 'گاهی چراغ‌ها را از دست می‌دهد';
      signals.push({ kind: 'watch', label_fa: 'پایش حذفی‌ها', detail_fa: 'حذفی‌ها بالاتر از آستانهٔ پاس خود بازی است — فرصت‌های از دست‌رفتهٔ چراغ' });
    }
  }

  /* فاصلهٔ تندترین تا میانه در آخرین اجرا — ناهمگونی واکنش‌ها */
  const lastM = ctx.metrics[ctx.metrics.length - 1];
  const lastMedian = lastM ? numOrNull(lastM.srt_median_ms) : null;
  const lastFastest = lastM ? numOrNull(lastM.srt_fastest_ms) : null;
  if (lastMedian !== null && lastFastest !== null && lastMedian > 0) {
    const gap = (lastMedian - lastFastest) / lastMedian;
    if (gap > 0.5) {
      watchHead = watchHead ?? 'سرعت واکنش‌هایش یکدست نیست';
      lines.push(`فاصلهٔ تندترین واکنش (${U_MS(lastFastest)}) تا میانه (${U_MS(lastMedian)}) زیاد است`);
      signals.push({ kind: 'watch', label_fa: 'واکنش‌های ناهمگون', detail_fa: 'اختلاف تندترین و میانهٔ واکنش بیش از نصف میانه است' });
    }
  }

  /* دادهٔ دور-به-دور — افت/تندش درون‌جلسه */
  const rounds = latestDetailOf(ctx.metrics, 'srt_rounds');
  const roundMedians: number[] = [];
  for (const r of rounds) {
    const v = numOrNull(r.median_ms);
    if (v !== null) roundMedians.push(v);
  }
  if (roundMedians.length >= 2) {
    hasDetail = true;
    const halves = splitTwo(roundMedians);
    if (halves) {
      const f = medianOf(halves.first);
      const s = medianOf(halves.second);
      if (f !== null && s !== null) {
        const d = driftRtFa(f, s, U_MS);
        if (d) {
          if (d.signal.kind === 'watch') watchHead = watchHead ?? 'در ادامهٔ جلسه کندتر می‌شود';
          lines.push(d.line_fa);
          signals.push(d.signal);
        }
      }
    }
  }

  const tk = trendKindOf(medians, 'lower', TREND_EPS.ms);
  return {
    summary_fa: phrase ? `${runsBase(ctx)} — میانهٔ واکنش ${phrase}` : runsBase(ctx),
    lines_fa: lines,
    signals,
    has_detail: hasDetail,
    headline_fa: simpleOutFa(ctx, tk, {
      up: 'سرعت پاسخ بهتر شده است',
      down: 'سرعت پاسخ کندتر شده است',
      flat: 'سرعت پاسخ پایدار است'
    }, watchHead),
    status_kind: statusOfSimple(ctx, tk, watchHead)
  };
};

function runsBase(ctx: AnalyzerCtx): string {
  const abandoned = ctx.rows.length - ctx.completed.length;
  const parts = [`${faNum(ctx.rows.length)} اجرا`, `${faNum(ctx.completed.length)} کامل`];
  if (abandoned > 0) parts.push(`${faNum(abandoned)} ناتمام`);
  return parts.join(' · ');
}

/* ─── نگهبان توجه (vigilance-fa) ─── */

export const vigilanceAnalyzer: Analyzer = (ctx) => {
  const lines: string[] = [];
  const signals: AnalysisSignal[] = [];
  let hasDetail = false;
  let watchHead: string | null = null;

  const inhib = metricValues(ctx.metrics, 'vg_inhib_rate');
  const phrase = trendPhraseFa(inhib, U_RATE01);
  if (phrase) lines.push(`نرخ مهار پاسخ نادرست ${phrase}`);
  else if (inhib.length > 0) lines.push(`نرخ مهار آخرین اجرا: ${U_RATE01(inhib[inhib.length - 1])}`);
  const sig = trendSignalOf(inhib, 'higher', TREND_EPS.rate01);
  if (sig) signals.push(sig);
  const stab = stabilitySignalOf(inhib);
  if (stab) signals.push(stab);

  /* حذفی‌ها — آستانهٔ خود بازی: پاس با نرخ حذفی ≤۱۰٪ */
  const omRates = metricValues(ctx.metrics, 'vg_omission_rate');
  const omMean = meanOf(omRates);
  if (omMean !== null) {
    lines.push(`میانگین حذفی‌ها ${U_RATE01(omMean)} (آستانهٔ پاس بازی ۱۰٪)`);
    if (omMean > 0.1) {
      watchHead = watchHead ?? 'گاهی ستاره‌ها را از دست می‌دهد';
      signals.push({ kind: 'watch', label_fa: 'پایش حذفی‌ها', detail_fa: 'حذفی‌ها بالاتر از آستانهٔ پاس خود بازی است — جا ماندن ستاره‌ها' });
    }
  }

  const lastM = ctx.metrics[ctx.metrics.length - 1];
  if (lastM) {
    const hits = numOrNull(lastM.vg_hits);
    const om = numOrNull(lastM.vg_omissions);
    const com = numOrNull(lastM.vg_commissions);
    const nogo = numOrNull(lastM.vg_nogo);
    if (hits !== null && om !== null && hits + om > 0) {
      lines.push(`آخرین اجرا — ستاره‌های دیده‌شده ${U_COUNT(hits)} از ${U_COUNT(hits + om)}`);
    }
    if (com !== null && nogo !== null && nogo > 0) {
      lines.push(`پاس به چراغ فریب: ${U_COUNT(com)} از ${U_COUNT(nogo)}`);
      /* d′ کشف سیگنال — توصیفی؛ تصحیح لگ-خطی؛ رد صحیح = فریب‌های که پرهیز شدند؛
         موج ۱.۲۹.۱ — گارد: بدون hits/omissions واقعی d′ بی‌معناست و ساخته نمی‌شود (هم‌الگوی سایر گاردها) */
      const dp = (hits === null || om === null) ? null : dPrimeOf(hits, om, com, Math.max(0, nogo - com));
      if (dp !== null) lines.push(`قدرت تفکیک هدف از فریب (d′): ${faNum(dp)}`);
    }
  }

  /* دادهٔ دور-به-دور — مهار در دور نخست در برابر دور دوم */
  const rounds = latestDetailOf(ctx.metrics, 'vg_rounds');
  const roundInhib: number[] = [];
  for (const r of rounds) {
    const h = numOrNull(r.h);
    const c = numOrNull(r.c);
    const n = numOrNull(r.n);
    if (h === null || c === null || n === null || n <= 0) continue;
    roundInhib.push(Math.max(0, (n - c) / n));
  }
  if (roundInhib.length >= 2) {
    hasDetail = true;
    const first = roundInhib[0];
    const last = roundInhib[roundInhib.length - 1];
    const dropPp = Math.round((first - last) * 100);
    if (dropPp >= 10) {
      watchHead = watchHead ?? 'در ادامهٔ جلسه مهارش ضعیف‌تر می‌شود';
      lines.push(`مهار در دور پایانی ${faNum(dropPp)} واحد درصد افت می‌کند`);
      signals.push({ kind: 'watch', label_fa: 'پایش خستگی درون‌جلسه', detail_fa: 'نرخ مهار در دور دوم حداقل ده واحد درصد کمتر از دور نخست است' });
    } else {
      lines.push('مهار پاسخ تا پایان اجرا همسان ماند');
      signals.push({ kind: 'positive', label_fa: 'ثبات درون‌جلسه', detail_fa: 'اختلاف مهار دور نخست و دوم در بازهٔ همسانی است' });
    }
  }

  const tk = trendKindOf(inhib, 'higher', TREND_EPS.rate01);
  return {
    summary_fa: phrase ? `${runsBase(ctx)} — نرخ مهار ${phrase}` : runsBase(ctx),
    lines_fa: lines,
    signals,
    has_detail: hasDetail,
    headline_fa: simpleOutFa(ctx, tk, {
      up: 'مهار پاسخ بهتر شده است',
      down: 'مهار پاسخ افت کرده است',
      flat: 'مهار پاسخ پایدار است'
    }, watchHead),
    status_kind: statusOfSimple(ctx, tk, watchHead)
  };
};

/* ─── دو شولته (schulte-table-fa / rotating-schulte-fa) ─── */

interface SchulteSpec {
  scoreLabel: string;
  wrongKey: string;
  detailKey: string;
  boardLabel: string;
  /** موضوع جست‌وجو در سرخط ساده — «جدول» یا «حلقه‌ها» */
  searchSubject: string;
}

function schulteAnalyzer(spec: SchulteSpec): Analyzer {
  return (ctx) => {
    const lines: string[] = [];
    const signals: AnalysisSignal[] = [];
    let hasDetail = false;
    let watchHead: string | null = null;

    const scores = ctx.completed
      .map((r) => (typeof r.score_raw === 'number' && Number.isFinite(r.score_raw) ? r.score_raw : null))
      .filter((v): v is number => v !== null);
    const phrase = trendPhraseFa(scores, U_RATE01);
    if (phrase) lines.push(`دقت یافتن ${spec.scoreLabel} ${phrase}`);
    const sig = trendSignalOf(scores, 'higher', TREND_EPS.pct);
    if (sig) signals.push(sig);

    const wrongs = metricValues(ctx.metrics, spec.wrongKey);
    const wrongMean = meanOf(wrongs);
    if (wrongMean !== null) {
      lines.push(`میانگین لمس نادرست در هر اجرا: ${U_COUNT(wrongMean)}`);
    }

    /* دادهٔ خانه-به-خانه — فاصلهٔ زمانی یافتن هر عدد در آخرین اجرا */
    const detail = latestDetailOf(ctx.metrics, spec.detailKey);
    const intervals: number[] = [];
    for (const d of detail) {
      const v = numOrNull(d.rt);
      if (v !== null && v >= 0) intervals.push(v);
    }
    if (intervals.length >= 6) {
      hasDetail = true;
      const mid = Math.floor(intervals.length / 3);
      const firstThird = meanOf(intervals.slice(0, mid)) ?? 0;
      const lastThird = meanOf(intervals.slice(-mid)) ?? 0;
      if (firstThird > 0 && lastThird > 0) {
        const d = driftRtFa(firstThird, lastThird, U_MS);
        if (d) {
          if (d.signal.kind === 'watch') watchHead = watchHead ?? 'در بخش پایانی کندتر می‌شود';
          lines.push(`سرعت یافتن در جدول: ${d.line_fa}`);
          signals.push(d.signal);
        }
      }
      const cv = cvOf(intervals);
      if (cv !== null && cv >= 0.6) {
        watchHead = watchHead ?? `جست‌وجویش در ${spec.searchSubject} ناهمگون است`;
        lines.push('پراکندگی زمان یافتن اعداد زیاد است (جست‌وجو ناهمگون)');
        signals.push({ kind: 'watch', label_fa: 'پراکندگی زیاد', detail_fa: 'فاصلهٔ زمانی یافتن اعداد ناهمگون است — CV بالای ۰٫۶' });
      }
    }

    const tk = trendKindOf(scores, 'higher', TREND_EPS.pct);
    return {
      summary_fa: phrase ? `${runsBase(ctx)} — دقت ${phrase}` : runsBase(ctx),
      lines_fa: lines,
      signals,
      has_detail: hasDetail,
      headline_fa: simpleOutFa(ctx, tk, {
        up: 'دقت یافتن بهتر شده است',
        down: 'دقت یافتن افت کرده است',
        flat: 'دقت یافتن پایدار است'
      }, watchHead),
      status_kind: statusOfSimple(ctx, tk, watchHead)
    };
  };
}

export const schulteTableAnalyzer: Analyzer = schulteAnalyzer({
  scoreLabel: 'اعداد',
  wrongKey: 'st_wrong_taps',
  detailKey: 'st_detail',
  boardLabel: 'جدول',
  searchSubject: 'جدول'
});

export const rotatingSchulteAnalyzer: Analyzer = schulteAnalyzer({
  scoreLabel: 'اعداد چرخان',
  wrongKey: 'rs_wrong_taps',
  detailKey: 'rs_detail',
  boardLabel: 'حلقه‌ها',
  searchSubject: 'حلقه‌ها'
});

/* ─── ثبت در رجیستری ─── */

ANALYZERS['alertness-fa'] = alertnessAnalyzer;
ANALYZERS['vigilance-fa'] = vigilanceAnalyzer;
ANALYZERS['schulte-table-fa'] = schulteTableAnalyzer;
ANALYZERS['rotating-schulte-fa'] = rotatingSchulteAnalyzer;
