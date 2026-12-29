import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(__dirname, '../..');
const read = (p: string) => readFileSync(join(ROOT, p), 'utf8');

describe('گیت B1 — صفحه ورود ۱.۲۷.۷۷', () => {
  const views = read('public/assets/css/views.css');
  const login = read('public/assets/js/login.js');
  const base = read('public/assets/css/base.css');

  it('① پدینگ کارت ورود با توکن‌های فاصله است', () => {
    expect(views).toContain('padding: var(--sp-8) var(--sp-6) var(--sp-6);');
    expect(views).not.toContain('28px 26px');
  });

  it('② شعاع‌های ورود توکن‌اند (لوگو radius-lg؛ دکمهٔ ورود بدون pill و بدون گرادیان — دور دوم no-slop-ui)', () => {
    expect(views).toContain('width: 80px; height: 80px; border-radius: var(--radius-lg);');
    expect(views).not.toContain('border-radius: var(--radius-full);\n  background: var(--grad-primary');
    expect(views).not.toContain('border-radius: 999px;\n  background: var(--grad-primary');
  });

  it('③ لایه ورود و دکمه تم روی مقیاس z معنایی‌اند', () => {
    expect(views).toContain('position: fixed; inset: 0; z-index: var(--z-popover);');
    expect(views).toMatch(/\.login__theme \{[^}]*z-index: var\(--z-row-menu\)/);
    expect(base).toContain('--z-popover: 80; --z-row-menu: 90;');
  });

  it('④ خطای ورود برای اسکرین‌ریدر اعلام می‌شود', () => {
    expect(login).toContain("role: 'alert'");
  });
});
