export const PATH_PROBE_DEFAULT_THRESHOLD = 80;
export const PATH_PROBE_MASTERY_STREAK = 2;
export const PROBE_TREND_MIN_POINTS = 4;

export const PROBE_SERIES_WINDOW = 400;
export const PROBE_TRUNCATION_NOTICE = 'بیش از ۴۰۰ ثبت وجود دارد؛ نمودار فقط ۴۰۰ ثبت آخر را نشان می‌دهد';

export interface ProbeTruncationFlag {
  truncated?: true;
  truncatedNotice?: string;
}

export function probeTruncationFlagOf(truncated: boolean): ProbeTruncationFlag {
  return truncated ? { truncated: true, truncatedNotice: PROBE_TRUNCATION_NOTICE } : {};
}

export type ProbeDirection = 'higher_better' | 'lower_better';

export function normalizeProbeDirection(value?: string | null): ProbeDirection {
  return value === 'lower_better' ? 'lower_better' : 'higher_better';
}

export interface ProbeVerdict {
  key: 'insufficient' | 'improving' | 'gradual' | 'plateau' | 'slight_decline' | 'regressed';
  label: string;
  text: string;
  good: 1 | 0 | -1;
}

export interface ProbeMasteryEvaluation {
  achieved: boolean;
  threshold: number;
  streak: number;
  sinceAt: string | null;
}

export interface ProbePointLike {
  value: number;
  takenAt: string;
}

export function olsSlopeOf(values: number[]): number {
  const n = values.length;
  if (n < 2) return 0;
  const mx = (n - 1) / 2;
  const my = values.reduce((a, b) => a + b, 0) / n;
  let numr = 0;
  let den = 0;
  for (let i = 0; i < n; i++) {
    numr += (i - mx) * (values[i] - my);
    den += (i - mx) * (i - mx);
  }
  return den ? numr / den : 0;
}

export function masteryOf(
  series: ProbePointLike[],
  threshold: number = PATH_PROBE_DEFAULT_THRESHOLD,
  streakNeeded: number = PATH_PROBE_MASTERY_STREAK,
  direction?: string | null
): ProbeMasteryEvaluation {
  const dir = normalizeProbeDirection(direction);
  let streak = 0;
  for (let i = series.length - 1; i >= 0; i--) {
    const hit = dir === 'lower_better' ? series[i].value <= threshold : series[i].value >= threshold;
    if (hit) streak += 1;
    else break;
  }
  if (streak >= streakNeeded) {
    const sinceIdx = series.length - streakNeeded;
    return { achieved: true, threshold, streak, sinceAt: series[sinceIdx].takenAt };
  }
  return { achieved: false, threshold, streak, sinceAt: null };
}

export function probeVerdictOf(slope: number, span: number, count: number): ProbeVerdict {
  if (count < 2) {
    return {
      key: 'insufficient',
      label: 'داده کافی نیست',
      text: 'حداقل چهار پراپ برای داوری روند و دو پراپ پیاپیِ بالای ملاک برای تسلط لازم است.',
      good: 0
    };
  }
  if (count < PROBE_TREND_MIN_POINTS) {
    return {
      key: 'insufficient',
      label: 'داده کافی نیست — روند از ۴ نقطه به بعد سنجیده می‌شود',
      text: 'با دو یا سه پراپ فقط تسلط قضاوت می‌شود؛ روند هنوز سنجیده نمی‌شود.',
      good: 0
    };
  }
  const rel = (slope / Math.max(span, 1)) * 100;
  if (rel >= 5) {
    return {
      key: 'improving',
      label: 'بهبود روشن',
      text: 'روند پراپ صعود آشکار دارد — تداوم مداخله با همین شدت.',
      good: 1
    };
  }
  if (rel >= 2) {
    return {
      key: 'gradual',
      label: 'بهبود تدریجی',
      text: 'روند پراپ صعودی آرام اما پیوسته است.',
      good: 1
    };
  }
  if (rel > -2) {
    return {
      key: 'plateau',
      label: 'تقریباً پایدار',
      text: 'پراپ تغییر معنادار نشان نمی‌دهد — با خط پایه و معیار هدف قضاوت شود.',
      good: 0
    };
  }
  if (rel > -5) {
    return {
      key: 'slight_decline',
      label: 'افت خفیف',
      text: 'افت خفیف در پراپ دیده می‌شود — دشواری تکالیف و انگیزش بازبینی شود.',
      good: -1
    };
  }
  return {
    key: 'regressed',
    label: 'افت روشن',
    text: 'افت روشن در پراپ — بازسنجی و بازنگری برنامه مداخله لازم است.',
    good: -1
  };
}

export const PROBE_LIMIT_NOTICE = 'به بهبود بیشتر با این سنجه نمی‌رسیم — سنجه یا هدف را بازبینی کن.';

export type ProbeLimitKey = 'ceiling' | 'floor';

export interface ProbeLimitWarning {
  key: ProbeLimitKey;
  bound: number;
  label: string;
  text: string;
}

export interface ProbeLimitOptions {
  direction?: string | null;
  ceiling?: number | null;
}

export function limitWarningOf(series: ProbePointLike[], opts: ProbeLimitOptions = {}): ProbeLimitWarning | null {
  if (series.length < 2) return null;
  const direction = normalizeProbeDirection(opts.direction);
  const tail = series.slice(-2);
  const pinnedAt = (bound: number) => tail.every((p) => p.value === bound);
  if (direction === 'lower_better' && pinnedAt(0)) {
    return { key: 'floor', bound: 0, label: 'سنجه روی کف ممکن', text: PROBE_LIMIT_NOTICE };
  }
  const ceiling = opts.ceiling;
  if (direction === 'higher_better' && ceiling != null && Number.isFinite(ceiling) && pinnedAt(ceiling)) {
    return { key: 'ceiling', bound: ceiling, label: 'سنجه روی سقف ممکن', text: PROBE_LIMIT_NOTICE };
  }
  return null;
}

export interface ProbeSeriesEvaluation {
  slope: number;
  verdict: ProbeVerdict;
  mastery: ProbeMasteryEvaluation;
  latestValue: number | null;
  count: number;
  direction: ProbeDirection;
  limitWarning: ProbeLimitWarning | null;
  monitor: ProbeMonitor;
}


export type FourPointKey = 'insufficient' | 'rising' | 'falling' | 'indeterminate';

export interface FourPointEvaluation {
  key: FourPointKey;
  label: string;
  window: number | null;
  above: number | null;
  baseline: number | null;
}

export function fourPointRuleOf(series: ProbePointLike[]): FourPointEvaluation {
  if (series.length < 6) {
    return { key: 'insufficient', label: 'برای قاعده ۴-نقطه حداقل شش داده لازم است', window: null, above: null, baseline: null };
  }
  const window = Math.min(8, series.length);
  const w = series.slice(-window).map((p) => p.value);
  const head = w.slice(0, window - 4);
  const tail = w.slice(window - 4);
  const sorted = [...head].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  const baseline = sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
  const above = tail.filter((v) => v > baseline).length;
  const below = tail.filter((v) => v < baseline).length;
  if (above >= 3) return { key: 'rising', label: '۴-نقطه: صعود', window, above, baseline };
  if (below >= 3) return { key: 'falling', label: '۴-نقطه: نزول', window, above, baseline };
  return { key: 'indeterminate', label: '۴-نقطه: نامعین', window, above, baseline };
}

export type StallKey = 'continue' | 'dose' | 'change' | 'none';

export interface StallJudgement {
  key: StallKey;
  label: string;
  hint: string;
}

export function stallJudgementOf(
  verdict: ProbeVerdict,
  fourPoint: FourPointEvaluation,
  mastery: ProbeMasteryEvaluation
): StallJudgement {
  const threeWay = 'گزینه‌ها: ادامه همین برنامه / افزایش دوز (تعداد و تناوب جلسه) / تغییر روش مداخله.';
  if (mastery.achieved) {
    return { key: 'none', label: 'تسلط تأییدشده', hint: `ملاک تسلط در دنباله پیاپی برقرار است — به فاز تعمیم و کاهش دوز پایش فکر کنید. ${threeWay}` };
  }
  if (verdict.key === 'insufficient') {
    return { key: 'none', label: 'داده کافی نیست', hint: 'روند هنوز سنجیده نمی‌شود؛ تا حداقل ۴ پراپ ثبت شود، دوز یا روش مداخله به‌خاطر روند تغییر نمی‌کند.' };
  }
  if (verdict.good === 1 && fourPoint.key === 'rising') {
    return { key: 'continue', label: 'روند مثبت — ادامه', hint: `شیب و قاعده ۴-نقطه هر دو صعودند؛ همین برنامه با همین دوز ادامه یابد. ${threeWay}` };
  }
  if (verdict.good === -1 || fourPoint.key === 'falling') {
    return { key: 'change', label: 'افت — تغییر روش', hint: `شیب یا قاعده ۴-نقطه نزولی است؛ ادامه همین دوز منطقی نیست — روش مداخله بازنگری شود. ${threeWay}` };
  }
  if (verdict.key === 'gradual') {
    return { key: 'continue', label: 'بهبود آرام — ادامه با پایش', hint: `صعود آرام اما پیوسته؛ برنامه ادامه یابد و دوز در بازنگری هفتگی سنجیده شود. ${threeWay}` };
  }
  return { key: 'dose', label: 'سکون — افزایش دوز', hint: `روند هنوز حرکتی نکرده؛ پیش از تغییر روش، دوز (تعداد/تناوب جلسه و تمرین خانگی) افزایش یابد. ${threeWay}` };
}

export const GOAL_LINE_WINDOW_WEEKS = 6;

export interface GoalLineSpec {
  startAt: string;
  startValue: number;
  weeklyGain: number;
  windowWeeks: number;
  criterion: number;
  direction: ProbeDirection;
}

export function goalLineOf(
  series: ProbePointLike[],
  criterion: number,
  windowWeeks: number = GOAL_LINE_WINDOW_WEEKS,
  direction?: string | null
): GoalLineSpec | null {
  if (series.length < 2) return null;
  const first = series[0];
  const dir = normalizeProbeDirection(direction);
  const weeklyGain = (criterion - first.value) / Math.max(windowWeeks, 1);
  return {
    startAt: first.takenAt,
    startValue: first.value,
    weeklyGain: Math.round(weeklyGain * 100) / 100,
    windowWeeks,
    criterion,
    direction: dir
  };
}

export interface ProbeMonitor {
  fourPoint: FourPointEvaluation;
  stall: StallJudgement;
}

export interface ProbeSeriesOptions {
  direction?: string | null;
  ceiling?: number | null;
}

export function evaluateProbeSeries(
  series: ProbePointLike[],
  threshold: number = PATH_PROBE_DEFAULT_THRESHOLD,
  opts: ProbeSeriesOptions = {}
): ProbeSeriesEvaluation {
  const count = series.length;
  const values = series.map((p) => p.value);
  const slope = olsSlopeOf(values);
  const direction = normalizeProbeDirection(opts.direction);
  const oriented = direction === 'lower_better' ? series.map((p) => ({ value: -p.value, takenAt: p.takenAt })) : series;
  const orientedSlope = olsSlopeOf(oriented.map((p) => p.value));
  const span = count ? Math.max(...values) - Math.min(...values) : 0;
  const verdict = probeVerdictOf(orientedSlope, span, count);
  const mastery = masteryOf(series, threshold, PATH_PROBE_MASTERY_STREAK, direction);
  const fourPoint = fourPointRuleOf(oriented);
  const stall = stallJudgementOf(verdict, fourPoint, mastery);
  const limitWarning = limitWarningOf(series, { direction, ceiling: opts.ceiling });
  return {
    slope,
    verdict,
    mastery,
    latestValue: count ? values[count - 1] : null,
    count,
    direction,
    limitWarning,
    monitor: { fourPoint, stall }
  };
}
