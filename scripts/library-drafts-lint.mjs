#!/usr/bin/env node
/**
 * لینت پیش‌نویس‌های کتابخانه — فاز ۰ رودمپ
 * بررسی هر library-drafts/NN-*.md: front-matter + شش بخش پر + وضعیت ارجاع.
 *   node scripts/library-drafts-lint.mjs          → پیش‌نویس شکسته = exit 1
 *   node scripts/library-drafts-lint.mjs --gate   → گیت G1: صفر شکسته + حداقل ۱۰ «آماده» (با ارجاع)
 */
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'library-drafts');
const GATE = process.argv.includes('--gate');
const GATE_MIN_READY = 10;

const SECTIONS = [
  { name: 'این مهارت چیست؟', re: /##\s*۱\)\s*این مهارت چیست/ },
  { name: 'کِی سراغش می‌رویم؟', re: /##\s*۲\)\s*کِی سراغش می‌رویم/ },
  { name: 'وضعیت الان را چه‌طور ببینیم؟', re: /##\s*۳\)\s*وضعیت الان/ },
  { name: 'چه‌طور کار کنیم؟', re: /##\s*۴\)\s*چه‌طور کار کنیم/ },
  { name: 'چه‌طور بفهمیم بهتر شده؟', re: /##\s*۵\)\s*چه‌طور بفهمیم بهتر شده/ },
  { name: 'خانه و کلاس چه‌کار کنند؟', re: /##\s*۶\)\s*خانه و کلاس/ }
];
const MIN_SECTION_CHARS = 40;
const REF_HEADER_RE = /###\s*ارجاع‌ها\s*\n([\s\S]*)$/;

const files = readdirSync(DIR)
  .filter((f) => /^\d{2}-[a-z_]+\.md$/.test(f))
  .sort();

const rows = [];
let broken = 0;
let ready = 0;
let pendingRef = 0;

for (const f of files) {
  const text = readFileSync(path.join(DIR, f), 'utf8');
  const problems = [];

  const fm = text.match(/^---\n([\s\S]*?)\n---\n/);
  if (!fm || !/^(key|title|group|version|status):/m.test(fm[1] ?? '')) {
    problems.push('front-matter ناقص');
  }

  const body = text.replace(/^---\n[\s\S]*?\n---\n/, '');
  for (const sec of SECTIONS) {
    const m = body.match(sec.re);
    if (!m) {
      problems.push(`بخش گم‌شده: ${sec.name}`);
      continue;
    }
    const start = m.index + m[0].length;
    const next = body.slice(start).search(/^## /m);
    const content = body.slice(start, next === -1 ? undefined : start + next).trim();
    if (content.length < MIN_SECTION_CHARS) problems.push(`بخش کم‌محتوا: ${sec.name}`);
  }

  const refMatch = body.match(REF_HEADER_RE);
  const refBlock = refMatch ? refMatch[1] : '';
  const refCount = (refBlock.match(/^\s*(?:-|\d+\.)\s+\S/gm) ?? []).length;
  const status = problems.length ? 'broken' : refCount >= 1 ? 'ready' : 'pending-ref';
  if (status === 'broken') broken++;
  else if (status === 'ready') ready++;
  else pendingRef++;

  rows.push({ file: f, status, refs: refCount, problems });
}

console.log('پیش‌نویس', 'وضعیت', 'ارجاع', 'مشکل');
for (const r of rows) {
  console.log(r.file, r.status, String(r.refs), r.problems.join('؛ ') || '—');
}
console.log(`\nمجموع: ${rows.length} · آماده (با ارجاع): ${ready} · منتظر ارجاع: ${pendingRef} · شکسته: ${broken}`);

if (broken > 0) {
  console.error('لینت ناموفق: پیش‌نویس شکسته داریم');
  process.exit(1);
}
if (GATE) {
  if (ready < GATE_MIN_READY) {
    console.error(`گیت G1 ناموفق: فقط ${ready} پیش‌نویس آماده — حداقل ${GATE_MIN_READY} لازم است`);
    process.exit(1);
  }
  console.log(`گیت G1 سبز: ${ready} پیش‌نویس آماده`);
}
