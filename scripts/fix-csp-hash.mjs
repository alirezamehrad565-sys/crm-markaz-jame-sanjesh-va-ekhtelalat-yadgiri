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

let headersText = readFileSync(HEADERS, 'utf8');
headersText = headersText.replace(/(Content-Security-Policy:[^\n]*)/, (line) => {
  const stale = [...line.matchAll(/'sha256-([^']+)'/g)].map((h) => h[1]).filter((h) => !inlineHashes.includes(h));
  let out = line;
  for (const old of stale) out = out.replace(`'sha256-${old}'`, `'sha256-${inlineHashes[0]}'`);
  return out;
});
writeFileSync(HEADERS, headersText);
console.log('inline hashes:', inlineHashes.map((h) => `sha256-${h}`).join(' '));
