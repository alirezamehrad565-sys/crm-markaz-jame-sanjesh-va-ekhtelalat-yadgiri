#!/usr/bin/env node
// موج ۳ — گیت ۶۳ hallmark تکمیل: «·» در JS → «؛» (متادیتا) — عنوان‌های صفحه جداگانه با « — »
import { readFileSync, writeFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = '/home/z/my-project/repo/public/assets/js';
const walk = (d) => readdirSync(d, { withFileTypes: true }).flatMap((e) => {
  const p = join(d, e.name);
  return e.isDirectory() ? walk(p) : (p.endsWith('.js') ? [p] : []);
});
const files = walk(ROOT);

// عنوان صفحه: جداکنندهٔ « — » (استثنای مجاز قانون خانه ۱) — خط‌های document.title
const TITLE_LINES = new Set(['app.js:215', 'app.js:219']);
let changed = 0, sites = 0;
for (const f of files) {
  const src = readFileSync(f, 'utf8');
  const lines = src.split('\n');
  let touched = 0;
  for (let i = 0; i < lines.length; i++) {
    if (!lines[i].includes(' · ')) continue;
    const key = `${f.split('/').pop()}:${i + 1}`;
    const sep = TITLE_LINES.has(key) ? ' — ' : '؛ ';
    const before = lines[i];
    lines[i] = lines[i].split(' · ').join(sep);
    if (lines[i] !== before) { touched++; sites++; }
  }
  if (touched) { writeFileSync(f, lines.join('\n')); changed++; }
}
console.log(`فایل: ${changed} · نشانی: ${sites}`);
// اسپلیت عنوان‌ها باید هم‌گام شوند
const app = readFileSync(join(ROOT, 'app.js'), 'utf8');
const fixed = app.split("split('·')").join("split(' — ')");
if (fixed !== app) { writeFileSync(join(ROOT, 'app.js'), fixed); console.log("split('·') → split(' — ') همگام شد"); }
