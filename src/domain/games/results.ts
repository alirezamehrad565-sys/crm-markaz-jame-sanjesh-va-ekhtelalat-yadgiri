import { faDigits } from '@core/shared';
import { GAME_KINDS, type GameKind } from './registry';
import { bandForAge, type AgeBandId } from './protocol';
import { computeMetricValue, INTERFERENCE_MIN_CONGRUENT_RT, type ScoredAttempt } from './pure';
import { nbackMasteryGateOf, summarizeAttempts, type AttemptEvidence } from './scoring';
import { TERM_FA } from './glossary';
import type { MetricUnit, SessionValidity } from './types';
import type { QualityVerdict } from './quality';

export const RESULTS_ENGINE_VERSION = '1.0.0';

export type AttemptMetricKey =
  | 'accuracy' | 'rt_ms' | 'commission' | 'omission' | 'is_go' | 'timed_out'
  | 'numline_error_pct'
  | 'scan_false_count' | 'scan_missed_count' | 'scan_spies_count' | 'scan_distractors_count'
  | 'congruent' | 'match' | 'nback_fa' | 'nback_missed'
  | 'span_len' | 'schulte_acc' | 'schulte_errors' | 'schulte_all_touched' | 'used_ms'
  | 'presented_at_ms' | 'premature_count' | 'multiple_count' | 'out_of_surface_count'
  | 'frame_drops' | 'window_ms';

export interface AttemptMetricRow {
  key: AttemptMetricKey;
  value: number | null;
  unit: MetricUnit | 'ratio';
}

const ATTEMPT_METRIC_UNIT: Record<AttemptMetricKey, MetricUnit | 'ratio'> = {
  accuracy: 'ratio',
  rt_ms: 'ms',
  commission: 'ratio',
  omission: 'ratio',
  is_go: 'ratio',
  timed_out: 'ratio',
  numline_error_pct: 'percent',
  scan_false_count: 'count',
  scan_missed_count: 'count',
  scan_spies_count: 'count',
  scan_distractors_count: 'count',
  congruent: 'ratio',
  match: 'ratio',
  nback_fa: 'ratio',
  nback_missed: 'ratio',
  span_len: 'score',
  schulte_acc: 'ratio',
  schulte_errors: 'count',
  schulte_all_touched: 'ratio',
  used_ms: 'ms',
  presented_at_ms: 'ms',
  premature_count: 'count',
  multiple_count: 'count',
  out_of_surface_count: 'count',
  frame_drops: 'count',
  window_ms: 'ms'
};

function boolRow(v: boolean | undefined): number | null {
  return v === undefined ? null : v ? 1 : 0;
}

function countRow(v: number | undefined | null): number | null {
  return typeof v === 'number' && Number.isFinite(v) ? v : null;
}

export function attemptMetricsOf(scored: ScoredAttempt, evidence: AttemptEvidence | null): AttemptMetricRow[] {
  const ev = evidence ?? {};
  const isSchulte = scored.schulteAcc !== undefined;
  const rows: AttemptMetricRow[] = [
    { key: 'accuracy', value: scored.correct ? 1 : 0, unit: ATTEMPT_METRIC_UNIT.accuracy },
    {
      key: 'rt_ms',
      value: scored.rtValid && typeof scored.rtMs === 'number' ? scored.rtMs : null,
      unit: ATTEMPT_METRIC_UNIT.rt_ms
    },
    { key: 'commission', value: boolRow(scored.commission), unit: ATTEMPT_METRIC_UNIT.commission },
    { key: 'omission', value: boolRow(scored.omission), unit: ATTEMPT_METRIC_UNIT.omission },
    { key: 'is_go', value: boolRow(scored.isGo), unit: ATTEMPT_METRIC_UNIT.is_go },
    { key: 'timed_out', value: boolRow(scored.timedOut), unit: ATTEMPT_METRIC_UNIT.timed_out },
    { key: 'numline_error_pct', value: countRow(scored.numlineErrorPct), unit: ATTEMPT_METRIC_UNIT.numline_error_pct },
    { key: 'scan_false_count', value: countRow(scored.scanFalse), unit: ATTEMPT_METRIC_UNIT.scan_false_count },
    { key: 'scan_missed_count', value: countRow(scored.scanMissed), unit: ATTEMPT_METRIC_UNIT.scan_missed_count },
    { key: 'scan_spies_count', value: countRow(scored.scanSpies), unit: ATTEMPT_METRIC_UNIT.scan_spies_count },
    { key: 'scan_distractors_count', value: countRow(scored.scanDistractors), unit: ATTEMPT_METRIC_UNIT.scan_distractors_count },
    { key: 'congruent', value: boolRow(scored.congruent), unit: ATTEMPT_METRIC_UNIT.congruent },
    { key: 'match', value: boolRow(scored.match), unit: ATTEMPT_METRIC_UNIT.match },
    { key: 'nback_fa', value: boolRow(scored.nbackFa), unit: ATTEMPT_METRIC_UNIT.nback_fa },
    { key: 'nback_missed', value: boolRow(scored.nbackMissed), unit: ATTEMPT_METRIC_UNIT.nback_missed },
    { key: 'span_len', value: scored.correct && typeof scored.spanLen === 'number' ? scored.spanLen : null, unit: ATTEMPT_METRIC_UNIT.span_len },
    { key: 'schulte_acc', value: countRow(scored.schulteAcc), unit: ATTEMPT_METRIC_UNIT.schulte_acc },
    { key: 'schulte_errors', value: countRow(scored.schulteErrors), unit: ATTEMPT_METRIC_UNIT.schulte_errors },
    { key: 'schulte_all_touched', value: boolRow(scored.schulteAllTouched), unit: ATTEMPT_METRIC_UNIT.schulte_all_touched },
    { key: 'used_ms', value: isSchulte && typeof scored.rtMs === 'number' ? scored.rtMs : null, unit: ATTEMPT_METRIC_UNIT.used_ms },
    { key: 'presented_at_ms', value: countRow(ev.presented_at_ms ?? null), unit: ATTEMPT_METRIC_UNIT.presented_at_ms },
    { key: 'premature_count', value: countRow(ev.premature_count ?? null), unit: ATTEMPT_METRIC_UNIT.premature_count },
    { key: 'multiple_count', value: countRow(ev.multiple_count ?? null), unit: ATTEMPT_METRIC_UNIT.multiple_count },
    { key: 'out_of_surface_count', value: countRow(ev.out_of_surface_count ?? null), unit: ATTEMPT_METRIC_UNIT.out_of_surface_count },
    { key: 'frame_drops', value: countRow(ev.frame_drops ?? null), unit: ATTEMPT_METRIC_UNIT.frame_drops },
    { key: 'window_ms', value: countRow(ev.window_ms ?? null), unit: ATTEMPT_METRIC_UNIT.window_ms }
  ];
  return rows;
}

export interface ActivityMetricValue {
  metric_id: string;
  title_fa: string;
  value: number | null;
  unit: MetricUnit;
  higher_is_better: boolean;
  probe_count: number;
  defined: boolean;
}

export interface ActivityStageInfo {
  id: string;
  index: number;
  title_fa: string;
  passed: boolean;
  stars: number;
}

export interface ActivityAggregateInput {
  kind: GameKind;
  mission_ref: string;
  mission_title_fa: string | null;
  scored: ScoredAttempt[];
  evidence: AttemptEvidence[];
  stage: ActivityStageInfo | null;
  activity_index?: number | null;
  block_size?: number;
}

export interface ActivityAggregate {
  kind: GameKind;
  mission_ref: string;
  mission_title_fa: string | null;
  activity_index: number | null;
  attempt_count: number;
  probe_count: number;
  metrics: ActivityMetricValue[];
  zero_denominator: string[];
  rt: { median: number | null; mean: number | null; sd: number | null; cv: number | null; count: number };
  stage: ActivityStageInfo | null;
}

export function aggregateActivity(input: ActivityAggregateInput): ActivityAggregate {
  const scored = Array.isArray(input.scored) ? input.scored : [];
  const evidence = Array.isArray(input.evidence) ? input.evidence : [];
  const probe = scored.filter((s) => s.phase === 'probe');
  const zero: string[] = [];
  const summary = summarizeAttempts(scored, evidence, input.block_size ?? DEFAULT_BLOCK_SIZE);
  zero.push(...summary.zero_denominator);
  const specs = [...GAME_KINDS[input.kind].engine_metrics, ...SUPPLEMENT_METRICS[input.kind]];
  const metrics = specs.map((m) => {
    const value = computeMetricValue(m.formula, probe);
    const defined = value !== null && Number.isFinite(value);
    if (!defined) zero.push(`${m.id}: مخرج صفر — سنجه روی تلاش‌های پروب تعریف‌نشده`);
    return {
      metric_id: m.id,
      title_fa: m.title_fa,
      value: defined ? value : null,
      unit: m.unit,
      higher_is_better: m.higher_is_better,
      probe_count: probe.length,
      defined
    };
  });
  return {
    kind: input.kind,
    mission_ref: input.mission_ref,
    mission_title_fa: input.mission_title_fa ?? null,
    activity_index: typeof input.activity_index === 'number' && Number.isFinite(input.activity_index) ? input.activity_index : null,
    attempt_count: scored.length,
    probe_count: probe.length,
    metrics,
    zero_denominator: zero,
    rt: {
      median: summary.rt.median,
      mean: summary.rt.mean,
      sd: summary.rt.sd,
      cv: summary.rt.cv,
      count: summary.rt.count
    },
    stage: input.stage
  };
}

export interface AgeScoredActivity extends ActivityAggregate {
  band_score: number | null;
  band_label_fa: string | null;
  age_band: AgeBandId | null;
  age_assumed: boolean;
  age_clamped: boolean;
  /** P2-3 (موج ۲): سنِ ثبت‌شدهٔ واقعی بیرون باند مرجع ۴-۱۲ (≥۱۳) — باند ۷-۱۲ به‌عنوان نزدیک‌ترین مرجع به‌کار رفت */
  age_out_of_band: boolean;
}

export function scoreActivityForAge(aggregate: ActivityAggregate, age: number | null): AgeScoredActivity {
  const { band, clamped, age_out_of_band } = bandForAge(age);
  const assumed = age === null || age === undefined || clamped;
  const bandScore = compositeScoreOf(aggregate, band);
  return {
    ...aggregate,
    band_score: bandScore,
    band_label_fa: bandScore === null ? null : bandLabelFa(bandScore),
    age_band: band,
    age_assumed: assumed,
    age_clamped: clamped,
    age_out_of_band
  };
}

export interface SessionAggregateInput {
  activities: AgeScoredActivity[];
  purpose: 'training' | 'assessment';
  validity: SessionValidity;
  quality_verdict: QualityVerdict;
  age: number | null;
}

export interface SessionResult {
  activity_count: number;
  attempt_count: number;
  composite_score: number | null;
  composite_label_fa: string | null;
  age_band: AgeBandId | null;
  age_assumed: boolean;
  age_clamped: boolean;
  /** P2-3 (موج ۲): هم‌تراز با AgeScoredActivity — پرچم سنِ ثبت‌شدهٔ بیرون باند مرجع ۴-۱۲ */
  age_out_of_band: boolean;
  purpose: 'training' | 'assessment';
  validity: SessionValidity;
  quality_verdict: QualityVerdict;
  activities: AgeScoredActivity[];
}

export function combineSessionActivities(input: SessionAggregateInput): SessionResult {
  const sorted = [...input.activities].sort(
    (a, b) => (a.activity_index ?? Number.MAX_SAFE_INTEGER) - (b.activity_index ?? Number.MAX_SAFE_INTEGER)
  );
  const scores = sorted.map((a) => a.band_score).filter((v): v is number => v !== null && Number.isFinite(v));
  const composite = scores.length > 0 ? round2(scores.reduce((a, b) => a + b, 0) / scores.length) : null;
  const { band, clamped, age_out_of_band } = bandForAge(input.age);
  return {
    activity_count: sorted.length,
    attempt_count: sorted.reduce((a, x) => a + x.attempt_count, 0),
    composite_score: composite,
    composite_label_fa: composite === null ? null : bandLabelFa(composite),
    age_band: band,
    age_assumed: input.age === null || input.age === undefined || clamped,
    age_clamped: clamped,
    age_out_of_band,
    purpose: input.purpose,
    validity: input.validity,
    quality_verdict: input.quality_verdict,
    activities: sorted
  };
}

export type MetricDirection = 'improved' | 'declined' | 'stable';

export type StageDifficultyShift = 'rose' | 'same' | 'fell' | 'unknown';

export interface MetricDelta {
  metric_id: string;
  title_fa: string;
  unit: MetricUnit;
  higher_is_better: boolean;
  previous: number;
  current: number;
  change: number;
  direction: MetricDirection;
  difficulty_shift?: StageDifficultyShift;
}

export const TREND_EPSILON_PERCENT = 0.5;
export const TREND_EPSILON_COUNT = 0.5;
export const TREND_EPSILON_MS = 25;
export const TREND_EPSILON_SCORE = 0;

export function metricDeltaOf(current: number, previous: number, higherIsBetter: boolean, epsilon: number): { change: number; direction: MetricDirection } {
  const change = round2(current - previous);
  const flat = Math.abs(change) <= epsilon;
  const direction: MetricDirection = flat
    ? 'stable'
    : (change > 0) === higherIsBetter ? 'improved' : 'declined';
  return { change, direction };
}

function epsilonForUnit(unit: MetricUnit, base: number): number {
  if (unit === 'ms') return TREND_EPSILON_MS;
  if (unit === 'score') return TREND_EPSILON_SCORE;
  return base;
}

export function stageShiftOf(current: ActivityStageInfo | null, previous: ActivityStageInfo | null): StageDifficultyShift {
  if (!current || !previous) return 'unknown';
  if (current.id === previous.id) return 'same';
  if (current.index > previous.index) return 'rose';
  return 'fell';
}

export function sessionTrendOf(current: SessionResult, previous: SessionResult | null, epsilon: number): MetricDelta[] {
  if (!previous) return [];
  const deltas: MetricDelta[] = [];
  for (const activity of current.activities) {
    const prev = previous.activities.find(
      (p) => p.kind === activity.kind && p.mission_ref === activity.mission_ref
    );
    if (!prev) continue;
    const difficultyShift = stageShiftOf(activity.stage, prev.stage);
    for (const m of activity.metrics) {
      if (!m.defined || m.value === null) continue;
      const prevMetric = prev.metrics.find((p) => p.metric_id === m.metric_id);
      if (!prevMetric || !prevMetric.defined || prevMetric.value === null) continue;
      const { change, direction } = metricDeltaOf(m.value, prevMetric.value, m.higher_is_better, epsilonForUnit(m.unit, epsilon));
      deltas.push({
        metric_id: m.metric_id,
        title_fa: m.title_fa,
        unit: m.unit,
        higher_is_better: m.higher_is_better,
        previous: prevMetric.value,
        current: m.value,
        change,
        direction,
        difficulty_shift: difficultyShift
      });
    }
  }
  return deltas;
}

const KIND_FA: Record<GameKind, string> = {
  gonogo: 'گو/نوگو',
  numline: 'خط عدد',
  scan: 'جست‌وجوی موج',
  stroop: 'تداخل رنگ-واژه (استروپ)',
  flanker: 'حذف مزاحم (فلانکر)',
  nback: 'حافظهٔ کاری توالی (ان‌بک)',
  corsi: 'بلوک‌های مکان (کورسی)',
  span: 'بازهٔ عددی',
  simon: 'تقلید توالی (سیمون)',
  numcompare: 'مقایسهٔ گله‌ها',
  mathfacts: 'قطار حساب',
  schulte: 'جدول شولته'
};

/* شاخهٔ دقتِ خانوادهٔ استروپ/فلانکر/مقایسهٔ گله‌ها/قطار حساب — جدا شده از activityLineFa
 * تا تابع زیر آستانهٔ کمپلکسیتی بماند (الگوی موج ۱۵۳: شکستن، نه رِیچت). */
function pushAccuracyInterferenceFa(
  kind: GameKind,
  v: (id: string) => number | null,
  pct: (x: number | null) => string | null,
  msFa: (x: number | null) => string | null,
  main: string[],
  quality: string[]
): void {
  const accId = kind === 'mathfacts' ? 'accuracy_facts_math' : `accuracy_${kind}`;
  const acc = pct(v(accId));
  const cong = pct(v(`${kind}_congruent_acc_pct`));
  const inc = pct(v(`${kind}_incongruent_acc_pct`));
  if (acc !== null) main.push(cong !== null && inc !== null ? `دقت ${acc} (هم‌خوان ${cong}، ناهم‌خوان ${inc})` : `دقت ${acc}`);
  if (main.length === 0) main.push(`سنجه‌های ${KIND_FA[kind]} تعریف‌نشده`);
  const inter = msFa(v(`${kind}_interference_ms`));
  /* گیت پذیرش تداخل (G5/D3.1): با نمونهٔ کم برچسب صادقانه «نامعتبر — نمونهٔ کم» می‌نشیند؛
   * بدون آستانهٔ مسکوت — سنجه یا پذیرفته یا صادقانه بی‌اعتبار است. */
  const congN = v(`${kind}_interference_congruent_n`);
  const smallSample = congN !== null && congN < INTERFERENCE_MIN_CONGRUENT_RT;
  if (inter !== null && !smallSample) quality.push(`هزینهٔ تداخل ${inter}`);
  else if (smallSample) quality.push(`هزینهٔ تداخل: نامعتبر — نمونهٔ کم (${faCountOf(congN as number)} هم‌خوانِ سنجش‌پذیر)`);
}

export function activityLineFa(activity: AgeScoredActivity): string {
  const v = (id: string): number | null => activity.metrics.find((m) => m.metric_id === id)?.value ?? null;
  const pct = (x: number | null): string | null => (x === null ? null : `${faNumOf(x)}٪`);
  const msFa = (x: number | null): string | null => (x === null ? null : `${faCountOf(x)} میلی‌ثانیه`);
  const main: string[] = [];
  const quality: string[] = [];
  if (activity.kind === 'gonogo') {
    const go = pct(v('correct_go_pct_gonogo'));
    const nogo = pct(v('correct_nogo_pct_gonogo'));
    if (go !== null && nogo !== null) main.push(`گوهای درست ${go}، بازداری درست ${nogo}`);
    else if (go !== null) main.push(`گوهای درست ${go}`);
    else if (nogo !== null) main.push(`بازداری درست ${nogo}`);
    if (main.length === 0) main.push('سنجه‌های گو/نوگو تعریف‌نشده');
    const c = pct(v('commission_pct_gonogo'));
    const o = pct(v('omission_pct_gonogo'));
    if (c !== null && o !== null) quality.push(`${TERM_FA.commission_pct} ${c}؛ ${TERM_FA.omission_pct} ${o}`);
    else if (c !== null) quality.push(`${TERM_FA.commission_pct} ${c}`);
    else if (o !== null) quality.push(`${TERM_FA.omission_pct} ${o}`);
  } else if (activity.kind === 'numline') {
    const err = pct(v('pct_error_numline'));
    const acc = pct(v('accuracy_numline'));
    if (err !== null) main.push(`خطای جای عدد ${err}`);
    if (acc !== null) main.push(`دقت ${acc}`);
    if (main.length === 0) main.push('سنجه‌های خط عدد تعریف‌نشده');
  } else if (activity.kind === 'scan') {
    const acc = pct(v('accuracy_scan'));
    const fa = pct(v('scan_fa_pct'));
    const miss = pct(v('scan_miss_pct'));
    if (acc !== null) main.push(`دقت ${acc}`);
    if (fa !== null) quality.push(`لمس هم‌نوع ${fa}`);
    if (miss !== null) quality.push(`جاسوسِ جاافتاده ${miss}`);
    if (main.length === 0) main.push('سنجه‌های جست‌وجو تعریف‌نشده');
  } else if (activity.kind === 'stroop' || activity.kind === 'flanker' || activity.kind === 'numcompare' || activity.kind === 'mathfacts') {
    pushAccuracyInterferenceFa(activity.kind, v, pct, msFa, main, quality);
  } else if (activity.kind === 'nback') {
    const acc = pct(v('accuracy_nback'));
    if (acc !== null) main.push(`دقت ${acc}`);
    if (main.length === 0) main.push('سنجه‌های ان‌بک تعریف‌نشده');
    const fa = pct(v('nback_false_alarm_pct'));
    const miss = pct(v('nback_miss_pct'));
    if (fa !== null) quality.push(`هشدار کاذب ${fa}`);
    if (miss !== null) quality.push(`همسانِ جاافتاده ${miss}`);
  } else if (activity.kind === 'corsi' || activity.kind === 'span' || activity.kind === 'simon') {
    const spanId = activity.kind === 'corsi' ? 'corsi_span_max' : activity.kind === 'span' ? 'digitspan_span_max' : 'simon_span_max';
    const span = v(spanId);
    const acc = pct(v(`accuracy_${activity.kind}`));
    if (span !== null) main.push(`بلندترین دنبالهٔ کامل ${faNumOf(span)}`);
    if (acc !== null) main.push(`دقت دنبالهٔ کامل ${acc}`);
    if (main.length === 0) main.push(`سنجه‌های ${KIND_FA[activity.kind]} تعریف‌نشده`);
  } else {
    const acc = pct(v('accuracy_schulte'));
    const errors = v('error_count_schulte');
    const time = msFa(v('total_time_ms'));
    if (acc !== null) main.push(`دقت چیدمان ${acc}`);
    if (errors !== null) main.push(`${faCountOf(errors)} جدول با خطای لمس`);
    if (time !== null) main.push(`میانهٔ زمان کل جدول ${time}`);
    if (main.length === 0) main.push('سنجه‌های شولته تعریف‌نشده');
  }
  const time: string[] = [];
  if (activity.kind !== 'schulte' && activity.rt.median !== null) {
    let t = `میانهٔ زمان واکنش ${faCountOf(activity.rt.median)} میلی‌ثانیه`;
    if (activity.rt.cv !== null) t += `، پراکندگی نسبی ${faNumOf(activity.rt.cv)}`;
    time.push(t);
  }
  const segs = [...main, ...quality, ...time].join(' · ');
  const head = `فعالیت «${activity.mission_title_fa ?? activity.mission_ref}» (${KIND_FA[activity.kind]})`
    + (activity.stage ? ` — مرحلهٔ «${activity.stage.title_fa}»` : '');
  const tail = activity.stage
    ? ` — ${faCountOf(activity.stage.stars)} ستاره از ۳، ${activity.stage.passed ? 'گذر انجام شد' : 'ملاک گذار هنوز کامل نشده'}`
    : '';
  return `${head}: ${segs}${tail}.`;
}

export function sessionLineFa(result: SessionResult, dateFa: string | null, trendFa?: string | null): string {
  const validityFa = result.validity === 'valid' ? 'معتبر' : result.validity === 'partial' ? 'ناقص' : 'نامعتبر';
  const qualityFa = result.quality_verdict === 'explainable'
    ? 'قابل اتکا'
    : result.quality_verdict === 'needs_caution' ? 'نیازمند احتیاط' : 'ناقص';
  const head = dateFa ? `جلسهٔ ${dateFa}` : 'جلسهٔ بازی';
  const scorePart = result.composite_score === null
    ? 'امتیاز مقیاس‌شدهٔ جلسه ثبت نشد'
    : `امتیاز مقیاس‌شدهٔ جلسه ${faNumOf(result.composite_score)} از ۱۰۰ (${result.composite_label_fa ?? ''})`;
  const bandFa = result.age_band === '4-6' ? '۴ تا ۶' : '۷ تا ۱۲';
  // P2-3 (موج ۲): سنِ ثبت‌شدهٔ بیرون باند مرجع ۴-۱۲ دیگر خاموش از نردبان ۷-۱۲ نمی‌گذرد — خط صادق فارسی
  const agePart = result.age_out_of_band
    ? `باند سنی ${bandFa} سال — سن ثبت‌شده خارج از باند مرجع ۴ تا ۱۲ است؛ نردبان ۷ تا ۱۲ به‌عنوان نزدیک‌ترین باند مرجع به‌کار رفت`
    : result.age_assumed && !result.age_clamped && result.age_band === '7-12'
      ? 'باند سنی ثبت‌نشده — مبنای محاسبه: نردبان ۷ تا ۱۲ سال'
      : result.age_clamped
        ? `باند سنی ${bandFa} سال — سن ثبت‌شده بیرون بازه بود و به همین باند کلمپ شد`
        : `باند سنی ${bandFa} سال`;
  const trendPart = trendFa === undefined ? '' : trendFa === null ? ' جلسهٔ نخستِ مقایسه‌پذیر این فعالیت‌ها — روند از جلسهٔ بعد ساخته می‌شود.' : ` ${trendFa}`;
  return `${head} — ${faCountOf(result.activity_count)} فعالیت · ${faCountOf(result.attempt_count)} آزمون · اعتبار: ${validityFa} · کیفیت: ${qualityFa} — ${scorePart} ${agePart}.${trendPart}`;
}

export function trendLineFa(delta: MetricDelta): string {
  const isMs = delta.unit === 'ms';
  const prev = isMs ? faCountOf(delta.previous) : unitValueFa(delta.unit, delta.previous);
  const cur = isMs ? `${faCountOf(delta.current)} میلی‌ثانیه` : unitValueFa(delta.unit, delta.current);
  const diff = Math.abs(delta.change);
  if (delta.direction === 'declined' && delta.difficulty_shift === 'rose') {
    return `${delta.title_fa} از ${prev} به ${cur} رسید — اما تکلیف نسبت به جلسهٔ قبل در مرحلهٔ دشوارتری اجرا شد؛ مقایسهٔ روند فقط بین دو جلسهٔ هم‌مرحله معنا دارد.`;
  }
  // گارد P2-2 (موج ۲): مقایسهٔ بین‌مود/بی‌مرحله (shift=unknown) حق ادعای «افت» ندارد —
  // کاهش عدد می‌تواند صرفاً تغییر مود (تمرین مرحله‌دار → ارزیابی بی‌مرحله) باشد؛ خط خنثی صادق:
  if (delta.direction === 'declined' && delta.difficulty_shift === 'unknown') {
    return `${delta.title_fa} از ${prev} به ${cur} رسید — اما اجرا در مرحلهٔ متفاوت یا بدون مرحلهٔ ثبت‌شده بوده است؛ مقایسهٔ روند معنادار نیست.`;
  }
  if (delta.direction === 'stable') {
    return `${delta.title_fa} تقریباً ثابت ماند (${prev} به ${cur}).`;
  }
  if (delta.direction === 'improved') {
    if (isMs) return `${delta.title_fa} از ${prev} به ${cur} رسید (${faCountOf(diff)} میلی‌ثانیه سریع‌تر).`;
    if (delta.unit === 'score') return `${delta.title_fa} از ${prev} به ${cur} رسید (${diff === 1 ? 'یک' : faCountOf(diff)} گام بالاتر).`;
    return `${delta.title_fa} از ${prev} به ${cur} رسید (${faCountOf(diff)} واحد${delta.unit === 'percent' ? ' درصد' : ''} بهتر شد).`;
  }
  if (isMs) return `${delta.title_fa} از ${prev} به ${cur} رسید (${faCountOf(diff)} میلی‌ثانیه کندتر) — با پرچم کیفیت جلسه بخوانید.`;
  if (delta.unit === 'score') return `${delta.title_fa} از ${prev} به ${cur} رسید (${diff === 1 ? 'یک' : faCountOf(diff)} گام پایین‌تر) — با پرچم کیفیت جلسه بخوانید.`;
  return `${delta.title_fa} از ${prev} به ${cur} رسید (${faCountOf(diff)} واحد${delta.unit === 'percent' ? ' درصد' : ''} کمتر از جلسهٔ قبل) — با پرچم کیفیت جلسه بخوانید.`;
}

function stageShiftForActivity(current: SessionResult, previous: SessionResult, activity: AgeScoredActivity): StageDifficultyShift | null {
  const prev = previous.activities.find((p) => p.kind === activity.kind && p.mission_ref === activity.mission_ref);
  return prev ? stageShiftOf(activity.stage, prev.stage) : null;
}

export function overallTrendFa(current: SessionResult, previous: SessionResult | null): string | null {
  if (!previous || previous.composite_score === null || current.composite_score === null) return null;
  const { change, direction } = metricDeltaOf(current.composite_score, previous.composite_score, true, TREND_EPSILON_PERCENT);
  const diff = Math.abs(change);
  if (direction === 'stable') return 'نسبت به جلسهٔ قبل تقریباً بی‌تغییر';
  const shifts = current.activities
    .map((a) => stageShiftForActivity(current, previous, a))
    .filter((s): s is StageDifficultyShift => s !== null);
  const difficultyRose = shifts.some((s) => s === 'rose');
  if (direction === 'declined' && difficultyRose) {
    return 'مرحلهٔ تکلیف نسبت به جلسهٔ قبل دشوارتر شد — مقایسهٔ عددی روند بی‌معناست؛ روند فقط بین دو جلسهٔ هم‌مرحله خوانده می‌شود.';
  }
  // گارد P2-2 (موج ۲): افت ترکیبی با جلسهٔ بی‌مرحله/بین‌مود ادعای «پایین‌تر» ندارد — خط خنثی صادق
  const difficultyUnknown = shifts.some((s) => s === 'unknown');
  if (direction === 'declined' && difficultyUnknown) {
    return 'جلسه‌ها در مرحلهٔ متفاوت یا بدون مرحلهٔ ثبت‌شده اجرا شده‌اند — مقایسهٔ عددی روند معنادار نیست؛ روند فقط بین دو جلسهٔ هم‌مرحله خوانده می‌شود.';
  }
  return direction === 'improved'
    ? `نسبت به جلسهٔ قبل ${faCountOf(diff)} واحد بالاتر`
    : `نسبت به جلسهٔ قبل ${faCountOf(diff)} واحد پایین‌تر`;
}

export const RESULTS_DISCLAIMER_FA = 'امتیاز و برچسب، توصیف اجرا نسبت به نردبان همین فعالیت است و ارزش تشخیصی ندارد؛ تفسیر با درمانگر است.';

export const RESULTS_W_MAIN = 0.7;
export const RESULTS_W_SECOND = 0.2;
export const RESULTS_W_STABILITY = 0.1;
export const RESULTS_CV_MIN_RT_COUNT = 5;
export const NBACK_MAIN_SCORE_CAP = 55;
export const DEFAULT_BLOCK_SIZE = 24;

export interface ResultsAnchor {
  raw: number;
  score: number;
  rationale: string;
}

const A_ACCURACY_ANCHORS: ResultsAnchor[] = [
  { raw: 0, score: 0, rationale: 'کف نردبان دقت — بی‌پاسخ' },
  { raw: 65, score: 60, rationale: 'آستانهٔ گذر ACCURACY_STAGE_RULE' },
  { raw: 78, score: 75, rationale: 'آستانهٔ دوستارهٔ همان قاعده' },
  { raw: 88, score: 90, rationale: 'آستانهٔ سه‌ستارهٔ همان قاعده' },
  { raw: 100, score: 100, rationale: 'سقف نردبان' }
];

const A_GO_ANCHORS: ResultsAnchor[] = [
  { raw: 0, score: 0, rationale: 'کف نردبان گو' },
  { raw: 70, score: 60, rationale: 'آستانهٔ گذر گو در GONOGO_STAGE_RULE' },
  { raw: 80, score: 75, rationale: 'آستانهٔ دوستارهٔ گو' },
  { raw: 90, score: 90, rationale: 'آستانهٔ سه‌ستارهٔ گو' },
  { raw: 100, score: 100, rationale: 'سقف نردبان گو' }
];

const A_NOGO_ANCHORS: ResultsAnchor[] = [
  { raw: 0, score: 0, rationale: 'کف نردبان بازداری' },
  { raw: 60, score: 60, rationale: 'آستانهٔ گذر بازداری در GONOGO_STAGE_RULE' },
  { raw: 75, score: 75, rationale: 'آستانهٔ دوستارهٔ بازداری' },
  { raw: 85, score: 90, rationale: 'آستانهٔ سه‌ستارهٔ بازداری' },
  { raw: 100, score: 100, rationale: 'سقف نردبان بازداری' }
];

const B_PCT_ANCHORS: ResultsAnchor[] = [
  { raw: 0, score: 90, rationale: 'بی‌خطا — آستانهٔ HARDER_COMMISSION_PCT در adaptive' },
  { raw: 10, score: 75, rationale: 'مرز سخت‌ترشدن در adaptive' },
  { raw: 25, score: 50, rationale: 'مرز آسان‌ترشدن EASIER_COMMISSION_PCT در adaptive' },
  { raw: 100, score: 0, rationale: 'کف — خطا در همهٔ موارد' }
];

const B_ERR_PCT_ANCHORS: ResultsAnchor[] = [
  { raw: 0, score: 95, rationale: 'صفرخطا از دقت کامل جدا می‌ماند' },
  { raw: 10, score: 75, rationale: 'هم‌مقیاس با مجموعهٔ B درصدی' },
  { raw: 25, score: 50, rationale: 'هم‌مقیاس با مجموعهٔ B درصدی' },
  { raw: 100, score: 0, rationale: 'کف — خطای کامل بازه' }
];

const B_MS_ANCHORS: ResultsAnchor[] = [
  { raw: 0, score: 90, rationale: 'بدون هزینهٔ تداخل' },
  { raw: 100, score: 75, rationale: 'پیشنهادی — با پیلوت مرکز قطعی می‌شود' },
  { raw: 300, score: 50, rationale: 'پیشنهادی — با پیلوت مرکز قطعی می‌شود' },
  { raw: 1000, score: 0, rationale: 'کف — تداخل سنگین' }
];

const B_SCHULTE_ERRORS_ANCHORS: ResultsAnchor[] = [
  { raw: 0, score: 90, rationale: 'جدول بی‌خطا' },
  { raw: 1, score: 75, rationale: 'یک خطای لمس — هم‌مقیاس جدول‌های بانک' },
  { raw: 3, score: 50, rationale: 'پیشنهادی — با پیلوت مرکز قطعی می‌شود' },
  { raw: 10, score: 0, rationale: 'کف — پیشنهادی' }
];

const B_CV_ANCHORS: ResultsAnchor[] = [
  { raw: 0.35, score: 90, rationale: 'مرز CV_OK در evidence — هم‌تراز با گیت کیفیت شواهد' },
  { raw: 0.5, score: 50, rationale: 'مرز CV_WATCH در evidence — مرز هشدار پراکندگی' },
  { raw: 1, score: 0, rationale: 'کف — پراکندگی سنگین' }
];

const B_CV_ANCHORS_YOUNG: ResultsAnchor[] = [
  { raw: 0.45, score: 90, rationale: 'مرز CV_OK باندی ۴ تا ۶ — RTV متعارف کودک ۴ تا ۹ سال (Kofler و همکاران، ۲۰۱۳)' },
  { raw: 0.6, score: 50, rationale: 'مرز هشدار باندی ۴ تا ۶ — هم‌مقیاس با CV_WATCH در evidence' },
  { raw: 1, score: 0, rationale: 'کف — پراکندگی سنگین' }
];

const C_SPAN_ANCHORS: ResultsAnchor[] = [
  { raw: 0, score: 20, rationale: 'بدون دنبالهٔ کامل' },
  { raw: 2, score: 40, rationale: 'کف بانک کورسی/سیمون (مرحلهٔ ۱)' },
  { raw: 3, score: 55, rationale: 'مرحلهٔ ۲ بانک' },
  { raw: 4, score: 70, rationale: 'مرحلهٔ ۳ بانک' },
  { raw: 5, score: 85, rationale: 'مرحلهٔ ۴ بانک' },
  { raw: 6, score: 100, rationale: 'فراتر از سقف مراحل ۲ تا ۵' }
];

const C_DIGITS_ANCHORS: ResultsAnchor[] = [
  { raw: 0, score: 20, rationale: 'بدون دنبالهٔ کامل' },
  { raw: 3, score: 40, rationale: 'کف بانک بازهٔ عددی (مرحلهٔ ۱)' },
  { raw: 4, score: 55, rationale: 'مرحلهٔ ۲ بانک' },
  { raw: 5, score: 70, rationale: 'مرحلهٔ ۳ بانک' },
  { raw: 6, score: 85, rationale: 'مرحلهٔ ۴ بانک' },
  { raw: 7, score: 100, rationale: 'فراتر از سقف مراحل ۳ تا ۶' }
];

function piecewiseScoreOf(raw: number, anchors: ResultsAnchor[]): number {
  const first = anchors[0];
  const last = anchors[anchors.length - 1];
  if (raw <= first.raw) return first.score;
  if (raw >= last.raw) return last.score;
  for (let i = 1; i < anchors.length; i++) {
    if (raw <= anchors[i].raw) {
      const a = anchors[i - 1];
      const b = anchors[i];
      const t = (raw - a.raw) / (b.raw - a.raw);
      return round2(a.score + t * (b.score - a.score));
    }
  }
  return last.score;
}

function bandLabelFa(score: number): string {
  if (score >= 85) return 'تسلط پایدار';
  if (score >= 70) return 'تثبیت‌شده';
  if (score >= 55) return 'در حال تثبیت';
  if (score >= 40) return 'نیازمند تمرین بیشتر';
  return 'آغاز نردبان';
}

function round2(v: number): number {
  return Math.round(v * 100) / 100;
}

function faNumOf(v: number): string {
  const rounded = round2(v);
  const s = Number.isInteger(rounded)
    ? String(rounded)
    : String(rounded).replace(/(\.\d*?)0+$/, '$1').replace(/\.$/, '');
  return faDigits(s.replace('.', '٫'));
}

function faCountOf(v: number): string {
  return faDigits(String(Math.round(v)).replace(/\B(?=(\d{3})+(?!\d))/g, '٬'));
}

function unitValueFa(unit: MetricUnit, v: number): string {
  if (unit === 'percent') return `${faNumOf(v)}٪`;
  if (unit === 'ms') return `${faCountOf(v)} میلی‌ثانیه`;
  return faNumOf(v);
}

function metricValueOf(aggregate: ActivityAggregate, id: string): number | null {
  const m = aggregate.metrics.find((x) => x.metric_id === id);
  return m && m.defined && m.value !== null ? m.value : null;
}

function meanOf(values: number[]): number | null {
  if (values.length === 0) return null;
  return round2(values.reduce((a, b) => a + b, 0) / values.length);
}

const SUPPLEMENT_METRICS: Record<GameKind, readonly { id: string; title_fa: string; unit: MetricUnit; higher_is_better: boolean; formula: Parameters<typeof computeMetricValue>[0] }[]> = {
  gonogo: [
    { id: 'accuracy_gonogo', title_fa: 'دقت کلی گو/نوگو', unit: 'percent', higher_is_better: true, formula: 'accuracy' },
    { id: 'median_rt_gonogo', title_fa: 'میانهٔ زمان واکنش درست', unit: 'ms', higher_is_better: false, formula: 'median_rt' },
    { id: 'commission_gonogo', title_fa: 'پاسخ به غیرهدف', unit: 'count', higher_is_better: false, formula: 'commission' },
    { id: 'omission_gonogo', title_fa: 'از دست‌دادن هدف', unit: 'count', higher_is_better: false, formula: 'omission' }
  ],
  numline: [
    { id: 'pct_error_numline', title_fa: 'میانگین خطای جای عدد روی خط', unit: 'percent', higher_is_better: false, formula: 'numline_error' },
    { id: 'accuracy_numline', title_fa: 'دقت جای‌گذاری عدد روی خط', unit: 'percent', higher_is_better: true, formula: 'accuracy' }
  ],
  scan: [
    { id: 'accuracy_scan', title_fa: 'دقت موج جست‌وجو', unit: 'percent', higher_is_better: true, formula: 'accuracy' }
  ],
  stroop: [
    { id: 'accuracy_stroop', title_fa: 'دقت کل استروپ', unit: 'percent', higher_is_better: true, formula: 'accuracy' },
    /* شمار هم‌خوانِ سنجش‌پذیر — پایهٔ گیت پذیرش سنجهٔ تداخل (G5/D3.1) */
    { id: 'stroop_interference_congruent_n', title_fa: 'شمار پاسخ درست هم‌خوان (نمونهٔ سنجهٔ تداخل)', unit: 'count', higher_is_better: true, formula: 'interference_congruent_n' }
  ],
  flanker: [
    { id: 'accuracy_flanker', title_fa: 'دقت کل فلانکر', unit: 'percent', higher_is_better: true, formula: 'accuracy' },
    { id: 'flanker_interference_congruent_n', title_fa: 'شمار پاسخ درست هم‌خوان (نمونهٔ سنجهٔ تداخل)', unit: 'count', higher_is_better: true, formula: 'interference_congruent_n' }
  ],
  nback: [
    { id: 'accuracy_nback', title_fa: 'دقت کل ان‌بک', unit: 'percent', higher_is_better: true, formula: 'accuracy' }
  ],
  corsi: [
    { id: 'accuracy_corsi', title_fa: 'دقت دنبالهٔ کامل کورسی', unit: 'percent', higher_is_better: true, formula: 'accuracy' }
  ],
  span: [
    { id: 'accuracy_span', title_fa: 'دقت دنبالهٔ کامل بازهٔ عددی', unit: 'percent', higher_is_better: true, formula: 'accuracy' }
  ],
  simon: [
    { id: 'accuracy_simon', title_fa: 'دقت دنبالهٔ کامل سیمون', unit: 'percent', higher_is_better: true, formula: 'accuracy' }
  ],
  numcompare: [
    { id: 'accuracy_numcompare', title_fa: 'دقت مقایسهٔ گله‌ها', unit: 'percent', higher_is_better: true, formula: 'accuracy' }
  ],
  mathfacts: [
    { id: 'accuracy_facts_math', title_fa: 'دقت قطار حساب', unit: 'percent', higher_is_better: true, formula: 'accuracy' }
  ],
  schulte: []
};

function mainScoreOf(kind: GameKind, aggregate: ActivityAggregate): number | null {
  const value = (id: string): number | null => metricValueOf(aggregate, id);
  if (kind === 'gonogo') {
    const go = value('correct_go_pct_gonogo');
    const nogo = value('correct_nogo_pct_gonogo');
    const parts: number[] = [];
    if (go !== null) parts.push(piecewiseScoreOf(go, A_GO_ANCHORS));
    if (nogo !== null) parts.push(piecewiseScoreOf(nogo, A_NOGO_ANCHORS));
    return meanOf(parts);
  }
  if (kind === 'numline') {
    const acc = value('accuracy_numline');
    return acc === null ? null : piecewiseScoreOf(acc, A_ACCURACY_ANCHORS);
  }
  if (kind === 'scan') {
    const acc = value('accuracy_scan');
    return acc === null ? null : piecewiseScoreOf(acc, A_ACCURACY_ANCHORS);
  }
  if (kind === 'stroop' || kind === 'flanker' || kind === 'numcompare' || kind === 'mathfacts') {
    const acc = value(kind === 'mathfacts' ? 'accuracy_facts_math' : `accuracy_${kind}`);
    return acc === null ? null : piecewiseScoreOf(acc, A_ACCURACY_ANCHORS);
  }
  if (kind === 'nback') {
    const acc = value('accuracy_nback');
    if (acc === null) return null;
    let mapped = piecewiseScoreOf(acc, A_ACCURACY_ANCHORS);
    const hit = value('nback_match_pct');
    const pass = GAME_KINDS.nback.stage_rule.pass.value;
    if (!nbackMasteryGateOf(acc, pass, hit)) mapped = Math.min(mapped, NBACK_MAIN_SCORE_CAP);
    return mapped;
  }
  if (kind === 'corsi' || kind === 'simon') {
    const span = value(kind === 'corsi' ? 'corsi_span_max' : 'simon_span_max');
    return span === null ? null : piecewiseScoreOf(span, C_SPAN_ANCHORS);
  }
  if (kind === 'span') {
    const span = value('digitspan_span_max');
    return span === null ? null : piecewiseScoreOf(span, C_DIGITS_ANCHORS);
  }
  const acc = value('accuracy_schulte');
  return acc === null ? null : piecewiseScoreOf(acc, A_ACCURACY_ANCHORS);
}

function secondScoreOf(kind: GameKind, aggregate: ActivityAggregate): number | null {
  const value = (id: string): number | null => metricValueOf(aggregate, id);
  if (kind === 'gonogo') {
    const c = value('commission_pct_gonogo');
    return c === null ? null : piecewiseScoreOf(c, B_PCT_ANCHORS);
  }
  if (kind === 'numline') {
    const err = value('pct_error_numline');
    return err === null ? null : piecewiseScoreOf(err, B_ERR_PCT_ANCHORS);
  }
  if (kind === 'scan') {
    const fa = value('scan_fa_pct');
    const miss = value('scan_miss_pct');
    const worst = [fa, miss].filter((x): x is number => x !== null);
    if (worst.length === 0) return null;
    return piecewiseScoreOf(Math.max(...worst), B_PCT_ANCHORS);
  }
  if (kind === 'stroop' || kind === 'flanker') {
    const inter = value(`${kind}_interference_ms`);
    /* گیت پذیرش (G5/D3.1): تداخل با نمونهٔ هم‌خوانِ کم از نمرهٔ مرکب حذف می‌شود */
    const congN = value(`${kind}_interference_congruent_n`);
    if (inter === null || (congN !== null && congN < INTERFERENCE_MIN_CONGRUENT_RT)) return null;
    return piecewiseScoreOf(inter, B_MS_ANCHORS);
  }
  if (kind === 'nback') {
    const fa = value('nback_false_alarm_pct');
    return fa === null ? null : piecewiseScoreOf(fa, B_PCT_ANCHORS);
  }
  if (kind === 'corsi' || kind === 'span' || kind === 'simon') {
    const acc = value(`accuracy_${kind}`);
    return acc === null ? null : piecewiseScoreOf(acc, A_ACCURACY_ANCHORS);
  }
  if (kind === 'numcompare' || kind === 'mathfacts') return null;
  const errors = value('error_count_schulte');
  return errors === null ? null : piecewiseScoreOf(errors, B_SCHULTE_ERRORS_ANCHORS);
}

function stabilityScoreOf(kind: GameKind, aggregate: ActivityAggregate, band: AgeBandId): number | null {
  const timed = kind === 'gonogo' || kind === 'stroop' || kind === 'flanker' || kind === 'nback';
  if (!timed) return null;
  if (aggregate.rt.cv === null || aggregate.rt.count < RESULTS_CV_MIN_RT_COUNT) return null;
  return piecewiseScoreOf(aggregate.rt.cv, band === '4-6' ? B_CV_ANCHORS_YOUNG : B_CV_ANCHORS);
}

function compositeScoreOf(aggregate: ActivityAggregate, band: AgeBandId): number | null {
  const main = mainScoreOf(aggregate.kind, aggregate);
  const second = secondScoreOf(aggregate.kind, aggregate);
  const stability = stabilityScoreOf(aggregate.kind, aggregate, band);
  const parts: Array<{ w: number; v: number }> = [];
  if (main !== null) parts.push({ w: RESULTS_W_MAIN, v: main });
  if (second !== null) parts.push({ w: RESULTS_W_SECOND, v: second });
  if (stability !== null) parts.push({ w: RESULTS_W_STABILITY, v: stability });
  if (parts.length === 0) return null;
  const wSum = parts.reduce((a, p) => a + p.w, 0);
  return round2(parts.reduce((a, p) => a + p.w * p.v, 0) / wSum);
}
