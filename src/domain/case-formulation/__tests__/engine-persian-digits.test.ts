import { describe, it, expect } from 'vitest';
import { formulateCase, type WechslerResult } from '../index';
import { wechslerFromEvent } from '../engine.js';

type Formulation = ReturnType<typeof formulateCase>;
type Pattern = Formulation['patterns'][number];

const child = { id: 's-fa-digits', ageYears: 9 };
const manual = (vals: Record<string, string>) => Object.fromEntries(Object.entries(vals).map(([k, v]) => [k, { value: v }]));
const w = (vals: Record<string, string>): WechslerResult | null => wechslerFromEvent(manual(vals)) as WechslerResult | null;
const otVisualDelayed = { domains: [{ key: 'visual', scored: 5, notYet: 4, withHelp: 1, skills: [] }] };
const patternOf = (f: Formulation, key: string): Pattern => {
  const p = f.patterns.find((x) => x.key === key);
  expect(p).toBeDefined();
  return p!;
};
const snap = (toolKey: string) => ({
  eventId: crypto.randomUUID(),
  toolKey,
  status: 'completed',
  occurredAt: new Date().toISOString(),
  payload: Object.fromEntries(Array.from({ length: 26 }, (_, i) => [`s${String(i + 1).padStart(2, '0')}`, { value: 3 }])),
  analysis: { score: 78, flags: [], subscaleScores: [{ id: 'ia', score: 27, color: 'danger' }, { id: 'hi', score: 27, color: 'danger' }, { id: 'odd', score: 24, color: 'danger' }], band: null },
  bands: null,
});
const probe = (toolKey: string, valueField: string, gradeField: string, value: string) => ({
  eventId: crypto.randomUUID(),
  toolKey,
  status: 'completed',
  occurredAt: new Date().toISOString(),
  payload: { [valueField]: { value }, [gradeField]: { value: 'سوم' } },
  analysis: null,
  bands: null,
});

describe('ارقام فارسی/عربی روی مسیر P7/P8 — پچ باندل engine.js', () => {
  it('ریشه: indicesFa همیشه با ارقام فارسی رندر می‌شود، حتی با ورودی ASCII', () => {
    const f = formulateCase({ events: [], wechsler: w({ vci: '120', pri: '95', fsiq: '100' }), ot: null, gates: null, child });
    const link = f.wechslerLink as { indicesFa?: string[] } | null;
    expect(link?.indicesFa).toEqual(['VCI=۱۲۰', 'PRI=۹۵', 'FSIQ=۱۰۰']);
  });

  it('P8: شاخص‌های فارسی «۱۲۰/۹۵» همان نتیجهٔ ASCII «120/95» را می‌دهد و الگو فعال می‌شود', () => {
    const fa = formulateCase({ events: [], wechsler: w({ vci: '۱۲۰', pri: '۹۵', fsiq: '۱۰۰' }), ot: otVisualDelayed, gates: null, child });
    const en = formulateCase({ events: [], wechsler: w({ vci: '120', pri: '95', fsiq: '100' }), ot: otVisualDelayed, gates: null, child });
    expect(patternOf(fa, 'P8_NVLD').status).toBe('active');
    expect(patternOf(fa, 'P8_NVLD')).toEqual(patternOf(en, 'P8_NVLD'));
  });

  it('P8: شکاف ۵ (<۱۵) با ارقام فارسی → ruled_out، نه candidate', () => {
    const f = formulateCase({ events: [], wechsler: w({ vci: '۱۰۰', pri: '۹۵', fsiq: '۱۰۰' }), ot: null, gates: null, child });
    expect(patternOf(f, 'P8_NVLD').status).toBe('ruled_out');
  });

  it('P8: پشتیبانی دیداری از پروب حساب با ارقام عربی-هندی «١٠» (نرمال‌سازی num3)', () => {
    const events = [probe('ce-probe-calc-v1', 'digits2min', 'calc_grade', '١٠')];
    const fa = formulateCase({ events, wechsler: w({ vci: '۱۲۰', pri: '۹۵', fsiq: '۱۰۰' }), ot: null, gates: null, child });
    expect(patternOf(fa, 'P8_NVLD').status).toBe('active');
  });

  it('P7: مسیر شاخص تیزهوشانه — VCI «۱۳۵» (≥۱۳۰) → active؛ همان ASCII «135»', () => {
    const base = { events: [snap('ce-snap-iv-p-v1'), snap('ce-snap-iv-t-v1')], ot: null, gates: null, child };
    const fa = formulateCase({ ...base, wechsler: w({ vci: '۱۳۵', pri: '۱۱۰', wmi: '۸۰', fsiq: '۱۱۰' }) });
    const en = formulateCase({ ...base, wechsler: w({ vci: '135', pri: '110', wmi: '80', fsiq: '110' }) });
    expect(patternOf(fa, 'P7_TWO_E').status).toBe('active');
    expect(patternOf(fa, 'P7_TWO_E')).toEqual(patternOf(en, 'P7_TWO_E'));
  });

  it('P7: مسیر FSIQ — «١٣٠» عربی-هندی و «۱30» مخلوط همان «130» را می‌دهند', () => {
    const base = { events: [snap('ce-snap-iv-p-v1'), snap('ce-snap-iv-t-v1')], ot: null, gates: null, child };
    const ar = formulateCase({ ...base, wechsler: w({ fsiq: '١٣٠' }) });
    const mixed = formulateCase({ ...base, wechsler: w({ fsiq: '۱30' }) });
    const en = formulateCase({ ...base, wechsler: w({ fsiq: '130' }) });
    expect(patternOf(ar, 'P7_TWO_E').status).toBe('active');
    expect(patternOf(ar, 'P7_TWO_E')).toEqual(patternOf(en, 'P7_TWO_E'));
    expect(patternOf(mixed, 'P7_TWO_E')).toEqual(patternOf(en, 'P7_TWO_E'));
  });

  it('P7: بدون نرمال‌سازی، FSIQ عربی-هندی «١١۰» null می‌شد و الگو ruled_out می‌شد؛ حالا همان ۱۱۰', () => {
    const base = { events: [snap('ce-snap-iv-p-v1'), snap('ce-snap-iv-t-v1')], ot: null, gates: null, child };
    const ar = formulateCase({ ...base, wechsler: w({ fsiq: '١١٠' }) });
    const en = formulateCase({ ...base, wechsler: w({ fsiq: '110' }) });
    expect(ar.wechslerLink).toEqual(en.wechslerLink);
    expect((ar.wechslerLink as { iqValue: number | null } | null)?.iqValue).toBe(110);
    expect(patternOf(ar, 'P7_TWO_E')).toEqual(patternOf(en, 'P7_TWO_E'));
  });

  it('P8: ارقام مخلوط «۱2۰/۹5» همان ۱۲۰/۹۵', () => {
    const mixed = formulateCase({ events: [], wechsler: w({ vci: '۱2۰', pri: '۹5', fsiq: '۱۰۰' }), ot: otVisualDelayed, gates: null, child });
    const fa = formulateCase({ events: [], wechsler: w({ vci: '۱۲۰', pri: '۹۵', fsiq: '۱۰۰' }), ot: otVisualDelayed, gates: null, child });
    expect(patternOf(mixed, 'P8_NVLD').status).toBe('active');
    expect(patternOf(mixed, 'P8_NVLD')).toEqual(patternOf(fa, 'P8_NVLD'));
  });
});
