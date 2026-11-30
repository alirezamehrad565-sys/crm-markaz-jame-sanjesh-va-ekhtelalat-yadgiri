// اعتبارسنجی sections_json همهٔ ردیف‌های library-import.sql — JSON معتبر + شش کلید غیرخالی
import { readFileSync } from 'node:fs';

const text = readFileSync('/home/z/my-project/scripts/library-import.sql', 'utf8');
const KEYS = ['what', 'when', 'assess', 'how', 'progress', 'family'];

// هر بلوک INSERT: خط sections_json با '{"what"' شروع می‌شود و با '}',\n        '[refs]' تمام
const insertRe = /^INSERT OR IGNORE INTO intervention_entries/gm;
const lines = text.split('\n');
let rowIdx = 0, bad = 0, file = '?';
const results = [];
for (let i = 0; i < lines.length; i++) {
  const fm = lines[i].match(/^-- (\d{2}-[a-z_]+\.md) → /);
  if (fm) file = fm[1];
  if (insertRe.test(lines[i])) {
    insertRe.lastIndex = 0;
    rowIdx++;
    // sections_json در خط i+2 است (i=INSERT، i+1=VALUES با شناسه‌ها)
    const sj = lines[i + 2].trim().replace(/^'(?=\{)/, '').replace(/',?$/, '');
    let parsed = null, err = null;
    try { parsed = JSON.parse(sj); } catch (e) { err = e.message; }
    if (!parsed) { bad++; console.log(`INVALID JSON at row ${rowIdx} (${file}): ${err}`); continue; }
    const missing = KEYS.filter((k) => !(k in parsed));
    const empty = KEYS.filter((k) => k in parsed && (typeof parsed[k] !== 'string' || parsed[k].trim().length === 0));
    const extra = Object.keys(parsed).filter((k) => !KEYS.includes(k));
    if (missing.length || empty.length || extra.length) {
      bad++;
      console.log(`BAD SECTIONS at row ${rowIdx} (${file}): missing=${missing} empty=${empty} extra=${extra}`);
    } else {
      results.push({ file, row: rowIdx, lens: KEYS.map((k) => `${k}:${parsed[k].length}`).join(' ') });
    }
  }
}
console.log(`rows with intervention_entries INSERT: ${rowIdx}`);
console.log(`valid six-section rows: ${results.length} | bad: ${bad}`);
const g2329 = results.filter((r) => /^(2[3-9]|30)-/.test(r.file));
console.log(`23-30 checked: ${g2329.length}`);
for (const r of results) console.log(`  row ${String(r.row).padStart(2)} ${r.file}  ${r.lens}`);
process.exit(bad === 0 && rowIdx === 29 ? 0 : 1);
