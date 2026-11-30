// مقایسهٔ نسخهٔ قبل و بعدِ library-import.sql به تفکیک فایل پیش‌نویس
import { readFileSync } from 'node:fs';

function parse(sqlPath) {
  const text = readFileSync(sqlPath, 'utf8');
  const blocks = {};
  const re = /^-- (\d{2}-[a-z_]+\.md) → (lib-[a-z_]+-[0-9a-f]{8})/gm;
  let m;
  const marks = [];
  while ((m = re.exec(text)) !== null) marks.push({ file: m[1], key: m[2], idx: m.index });
  for (let i = 0; i < marks.length; i++) {
    const end = i + 1 < marks.length ? marks[i + 1].idx : text.length;
    blocks[marks[i].file] = { key: marks[i].key, block: text.slice(marks[i].idx, end) };
  }
  return blocks;
}

const before = parse('/tmp/import-before.sql');
const after = parse('/home/z/my-project/scripts/library-import.sql');

const beforeFiles = Object.keys(before);
const afterFiles = Object.keys(after);
const added = afterFiles.filter((f) => !before[f]);
const removed = beforeFiles.filter((f) => !after[f]);
const changed = beforeFiles.filter((f) => after[f] && before[f].block !== after[f].block);
const unchanged = beforeFiles.filter((f) => after[f] && before[f].block === after[f].block);

console.log('rows before:', beforeFiles.length, '| rows after:', afterFiles.length);
console.log('added rows:', added.length ? added.join(', ') : '(none)');
console.log('removed rows:', removed.length ? removed.join(', ') : '(none)');
console.log('changed blocks:', changed.length, '→', changed.join(', '));
console.log('unchanged blocks:', unchanged.length, '→', unchanged.join(', '));
const g2329 = ['23-dyslexia_decoding.md','24-dyslexia_fluency.md','25-dysgraphia_srsd.md','26-dyscalculia_number_sense.md','27-dyscalculia_fact_fluency.md','28-adhd_parent_behavior.md','29-odd_token_economy.md','30-family_homework_routine.md'];
console.log('23-30 untouched:', g2329.every((f) => unchanged.includes(f)));
// keys stability
const keyMoved = beforeFiles.filter((f) => after[f] && before[f].key !== after[f].key);
console.log('key/id changes:', keyMoved.length ? keyMoved.join(', ') : '(none)');
// header diff
const bHead = readFileSync('/tmp/import-before.sql','utf8').split('\n').slice(0,9);
const aHead = readFileSync('/home/z/my-project/scripts/library-import.sql','utf8').split('\n').slice(0,9);
console.log('header identical:', JSON.stringify(bHead) === JSON.stringify(aHead));
for (let i = 0; i < 9; i++) if (bHead[i] !== aHead[i]) console.log(`header L${i+1}: [${bHead[i]}] -> [${aHead[i]}]`);
// skill-link section change count
const bAll = readFileSync('/tmp/import-before.sql','utf8');
const aAll = readFileSync('/home/z/my-project/scripts/library-import.sql','utf8');
const cut = (t) => t.slice(t.indexOf('─── پیوند مهارت‌ها'));
const bLinks = cut(bAll), aLinks = cut(aAll);
console.log('skill-links section identical:', bLinks === aLinks, '| before bytes:', bAll.length, '| after bytes:', aAll.length);
