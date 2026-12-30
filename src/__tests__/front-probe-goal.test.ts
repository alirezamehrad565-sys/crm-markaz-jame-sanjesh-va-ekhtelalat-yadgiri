import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  directionLabelOf,
  directionBadgeOf,
  limitBadgeOf,
  chartGoalLineOf,
  trendLabelOf,
  schoolReportHref
  // @ts-ignore
} from '../../public/assets/js/profile/probe-goal.js';

const ROOT = join(__dirname, '../..');
const read = (p: string) => readFileSync(join(ROOT, p), 'utf8');

describe('probe-goal — جهت، خط هدف و هشدار سقف/کف در کلاینت', () => {
  it('برچسب جهت فقط برای دو جهت شناخته‌شده', () => {
    expect(directionLabelOf('higher_better')).toBe('بیشتر بهتر');
    expect(directionLabelOf('lower_better')).toBe('کمتر بهتر');
    expect(directionLabelOf(null)).toBeNull();
    expect(directionLabelOf('weird')).toBeNull();
  });

  it('بج جهت و بج هشدار سقف/کف با کلاس و متن راهنما ساخته می‌شوند', () => {
    const dir = directionBadgeOf({ direction: 'lower_better' });
    expect(dir).toEqual({ cls: 'badge--neutral', label: 'کمتر بهتر', title: 'جهت سنجه: کمتر بهتر — کاهش اندازه یعنی بهبود' });
    expect(directionBadgeOf({})).toBeNull();
    const limit = limitBadgeOf({ limitWarning: { key: 'floor', bound: 0, label: 'سنجه روی کف ممکن', text: 'به بهبود بیشتر با این سنجه نمی‌رسیم — سنجه یا هدف را بازبینی کن.' } });
    expect(limit!.cls).toBe('badge--warning');
    expect(limit!.label).toBe('سنجه روی کف ممکن');
    expect(limitBadgeOf({ limitWarning: null })).toBeNull();
    expect(limitBadgeOf({})).toBeNull();
  });

  it('خط هدف از خروجی سرور: نزولی برای کمتر بهتر و صعودی برای بیشتر بهتر', () => {
    const points = [
      { value: 25, takenAt: '2025-01-01T09:00:00.000Z' },
      { value: 20, takenAt: '2025-01-15T09:00:00.000Z' }
    ];
    const down = chartGoalLineOf({ direction: 'lower_better', goalLine: { startValue: 25, weeklyGain: -3.33, windowWeeks: 6, criterion: 5, direction: 'lower_better' }, points });
    expect(down).not.toBeNull();
    expect(down!.fromY).toBe(25);
    expect(down!.toY).toBeLessThan(25);
    expect(down!.label).toContain('نزولی');

    const up = chartGoalLineOf({ direction: 'higher_better', goalLine: { startValue: 40, weeklyGain: 5, windowWeeks: 6, criterion: 70, direction: 'higher_better' }, points: [
      { value: 40, takenAt: '2025-01-01T09:00:00.000Z' },
      { value: 46, takenAt: '2025-01-15T09:00:00.000Z' }
    ] });
    expect(up).not.toBeNull();
    expect(up!.toY).toBeGreaterThan(40);
    expect(up!.label).toContain('صعودی');
    expect(chartGoalLineOf({ goalLine: null, points: [] })).toBeNull();
    expect(chartGoalLineOf({ goalLine: { startValue: 25, weeklyGain: -3.33, windowWeeks: 6 }, points: [points[0]] })).toBeNull();
  });

  it('برچسب ۴-نقطه برای سنجهٔ کمتر بهتر در فضای بهبود خوانده می‌شود', () => {
    expect(trendLabelOf({ direction: 'lower_better' }, '۴-نقطه: صعود')).toContain('کاهش سنجه');
    expect(trendLabelOf({ direction: 'lower_better' }, '۴-نقطه: نزول')).toContain('افزایش سنجه');
    expect(trendLabelOf({ direction: 'higher_better' }, '۴-نقطه: صعود')).toBe('۴-نقطه: صعود');
    expect(trendLabelOf({}, '۴-نقطه: نامعین')).toBe('۴-نقطه: نامعین');
  });

  it('لینک گزارش مدرسه به نمای موجود گزارش پیشرفت با دریچهٔ مدرسه می‌رود', () => {
    expect(schoolReportHref('stu-1', 'path-9')).toBe('#/students/stu-1/progress-report?pathway=path-9&audience=school');
    const pr = read('public/assets/js/views/progress-report.js');
    expect(pr).toContain("audience: ctx.query?.audience ?? null");
    expect(pr).toContain("if (AUD_CHIPS.some((a) => a.key === audiencePreset)) audience = audiencePreset;");
  });

  it('نمای مسیر مداخله از زیرماژول مصرف می‌کند و therapy-line کوچک می‌ماند', () => {
    const clx = read('public/assets/js/clinical-insights.js');
    expect(clx).toContain("import { directionBadgeOf, limitBadgeOf, chartGoalLineOf, trendLabelOf, schoolReportHref } from './profile/probe-goal.js'");
    expect(clx).toContain("schoolReportHref(student.id, p.id)");
    expect(clx).toContain('گزارش مدرسه');
    const line = read('public/assets/js/profile/therapy-line.js');
    expect(line.split('\n').length).toBeLessThanOrEqual(40);
  });
});
