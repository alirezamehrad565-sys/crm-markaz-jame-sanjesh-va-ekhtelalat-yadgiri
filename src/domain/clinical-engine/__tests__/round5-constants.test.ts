import { describe, it, expect } from 'vitest';
import { runInference } from '../infer';
import { ruleColor } from '../consensus';
import { BIF_IQ_RANGE, FSIQ_BAND_BIF, ID_PATH_MAX_FSIQ, rulesOf } from '../rules';
import { FSIQ_BAND_RANGES, fsiqBandOf } from '../signals';
import type { EvidenceEvent } from '../types';

function wechsler(fsiq: number): EvidenceEvent {
  return {
    eventId: `w${fsiq}`,
    toolKey: 'ce-wechsler-w4-v1',
    typeTitle: 'وکسلر ۴ — پرونده تفسیر موتور',
    status: 'completed',
    occurredAt: '2026-10-03T08:00:00.000Z',
    payload: { fsiq: { value: String(fsiq), label: 'هوشبهر کلی' } },
    analysis: null,
    bands: null,
    subscales: null
  };
}

const slowOf = (fsiq: number) => runInference([wechsler(fsiq)]).ranked.find((h) => h.targetKey === 'slow_learner');

describe('ثابت‌های دور ۵ — بازهٔ مرزی/دیرآموزی ۷۰ تا ۸۴', () => {
  it('BIF_IQ_RANGE با باند رسمی وکسلر (۷۰–۸۴ شامل) هم‌راستاست و سقف مسیر ناتوانی هوشی ۷۰ می‌ماند', () => {
    expect(BIF_IQ_RANGE).toEqual({ min: 70, max: 84 });
    const band = FSIQ_BAND_RANGES.find((b) => b.band === 'BIF');
    expect(band).toMatchObject({ min: 70, max: 84 });
    expect(FSIQ_BAND_BIF.max).toBe(BIF_IQ_RANGE.max);
    expect(FSIQ_BAND_BIF.min).toBe(BIF_IQ_RANGE.min);
    expect(ID_PATH_MAX_FSIQ).toBe(70);
  });

  it('fsiqBandOf: ۶۹ → ID، ۷۰ و ۸۴ → BIF، ۸۵ → LOW_BORDER', () => {
    expect(fsiqBandOf(69)).toBe('ID');
    expect(fsiqBandOf(70)).toBe('BIF');
    expect(fsiqBandOf(84)).toBe('BIF');
    expect(fsiqBandOf(85)).toBe('LOW_BORDER');
  });

  it('متن قاعدهٔ وکسلر دیرآموزی بازه را «۷۰ تا ۸۴» می‌گوید و «۸۵» ندارد', () => {
    const rule = rulesOf('slow_learner')!.evidence.find((r) => r.kind === 'wechsler')!;
    expect(rule.fa).toContain('۷۰ تا ۸۴');
    expect(rule.fa).not.toContain('۸۵');
  });

  it('استنباط: FSIQ ۸۴ شاهد دیرآموزی است، FSIQ ۸۵ دیگر نه', () => {
    const at84 = slowOf(84);
    expect(at84).toBeDefined();
    expect(at84!.evidenceFa.some((e) => e.includes('۷۰ تا ۸۴'))).toBe(true);
    expect(at84!.evidenceFa.every((e) => !e.includes('۸۵'))).toBe(true);
    expect(slowOf(85)).toBeUndefined();
    expect(slowOf(86)).toBeUndefined();
    expect(slowOf(70)).toBeDefined();
    expect(slowOf(69)).toBeUndefined();
  });

  it('ruleColor برای قاعدهٔ وکسلر: FSIQ ۸۴ → danger، FSIQ ۸۵ → ok (لبهٔ بازه در ۸۴ بسته می‌شود)', () => {
    const rule = rulesOf('slow_learner')!.evidence.find((r) => r.kind === 'wechsler')!;
    expect(ruleColor(rule, wechsler(84))).toBe('danger');
    expect(ruleColor(rule, wechsler(85))).toBe('ok');
    expect(ruleColor(rule, wechsler(70))).toBe('danger');
    expect(ruleColor(rule, wechsler(69))).toBe('ok');
  });
});
