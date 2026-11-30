/**
 * آزمون منطق خالص شناسنامهٔ مهارت‌های کتابخانه (library-skills.js) — لایهٔ «مهارت» در مسیر
 * مهارت ← فعالیت ← اجرای جلسه. گیت نگاشتِ درخت: هر برگ مهارتی focus.ts باید مصرف‌کنندهٔ
 * محتوایی کامل داشته باشد — کلیدها دقیقاً برابر allSkillKeys، پوشش کامل و بدون تکرار در
 * SKILL_GROUPS، هر مهارت با definition/signs/assessment/progress پر، پایه‌ها در دامنهٔ ۰..۶،
 * اختلال‌ها زیرمجموعهٔ خانواده‌های هم‌تراز با disorderFacets سرور (کلیدهای fam_*)، برچسب fa
 * هم‌رقم برگ درخت (focusLabel)، و محتوای درمانگر فارسی‌خالص (بدون حرف لاتین). رفتار چهار
 * helper هم رفتاری سنجیده می‌شود — skillFa ناشناس، فیلترهای اختلال/پایه و گروه‌های نامعتبر.
 * رندر نما خارج از دامنهٔ این تست است — الگوی front-library-pick-logic.test.ts.
 */
import { describe, it, expect } from 'vitest';
import { allSkillKeys, focusLabel, FOCUS_TREE } from '../domain/exercise-bank/focus';
// @ts-ignore — ماژول وانیل فرانت خارج از tsconfig است
import { LIBRARY_GROUPS, SKILL_GROUPS, SKILL_CONTENT, DISORDER_LABELS, GRADE_LABELS, skillFa, skillsOfGroup, skillsInDisorder, skillsInGrade } from '../../public/assets/js/library-skills.js';

interface SkillEntry {
  fa: string;
  definition?: string;
  signs?: unknown[];
  assessment?: unknown[];
  progress?: { metric?: string; how?: string };
  disorders?: unknown[];
  grades?: unknown[];
}

const KEYS = allSkillKeys();
const CONTENT = SKILL_CONTENT as Record<string, SkillEntry>;

const noLatin = (s: string): boolean => !/[A-Za-z]/.test(s);
const filled = (v: unknown): boolean => typeof v === 'string' && v.trim().length > 0;

describe('گیت نگاشت درخت مهارت (library-skills.js ↔ focus.ts)', () => {
  it('کلیدهای SKILL_CONTENT دقیقاً برابر برگ‌های درخت (allSkillKeys) است — نه کم، نه زیاد، نه بی‌محتوا', () => {
    expect(KEYS.length).toBeGreaterThanOrEqual(53); // درخت فعلی — ۵۳ برگ
    expect(Object.keys(CONTENT).sort()).toEqual([...KEYS].sort());
  });

  it('برچسب fa هر مهارت هم‌رقم برچسب برگ درخت است (focusLabel) — جابه‌جایی برچسب گیت می‌گیرد', () => {
    for (const k of KEYS) {
      const fa = CONTENT[k]?.fa ?? '';
      expect(fa, `fa خالی برای ${k}`).not.toBe('');
      expect(fa, `fa ${k} با درخت فرق دارد`).toBe(focusLabel(k));
    }
  });

  it('SKILL_GROUPS پوشش کامل ۵۳ برگ است: بدون تکرار، بدون کلید ناشناس، هم‌تراز SKILL_CONTENT', () => {
    const seen = new Set<string>();
    let total = 0;
    for (const [group, keys] of Object.entries(SKILL_GROUPS as Record<string, string[]>)) {
      expect(Array.isArray(keys)).toBe(true);
      for (const k of keys) {
        expect(seen.has(k), `کلید تکراری بین گروه‌ها: ${k}`).toBe(false);
        seen.add(k);
        total++;
      }
    }
    expect(total).toBeGreaterThanOrEqual(53);
    expect([...seen].sort()).toEqual([...KEYS].sort());
  });

  it('کلید گروه‌های کتابخانه با ستون‌های درخت یکی است — ترتیب LIBRARY_GROUPS هم همان ترتیب درخت', () => {
    const pillarKeys = FOCUS_TREE.map((p) => p.key);
    expect(LIBRARY_GROUPS.map((g: { key: string }) => g.key)).toEqual(pillarKeys);
    expect(Object.keys(SKILL_GROUPS as Record<string, unknown[]>)).toEqual(pillarKeys);
    for (const g of LIBRARY_GROUPS as { key: string; fa: string; desc: string }[]) {
      expect(g.fa.trim()).not.toBe('');
      expect(g.desc.trim()).not.toBe('');
      expect(noLatin(g.fa)).toBe(true);
    }
  });
});

describe('پر بودن محتوای درمانگرانهٔ هر ۵۳ مهارت', () => {
  it('definition و signs و assessment و progress برای همهٔ مهارت‌ها پر و کامل است', () => {
    for (const k of KEYS) {
      const s = CONTENT[k];
      expect(s, `مهارت بدون محتوا: ${k}`).toBeTruthy();
      expect(filled(s.definition), `definition خالی: ${k}`).toBe(true);
      expect(Array.isArray(s.signs) && s.signs!.length >= 3, `signs کمتر از سه نشانه: ${k}`).toBe(true);
      for (const g of s.signs ?? []) expect(filled(g), `signs خالی در ${k}`).toBe(true);
      expect(Array.isArray(s.assessment) && s.assessment!.length >= 2, `assessment کمتر از دو راه: ${k}`).toBe(true);
      for (const a of s.assessment ?? []) expect(filled(a), `assessment خالی در ${k}`).toBe(true);
      expect(filled(s.progress?.metric), `progress.metric خالی: ${k}`).toBe(true);
      expect(filled(s.progress?.how), `progress.how خالی: ${k}`).toBe(true);
    }
  });

  it('معیار پیشرفت برای هیچ دو مهارتی کپی یکسان نیست — «یک معیار ثابت برای همه» ممنوع', () => {
    const metrics = KEYS.map((k) => CONTENT[k].progress!.metric!.trim());
    expect(new Set(metrics).size).toBe(metrics.length);
  });

  it('محتوای درمانگر فارسی‌خالص است — هیچ حرف لاتین در متن‌های رندرشونده نیست', () => {
    for (const k of KEYS) {
      const s = CONTENT[k];
      const parts = [s.fa, s.definition!, s.progress!.metric!, s.progress!.how!,
        ...(s.signs ?? [] as string[]), ...(s.assessment ?? [] as string[])];
      for (const p of parts) {
        expect(noLatin(String(p)), `متن لاتین‌دار در ${k}: ${String(p).slice(0, 40)}`).toBe(true);
      }
    }
  });

  it('برچسب‌های اختلال و پایه هم فارسی‌خالص و پر هستند', () => {
    for (const [key, fa] of Object.entries(DISORDER_LABELS as Record<string, string>)) {
      expect(fa.trim(), `برچسب اختلال خالی: ${key}`).not.toBe('');
      expect(noLatin(fa), `لاتین در برچسب اختلال ${key}`).toBe(true);
    }
    for (let g = 0; g <= 6; g++) {
      expect(String(GRADE_LABELS[g as keyof typeof GRADE_LABELS]).trim()).not.toBe('');
    }
  });
});

describe('اختلال‌ها و پایه‌ها — هم‌ترازی با خانواده‌های سرور (disorderFacets)', () => {
  it('کلیدهای اختلال هر مهارت زیرمجموعهٔ DISORDER_LABELS است و هیچ مهارتی بدون اختلال نیست', () => {
    const famKeys = Object.keys(DISORDER_LABELS as Record<string, string>);
    for (const k of KEYS) {
      const d = CONTENT[k].disorders ?? [];
      expect(Array.isArray(d) && d.length > 0, `disorders خالی: ${k}`).toBe(true);
      for (const fam of d) {
        expect(famKeys.includes(String(fam)), `کلید اختلال خارج از خانواده‌ها (${fam}) در ${k}`).toBe(true);
      }
    }
  });

  it('هر خانوادهٔ بالینی دست‌کم یک مهارت دارد — فیلتر اختلال هیچ‌وقت خالی نمی‌ماند', () => {
    const clinical = Object.keys(DISORDER_LABELS as Record<string, string>).filter((k) => k !== 'fam_other');
    for (const fam of clinical) {
      expect(skillsInDisorder(fam).length, `هیچ مهارتی به ${fam} وصل نیست`).toBeGreaterThan(0);
    }
  });

  it('هر مهارت پایهٔ ۰..۶ دارد و skillsInGrade برای همهٔ پایه‌ها خالی برنمی‌گردد', () => {
    for (const k of KEYS) {
      const grades = CONTENT[k].grades ?? [];
      expect(Array.isArray(grades) && grades.length > 0, `grades خالی: ${k}`).toBe(true);
      for (const g of grades) {
        expect(Number(g)).toBeGreaterThanOrEqual(0);
        expect(Number(g)).toBeLessThanOrEqual(6);
        expect(Number.isInteger(Number(g))).toBe(true);
      }
    }
    for (let g = 0; g <= 6; g++) {
      expect(skillsInGrade(g).length, `هیچ مهارتی برای پایهٔ ${g}`).toBeGreaterThan(0);
    }
  });
});

describe('رفتار چهار helper قرارداد', () => {
  it('skillFa — برچسب فارسی برای کلید شناخته‌شده؛ کلید ناشناس/نو اسپیس/خالی بدون کرش برمی‌گردد', () => {
    expect(skillFa('attention_sustained')).toBe(CONTENT['attention_sustained'].fa);
    expect(skillFa('no_such_skill_xyz')).toBe('no_such_skill_xyz');
    expect(skillFa('  fluency_auto  ')).toBe(CONTENT['fluency_auto'].fa);
    expect(skillFa(null)).toBe('');
    expect(skillFa(undefined)).toBe('');
    expect(skillFa('')).toBe('');
  });

  it('skillsOfGroup — آرایهٔ گروه شناخته‌شده؛ گروه نامعتبر آرایهٔ خالی می‌دهد', () => {
    expect(skillsOfGroup('info')).toEqual((SKILL_GROUPS as Record<string, string[]>).info);
    expect(skillsOfGroup('nope')).toEqual([]);
    expect(skillsOfGroup(undefined)).toEqual([]);
  });

  it('skillsInDisorder — فقط مهارت‌های عضو خانواده؛ خالی/ناشناس خروجی خالی', () => {
    const listed = skillsInDisorder('fam_learning');
    expect(listed.length).toBeGreaterThan(0);
    for (const k of listed) expect((CONTENT[k].disorders ?? []).includes('fam_learning')).toBe(true);
    expect(skillsInDisorder('fam_other')).toEqual([]);
    expect(skillsInDisorder('nope')).toEqual([]);
    expect(skillsInDisorder('')).toEqual([]);
    expect(skillsInDisorder(null)).toEqual([]);
  });

  it('skillsInGrade — فقط مهارت‌های همان پایه؛ خارج از ۰..۶ و غیرصحیح خروجی خالی', () => {
    const g3 = skillsInGrade(3);
    expect(g3.length).toBeGreaterThan(0);
    for (const k of g3) expect((CONTENT[k].grades ?? []).includes(3)).toBe(true);
    expect(skillsInGrade(7)).toEqual([]);
    expect(skillsInGrade(-1)).toEqual([]);
    expect(skillsInGrade(2.5)).toEqual([]);
    expect(skillsInGrade('4')).toEqual(skillsInGrade(4)); // رشتهٔ عددی هم نمره می‌گیرد
  });
});
