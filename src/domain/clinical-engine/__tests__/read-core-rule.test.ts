import { describe, it, expect } from 'vitest';
import { analyzeReadCore, buildReadCorePayload, READ_CORE_BANDS, READ_CORE_KEY, READ_CORE_SUBSCALES, type ReadCoreLevels } from '@domain/case-events/pure';
import { runInference, ruleColor } from '../infer';
import { RULES, rulesOf, EVIDENCE_WEIGHTS } from '../rules';
import { BASIS_RULES, basisSuggestionsOf } from '../basis';
import type { EvidenceEvent, EvidenceRule, InferenceOutput } from '../types';

const READ_CORE_TITLE = 'چیپ هسته خواندن — ثبت درمانگر';

function ev(toolKey: string, opts: Partial<EvidenceEvent> = {}): EvidenceEvent {
  return {
    eventId: opts.eventId ?? `ev-${toolKey}`,
    toolKey,
    typeTitle: opts.typeTitle ?? toolKey,
    status: opts.status ?? 'completed',
    occurredAt: opts.occurredAt ?? '2026-10-03T08:00:00.000Z',
    payload: opts.payload ?? null,
    analysis: opts.analysis ?? null,
    bands: opts.bands ?? null,
    subscales: opts.subscales ?? null
  };
}

function readCoreEvent(levels: ReadCoreLevels): EvidenceEvent {
  return ev(READ_CORE_KEY, {
    typeTitle: READ_CORE_TITLE,
    payload: buildReadCorePayload(levels),
    analysis: analyzeReadCore(levels),
    bands: [...READ_CORE_BANDS],
    subscales: [...READ_CORE_SUBSCALES]
  });
}

function probeReadV2Danger(): EvidenceEvent {
  return ev('ce-probe-read-v2', {
    typeTitle: 'آزمون کوتاه خواندن — نسخهٔ دوم (تخمین داخلی)',
    analysis: {
      score: 42, band: 'زیر انتظار پایه', answered: 4, total: 4, maxScore: 100,
      subscaleScores: [{ id: 'main', name: 'مقیاس اصلی', score: 42, max: 100, band: 'زیر انتظار پایه', color: 'danger' }]
    }
  });
}

const WEAK: ReadCoreLevels = { pa: 2, dec: 2, flu: 0, voc: 0, comp: 0 };
const BORDERLINE: ReadCoreLevels = { pa: 1, dec: 1, flu: 0, voc: 0, comp: 0 };
const INTACT: ReadCoreLevels = { pa: 0, dec: 0, flu: 0, voc: 0, comp: 0 };

function dysOf(out: InferenceOutput) {
  return out.ranked.find((h) => h.targetKey === 'dyslexia');
}

function readCoreRules(): EvidenceRule[] {
  return rulesOf('dyslexia')!.evidence.filter((r) => r.toolKey === READ_CORE_KEY);
}

describe('ce-read-core-v1 — قرارداد خروجی آنالایزر', () => {
  it('باند کل روی برچسب می‌نشیند و زیرمقیاس rdcore بی‌رنگ است', () => {
    const danger = analyzeReadCore(WEAK);
    expect(danger.score).toBe(4);
    expect(danger.maxScore).toBe(10);
    expect(danger.band).toBe('ضعف آشکار');
    expect(danger.subscaleScores).toHaveLength(1);
    expect(danger.subscaleScores![0].id).toBe('rdcore');
    expect(danger.subscaleScores![0].color).toBeNull();
    expect(danger.subscaleScores![0].band).toBeNull();
    expect(danger.flags).toBeUndefined();

    expect(analyzeReadCore(BORDERLINE).band).toBe('گیر مرزی');
    expect(analyzeReadCore(INTACT).band).toBe('بدون نشان');

    expect(READ_CORE_BANDS.map((b) => [b.label, b.color])).toEqual([
      ['بدون نشان', 'ok'],
      ['گیر مرزی', 'warn'],
      ['ضعف آشکار', 'danger']
    ]);
    expect(READ_CORE_SUBSCALES.map((s) => [s.id, s.bands])).toEqual([['rdcore', null]]);
  });

  it('قاعده با subscaleId رنگ نمی‌گیرد؛ قاعدهٔ باند کل از bands نوع رویداد رنگ می‌گیرد', () => {
    const withSubscale: EvidenceRule = { kind: 'instrument', toolKey: READ_CORE_KEY, subscaleId: 'rdcore', band: 'danger', weight: 2, fa: '' };
    const totalBand: EvidenceRule = { kind: 'instrument', toolKey: READ_CORE_KEY, band: 'danger', weight: 2, fa: '' };
    expect(ruleColor(withSubscale, readCoreEvent(WEAK))).toBeNull();
    expect(ruleColor(totalBand, readCoreEvent(WEAK))).toBe('danger');
    expect(ruleColor(totalBand, readCoreEvent(BORDERLINE))).toBe('warn');
    expect(ruleColor(totalBand, readCoreEvent(INTACT))).toBe('ok');
    expect(ruleColor(totalBand, { ...readCoreEvent(WEAK), bands: null })).toBeNull();
  });
});

describe('ce-read-core-v1 — قاعدهٔ شاهد روی هدف نارساخوانی', () => {
  it('دو قاعدهٔ instrument (danger/warn) با وزن‌های ابزار، بدون subscaleId و بدون رقم/درصد', () => {
    const rules = readCoreRules();
    expect(rules.map((r) => [r.kind, r.band, r.weight])).toEqual([
      ['instrument', 'danger', EVIDENCE_WEIGHTS.instrumentDanger],
      ['instrument', 'warn', EVIDENCE_WEIGHTS.instrumentWarn]
    ]);
    expect(rules.map((r) => r.weight)).toEqual([2, 1]);
    for (const r of rules) {
      expect(r.subscaleId).toBeUndefined();
      expect(r.fa).toContain('هسته خواندن');
      expect(r.fa).toContain('مشاهده درمانگر');
      expect(r.fa).not.toMatch(/[0-9۰-۹]/);
      expect(r.fa).not.toContain('%');
      expect(r.fa).not.toContain('DSM');
    }
    expect(rules[0].fa).toContain('ضعف آشکار');
    expect(rules[1].fa).toContain('گیر مرزی');
  });

  it('فقط مجموعهٔ قواعد نارساخوانی قاعدهٔ هسته خواندن دارد و پنج قاعدهٔ پیشین دست‌نخورده‌اند', () => {
    for (const r of RULES) {
      const hit = r.evidence.filter((e) => e.toolKey === READ_CORE_KEY).length;
      expect(hit, r.targetKey).toBe(r.targetKey === 'dyslexia' ? 2 : 0);
    }
    const others = rulesOf('dyslexia')!.evidence.filter((r) => r.toolKey !== READ_CORE_KEY);
    expect(others.map((r) => r.toolKey)).toEqual([
      'ce-probe-read-v1', 'ce-probe-read-v2', 'ce-sld-class-t-v1', 'ce-sld-read-v1', 'ce-sld-read-v1', 'ce-anamnesis-v3'
    ]);
    expect(others.map((r) => [r.band, r.weight])).toEqual([
      ['danger', EVIDENCE_WEIGHTS.probeDanger],
      ['danger', EVIDENCE_WEIGHTS.probeDanger],
      ['danger', EVIDENCE_WEIGHTS.instrumentWarn],
      ['danger', EVIDENCE_WEIGHTS.instrumentDanger],
      ['warn', EVIDENCE_WEIGHTS.instrumentWarn],
      ['danger', EVIDENCE_WEIGHTS.anamnesisFlag]
    ]);
    expect(rulesOf('dyslexia')!.nextInstrument).not.toContain(READ_CORE_KEY);
    expect(rulesOf('dyslexia')!.criteriaMap.some((m) => m.toolKey === READ_CORE_KEY)).toBe(false);
    expect(rulesOf('dyslexia')!.consensus).toEqual({ parent: 'ce-sld-read-v1', teacher: 'ce-sld-read-v1' });
  });

  it('ضعف آشکار → شاهد وزن ۲، اطمینان متوسط، اتم با کلید قاعده و جملهٔ فارسی', () => {
    const out = runInference([readCoreEvent(WEAK)]);
    const h = dysOf(out)!;
    expect(h).toBeDefined();
    expect(h.score).toBeCloseTo(2, 5);
    expect(h.confidence).toBe('متوسط');
    expect(h.evidenceFa).toEqual([readCoreRules()[0].fa]);
    const atom = out.atoms.find((a) => a.targetKey === 'dyslexia')!;
    expect(atom).toBeDefined();
    expect(atom.ruleKey).toBe(`dyslexia.${READ_CORE_KEY}.instrument.danger`);
    expect(atom.strength).toBe('medium');
    expect(atom.polarity).toBe('support');
    expect(atom.weight).toBe(2);
    expect(atom.toolKey).toBe(READ_CORE_KEY);
    expect(atom.diagnosticAllowed).toBe(true);
    expect(atom.summaryFa).toContain(readCoreRules()[0].fa);
    expect(h.atomIds).toContain(atom.id);
    expect(out.dataCoverage.seen).toContain(READ_CORE_KEY);
    expect(out.referralFlags).toHaveLength(0);
  });

  it('گیر مرزی → شاهد وزن ۱ و اطمینان کم', () => {
    const out = runInference([readCoreEvent(BORDERLINE)]);
    const h = dysOf(out)!;
    expect(h).toBeDefined();
    expect(h.score).toBeCloseTo(1, 5);
    expect(h.confidence).toBe('کم');
    expect(h.evidenceFa).toEqual([readCoreRules()[1].fa]);
    const atom = out.atoms.find((a) => a.targetKey === 'dyslexia')!;
    expect(atom.ruleKey).toBe(`dyslexia.${READ_CORE_KEY}.instrument.warn`);
    expect(atom.strength).toBe('low');
    expect(atom.weight).toBe(1);
  });

  it('بدون نشان → شواهدی ساخته نمی‌شود؛ چیپ همچنان مجموعهٔ قواعد را باز می‌کند و گام بعد خواندن را یادآوری می‌کند', () => {
    const out = runInference([readCoreEvent(INTACT)]);
    expect(out.ranked).toHaveLength(0);
    expect(out.atoms.filter((a) => a.targetKey === 'dyslexia')).toHaveLength(0);
    expect(out.nextActions.some((a) => a.includes('آزمون کوتاه خواندن نسخه ۲'))).toBe(true);
    expect(out.nextActions.some((a) => a.includes('چک‌لیست دشواری خواندن'))).toBe(true);
    expect(out.nextActions.some((a) => a.includes('داده کافی'))).toBe(true);
  });

  it('کنار پروب خواندن v2 وزن‌ها جمع می‌شوند (۲+۲) و اطمینان زیاد می‌شود', () => {
    const out = runInference([readCoreEvent(WEAK), probeReadV2Danger()]);
    const h = dysOf(out)!;
    expect(h.score).toBeCloseTo(4, 5);
    expect(h.confidence).toBe('زیاد');
    expect(h.evidenceFa).toHaveLength(2);
    expect(h.evidenceFa).toContain(readCoreRules()[0].fa);
  });

  it('قاعدهٔ مبنای مداخله dyslexia_pa کنار شاهد جدید همان رفتار پیشین را دارد', () => {
    const key = BASIS_RULES.find((r) => r.key === 'dyslexia_pa')!;
    expect(key.sourceFa).toBe('هسته خواندن');
    const weak = basisSuggestionsOf([readCoreEvent(WEAK)]).find((b) => b.targetKey === 'dyslexia')!;
    expect(weak.rules.some((r) => r.key === 'dyslexia_pa')).toBe(true);
    const borderline = basisSuggestionsOf([readCoreEvent(BORDERLINE)]).find((b) => b.targetKey === 'dyslexia');
    expect(borderline?.rules.some((r) => r.key === 'dyslexia_pa') ?? false).toBe(false);
  });
});
