#!/usr/bin/env node
// موج ۳ — گیت ۶۳ تکمیل (نسخهٔ ۲): « • » جداکنندهٔ درون‌خطی → «؛» — گلولهٔ فهرست (• در آغاز آیتم) واو می‌شود
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = '/home/z/my-project/repo/public/assets/js';
const walk = (d) => readdirSync(d, { withFileTypes: true }).flatMap((e) => {
  const p = join(d, e.name);
  return e.isDirectory() ? walk(p) : (p.endsWith('.js') ? [p] : []);
});
let changed = 0, sites = 0;
for (const f of walk(ROOT)) {
  const src = readFileSync(f, 'utf8');
  const lines = src.split('\n');
  let touched = 0;
  for (let i = 0; i < lines.length; i++) {
    if (!lines[i].includes(' • ')) continue;
    const before = lines[i];
    lines[i] = lines[i].split(' • ').join('؛ ');
    if (lines[i] !== before) touched++;
  }
  if (touched) { writeFileSync(f, lines.join('\n')); changed++; sites += touched; }
}
console.log(`فایل: ${changed} · نشانی: ${sites}`);
