// مقایسهٔ طول sections_json در اسنپ‌شات DB با نسخهٔ قدیمی و جدیدِ فایل import
import { readFileSync } from 'node:fs';

function parseSqlSections(sqlPath) {
  const lines = readFileSync(sqlPath, 'utf8').split('\n');
  const out = {};
  let file = null;
  for (let i = 0; i < lines.length; i++) {
    const fm = lines[i].match(/^-- (\d{2}-[a-z_]+\.md) → (lib-\S+?) \(هدف/);
    if (fm) { file = fm[1]; continue; }
    const m = lines[i].trim().match(/^'\{\\"what\\"|^'\{"what"/);
    if (file && /^\s*'\{"what"/.test(lines[i])) {
      const raw = lines[i].trim().replace(/^'/, '').replace(/',?$/, '');
      const json = raw.replace(/''/g, "'");
      const parsed = JSON.parse(json);
      out[JSON.stringify(parsed).length] = out[JSON.stringify(parsed).length] || [];
      (out[JSON.stringify(parsed).length] = out[JSON.stringify(parsed).length] || []).push(file);
    }
  }
  return out;
}

// طول JSON ذخیره‌شده = JSON.stringify(sections).length (سرویس همان را ذخیره می‌کند)
const live = { '01-dyslexia.md': 2822, '04-adhd.md': 2770, '03-dyscalculia.md': 2587, '11-working_memory.md': 2455, '16-transition.md': 2503, '23-dyslexia_decoding.md': 5675, '28-adhd_parent_behavior.md': 6086, '29-odd_token_economy.md': 6273 };
const oldByFile = {};
{
  const lines = readFileSync('/tmp/import-before.sql', 'utf8').split('\n');
  let file = null;
  for (let i = 0; i < lines.length; i++) {
    const fm = lines[i].match(/^-- (\d{2}-[a-z_]+\.md) → /);
    if (fm) { file = fm[1]; continue; }
    if (file && /^\s*'\{"what"/.test(lines[i])) {
      const raw = lines[i].trim().replace(/^'/, '').replace(/',?$/, '');
      const parsed = JSON.parse(raw.replace(/''/g, "'"));
      oldByFile[file] = JSON.stringify(parsed).length;
    }
  }
}
const newByFile = {};
{
  const lines = readFileSync('/home/z/my-project/scripts/library-import.sql', 'utf8').split('\n');
  let file = null;
  for (let i = 0; i < lines.length; i++) {
    const fm = lines[i].match(/^-- (\d{2}-[a-z_]+\.md) → /);
    if (fm) { file = fm[1]; continue; }
    if (file && /^\s*'\{"what"/.test(lines[i])) {
      const raw = lines[i].trim().replace(/^'/, '').replace(/',?$/, '');
      const parsed = JSON.parse(raw.replace(/''/g, "'"));
      newByFile[file] = JSON.stringify(parsed).length;
    }
  }
}
for (const [f, lv] of Object.entries(live)) {
  const o = oldByFile[f], n = newByFile[f];
  console.log(`${f} | old=${o} | new=${n} | live=${lv} | live==old:${lv === o} | live==new:${lv === n}`);
}
