/**
 * آزمون منطق خالص کارت داشبورد «کتابخانهٔ مداخلات» + بج منو — P1
 * خالص‌های views/dashboard.js (ماژول eager بوت؛ export فقط برای تست و مصرف app.js/کارت):
 * ① libraryCardStats — شمارش به تفکیک وضعیت + کهنه با آستانهٔ ۱۸۰ روز هم‌قرارداد سرور
 * ② menuBadgeCount — مدیر → در انتظار داوری؛ درمانگر → پیش‌نویس خودش؛ ورودی تهی → null
 * الگوی front-intervention-library-logic.test.ts (import از فایل فرانت با @ts-ignore).
 */
import { describe, it, expect } from 'vitest';
// @ts-ignore — ماژول وانیل فرانت خارج از tsconfig است
import { libraryCardStats, menuBadgeCount, LIBRARY_STALE_AFTER_DAYS } from '../../public/assets/js/views/dashboard.js';
// @ts-ignore — ماژول وانیل فرانت خارج از tsconfig است
import { addDaysYmd } from '../../public/assets/js/format.js';
// قرارداد آستانهٔ کهنگی — هم‌قرارداد ثابت سرور (types.ts؛ فقط type-import دارد و در تست سبک است)
import { LIBRARY_STALE_AFTER_DAYS as SERVER_STALE_DAYS } from '../domain/intervention-library/types';

const TODAY = '2026-11-30';

const row = (over = {}) => ({
  id: 'e1',
  key: 'lib-x-1a2b3c4d',
  title: 'مداخلهٔ نمونه',
  status: 'draft',
  createdBy: 'staff-a',
  updatedAt: '2026-11-01T09:00:00Z',
  ...over
});

const boss = { staffId: 'staff-m', role: 'manager' };
const author = { staffId: 'staff-a', role: 'therapist' };
const peer = { staffId: 'staff-b', role: 'therapist' };

describe('کارت داشبورد + بج منوی کتابخانهٔ مداخلات (dashboard.js — خالص‌های P1)', () => {
  it('آستانهٔ کهنگی هم‌قرارداد LIBRARY_STALE_AFTER_DAYS سرور است (۱۸۰ روز)', () => {
    expect(LIBRARY_STALE_AFTER_DAYS).toBe(SERVER_STALE_DAYS);
    expect(LIBRARY_STALE_AFTER_DAYS).toBe(180);
  });

  it('libraryCardStats — شمارش به تفکیک وضعیت از status ردیف‌ها؛ ردیف ناساز/تهی نادیده', () => {
    const stats = libraryCardStats([
      row({ id: '1', status: 'published' }),
      row({ id: '2', status: 'published' }),
      row({ id: '3', status: 'draft' }),
      row({ id: '4', status: 'in_review' }),
      row({ id: '5', status: 'archived' }),
      row({ id: '6', status: 'نامعتبر' }),
      null
    ], TODAY);
    expect(stats).toEqual({ total: 7, published: 2, draft: 1, inReview: 1, archived: 1, stale: 0 });
  });

  it('libraryCardStats — کهنه: مرز دقیقاً ۱۸۰ روز به‌روز است، ۱۸۱ کهنه (سرسختی سرور: ageDays > 180)', () => {
    const cut = addDaysYmd(TODAY, -LIBRARY_STALE_AFTER_DAYS);
    expect(libraryCardStats([row({ status: 'published', updatedAt: `${cut}T09:00:00Z` })], TODAY).stale).toBe(0);
    expect(libraryCardStats([row({ status: 'published', updatedAt: `${addDaysYmd(cut, -1)}T09:00:00Z` })], TODAY).stale).toBe(1);
    // تاریخ ناقص/نامعتبر کهنه نمی‌کند — هم‌رفتار freshnessBadgeOf نما
    expect(libraryCardStats([row({ status: 'published', updatedAt: 'نامعتبر' }), row({ status: 'published', updatedAt: null })], TODAY).stale).toBe(0);
    // فقط منتشرشده کهنه می‌شود — پیش‌نویس کهنهٔ سال‌ها پیش بج کهنگی نمی‌گیرد
    expect(libraryCardStats([row({ status: 'draft', updatedAt: '2020-01-01T00:00:00Z' })], TODAY)).toMatchObject({ stale: 0, draft: 1 });
  });

  it('libraryCardStats — ورودی تهی/نامعتبر → شمارش صفر (کارت می‌تواند با صفرها رندر شود)', () => {
    const empty = { total: 0, published: 0, draft: 0, inReview: 0, archived: 0, stale: 0 };
    expect(libraryCardStats([], TODAY)).toEqual(empty);
    expect(libraryCardStats(null)).toEqual(empty);
    expect(libraryCardStats('نامعتبر')).toEqual(empty);
  });

  it('menuBadgeCount — مدیر: شمار مدخل در انتظار داوری (in_review)', () => {
    const rows = [
      row({ id: '1', status: 'in_review' }),
      row({ id: '2', status: 'in_review' }),
      row({ id: '3', status: 'draft' }),
      row({ id: '4', status: 'published' })
    ];
    expect(menuBadgeCount(rows, boss)).toBe(2);
  });

  it('menuBadgeCount — درمانگر: فقط پیش‌نویسِ خودش؛ پیش‌نویس همکار و در-داوری/منتشرشده حساب نمی‌شود', () => {
    const rows = [
      row({ id: '1', status: 'draft', createdBy: 'staff-a' }),
      row({ id: '2', status: 'draft', createdBy: 'staff-b' }),
      row({ id: '3', status: 'in_review', createdBy: 'staff-a' }),
      row({ id: '4', status: 'published', createdBy: 'staff-a' })
    ];
    expect(menuBadgeCount(rows, author)).toBe(1);
    expect(menuBadgeCount(rows, peer)).toBe(1);
  });

  it('menuBadgeCount — ورودی تهی → null؛ نقش بیرون گیت/بی‌کاربر → null؛ صفر → ۰ (فراخوان بج نمی‌سازد)', () => {
    expect(menuBadgeCount([], boss)).toBeNull();
    expect(menuBadgeCount(null, boss)).toBeNull();
    expect(menuBadgeCount([row({ id: '1', status: 'published' })], { staffId: 'staff-s', role: 'secretary' })).toBeNull();
    expect(menuBadgeCount([row({ id: '1', status: 'in_review' })], null)).toBeNull();
    expect(menuBadgeCount([row({ id: '1', status: 'published' })], author)).toBe(0);
  });
});
