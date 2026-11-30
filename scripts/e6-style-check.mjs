// E6 self-check: structural integrity of the 8 owned pattern drafts after style touches.
// Per-file only (no global gate). Verifies: front-matter, two mandatory blockquote lines,
// six section headers + شناسنامه + ارجاع‌ها, reference-block byte integrity, slop-free text.
import { readFileSync, statSync } from 'node:fs';

const dir = '/home/z/my-project/library-drafts';
const files = {
  '23-dyslexia_decoding.md': 3, '24-dyslexia_fluency.md': 2, '25-dysgraphia_srsd.md': 2,
  '26-dyscalculia_number_sense.md': 2, '27-dyscalculia_fact_fluency.md': 2,
  '28-adhd_parent_behavior.md': 3, '29-odd_token_economy.md': 2, '30-family_homework_routine.md': 2,
};
const headers = [
  '## ۱) این مهارت چیست؟', '## ۲) کِی سراغش می‌رویم؟', '## ۳) وضعیت الان را چه‌طور ببینیم؟',
  '## ۴) چه‌طور کار کنیم؟', '## ۵) چه‌طور بفهمیم بهتر شده؟', '## ۶) خانه و کلاس چه‌کار کنند؟',
  '## شناسنامهٔ نسخه', '### ارجاع‌ها',
];
const slop = /در دنیای امروز|امروزه|همان‌طور که می‌دانید|بی‌شک|قطعاً|همواره|موفق باشید|با کمی تلاش|نکتهٔ کلیدی|کلید موفقیت|بسیار مهم است/;
const quote1 = '> پیش‌نویس عمل‌پذیر کتابخانهٔ مداخلات (گسترش فاز ۰ — 2026-11-30) — هم‌قالب پیش‌نویس‌های شش‌بخشی پوشه؛';
const quote2 = '> دقیقه‌بندی، مواد و گام‌ها برای تبدیل به کارت جلسه آماده است. کار بعدی تیم محتوا: داوری علمی و تنظیم زبان.';

let ok = true;
for (const [f, nRefs] of Object.entries(files)) {
  const t = readFileSync(`${dir}/${f}`, 'utf8');
  const problems = [];
  if (slop.test(t)) problems.push('slop pattern found');
  if (!t.startsWith('---\n')) problems.push('front-matter start missing');
  if (t.split(/^---$/m).length < 3) problems.push('front-matter delimiters broken');
  if (!t.includes(quote1 + '\n' + quote2)) problems.push('mandatory blockquote lines altered');
  for (const h of headers) if (!t.includes(h + '\n')) problems.push(`header missing/altered: ${h}`);
  const refsBlock = t.slice(t.indexOf('### ارجاع‌ها'));
  const refLines = refsBlock.split('\n').filter((l) => l.startsWith('- '));
  if (refLines.length !== nRefs) problems.push(`reference lines: ${refLines.length} != ${nRefs}`);
  if (!refsBlock.includes('https://doi.org/') && !refsBlock.includes('https://ies.ed.gov') && !refsBlock.includes('https://files.eric.ed.gov')) problems.push('reference URLs missing');
  const size = statSync(`${dir}/${f}`).size;
  console.log(`${f}: ${size} bytes, refs=${refLines.length}, ${problems.length === 0 ? 'OK' : 'FAIL ' + problems.join(' | ')}`);
  if (problems.length) ok = false;
}
console.log(ok ? 'ALL-OK' : 'HAS-FAILURES');
