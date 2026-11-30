/**
 * آزمون منطق خالص «سرچ سراسری مدخل‌های کتابخانه + join گزارش» — P1
 * پوشش: نرمال‌سازی سادهٔ فارسی (ی/ي، ک/ك، نیم‌فاصله)، تطبیق مدخل با عبارت (title/target/key)،
 * استخراج کلید مدخل از سطر کارت (entryKey صریح سیم سرور / entry_key / متن کلیدشکل lib-…)،
 * join خالص سطرها به Map کلید→عنوان با کش ماژول (۴۰۴/ناموجود → null = «مدخل یافت نشد»).
 * رندر (بخش پالت سرچ و چیپ گزارش) خارج از دامنهٔ این تست است — الگوی front-library-pick-logic.test.ts.
 */
import { describe, it, expect } from 'vitest';
// @ts-ignore — ماژول وانیل فرانت خارج از tsconfig است
import { normalizeFa, matchLibraryEntry, entryKeyOf, isRawEntryKeyText, resolveEntryTitles, shortEntryKey } from '../../public/assets/js/global-search.js';

describe('منطق خالص سرچ و join مدخل کتابخانه (global-search.js — behavioral)', () => {
  it('نرمال‌سازی فارسی: ی/ي، ک/ك، حذف نیم‌فاصله و فشردن فاصله', () => {
    expect(normalizeFa('بازي كلمات')).toBe('بازی کلمات'); // ي عربی و ك عربی → فارسی
    expect(normalizeFa('می‌شود  پیشرفت')).toBe('میشود پیشرفت'); // نیم‌فاصله حذف، فاصلهٔ دوگانه فشرده
    expect(normalizeFa(null)).toBe(''); // ورودی تهی → رشتهٔ خالی
  });

  it('matchLibraryEntry — تطبیق عنوان با نویسه‌های عربی هم‌ریخت، بدون حساسیت به نیم‌فاصله', () => {
    const entry = { key: 'lib-exec-abc12345', title: 'بازی توجه پایدار', targetTitle: 'توجه و تمرکز', targetKey: 'exec_attention' };
    expect(matchLibraryEntry(entry, 'توجه پایدار')).toBe(true);
    expect(matchLibraryEntry(entry, 'بازي كلمات')).toBe(false); // تطبیق substring — این عبارت در عنوان نیست
    expect(matchLibraryEntry(entry, 'بازي توجه')).toBe(true); // ي/ك عربی هم‌ریخت → همان عنوان فارسی
  });

  it('matchLibraryEntry — روی برچسب هدف و کلید مدخل هم می‌نشیند؛ عبارت خالی false', () => {
    const entry = { key: 'lib-wm-def67890', title: 'حافظهٔ کاری', targetTitle: 'حافظه فعال', targetKey: 'wm' };
    expect(matchLibraryEntry(entry, 'حافظه فعال')).toBe(true); // targetTitle
    expect(matchLibraryEntry(entry, 'lib-wm')).toBe(true); // کلید مدخل
    expect(matchLibraryEntry(entry, '')).toBe(false);
    expect(matchLibraryEntry(null, 'هر چیز')).toBe(false);
  });

  it('entryKeyOf — کلید صریح entryKey (شکل کلاینت) حکم دارد', () => {
    expect(entryKeyOf({ entryKey: 'lib-exec-abc12345', text: 'بازی توجه' })).toBe('lib-exec-abc12345');
  });

  it('entryKeyOf — شکل سیم سرور entry_key هم خوانده می‌شود', () => {
    expect(entryKeyOf({ entry_key: 'lib-wm-def67890', text: 'متن کارت' })).toBe('lib-wm-def67890');
  });

  it('entryKeyOf — متنِ کلیدشکل lib-… به‌عنوان کلید پذیرفته می‌شود؛ عنوان انسانی نه', () => {
    expect(entryKeyOf({ text: 'lib-att-1234abcd' })).toBe('lib-att-1234abcd'); // کلید خام در متن
    expect(entryKeyOf({ text: 'بازی توجه پایدار' })).toBe(''); // اسنپ‌شات عنوان — کلید نیست
    expect(entryKeyOf('lib-adhd-99aa11bb')).toBe('lib-adhd-99aa11bb'); // سطر رشته‌ای
    expect(entryKeyOf('متن آزاد')).toBe('');
    expect(entryKeyOf(null)).toBe('');
  });

  it('isRawEntryKeyText — فقط متنِ کلید خام lib-… برای join علامت می‌خورد', () => {
    expect(isRawEntryKeyText(' lib-exec-abc12345 ')).toBe(true);
    expect(isRawEntryKeyText('بازی توجه پایدار')).toBe(false);
    expect(isRawEntryKeyText('')).toBe(false);
  });

  it('resolveEntryTitles — با کش ماژول: کلید→عنوان؛ غایب در کش → null (مدخل یافت نشد)', () => {
    const cache = new Map([['lib-exec-abc12345', 'بازی توجه پایدار']]);
    const rows = [{ entryKey: 'lib-exec-abc12345' }, { text: 'lib-wm-def67890' }];
    const titles = resolveEntryTitles(rows, cache);
    expect(titles.get('lib-exec-abc12345')).toBe('بازی توجه پایدار');
    expect(titles.get('lib-wm-def67890')).toBe(null); // ۴۰۴/ناموجود → «مدخل یافت نشد» در رندر
    expect(titles.size).toBe(2);
  });

  it('resolveEntryTitles — cacheMap null (نمایه نیامده): همهٔ مقادیر null (رندر: کلید کوتاه‌شده)', () => {
    const titles = resolveEntryTitles([{ entryKey: 'lib-att-1234abcd' }], null);
    expect(titles.get('lib-att-1234abcd')).toBe(null);
    expect(resolveEntryTitles('نه آرایه است نه سطر', new Map()).size).toBe(0); // ورودی ناخوانا → Map خالی
  });

  it('resolveEntryTitles — سطرهای تکراری یک کلید، یک سطر در Map می‌شوند (dedup)', () => {
    const cache = new Map([['lib-exec-abc12345', 'بازی توجه']]);
    const titles = resolveEntryTitles(
      [{ entryKey: 'lib-exec-abc12345' }, { text: 'lib-exec-abc12345' }, { entry_key: 'lib-exec-abc12345' }],
      cache
    );
    expect(titles.size).toBe(1);
    expect(titles.get('lib-exec-abc12345')).toBe('بازی توجه');
  });

  it('shortEntryKey — کلید بلند کوتاه می‌شود؛ کلید کوتاه دست‌نخورده می‌ماند', () => {
    expect(shortEntryKey('lib-executional-attention-abc12345')).toContain('…');
    expect(shortEntryKey('lib-wm-def67890')).toBe('lib-wm-def67890');
    expect(shortEntryKey('lib-')).toBe('lib-'); // فرم ناقص — بدون پرش
  });
});
