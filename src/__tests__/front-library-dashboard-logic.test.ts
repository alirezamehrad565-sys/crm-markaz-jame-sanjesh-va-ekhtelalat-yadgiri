/**
 * آزمون منطق خالص کارت داشبورد «کتابخانهٔ مداخلات» + بج منو — P1
 * خالص‌های views/dashboard.js (ماژول eager بوت؛ export فقط برای تست و مصرف app.js/کارت):
 * ① libraryCardStats — فقط شمار کل مدخل‌ها (همهٔ مدخل‌ها یک‌جا منتشرشده و برای همهٔ همکاران بازند؛ بدون تفکیک وضعیت)
 * ② menuBadgeCount — خالص قدیمیِ گردش وضعیت‌دار؛ دیگر به بج منو گره نیست (بج شمار کل را می‌گیرد) و فقط قرارداد خالصش پین می‌ماند
 * الگوی front-intervention-library-logic.test.ts (import از فایل فرانت با @ts-ignore).
 */
import { describe, it, expect } from 'vitest';
// @ts-ignore — ماژول وانیل فرانت خارج از tsconfig است
import { libraryCardStats, menuBadgeCount } from '../../public/assets/js/views/dashboard.js';

const row = (over = {}) => ({
  id: 'e1',
  key: 'lib-x-1a2b3c4d',
  title: 'مداخلهٔ نمونه',
  status: 'published',
  createdBy: 'staff-a',
  updatedAt: '2026-11-01T09:00:00Z',
  ...over
});

const boss = { staffId: 'staff-m', role: 'manager' };
const author = { staffId: 'staff-a', role: 'therapist' };

describe('کارت داشبورد + بج منوی کتابخانهٔ مداخلات (dashboard.js — خالص‌های P1)', () => {
  it('libraryCardStats — فقط شمار کل مدخل‌ها؛ وضعیت ردیف‌ها بی‌اثر است (همه منتشرشده و بازند)', () => {
    const stats = libraryCardStats([
      row({ id: '1', status: 'published' }),
      row({ id: '2', status: 'published' }),
      row({ id: '3', status: 'published', updatedAt: '2020-01-01T00:00:00Z' }), // کهنگی هم دیگر شمرده نمی‌شود
      row({ id: '4', status: 'نامعتبر' }),
      row({ id: '5' })
    ]);
    expect(stats).toEqual({ total: 5 });
  });

  it('libraryCardStats — ورودی تهی/نامعتبر → شمار صفر (کارت می‌تواند با صفر رندر شود)', () => {
    expect(libraryCardStats([])).toEqual({ total: 0 });
    expect(libraryCardStats(null)).toEqual({ total: 0 });
    expect(libraryCardStats('نامعتبر')).toEqual({ total: 0 });
    expect(libraryCardStats(undefined)).toEqual({ total: 0 });
  });

  it('menuBadgeCount — خالص قدیمی (پین قرارداد): مدیر → در انتظار داوری؛ درمانگر → پیش‌نویسِ خودش', () => {
    const rows = [
      row({ id: '1', status: 'in_review' }),
      row({ id: '2', status: 'in_review' }),
      row({ id: '3', status: 'draft', createdBy: 'staff-a' })
    ];
    expect(menuBadgeCount(rows, boss)).toBe(2);
    expect(menuBadgeCount(rows, author)).toBe(1);
    expect(menuBadgeCount([], boss)).toBeNull();
    expect(menuBadgeCount(rows, null)).toBeNull();
    expect(menuBadgeCount([{ id: '1', status: 'published' }], author)).toBe(0);
  });
});
