import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(__dirname, '../..');
const read = (p: string) => readFileSync(join(ROOT, p), 'utf8');

describe('مودال/لمس/امنیت — ۱.۲۷.۷۵', () => {
  const ui = read('public/assets/js/ui.js');
  const css = read('public/assets/css/components.css');
  const page = read('src/domain/games/page.ts');
  const cspSrc = read('src/core/shared/csp.ts');

  it('① فوکوس اولیهٔ مودال از همان صافی تلهٔ فوکوس می‌گذرد', () => {
    expect(ui).toContain(".map((sel) => focusablesOf().find((n) => n.matches(sel)))");
    expect(ui).not.toContain("modal.querySelector('input, select, textarea, button.btn--primary')");
  });

  it('② قاعدهٔ tag-chip__x با specificity زنده است + hit-area شفاف', () => {
    expect(css).toMatch(/\.tag-chip\s+\.tag-chip__x\s*\{[^}]*width:\s*22px[^}]*height:\s*22px/);
    expect(css).toMatch(/\.tag-chip\s+\.tag-chip__x::after\s*\{[^}]*inset:\s*-10px/);
  });

  it('③ کف لمسی ۴۲px روی coarse + hit-area کنترل‌های درون‌خطی', () => {
    expect(css).toMatch(/\.row-menu__btn\s*\{[^}]*width:\s*42px[^}]*height:\s*42px/);
    expect(css).toMatch(/\.call-badge\s*\{[^}]*width:\s*42px[^}]*height:\s*42px/);
    expect(css).toMatch(/\.row-menu__item\s*\{[^}]*min-height:\s*42px/);
    expect(css).toMatch(/\.att-seg__btn\s*\{[^}]*min-height:\s*42px[^}]*min-width:\s*44px/);
    expect(css).toMatch(/\.tag-del::after\s*\{[^}]*inset:\s*-9px/);
    expect(css).toMatch(/\.combo__clear::after\s*\{[^}]*inset:\s*-8px/);
    expect(css).toMatch(/\.toast__close::after\s*\{[^}]*inset:\s*-6px/);
  });

  it('④ embed توکن صفحهٔ بازی: بلاک دادهٔ JSON + بوت بیرونی — بدون unsafe-inline (ADR-004، ۱.۲۷.۸۲)', () => {
    expect(page).toContain('<script type="application/json" id="page-boot">${safeJsonEmbed(token)}</script>');
    expect(page).not.toMatch(/<script>\s*\(function/);
    expect(page).not.toContain('JSON.stringify(token)');
    expect(cspSrc).toContain('export function safeJsonEmbed');
    const boot = read('public/assets/play/page-boot.js');
    expect(boot).toContain("getElementById('page-boot')");
    expect(boot).toContain('JSON.parse');
    expect(boot).not.toMatch(/TOKEN\s*=\s*['"]/);
  });
});
