import { describe, it, expect, beforeAll } from 'vitest';

const PLAYER_SPEC = ['../../public/assets/js/game-player.js'].join('');

type AnyModule = Record<string, any>;

let P: AnyModule;

beforeAll(async () => {
  P = await import(PLAYER_SPEC);
});

describe('پخش‌کنندهٔ درون‌اپی تمرین‌ها (game-player.js) — توابع خالص در Node', () => {
  it('ایمپورت ماژول در Node بدون DOM خطا نمی‌دهد؛ توابع مرورگری با نگهبان محفوظ می‌مانند', () => {
    expect(typeof P.formatClock).toBe('function');
    expect(typeof P.arcadePlayerSrc).toBe('function');
    expect(typeof P.sdPlayerSrc).toBe('function');
    /* شاخهٔ document هرگز اجرا نشده — openGamePlayer نگهبان مرورگری پرتاب می‌کند
       و closeGamePlayer وقتی پخش‌کننده‌ای باز نیست بی‌اثر است */
    expect(() => P.openGamePlayer({ title: 'تمرین آزمایشی', src: '/arcade/alertness-fa/?embed=1&theme=dark' }))
      .toThrow('پخش‌کنندهٔ تمرین فقط در مرورگر در دسترس است');
    expect(() => P.closeGamePlayer()).not.toThrow();
  });

  it('formatClock: ساعت فارسی mm:ss با کف‌گردی و مهار ورودی نامعتبر به صفر', () => {
    expect(P.formatClock(0)).toBe('۰۰:۰۰');
    expect(P.formatClock(65)).toBe('۰۱:۰۵');
    expect(P.formatClock(3600)).toBe('۶۰:۰۰');
    /* Number.isFinite روی null/undefined/negative خطا نمی‌پرد — Math.max(0, floor) همه را صفر می‌کند */
    expect(P.formatClock(null)).toBe('۰۰:۰۰');
    expect(P.formatClock(undefined)).toBe('۰۰:۰۰');
    expect(P.formatClock(-5)).toBe('۰۰:۰۰');
    expect(P.formatClock(65.9)).toBe('۰۱:۰۵');
  });

  it('arcadePlayerSrc: قالب جاسازی‌شوندهٔ استاندارد با تم تیره و نگهبان اسلاگ ASCII/خط‌تیره', () => {
    expect(P.arcadePlayerSrc('alertness-fa')).toBe('/arcade/alertness-fa/?embed=1&theme=dark');
    expect(() => P.arcadePlayerSrc('bad slug!')).toThrow('اسلاگ نامعتبر');
    expect(() => P.arcadePlayerSrc('../x')).toThrow('اسلاگ نامعتبر');
    expect(() => P.arcadePlayerSrc('')).toThrow('اسلاگ نامعتبر');
    expect(() => P.arcadePlayerSrc(null)).toThrow('اسلاگ نامعتبر');
  });

  it('sdPlayerSrc: مسیر پل استاندارد /arcade/sd-<id>-fa و نگهبان شناسهٔ لاتین', () => {
    expect(P.sdPlayerSrc('glance')).toBe('/arcade/sd-glance-fa/?embed=1&theme=dark');
    expect(() => P.sdPlayerSrc('bad id!')).toThrow('شناسهٔ تمرین نامعتبر');
    expect(() => P.sdPlayerSrc('')).toThrow('شناسهٔ تمرین نامعتبر');
    expect(() => P.sdPlayerSrc('../x')).toThrow('شناسهٔ تمرین نامعتبر');
    expect(() => P.sdPlayerSrc(42)).toThrow('شناسهٔ تمرین نامعتبر');
  });
});
