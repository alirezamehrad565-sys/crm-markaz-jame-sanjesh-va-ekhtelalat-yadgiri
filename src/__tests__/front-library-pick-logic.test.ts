/**
 * آزمون منطق خالص پیکر مدخل کتابخانهٔ مداخلات — مرحلهٔ ۳ مسیر محصول (مهارت ← فعالیت ← اجرای جلسه)
 * رفتاری و بدون سنجاق رشتهٔ نمایش (سنجاق ratchet: شمار expectهای متنِ سورس ≤ ۲۰ نسخهٔ قبل — اکنون ۱۵).
 * قراردادهای پوشش‌داده‌شده: شکل سادهٔ pickRowMeta ({title, key, targetKey} — بدون بج نسخه/کهنگی و شمار ارجاع)،
 * شکل addCard ویرایشگر کارت جلسه (entryCardPayload — camelCase entryKey که collect() به entry_key سیم سرور می‌برد)،
 * و مقصد واحد entryTargetHash (همیشه نمای کتابخانه). رندر (مودال پیکر/ریدر) خارج از دامنهٔ این تست است.
 */
import { describe, it, expect } from 'vitest';
// @ts-ignore — ماژول وانیل فرانت خارج از tsconfig است
import { pickRowMeta, entryCardPayload, entryTargetHash, openSessionExecution } from '../../public/assets/js/library-pick.js';

describe('منطق خالص پیکر مدخل کتابخانه (library-pick.js — رفتاری)', () => {
  it('pickRowMeta — قرارداد سه‌فیلدی {title, key, targetKey}: فیلدهای رندر (نسخه/بج کهنگی/شمار ارجاع) دیگر برنمی‌گردند؛ با هر دو شکل رکورد', () => {
    // شکل آیتم پیشنهادگر + رکورد کامل فهرست — فیلدهای اضافه نادیده گرفته می‌شوند
    expect(pickRowMeta({
      key: 'lib-exec-abc12345', title: 'بازی توجه', targetKey: 'exec_attention',
      version: 3, publishedVersion: 2, referencesCount: 4, ageDays: 200, stale: true, references: [{}, {}, {}]
    })).toEqual({ title: 'بازی توجه', key: 'lib-exec-abc12345', targetKey: 'exec_attention' });
    expect(pickRowMeta({ key: 'lib-fam-x', title: 'آموزش خانواده', publishedAt: new Date().toISOString() }))
      .toEqual({ title: 'آموزش خانواده', key: 'lib-fam-x', targetKey: null });
  });

  it('pickRowMeta — ورودی تهی یا شکل ناقص: بدون استثنا با مقادیر بی‌طرف', () => {
    expect(pickRowMeta(null)).toEqual({ title: '', key: null, targetKey: null });
    expect(pickRowMeta(undefined)).toEqual({ title: '', key: null, targetKey: null });
    expect(pickRowMeta({})).toEqual({ title: '', key: null, targetKey: null });
  });

  it('pickRowMeta — عنوان همیشه رشته است (غیر رشته‌ای → String؛ غایب/تهی → خالی)', () => {
    expect(pickRowMeta({ title: 42 }).title).toBe('42');
    expect(pickRowMeta({ title: null, key: 'lib-fam-x' }).title).toBe('');
  });

  it('entryCardPayload — شکل addCard ویرایشگر کارت: type instruction، متن = عنوان مدخل، پیوند camelCase', () => {
    expect(entryCardPayload({ key: 'lib-exec-abc12345', title: 'بازی توجه پایدار' }))
      .toEqual({ type: 'instruction', text: 'بازی توجه پایدار', linkId: null, entryKey: 'lib-exec-abc12345' });
    // ورودی تهی هم امن است — collect() متن خالی را فیلتر می‌کند و پیوند null یعنی بدون پیوند کتابخانه
    expect(entryCardPayload(null)).toEqual({ type: 'instruction', text: '', linkId: null, entryKey: null });
    expect(entryCardPayload(undefined)).toEqual({ type: 'instruction', text: '', linkId: null, entryKey: null });
  });

  it('entryTargetHash — مقصد واحد: همیشه نمای کتابخانه، مستقل از کلید هدف (فیلتر ?target حذف شد)', () => {
    expect(entryTargetHash('exec_attention')).toBe('#/library');
    expect(entryTargetHash('a b')).toBe('#/library');
    expect(entryTargetHash('')).toBe('#/library');
    expect(entryTargetHash(null)).toBe('#/library');
    expect(entryTargetHash()).toBe('#/library');
  });

  it('openSessionExecution — سیم «اجرای جلسه» در ماژول صادر می‌شود (ناوبری و پیکر داخل تابع است — DOM خارج از دامنهٔ این آزمون)', () => {
    expect(typeof openSessionExecution).toBe('function');
  });
});
