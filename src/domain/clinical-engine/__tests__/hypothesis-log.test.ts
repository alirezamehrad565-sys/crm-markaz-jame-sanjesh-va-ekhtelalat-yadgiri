import { describe, it, expect } from 'vitest';
import { HYPOTHESIS_LOG_SUMMARY_MAX, hypothesisLogSummary } from '../hypothesis-log';
import type { RankedHypothesis } from '../types';

const WORDS = ['آب', 'باد', 'بار', 'برف'];

function hypothesis(targetKey: string, targetTitle: string, score = 4): RankedHypothesis {
  return {
    targetKey,
    targetTitle,
    confidence: 'متوسط',
    score,
    evidenceFa: [],
    missingFa: [],
    differentialsFa: [],
    criteriaSummary: { met: 0, partial: 0, unknown: 0, notMet: 0 },
    exclusionsFa: [],
    exclusionPenalty: 0,
    needsExclusionRuling: false,
    atomIds: []
  };
}

const lastToken = (s: string) => s.trim().split(/\s+/).pop() ?? '';

describe('خلاصهٔ لج فرضیه — برش روی مرز واژه', () => {
  it('فهرست کوتاه دست‌نخورده می‌ماند و «…» نمی‌گیرد', () => {
    const summary = hypothesisLogSummary([hypothesis('dyslexia', 'نارساخوانی'), hypothesis('adhd', 'پرخاشگری', 2)]);
    expect(summary).toBe('لج فرضیه: ۱. نارساخوانی (امتیاز ۴، اطمینان متوسط) · ۲. پرخاشگری (امتیاز ۲، اطمینان متوسط)');
    expect(summary).not.toContain('…');
  });

  it('فهرست بلند: سقف ۳۰۰ حفظ می‌شود، با «…» تمام می‌شود و واژهٔ آخر نیمه‌کاره نیست', () => {
    const title = Array.from({ length: 40 }, (_, i) => WORDS[i % WORDS.length]).join(' ');
    const ranked = [hypothesis('dyslexia', title), hypothesis('adhd', title, 3), hypothesis('odd', title, 2)];
    const summary = hypothesisLogSummary(ranked);
    expect(summary.length).toBeLessThanOrEqual(HYPOTHESIS_LOG_SUMMARY_MAX);
    expect(summary.startsWith('لج فرضیه: ۱. ')).toBe(true);
    expect(summary.endsWith('…')).toBe(true);
    expect(summary).not.toContain('۳. ');
    const body = summary.slice(0, -1);
    expect(WORDS).toContain(lastToken(body));
    const expectedHead = ranked
      .slice(0, 3)
      .map((h, i) => `${['۱', '۲', '۳'][i]}. ${h.targetTitle} (امتیاز ${['۴', '۳', '۲'][i]}، اطمینان متوسط)`)
      .join(' · ');
    const full = `لج فرضیه: ${expectedHead}`;
    expect(full.startsWith(body)).toBe(true);
    expect([' ', '·']).toContain(full.charAt(body.length));
  });

  it('بدون هیچ مرز واژه در نیمهٔ دوم پنجره: برش سخت همچنان زیر سقف و با «…» می‌ماند', () => {
    const summary = hypothesisLogSummary([hypothesis('dyslexia', 'آ'.repeat(400))]);
    expect(summary.length).toBeLessThanOrEqual(HYPOTHESIS_LOG_SUMMARY_MAX);
    expect(summary.endsWith('…')).toBe(true);
    expect(summary.startsWith('لج فرضیه: ۱. آآ')).toBe(true);
  });
});
