import { describe, it, expect } from 'vitest';
import { familyOfTarget, familySectionFa } from '../scenario-catalog';
import { ALL_TARGETS_INCLUDING_REHAB, TARGET_FAMILIES } from '../targets';

const KNOWN_KEYS = [
  'dyslexia', 'dysgraphia', 'dyscalculia', 'adhd', 'autism', 'speech_language',
  'anxiety', 'motor_coordination', 'odd', 'slow_learner',
  'working_memory', 'opportunity_gap', 'demotivation', 'test_anxiety', 'study_habits',
  'transition', 'family_stress', 'single_subject',
  'rehab_cognitive', 'rehab_motor', 'rehab_adl', 'rehab_family'
];

describe('کاتالوگ سناریو — خانوادهٔ هر هدف', () => {
  it('هر ۲۲ کلید شناخته‌شده به خانواده‌ای می‌رسد — بدون null', () => {
    expect(KNOWN_KEYS.length).toBeGreaterThanOrEqual(19);
    for (const key of KNOWN_KEYS) {
      const fam = familyOfTarget(key);
      expect(fam, key).not.toBeNull();
      expect(fam!.key.length).toBeGreaterThan(0);
      expect(fam!.fa.length).toBeGreaterThan(3);
      expect(fam!.summaryFa.length).toBeGreaterThan(20);
      expect(fam!.summaryFa, key).toMatch(/[\u0600-\u06FF]/);
    }
  });

  it('هر هدف کاتالوگ — بی‌استثنا — به خانواده می‌رسد و نگاشتش با جدول خانواده‌ها یکی است', () => {
    expect(ALL_TARGETS_INCLUDING_REHAB.length).toBeGreaterThanOrEqual(19);
    for (const t of ALL_TARGETS_INCLUDING_REHAB) {
      const fam = familyOfTarget(t.key);
      expect(fam, t.key).not.toBeNull();
      const meta = TARGET_FAMILIES.find((f) => f.key === t.family)!;
      expect(fam!.key, t.key).toBe(meta.key);
      expect(fam!.fa, t.key).toBe(meta.fa);
      expect(fam!.order, t.key).toBe(meta.order);
      expect(fam!.summaryFa, t.key).toBe(meta.summaryFa);
    }
  });

  it('order هر خانوادهٔ برگشتی در بازهٔ ۱ تا ۶ است', () => {
    for (const key of KNOWN_KEYS) {
      const order = familyOfTarget(key)!.order;
      expect(Number.isInteger(order), key).toBe(true);
      expect(order, key).toBeGreaterThanOrEqual(1);
      expect(order, key).toBeLessThanOrEqual(6);
    }
  });

  it('کلید ناشناخته null برمی‌گرداند', () => {
    expect(familyOfTarget('nope')).toBeNull();
    expect(familyOfTarget('')).toBeNull();
    expect(familyOfTarget('dyslexia ')).toBeNull();
    expect(familyOfTarget('DYSLEXIA')).toBeNull();
  });

  it('familySectionFa — شش خانواده در ترتیب ۱ تا ۶ با نام و خلاصهٔ فارسی', () => {
    const sections = familySectionFa();
    expect(sections).toHaveLength(6);
    expect(sections.map((s) => s.order)).toEqual([1, 2, 3, 4, 5, 6]);
    const fromCatalog = TARGET_FAMILIES.map((f) => ({ fa: f.fa, summaryFa: f.summaryFa, order: f.order }))
      .sort((a, b) => a.order - b.order);
    expect(sections).toEqual(fromCatalog);
    for (const s of sections) {
      expect(s.fa.length).toBeGreaterThan(3);
      expect(s.summaryFa.length).toBeGreaterThan(20);
    }
  });
});
