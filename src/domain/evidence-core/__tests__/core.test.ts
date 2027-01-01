import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  ATOM_SOURCE_FA,
  ATOM_POLARITY_FA,
  ATOM_STRENGTH_FA,
  CANONICAL_ODD_ITEMS,
  ODD_PATTERN_GROUP,
  agreementOf,
  atomIdOf,
  buildAtom,
  canonicalKeyOf,
  conflictExplanationFa,
  dependencyGroupOf,
  informantRoleOf,
  linksOf,
  markConflicts,
  sourceOf
} from '../';
import type { AtomSeed, EvidenceAtom, EvidenceEventLike } from '../';

const ctx = { studentId: 's-169' };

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

describe('atomIdOf — شناسه قطعی اتم', () => {
  it('ورودی یکسان → شناسه یکسان (قطعیت)', () => {
    const s = seed();
    expect(atomIdOf('s-169', s, 'ev-1')).toBe(atomIdOf('s-169', s, 'ev-1'));
  });

  it('فرمت: پیشوند atom_ + دقیقاً ۱۲ رقم hex', () => {
    expect(atomIdOf('s-169', seed(), 'ev-1')).toMatch(/^atom_[0-9a-f]{12}$/);
  });

  it('studentId متفاوت → شناسه متفاوت', () => {
    expect(atomIdOf('s-169', seed(), 'ev-1')).not.toBe(atomIdOf('s-170', seed(), 'ev-1'));
  });

  it('eventId متفاوت → شناسه متفاوت', () => {
    expect(atomIdOf('s-169', seed(), 'ev-1')).not.toBe(atomIdOf('s-169', seed(), 'ev-2'));
  });

  it('گویه‌های متفاوت → شناسه متفاوت؛ ترتیب گویه‌ها هم اثر دارد', () => {
    expect(atomIdOf('s-169', seed({ itemIds: ['s19'] }), 'ev-1')).not.toBe(atomIdOf('s-169', seed({ itemIds: ['s20'] }), 'ev-1'));
    expect(atomIdOf('s-169', seed({ itemIds: ['s19', 's20'] }), 'ev-1')).not.toBe(atomIdOf('s-169', seed({ itemIds: ['s20', 's19'] }), 'ev-1'));
  });

  it('targetKey/ruleKey تهی و پر، شناسه‌های متفاوت می‌سازند', () => {
    const empty = seed({ targetKey: null, ruleKey: null });
    const filled = seed({ targetKey: 'odd', ruleKey: 'odd.a1' });
    expect(atomIdOf('s-169', empty, 'ev-1')).not.toBe(atomIdOf('s-169', filled, 'ev-1'));
    expect(atomIdOf('s-169', empty, 'ev-1')).toBe(atomIdOf('s-169', seed({ targetKey: null, ruleKey: null }), 'ev-1'));
  });
});

describe('informantRoleOf — فقط از ستون واقعی، بدون حدس از ابزار', () => {
  it('چهار نقش شناخته‌شده عیناً نگاشت می‌شوند', () => {
    expect(informantRoleOf(ev('ce-sdq-p-v1', { informantRole: 'parent' }))).toBe('parent');
    expect(informantRoleOf(ev('ce-sdq-t-v1', { informantRole: 'teacher' }))).toBe('teacher');
    expect(informantRoleOf(ev('ce-sld-read-v1', { informantRole: 'clinician' }))).toBe('clinician');
    expect(informantRoleOf(ev('ce-anamnesis-v3', { informantRole: 'self' }))).toBe('self');
  });

  it('نقش تهی یا ناشناخته → unknown', () => {
    expect(informantRoleOf(ev('ce-sdq-p-v1', { informantRole: null }))).toBe('unknown');
    expect(informantRoleOf(ev('ce-sdq-p-v1', { informantRole: 'guardian' }))).toBe('unknown');
    expect(informantRoleOf(ev('ce-sdq-p-v1', { informantRole: '' }))).toBe('unknown');
  });

  it('ابزار معلم با informant_role تهی هم unknown می‌ماند — حدس از audience ممنوع', () => {
    expect(informantRoleOf(ev('ce-snap-iv-t-v1', { informantRole: null }))).toBe('unknown');
    expect(atom('ce-snap-iv-t-v1', {}, { informantRole: null }).informantRole).toBe('unknown');
  });
});

describe('sourceOf — نگاشت کلید ابزار به منبع', () => {
  it('خانواده: sdq-p/snap-p/scared v1+v2/anamnesis v2+v3/id-adapt/external-note/sensory/legacy sdq-parent', () => {
    for (const key of ['ce-sdq-p-v1', 'ce-snap-iv-p-v1', 'ce-scared-p-v1', 'ce-scared-p-v2', 'ce-anamnesis-v2', 'ce-anamnesis-v3', 'ce-id-adapt-v1', 'ce-external-note-v1', 'ce-sensory-chip-v1', 'sdq-parent']) {
      expect(sourceOf(key), key).toBe('family');
    }
  });

  it('مدرسه: sdq-t/snap-t/sld-class-t', () => {
    for (const key of ['ce-sdq-t-v1', 'ce-snap-iv-t-v1', 'ce-sld-class-t-v1']) {
      expect(sourceOf(key), key).toBe('teacher');
    }
  });

  it('آزمون: wechsler', () => {
    expect(sourceOf('ce-wechsler-w4-v1')).toBe('test');
  });

  it('پروب: خواندن/نوشتن/حساب v۱ و v۲', () => {
    for (const key of ['ce-probe-read-v1', 'ce-probe-write-v1', 'ce-probe-calc-v1', 'ce-probe-read-v2', 'ce-probe-write-v2', 'ce-probe-calc-v2']) {
      expect(sourceOf(key), key).toBe('probe');
    }
  });

  it('ملاکی: sld-read/wri/calc و criteria های asd/speech/odd', () => {
    for (const key of ['ce-sld-read-v1', 'ce-sld-wri-v1', 'ce-sld-calc-v1', 'ce-asd-criteria-v1', 'ce-speech-criteria-v1', 'ce-odd-criteria-v1']) {
      expect(sourceOf(key), key).toBe('clinician');
    }
  });

  it('بقیه → other؛ برچسب فارسی منابع کامل است', () => {
    expect(sourceOf('ce-read-core-v1')).toBe('other');
    expect(sourceOf('some-future-tool')).toBe('other');
    expect(Object.keys(ATOM_SOURCE_FA)).toEqual(['family', 'teacher', 'test', 'probe', 'clinician', 'other']);
  });
});

describe('buildAtom — polarity/strength/پیش‌فرض‌ها', () => {
  it('polarity از band: danger/warn → support، ok → against، تهی → sparse', () => {
    expect(atom('ce-snap-iv-p-v1', { band: 'danger' }).polarity).toBe('support');
    expect(atom('ce-snap-iv-p-v1', { band: 'warn' }).polarity).toBe('support');
    expect(atom('ce-snap-iv-p-v1', { band: 'ok' }).polarity).toBe('against');
    expect(atom('ce-anamnesis-v3', { band: null }).polarity).toBe('sparse');
    expect(ATOM_POLARITY_FA.conflict).toBe('متعارض');
  });

  it('strength پیش‌فرض: danger → متوسط، warn → کم، ok → کم', () => {
    expect(atom('ce-snap-iv-p-v1', { band: 'danger' }).strength).toBe('medium');
    expect(atom('ce-snap-iv-p-v1', { band: 'warn' }).strength).toBe('low');
    expect(atom('ce-snap-iv-p-v1', { band: 'ok' }).strength).toBe('low');
    expect(ATOM_STRENGTH_FA.medium).toBe('متوسط');
  });

  it('diagnosticAllowed پیش‌فرض true است؛ seed.diagnosticAllowed=false آن را خالی می‌کند', () => {
    expect(atom('ce-snap-iv-p-v1').diagnosticAllowed).toBe(true);
    expect(atom('ce-snap-iv-p-v1', { diagnosticAllowed: false }).diagnosticAllowed).toBe(false);
  });

  it('rawValuesJson پیش‌فرض {} و با مقدار، JSON قطعی می‌شود', () => {
    expect(atom('ce-probe-read-v1').rawValuesJson).toBe('{}');
    expect(atom('ce-probe-read-v1', { rawValues: { wcpm: 42, errors: null } }).rawValuesJson).toBe('{"wcpm":42,"errors":null}');
  });

  it('itemIds کپی آرایه است — تغییر خروجی، seed را دست‌نخورده نگه می‌دارد', () => {
    const s = seed({ itemIds: ['s19', 's20'] });
    const a = buildAtom(ev('ce-snap-iv-p-v1'), s, ctx);
    a.itemIds.push('s21');
    expect(s.itemIds).toEqual(['s19', 's20']);
  });

  it('فیلدهای رویداد عیناً در اتم می‌نشینند: toolKey/typeTitle/informantId/informantRole/source/occurredAt/studentId', () => {
    const a = atom('ce-sdq-t-v1', { targetKey: 'adhd' }, {
      informantId: 'chat-7',
      informantRole: 'teacher',
      occurredAt: '2026-02-02T08:30:00.000Z',
      eventId: 'ev-77'
    });
    expect(a.studentId).toBe('s-169');
    expect(a.eventId).toBe('ev-77');
    expect(a.toolKey).toBe('ce-sdq-t-v1');
    expect(a.typeTitle).toBe('ابزار شواهد آزمایشی');
    expect(a.informantId).toBe('chat-7');
    expect(a.informantRole).toBe('teacher');
    expect(a.source).toBe('teacher');
    expect(a.occurredAt).toBe('2026-02-02T08:30:00.000Z');
    expect(a.summaryFa).toBe('نشانه گزارش شد.');
    expect(a.targetKey).toBe('adhd');
    expect(a.canonicalKey).toBeNull();
    expect(a.dependencyGroupId).toBeNull();
    expect(a.id).toBe(atomIdOf('s-169', seed({ targetKey: 'adhd' }), 'ev-77'));
  });
});

describe('markConflicts — تعارض canonicalKey/dependencyGroup با منابع متفاوت', () => {
  it('دو اتم با canonicalKey یکسان، support از خانواده و against از مدرسه → هر دو conflict', () => {
    const family = atom('ce-snap-iv-p-v1', { canonicalKey: 'odd.a1' });
    const teacher = atom('ce-snap-iv-t-v1', { canonicalKey: 'odd.a1', band: 'ok' });
    const out = markConflicts([family, teacher]);
    expect(out.map((a) => a.polarity)).toEqual(['conflict', 'conflict']);
  });

  it('ورودی تغییر نمی‌کند — خروجی کپی است', () => {
    const family = atom('ce-snap-iv-p-v1', { canonicalKey: 'odd.a1' });
    const teacher = atom('ce-snap-iv-t-v1', { canonicalKey: 'odd.a1', band: 'ok' });
    markConflicts([family, teacher]);
    expect(family.polarity).toBe('support');
    expect(teacher.polarity).toBe('against');
    const out = markConflicts([family, teacher]);
    expect(out[0]).not.toBe(family);
  });

  it('هم‌مصدری — support و against از یک منبع → conflict نمی‌شود', () => {
    const a = atom('ce-snap-iv-p-v1', { canonicalKey: 'odd.a1' });
    const b = atom('ce-snap-iv-p-v1', { canonicalKey: 'odd.a1', band: 'ok' }, { eventId: 'ev-second' });
    expect(markConflicts([a, b]).map((x) => x.polarity)).toEqual(['support', 'against']);
  });

  it('dependencyGroupId یکسان هم جفت تعارض را می‌گیرد', () => {
    const family = atom('ce-anamnesis-v3', { band: null }, { eventId: 'ev-a' });
    const parent = atom('ce-snap-iv-p-v1', { dependencyGroupId: 'dg:odd.pattern' }, { eventId: 'ev-b' });
    const teacher = atom('ce-snap-iv-t-v1', { dependencyGroupId: 'dg:odd.pattern', band: 'ok' }, { eventId: 'ev-c' });
    const out = markConflicts([family, parent, teacher]);
    expect(out[0].polarity).toBe('sparse');
    expect(out[1].polarity).toBe('conflict');
    expect(out[2].polarity).toBe('conflict');
  });

  it('اتم‌های بی‌ربط و sparse دست‌نخورده می‌مانند', () => {
    const family = atom('ce-snap-iv-p-v1', { canonicalKey: 'odd.a1' });
    const teacher = atom('ce-snap-iv-t-v1', { canonicalKey: 'odd.a1', band: 'ok' });
    const probe = atom('ce-probe-read-v1', { canonicalKey: 'odd.a9' });
    const sparse = atom('ce-anamnesis-v3', { band: null });
    const out = markConflicts([family, teacher, probe, sparse]);
    expect(out[2].polarity).toBe('support');
    expect(out[3].polarity).toBe('sparse');
  });

  it('support از خانواده در برابر against از پروب، در گروه ODD_PATTERN_GROUP → conflict', () => {
    const parent = atom('ce-snap-iv-p-v1', { dependencyGroupId: ODD_PATTERN_GROUP, itemIds: ['s19'] });
    const probe = atom('ce-probe-read-v1', { dependencyGroupId: ODD_PATTERN_GROUP, band: 'ok', itemIds: ['s19'] });
    expect(markConflicts([parent, probe]).map((a) => a.polarity)).toEqual(['conflict', 'conflict']);
  });
});

describe('agreementOf — سطح‌ها، state و reasonFa', () => {
  it('سه منبع موافق → زیاد + هم‌گرا؛ reasonFa نام هر سه منبع و عنوان هدف را دارد', () => {
    const atoms = [
      atom('ce-snap-iv-p-v1', { targetKey: 'odd' }),
      atom('ce-snap-iv-t-v1', { targetKey: 'odd' }),
      atom('ce-probe-read-v1', { targetKey: 'odd' })
    ];
    const out = agreementOf('odd', 'رفتار مقابله‌گری', atoms);
    expect(out).not.toBeNull();
    expect(out!.level).toBe('high');
    expect(out!.state).toBe('هم‌گرا');
    expect(out!.sourceNamesFa).toEqual(['خانواده', 'مدرسه', 'آزمون کوتاه عملکردی']);
    expect(out!.reasonFa).toContain('«رفتار مقابله‌گری»');
    expect(out!.reasonFa).toContain('خانواده، مدرسه و آزمون کوتاه عملکردی');
  });

  it('دو منبع موافق بدون مخالف‌داده → زیاد', () => {
    const out = agreementOf('odd', 'رفتار مقابله‌گری', [
      atom('ce-snap-iv-p-v1', { targetKey: 'odd' }),
      atom('ce-snap-iv-t-v1', { targetKey: 'odd' })
    ]);
    expect(out!.level).toBe('high');
    expect(out!.state).toBe('هم‌گرا');
  });

  it('دو منبع موافق + مخالف‌داده → متوسط؛ reasonFa داده مخالف را با نام منبع می‌گوید', () => {
    const out = agreementOf('odd', 'رفتار مقابله‌گری', [
      atom('ce-snap-iv-p-v1', { targetKey: 'odd' }),
      atom('ce-snap-iv-t-v1', { targetKey: 'odd' }),
      atom('ce-probe-read-v1', { targetKey: 'odd', band: 'ok' })
    ]);
    expect(out!.level).toBe('medium');
    expect(out!.state).toBe('هم‌گرا');
    expect(out!.reasonFa).toContain('با وجود داده مخالف از آزمون کوتاه عملکردی');
    expect(out!.reasonFa).toContain('جمع‌بندی به جلسه بالینی موکول می‌شود');
  });

  it('یک موافق + سرنخ (diagnosticAllowed=false) → متوسط؛ reasonFa سرنخ را نام می‌برد', () => {
    const out = agreementOf('odd', 'رفتار مقابله‌گری', [
      atom('ce-snap-iv-p-v1', { targetKey: 'odd' }),
      atom('ce-odd-criteria-v1', { targetKey: 'odd', diagnosticAllowed: false })
    ]);
    expect(out!.level).toBe('medium');
    expect(out!.state).toBe('تنها');
    expect(out!.reasonFa).toContain('سرنخ تکمیلی از چک‌لیست ملاکی');
  });

  it('یک موافق بدون مخالف و سرنخ → کم + تنها؛ reasonFa تک‌منبعه بودن را می‌گوید', () => {
    const out = agreementOf('odd', 'رفتار مقابله‌گری', [atom('ce-snap-iv-p-v1', { targetKey: 'odd' })]);
    expect(out!.level).toBe('low');
    expect(out!.state).toBe('تنها');
    expect(out!.reasonFa).toContain('فقط از سوی خانواده');
  });

  it('یک موافق + مخالف‌داده → کم + واگرا؛ reasonFa ناهم‌رأیی منابع را می‌گوید', () => {
    const out = agreementOf('odd', 'رفتار مقابله‌گری', [
      atom('ce-snap-iv-p-v1', { targetKey: 'odd' }),
      atom('ce-snap-iv-t-v1', { targetKey: 'odd', band: 'ok' })
    ]);
    expect(out!.level).toBe('low');
    expect(out!.state).toBe('واگرا');
    expect(out!.reasonFa).toContain('منابع هم‌رأی نیستند');
    expect(out!.reasonFa).toContain('مدرسه');
  });

  it('بدون اتم موافق → null؛ سرنخ تنها هم کافی نیست', () => {
    expect(agreementOf('odd', 'رفتار مقابله‌گری', [
      atom('ce-anamnesis-v3', { targetKey: 'odd', band: null }),
      atom('ce-snap-iv-t-v1', { targetKey: 'odd', band: 'ok' })
    ])).toBeNull();
    expect(agreementOf('odd', 'رفتار مقابله‌گری', [
      atom('ce-odd-criteria-v1', { targetKey: 'odd', diagnosticAllowed: false })
    ])).toBeNull();
    expect(agreementOf('odd', 'رفتار مقابله‌گری', [])).toBeNull();
  });

  it('اتم‌های هدف دیگر شمرده نمی‌شوند؛ support با diagnosticAllowed=false منبع نمی‌شود', () => {
    const out = agreementOf('odd', 'رفتار مقابله‌گری', [
      atom('ce-probe-read-v1', { targetKey: 'adhd' }),
      atom('ce-snap-iv-p-v1', { targetKey: 'odd', diagnosticAllowed: false })
    ]);
    expect(out).toBeNull();
  });

  it('منابع متمایز شمرده می‌شوند — دو اتم هم‌مصدرد، یک منبع است (state تنها)', () => {
    const familyA = atom('ce-snap-iv-p-v1', { targetKey: 'odd' });
    const familyB = atom('ce-snap-iv-p-v1', { targetKey: 'odd', itemIds: ['s20'] }, { eventId: 'ev-dup' });
    const out = agreementOf('odd', 'رفتار مقابله‌گری', [familyA, familyB]);
    expect(out!.state).toBe('تنها');
    expect(out!.sourceNamesFa).toEqual(['خانواده']);
  });
});

describe('canonical — نقشه یکسان‌ساز SNAP↔ODD', () => {
  it('s19 تا s26 به odd.a1 تا odd.a8 نگاشت می‌شوند', () => {
    expect(['s19', 's20', 's21', 's22', 's23', 's24', 's25', 's26'].map(canonicalKeyOf)).toEqual([
      'odd.a1', 'odd.a2', 'odd.a3', 'odd.a4', 'odd.a5', 'odd.a6', 'odd.a7', 'odd.a8'
    ]);
  });

  it('oA1 تا oA8 همان هشت مقصد را می‌گیرند — جفت SNAP/ODD هم‌مقصدند', () => {
    for (let i = 1; i <= 8; i++) {
      expect(canonicalKeyOf(`oA${i}`)).toBe(`odd.a${i}`);
      expect(canonicalKeyOf(`s${18 + i}`)).toBe(`odd.a${i}`);
    }
  });

  it('نقشه یک‌به‌یک است: ۱۶ کلید ورودی، ۸ مقدار متمایز، بدون کلید بیرون الگو', () => {
    expect(Object.keys(CANONICAL_ODD_ITEMS)).toHaveLength(16);
    const values = Object.values(CANONICAL_ODD_ITEMS);
    expect(new Set(values).size).toBe(8);
    for (const v of values) expect(v).toMatch(/^odd\.a[1-8]$/);
  });

  it('گویه ناشناخته → null؛ ODD_PATTERN_GROUP ثابت است', () => {
    expect(canonicalKeyOf('s18')).toBeNull();
    expect(canonicalKeyOf('oA9')).toBeNull();
    expect(canonicalKeyOf('')).toBeNull();
    expect(ODD_PATTERN_GROUP).toBe('dg:odd.pattern');
  });

  it('dependencyGroupOf قطعی است؛ informantId گروه را جدا می‌کند و تهی گروه مشترک می‌سازد', () => {
    expect(dependencyGroupOf('odd', 'chat-1')).toBe('dg:odd:chat-1');
    expect(dependencyGroupOf('odd', 'chat-1')).toBe(dependencyGroupOf('odd', 'chat-1'));
    expect(dependencyGroupOf('odd', null)).toBe('dg:odd');
    expect(dependencyGroupOf('odd', 'chat-1')).not.toBe(dependencyGroupOf('odd', 'chat-2'));
    expect(dependencyGroupOf('odd', null)).not.toBe(dependencyGroupOf('adhd', null));
  });
});

describe('linksOf — پیوند اتم', () => {
  it('اتم کامل: event همیشه + target و criterion در صورت وجود', () => {
    const a = atom('ce-snap-iv-p-v1', { targetKey: 'odd', canonicalKey: 'odd.a1' }, { eventId: 'ev-99' });
    expect(linksOf(a)).toEqual([
      { atomId: a.id, kind: 'event', refKey: 'ev-99' },
      { atomId: a.id, kind: 'target', refKey: 'odd' },
      { atomId: a.id, kind: 'criterion', refKey: 'odd.a1' }
    ]);
  });

  it('بدون targetKey/canonicalKey → فقط پیوند event', () => {
    const a = atom('ce-probe-read-v1', { targetKey: null, canonicalKey: null });
    expect(linksOf(a)).toEqual([{ atomId: a.id, kind: 'event', refKey: a.eventId }]);
  });
});

describe('conflictExplanationFa — جمله تعارض', () => {
  it('برای اتم‌های conflict جمله با عبارت پین‌شده آغاز می‌شود و نام دو منبع را دارد', () => {
    const family = atom('ce-snap-iv-p-v1', { canonicalKey: 'odd.a1' });
    const teacher = atom('ce-snap-iv-t-v1', { canonicalKey: 'odd.a1', band: 'ok' });
    const out = conflictExplanationFa(markConflicts([family, teacher]));
    expect(out).not.toBeNull();
    expect(out!.startsWith('دو منبع درباره همان نشانه گزارش متضاد داده‌اند — ')).toBe(true);
    expect(out).toContain('خانواده');
    expect(out).toContain('مدرسه');
    expect(out).toContain('جمع‌بندی به جلسه بالینی موکول می‌شود');
  });

  it('بدون اتم متعارض → null', () => {
    expect(conflictExplanationFa([atom('ce-snap-iv-p-v1'), atom('ce-snap-iv-t-v1', { band: 'ok' })])).toBeNull();
    expect(conflictExplanationFa([])).toBeNull();
  });
});

describe('مرز ماژول برگ — بدون ایمپورت بین‌دامنه‌ای', () => {
  it('هیچ فایل ts ماژول، از @domain/@core/@app ایمپورت نمی‌کند', () => {
    const files = ['types.ts', 'atoms.ts', 'canonical.ts', 'coherence.ts', 'index.ts'];
    for (const f of files) {
      const text = readFileSync(join(__dirname, '..', f), 'utf8');
      expect(text).not.toMatch(/from\s+['"]@domain\//);
      expect(text).not.toMatch(/from\s+['"]@core\//);
      expect(text).not.toMatch(/from\s+['"]@app\//);
    }
  });
});
