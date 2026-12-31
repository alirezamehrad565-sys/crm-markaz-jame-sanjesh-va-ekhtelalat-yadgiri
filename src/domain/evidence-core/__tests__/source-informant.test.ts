import { describe, expect, it } from 'vitest';
import { agreementOf, buildAtom, conflictExplanationFa, effectiveSourceOf, markConflicts, sourceOf } from '../';
import type { AtomSeed, EvidenceAtom, EvidenceEventLike } from '../';

const ctx = { studentId: 's-171' };

const ev = (toolKey: string, overrides: Partial<EvidenceEventLike> = {}): EvidenceEventLike => ({
  eventId: `ev-${toolKey}`,
  toolKey,
  typeTitle: 'ابزار شواهد آزمایشی',
  status: 'completed',
  occurredAt: '2026-02-01T10:00:00.000Z',
  informantId: null,
  informantRole: null,
  payload: null,
  analysis: null,
  ...overrides
});

const seed = (overrides: Partial<AtomSeed> = {}): AtomSeed => ({
  targetKey: 'odd',
  ruleKey: null,
  canonicalKey: null,
  dependencyGroupId: null,
  band: 'danger',
  weight: null,
  itemIds: ['s19'],
  summaryFa: 'نشانه گزارش شد.',
  ...overrides
});

const atom = (toolKey: string, overrides: Partial<AtomSeed> = {}, eventOverrides: Partial<EvidenceEventLike> = {}): EvidenceAtom =>
  buildAtom(ev(toolKey, eventOverrides), seed(overrides), ctx);

describe('effectiveSourceOf — منبع بر پایه پرکننده واقعی رویداد', () => {
  it('چک‌لیست ملاکی ODD پرشده توسط والد → خانواده؛ هم در تابع و هم در source اتم', () => {
    expect(effectiveSourceOf(ev('ce-odd-criteria-v1', { informantRole: 'parent' }))).toBe('family');
    expect(atom('ce-odd-criteria-v1', {}, { informantRole: 'parent', informantId: 'web:1' }).source).toBe('family');
  });

  it('همان ابزار با نقش متخصص → چک‌لیست ملاکی (نگاشت ابزار)', () => {
    expect(effectiveSourceOf(ev('ce-odd-criteria-v1', { informantRole: 'clinician' }))).toBe('clinician');
    expect(atom('ce-odd-criteria-v1', {}, { informantRole: 'clinician' }).source).toBe('clinician');
  });

  it('نقش تهی → نگاشت ابزار بدون تغییر (داده قدیم بدون هویت)', () => {
    expect(effectiveSourceOf(ev('ce-odd-criteria-v1', { informantRole: null }))).toBe('clinician');
    expect(atom('ce-odd-criteria-v1', {}, { informantRole: null }).source).toBe('clinician');
    expect(sourceOf('ce-odd-criteria-v1')).toBe('clinician');
  });

  it('نقش self یا ناشناخته → نگاشت ابزار؛ teacher روی فرم والد → مدرسه', () => {
    expect(effectiveSourceOf(ev('ce-odd-criteria-v1', { informantRole: 'self' }))).toBe('clinician');
    expect(effectiveSourceOf(ev('ce-odd-criteria-v1', { informantRole: 'guardian' }))).toBe('clinician');
    expect(effectiveSourceOf(ev('ce-snap-iv-p-v1', { informantRole: 'teacher' }))).toBe('teacher');
  });

  it('چک‌لیست دوقطبی خواندن (خانه و مدرسه) → منبع بر پایه پرکننده، نه برچسب ابزار', () => {
    expect(atom('ce-sld-read-v1', {}, { informantRole: 'parent' }).source).toBe('family');
    expect(atom('ce-sld-read-v1', {}, { informantRole: 'teacher' }).source).toBe('teacher');
    expect(atom('ce-sld-read-v1', {}, { informantRole: null }).source).toBe('clinician');
  });
});

describe('agreementOf — پرکننده واحد در دو ابزار، یک منبع است', () => {
  it('SNAP-IV والد + چک‌لیست ODD، هر دو پرشده توسط والد → کم / تنها؛ فقط نام خانواده', () => {
    const out = agreementOf('odd', 'رفتار مقابله‌گری', [
      atom('ce-snap-iv-p-v1', { targetKey: 'odd' }, { informantRole: 'parent', eventId: 'snap-p' }),
      atom('ce-odd-criteria-v1', { targetKey: 'odd' }, { informantRole: 'parent', eventId: 'odd-c' })
    ]);
    expect(out).not.toBeNull();
    expect(out!.level).toBe('low');
    expect(out!.state).toBe('تنها');
    expect(out!.sourceNamesFa).toEqual(['خانواده']);
    expect(out!.reasonFa).toContain('فقط از سوی خانواده');
    expect(out!.reasonFa).not.toContain('چک‌لیست ملاکی');
    expect(out!.reasonFa).not.toContain('چندمنبعی');
  });

  it('SNAP-IV والد + چک‌لیست ODD پرشده توسط معلم → زیاد / هم‌گرا؛ خانواده و مدرسه', () => {
    const out = agreementOf('odd', 'رفتار مقابله‌گری', [
      atom('ce-snap-iv-p-v1', { targetKey: 'odd' }, { informantRole: 'parent', eventId: 'snap-p' }),
      atom('ce-odd-criteria-v1', { targetKey: 'odd' }, { informantRole: 'teacher', eventId: 'odd-t' })
    ]);
    expect(out).not.toBeNull();
    expect(out!.level).toBe('high');
    expect(out!.state).toBe('هم‌گرا');
    expect(out!.sourceNamesFa).toEqual(['خانواده', 'مدرسه']);
    expect(out!.reasonFa).toContain('خانواده و مدرسه');
    expect(out!.reasonFa).toContain('پشتوانه چندمنبعی');
  });

  it('بدون نقش (داده قدیم) → همان رفتار پیشین: چک‌لیست ملاکی منبع دوم می‌شود', () => {
    const out = agreementOf('odd', 'رفتار مقابله‌گری', [
      atom('ce-snap-iv-p-v1', { targetKey: 'odd' }, { eventId: 'snap-p' }),
      atom('ce-odd-criteria-v1', { targetKey: 'odd' }, { eventId: 'odd-c' })
    ]);
    expect(out!.level).toBe('high');
    expect(out!.sourceNamesFa).toEqual(['خانواده', 'چک‌لیست ملاکی']);
  });
});

describe('markConflicts — تعارض فقط بین منابع واقعاً متفاوت', () => {
  it('موافق (SNAP والد) و مخالف (چک‌لیست ODD) با canonicalKey یکسان، هر دو از والد → بدون conflict', () => {
    const support = atom('ce-snap-iv-p-v1', { canonicalKey: 'odd.a1' }, { informantRole: 'parent', eventId: 'snap-p' });
    const against = atom('ce-odd-criteria-v1', { canonicalKey: 'odd.a1', band: 'ok' }, { informantRole: 'parent', eventId: 'odd-c' });
    expect(support.source).toBe('family');
    expect(against.source).toBe('family');
    const out = markConflicts([support, against]);
    expect(out.map((a) => a.polarity)).toEqual(['support', 'against']);
    expect(conflictExplanationFa(out)).toBeNull();
    const agreement = agreementOf('odd', 'رفتار مقابله‌گری', out);
    expect(agreement!.level).toBe('low');
    expect(agreement!.state).toBe('واگرا');
  });

  it('همان جفت با پرکننده‌های متفاوت (والد در برابر معلم) → هر دو conflict و جمله دو منبع', () => {
    const support = atom('ce-snap-iv-p-v1', { canonicalKey: 'odd.a1' }, { informantRole: 'parent', eventId: 'snap-p' });
    const against = atom('ce-odd-criteria-v1', { canonicalKey: 'odd.a1', band: 'ok' }, { informantRole: 'teacher', eventId: 'odd-t' });
    const out = markConflicts([support, against]);
    expect(out.map((a) => a.polarity)).toEqual(['conflict', 'conflict']);
    const fa = conflictExplanationFa(out);
    expect(fa).toContain('خانواده و مدرسه');
    expect(fa).not.toContain('چک‌لیست ملاکی');
  });

  it('داده قدیم بدون نقش → رفتار پیشین حفظ می‌شود (خانواده در برابر چک‌لیست ملاکی = conflict)', () => {
    const support = atom('ce-snap-iv-p-v1', { canonicalKey: 'odd.a1' }, { eventId: 'snap-p' });
    const against = atom('ce-odd-criteria-v1', { canonicalKey: 'odd.a1', band: 'ok' }, { eventId: 'odd-c' });
    expect(markConflicts([support, against]).map((a) => a.polarity)).toEqual(['conflict', 'conflict']);
  });
});
