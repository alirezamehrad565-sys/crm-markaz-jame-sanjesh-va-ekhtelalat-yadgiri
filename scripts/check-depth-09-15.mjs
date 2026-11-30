#!/usr/bin/env node
/* بررسی عمق بخش‌های فایل‌های ۰۹–۱۵ کتابخانه (مأموریت شارژ β) */
import { readFileSync } from 'node:fs';
import path from 'node:path';

const DIR = '/home/z/my-project/library-drafts';
const FILES = ['09-odd.md','10-slow_learner.md','11-working_memory.md','12-opportunity_gap.md','13-demotivation.md','14-test_anxiety.md','15-study_habits.md'];
const SECTIONS = [
  { n: 1, re: /##\s*۱\)\s*این مهارت چیست/ },
  { n: 2, re: /##\s*۲\)\s*کِی سراغش می‌رویم/ },
  { n: 3, re: /##\s*۳\)\s*وضعیت الان/ },
  { n: 4, re: /##\s*۴\)\s*چه‌طور کار کنیم/ },
  { n: 5, re: /##\s*۵\)\s*چه‌طور بفهمیم بهتر شده/ },
  { n: 6, re: /##\s*۶\)\s*خانه و کلاس/ },
];
const MIN = { 1: 500, 4: 1800, 5: 450, 6: 700 };
let fail = 0;

for (const f of FILES) {
  const text = readFileSync(path.join(DIR, f), 'utf8');
  const body = text.replace(/^---\n[\s\S]*?\n---\n/, '');
  const idx = [];
  for (const s of SECTIONS) {
    const m = body.match(s.re);
    idx.push({ n: s.n, start: m.index + m[0].length });
  }
  idx.sort((a, b) => a.start - b.start);
  const counts = {};
  for (let i = 0; i < idx.length; i++) {
    const end = i + 1 < idx.length ? idx[i + 1].start : undefined;
    // استثنا: سطح شواهد بخشی از §۴ است — تا «## شناسنامه» برویم
    let sectionEnd = end;
    if (idx[i].n === 4) {
      const sn = body.slice(idx[i].start).search(/^## شناسنامهٔ نسخه/m);
      sectionEnd = sn === -1 ? undefined : idx[i].start + sn;
    }
    if (idx[i].n === 6) {
      const sn = body.slice(idx[i].start).search(/^## شناسنامهٔ نسخه/m);
      sectionEnd = sn === -1 ? undefined : idx[i].start + sn;
    }
    counts[idx[i].n] = body.slice(idx[i].start, sectionEnd).trim().length;
  }
  counts.total = body.trim().length;
  const problems = [];
  if (counts.total < 5500) problems.push(`کل ${counts.total}<5500`);
  for (const k of [1, 4, 5, 6]) if (counts[k] < MIN[k]) problems.push(`§${k} ${counts[k]}<${MIN[k]}`);
  // §۲: نشانه‌های خانه/کلاس (هر بلوک) و افتراق
  const s2 = body.slice(idx[1].start, idx[2].start);
  const homeBlock = s2.slice(s2.search(/### نشانه‌ها در خانه/), s2.search(/### نشانه‌ها در کلاس/));
  const classBlock = s2.slice(s2.search(/### نشانه‌ها در کلاس/), s2.search(/### چه وقت/));
  const nHome = (homeBlock.match(/^- /gm) ?? []).length;
  const nClass = (classBlock.match(/^- /gm) ?? []).length;
  const diffBlock = s2.slice(s2.search(/### چه وقت/));
  const diff = (diffBlock.match(/^\- \*\*/gm) ?? []).length;
  if (diff < 2) problems.push(`افتراق ${diff}<2`);
  if (nHome > 4 || nClass > 4) problems.push(`نشانه‌ها خانه=${nHome} کلاس=${nClass} از حد بیشتر`);
  if (text.includes('قطعاً')) problems.push('«قطعاً» هنوز هست');
  if (text.includes('پیش‌نویس seed خودکار')) problems.push('سربرگ seed باقی است');
  if (!text.includes('### سطح شواهد (صادقانه — این بخش را با خانواده بخوانید)')) problems.push('زیربخش سطح شواهد نامنطبق');
  if (!text.includes('تیم محتوا — شارژ دستهٔ ۲۱')) problems.push('مؤلف نامنطبق');
  if (!text.includes('۱۴۰۵/۰۹/۰۹')) problems.push('تاریخ نامنطبق');
  if (!text.includes('| نسخه | ۱ (draft) |')) problems.push('نسخه +۱ نامنطبق');
  const ok = problems.length === 0 ? 'OK' : 'FAIL: ' + problems.join('؛ ');
  if (problems.length) fail++;
  console.log(`${f}  کل=${counts.total} §1=${counts[1]} §2=${counts[2]}(خانه=${nHome} کلاس=${nClass} افتراق=${diff}) §3=${counts[3]} §4=${counts[4]} §5=${counts[5]} §6=${counts[6]}  → ${ok}`);
}
process.exit(fail ? 1 : 0);
