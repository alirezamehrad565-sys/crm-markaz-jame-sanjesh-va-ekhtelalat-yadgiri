/**
 * آزمون منطق خالص پیکر مدخل کتابخانهٔ مداخلات — P0 «حلقهٔ بالینی» طرح ارتقای کتابخانه
 * قراردادهای پوشش‌داده‌شده: بج کهنگی شش‌ماهه (LIBRARY_STALE_AFTER_DAYS = ۱۸۰ — هم‌قرارداد سرور و freshnessBadgeOf نما)،
 * شکل addCard ویرایشگر کارت جلسه (camelCase entryKey — collect() آن را به entry_key سیم سرور می‌برد)،
 * و شکل واحد لینک «#/library?target=<key>». رندر (مودال پیکر/ریدر) خارج از دامنهٔ این تست است — الگوی front-intervention-library-logic.test.ts.
 */
import { describe, it, expect } from 'vitest';
// @ts-ignore — ماژول وانیل فرانت خارج از tsconfig است
import { LIBRARY_STALE_AFTER_DAYS, pickRowMeta, entryCardPayload, entryTargetHash } from '../../public/assets/js/library-pick.js';

const daysAgoIso = (n: number): string => new Date(Date.now() - n * 86400000).toISOString();

describe('منطق خالص پیکر مدخل کتابخانه (library-pick.js — behavioral)', () => {
  it('آستانهٔ کهنگی هم‌قرارداد LIBRARY_STALE_AFTER_DAYS سرور است', () => {
    expect(LIBRARY_STALE_AFTER_DAYS).toBe(180);
  });

  it('pickRowMeta — آیتم پیشنهادگر (referencesCount/ageDays/stale): نسخهٔ منتشرشده حکم دارد، بج کهنه هشدار است', () => {
    const meta = pickRowMeta({
      key: 'lib-exec-abc12345', title: 'بازی توجه', targetKey: 'exec_attention',
      version: 3, publishedVersion: 2, referencesCount: 4, ageDays: 200, stale: true
    });
    expect(meta.title).toBe('بازی توجه');
    expect(meta.versionLabel).toBe('نسخهٔ v=۲'); // نسخهٔ منتشرشده، نه نسخهٔ جاری
    expect(meta.refsCount).toBe(4);
    expect(meta.badge?.cls).toBe('badge--warning');
    expect(meta.badge?.label).toContain('کهنه');
    expect(meta.key).toBe('lib-exec-abc12345');
    expect(meta.targetKey).toBe('exec_attention');
  });

  it('pickRowMeta — کهنگی از publishedAt هم با فرمول ageDaysOf سرور (floor روز) نتیجه می‌شود', () => {
    const stale = pickRowMeta({ title: 'قدیمی', referencesCount: 0, publishedAt: daysAgoIso(181), stale: null });
    expect(stale.badge?.cls).toBe('badge--warning');
    const fresh = pickRowMeta({ title: 'تازه', referencesCount: 2, publishedAt: daysAgoIso(30), stale: null });
    expect(fresh.badge?.cls).toBe('badge--success');
    expect(fresh.badge?.label).toContain('۳۰'); // ارقام فارسی — هم‌زبان freshnessBadgeOf
  });

  it('pickRowMeta — رکورد فهرست بدون سن انتشار: بج ساختگی نمی‌سازد؛ شمار ارجاع از طول references', () => {
    const meta = pickRowMeta({ key: 'lib-fam-x', title: 'آموزش خانواده', version: 1, publishedVersion: null, references: [{}, {}] });
    expect(meta.refsCount).toBe(2);
    expect(meta.badge).toBeNull(); // دادهٔ کهنگی نیست — بج غایب می‌ماند نه «به‌روز» حدسی
    expect(meta.versionLabel).toBe('نسخهٔ v=۱'); // نبودِ نسخهٔ منتشرشده → نسخهٔ جاری
  });

  it('pickRowMeta — ورودی تهی یا شکل ناقص: بدون استثنا با مقادیر بی‌طرف', () => {
    const meta = pickRowMeta(null);
    expect(meta.title).toBe('');
    expect(meta.refsCount).toBe(0);
    expect(meta.badge).toBeNull();
    expect(meta.versionLabel).toBe('نسخهٔ v=۱');
    expect(pickRowMeta({}).versionLabel).toBe('نسخهٔ v=۱');
    expect(pickRowMeta({}).badge).toBeNull();
  });

  it('entryCardPayload — شکل addCard ویرایشگر کارت: type instruction، متن = عنوان مدخل، پیوند camelCase', () => {
    expect(entryCardPayload({ key: 'lib-exec-abc12345', title: 'بازی توجه پایدار' }))
      .toEqual({ type: 'instruction', text: 'بازی توجه پایدار', linkId: null, entryKey: 'lib-exec-abc12345' });
    // ورودی تهی هم امن است — collect() متن خالی را فیلتر می‌کند و پیوند null یعنی بدون پیوند کتابخانه
    expect(entryCardPayload(null)).toEqual({ type: 'instruction', text: '', linkId: null, entryKey: null });
  });

  it('entryTargetHash — شکل واحد لینک «همهٔ مدخل‌های این هدف» با encode کلید', () => {
    expect(entryTargetHash('exec_attention')).toBe('#/library?target=exec_attention');
    expect(entryTargetHash('a b')).toBe('#/library?target=a%20b');
    expect(entryTargetHash('')).toBe('#/library');
    expect(entryTargetHash(null)).toBe('#/library');
  });
});
