import { describe, it, expect } from 'vitest';
import { faNormalize, sanitizeFaQuery, likePattern, faHaystackExpr, toLatinDigits } from '../fa-search';

describe('faNormalize', () => {
  it('ی/ک عربی → فارسی', () => {
    expect(faNormalize('علي')).toBe('علی');
    expect(faNormalize('رضايي')).toBe('رضایی');
    expect(faNormalize('محمدي')).toBe('محمدی');
    expect(faNormalize('كبري')).toBe('کبری');
  });

  it('همزه‌ها و ة → او/ه', () => {
    expect(faNormalize('أحمد')).toBe('احمد');
    expect(faNormalize('إبراهيم')).toBe('ابراهیم');
    expect(faNormalize('آمنه')).toBe('امنه');
    expect(faNormalize('فاطمة')).toBe('فاطمه');
  });

  it('همزهٔ پیش‌ساخته U+06C0 → ه و خروجی هرگز U+06C0 ندارد', () => {
    expect(faNormalize('\u06a9\u0627\u0641\u06c0')).toBe('کافه');
    expect(faNormalize('\u06c0')).toBe('ه');
    expect(faNormalize('\u0647\u06c0')).not.toContain('\u06c0');
    expect(faNormalize('كاف\u06c0')).toBe('کافه');
  });

  it('جست‌وجوی «ه» و «هٔ» (دو شکل همزه) یکسان نرمال می‌شود', () => {
    expect(faNormalize('\u0647\u0654')).toBe(faNormalize('\u06c0'));
    expect(faNormalize('\u06a9\u0627\u0641\u0647\u0654')).toBe(faNormalize('\u06a9\u0627\u0641\u06c0'));
    expect(sanitizeFaQuery('\u06a9\u0627\u0641\u06c0')).toBe('کافه');
  });

  it('نیم‌فاصله حذف می‌شود و فاصله‌ها فشرده می‌شوند', () => {
    expect(faNormalize('می‌رنا')).toBe('میرنا');
    expect(faNormalize('علی    رضایی')).toBe('علی رضایی');
  });

  it('اعراب/شدّه از سؤال حذف می‌شود', () => {
    expect(faNormalize('عَلي')).toBe('علی');
    expect(faNormalize('رضّایی')).toBe('رضایی');
    expect(faNormalize('مُحًممَد')).toBe('محممد');
  });

  it('ارقام فارسی/عربی → لاتین', () => {
    expect(faNormalize('۴۵۶')).toBe('456');
    expect(toLatinDigits('٤٥٦')).toBe('456');
  });

  it('undefined/null امن است', () => {
    expect(faNormalize(undefined as unknown as string)).toBe('');
  });
});

describe('sanitizeFaQuery', () => {
  it('wildcard های LIKE بی‌اثر می‌شوند', () => {
    expect(sanitizeFaQuery('علی%')).toBe('علی');
    expect(sanitizeFaQuery('ا_ا')).toBe('ا ا');
  });

  it('نرمال فارسی + فشردن فاصله', () => {
    expect(sanitizeFaQuery('  عَلي   رضايي  ')).toBe('علی رضایی');
  });
});

describe('likePattern / faHaystackExpr', () => {
  it('الگوی LIKE محصور است', () => {
    expect(likePattern('علی')).toBe('%علی%');
  });

  it('زنجیره REPLACE همه قواعد را روی ستون اعمال می‌کند و NULL-امن است', () => {
    const expr = faHaystackExpr('s.first_name');
    expect(expr.slice(0, 2)).toBe('RE');
    expect(expr).toContain("'\u064B'");
    expect(expr).toContain("'ي'");
    expect(expr).toContain("'ى'");
    expect(expr).toContain("'ك'");
    expect(expr).toContain("'أ'");
    expect(expr).toContain("'إ'");
    expect(expr).toContain("'آ'");
    expect(expr).toContain("'ة'");
    expect(expr).toContain("'\u06C0', 'ه'");
    expect(expr).toContain('\u200c');
    expect(expr).toContain("'۰', '0'");
    expect(expr).toContain("'۴', '4'");
    expect(expr).toContain("'٩', '9'");
    expect(expr).toContain("'٤', '4'");
  });
});
