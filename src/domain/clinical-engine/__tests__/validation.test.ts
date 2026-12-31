import { describe, it, expect } from 'vitest';
import { computeValidationKpis, type ValidationPathInput } from '../validation';
import type { PathDecision, RankedHypothesis } from '../types';

const NOW = new Date('2026-10-13T06:00:00.000Z');

function hypothesis(targetKey: string): RankedHypothesis {
  return {
    targetKey,
    targetTitle: targetKey,
    confidence: 'متوسط',
    score: 3,
    evidenceFa: [],
    missingFa: [],
    differentialsFa: [],
    criteriaSummary: { met: 1, partial: 0, unknown: 0, notMet: 0 },
    exclusionsFa: [],
    exclusionPenalty: 0,
    needsExclusionRuling: false,
    atomIds: []
  };
}

function decision(action: PathDecision['action']): PathDecision {
  return { action, by: 's1', byName: 'درمانگر', at: NOW.toISOString(), note: null };
}

function path(id: string, input: Pick<ValidationPathInput, 'targetKey' | 'engineHypothesis' | 'decision'>): ValidationPathInput {
  return { id, studentId: 'st1', reassessAt: null, ...input };
}

const kpisOf = (paths: ValidationPathInput[]) => computeValidationKpis(paths, [], [], [], NOW);

describe('هم‌گرایی فرضیه — KPI سخت‌گیرانه فقط تطابق هدف تصمیم با هدف فرضیهٔ موتور را می‌شمارد', () => {
  it('تأیید با هدف تطبیقی می‌شمارد؛ تأیید با هدف ویرایش‌شده یا بدون فرضیهٔ موتور در KPI سخت‌گیرانه نمی‌آید', () => {
    const k = kpisOf([
      path('a', { targetKey: 'dyslexia', engineHypothesis: hypothesis('dyslexia'), decision: decision('confirm') }),
      path('b', { targetKey: 'adhd', engineHypothesis: hypothesis('dyslexia'), decision: decision('confirm') }),
      path('c', { targetKey: 'odd', engineHypothesis: null, decision: decision('confirm') }),
      path('d', { targetKey: 'odd', engineHypothesis: hypothesis('odd'), decision: decision('reject') })
    ]);
    expect(k.hypothesisConvergence).toEqual({ pct: 50, base: 4, hit: 2 });
    expect(k.strictHypothesisConvergence).toEqual({ pct: 25, base: 4, hit: 1 });
  });

  it('رد مسیر با فرضیهٔ موتور در هیچ‌یک از دو KPI نمی‌شمارد و پایهٔ هر دو یکسان است', () => {
    const k = kpisOf([path('a', { targetKey: 'dyslexia', engineHypothesis: hypothesis('dyslexia'), decision: decision('reject') })]);
    expect(k.hypothesisConvergence).toEqual({ pct: 0, base: 1, hit: 0 });
    expect(k.strictHypothesisConvergence).toEqual({ pct: 0, base: 1, hit: 0 });
  });

  it('ردیف‌های بدون هدف شناخته‌شده (سیم‌کشی نشده) پایهٔ KPI سخت‌گیرانه را نمی‌سازند — درصد تهی می‌ماند', () => {
    const k = kpisOf([path('a', { engineHypothesis: hypothesis('dyslexia'), decision: decision('confirm') })]);
    expect(k.hypothesisConvergence).toEqual({ pct: 100, base: 1, hit: 1 });
    expect(k.strictHypothesisConvergence).toEqual({ pct: null, base: 0, hit: 0 });
  });

  it('مخلوط ردیف‌های با و بدون هدف: پایهٔ سخت‌گیرانه فقط ردیف‌های قابل‌راستی‌آزمایی است', () => {
    const k = kpisOf([
      path('a', { targetKey: 'dyslexia', engineHypothesis: hypothesis('dyslexia'), decision: decision('confirm') }),
      path('b', { engineHypothesis: hypothesis('dyslexia'), decision: decision('confirm') })
    ]);
    expect(k.hypothesisConvergence).toEqual({ pct: 100, base: 2, hit: 2 });
    expect(k.strictHypothesisConvergence).toEqual({ pct: 100, base: 1, hit: 1 });
  });

  it('بدون تصمیم هیچ KPI عدد نمی‌شود', () => {
    const k = kpisOf([path('a', { targetKey: 'dyslexia', engineHypothesis: hypothesis('dyslexia'), decision: null })]);
    expect(k.hypothesisConvergence.pct).toBeNull();
    expect(k.strictHypothesisConvergence.pct).toBeNull();
  });
});
