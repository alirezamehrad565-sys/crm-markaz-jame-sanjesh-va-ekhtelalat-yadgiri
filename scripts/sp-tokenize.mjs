#!/usr/bin/env node
// موج ۳ — گیت ۲۴b hallmark: فاصله‌های بیرون مقیاس → توکن‌های --sp-* (شطرنجی ۲px)
// زوج‌ها عیناً (بدون جابه‌جایی بصری)؛ فرد → زوج بعدی (+۱px)؛ منفی/≥۲۶px/calc → دستی با واو
import { readFileSync, writeFileSync } from 'node:fs';

const EVEN = { 2: 'var(--sp-05)', 4: 'var(--sp-1)', 6: 'var(--sp-15)', 8: 'var(--sp-2)', 10: 'var(--sp-25)', 12: 'var(--sp-3)', 14: 'var(--sp-35)', 16: 'var(--sp-4)', 18: 'var(--sp-45)', 20: 'var(--sp-5)', 24: 'var(--sp-6)' };
const SPACING = /(^|[;{\s])((?:padding|margin|gap|row-gap|column-gap)(?:-(?:top|bottom|left|right|inline|block|start|end)){0,2})(\s*:\s*)([^;}]+)/g;
const apply = (val) => {
  // each px literal in the value list; skip negatives, skip >=26
  return val.replace(/(-?\d+(?:\.\d+)?)px/g, (m, n) => {
    const num = parseFloat(n);
    if (num < 0) return m;                                  // منفی — دستی
    const ev = num % 2 === 0 ? num : num + 1;               // فرد → زوج بعدی
    if (ev >= 26) return m;                                 // بیرون شبکه — دستی
    return EVEN[ev] ?? m;
  });
};

const files = ['base.css', 'components.css', 'views.css'];
let total = 0; const leftovers = [];
for (const name of files) {
  const p = `/home/z/my-project/repo/public/assets/css/${name}`;
  const lines = readFileSync(p, 'utf8').split('\n');
  let changed = 0;
  for (let i = 0; i < lines.length; i++) {
    const before = lines[i];
    if (!/(padding|margin|gap)/.test(before) || /calc\(/.test(before)) {
      if (/(padding|margin|gap)/.test(before) && /calc\(/.test(before) && /\d+px/.test(before)) leftovers.push(`${name}:${i + 1} ${before.trim().slice(0, 80)}`);
      continue;
    }
    let line = before, touched = false;
    line = line.replace(SPACING, (m, pre, prop, colon, val) => {
      const nv = apply(val);
      if (nv !== val) { touched = true; return pre + prop + colon + nv; }
      return m;
    });
    if (touched) {
      lines[i] = line; changed++;
      const rem = line.match(/(?:padding|margin|gap)[a-z-]*\s*:\s*[^;}]*\d{2,}px/g);
      if (rem) for (const r of rem) if (/[2-9]\dpx|[1-9]\d{2,}px/.test(r)) leftovers.push(`${name}:${i + 1} ${r.slice(0, 60)}`);
    }
  }
  writeFileSync(p, lines.join('\n'));
  total += changed;
  console.log(`${name}: ${changed} خط توکنی شد`);
}
console.log('جمع:', total, 'خط');
console.log('باقی‌مانده (دستی/واو):', leftovers.length ? leftovers.join('\n') : '—');
