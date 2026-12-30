import { fa } from '../format.js';

export const PROBE_DIRECTION_LABELS = { higher_better: 'بیشتر بهتر', lower_better: 'کمتر بهتر' };

export function directionLabelOf(direction) {
  return PROBE_DIRECTION_LABELS[direction] ?? null;
}

export function directionBadgeOf(series) {
  const label = directionLabelOf(series?.direction);
  if (!label) return null;
  const title = series.direction === 'lower_better'
    ? 'جهت سنجه: کمتر بهتر — کاهش اندازه یعنی بهبود'
    : 'جهت سنجه: بیشتر بهتر — افزایش اندازه یعنی بهبود';
  return { cls: 'badge--neutral', label, title };
}

export function limitBadgeOf(series) {
  const lw = series?.limitWarning;
  if (!lw) return null;
  return { cls: 'badge--warning', label: lw.label, title: lw.text };
}

export function chartGoalLineOf(series) {
  const gl = series?.goalLine;
  if (!gl || gl.startValue == null || gl.weeklyGain == null) return null;
  const points = series?.points ?? [];
  if (points.length < 2) return null;
  const spanMs = new Date(points[points.length - 1].takenAt) - new Date(points[0].takenAt);
  if (!Number.isFinite(spanMs)) return null;
  const weeks = Math.min(gl.windowWeeks ?? 6, Math.max(spanMs / 864e5 / 7, 1 / 7));
  const toY = gl.startValue + gl.weeklyGain * weeks;
  const descending = gl.weeklyGain < 0;
  if (descending ? toY >= gl.startValue : toY <= gl.startValue) return null;
  const dirLabel = descending ? 'کمتر بهتر — نزولی' : 'بیشتر بهتر — صعودی';
  return {
    fromY: gl.startValue,
    toY,
    label: `خط هدف (${dirLabel} — ${fa(Math.abs(Math.round(gl.weeklyGain * 100) / 100))} در هفته)`
  };
}

export function trendLabelOf(series, fourPointLabel) {
  if (!fourPointLabel) return fourPointLabel;
  if (series?.direction !== 'lower_better') return fourPointLabel;
  return fourPointLabel
    .replace('صعود', 'بهبود (کاهش سنجه)')
    .replace('نزول', 'افت (افزایش سنجه)');
}

export function schoolReportHref(studentId, pathId) {
  return `#/students/${studentId}/progress-report?pathway=${pathId}&audience=school`;
}
