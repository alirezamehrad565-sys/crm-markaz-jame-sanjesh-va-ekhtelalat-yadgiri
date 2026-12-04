import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
// @ts-ignore
import { sessionItemLabel, sessionItemText } from '../../public/assets/js/views/treatment-plans.js';

const ROOT = join(__dirname, '../..');
const read = (p: string) => readFileSync(join(ROOT, p), 'utf8');

describe('موج ۲ / D4 — ریشه‌یابی کرش searchInput در case-event-types (P1-1)', () => {
  const view = read('public/assets/js/views/case-event-types.js');

  it('نودی جست‌وجو پیش از فراخوانی buildLibraryFilters ساخته و به فیلتر کتابخانه وصل می‌شود', () => {
    expect(view).toMatch(
      /const searchInput = el\('input'[\s\S]*?searchInput\.addEventListener\('input'[\s\S]*?const libraryFilters = buildLibraryFilters\(\);[\s\S]*?\{ node: searchInput \}/
    );
  });

  it('ورودی جست‌وجو به state.q2 و بازرسم فهرست کتابخانه وصل است — با debounce', () => {
    expect(view).toMatch(/state\.q2 = searchInput\.value\.trim\(\);[\s\S]*?paintTypeZone\(\);/);
    expect(view).toContain('searchDebounce = setTimeout(');
  });
});

describe('موج ۲ / D4 — مقصد گیت «از دست رفتن احراز» مسیر واقعی است (P1-2)', () => {
  const app = read('public/assets/js/app.js');

  it('مسیر #/login ثبت شده؛ فرم ورود اصلی را رندر می‌کند و کاربرِ واردشده را به داشبورد برمی‌گرداند', () => {
    expect(app).toMatch(
      /register\('#\/login', \{ title: 'ورود به سامانه'[\s\S]*?if \(session\.user\) \{ location\.hash = '#\/dashboard'; return; \}[\s\S]*?renderLoginPage\(/
    );
  });

  it('خروج از #/login شل را دوباره نشان می‌دهد (showApp)', () => {
    expect(app).toMatch(/register\('#\/login'[\s\S]*?if \(!location\.hash\.startsWith\('#\/login'\)\) showApp\(\);/);
  });
});

describe('موج ۲ / D4 — خروج تک‌مرحله‌ای (P2-1)', () => {
  const app = read('public/assets/js/app.js');

  it('کلیک chip کاربر مستقیم logout() صدا می‌زند — بدون confirmModal دوم', () => {
    const chipIdx = app.indexOf("document.getElementById('user-chip').addEventListener");
    expect(chipIdx).toBeGreaterThan(-1);
    const chipSrc = app.slice(chipIdx);
    expect(chipSrc).toMatch(/logout\(\);/);
    expect(chipSrc.slice(0, chipSrc.indexOf('logout();'))).not.toContain('confirmModal');
  });

  it('تنها تأیید خروج، همان پیام کامل داخل logout() است', () => {
    const logoutIdx = app.indexOf('async function logout()');
    const logoutSrc = app.slice(logoutIdx, app.indexOf('function managerOnly'));
    expect(logoutSrc).toContain("title: 'خروج از حساب'");
    expect(logoutSrc.match(/confirmModal\(/g)?.length).toBe(1);
  });
});

describe('موج ۲ / D4 — گیت وب پنل سلامت بن‌بست نیست (P2-2)', () => {
  const app = read('public/assets/js/app.js');

  it('desktopOnly روی وب راهنمای فارسی + اکشن «رفتن به تنظیمات» دارد', () => {
    expect(app).toMatch(/actionLabel: 'رفتن به تنظیمات',[\s\S]*?onAction: \(\) => \{ location\.hash = '#\/settings'; \}/);
  });
});

describe('موج ۲ / D4 — برچسب فارسی آیتم‌های جلسهٔ طرح درمان (P3 — رفتاری)', () => {
  it('نوع شناخته‌شده → برچسب خودش؛ کلید رویداد → عنوان فارسی ابزار؛ کلید ناشناخته → برچسب عمومی', () => {
    expect(sessionItemLabel({ type: 'probe' })).toBe('پراپ جلسه‌ای');
    expect(sessionItemLabel({ type: 'ce-probe-read-v1' })).toBe('آزمون کوتاه روان‌خوانی');
    expect(sessionItemLabel({ type: 'ce-sld-read-v1' })).toBe('چک‌لیست مهارت خواندن');
    expect(sessionItemLabel({ type: 'ce-unknown-key-v9' })).toBe('رویداد (فرم/پرسش‌نامه)');
    expect(sessionItemLabel({ type: undefined })).toBe('');
  });

  it('متن آیتم: کلید فنی ابزار با عنوان فارسی جایگزین می‌شود — سایر متن دست‌نخورده', () => {
    const out = sessionItemText({ type: 'probe', text: 'اجرای ce-probe-read-v1 — ثبت WCPM و دقت به‌عنوان مبنا.' });
    expect(out).toContain('اجرای آزمون کوتاه روان‌خوانی — ثبت WCPM');
    expect(out).not.toContain('ce-probe-read-v1');
    expect(sessionItemText({ type: 'event', text: 'مرور نتیجهٔ ce-sld-read-v1 و چک‌لیست معلم' })).toBe(
      'مرور نتیجهٔ چک‌لیست مهارت خواندن و چک‌لیست معلم'
    );
    expect(sessionItemText({ type: 'exercise', text: 'تمرین آگاهی واجی' })).toBe('تمرین آگاهی واجی');
    expect(sessionItemText({ type: 'exercise', text: null })).toBe('');
  });
});

describe('موج ۲ / D4 — پولیش ارقام فارسی داشبورد (P3)', () => {
  it('شمارهٔ مایگریشن با fa() فارسی شده — ۰۰۸۲ نه 0082', () => {
    const dash = read('public/assets/js/views/dashboard.js');
    expect(dash).toMatch(/وعدهٔ مایگریشن \$\{fa\('0082'\)\}/);
  });
});
