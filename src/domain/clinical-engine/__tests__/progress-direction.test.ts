import { describe, expect, it } from 'vitest';
import {
  evaluateProbeSeries,
  goalLineOf,
  GOAL_LINE_WINDOW_WEEKS,
  limitWarningOf,
  masteryOf,
  normalizeProbeDirection,
  PROBE_LIMIT_NOTICE
} from '../progress';
import type { ProbePointLike } from '../progress';

function seriesOf(values: number[], startIso = '2025-01-01T09:00:00.000Z', stepMs = 86400000): ProbePointLike[] {
  return values.map((value, i) => ({ value, takenAt: new Date(Date.parse(startIso) + i * stepMs).toISOString() }));
}

describe('نرمال‌سازی جهت سنجه', () => {
  it('تنها lower_better نزولی می‌شود؛ تهی/نامشخص/نامعتبر به پیش‌فرض بیشتر بهتر می‌رسد', () => {
    expect(normalizeProbeDirection('lower_better')).toBe('lower_better');
    expect(normalizeProbeDirection('higher_better')).toBe('higher_better');
    expect(normalizeProbeDirection(null)).toBe('higher_better');
    expect(normalizeProbeDirection(undefined)).toBe('higher_better');
    expect(normalizeProbeDirection('descending')).toBe('higher_better');
    expect(normalizeProbeDirection('LOWER_BETTER')).toBe('higher_better');
  });
});

describe('سنجهٔ نزولی (کمتر بهتر)', () => {
  it('کاهش خطا بهبود شمرده می‌شود: داوری improving و تصمیم ادامه، در حالی که شیب خام منفی می‌ماند', () => {
    const ev = evaluateProbeSeries(seriesOf([12, 10, 9, 8, 7, 5, 4]), 3, { direction: 'lower_better' });
    expect(ev.direction).toBe('lower_better');
    expect(ev.slope).toBeLessThan(0);
    expect(ev.verdict.key).toBe('improving');
    expect(ev.verdict.good).toBe(1);
    expect(ev.monitor.stall.key).toBe('continue');
  });

  it('افزایش خطا برای سنجهٔ نزولی افت است: داوری regressed و تصمیم تغییر روش', () => {
    const ev = evaluateProbeSeries(seriesOf([4, 5, 6, 8, 9, 11, 13]), 3, { direction: 'lower_better' });
    expect(ev.verdict.key).toBe('regressed');
    expect(ev.verdict.good).toBe(-1);
    expect(ev.monitor.stall.key).toBe('change');
  });

  it('تسلط سنجهٔ نزولی با شرط ≤ برقرار می‌شود: دو خطای صفر پیاپی تسلط است', () => {
    const s = seriesOf([6, 3, 1, 0, 0]);
    expect(masteryOf(s, 1, 2, 'lower_better').achieved).toBe(true);
    expect(masteryOf(s, 1).achieved).toBe(false);
    const ev = evaluateProbeSeries(s, 1, { direction: 'lower_better' });
    expect(ev.mastery.achieved).toBe(true);
    expect(ev.mastery.sinceAt).toBe(s[3].takenAt);
  });

  it('قاعده ۴-نقطه در فضای بهبود می‌ماند: همان سری بی‌جهت افت و با جهت کمتر بهتر بهبود خوانده می‌شود', () => {
    const raw = seriesOf([12, 12, 11, 11, 4, 3, 3, 2]);
    const blind = evaluateProbeSeries(raw);
    const ev = evaluateProbeSeries(raw, 80, { direction: 'lower_better' });
    expect(blind.verdict.key).toBe('regressed');
    expect(blind.monitor.fourPoint.key).toBe('falling');
    expect(ev.slope).toBe(blind.slope);
    expect(ev.verdict.key).toBe('improving');
    expect(ev.monitor.fourPoint.key).toBe('rising');
  });
});

describe('خط هدف نزولی برای کمتر بهتر', () => {
  it('هدف ۵ خطا از پایهٔ ۲۵ → گام هفتگی منفی و جهت lower_better در خروجی', () => {
    const s = seriesOf([25, 20]);
    const gl = goalLineOf(s, 5, GOAL_LINE_WINDOW_WEEKS, 'lower_better');
    expect(gl).not.toBeNull();
    expect(gl!.weeklyGain).toBeCloseTo(-20 / 6, 2);
    expect(gl!.direction).toBe('lower_better');
    expect(gl!.startValue).toBe(25);
    expect(gl!.criterion).toBe(5);
  });

  it('همان قرارداد شکل برای بیشتر بهتر ثابت می‌ماند', () => {
    const s = seriesOf([40, 46]);
    const gl = goalLineOf(s, 70, GOAL_LINE_WINDOW_WEEKS, 'higher_better');
    expect(gl!.weeklyGain).toBe(5);
    expect(gl!.direction).toBe('higher_better');
  });
});

describe('هشدار سقف/کف سنجه', () => {
  it('سنجهٔ نزولی نشسته روی کف صفر → هشدار کف با پیام بازبینی سنجه/هدف', () => {
    const s = seriesOf([3, 1, 0, 0]);
    const w = limitWarningOf(s, { direction: 'lower_better' });
    expect(w).not.toBeNull();
    expect(w!.key).toBe('floor');
    expect(w!.bound).toBe(0);
    expect(w!.label).toBe('سنجه روی کف ممکن');
    expect(w!.text).toBe(PROBE_LIMIT_NOTICE);
    const ev = evaluateProbeSeries(s, 80, { direction: 'lower_better' });
    expect(ev.limitWarning).toEqual(w);
  });

  it('سنجهٔ درصدی بیشتر بهتر نشسته روی سقف ۱۰۰ → هشدار سقف؛ بدون سقف شناخته‌شده هشدار نمی‌گیرد', () => {
    const s = seriesOf([98, 100, 100]);
    expect(limitWarningOf(s, { direction: 'higher_better', ceiling: 100 })!.key).toBe('ceiling');
    expect(limitWarningOf(s, { direction: 'higher_better' })).toBeNull();
    const ev = evaluateProbeSeries(s, 80, { direction: 'higher_better', ceiling: 100 });
    expect(ev.limitWarning!.key).toBe('ceiling');
  });

  it('نشستن مقار روی مرز هشدار نمی‌دهد و سری کوتاه بی‌هشدار است', () => {
    expect(limitWarningOf(seriesOf([3, 1, 0, 2]), { direction: 'lower_better' })).toBeNull();
    expect(limitWarningOf(seriesOf([0]), { direction: 'lower_better' })).toBeNull();
    expect(limitWarningOf(seriesOf([100, 100]), { direction: 'higher_better', ceiling: 100 })).not.toBeNull();
    expect(limitWarningOf(seriesOf([100, 99]), { direction: 'higher_better', ceiling: 100 })).toBeNull();
  });
});
