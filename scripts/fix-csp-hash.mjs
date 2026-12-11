import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const INDEX = join(ROOT, 'public', 'index.html');
const HEADERS = join(ROOT, 'public', '_headers');

const html = readFileSync(INDEX, 'utf8');
const re = /<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi;
const inlineHashes = [];
let m;
while ((m = re.exec(html)) !== null) {
  inlineHashes.push(createHash('sha256').update(m[1]).digest('base64'));
}

if (inlineHashes.length === 0) {
  console.error('هیچ بلاک <script> inline در public/index.html پیدا نشد — فایل _headers دست‌نخورده ماند.');
  process.exit(1);
}

const original = readFileSync(HEADERS, 'utf8');
let changed = false;
const updated = original.replace(/(Content-Security-Policy:[^\n]*)/g, (line) => {
  if (!line.includes("'sha256-")) return line;
  const pinned = [...line.matchAll(/'sha256-([^']+)'/g)].map((h) => h[1]);
  const kept = pinned.filter((h) => inlineHashes.includes(h));
  const missing = inlineHashes.filter((h) => !kept.includes(h));
  const next = [...new Set([...kept, ...missing])];
  if (next.join('|') === pinned.join('|')) return line;
  changed = true;
  let first = -1;
  let lastEnd = -1;
  for (const t of line.matchAll(/'sha256-[^']+'/g)) {
    if (first < 0) first = t.index;
    lastEnd = t.index + t[0].length;
  }
  const rebuilt = next.map((h) => `'sha256-${h}'`).join(' ');
  return line.slice(0, first) + rebuilt + line.slice(lastEnd);
});

if (changed) {
  writeFileSync(HEADERS, updated);
  console.log('_headers به‌روزرسانی شد — هش‌های هر خط CSP پین‌دار با مجموعهٔ کامل بلاک‌های inline هم‌سان شد.');
} else {
  console.log('_headers از پیش هم‌سان است — تغییری نوشته نشد.');
}
console.log('inline hashes:', inlineHashes.map((h) => `sha256-${h}`).join(' '));
