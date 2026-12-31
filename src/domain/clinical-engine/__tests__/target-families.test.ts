import { describe, it, expect } from 'vitest';
import {
  CLINICAL_TARGETS,
  SUPPORT_TARGETS,
  REHAB_TARGETS,
  ALL_TARGETS_INCLUDING_REHAB,
  TARGET_FAMILIES,
  type TargetFamily
} from '../targets';

const CLINICAL_KEYS = ['dyslexia', 'dysgraphia', 'dyscalculia', 'adhd', 'autism', 'speech_language', 'anxiety', 'motor_coordination', 'odd', 'slow_learner'];
const SUPPORT_KEYS = ['working_memory', 'opportunity_gap', 'demotivation', 'test_anxiety', 'study_habits', 'transition', 'family_stress', 'single_subject'];
const REHAB_KEYS = ['rehab_cognitive', 'rehab_motor', 'rehab_adl', 'rehab_family'];

const FAMILY_OF: Record<string, TargetFamily> = {
  dyslexia: 'sld',
  dysgraphia: 'sld',
  dyscalculia: 'sld',
  adhd: 'neurodev',
  odd: 'neurodev',
  autism: 'neurodev',
  speech_language: 'neurodev',
  motor_coordination: 'neurodev',
  slow_learner: 'cognitive',
  working_memory: 'cognitive',
  anxiety: 'emotional',
  test_anxiety: 'emotional',
  demotivation: 'emotional',
  opportunity_gap: 'context',
  study_habits: 'context',
  transition: 'context',
  family_stress: 'context',
  single_subject: 'context',
  rehab_cognitive: 'care',
  rehab_motor: 'care',
  rehab_adl: 'care',
  rehab_family: 'care'
};

const TITLE_OF: Record<string, string> = {
  dyslexia: 'نارساخوانی (اختلال خواندن)',
  dysgraphia: 'نارسانویسی (اختلال نوشتن)',
  dyscalculia: 'نارساریاضی (اختلال حساب)',
  adhd: 'کم‌توجهی/بیش‌فعالی (ADHD)',
  odd: 'نافرمانی مقابله‌گر (ODD)',
  anxiety: 'اضطراب کودک (غربال SCARED)',
  autism: 'نشانه‌های طیف اتیسم — غربال و ارجاع',
  speech_language: 'اختلال زبان (دریافتی/بیانی)',
  motor_coordination: 'اختلال هماهنگی رشدی (DCD)',
  slow_learner: 'دیرآموزی — بهرهٔ مرزی (۷۰–۸۴)',
  working_memory: 'ضعف حافظهٔ کاری/سرعت پردازش — سرنخ شناختی',
  opportunity_gap: 'شکاف فرصت آموزشی — عامل زمینه‌ای',
  demotivation: 'افت انگیزشی و خودکارآمدی — عامل زمینه‌ای',
  test_anxiety: 'اضطراب امتحان — وضعیت غیراختلالی',
  study_habits: 'عادت‌های مطالعهٔ ناکارآمد — عامل زمینه‌ای',
  transition: 'دشواری گذار مقطع — عامل زمینه‌ای',
  family_stress: 'استرس خانوادگی/محیطی — عامل زمینه‌ای',
  single_subject: 'دشواری تک‌درس — بررسی اختصاصی',
  rehab_cognitive: 'پلن توانبخشی شناختی',
  rehab_motor: 'پلن توانبخشی حرکتی',
  rehab_adl: 'مهارت‌های خودیاری و زندگی روزمره',
  rehab_family: 'توانمندسازی خانواده (خانواده‌محور)'
};

const STALE_TITLES = [
  'بیش‌فعالی و کم‌توجهی',
  'اختلال زبانی و بیان',
  'اضطراب کودکان',
  'اختلال هماهنگی حرکتی (DCD)',
  'نافرمانی مقابله‌ای',
  'حافظه کاری و پردازش',
  'فقر فرصت آموزشی',
  'افت انگیزشی و خودباوری',
  'عادت‌های نادرست مطالعه',
  'سازگاری با تغییر مقطع',
  'استرس محیطی و خانوادگی',
  'تک‌درس ضعیف',
  'توانبخشی شناختی (کاردرمانی ذهنی)',
  'توانبخشی حرکتی-جسمی'
];

describe('خانواده‌های کاتالوگ سناریوها — شش خانواده در ترتیب مراجعه', () => {
  it('شش خانواده با ترتیب ۱ تا ۶ و نام فارسی یکتا و خلاصهٔ فارسی غیرخالی', () => {
    expect(TARGET_FAMILIES.map((f) => f.key)).toEqual(['sld', 'neurodev', 'cognitive', 'emotional', 'context', 'care']);
    expect(TARGET_FAMILIES.map((f) => f.order)).toEqual([1, 2, 3, 4, 5, 6]);
    expect(new Set(TARGET_FAMILIES.map((f) => f.fa)).size).toBe(6);
    for (const f of TARGET_FAMILIES) {
      expect(f.fa.length).toBeGreaterThan(3);
      expect(f.summaryFa.length).toBeGreaterThan(20);
      expect(f.summaryFa).toMatch(/[\u0600-\u06FF]/);
      expect(/%|درصد|DSM/.test(f.summaryFa), f.key).toBe(false);
    }
  });

  it('هر هدف دقیقاً نگاشت خانوادهٔ مصوب را دارد — بدون هدف بی‌خانواده', () => {
    expect(ALL_TARGETS_INCLUDING_REHAB.length).toBe(22);
    expect(Object.keys(FAMILY_OF).sort()).toEqual(ALL_TARGETS_INCLUDING_REHAB.map((t) => t.key).sort());
    for (const t of ALL_TARGETS_INCLUDING_REHAB) {
      expect(t.family, t.key).toBe(FAMILY_OF[t.key]);
    }
    for (const f of TARGET_FAMILIES) {
      const members = ALL_TARGETS_INCLUDING_REHAB.filter((t) => t.family === f.key).map((t) => t.key).sort();
      const expected = Object.entries(FAMILY_OF).filter(([, fam]) => fam === f.key).map(([k]) => k).sort();
      expect(members, f.key).toEqual(expected);
    }
  });

  it('عنوان هر هدف با صدای تشخیصی کلینیک یکی است — بدون عنوان تکراری', () => {
    const titles = ALL_TARGETS_INCLUDING_REHAB.map((t) => t.title);
    expect(new Set(titles).size).toBe(titles.length);
    for (const t of ALL_TARGETS_INCLUDING_REHAB) {
      expect(t.title, t.key).toBe(TITLE_OF[t.key]);
    }
  });

  it('گروه‌ها دست‌نخورده‌اند — ۱۰ هدف بالینی و ۱۲ هدف پشتیبان', () => {
    expect(CLINICAL_TARGETS.map((t) => t.key).sort()).toEqual([...CLINICAL_KEYS].sort());
    expect(SUPPORT_TARGETS.map((t) => t.key).sort()).toEqual([...SUPPORT_KEYS].sort());
    expect(REHAB_TARGETS.map((t) => t.key).sort()).toEqual([...REHAB_KEYS].sort());
    for (const t of ALL_TARGETS_INCLUDING_REHAB) {
      expect(t.group, t.key).toBe(CLINICAL_KEYS.includes(t.key) ? 'clinical' : 'support');
    }
  });

  it('هیچ عنوان یا تفریق قدیمی در کاتالوگ باقی نمانده است', () => {
    for (const t of ALL_TARGETS_INCLUDING_REHAB) {
      for (const stale of STALE_TITLES) {
        expect(t.title.includes(stale), `${t.key}: ${stale}`).toBe(false);
        for (const d of t.differentials) {
          expect(d.includes(stale), `${t.key}: ${d}`).toBe(false);
        }
      }
    }
  });

  it('تفریق هر هدف دست‌کم یک هم‌خانواده را پیش از هر عنوان میان‌خانواده‌ای می‌بیند', () => {
    const mentionIdx = (t: { differentials: string[] }, title: string): number =>
      t.differentials.findIndex((d) => d.includes(title));
    for (const t of ALL_TARGETS_INCLUDING_REHAB) {
      expect(t.differentials.length, t.key).toBeGreaterThan(0);
      const siblings = ALL_TARGETS_INCLUDING_REHAB.filter((x) => x.family === t.family && x.key !== t.key);
      if (siblings.length === 0) continue;
      const siblingIdx = Math.min(...siblings.map((s) => mentionIdx(t, s.title)).filter((i) => i >= 0), Infinity);
      expect(siblingIdx, `${t.key}: هم‌خانواده در تفریق`).not.toBe(Infinity);
      const others = ALL_TARGETS_INCLUDING_REHAB.filter((x) => x.key !== t.key && x.family !== t.family);
      const otherIdx = Math.min(...others.map((o) => mentionIdx(t, o.title)).filter((i) => i >= 0), Infinity);
      expect(siblingIdx, t.key).toBeLessThanOrEqual(otherIdx);
    }
  });
});
