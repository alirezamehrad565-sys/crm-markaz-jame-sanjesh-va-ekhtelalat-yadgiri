import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(__dirname, '../..');
const read = (p: string) => readFileSync(join(ROOT, p), 'utf8');

describe('گیت ui-005 — اعلام وضعیت به فناوری یاری‌رسان (۱.۲۷.۸۳)', () => {
  const app = read('public/assets/js/app.js');
  const panel = read('public/assets/js/views/health-panel.js');
  const outbox = read('public/assets/js/views/outbox.js');
  const cloud = read('public/assets/js/views/cloud-setup.js');

  it('pill سربرگ: role=status + aria-live=polite — تغییر وضعیت اعلام می‌شود', () => {
    expect(app).toContain("pill.setAttribute('role', 'status')");
    expect(app).toContain("pill.setAttribute('aria-live', 'polite')");
  });

  it('کارت «سرور محلی» پنل سلامت: منطقه زنده اعلام وضعیت', () => {
    expect(panel).toContain("body.setAttribute('role', 'status')");
    expect(panel).toContain("body.setAttribute('aria-live', 'polite')");
  });

  it('صندوق خروجی: aria-busy در بارگذاری', () => {
    expect(outbox).toContain("outlet.setAttribute('aria-busy', 'true')");
  });

  it('ویزارد ابری: خط نتیجه عملیات role=status دارد', () => {
    expect(cloud).toContain("role: 'status'");
    expect(cloud).toContain("'aria-live': 'polite'");
  });

  it('الگوی مرجع reports.js دست‌نخورده مانده است', () => {
    const reports = read('public/assets/js/views/reports.js');
    expect(reports).toContain("content.setAttribute('aria-busy', 'true')");
  });
});

describe('a11y — بازگشت فوکوس بعد از انتخاب تاریخ در jalali-picker', () => {
  const picker = read('public/assets/js/jalali-picker.js');

  it('باز کردن تقویم: عنصر فعال در لحظه باز شدن ذخیره می‌شود', () => {
    expect(picker).toContain('popOpener = document.activeElement;');
  });

  it('بسته شدن تقویم: فوکوس به عنصر بازکننده برمی‌گردد (الگوی modal در ui.js)', () => {
    expect(picker).toContain('if (popOpener && popOpener.isConnected) popOpener.focus();');
  });

  it('بستن با Escape دیگر فوکوس را به کادر متن قفل نمی‌کند', () => {
    expect(picker).not.toContain('field.focus()');
  });
});
