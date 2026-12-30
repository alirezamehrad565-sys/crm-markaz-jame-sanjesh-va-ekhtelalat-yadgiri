import { describe, it, expect } from 'vitest';
import { formulateCase } from '../index';

type Formulation = ReturnType<typeof formulateCase>;

const child = { id: 's-dcdq-edge', ageYears: 9 };
const dcdqEvent = (score: number, band: 'danger' | 'warn') => ({
  eventId: crypto.randomUUID(),
  toolKey: 'ce-dcdq-v1',
  typeTitle: 'پرسش‌نامه هماهنگی حرکتی — فرم خانواده (DCDQ)',
  status: 'completed',
  occurredAt: new Date().toISOString(),
  payload: {},
  analysis: { score, band, flags: [], subscaleScores: [] },
  bands: [
    { label: 'danger', color: 'danger' },
    { label: 'warn', color: 'warn' },
    { label: 'ok', color: 'ok' }
  ],
});
const motorRows = (f: Formulation) =>
  (f.constructs.find((c) => c.key === 'motor_coord')?.evidenceFa ?? []).filter((r) => r.signal === 'dcdq_danger');
const motorHypothesis = (f: Formulation) => f.inferenceRanked?.find((h) => h.targetKey === 'motor_coordination');

describe('برش سنی DCDQ — مقایسهٔ اکید (<) در engine.js و infer', () => {
  it('نمرهٔ برابر با برشِ گروه سنی (۹ سال → ۴۰) شاهد خطر نمی‌سازد', () => {
    const f = formulateCase({ events: [dcdqEvent(40, 'warn')] as never, wechsler: null, ot: null, gates: null, child });
    expect(motorRows(f)).toHaveLength(0);
  });

  it('نمرهٔ یک واحد زیر برش (۳۹) شاهد خطر می‌سازد', () => {
    const f = formulateCase({ events: [dcdqEvent(39, 'danger')] as never, wechsler: null, ot: null, gates: null, child });
    expect(motorRows(f).length).toBeGreaterThanOrEqual(1);
  });

  it('سن کودک از formulation به runInference می‌رسد: dcd.a با ۳۹ met و با ۴۰ not_met', () => {
    const low = formulateCase({ events: [dcdqEvent(39, 'danger')] as never, wechsler: null, ot: null, gates: null, child });
    expect(motorHypothesis(low)?.criteriaSummary.met).toBeGreaterThanOrEqual(1);
    const atCut = formulateCase({ events: [dcdqEvent(40, 'warn')] as never, wechsler: null, ot: null, gates: null, child });
    expect(motorHypothesis(atCut)?.criteriaSummary.notMet).toBeGreaterThanOrEqual(1);
  });
});
