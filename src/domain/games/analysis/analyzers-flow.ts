/* تحلیلگرهای خانوادهٔ اجرا/حرکت — مسیر پیوند، دنبال‌رو، قطار افکار، شمارش مکعب‌ها، توقف در ده ثانیه
 * شمارش مکعب‌ها با دادهٔ دور-به-دور cb_detail (الگوی نرمال‌سازی کلاینت: {l,u,a,ok,rt}).
 */
import {
  type Analyzer,
  type AnalysisSignal,
  ANALYZERS,
  U_MS,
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
  driftRtFa,
  latestDetailOf,
  meanOf,
  medianOf,
  cvOf,
  faNum,
  numOrNull
} from './analyzer-core';

/* ─── مسیر پیوند (trail-fa) ─── */

export const trailAnalyzer: Analyzer = (ctx) => {
  const lines: string[] = [];
  const signals: AnalysisSignal[] = [];
  let watchHead: string | null = null;

  const wrong = metricValues(ctx.metrics, 'tr_wrong_taps');
  const phrase = trendPhraseFa(wrong, U_COUNT);
  if (phrase) lines.push(`لمس نادرست ${phrase}`);
  const sig = trendSignalOf(wrong, 'lower', TREND_EPS.count);
  if (sig) signals.push(sig);
  const stab = stabilitySignalOf(wrong);
  if (stab) signals.push(stab);

  /* نرخ توقف بلند — نسبت به گام‌های همان اجرا */
  const lastM = ctx.metrics[ctx.metrics.length - 1];
  if (lastM) {
    const pauses = numOrNull(lastM.tr_long_pauses);
    const steps = numOrNull(lastM.tr_steps_total);
    if (pauses !== null && steps !== null && steps > 0) {
      const rate = pauses / steps;
      lines.push(`توقف‌های بلند آخرین اجرا: ${U_COUNT(pauses)} از ${U_COUNT(steps)} گام (${U_RATE01(rate)})`);
      if (rate > 0.15) {
        watchHead = watchHead ?? 'گاهی وسط مسیر می‌ایستد';
        signals.push({ kind: 'watch', label_fa: 'پایش توقف‌ها', detail_fa: 'بیش از پانزده درصد گام‌ها با توقف بلند همراه بوده است' });
      }
    }
    const levels = metricValues(ctx.metrics, 'level_index');
    if (levels.length === 0 && steps !== null) {
      lines.push(`طول مسیر آخرین اجرا: ${U_COUNT(steps)} گام`);
    }
  }
  const stepTotals = metricValues(ctx.metrics, 'tr_steps_total');
  if (stepTotals.length >= 2) {
    const maxSteps = Math.max(...stepTotals);
    lines.push(`بلندترین مسیر باز شده: ${U_COUNT(maxSteps)} گام`);
  }

  const tk = trendKindOf(wrong, 'lower', TREND_EPS.count);
  return {
    summary_fa: phrase ? `${base(ctx)} — خطا ${phrase}` : base(ctx),
    lines_fa: lines,
    signals,
    has_detail: false,
    headline_fa: simpleOutFa(ctx, tk, {
      up: 'خطای مسیرش کمتر شده است',
      down: 'خطای مسیرش بیشتر شده است',
      flat: 'خطای مسیرش پایدار است'
    }, watchHead),
    status_kind: statusOfSimple(ctx, tk, watchHead)
  };
};

/* ─── دنبال‌رو (pursuit-rotor-fa) ─── */

export const pursuitRotorAnalyzer: Analyzer = (ctx) => {
  const lines: string[] = [];
  const signals: AnalysisSignal[] = [];
  let hasDetail = false;
  let watchHead: string | null = null;

  const onTarget = metricValues(ctx.metrics, 'pr_on_target_mean');
  const phrase = trendPhraseFa(onTarget, U_RATE01);
  if (phrase) lines.push(`ماندن روی هدف ${phrase}`);
  const sig = trendSignalOf(onTarget, 'higher', TREND_EPS.pct);
  if (sig) signals.push(sig);
  const stab = stabilitySignalOf(onTarget);
  if (stab) signals.push(stab);

  /* دور نخست در برابر دور دوم — خستگی حرکتی درون‌جلسه (آستانه ۵ واحد درصد) */
  const lastM = ctx.metrics[ctx.metrics.length - 1];
  const r1 = lastM ? numOrNull(lastM.pr_on_target_round1) : null;
  const r2 = lastM ? numOrNull(lastM.pr_on_target_round2) : null;
  if (r1 !== null && r2 !== null) {
    hasDetail = true;
    const dropPp = Math.round(r1 - r2);
    if (dropPp >= 5) {
      watchHead = watchHead ?? 'در دور دوم خسته می‌شود';
      lines.push(`دقت در دور دوم ${faNum(dropPp)} واحد درصد کمتر از دور نخست است`);
      signals.push({ kind: 'watch', label_fa: 'پایش خستگی حرکتی', detail_fa: 'ماندن روی هدف در دور دوم حداقل پنج واحد درصد افت می‌کند' });
    } else {
      lines.push('دقت حرکتی تا پایان اجرا همسان ماند');
      signals.push({ kind: 'positive', label_fa: 'ثبات درون‌جلسه', detail_fa: 'اختلاف دو دور در بازهٔ همسانی است' });
    }
  }

  const tk = trendKindOf(onTarget, 'higher', TREND_EPS.pct);
  return {
    summary_fa: phrase ? `${base(ctx)} — هدف‌مانی ${phrase}` : base(ctx),
    lines_fa: lines,
    signals,
    has_detail: hasDetail,
    headline_fa: simpleOutFa(ctx, tk, {
      up: 'هدف‌مانی بهتر شده است',
      down: 'هدف‌مانی افت کرده است',
      flat: 'هدف‌مانی پایدار است'
    }, watchHead),
    status_kind: statusOfSimple(ctx, tk, watchHead)
  };
};

/* ─── قطار افکار (train-of-thoughts-fa) ─── */

export const trainOfThoughtsAnalyzer: Analyzer = (ctx) => {
  const lines: string[] = [];
  const signals: AnalysisSignal[] = [];

  const acc = metricValues(ctx.metrics, 'tt_accuracy');
  const phrase = trendPhraseFa(acc, U_RATE01);
  if (phrase) lines.push(`دقت رساندن قطار ${phrase}`);
  const sig = trendSignalOf(acc, 'higher', TREND_EPS.rate01);
  if (sig) signals.push(sig);
  const stab = stabilitySignalOf(acc);
  if (stab) signals.push(stab);

  const score = metricValues(ctx.metrics, 'tt_score');
  const scorePhrase = trendPhraseFa(score, U_COUNT);
  if (scorePhrase) lines.push(`امتیاز عبور قطارها ${scorePhrase}`);

  const wrong = metricValues(ctx.metrics, 'tt_wrong');
  const wrongMean = meanOf(wrong);
  if (wrongMean !== null) lines.push(`میانگین قطار رفته به مسیر اشتباه: ${U_COUNT(wrongMean)} در هر اجرا`);

  const tk = trendKindOf(acc, 'higher', TREND_EPS.rate01);
  return {
    summary_fa: phrase ? `${base(ctx)} — دقت ${phrase}` : base(ctx),
    lines_fa: lines,
    signals,
    has_detail: false,
    headline_fa: simpleOutFa(ctx, tk, {
      up: 'قطارها را دقیق‌تر می‌فرستد',
      down: 'دقتش افت کرده است',
      flat: 'دقتش پایدار است'
    }),
    status_kind: statusOfSimple(ctx, tk)
  };
};

/* ─── شمارش مکعب‌ها (counting-boxes-fa) ─── */

export const countingBoxesAnalyzer: Analyzer = (ctx) => {
  const lines: string[] = [];
  const signals: AnalysisSignal[] = [];
  let hasDetail = false;
  let watchHead: string | null = null;

  const correct = metricValues(ctx.metrics, 'cb_correct');
  const phrase = trendPhraseFa(correct, U_COUNT);
  if (phrase) lines.push(`پاس درست ${phrase} از ۶`);
  const sig = trendSignalOf(correct, 'higher', TREND_EPS.count);
  if (sig) signals.push(sig);

  const levels = metricValues(ctx.metrics, 'cb_level');
  if (levels.length > 0) lines.push(`سطح آخرین اجرا: ${U_LEVEL(levels[levels.length - 1])}`);

  /* دادهٔ دور-به-دور cb_detail — {l,u,a,ok,rt} */
  const detail = latestDetailOf(ctx.metrics, 'cb_detail');
  if (detail.length >= 2) {
    hasDetail = true;
    const rts: number[] = [];
    let under = 0;
    let over = 0;
    let ok = 0;
    for (const d of detail) {
      const rt = numOrNull(d.rt);
      if (rt !== null && rt > 0) rts.push(rt);
      const u = numOrNull(d.u);
      const a = numOrNull(d.a);
      const isOk = d.ok === true;
      if (isOk) ok += 1;
      else if (u !== null && a !== null) {
        if (a < u) under += 1;
        else if (a > u) over += 1;
      }
    }
    const acc = detail.length > 0 ? ok / detail.length : null;
    if (acc !== null) lines.push(`دقت درون‌اجرای آخر: ${U_RATE01(acc)}`);
    if (under + over > 0) {
      lines.push(`الگوی خطا: ${U_COUNT(under)} کم‌شماری · ${U_COUNT(over)} بیش‌شماری`);
      watchHead = watchHead ?? (under > over ? 'گاهی کمتر از واقعی می‌شمارد' : 'گاهی بیشتر از واقعی می‌شمارد');
      signals.push({
        kind: 'info',
        label_fa: under > over ? 'الگوی کم‌شماری' : 'الگوی بیش‌شماری',
        detail_fa: under > over
          ? 'در پاسخ‌های نادرست، شمرده‌شده از واقعی کمتر است'
          : 'در پاسخ‌های نادرست، شمرده‌شده از واقعی بیشتر است'
      });
    }
    const med = medianOf(rts);
    if (med !== null) lines.push(`میانهٔ زمان شمارش هر دور: ${U_MS(med)}`);
    if (rts.length >= 4) {
      const halves = splitTwo(rts);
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
      const cv = cvOf(rts);
      if (cv !== null && cv >= 0.6) {
        watchHead = watchHead ?? 'شمارشش بین دورها یکدست نیست';
        signals.push({ kind: 'watch', label_fa: 'پراکندگی زیاد', detail_fa: 'زمان شمارش بین دورها ناهمگون است — CV بالای ۰٫۶' });
      }
    }
  }

  const tk = trendKindOf(correct, 'higher', TREND_EPS.count);
  return {
    summary_fa: phrase ? `${base(ctx)} — پاس درست ${phrase}` : base(ctx),
    lines_fa: lines,
    signals,
    has_detail: hasDetail,
    headline_fa: simpleOutFa(ctx, tk, {
      up: 'شمارشش دقیق‌تر شده است',
      down: 'پاس‌های درستش کمتر شده است',
      flat: 'شمارشش پایدار است'
    }, watchHead),
    status_kind: statusOfSimple(ctx, tk, watchHead)
  };
};

/* ─── توقف در ده ثانیه (challenge-10-seconds-fa) ─── */

export const challenge10Analyzer: Analyzer = (ctx) => {
  const lines: string[] = [];
  const signals: AnalysisSignal[] = [];

  const err = metricValues(ctx.metrics, 'c10_error_ms');
  const phrase = trendPhraseFa(err, U_MS);
  if (phrase) lines.push(`خطای زمانی ${phrase}`);
  const sig = trendSignalOf(err, 'lower', TREND_EPS.ms);
  if (sig) signals.push(sig);
  const stab = stabilitySignalOf(err);
  if (stab) signals.push(stab);

  /* نشانهٔ توقف — زودتر یا دیرتر از ده ثانیه در آخرین اجرا (±۰٫۳ ثانیه همسانی) */
  const lastM = ctx.metrics[ctx.metrics.length - 1];
  const result = lastM ? numOrNull(lastM.c10_result_ms) : null;
  let stopHead: string | null = null;
  if (result !== null) {
    const bias = result - 10_000;
    const seconds = Math.round(Math.abs(bias) / 100) / 10;
    if (bias < -300) {
      lines.push(`آخرین توقف ${faNum(seconds)} ثانیه پیش از ده ثانیه بود (شتاب)`);
      stopHead = 'زودتر از وقت توقف می‌کند';
      signals.push({ kind: 'info', label_fa: 'توقف شتابان', detail_fa: 'کودک پیش از هدف متوقف می‌شود — خطا به سمت زودتر' });
    } else if (bias > 300) {
      lines.push(`آخرین توقف ${faNum(seconds)} ثانیه پس از ده ثانیه بود (نگه‌داشتن)`);
      stopHead = 'دیرتر از وقت توقف می‌کند';
      signals.push({ kind: 'info', label_fa: 'توقف نگه‌داشته', detail_fa: 'کودک پس از هدف متوقف می‌شود — خطا به سمت دیرتر' });
    } else {
      lines.push('آخرین توقف نزدیک ده ثانیه بود');
      signals.push({ kind: 'positive', label_fa: 'تعادل زمانی', detail_fa: 'خطای آخرین اجرا کمتر از سه‌دهم ثانیه است' });
    }
  }

  const tk = trendKindOf(err, 'lower', TREND_EPS.ms);
  return {
    summary_fa: phrase ? `${base(ctx)} — خطای زمان ${phrase}` : base(ctx),
    lines_fa: lines,
    signals,
    has_detail: false,
    headline_fa: simpleOutFa(ctx, tk, {
      up: 'توقفش دقیق‌تر شده است',
      down: 'دقت توقفش افت کرده است',
      flat: 'توقف ده‌ثانیه‌ای‌اش پایدار است'
    }, stopHead),
    status_kind: statusOfSimple(ctx, tk, stopHead)
  };
};

/* ─── کمکی مشترک ─── */

function splitTwo<T>(xs: T[]): { first: T[]; second: T[] } | null {
  if (xs.length < 4) return null;
  const mid = Math.floor(xs.length / 2);
  return { first: xs.slice(0, mid), second: xs.slice(mid) };
}

function base(ctx: { rows: unknown[]; completed: unknown[] }): string {
  const rows = ctx.rows.length;
  const done = ctx.completed.length;
  const abandoned = rows - done;
  const parts = [`${faNum(rows)} اجرا`, `${faNum(done)} کامل`];
  if (abandoned > 0) parts.push(`${faNum(abandoned)} ناتمام`);
  return parts.join(' · ');
}

/* ─── ثبت در رجیستری ─── */

ANALYZERS['trail-fa'] = trailAnalyzer;
ANALYZERS['pursuit-rotor-fa'] = pursuitRotorAnalyzer;
ANALYZERS['train-of-thoughts-fa'] = trainOfThoughtsAnalyzer;
ANALYZERS['counting-boxes-fa'] = countingBoxesAnalyzer;
ANALYZERS['challenge-10-seconds-fa'] = challenge10Analyzer;
