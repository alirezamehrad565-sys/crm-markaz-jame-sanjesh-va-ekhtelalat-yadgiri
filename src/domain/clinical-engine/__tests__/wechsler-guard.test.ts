import { describe, it, expect } from 'vitest';
import type { EvidenceEvent } from '../types';
import { guardedWechslerFactsOf, WECHSLER_NOTE_FSIQ_NOT_COMPUTABLE, WECHSLER_NOTE_FSIQ_SCATTER, wechslerIndexNoteFa } from '../wechsler-guard';
import { wechslerProfileFactsOf } from '../infer';

const ALL_TRUE = { VCI: true, PRI: true, WMI: true, PSI: true, FSIQ: true };

type EngineFixture = Record<string, unknown>;

function w4Event(engine: EngineFixture | null, eventId = 'w4'): EvidenceEvent {
  return {
    eventId,
    toolKey: 'ce-wechsler-w4-v1',
    typeTitle: 'وکسلر ۴ — پرونده تفسیر موتور',
    status: 'completed',
    occurredAt: '2026-10-01T08:00:00.000Z',
    payload: engine === null ? null : { engine_output: { value: JSON.stringify(engine), label: 'خروجی موتور تفسیر' } },
    analysis: null,
    bands: null,
    subscales: null
  };
}

function compactEngine(opts: {
  fsiq: number | null;
  fsiqBand?: string | null;
  scatter: number | null;
  indices?: { vci?: number | null; pri?: number | null; wmi?: number | null; psi?: number | null };
  computable?: Partial<Record<'VCI' | 'PRI' | 'WMI' | 'PSI' | 'FSIQ', boolean>> | null;
  computableAt?: 'snapshot' | 'validation';
  fsiqDetail?: { value: number; band: string; bandFa: string | null; percentile: number | null; computable: boolean } | null;
  step5Weak?: string[];
}): EngineFixture {
  const idx = (v: number | null | undefined) => (v === null || v === undefined ? null : { scaled: v, percentile: null });
  const indices = opts.indices ?? { vci: 78, pri: 80, wmi: 76, psi: 74 };
  const profile = {
    vci: idx(indices.vci),
    pri: idx(indices.pri),
    wmi: idx(indices.wmi),
    psi: idx(indices.psi),
    fsiq: opts.fsiq,
    gai: null,
    gaiValidity: null,
    indexScatter: opts.scatter,
    fsiqBand: opts.fsiqBand === undefined ? null : opts.fsiqBand,
    acid: null,
    cad: null,
    step5: { strengths: [], weaknesses: opts.step5Weak ?? [] },
    substitutes: [],
    flags: []
  };
  const computable = opts.computable === undefined ? ALL_TRUE : opts.computable;
  const at = opts.computableAt ?? 'snapshot';
  return {
    ok: true,
    compact: true,
    engineVersion: '',
    ageLine: 'sq-10',
    years: 10,
    band: 'sq-10',
    validation: { ok: true, errors: [], warnings: [], computable: at === 'validation' ? computable : undefined, raw: {}, testDate: [1405, 1, 1], birthDate: [1395, 1, 1], years: 10, band: 'sq-10', missing: [] },
    snapshot: {
      indices: { VCI: idx(indices.vci ?? undefined), PRI: idx(indices.pri ?? undefined), WMI: idx(indices.wmi ?? undefined), PSI: idx(indices.psi ?? undefined), FSIQ: idx(opts.fsiq) },
      subtests: [],
      indexScatter: opts.scatter ?? 0,
      spreads: {},
      computable: at === 'snapshot' ? computable : undefined,
      substitutes: [],
      gai: null,
      gaiMeta: null,
      fsiq: opts.fsiq,
      personalIndexMean: 0,
      personalSubMean: null,
      outOfBandSubs: 0,
      weakestIndex: null,
      strongestIndex: null,
      step5Weak: opts.step5Weak ?? [],
      step5Strong: [],
      s5rows: [],
      pairs: [],
      subStrong: [],
      subWeak: []
    },
    flags: [],
    weakDomains: [],
    monitoringInterval: 6,
    signals: [],
    profile,
    psychometrics: {
      fsiq: opts.fsiqDetail ?? null,
      indices: [],
      scatter: opts.scatter === null ? null : { value: opts.scatter, homogeneous: opts.scatter < 23 },
      strengths: [],
      weaknesses: [],
      gaps: [],
      patterns: [],
      validityNotes: [],
      summaryFa: ''
    }
  };
}

function legacyEngine(): EngineFixture {
  return {
    ok: true,
    snapshot: { fsiq: 78 },
    profile: {
      fsiq: 78,
      fsiqBand: 'BIF',
      indexScatter: 6,
      vci: { scaled: 80 },
      pri: { scaled: 82 },
      wmi: { scaled: 70 },
      psi: null,
      step5: { strengths: [], weaknesses: ['WMI'] }
    }
  };
}

describe('گارد مرز وکسلر — computable و پراکندگی نمایه‌ها', () => {
  it('computable.FSIQ=false → اف‌اس‌آی‌کیو بی‌شاهد (fsiq و band تهی)، نمایه‌ها دست‌نخورده، یک یادداشت', () => {
    const facts = guardedWechslerFactsOf(w4Event(compactEngine({ fsiq: 40, fsiqBand: 'ID', scatter: 0, computable: { ...ALL_TRUE, FSIQ: false } })));
    expect(facts.fsiq).toBeNull();
    expect(facts.band).toBeNull();
    expect(facts.fsiqUsable).toBe(false);
    expect(facts.vci).toBe(78);
    expect(facts.pri).toBe(80);
    expect(facts.wmi).toBe(76);
    expect(facts.psi).toBe(74);
    expect(facts.indexUsable).toEqual({ vci: true, pri: true, wmi: true, psi: true });
    expect(facts.indexScatter).toBe(0);
    expect(facts.notesFa).toEqual([WECHSLER_NOTE_FSIQ_NOT_COMPUTABLE]);
  });

  it('پراکندگی ۲۳ → اف‌اس‌آی‌کیو به‌عنوان برآورد توان کلی کنار گذاشته می‌شود ولی نمایه‌های چهارگانه می‌مانند', () => {
    const facts = guardedWechslerFactsOf(w4Event(compactEngine({ fsiq: 72, fsiqBand: 'BIF', scatter: 23, indices: { vci: 95, pri: 72, wmi: 70, psi: 74 } })));
    expect(facts.fsiq).toBeNull();
    expect(facts.band).toBeNull();
    expect(facts.fsiqUsable).toBe(false);
    expect(facts.indexScatter).toBe(23);
    expect(facts.vci).toBe(95);
    expect(facts.pri).toBe(72);
    expect(facts.wmi).toBe(70);
    expect(facts.psi).toBe(74);
    expect(facts.indexUsable).toEqual({ vci: true, pri: true, wmi: true, psi: true });
    expect(facts.notesFa.length).toBe(1);
    expect(facts.notesFa[0]).toContain('پراکندگی');
    expect(facts.notesFa[0]).toContain('۲۳');
  });

  it('پراکندگی ۲۲ → اف‌اس‌آی‌کیو قابل استفاده و بدون یادداشت', () => {
    const facts = guardedWechslerFactsOf(w4Event(compactEngine({ fsiq: 72, fsiqBand: 'BIF', scatter: 22 })));
    expect(facts.fsiq).toBe(72);
    expect(facts.band).toBe('BIF');
    expect(facts.fsiqUsable).toBe(true);
    expect(facts.notesFa).toEqual([]);
  });

  it('پراکندگی ۲۲ بدون fsiqBand → باند از خود عدد ساخته می‌شود', () => {
    const facts = guardedWechslerFactsOf(w4Event(compactEngine({ fsiq: 100, fsiqBand: null, scatter: 22 })));
    expect(facts.fsiq).toBe(100);
    expect(facts.band).toBe('AVERAGE');
    expect(facts.fsiqUsable).toBe(true);
  });

  it('پراکندگی تهی → در حد یکنوا شمرده می‌شود و اف‌اس‌آی‌کیو می‌ماند', () => {
    const facts = guardedWechslerFactsOf(w4Event(compactEngine({ fsiq: 88, fsiqBand: 'LOW_BORDER', scatter: null })));
    expect(facts.fsiq).toBe(88);
    expect(facts.band).toBe('LOW_BORDER');
    expect(facts.indexScatter).toBeNull();
    expect(facts.notesFa).toEqual([]);
  });

  it('computable.VCI=false → فقط VCI تهی می‌شود و بقیهٔ نمایه‌ها می‌مانند', () => {
    const facts = guardedWechslerFactsOf(w4Event(compactEngine({ fsiq: 90, fsiqBand: 'AVERAGE', scatter: 8, computable: { ...ALL_TRUE, VCI: false } })));
    expect(facts.vci).toBeNull();
    expect(facts.pri).toBe(80);
    expect(facts.wmi).toBe(76);
    expect(facts.psi).toBe(74);
    expect(facts.indexUsable).toEqual({ vci: false, pri: true, wmi: true, psi: true });
    expect(facts.fsiq).toBe(90);
    expect(facts.fsiqUsable).toBe(true);
    expect(facts.notesFa).toEqual([wechslerIndexNoteFa('VCI')]);
    expect(facts.notesFa[0]).toBe('نمایهٔ VCI قابل محاسبه نبود و در استنتاج کنار گذاشته شد');
  });

  it('computable فقط در validation (بدون snapshot) → همان رفتار', () => {
    const facts = guardedWechslerFactsOf(w4Event(compactEngine({ fsiq: 40, fsiqBand: 'ID', scatter: 0, computable: { ...ALL_TRUE, FSIQ: false, PSI: false }, computableAt: 'validation' })));
    expect(facts.fsiq).toBeNull();
    expect(facts.band).toBeNull();
    expect(facts.psi).toBeNull();
    expect(facts.wmi).toBe(76);
    expect(facts.notesFa.length).toBe(2);
    expect(facts.notesFa).toContain(WECHSLER_NOTE_FSIQ_NOT_COMPUTABLE);
    expect(facts.notesFa).toContain(wechslerIndexNoteFa('PSI'));
  });

  it('شیء fsiq در psychometrics با computable=false → اف‌اس‌آی‌کیو کنار گذاشته می‌شود', () => {
    const facts = guardedWechslerFactsOf(w4Event(compactEngine({
      fsiq: 0,
      fsiqBand: 'ID',
      scatter: 0,
      computable: null,
      fsiqDetail: { value: 0, band: 'ID', bandFa: 'بازه ناتوانی هوشی (≤۶۹)', percentile: 0, computable: false }
    })));
    expect(facts.fsiq).toBeNull();
    expect(facts.band).toBeNull();
    expect(facts.fsiqUsable).toBe(false);
    expect(facts.notesFa).toEqual([WECHSLER_NOTE_FSIQ_NOT_COMPUTABLE]);
  });

  it('خروجی واقعی موتور با یک خرده‌آزمون (FSIQ=0، همه computable=false) → هیچ شاهدی از وکسلر ساخته نمی‌شود', () => {
    const sparse = compactEngine({
      fsiq: 0,
      fsiqBand: 'ID',
      scatter: 0,
      indices: { vci: null, pri: null, wmi: null, psi: null },
      computable: { VCI: false, PRI: false, WMI: false, PSI: false, FSIQ: false },
      fsiqDetail: { value: 0, band: 'ID', bandFa: 'بازه ناتوانی هوشی (≤۶۹)', percentile: 0, computable: false }
    });
    const facts = guardedWechslerFactsOf(w4Event(sparse));
    expect(facts).toEqual({
      fsiq: null,
      band: null,
      indexScatter: 0,
      vci: null,
      pri: null,
      wmi: null,
      psi: null,
      step5Weak: [],
      fsiqUsable: false,
      indexUsable: { vci: false, pri: false, wmi: false, psi: false },
      notesFa: [WECHSLER_NOTE_FSIQ_NOT_COMPUTABLE]
    });
  });

  it('خروجی قدیمی بدون computable → دقیقاً همان نتیجهٔ wechslerProfileFactsOf و همه قابل استفاده', () => {
    const event = w4Event(legacyEngine());
    const facts = guardedWechslerFactsOf(event);
    expect(facts).toEqual({ ...wechslerProfileFactsOf(event), fsiqUsable: true, indexUsable: { vci: true, pri: true, wmi: true, psi: false }, notesFa: [] });
    expect(facts.fsiq).toBe(78);
    expect(facts.band).toBe('BIF');
    expect(facts.step5Weak).toEqual(['WMI']);
  });

  it('رویداد بدون engine_output یا پاکت نامعتبر → همه تهی و بدون یادداشت', () => {
    const empty = { fsiq: null, band: null, indexScatter: null, vci: null, pri: null, wmi: null, psi: null, step5Weak: [], fsiqUsable: false, indexUsable: { vci: false, pri: false, wmi: false, psi: false }, notesFa: [] };
    expect(guardedWechslerFactsOf(undefined)).toEqual(empty);
    expect(guardedWechslerFactsOf(w4Event(null))).toEqual(empty);
    expect(guardedWechslerFactsOf(w4Event({ ok: false, profile: { fsiq: 70, indexScatter: 0 } }))).toEqual(empty);
  });

  it('step5Weak بدون computable دست‌نخورده عبور می‌کند و رشته‌های غیرمتنی حذف می‌شوند', () => {
    const facts = guardedWechslerFactsOf(w4Event({ ok: true, profile: { fsiq: 100, indexScatter: 4, step5: { strengths: [], weaknesses: ['PSI', 7, null] } } }));
    expect(facts.step5Weak).toEqual(['PSI']);
    expect(facts.fsiq).toBe(100);
  });

  it('متن یادداشت پراکندگی عدد مرز را با ارقام فارسی دارد', () => {
    expect(WECHSLER_NOTE_FSIQ_SCATTER).toBe('اف‌اس‌آی‌کیو به‌سبب پراکندگی زیاد نمایه‌ها (۲۳ و بالاتر) به‌عنوان برآورد توان کلی به کار نمی‌رود');
  });
});
