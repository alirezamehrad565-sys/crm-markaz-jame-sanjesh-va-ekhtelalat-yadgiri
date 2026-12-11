/* تحلیلگرهای خانوادهٔ حافظه/شناخت — حافظه مکان، آینه‌های پنهان، جفت‌یابی بچه‌جانوران، پرش قورباغه
 * همه توصیفی؛ d′ حافظه مکان با کشف سیگنال، پله‌ها با پایداری سطح.
 */
import {
  type Analyzer,
  type AnalysisSignal,
  ANALYZERS,
  U_RATE01,
  U_COUNT,
  U_LEVEL,
  TREND_EPS,
  metricValues,
  trendPhraseFa,
  trendSignalOf,
  trendKindOf,
  stabilitySignalOf,
  simpleOutFa,
  statusOfSimple,
  dPrimeOf,
  meanOf,
  faNum,
  numOrNull
} from './analyzer-core';

/* ─── حافظه مکان (spatial-nback-fa) ─── */

export const spatialNbackAnalyzer: Analyzer = (ctx) => {
  const lines: string[] = [];
  const signals: AnalysisSignal[] = [];
  let watchHead: string | null = null;
  let grewStep = false;

  const acc = metricValues(ctx.metrics, 'nb_accuracy');
  const phrase = trendPhraseFa(acc, U_RATE01);
  if (phrase) lines.push(`دقت ان‌بک ${phrase}`);
  else if (acc.length > 0) lines.push(`دقت آخرین اجرا: ${U_RATE01(acc[acc.length - 1])}`);
  const sig = trendSignalOf(acc, 'higher', TREND_EPS.rate01);
  if (sig) signals.push(sig);
  const stab = stabilitySignalOf(acc);
  if (stab) signals.push(stab);

  /* پلهٔ n — پیشرفت سطح */
  const levels = metricValues(ctx.metrics, 'nb_n_level');
  if (levels.length > 0) {
    const last = levels[levels.length - 1];
    const best = Math.max(...levels);
    lines.push(`پلهٔ فعلی n=${faNum(last)}${best > last ? ` — بالاترین پلهٔ ثبت‌شده n=${faNum(best)}` : ''}`);
    const levelSig = trendSignalOf(levels, 'higher', TREND_EPS.level);
    if (levelSig && levelSig.kind === 'positive') {
      grewStep = true;
      signals.push({ kind: 'positive', label_fa: 'پله رشد کرده', detail_fa: 'پلهٔ n-back نسبت به نخستین اجرای کامل بالا رفته است' });
    }
  }

  /* ترکیب خطاها در آخرین اجرا — فراموشی در برابر فریب */
  const lastM = ctx.metrics[ctx.metrics.length - 1];
  if (lastM) {
    const hits = numOrNull(lastM.nb_hits);
    const misses = numOrNull(lastM.nb_misses);
    const fa = numOrNull(lastM.nb_false_alarms);
    const scored = numOrNull(lastM.nb_scored);
    if (hits !== null && misses !== null && fa !== null) {
      lines.push(`آخرین اجرا — فراموشی‌ها ${U_COUNT(misses)} · فریب‌ها ${U_COUNT(fa)}`);
      if (scored !== null) {
        const cr = Math.max(0, scored - (hits + misses + fa));
        const dp = dPrimeOf(hits, misses, fa, cr);
        if (dp !== null) lines.push(`قدرت تفکیک (d′): ${faNum(dp)}`);
      }
      if (misses !== fa && Math.max(misses, fa) > 0) {
        lines.push(fa > misses ? 'خطاها بیشتر فریب‌اند (پاس‌های اضافه)' : 'خطاها بیشتر فراموشی‌اند (جا ماندن موقعیت‌ها)');
        watchHead = watchHead ?? (fa > misses ? 'گاهی به موقعیت‌های تکرارنشده هم پاسخ می‌دهد' : 'گاهی موقعیت‌های تکرارشده را جا می‌اندازد');
        signals.push({
          kind: 'info',
          label_fa: fa > misses ? 'الگوی فریب' : 'الگوی فراموشی',
          detail_fa: fa > misses ? 'سهم پاس‌های نادرست به موقعیت‌های تکرارنشده بیشتر است' : 'سهم جا ماندن موقعیت‌های تکرارشده بیشتر است'
        });
      }
    }
  }

  const tk = trendKindOf(acc, 'higher', TREND_EPS.rate01);
  return {
    summary_fa: phrase ? `${base(ctx)} — دقت ${phrase}` : base(ctx),
    lines_fa: lines,
    signals,
    has_detail: false,
    headline_fa: simpleOutFa(ctx, tk, {
      up: 'دقتش بهتر شده است',
      down: 'دقتش افت کرده است',
      flat: grewStep ? 'پله‌های بلندتر را یاد می‌گیرد' : 'دقتش پایدار است'
    }, watchHead),
    status_kind: grewStep && tk !== 'down' && watchHead === null ? 'good' : statusOfSimple(ctx, tk, watchHead)
  };
};

/* ─── آینه‌های پنهان (pinball-recall-fa) ─── */

export const pinballRecallAnalyzer: Analyzer = (ctx) => {
  const lines: string[] = [];
  const signals: AnalysisSignal[] = [];

  const acc = metricValues(ctx.metrics, 'pb_accuracy');
  const phrase = trendPhraseFa(acc, U_RATE01);
  if (phrase) lines.push(`دقت پیش‌گویی مسیر ${phrase}`);
  const sig = trendSignalOf(acc, 'higher', TREND_EPS.rate01);
  if (sig) signals.push(sig);
  const stab = stabilitySignalOf(acc);
  if (stab) signals.push(stab);

  /* بهترین پیکربندی به‌یادمانده — سقف حافظهٔ پیکربندی */
  const bestSizes = metricValues(ctx.metrics, 'pb_best_size');
  const bestBumpers = metricValues(ctx.metrics, 'pb_best_bumpers');
  if (bestSizes.length > 0 && bestBumpers.length > 0) {
    lines.push(`بهترین پیکربندی به‌یادمانده: ${U_COUNT(Math.max(...bestSizes))} خانه و ${U_COUNT(Math.max(...bestBumpers))} ضربه‌گیر`);
    signals.push({ kind: 'info', label_fa: 'سقف پیکربندی', detail_fa: 'بزرگ‌ترین پیکربندی‌ای که کودک در تاریخچه درست به یاد آورده است' });
  }

  const misses = metricValues(ctx.metrics, 'pb_misses');
  const missMean = meanOf(misses);
  if (missMean !== null) lines.push(`میانگین جا انداختن خانه در هر اجرا: ${U_COUNT(missMean)}`);

  const tk = trendKindOf(acc, 'higher', TREND_EPS.rate01);
  return {
    summary_fa: phrase ? `${base(ctx)} — دقت ${phrase}` : base(ctx),
    lines_fa: lines,
    signals,
    has_detail: false,
    headline_fa: simpleOutFa(ctx, tk, {
      up: 'به یاد آوردن خانه‌ها بهتر شده است',
      down: 'به یاد آوردن خانه‌ها افت کرده است',
      flat: 'به یاد آوردنش پایدار است'
    }),
    status_kind: statusOfSimple(ctx, tk)
  };
};

/* ─── جفت‌یابی بچه‌جانوران (baby-animal-fa) ─── */

export const babyAnimalAnalyzer: Analyzer = (ctx) => {
  const lines: string[] = [];
  const signals: AnalysisSignal[] = [];

  const moves = metricValues(ctx.metrics, 'bm_moves');
  const phrase = trendPhraseFa(moves, U_COUNT);
  if (phrase) lines.push(`شمار جابه‌جایی ${phrase} (کمتر = کاراتر)`);
  const sig = trendSignalOf(moves, 'lower', TREND_EPS.count);
  if (sig) signals.push(sig);

  /* کارایی: جابه‌جایی به‌ازای هر جفت — آخرین اجرا */
  const lastM = ctx.metrics[ctx.metrics.length - 1];
  if (lastM) {
    const m = numOrNull(lastM.bm_moves);
    const p = numOrNull(lastM.bm_pairs);
    if (m !== null && p !== null && p > 0) {
      const perPair = Math.round((m / p) * 10) / 10;
      lines.push(`آخرین اجرا: ${U_COUNT(m)} جابه‌جایی برای ${U_COUNT(p)} جفت (${faNum(perPair)} به‌ازای هر جفت)`);
    }
    const level = numOrNull(lastM.bm_level);
    if (level !== null) lines.push(`سطح بازی: ${U_LEVEL(level)}`);
  }

  const tk = trendKindOf(moves, 'lower', TREND_EPS.count);
  return {
    summary_fa: phrase ? `${base(ctx)} — جابه‌جایی ${phrase}` : base(ctx),
    lines_fa: lines,
    signals,
    has_detail: false,
    headline_fa: simpleOutFa(ctx, tk, {
      up: 'جفت‌ها را کاراتر پیدا می‌کند',
      down: 'جابه‌جایی‌هایش بیشتر شده است',
      flat: 'کارایی جفت‌یابی‌اش پایدار است'
    }),
    status_kind: statusOfSimple(ctx, tk)
  };
};

/* ─── پرش قورباغه (frog-memory-fa) ─── */

export const frogMemoryAnalyzer: Analyzer = (ctx) => {
  const lines: string[] = [];
  const signals: AnalysisSignal[] = [];

  const top = metricValues(ctx.metrics, 'fg_top_level');
  const phrase = trendPhraseFa(top, U_LEVEL);
  if (phrase) lines.push(`بالاترین مرحله ${phrase}`);
  const sig = trendSignalOf(top, 'higher', TREND_EPS.level);
  if (sig) signals.push(sig);
  const stab = stabilitySignalOf(top);
  if (stab) signals.push(stab);

  /* پلهٔ تثبیت‌شده — دو اجرای اخیر هم‌سطح */
  if (top.length >= 2) {
    const a = top[top.length - 1];
    const b = top[top.length - 2];
    if (a === b) {
      lines.push(`پلهٔ ${U_LEVEL(a)} در دو اجرای اخیر تکرار شده است`);
      signals.push({ kind: 'info', label_fa: 'پلهٔ پایدار', detail_fa: 'دو اجرای اخیر روی یک پله مانده‌اند' });
    }
  }

  const wrong = metricValues(ctx.metrics, 'fg_wrong_taps');
  const wrongMean = meanOf(wrong);
  if (wrongMean !== null) lines.push(`میانگین لمس نادرست در هر اجرا: ${U_COUNT(wrongMean)}`);

  const tk = trendKindOf(top, 'higher', TREND_EPS.level);
  return {
    summary_fa: phrase ? `${base(ctx)} — پله ${phrase}` : base(ctx),
    lines_fa: lines,
    signals,
    has_detail: false,
    headline_fa: simpleOutFa(ctx, tk, {
      up: 'به پله‌های بالاتر می‌رسد',
      down: 'پله‌هایش پایین‌تر آمده است',
      flat: 'پله‌اش تثبیت شده است'
    }),
    status_kind: statusOfSimple(ctx, tk)
  };
};

function base(ctx: { rows: unknown[]; completed: unknown[] }): string {
  const rows = ctx.rows.length;
  const done = ctx.completed.length;
  const abandoned = rows - done;
  const parts = [`${faNum(rows)} اجرا`, `${faNum(done)} کامل`];
  if (abandoned > 0) parts.push(`${faNum(abandoned)} ناتمام`);
  return parts.join(' · ');
}

/* ─── ثبت در رجیستری ─── */

ANALYZERS['spatial-nback-fa'] = spatialNbackAnalyzer;
ANALYZERS['pinball-recall-fa'] = pinballRecallAnalyzer;
ANALYZERS['baby-animal-fa'] = babyAnimalAnalyzer;
ANALYZERS['frog-memory-fa'] = frogMemoryAnalyzer;
