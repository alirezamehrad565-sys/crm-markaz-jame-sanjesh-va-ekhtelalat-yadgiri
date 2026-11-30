/**
 * آزمون رفتاری منطق خالص کتابخانهٔ مداخلات — نسخهٔ باز (همهٔ مدخل‌ها یک‌جا منتشرشده و برای همهٔ همکاران باز)
 * گردش تدوین/داوری/انتشار از رابط کاربری حذف شده است؛ این آزمون دو چهرهٔ خواندنی (لندینگ/دسته)،
 * ریدر مشترک، برچسب نسخه و شمارش دسته‌ها را می‌بندد (الگوی front-exercises-logic.test.ts).
 */
import { describe, it, expect } from 'vitest';
// @ts-ignore — ماژول وانیل فرانت خارج از tsconfig است
import { SECTION_KEYS, SECTION_LABELS, versionLabel, freshnessBadgeOf, nextRadioIndex, openLibraryFeedbackModal, parseLibraryHash, renderEntryReader, renderLibraryEntryPage, libraryTabOf, readingRoomRows, LIBRARY_CATEGORIES, CATEGORY_EXERCISE_FILTER, categoryCounts, categoryOf } from '../../public/assets/js/views/intervention-library.js';
// کاتالوگ رسمی هدف‌ها (۲۲ هدف) — مرجع گیت پوشش دسته‌های لندینگ
import { ALL_TARGETS_INCLUDING_REHAB } from '../domain/clinical-engine/targets';

const entry = (over = {}) => ({
  id: 'e1',
  key: 'lib-dyslexia-1a2b3c4d',
  title: 'مداخلهٔ نمونه',
  version: 1,
  publishedVersion: 1,
  sections: {},
  references: [],
  ...over
});

describe('منطق خالص کتابخانهٔ مداخلات (intervention-library.js — behavioral)', () => {
  it('قرارداد شش‌بخشی — شش کلید با برچسب فارسی', () => {
    expect(SECTION_KEYS).toEqual(['what', 'when', 'assess', 'how', 'progress', 'family']);
    expect(SECTION_LABELS.what).toBe('این مداخله چیست؟');
    expect(SECTION_LABELS.family).toBe('خانه و کلاس چه‌کار کنند؟');
    expect(Object.keys(SECTION_LABELS)).toEqual(SECTION_KEYS);
  });

  it('versionLabel — بج سادهٔ «نسخهٔ n» با ارقام فارسی (همهٔ مدخل‌ها منتشرشده‌اند)؛ ورودی غایب → تهی', () => {
    expect(versionLabel(entry({ version: 2, publishedVersion: 2 }))).toBe('نسخهٔ ۲');
    expect(versionLabel(entry({ version: 3, publishedVersion: null }))).toBe('نسخهٔ ۳'); // fallback نسخهٔ جاری
    expect(versionLabel(entry({}))).toBe('نسخهٔ ۱'); // نسخهٔ غایب → ۱
    expect(versionLabel(null)).toBe('');
    expect(versionLabel(undefined)).toBe('');
  });

  it('openLibraryFeedbackModal — export سطح فایل است (مصرف lazy پنل جلسات پرونده برای حلقهٔ بازخورد)', () => {
    expect(typeof openLibraryFeedbackModal).toBe('function');
  });

  it('freshnessBadgeOf — stale پاسخ سرور حکم دارد؛ وگرنه ageDays > staleAfterDays (پیش‌فرض ۱۸۰) کهنه می‌کند', () => {
    // بج کهنه با کلاس هشدار موجود + آستانهٔ شش‌ماهه در متن با ارقام فارسی
    const staleByFlag = freshnessBadgeOf({ stale: true, ageDays: 10, staleAfterDays: 180 });
    expect(staleByFlag.cls).toBe('badge--warning');
    expect(staleByFlag.label).toBe('کهنه — بیش از ۱۸۰ روز از انتشار');
    // بدون فلگ stale: سنِ بیشتر از آستانه = کهنه
    const staleByAge = freshnessBadgeOf({ ageDays: 200 });
    expect(staleByAge.cls).toBe('badge--warning');
    expect(staleByAge.label).toBe('کهنه — بیش از ۱۸۰ روز از انتشار');
    // مرز آستانه: ۱۸۰ روز = به‌روز (سرور: stale فقط با ageDays > 180)
    const atLimit = freshnessBadgeOf({ ageDays: 180 });
    expect(atLimit.cls).toBe('badge--success');
    expect(atLimit.label).toBe('به‌روز — ۱۸۰ روز از انتشار');
    // به‌روز با عمر فارسی‌شده
    const fresh = freshnessBadgeOf({ stale: false, ageDays: 45 });
    expect(fresh.cls).toBe('badge--success');
    expect(fresh.label).toBe('به‌روز — ۴۵ روز از انتشار');
    // آستانهٔ سفارشی از staleAfterDays پاسخ پشتوانه
    expect(freshnessBadgeOf({ ageDays: 100, staleAfterDays: 90 }).label).toBe('کهنه — بیش از ۹۰ روز از انتشار');
    // سنِ صفر هم به‌روز است؛ ورودی بی‌سن/نامعتبر → فقط «به‌روز»
    expect(freshnessBadgeOf({ ageDays: 0 }).label).toBe('به‌روز — ۰ روز از انتشار');
    expect(freshnessBadgeOf({})).toEqual({ label: 'به‌روز', cls: 'badge--success' });
    expect(freshnessBadgeOf({ ageDays: -3 })).toEqual({ label: 'به‌روز', cls: 'badge--success' });
    expect(freshnessBadgeOf({ ageDays: 'نامعتبر' })).toEqual({ label: 'به‌روز', cls: 'badge--success' });
    expect(freshnessBadgeOf(null)).toEqual({ label: 'به‌روز', cls: 'badge--success' });
  });

  it('nextRadioIndex — roving رادیوگروه با معنای RTL (چپ = بعدی) و Home/End؛ کلید بی‌اثر → -1', () => {
    // RTL: ArrowLeft جلو می‌رود، ArrowRight عقب — هم‌پایهٔ tablist در ui.js (چپ = بعدی)
    expect(nextRadioIndex(3, 0, 'ArrowLeft', true)).toBe(1);
    expect(nextRadioIndex(3, 2, 'ArrowLeft', true)).toBe(0); // wrap
    expect(nextRadioIndex(3, 0, 'ArrowRight', true)).toBe(2);
    expect(nextRadioIndex(3, 1, 'ArrowRight', true)).toBe(0);
    // LTR: برعکس
    expect(nextRadioIndex(3, 0, 'ArrowRight', false)).toBe(1);
    expect(nextRadioIndex(3, 2, 'ArrowRight', false)).toBe(0);
    expect(nextRadioIndex(3, 0, 'ArrowLeft', false)).toBe(2);
    // Home/End مستقل از جهت
    expect(nextRadioIndex(3, 2, 'Home', true)).toBe(0);
    expect(nextRadioIndex(3, 0, 'End', false)).toBe(2);
    // کلید بی‌اثر → -1 (فراخوان preventDefault نمی‌کند)
    expect(nextRadioIndex(3, 1, 'ArrowUp', true)).toBe(-1);
    expect(nextRadioIndex(3, 1, 'Enter', false)).toBe(-1);
    // ورودی نامعتبر: ایندکس بیرون بازه/غیرعدد → کلمپ به ۰؛ شمار صفر/منفی → -1
    expect(nextRadioIndex(3, 99, 'ArrowLeft', true)).toBe(1);
    expect(nextRadioIndex(3, -5, 'ArrowRight', true)).toBe(2);
    expect(nextRadioIndex(3, NaN, 'ArrowLeft', true)).toBe(1);
    expect(nextRadioIndex(0, 0, 'ArrowLeft', true)).toBe(-1);
    expect(nextRadioIndex(-1, 0, 'Home')).toBe(-1);
  });

  it('parseLibraryHash — الگوهای روت کتابخانه: فهرست، مدخل با کلید پایدار، query و نامعتبر', () => {
    // فهرست — با و بدون query
    expect(parseLibraryHash('#/library')).toEqual({ listQuery: {} });
    expect(parseLibraryHash('#/library?cat=reading')).toEqual({ listQuery: { cat: 'reading' } });
    // مدخل با کلید پایدار lib-<هدف>-<۸> — query پس از کلید نادیده گرفته می‌شود
    expect(parseLibraryHash('#/library/lib-dyslexia-1a2b3c4d')).toEqual({ key: 'lib-dyslexia-1a2b3c4d' });
    expect(parseLibraryHash('#/library/lib-x-123?tab=1')).toEqual({ key: 'lib-x-123' });
    // نامعتبر: نمای دیگر، کلید خالی، عمق اضافه، پیشوند مشابه، تهی/null
    expect(parseLibraryHash('#/students/5')).toBeNull();
    expect(parseLibraryHash('#/library/')).toBeNull();
    expect(parseLibraryHash('#/library/a/b')).toBeNull();
    expect(parseLibraryHash('#/libraryfoo')).toBeNull();
    expect(parseLibraryHash('')).toBeNull();
    expect(parseLibraryHash(null)).toBeNull();
  });

  it('renderEntryReader/renderLibraryEntryPage — export سطح فایل با قرارداد P0 (entry, { container, contextBack }) برای مصرف import داینامیک مودال بالینی', () => {
    // محیط تست node است (بدون DOM) — مثل openLibraryFeedbackModal فقط امضای سطح فایل گارد می‌شود؛
    // رندر واقعی ریدر (el/skeleton) در گیت e2e/دستی است.
    expect(typeof renderEntryReader).toBe('function');
    expect(typeof renderLibraryEntryPage).toBe('function');
  });

  it('libraryTabOf — فقط دو چهرهٔ خواندنی: cat معتبر → cat؛ هر hash دیگر (دیپ‌لینک‌های قدیمی کارگاه) → landing', () => {
    // نمای دسته — فقط کلید معتبر LIBRARY_CATEGORIES معنا دارد؛ کوچک‌سازی نرم
    expect(libraryTabOf({ cat: 'reading' })).toBe('cat');
    expect(libraryTabOf({ cat: '  Rehab ' })).toBe('cat');
    // cat بر هر پارامتر دیگری اولویت دارد (اختصاصی‌تر)
    expect(libraryTabOf({ cat: 'math', tab: 'workshop' })).toBe('cat');
    // کلید دستهٔ ناشناخته → لندینگ (بدون ردّ سختِ لینک بیرونی)
    expect(libraryTabOf({ cat: 'bogus' })).toBe('landing');
    // دیپ‌لینک‌های قدیمی گردش وضعیت‌دار — همه بی‌صدا به چهرهٔ مرور (لندینگ) می‌روند
    expect(libraryTabOf({ tab: 'workshop' })).toBe('landing');
    expect(libraryTabOf({ status: 'published' })).toBe('landing');
    expect(libraryTabOf({ target: 'dyslexia' })).toBe('landing');
    expect(libraryTabOf({ target_key: 'adhd', q: 'آگاهی' })).toBe('landing');
    expect(libraryTabOf({ tab: 'reading' })).toBe('landing');
    // بدون پارامتر/نامعتبر → پیش‌فرض چهرهٔ لندینگِ دسته‌ها
    expect(libraryTabOf({})).toBe('landing');
    expect(libraryTabOf({ tab: 'garbage' })).toBe('landing');
    expect(libraryTabOf(null)).toBe('landing');
  });

  it('LIBRARY_CATEGORIES — شش دستهٔ درمانی با کلید/عنوان/توضیح/آیکن معتبر و پوشش کامل ۲۲ هدف کاتالوگ بدون تکرار', () => {
    expect(LIBRARY_CATEGORIES.map((c: { key: string }) => c.key)).toEqual(['reading', 'writing', 'math', 'ef', 'heart', 'rehab']);
    // هویت هر دسته کامل است — آیکن هم از نام‌های موجود ui.js است (گرید کارت بدون آیکن نمی‌ماند)
    for (const c of LIBRARY_CATEGORIES as { key: string; title: string; desc: string; icon: string; targets: string[] }[]) {
      expect(c.title.length, c.key).toBeGreaterThan(0);
      expect(c.desc.length, c.key).toBeGreaterThan(0);
      expect(['book', 'edit', 'calculator', 'brain', 'heart', 'activity'], c.key).toContain(c.icon);
      expect(c.targets.length, c.key).toBeGreaterThan(0);
    }
    // پوشش هر ۲۲ هدف کاتالوگ، بدون تکرار و بدون هدف ناشناخته
    const catalogKeys = ALL_TARGETS_INCLUDING_REHAB.map((t) => t.key);
    const mapped = (LIBRARY_CATEGORIES as { targets: string[] }[]).flatMap((c) => c.targets);
    expect(mapped.length).toBe(catalogKeys.length);
    expect(new Set(mapped).size).toBe(mapped.length); // بدون تکرار بین دسته‌ها
    expect([...new Set(mapped)].sort()).toEqual([...catalogKeys].sort());
  });

  it('categoryOf — رشتهٔ کلید هدف، رکورد هدف (key) و مدخل (targetKey) به همان دسته می‌رسند؛ ناشناخته → null', () => {
    expect(categoryOf('dyslexia')).toBe('reading');
    expect(categoryOf(' speech_language ')).toBe('reading'); // trim نرم
    expect(categoryOf('dysgraphia')).toBe('writing');
    expect(categoryOf('dyscalculia')).toBe('math');
    expect(categoryOf({ key: 'adhd' })).toBe('ef');
    expect(categoryOf({ targetKey: 'working_memory' })).toBe('ef');
    // حواس: در رکورد مدخل «key» کلید خودِ مدخل است — targetKey اولویت دارد و کلید مدخل دسته نمی‌سازد
    expect(categoryOf({ key: 'lib-dyslexia-1a2b3c4d', targetKey: 'anxiety' })).toBe('heart');
    expect(categoryOf({ key: 'lib-dyslexia-1a2b3c4d' })).toBeNull();
    expect(categoryOf('nope')).toBeNull();
    expect(categoryOf(null)).toBeNull();
    expect(categoryOf(undefined)).toBeNull();
    // پوشش با categoryOf هم بسته می‌شود — هر هدف کاتالوگ دقیقاً یک دسته دارد
    for (const t of ALL_TARGETS_INCLUDING_REHAB) {
      expect(categoryOf(t.key), t.key).not.toBeNull();
    }
  });

  it('categoryCounts — شمار کل مدخل‌های هر دسته (همه منتشرشده و باز)؛ هدف ناشناخته و ردیف ناساز نادیده', () => {
    const rows = [
      entry({ targetKey: 'dyslexia' }),
      entry({ targetKey: 'dyslexia' }),
      entry({ targetKey: 'dysgraphia' }),
      entry({ targetKey: 'rehab_cognitive' }),
      entry({ targetKey: 'unknown_target' }), // هدف خارج از کاتالوگ → هیچ
      entry({ targetKey: 'adhd' }),
      null
    ];
    expect(categoryCounts(rows)).toEqual({
      reading: 2,
      writing: 1,
      math: 0,
      ef: 1,
      heart: 0,
      rehab: 1
    });
    // شکل snake_case سرور هم خوانده می‌شود (target_key)؛ هدف ناشناخته شمرده نمی‌شود و ورودی غایب → صفرِ همهٔ دسته‌ها
    expect(categoryCounts([{ target_key: 'unknown_target' } as never])).toEqual(categoryCounts([]));
    expect(categoryCounts([{ target_key: 'dyscalculia' } as never])).toMatchObject({ math: 1 });
    expect(categoryCounts(null)).toEqual(categoryCounts([]));
    for (const c of LIBRARY_CATEGORIES as { key: string }[]) {
      expect(categoryCounts([])).toHaveProperty(c.key);
    }
  });

  it('CATEGORY_EXERCISE_FILTER — فیلتر کارت‌های آمادهٔ هر دسته از کلیدهای درخت هدف بانک کارت است؛ rehab با خانوادهٔ اختلال', () => {
    // هر دسته دقیقاً یکی از دو شکل فیلتر را دارد (focus/disorder با هم AND می‌شوند — هر دو نمی‌روند)
    for (const c of LIBRARY_CATEGORIES as { key: string }[]) {
      const f = (CATEGORY_EXERCISE_FILTER as Record<string, { focus?: string[]; disorder?: string }>)[c.key];
      expect(f, c.key).toBeDefined();
      const hasFocus = Array.isArray(f.focus) && f.focus.length > 0;
      expect(hasFocus || typeof f.disorder === 'string' && f.disorder.length > 0, c.key).toBe(true);
      expect(hasFocus && f.disorder, c.key).toBeFalsy();
    }
    // rehab در درخت هدف مهارت ندارد → خانوادهٔ «رشد و حرکت» (fam_development از DISORDER_FAMILIES)
    expect(CATEGORY_EXERCISE_FILTER.rehab).toEqual({ disorder: 'fam_development' });
    // بقیهٔ دسته‌ها با کلیدهای focus (ستون/حوزه/مهارت focus.ts) — چند کلید معتبر نمونه
    expect(CATEGORY_EXERCISE_FILTER.reading.focus).toContain('lang_phonology');
    expect(CATEGORY_EXERCISE_FILTER.math.focus).toContain('number_sense');
    expect(CATEGORY_EXERCISE_FILTER.ef.focus).toContain('attention');
    expect(CATEGORY_EXERCISE_FILTER.heart.focus).toContain('heart');
  });

  it('readingRoomRows — همهٔ مدخل‌ها (باز و منتشرشده)، تازه‌تر اول، نگاشت خواندنی سطر با بج کهنگی freshnessBadgeOf', () => {
    const NOW = Date.parse('2026-11-30T00:00:00Z');
    const DAY = 86400000;
    const rows = readingRoomRows([
      entry({ key: 'lib-x-old', title: 'قدیمی', targetTitle: 'روان‌خوانی', references: ['a', 'b'], publishedAt: new Date(NOW - 200 * DAY).toISOString() }),
      entry({ key: 'lib-x-new', title: 'تازه', targetTitle: 'آگاهی واجی', references: ['a'], publishedAt: new Date(NOW - 100 * DAY).toISOString() })
    ], NOW);
    expect(rows.map((r: { key: string }) => r.key)).toEqual(['lib-x-new', 'lib-x-old']); // تازه‌تر اول
    expect(rows[0]).toEqual({ key: 'lib-x-new', title: 'تازه', targetLabel: 'آگاهی واجی', version: 'نسخهٔ ۱', referencesCount: 1, badge: { label: 'به‌روز — ۱۰۰ روز از انتشار', cls: 'badge--success' } });
    expect(rows[1].badge.cls).toBe('badge--warning'); // ۲۰۰ روز از انتشار > آستانهٔ ۱۸۰ روز
    expect(readingRoomRows(null)).toEqual([]);
  });
});
