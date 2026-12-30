import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

/* موج ۴ — پین الگوی حالت خالی «متن + کنش» (rودمپ اسلوپ، گیت قضاوتی):
   هر فراخوانی emptyState باید کنش (actionLabel+onAction) یا hint راهنما یا فلگ silent داشته باشد —
   حالتِ خالیِ بی‌متنِ بی‌کنش = اسلوپ. استثنای silent فقط برای حالت‌های کاملاً اطلاعاتی با مهر در سند. */

const ROOT = join(__dirname, '../../public/assets/js');
const walk = (d: string): string[] =>
  readdirSync(d, { withFileTypes: true }).flatMap((e) => {
    const p = join(d, e.name);
    return e.isDirectory() ? walk(p) : (p.endsWith('.js') ? [p] : []);
  });

/** متن کامل فراخوانی با شمارش عمق آکولاد (تا بازگشت به صفر) */
function callBody(src: string, start: number): string {
  let depth = 0, i = start;
  for (; i < src.length; i++) {
    if (src[i] === '{') depth++;
    else if (src[i] === '}') { depth--; if (depth === 0) { i++; break; } }
  }
  return src.slice(start, i);
}

describe('موج ۴ — الگوی حالت خالی «متن + کنش»', () => {
  const files = walk(ROOT);
  it('کمکی emptyState در ui.js قرارداد دکمهٔ primary را دارد', () => {
    const ui = readFileSync(join(ROOT, 'ui.js'), 'utf8');
    expect(ui).toContain("export function emptyState({ iconName = 'dots', title = 'چیزی اینجا نیست', hint, actionLabel, onAction, illo }){");
    expect(ui).toContain("actionLabel && onAction ? el('button', { class: 'btn btn--primary btn--sm', onclick: onAction }");
  });

  it('قرارداد CSS حالت خالی: ستون وسط‌چین + کنش با فاصلهٔ توکن', () => {
    const comp = readFileSync(join(__dirname, '../../public/assets/css/components.css'), 'utf8');
    expect(comp).toContain('.empty { display: flex; flex-direction: column; align-items: center; text-align: center; }');
    expect(comp).toContain('.empty .btn { margin-top: var(--sp-2); }');
  });

  it('همهٔ فراخوانی‌های emptyState کنش یا hint یا silent دارند', () => {
    const bare: string[] = [];
    let total = 0;
    for (const f of files) {
      const src = readFileSync(f, 'utf8');
      const re = /emptyState\(\{/g;
      let m: RegExpExecArray | null;
      while ((m = re.exec(src))) {
        total++;
        const body = callBody(src, m.index + 'emptyState('.length);
        if (!/hint|actionLabel|silent/.test(body)) {
          bare.push(`${f.split('js/').pop()}:${src.slice(0, m.index).split('\n').length}`);
        }
      }
    }
    expect(total).toBeGreaterThan(80); /* فناوری پین: کشف حذف کمکِ مشترک */
    if (bare.length) throw new Error(`حالت خالی بی‌متنِ بی‌کنش:\n${bare.join('\n')}`);
    expect(bare).toEqual([]);
  });
});
