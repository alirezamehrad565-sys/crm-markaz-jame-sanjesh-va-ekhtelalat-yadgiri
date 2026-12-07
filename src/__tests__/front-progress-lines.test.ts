import { describe, it, expect } from 'vitest';
// @ts-ignore
import { TREND_THRESHOLDS, metricUnitOf, metricLabelFa, formatPrimaryFa, primaryValueOf, valueSpanFa, trendVerdict, verdictFaOf, sparkPoints, doseLineFa, progressSummaryFa, KIND_RECIPE_TITLES } from '../../public/assets/js/progress-lines.js';

type Verdict = { kind: 'up' | 'down' | 'flat' | null; deltaFa: string | null };
type Primary = { key: string; direction: 'lower' | 'higher' };
type Run = { at?: string; end_state?: string; metrics?: Record<string, unknown> };

const unitOf = metricUnitOf as (key: unknown) => string;
const labelOf = metricLabelFa as (key: unknown) => string;
const fmtOf = formatPrimaryFa as (key: string, value: unknown) => string;
const valueOf = primaryValueOf as (run: unknown, key: string) => number | null;
const spanOf = valueSpanFa as (key: string, value: number, isLast?: boolean) => string;
const verdictOf = trendVerdict as (series: Run[], primary: Primary) => Verdict;
const verdictTextOf = verdictFaOf as (v: Verdict | null | undefined) => string;
const sparkOf = sparkPoints as (series: Run[], primary: Primary) => Array<{ x: number; y: number }>;
const doseOf = doseLineFa as (report: unknown) => string | null;
const summaryOf = progressSummaryFa as (report: unknown, ctx?: Record<string, unknown>) => string[];
const kindTitles = KIND_RECIPE_TITLES as Record<string, string>;

const runAt = (metrics: Record<string, number>, at: string, endState = 'completed'): Run =>
  ({ at, end_state: endState, metrics });

describe('progress-lines.js — آستانه‌ها و نوع واحد (قرارداد §۵ موج ۱۹)', () => {
  it('TREND_THRESHOLDS تساوی کامل قراردادی', () => {
    expect(TREND_THRESHOLDS).toEqual({ relPct: 0.05, msAbs: 25, numericAbs: 0.5 });
  });

  it('metricUnitOf — قاعدهٔ پسوند روی کلیدهای §۴', () => {
    expect(unitOf('srt_median_ms')).toBe('ms');
    expect(unitOf('ssrt_ms')).toBe('ms');
    expect(unitOf('vg_inhib_rate')).toBe('pct');
    expect(unitOf('nb_accuracy')).toBe('pct');
    expect(unitOf('pr_on_target_mean')).toBe('pct');
    expect(unitOf('tr_wrong_taps')).toBe('count');
    expect(unitOf('score_raw')).toBe('count');
    expect(unitOf(undefined)).toBe('count');
  });

  it('metricLabelFa — واژه‌گذاری هم‌واژه با arcade-lines.js', () => {
    expect(labelOf('srt_median_ms')).toBe('میانهٔ زمان واکنش (RT)');
    expect(labelOf('vg_inhib_rate')).toBe('نرخ مهار پاسخ نادرست');
    expect(labelOf('ssrt_ms')).toBe('زمان ایست پاسخ (SSRT)');
    expect(labelOf('nb_accuracy')).toBe('دقت ان‌بک');
    expect(labelOf('tr_wrong_taps')).toBe('خطای لمس نادرست مسیر');
    expect(labelOf('pr_on_target_mean')).toBe('میانهٔ ماندن روی هدف');
    expect(labelOf('score_raw')).toBe('امتیاز تمرین');
    expect(labelOf('pb_accuracy')).toBe('دقت پیش‌گویی مسیر');
    expect(labelOf('tt_accuracy')).toBe('دقت رساندن قطار');
    expect(labelOf('sd_level')).toBe('سطح تمرین باشگاه');
  });

  it('metricLabelFa — کلید ناشناخته هرگز خام برنمی‌گردد', () => {
    expect(labelOf('unknown_metric')).toBe('سنجهٔ جانبی');
    expect(labelOf(undefined)).toBe('سنجهٔ جانبی');
  });
});

describe('progress-lines.js — رندر مقدار اصلی با واحد فارسی (جدول §۳)', () => {
  it('قالب‌های دقیق هفت سنجه', () => {
    expect(fmtOf('srt_median_ms', 1240)).toBe('۱۲۴۰ میلی‌ثانیه');
    expect(fmtOf('vg_inhib_rate', 0.83)).toBe('۸۳٪');
    expect(fmtOf('ssrt_ms', 340.6)).toBe('۳۴۱ میلی‌ثانیه');
    expect(fmtOf('nb_accuracy', 0.624)).toBe('۶۲٪');
    expect(fmtOf('tr_wrong_taps', 5)).toBe('۵ لمس نادرست');
    expect(fmtOf('pr_on_target_mean', 0.712)).toBe('۷۱٪');
    expect(fmtOf('score_raw', 1240)).toBe('امتیاز ۱۲۴۰');
    expect(fmtOf('sd_level', 3)).toBe('سطح ۳');
    expect(fmtOf('mm_flips', 7)).toBe('مقدار ۷');
  });

  it('مقدار نامعتبر → «—» و بدون رقم لاتین در خروجی معتبر', () => {
    expect(fmtOf('srt_median_ms', null)).toBe('—');
    expect(fmtOf('score_raw', NaN)).toBe('—');
    expect(fmtOf('nb_accuracy', '0.8')).toBe('—');
    for (const s of [fmtOf('srt_median_ms', 1240), fmtOf('vg_inhib_rate', 0.83), fmtOf('score_raw', 1240), fmtOf('tr_wrong_taps', 5)]) {
      expect(s).toMatch(/[۰-۹]/);
      expect(s).not.toMatch(/[0-9]/);
    }
  });

  it('primaryValueOf و valueSpanFa — مبنای جمله‌ها و aria', () => {
    expect(valueOf({ metrics: { srt_median_ms: 980 } }, 'srt_median_ms')).toBe(980);
    expect(valueOf({ metrics: {} }, 'srt_median_ms')).toBeNull();
    expect(valueOf({ end_state: 'completed' }, 'srt_median_ms')).toBeNull();
    expect(spanOf('nb_accuracy', 0.624)).toBe('۶۲٪');
    expect(spanOf('srt_median_ms', 980)).toBe('۹۸۰');
    expect(spanOf('srt_median_ms', 820, true)).toBe('۸۲۰ میلی‌ثانیه');
    expect(spanOf('score_raw', 1240)).toBe('۱۲۴۰');
  });

  it('KIND_RECIPE_TITLES — هفت کلید قراردادی دستور جلسه', () => {
    expect(Object.keys(kindTitles).sort()).toEqual(['corsi', 'flanker', 'gonogo', 'nback', 'scan', 'span', 'stroop']);
    expect(kindTitles.gonogo).toBe('برو / نرو');
    expect(kindTitles.corsi).toBe('بلوک‌های مکان (کورسی)');
    expect(kindTitles.stroop).toBe('تداخل رنگ-واژه (استروپ)');
    expect(kindTitles.nback).toBe('حافظهٔ کاری توالی (ان‌بک)');
  });
});

describe('progress-lines.js — حکم روند و آستانه‌ها', () => {
  it('higher/درصد: بهبود با «واحد درصد»', () => {
    const series = [runAt({ nb_accuracy: 0.62 }, '2025-08-01T00:00:00Z'), runAt({ nb_accuracy: 0.78 }, '2025-09-01T00:00:00Z')];
    expect(verdictOf(series, { key: 'nb_accuracy', direction: 'higher' })).toEqual({ kind: 'up', deltaFa: '۱۶ واحد درصد' });
  });

  it('lower/میلی‌ثانیه: کاهش یعنی بهبود', () => {
    const series = [runAt({ srt_median_ms: 980 }, '2025-08-01T00:00:00Z'), runAt({ srt_median_ms: 820 }, '2025-09-01T00:00:00Z')];
    expect(verdictOf(series, { key: 'srt_median_ms', direction: 'lower' })).toEqual({ kind: 'up', deltaFa: '۱۶۰ میلی‌ثانیه' });
  });

  it('مرز مطلق میلی‌ثانیه: ۲۵ معنادار، کمتر ثبات — افزایش روی سنجهٔ lower افت است', () => {
    const p = { key: 'srt_median_ms', direction: 'lower' } as Primary;
    expect(verdictOf([runAt({ srt_median_ms: 800 }, 'a'), runAt({ srt_median_ms: 824.9 }, 'b')], p).kind).toBe('flat');
    const sig = verdictOf([runAt({ srt_median_ms: 800 }, 'a'), runAt({ srt_median_ms: 825 }, 'b')], p);
    expect(sig.kind).toBe('down');
    expect(sig.deltaFa).toBe('۲۵ میلی‌ثانیه');
  });

  it('مرز نسبی درصد: دقیقاً ۵٪ بهبود، کمتر ثبات', () => {
    const p = { key: 'nb_accuracy', direction: 'higher' } as Primary;
    expect(verdictOf([runAt({ nb_accuracy: 0.60 }, 'a'), runAt({ nb_accuracy: 0.63 }, 'b')], p).kind).toBe('up');
    const flat = verdictOf([runAt({ nb_accuracy: 0.83 }, 'a'), runAt({ nb_accuracy: 0.84 }, 'b')], p);
    expect(flat.kind).toBe('flat');
    expect(verdictTextOf(flat)).toBe('ثبات');
  });

  it('count/lower: افت و بهبود لمس نادرست با واژهٔ واحد', () => {
    const p = { key: 'tr_wrong_taps', direction: 'lower' } as Primary;
    expect(verdictOf([runAt({ tr_wrong_taps: 2 }, 'a'), runAt({ tr_wrong_taps: 5 }, 'b')], p)).toEqual({ kind: 'down', deltaFa: '۳ لمس' });
    expect(verdictOf([runAt({ tr_wrong_taps: 5 }, 'a'), runAt({ tr_wrong_taps: 2 }, 'b')], p)).toEqual({ kind: 'up', deltaFa: '۳ لمس' });
  });

  it('امتیاز: تغییر کوچک معنادار، برابری ثبات', () => {
    const p = { key: 'score_raw', direction: 'higher' } as Primary;
    expect(verdictOf([runAt({ score_raw: 1240 }, 'a'), runAt({ score_raw: 1244 }, 'b')], p)).toEqual({ kind: 'up', deltaFa: '۴ امتیاز' });
    expect(verdictOf([runAt({ score_raw: 1240 }, 'a'), runAt({ score_raw: 1240 }, 'b')], p).kind).toBe('flat');
  });

  it('ناتمام و مقدار null در میانهٔ سری نادیده گرفته می‌شوند', () => {
    const series = [
      runAt({ srt_median_ms: 980 }, '2025-08-01T00:00:00Z'),
      runAt({ srt_median_ms: 500 }, '2025-08-15T00:00:00Z', 'abandoned'),
      { at: '2025-08-20T00:00:00Z', end_state: 'completed', metrics: {} },
      runAt({ srt_median_ms: 820 }, '2025-09-01T00:00:00Z')
    ];
    expect(verdictOf(series, { key: 'srt_median_ms', direction: 'lower' })).toEqual({ kind: 'up', deltaFa: '۱۶۰ میلی‌ثانیه' });
  });

  it('کمتر از دو نقطهٔ معتبر → kind:null؛ سری خالی هم همین', () => {
    expect(verdictOf([runAt({ srt_median_ms: 900 }, 'a')], { key: 'srt_median_ms', direction: 'lower' })).toEqual({ kind: null, deltaFa: null });
    expect(verdictOf([], { key: 'srt_median_ms', direction: 'lower' })).toEqual({ kind: null, deltaFa: null });
    expect(verdictOf([{ at: 'a', end_state: 'abandoned', metrics: { srt_median_ms: 1 } }], { key: 'srt_median_ms', direction: 'lower' })).toEqual({ kind: null, deltaFa: null });
  });

  it('higher: افزایش یعنی بهبود، کاهش یعنی افت', () => {
    const p = { key: 'pr_on_target_mean', direction: 'higher' } as Primary;
    expect(verdictOf([runAt({ pr_on_target_mean: 0.5 }, 'a'), runAt({ pr_on_target_mean: 0.9 }, 'b')], p).kind).toBe('up');
    expect(verdictOf([runAt({ pr_on_target_mean: 0.9 }, 'a'), runAt({ pr_on_target_mean: 0.5 }, 'b')], p).kind).toBe('down');
  });

  it('verdictFaOf — سه شکل چیپ', () => {
    expect(verdictTextOf({ kind: 'up', deltaFa: '۱۶۰ میلی‌ثانیه' })).toBe('بهبود ۱۶۰ میلی‌ثانیه');
    expect(verdictTextOf({ kind: 'down', deltaFa: '۳ لمس' })).toBe('افت ۳ لمس');
    expect(verdictTextOf({ kind: 'flat', deltaFa: 'ثبات' })).toBe('ثبات');
    expect(verdictTextOf({ kind: null, deltaFa: null })).toBe('ثبات');
  });
});

describe('progress-lines.js — نقاط اسپارک', () => {
  const p = { key: 'nb_accuracy', direction: 'higher' } as Primary;

  it('فقط اجرای کامل معتبر، x صعودی از صفر، y در بازهٔ ۰..۱۰۰', () => {
    const series = [
      runAt({ nb_accuracy: 0.62 }, '2025-08-01T00:00:00Z'),
      runAt({ nb_accuracy: 0.9 }, '2025-08-15T00:00:00Z', 'abandoned'),
      runAt({ nb_accuracy: 0.78 }, '2025-09-01T00:00:00Z')
    ];
    const pts = sparkOf(series, p);
    expect(pts).toEqual([{ x: 0, y: 0 }, { x: 100, y: 100 }]);
  });

  it('مقادیر برابر → خط افقی وسط؛ تک‌نقطه → [{x:0,y:50}]', () => {
    const equal = sparkOf([runAt({ nb_accuracy: 0.7 }, 'a'), runAt({ nb_accuracy: 0.7 }, 'b')], p);
    expect(equal).toEqual([{ x: 0, y: 50 }, { x: 100, y: 50 }]);
    expect(sparkOf([runAt({ nb_accuracy: 0.7 }, 'a')], p)).toEqual([{ x: 0, y: 50 }]);
    expect(sparkOf([], p)).toEqual([]);
  });
});

describe('progress-lines.js — خط دوز', () => {
  it('قالب کامل با میانگین اعشاری ممیز فارسی و تاریخ جلالی', () => {
    const report = {
      weeks: 12,
      totals: { runs: 18, minutes_total: 42, runs_per_week_avg: 1.5, last_run_at: '2025-09-12T10:30:00.000Z' }
    };
    expect(doseOf(report)).toBe('دوز: ۴۲ دقیقهٔ تمرین در ۱۲ هفتهٔ اخیر · میانگین ۱٫۵ اجرا در هفته · آخرین اجرا ۱۴۰۴/۰۶/۲۱');
  });

  it('میانگین صحیح، دوز صفر با شمار اجرا، و بی‌سابقه → null', () => {
    expect(doseOf({ weeks: 12, totals: { runs: 4, minutes_total: 42, runs_per_week_avg: 2, last_run_at: '2025-09-12T10:30:00.000Z' } }))
      .toBe('دوز: ۴۲ دقیقهٔ تمرین در ۱۲ هفتهٔ اخیر · میانگین ۲ اجرا در هفته · آخرین اجرا ۱۴۰۴/۰۶/۲۱');
    expect(doseOf({ weeks: 12, totals: { runs: 9, minutes_total: 0, runs_per_week_avg: 1, last_run_at: '2025-09-12T10:30:00.000Z' } }))
      .toContain('دوز: ۹ اجرا در ۱۲ هفتهٔ اخیر');
    expect(doseOf({ totals: { runs: 0 } })).toBeNull();
    expect(doseOf(null)).toBeNull();
  });
});

describe('progress-lines.js — جمله‌های روند و حالت‌های کم‌داده', () => {
  const GAME_CTX = {
    gameTitleOf: (slug: string) => (slug === 'spatial-nback-fa' ? 'حافظهٔ مکان' : slug === 'alertness-fa' ? 'چراغ واکنش' : slug),
    slugGroupOf: (slug: string) => (slug === 'spatial-nback-fa' || slug === 'sd-digits-fa' ? 'memory' : 'attention'),
    groupTitleOf: (gid: string) => (gid === 'memory' ? 'حافظه' : 'توجه')
  };

  const twoRuns = (metricsA: Record<string, number>, metricsB: Record<string, number>) => [
    runAt(metricsA, '2025-08-01T00:00:00Z'),
    runAt(metricsB, '2025-09-01T00:00:00Z')
  ];

  it('بی‌سابقه — جملهٔ خالی دقیق', () => {
    expect(summaryOf({ totals: { runs: 0 } })).toEqual(['هنوز نتیجه‌ای ثبت نشده است؛ اولین جلسه را از «حالت جلسه» اجرا کنید.']);
    expect(summaryOf(null)).toEqual(['هنوز نتیجه‌ای ثبت نشده است؛ اولین جلسه را از «حالت جلسه» اجرا کنید.']);
  });

  it('تک‌اجرا — هیچ بازی دو اجرای معتبر ندارد', () => {
    const report = {
      totals: { runs: 1, completed: 1 },
      games: [{ slug: 'alertness-fa', primary: { key: 'srt_median_ms', direction: 'lower' }, series: [runAt({ srt_median_ms: 900 }, '2025-08-01T00:00:00Z')] }]
    };
    expect(summaryOf(report)).toEqual(['تنها یک اجرا ثبت شده است؛ پس از دومین اجرا، روند اینجا نشان داده می‌شود.']);
  });

  it('فقط-ناتمام — جملهٔ دقیق با شمار اجراها', () => {
    const report = {
      totals: { runs: 3, completed: 0 },
      games: [{ slug: 'alertness-fa', primary: { key: 'srt_median_ms', direction: 'lower' }, series: [runAt({ srt_median_ms: 900 }, 'a', 'abandoned')] }]
    };
    expect(summaryOf(report)).toEqual(['تمام ۳ اجرای ثبت‌شده ناتمام مانده‌اند؛ ستون «وضعیت» جزئیات هر اجرا را نشان می‌دهد.']);
  });

  const TITLE_CTX = {
    gameTitleOf: (slug: string) => (slug === 'spatial-nback-fa' ? 'حافظهٔ مکان' : slug === 'alertness-fa' ? 'چراغ واکنش' : slug)
  };

  it('دو اجرا — جملهٔ بهبود با پسوند «بر پایهٔ دو اجرا» (lower: کاهش)', () => {
    const report = {
      weeks: 12,
      totals: { runs: 2, completed: 2 },
      games: [{ slug: 'alertness-fa', primary: { key: 'srt_median_ms', direction: 'lower' }, series: twoRuns({ srt_median_ms: 980 }, { srt_median_ms: 820 }) }]
    };
    expect(summaryOf(report, TITLE_CTX)).toEqual([
      'در چراغ واکنش روند بهبود دیده می‌شود: میانهٔ زمان واکنش (RT) از ۹۸۰ به ۸۲۰ میلی‌ثانیه کاهش یافته است. (بر پایهٔ دو اجرا)'
    ]);
  });

  it('درصد و افت — الگوهای ج۱ و ج۴ با واحد درصد روی هر دو مقدار', () => {
    const up = {
      totals: { runs: 2, completed: 2 },
      games: [{ slug: 'spatial-nback-fa', primary: { key: 'nb_accuracy', direction: 'higher' }, series: twoRuns({ nb_accuracy: 0.62 }, { nb_accuracy: 0.78 }) }]
    };
    expect(summaryOf(up, TITLE_CTX)[0]).toBe('در حافظهٔ مکان روند بهبود دیده می‌شود: دقت ان‌بک از ۶۲٪ به ۷۸٪ رسیده است. (بر پایهٔ دو اجرا)');
    const down = {
      totals: { runs: 2, completed: 2 },
      games: [{ slug: 'spatial-nback-fa', primary: { key: 'nb_accuracy', direction: 'higher' }, series: twoRuns({ nb_accuracy: 0.78 }, { nb_accuracy: 0.62 }) }]
    };
    expect(summaryOf(down, TITLE_CTX)[0]).toBe('در حافظهٔ مکان افت دیده می‌شود: دقت ان‌بک از ۷۸٪ به ۶۲٪ رسیده است. (بر پایهٔ دو اجرا)');
    const lowerDown = {
      totals: { runs: 2, completed: 2 },
      games: [{ slug: 'trail-fa', primary: { key: 'tr_wrong_taps', direction: 'lower' }, series: twoRuns({ tr_wrong_taps: 3 }, { tr_wrong_taps: 7 }) }]
    };
    expect(summaryOf(lowerDown, TITLE_CTX)[0]).toBe('در trail-fa افت دیده می‌شود: خطای لمس نادرست مسیر از ۳ به ۷ افزایش یافته است. (بر پایهٔ دو اجرا)');
  });

  it('scope — یک بازی رونددار در گروه → عنوان گروه؛ دو بازی هم‌گروه → عنوان بازی', () => {
    const one = {
      totals: { runs: 2, completed: 2 },
      games: [{ slug: 'spatial-nback-fa', primary: { key: 'nb_accuracy', direction: 'higher' }, series: twoRuns({ nb_accuracy: 0.62 }, { nb_accuracy: 0.78 }) }]
    };
    expect(summaryOf(one, GAME_CTX)[0].startsWith('در حافظه ')).toBe(true);
    const two = {
      totals: { runs: 4, completed: 4 },
      games: [
        { slug: 'spatial-nback-fa', primary: { key: 'nb_accuracy', direction: 'higher' }, series: twoRuns({ nb_accuracy: 0.62 }, { nb_accuracy: 0.78 }) },
        { slug: 'sd-digits-fa', primary: { key: 'score_raw', direction: 'higher' }, series: twoRuns({ score_raw: 1000 }, { score_raw: 1200 }) }
      ]
    };
    const sentences = summaryOf(two, GAME_CTX);
    expect(sentences.some((s) => s.startsWith('در حافظهٔ مکان '))).toBe(true);
    expect(sentences.some((s) => s.startsWith('در sd-digits-fa '))).toBe(true);
  });

  it('همه‌ثبات — جملهٔ ج۵ وقتی هیچ حکمی تولید نشد', () => {
    const report = {
      totals: { runs: 2, completed: 2 },
      games: [{ slug: 'alertness-fa', primary: { key: 'srt_median_ms', direction: 'lower' }, series: twoRuns({ srt_median_ms: 900 }, { srt_median_ms: 905 }) }]
    };
    expect(summaryOf(report, GAME_CTX)).toEqual(['تغییر معناداری در سنجه‌های این بازه دیده نمی‌شود.']);
  });

  it('کلید score_raw از score_raw سطح ردیف هم می‌خواند — روند تمرین‌های باشگاه (۴۰ sd) بدون metrics.score_raw', () => {
    const series = [
      { at: '2025-08-01T00:00:00Z', end_state: 'completed', score_raw: 1000, metrics: {} },
      { at: '2025-09-01T00:00:00Z', end_state: 'completed', score_raw: 1200, metrics: {} }
    ];
    expect(valueOf(series[0], 'score_raw')).toBe(1000);
    const report = {
      totals: { runs: 2, completed: 2 },
      games: [{ slug: 'sd-digits-fa', primary: { key: 'score_raw', direction: 'higher' }, series }]
    };
    expect(summaryOf(report, TITLE_CTX)).toEqual([
      'در sd-digits-fa روند بهبود دیده می‌شود: امتیاز تمرین از ۱۰۰۰ به ۱۲۰۰ رسیده است. (بر پایهٔ دو اجرا)'
    ]);
  });

  it('سقف سه جمله — چهار بازی رونددار حداکثر سه جمله می‌دهند؛ بهبودها پیش از افت‌ها', () => {
    const games = [
      { slug: 'alertness-fa', primary: { key: 'srt_median_ms', direction: 'lower' }, series: twoRuns({ srt_median_ms: 900 }, { srt_median_ms: 700 }) },
      { slug: 'spatial-nback-fa', primary: { key: 'nb_accuracy', direction: 'higher' }, series: twoRuns({ nb_accuracy: 0.5 }, { nb_accuracy: 0.8 }) },
      { slug: 'trail-fa', primary: { key: 'tr_wrong_taps', direction: 'lower' }, series: twoRuns({ tr_wrong_taps: 2 }, { tr_wrong_taps: 6 }) },
      { slug: 'vigilance-fa', primary: { key: 'vg_inhib_rate', direction: 'higher' }, series: twoRuns({ vg_inhib_rate: 0.9 }, { vg_inhib_rate: 0.4 }) }
    ];
    const out = summaryOf({ totals: { runs: 8, completed: 8 }, games }, GAME_CTX);
    expect(out.length).toBe(3);
    expect(out[0].startsWith('در ')).toBe(true);
    const ups = out.filter((s) => s.includes('روند بهبود'));
    const downs = out.filter((s) => s.includes('افت دیده'));
    expect(ups.length).toBeGreaterThanOrEqual(1);
    const firstDownIdx = out.findIndex((s) => downs.includes(s));
    const lastUpIdx = out.map((s, i) => (ups.includes(s) ? i : -1)).reduce((a, b) => Math.max(a, b), -1);
    if (downs.length > 0 && ups.length > 0) expect(lastUpIdx).toBeLessThan(firstDownIdx);
  });
});
