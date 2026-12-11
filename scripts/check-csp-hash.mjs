#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const INDEX = join(ROOT, 'public', 'index.html');
const HEADERS = join(ROOT, 'public', '_headers');

const html = readFileSync(INDEX, 'utf8');
const headersText = readFileSync(HEADERS, 'utf8');

const inlineHashes = [];
const re = /<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi;
let m;
while ((m = re.exec(html)) !== null) {
  inlineHashes.push(createHash('sha256').update(m[1]).digest('base64'));
}

if (inlineHashes.length === 0) {
  console.error('✗ هیچ بلاک <script> inline در public/index.html پیدا نشد — هش‌های CSP بی‌مصدرند.');
  process.exit(1);
}

const lines = headersText.split('\n');
const rules = [];
let selector = null;
for (const raw of lines) {
  const line = raw.trim();
  if (line === '' || line.startsWith('#')) continue;
  if (line.startsWith('Content-Security-Policy:')) {
    if (line.includes("'sha256-")) rules.push({ selector: selector ?? '(بدون انتخابگر)', line });
  } else {
    if (/^\s/.test(raw)) continue;
    selector = line;
  }
}

if (rules.length === 0) {
  console.error('✗ هیچ خط Content-Security-Policy پین‌دار (sha256) در public/_headers پیدا نشد.');
  process.exit(1);
}

let failed = false;
for (const rule of rules) {
  const pinned = [...rule.line.matchAll(/'sha256-([^']+)'/g)].map((x) => x[1]);
  for (const h of inlineHashes) {
    if (!pinned.includes(h)) {
      console.error(`✗ [${rule.selector}] بلاک inline در index.html هشِ 'sha256-${h}' است ولی در _headers نیست.`);
      failed = true;
    }
  }
  for (const p of pinned) {
    if (!inlineHashes.includes(p)) {
      console.error(`✗ [${rule.selector}] هش 'sha256-${p}' در _headers هست ولی هیچ بلاک inline هم‌هش در index.html نیست (هش کهنه).`);
      failed = true;
    }
  }
}

if (failed) {
  console.error('   رفع: هش CSP را با «sha256 الگوریتم روی متنِ دقیق بلاک» دوباره محاسبه و در _headers ثبت کنید (یا scripts/fix-csp-hash.mjs را اجرا کنید).');
  process.exit(1);
}
console.log(`✓ گیت هش CSP سبز شد — ${rules.length} خط CSP پین‌دار ↔ ${inlineHashes.length} بلاک inline، کامل و بی‌هشِ کهنه.`);
