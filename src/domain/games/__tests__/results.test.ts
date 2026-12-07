import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import {
  aggregateActivity,
  attemptMetricsOf,
  activityLineFa,
  combineSessionActivities,
  metricDeltaOf,
  overallTrendFa,
  scoreActivityForAge,
  sessionLineFa,
  sessionTrendOf,
  stageShiftOf,
  trendLineFa,
  RESULTS_DISCLAIMER_FA,
  type ActivityAggregate,
  type ActivityMetricValue,
  type ActivityStageInfo,
  type AgeScoredActivity,
  type MetricDelta
} from '../results';
import { FORBIDDEN_TEXT_PATTERNS, scoreAttempt } from '../pure';
import type { GameKind } from '../registry';
import type { MetricUnit, MissionConfig, MissionItem } from '../types';

function missionOf(game: string, items: MissionItem[]): MissionConfig {
  return { id: 'm1', game, goal: 'g', metric: 'm', items } as unknown as MissionConfig;
}

function metricOf(id: string, value: number | null, unit: MetricUnit = 'percent', higher = true): ActivityMetricValue {
  return { metric_id: id, title_fa: id, value, unit, higher_is_better: higher, probe_count: 2, defined: value !== null };
}

function baseAgg(kind: GameKind = 'nback'): ActivityAggregate {
  return {
    kind,
    mission_ref: 'm1',
    mission_title_fa: 'فعالیت آزمون',
    activity_index: null,
    attempt_count: 2,
    probe_count: 2,
    metrics: [],
    zero_denominator: [],
    rt: { median: null, mean: null, sd: null, cv: null, count: 0 },
    stage: null
  };
}

function agedOf(bandScore: number | null, index: number | null = null, kind: GameKind = 'nback', attemptCount = 2): AgeScoredActivity {
  return {
    ...baseAgg(kind),
    activity_index: index,
    attempt_count: attemptCount,
    band_score: bandScore,
    band_label_fa: null,
    age_band: '7-12',
    age_assumed: false,
    age_clamped: false,
    age_out_of_band: false
  };
}

function handAged(kind: GameKind, metrics: ActivityMetricValue[], age: number | null, rtCount = 0, rtCv: number | null = null): AgeScoredActivity {
  const agg: ActivityAggregate = {
    ...baseAgg(kind),
    metrics,
    rt: { median: null, mean: null, sd: null, cv: rtCv, count: rtCount }
  };
  return scoreActivityForAge(agg, age);
}

describe('تحویل الف — سنجه‌های هر تلاش (attemptMetricsOf)', () => {
  it('تلاش گو/نوگو: accuracy و rt_ms و is_go و commission با واحد درست', () => {
    const m = missionOf('gonogo', [{ id: 'g1', phase: 'probe', type: 'touch_report', correct_touch: true }]);
    const scored = scoreAttempt(m.items[0], m, { touched: true, premature_count: 2, window_ms: 1500 }, 500);
    const rows = attemptMetricsOf(scored, { presented_at_ms: 10, premature_count: 2, window_ms: 1500 });
    const val = (k: string) => rows.find((r) => r.key === k)?.value ?? null;
    expect(val('accuracy')).toBe(1);
    expect(val('rt_ms')).toBe(500);
    expect(val('is_go')).toBe(1);
    expect(val('commission')).toBe(0);
    expect(val('omission')).toBe(0);
    expect(val('premature_count')).toBe(2);
    expect(val('window_ms')).toBe(1500);
    expect(rows.find((r) => r.key === 'rt_ms')!.unit).toBe('ms');
    expect(rows.find((r) => r.key === 'accuracy')!.unit).toBe('ratio');
  });

  it('RT زیر کف: rt_ms تهی ولی accuracy می‌ماند؛ schulte: used_ms پر می‌شود', () => {
    const m = missionOf('gonogo', [{ id: 'g1', phase: 'probe', type: 'touch_report', correct_touch: true }]);
    const subFloor = scoreAttempt(m.items[0], m, { touched: true }, 50);
    expect(attemptMetricsOf(subFloor, null).find((r) => r.key === 'rt_ms')!.value).toBeNull();
    const sm = missionOf('schulte', [{ id: 's1', phase: 'probe', type: 'schulte', correct: [0, 1], stim: { cols: 1, rows: 2, grid: [{ n: 1 }, { n: 2 }] } }]);
    const su = scoreAttempt(sm.items[0], sm, { order: [0, 1], used_ms: 42000, error_count: 1 }, null);
    const rows = attemptMetricsOf(su, null);
    expect(rows.find((r) => r.key === 'used_ms')!.value).toBe(42000);
    expect(rows.find((r) => r.key === 'schulte_acc')!.value).toBe(1);
    expect(rows.find((r) => r.key === 'schulte_errors')!.value).toBe(1);
  });
});

describe('تحویل ب — تجمیع فعالیت (aggregateActivity)', () => {
  it('تلاش خالی: بدون استثنا، همهٔ سنجه‌ها defined=false، rt.count صفر، امتیاز تهی، zero_denominator پرچم‌دار', () => {
    const agg = aggregateActivity({ kind: 'gonogo', mission_ref: 'm1', mission_title_fa: null, scored: [], evidence: [], stage: null });
    expect(agg.attempt_count).toBe(0);
    expect(agg.probe_count).toBe(0);
    expect(agg.metrics.length).toBeGreaterThan(0);
    const pctMetrics = agg.metrics.filter((x) => x.unit === 'percent');
    expect(pctMetrics.length).toBeGreaterThan(0);
    expect(pctMetrics.every((x) => !x.defined && x.value === null)).toBe(true);
    expect(agg.metrics.filter((x) => x.unit === 'count').every((x) => x.value === 0)).toBe(true);
    expect(agg.rt.count).toBe(0);
    expect(agg.zero_denominator.length).toBeGreaterThan(0);
    const aged = scoreActivityForAge(agg, 8);
    expect(aged.band_score).toBeNull();
    expect(aged.band_label_fa).toBeNull();
  });

  it('تک‌تلاش گوی درست: correct_go_pct=۱۰۰، بازداری تهی با یادداشت، امتیاز با بازتوزیع وزن=۱۰۰', () => {
    const m = missionOf('gonogo', [{ id: 'g1', phase: 'probe', type: 'touch_report', correct_touch: true }]);
    const scored = [scoreAttempt(m.items[0], m, { touched: true }, 500)];
    const agg = aggregateActivity({ kind: 'gonogo', mission_ref: 'm1', mission_title_fa: null, scored, evidence: [], stage: null });
    const go = agg.metrics.find((x) => x.metric_id === 'correct_go_pct_gonogo')!;
    const nogo = agg.metrics.find((x) => x.metric_id === 'correct_nogo_pct_gonogo')!;
    expect(go.defined).toBe(true);
    expect(go.value).toBe(100);
    expect(nogo.defined).toBe(false);
    expect(nogo.value).toBeNull();
    expect(agg.zero_denominator.some((x) => x.includes('nogo=0'))).toBe(true);
    const aged = scoreActivityForAge(agg, null);
    expect(aged.band_score).toBe(100);
    expect(aged.band_label_fa).toBe('تسلط پایدار');
  });

  it('فیلتر RT: پاسخ زیر کف از آمارهٔ زمان حذف ولی در دقت می‌ماند', () => {
    const m = missionOf('gonogo', [
      { id: 'g1', phase: 'probe', type: 'touch_report', correct_touch: true },
      { id: 'g2', phase: 'probe', type: 'touch_report', correct_touch: true },
      { id: 'g3', phase: 'probe', type: 'touch_report', correct_touch: true },
      { id: 'g4', phase: 'probe', type: 'touch_report', correct_touch: true },
      { id: 'g5', phase: 'probe', type: 'touch_report', correct_touch: true },
      { id: 'g6', phase: 'probe', type: 'touch_report', correct_touch: true }
    ]);
    const rts = [400, 420, 440, 460, 480, 50];
    const scored = m.items.map((it, i) => scoreAttempt(it, m, { touched: true }, rts[i]));
    const agg = aggregateActivity({ kind: 'gonogo', mission_ref: 'm1', mission_title_fa: null, scored, evidence: [], stage: null });
    expect(agg.rt.count).toBe(5);
    expect(agg.rt.median).toBe(440);
    const acc = agg.metrics.find((x) => x.metric_id === 'accuracy_gonogo')!;
    expect(acc.value).toBe(100);
  });

  it('قطعیت و خلوص: دو اجرا بایت‌به‌بایت یکسان؛ هیچ Date.now یا Math.random در results.ts', () => {
    const m = missionOf('gonogo', [
      { id: 'g1', phase: 'probe', type: 'touch_report', correct_touch: true },
      { id: 'g2', phase: 'probe', type: 'touch_report', correct_touch: true },
      { id: 'n1', phase: 'probe', type: 'touch_report', correct_touch: false },
      { id: 'n2', phase: 'probe', type: 'touch_report', correct_touch: false }
    ]);
    const build = () => {
      const scored = [
        scoreAttempt(m.items[0], m, { touched: true }, 420),
        scoreAttempt(m.items[1], m, { touched: true }, 460),
        scoreAttempt(m.items[2], m, { touched: false }, null),
        scoreAttempt(m.items[3], m, { touched: false }, null)
      ];
      return aggregateActivity({ kind: 'gonogo', mission_ref: 'm1', mission_title_fa: 'نگهبان سیاره', scored, evidence: [], stage: { id: 's1', index: 1, title_fa: 'گرم‌کردن', passed: true, stars: 2 } });
    };
    expect(JSON.stringify(build())).toBe(JSON.stringify(build()));
    const src = readFileSync(new URL('../results.ts', import.meta.url), 'utf8');
    expect(src.includes('Date.now')).toBe(false);
    expect(src.includes('Math.random')).toBe(false);
  });
});

describe('تحویل ج — لنگرهای دقیق نمرهٔ سنی', () => {
  it('دقت ۶۵→۶۰ و ۷۸→۷۵ و ۸۸→۹۰ روی ان‌بک با مؤلفهٔ اصلی تنها', () => {
    const mk = (acc: number) => handAged('nback', [
      metricOf('accuracy_nback', acc),
      metricOf('nback_match_pct', 100)
    ], 8);
    expect(mk(65).band_score).toBe(60);
    expect(mk(78).band_score).toBe(75);
    expect(mk(88).band_score).toBe(90);
  });

  it('گو/نوگو با جفت لنگر خودش: (۷۰،۶۰) با کمیسیون صفر → ۶۶٫۶۷ و (۹۰،۸۵) → ۹۰', () => {
    const mk = (go: number, nogo: number) => handAged('gonogo', [
      metricOf('correct_go_pct_gonogo', go),
      metricOf('correct_nogo_pct_gonogo', nogo),
      metricOf('commission_pct_gonogo', 0, 'percent', false)
    ], 8);
    expect(mk(70, 60).band_score).toBe(66.67);
    expect(mk(90, 85).band_score).toBe(90);
  });

  it('نردبان دنباله: کورسی span_max=۴ → ۷۰؛ بازهٔ عددی span_max=۶ → ۸۵؛ تهی → مؤلفهٔ اصلی تهی و بازتوزیع', () => {
    const corsi = handAged('corsi', [metricOf('corsi_span_max', 4, 'score')], 8);
    expect(corsi.band_score).toBe(70);
    const span = handAged('span', [metricOf('digitspan_span_max', 6, 'score')], 8);
    expect(span.band_score).toBe(85);
    const empty = handAged('corsi', [metricOf('corsi_span_max', null, 'score'), metricOf('accuracy_corsi', 65)], 8);
    expect(empty.band_score).toBe(60);
    const noneAtAll = handAged('numline', [], 8);
    expect(noneAtAll.band_score).toBeNull();
    expect(noneAtAll.band_label_fa).toBeNull();
  });

  it('گیت ان‌بک: دقت ۹۰ با hit=۴۰ → سقف ۵۵؛ hit=۶۰ → بدون سقف', () => {
    const gated = handAged('nback', [
      metricOf('accuracy_nback', 90),
      metricOf('nback_match_pct', 40)
    ], 8);
    expect(gated.band_score).toBe(55);
    const open = handAged('nback', [
      metricOf('accuracy_nback', 90),
      metricOf('nback_match_pct', 60)
    ], 8);
    expect(open.band_score).toBe(91.67);
  });

  it('لنگر CV هم‌تراز با گیت کیفیت (P1-4) — مرز CV_OK=۰٫۳۵ به ۹۰ و CV_WATCH=۰٫۵ به مرز هشدار ۵۰', () => {
    const stabOf = (age: number | null, cv: number): number | null =>
      handAged('stroop', [metricOf('accuracy_stroop', 80)], age, 8, cv).band_score;
    expect(stabOf(8, 0.35)).toBe(79.5);
    expect(stabOf(8, 0.5)).toBe(74.5);
    expect(stabOf(8, 0.7)).toBe(72);
    expect(stabOf(5, 0.35)).toBe(79.5);
    expect(stabOf(5, 0.45)).toBe(79.5);
    expect(stabOf(5, 0.6)).toBe(74.5);
    expect(stabOf(8, 0.4)).toBe(77.83);
    expect(stabOf(5, 0.4)).toBe(79.5);
    expect(stabOf(8, 0.2)).toBe(79.5);
    expect(stabOf(5, 0.7)).toBeLessThanOrEqual(stabOf(8, 0.5)!);
  });

  it('کف شمار RT برای مؤلفهٔ پایداری: کمتر از ۵ زمان واکنش معتبر → مؤلفه تهی و وزن بازتوزیع', () => {
    const thin = handAged('stroop', [metricOf('accuracy_stroop', 80)], 8, 4, 0.2);
    expect(thin.band_score).toBe(78);
  });

  it('بازتوزیع وزن: خط عدد با دقت ۸۰ و خطای میانگین ۲ → (۰٫۷×۷۸ + ۰٫۲×۹۱) ÷ ۰٫۹ = ۸۰٫۸۹؛ همهٔ مؤلفه‌ها تهی → تهی', () => {
    const items: MissionItem[] = [];
    for (let i = 0; i < 8; i++) items.push({ id: 'p' + i, phase: 'probe', type: 'numline', correct: 50, range: [0, 100] });
    items.push({ id: 'w1', phase: 'probe', type: 'numline', correct: 50, range: [0, 100] });
    items.push({ id: 'w2', phase: 'probe', type: 'numline', correct: 50, range: [0, 100] });
    const m = missionOf('numline', items);
    const chosen = [50, 50, 50, 50, 50, 50, 50, 50, 60, 40];
    const scored = m.items.map((it, i) => scoreAttempt(it, m, { chosen: chosen[i] }, 800 + i * 10));
    const agg = aggregateActivity({ kind: 'numline', mission_ref: 'm1', mission_title_fa: 'جادهٔ اعداد', scored, evidence: [], stage: null });
    const acc = agg.metrics.find((x) => x.metric_id === 'accuracy_numline')!;
    const err = agg.metrics.find((x) => x.metric_id === 'pct_error_numline')!;
    expect(acc.value).toBe(80);
    expect(err.value).toBe(2);
    const aged = scoreActivityForAge(agg, 8);
    expect(aged.band_score).toBe(80.89);
    const empty = handAged('numline', [], 8);
    expect(empty.band_score).toBeNull();
  });

  it('کورسی واقعی: بلندترین دنبالهٔ کامل از تلاش‌های پروب = ۳', () => {
    const m = missionOf('corsi', [
      { id: 'c1', phase: 'probe', type: 'corsi', correct: [1, 2], stim: { seq: [1, 2] } },
      { id: 'c2', phase: 'probe', type: 'corsi', correct: [1, 2, 3], stim: { seq: [1, 2, 3] } },
      { id: 'c3', phase: 'probe', type: 'corsi', correct: [1, 2, 3, 4], stim: { seq: [1, 2, 3, 4] } }
    ]);
    const scored = [
      scoreAttempt(m.items[0], m, { order: [1, 2] }, null),
      scoreAttempt(m.items[1], m, { order: [1, 2, 3] }, null),
      scoreAttempt(m.items[2], m, { order: [1, 2, 4] }, null)
    ];
    const agg = aggregateActivity({ kind: 'corsi', mission_ref: 'm1', mission_title_fa: null, scored, evidence: [], stage: null });
    expect(agg.metrics.find((x) => x.metric_id === 'corsi_span_max')!.value).toBe(3);
    expect(agg.metrics.find((x) => x.metric_id === 'accuracy_corsi')!.value).toBe(66.67);
  });
});

describe('تحویل ج — سن نامعلوم، کلمپ زیر ۴ و صداقت باند نوجوان (P2-4)', () => {
  it('سن تهی: باند ۷ تا ۱۲ و age_assumed=true؛ سن ۳: کلمپ؛ سن ۱۳ و ۲۵: پرچم خارج از باند روی نردبان ۷ تا ۱۲؛ سن ۸ و NaN: عادی', () => {
    const agg = handAged('scan', [metricOf('accuracy_scan', 80)], null);
    expect(agg.age_band).toBe('7-12');
    expect(agg.age_assumed).toBe(true);
    expect(agg.age_clamped).toBe(false);
    expect(agg.age_out_of_band).toBe(false);
    const young = handAged('scan', [metricOf('accuracy_scan', 80)], 3);
    expect(young.age_band).toBe('4-6');
    expect(young.age_clamped).toBe(true);
    expect(young.age_assumed).toBe(true);
    expect(young.age_out_of_band).toBe(false);
    const teen = handAged('scan', [metricOf('accuracy_scan', 80)], 13);
    expect(teen.age_band).toBe('7-12');
    expect(teen.age_clamped).toBe(false);
    expect(teen.age_assumed).toBe(false);
    expect(teen.age_out_of_band).toBe(true);
    const adult = handAged('scan', [metricOf('accuracy_scan', 80)], 25);
    expect(adult.age_band).toBe('7-12');
    expect(adult.age_out_of_band).toBe(true);
    const nanAge = handAged('scan', [metricOf('accuracy_scan', 80)], NaN);
    expect(nanAge.age_band).toBe('7-12');
    expect(nanAge.age_clamped).toBe(false);
    expect(nanAge.age_out_of_band).toBe(false);
    const normal = handAged('scan', [metricOf('accuracy_scan', 80)], 8);
    expect(normal.age_assumed).toBe(false);
    expect(normal.age_clamped).toBe(false);
    expect(normal.age_out_of_band).toBe(false);
  });

  it('خط جلسه با سن تهی: «باند سنی ثبت‌نشده — مبنای محاسبه: نردبان ۷ تا ۱۲ سال»', () => {
    const activity = handAged('scan', [metricOf('accuracy_scan', 80)], null);
    const result = combineSessionActivities({ activities: [activity], purpose: 'training', validity: 'valid', quality_verdict: 'explainable', age: null });
    const line = sessionLineFa(result, null);
    expect(line).toContain('باند سنی ثبت‌نشده — مبنای محاسبه: نردبان ۷ تا ۱۲ سال');
    const clampedResult = combineSessionActivities({ activities: [handAged('scan', [metricOf('accuracy_scan', 80)], 3)], purpose: 'training', validity: 'valid', quality_verdict: 'explainable', age: 3 });
    expect(sessionLineFa(clampedResult, null)).toContain('کلمپ شد');
  });

  it('نوجوان ۱۳+ روی نردبان ۷ تا ۱۲ می‌ماند اما با خط صادق «خارج از باند مرجع» — بدون ادعای کلمپ و بدون پیام ثبت‌نشده (P2-3)', () => {
    const teen = handAged('scan', [metricOf('accuracy_scan', 80)], 14);
    const result = combineSessionActivities({ activities: [teen], purpose: 'training', validity: 'valid', quality_verdict: 'explainable', age: 14 });
    expect(result.age_out_of_band).toBe(true);
    const line = sessionLineFa(result, null);
    expect(line).toContain('باند سنی ۷ تا ۱۲ سال');
    expect(line).toContain('خارج از باند مرجع ۴ تا ۱۲');
    expect(line).not.toContain('کلمپ');
    expect(line).not.toContain('ثبت‌نشده');
    expect(/[0-9]/.test(line)).toBe(false);
  });
});

describe('تحویل ب — تجمیع جلسهٔ چندفعالیتی (combineSessionActivities)', () => {
  it('دو فعالیت ۷۰ و ۸۰ → میانگین هم‌وزن ۷۵ با برچسب «تثبیت‌شده»', () => {
    const result = combineSessionActivities({ activities: [agedOf(70, 0), agedOf(80, 1)], purpose: 'training', validity: 'valid', quality_verdict: 'explainable', age: 8 });
    expect(result.composite_score).toBe(75);
    expect(result.composite_label_fa).toBe('تثبیت‌شده');
    expect(result.activity_count).toBe(2);
    expect(result.attempt_count).toBe(4);
  });

  it('سه فعالیت که یکی بی‌امتیاز است: میانگین دوتا و activity_count=۳', () => {
    const result = combineSessionActivities({ activities: [agedOf(70, null), agedOf(null, null), agedOf(80, null)], purpose: 'training', validity: 'valid', quality_verdict: 'explainable', age: 8 });
    expect(result.composite_score).toBe(75);
    expect(result.activity_count).toBe(3);
    expect(result.attempt_count).toBe(6);
  });

  it('مرتب‌سازی با activity_index: ورودی ۲،۰،۱ → خروجی مرتب ۰،۱،۲', () => {
    const result = combineSessionActivities({ activities: [agedOf(70, 2), agedOf(60, 0), agedOf(80, 1)], purpose: 'training', validity: 'valid', quality_verdict: 'explainable', age: 8 });
    expect(result.activities.map((a) => a.band_score)).toEqual([60, 80, 70]);
    expect(result.activities.map((a) => a.activity_index)).toEqual([0, 1, 2]);
  });
});

describe('تحویل د — روند (metricDeltaOf و sessionTrendOf)', () => {
  it('جهت درست برای higher_is_better درست/نادرست', () => {
    expect(metricDeltaOf(81, 72, true, 0.5)).toEqual({ change: 9, direction: 'improved' });
    expect(metricDeltaOf(740, 810, false, 25)).toEqual({ change: -70, direction: 'improved' });
    expect(metricDeltaOf(70, 75, true, 0.5)).toEqual({ change: -5, direction: 'declined' });
    expect(metricDeltaOf(80.4, 80, true, 0.5)).toEqual({ change: 0.4, direction: 'stable' });
    expect(metricDeltaOf(4, 5, true, 0)).toEqual({ change: -1, direction: 'declined' });
  });

  it('جلسهٔ قبلی تهی → آرایهٔ روند خالی؛ سنجهٔ تعریف‌نشده در قبل → از روند حذف', () => {
    const current = combineSessionActivities({ activities: [handAged('nback', [metricOf('accuracy_nback', 81)], 8)], purpose: 'training', validity: 'valid', quality_verdict: 'explainable', age: 8 });
    expect(sessionTrendOf(current, null, 0.5)).toEqual([]);
    const previous = combineSessionActivities({ activities: [handAged('nback', [metricOf('nback_match_pct', 100)], 8)], purpose: 'training', validity: 'valid', quality_verdict: 'explainable', age: 8 });
    expect(sessionTrendOf(current, previous, 0.5)).toEqual([]);
  });

  it('روند درون‌kind: دقت ۷۲ به ۸۱ → بهبود ۹ واحد؛ بین‌kind مقایسه نمی‌شود', () => {
    const current = combineSessionActivities({ activities: [handAged('nback', [metricOf('accuracy_nback', 81)], 8)], purpose: 'training', validity: 'valid', quality_verdict: 'explainable', age: 8 });
    const previous = combineSessionActivities({ activities: [handAged('nback', [metricOf('accuracy_nback', 72)], 8)], purpose: 'training', validity: 'valid', quality_verdict: 'explainable', age: 8 });
    const deltas = sessionTrendOf(current, previous, 0.5);
    expect(deltas.length).toBe(1);
    expect(deltas[0].metric_id).toBe('accuracy_nback');
    expect(deltas[0].direction).toBe('improved');
    expect(deltas[0].change).toBe(9);
    const crossKind = combineSessionActivities({ activities: [handAged('scan', [metricOf('accuracy_nback', 100)], 8)], purpose: 'training', validity: 'valid', quality_verdict: 'explainable', age: 8 });
    expect(sessionTrendOf(current, crossKind, 0.5)).toEqual([]);
  });

  it('روند کلی جلسه: ۶۸ به ۷۴ → «نسبت به جلسهٔ قبل ۶ واحد بالاتر»', () => {
    const current = combineSessionActivities({ activities: [agedOf(74, null)], purpose: 'training', validity: 'valid', quality_verdict: 'explainable', age: 8 });
    const previous = combineSessionActivities({ activities: [agedOf(68, null)], purpose: 'training', validity: 'valid', quality_verdict: 'explainable', age: 8 });
    expect(overallTrendFa(current, previous)).toBe('نسبت به جلسهٔ قبل ۶ واحد بالاتر');
    expect(overallTrendFa(current, null)).toBeNull();
  });
});

describe('تحویل د — روند مرحله-آگاه (P1-5)', () => {
  const stageOf = (id: string, index: number, title: string): ActivityStageInfo => ({ id, index, title_fa: title, passed: true, stars: 2 });
  const build = (acts: AgeScoredActivity[]) =>
    combineSessionActivities({ activities: acts, purpose: 'training', validity: 'valid', quality_verdict: 'explainable', age: 8 });

  it('تشخیص جابه‌جایی مرحله — هم‌شناسه=same، بالاتر=rose، پایین‌تر=fell، غایب=unknown', () => {
    const s1 = stageOf('s1', 1, 'گرم‌کردن');
    const s2 = stageOf('s2', 2, 'تمرین');
    expect(stageShiftOf(s2, s1)).toBe('rose');
    expect(stageShiftOf(s1, s2)).toBe('fell');
    expect(stageShiftOf(s2, stageOf('s2', 2, 'تمرین'))).toBe('same');
    expect(stageShiftOf(null, s1)).toBe('unknown');
    expect(stageShiftOf(s2, null)).toBe('unknown');
    expect(stageShiftOf(null, null)).toBe('unknown');
  });

  it('روند درون‌kind با گذر به مرحلهٔ دشوارتر: دلتا ثبت می‌شود ولی ادعای «کمتر از جلسهٔ قبل» نمی‌سازد', () => {
    const cur = handAged('nback', [metricOf('accuracy_nback', 76)], 8);
    cur.stage = stageOf('s2', 2, 'تمرین');
    const prev = handAged('nback', [metricOf('accuracy_nback', 81)], 8);
    prev.stage = stageOf('s1', 1, 'گرم‌کردن');
    const deltas = sessionTrendOf(build([cur]), build([prev]), 0.5);
    expect(deltas.length).toBe(1);
    expect(deltas[0].difficulty_shift).toBe('rose');
    expect(deltas[0].direction).toBe('declined');
    expect(deltas[0].change).toBe(-5);
    const line = trendLineFa(deltas[0]);
    expect(line).toContain('مرحلهٔ دشوارتری');
    expect(line).not.toContain('کمتر از جلسهٔ قبل');
    expect(line).not.toContain('پرچم کیفیت');
    expect(/[0-9]/.test(line)).toBe(false);
  });

  it('هم‌مرحله ادعای افت می‌ماند؛ بی‌مرحله (unknown) دیگر ادعای «کمتر از جلسهٔ قبل» نمی‌سازد — خط خنثی صادق (P2-2)', () => {
    const cur = handAged('nback', [metricOf('accuracy_nback', 76)], 8);
    cur.stage = stageOf('s2', 2, 'تمرین');
    const prev = handAged('nback', [metricOf('accuracy_nback', 81)], 8);
    prev.stage = stageOf('s2', 2, 'تمرین');
    const sameDeltas = sessionTrendOf(build([cur]), build([prev]), 0.5);
    expect(sameDeltas[0].difficulty_shift).toBe('same');
    const sameLine = trendLineFa(sameDeltas[0]);
    expect(sameLine).toContain('کمتر از جلسهٔ قبل');
    const bareCur = handAged('nback', [metricOf('accuracy_nback', 76)], 8);
    const barePrev = handAged('nback', [metricOf('accuracy_nback', 81)], 8);
    const bareDeltas = sessionTrendOf(build([bareCur]), build([barePrev]), 0.5);
    expect(bareDeltas[0].difficulty_shift).toBe('unknown');
    const bareLine = trendLineFa(bareDeltas[0]);
    expect(bareLine).toContain('بدون مرحلهٔ ثبت‌شده');
    expect(bareLine).toContain('مقایسهٔ روند معنادار نیست');
    expect(bareLine).not.toContain('کمتر از جلسهٔ قبل');
    expect(bareLine).not.toContain('پرچم کیفیت');
    expect(/[0-9]/.test(bareLine)).toBe(false);
  });

  it('بازتولید موج ۲ — مقایسهٔ بین‌مود ۷۰ به ۵۵ بدون stage: خط روند و روند کلی هر دو خنثی‌اند، نه «افت»', () => {
    const cur = handAged('nback', [metricOf('accuracy_nback', 55)], 8);
    const prev = handAged('nback', [metricOf('accuracy_nback', 70)], 8);
    prev.stage = stageOf('s3', 3, 'ارزیابی بی‌مرحله — قبلی مرحله‌دار');
    const deltas = sessionTrendOf(build([cur]), build([prev]), 0.5);
    expect(deltas[0].direction).toBe('declined');
    expect(deltas[0].difficulty_shift).toBe('unknown');
    const line = trendLineFa(deltas[0]);
    expect(line).toContain('مقایسهٔ روند معنادار نیست');
    expect(line).not.toContain('کمتر از جلسهٔ قبل');
    expect(line).not.toContain('پایین‌تر');
    const overall = overallTrendFa(build([cur]), build([prev]));
    expect(overall).toBe('جلسه‌ها در مرحلهٔ متفاوت یا بدون مرحلهٔ ثبت‌شده اجرا شده‌اند — مقایسهٔ عددی روند معنادار نیست؛ روند فقط بین دو جلسهٔ هم‌مرحله خوانده می‌شود.');
  });

  it('روند کلی: افت امتیاز با دشوارترشدن مرحله ادعای «پایین‌تر» نمی‌شود؛ بهبود روی مرحلهٔ دشوارتر واقعی می‌ماند', () => {
    const cur = agedOf(64, 0);
    cur.stage = stageOf('s2', 2, 'تمرین');
    const prev = agedOf(70, 0);
    prev.stage = stageOf('s1', 1, 'گرم‌کردن');
    expect(overallTrendFa(build([cur]), build([prev])))
      .toBe('مرحلهٔ تکلیف نسبت به جلسهٔ قبل دشوارتر شد — مقایسهٔ عددی روند بی‌معناست؛ روند فقط بین دو جلسهٔ هم‌مرحله خوانده می‌شود.');
    const curSame = agedOf(64, 0);
    curSame.stage = stageOf('s2', 2, 'تمرین');
    const prevSame = agedOf(70, 0);
    prevSame.stage = stageOf('s2', 2, 'تمرین');
    expect(overallTrendFa(build([curSame]), build([prevSame]))).toBe('نسبت به جلسهٔ قبل ۶ واحد پایین‌تر');
    const curUp = agedOf(74, 0);
    curUp.stage = stageOf('s2', 2, 'تمرین');
    const prevUp = agedOf(68, 0);
    prevUp.stage = stageOf('s1', 1, 'گرم‌کردن');
    expect(overallTrendFa(build([curUp]), build([prevUp]))).toBe('نسبت به جلسهٔ قبل ۶ واحد بالاتر');
    expect(overallTrendFa(build([agedOf(64, 0)]), build([agedOf(70, 0)])))
      .toBe('جلسه‌ها در مرحلهٔ متفاوت یا بدون مرحلهٔ ثبت‌شده اجرا شده‌اند — مقایسهٔ عددی روند معنادار نیست؛ روند فقط بین دو جلسهٔ هم‌مرحله خوانده می‌شود.');
  });

  it('خط روند با پرچم مرحلهٔ دشوارتر — قالب دقیق و بدون رقم لاتین', () => {
    const roseDrop: MetricDelta = { metric_id: 'accuracy_nback', title_fa: 'دقت کل ان‌بک', unit: 'percent', higher_is_better: true, previous: 81, current: 76, change: -5, direction: 'declined', difficulty_shift: 'rose' };
    expect(trendLineFa(roseDrop)).toBe('دقت کل ان‌بک از ۸۱٪ به ۷۶٪ رسید — اما تکلیف نسبت به جلسهٔ قبل در مرحلهٔ دشوارتری اجرا شد؛ مقایسهٔ روند فقط بین دو جلسهٔ هم‌مرحله معنا دارد.');
    const roseFast: MetricDelta = { metric_id: 'median_rt_nback', title_fa: 'میانهٔ زمان واکنش', unit: 'ms', higher_is_better: false, previous: 700, current: 810, change: 110, direction: 'declined', difficulty_shift: 'rose' };
    expect(trendLineFa(roseFast)).not.toContain('کندتر');
    expect(/[0-9]/.test(trendLineFa(roseFast))).toBe(false);
  });
});

describe('تحویل د — خطوط فارسی درمانگر', () => {
  it('خط فعالیت استروپ: ارقام فارسی، مرحله، ستاره و گذر — بدون رقم لاتین', () => {
    const activity = handAged('stroop', [
      metricOf('accuracy_stroop', 78),
      metricOf('stroop_congruent_acc_pct', 84),
      metricOf('stroop_incongruent_acc_pct', 72),
      metricOf('stroop_interference_ms', 190, 'ms', false)
    ], 8, 8, 0.28);
    activity.rt.median = 740;
    activity.stage = { id: 's3', index: 3, title_fa: 'حقهٔ تمام‌عیار', passed: true, stars: 2 };
    const line = activityLineFa(activity);
    expect(line).toContain('فعالیت «فعالیت آزمون» (تداخل رنگ-واژه (استروپ)) — مرحلهٔ «حقهٔ تمام‌عیار»');
    expect(line).toContain('دقت ۷۸٪ (هم‌خوان ۸۴٪، ناهم‌خوان ۷۲٪)');
    expect(line).toContain('هزینهٔ تداخل ۱۹۰ میلی‌ثانیه');
    expect(line).toContain('میانهٔ زمان واکنش ۷۴۰ میلی‌ثانیه، پراکندگی نسبی ۰٫۲۸');
    expect(line).toContain('۲ ستاره از ۳، گذر انجام شد');
    expect(/[0-9]/.test(line)).toBe(false);
  });

  it('خط فعالیت بدون گذر: «ملاک گذار هنوز کامل نشده» و بدون پیام شکست', () => {
    const activity = handAged('gonogo', [
      metricOf('correct_go_pct_gonogo', 70),
      metricOf('correct_nogo_pct_gonogo', 55),
      metricOf('commission_pct_gonogo', 12, 'percent', false),
      metricOf('omission_pct_gonogo', 9, 'percent', false)
    ], 8);
    activity.stage = { id: 's1', index: 1, title_fa: 'گرم‌کردن', passed: false, stars: 0 };
    const line = activityLineFa(activity);
    expect(line).toContain('گوهای درست ۷۰٪، بازداری درست ۵۵٪');
    expect(line).toContain('خطای پاسخ به غیرهدف (کمیسیون) ۱۲٪؛ خطای حذف (اومیشن) ۹٪');
    expect(line).not.toContain('اُمیشن');
    expect(line).toContain('ملاک گذار هنوز کامل نشده');
    expect(line).toContain('۰ ستاره از ۳');
  });

  it('خط روند: قالب‌های بهبود و افت و ثبات با واحد درست', () => {
    const pctDelta: MetricDelta = { metric_id: 'accuracy_nback', title_fa: 'دقت کل ان‌بک', unit: 'percent', higher_is_better: true, previous: 72, current: 81, change: 9, direction: 'improved' };
    expect(trendLineFa(pctDelta)).toBe('دقت کل ان‌بک از ۷۲٪ به ۸۱٪ رسید (۹ واحد درصد بهتر شد).');
    const msDelta: MetricDelta = { metric_id: 'median_rt', title_fa: 'میانهٔ زمان واکنش', unit: 'ms', higher_is_better: false, previous: 810, current: 740, change: -70, direction: 'improved' };
    expect(trendLineFa(msDelta)).toBe('میانهٔ زمان واکنش از ۸۱۰ به ۷۴۰ میلی‌ثانیه رسید (۷۰ میلی‌ثانیه سریع‌تر).');
    const dropDelta: MetricDelta = { metric_id: 'accuracy_nback', title_fa: 'دقت کل ان‌بک', unit: 'percent', higher_is_better: true, previous: 81, current: 76, change: -5, direction: 'declined' };
    expect(trendLineFa(dropDelta)).toBe('دقت کل ان‌بک از ۸۱٪ به ۷۶٪ رسید (۵ واحد درصد کمتر از جلسهٔ قبل) — با پرچم کیفیت جلسه بخوانید.');
    const stableDelta: MetricDelta = { metric_id: 'accuracy_nback', title_fa: 'دقت کل ان‌بک', unit: 'percent', higher_is_better: true, previous: 80, current: 80, change: 0, direction: 'stable' };
    expect(trendLineFa(stableDelta)).toBe('دقت کل ان‌بک تقریباً ثابت ماند (۸۰٪ به ۸۰٪).');
    const spanDelta: MetricDelta = { metric_id: 'corsi_span_max', title_fa: 'بلندترین دنبالهٔ صدف کامل درست', unit: 'score', higher_is_better: true, previous: 4, current: 5, change: 1, direction: 'improved' };
    expect(trendLineFa(spanDelta)).toBe('بلندترین دنبالهٔ صدف کامل درست از ۴ به ۵ رسید (یک گام بالاتر).');
    expect(/[0-9]/.test(trendLineFa(msDelta))).toBe(false);
  });

  it('خط سرجلسه: تاریخ جلالی، اعتبار، کیفیت، امتیاز و روند کلی', () => {
    const result = combineSessionActivities({ activities: [agedOf(74, 0), agedOf(70, 1)], purpose: 'training', validity: 'valid', quality_verdict: 'explainable', age: 8 });
    const line = sessionLineFa(result, '۲۱ آذر ۱۴۰۵', 'نسبت به جلسهٔ قبل ۶ واحد بالاتر');
    expect(line).toContain('جلسهٔ ۲۱ آذر ۱۴۰۵ — ۲ فعالیت · ۴ آزمون · اعتبار: معتبر · کیفیت: قابل اتکا');
    expect(line).toContain('امتیاز مقیاس‌شدهٔ جلسه ۷۲ از ۱۰۰ (تثبیت‌شده)');
    expect(line).toContain('باند سنی ۷ تا ۱۲ سال');
    expect(line).toContain('نسبت به جلسهٔ قبل ۶ واحد بالاتر');
    const first = sessionLineFa(result, '۲۱ آذر ۱۴۰۵', null);
    expect(first).toContain('جلسهٔ نخستِ مقایسه‌پذیر این فعالیت‌ها — روند از جلسهٔ بعد ساخته می‌شود.');
    expect(/[0-9]/.test(line)).toBe(false);
  });

  it('سلب مسئولیت ثابت و هیچ الگوی ممنوع در خطوط درمانگر', () => {
    expect(RESULTS_DISCLAIMER_FA).toContain('ارزش تشخیصی ندارد');
    const activity = handAged('gonogo', [metricOf('correct_go_pct_gonogo', 84), metricOf('correct_nogo_pct_gonogo', 76)], 8);
    activity.stage = { id: 's2', index: 2, title_fa: 'تمرین', passed: true, stars: 2 };
    const lines = [
      activityLineFa(activity),
      sessionLineFa(combineSessionActivities({ activities: [agedOf(74, null)], purpose: 'training', validity: 'valid', quality_verdict: 'explainable', age: 8 }), '۲۱ آذر ۱۴۰۵', 'نسبت به جلسهٔ قبل ۶ واحد بالاتر'),
      trendLineFa({ metric_id: 'accuracy_nback', title_fa: 'دقت کل ان‌بک', unit: 'percent', higher_is_better: true, previous: 72, current: 81, change: 9, direction: 'improved' })
    ];
    for (const pattern of FORBIDDEN_TEXT_PATTERNS) {
      for (const line of lines) expect(line.includes(pattern)).toBe(false);
    }
  });
});
