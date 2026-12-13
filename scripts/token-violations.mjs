#!/usr/bin/env node
// Quantify token violations in views.css/components.css vs the token inventory in base.css.
import { readFileSync } from 'node:fs';

const files = [
  '/home/z/my-project/repo/public/assets/css/views.css',
  '/home/z/my-project/repo/public/assets/css/components.css',
];
const base = readFileSync('/home/z/my-project/repo/public/assets/css/base.css', 'utf8');
const tokenNames = new Set([...base.matchAll(/(--[a-z0-9-]+)\s*:/g)].map((m) => m[1]));

const spTokens = [...tokenNames].filter((t) => /^--sp-/.test(t));
const SP_SCALE = new Set(['4', '6', '8', '10', '12', '16', '20', '24', '32']);

let total = 0;
const offScale = {};
const literals = {};
for (const file of files) {
  const src = readFileSync(file, 'utf8');
  const lines = src.split('\n');
  lines.forEach((line, i) => {
    const n = file.split('/').pop() + ':' + (i + 1);
    // spacing literals outside var()
    for (const m of line.matchAll(/(?<![-\w.])\b(\d+)px\b/g)) {
      const v = m[1];
      if (new RegExp('--' ).test(line.slice(Math.max(0, m.index - 12), m.index))) continue;
      total++;
      if (!SP_SCALE.has(v) && !['1','2','3','0'].includes(v)) {
        const key = v + 'px';
        offScale[key] = (offScale[key] ?? 0) + 1;
      }
    }
    // color literals outside var()
    for (const m of line.matchAll(/#[0-9a-fA-F]{3,8}\b|rgba?\([^)]*\)/g)) {
      const ctx = line.slice(Math.max(0, m.index - 40), m.index);
      if (/var\(--[a-z0-9-]+\)/.test(line) && /var\(--/.test(ctx + m[0])) { /* var() usage keeps some literals inside shadow tokens */ }
      const key = m[0].toLowerCase();
      (literals[key] ??= []).push(n);
    }
  });
}
console.log('px literals total:', total);
console.log('off-scale px:', JSON.stringify(Object.fromEntries(Object.entries(offScale).sort((a,b)=>b[1]-a[1]).slice(0,14))));
const litCount = Object.entries(literals).sort((a, b) => b[1].length - a[1].length).slice(0, 12);
for (const [c, locs] of litCount) console.log(c, '×' + locs.length, locs.slice(0, 3).join(', '));
