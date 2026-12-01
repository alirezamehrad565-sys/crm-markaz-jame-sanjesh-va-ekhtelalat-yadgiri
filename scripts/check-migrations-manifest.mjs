#!/usr/bin/env node
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const DIR = join(ROOT, 'migrations');
const MANIFEST = join(ROOT, 'docs', 'migrations-manifest.json');

const files = readdirSync(DIR).filter((f) => f.endsWith('.sql')).sort();
const hash = (f) => createHash('sha256').update(readFileSync(join(DIR, f))).digest('hex');
const actual = Object.fromEntries(files.map((f) => [f, hash(f)]));

if (process.argv.includes('--update')) {
  writeFileSync(MANIFEST, JSON.stringify(actual, null, 2) + '\n');
  console.log(`✓ مانیفست مایگریشن‌ها بازنویسی شد — ${files.length} فایل در docs/migrations-manifest.json`);
  process.exit(0);
}

const expected = JSON.parse(readFileSync(MANIFEST, 'utf8'));
const missing = files.filter((f) => !(f in expected));
const removed = Object.keys(expected).filter((f) => !files.includes(f));
const drifted = files.filter((f) => f in expected && expected[f] !== actual[f]);
if (missing.length || removed.length || drifted.length) {
  console.error(`✗ گیت مانیفست مایگریشن‌ها قرمز شد — بی‌ردیف ${missing.length} · حذف‌شده ${removed.length} · ویرایش‌شده ${drifted.length}:`);
  for (const f of missing) console.error(`   • بی‌ردیف: ${f} — ردیف سند را بنویسید سپس با --update مانیفست را به‌روز کنید`);
  for (const f of removed) console.error(`   • حذف‌شده با ردیف: ${f} — حذف فایل اعمال‌شده ممنوع است (docs/MIGRATIONS.md ⛔)`);
  for (const f of drifted) console.error(`   • ویرایش محتوا: ${f} — فایل اعمال‌شده هرگز ویرایش نمی‌شود؛ اصلاح با مایگریشن انتهایی تازه`);
  process.exit(1);
}
console.log(`✓ گیت مانیفست مایگریشن‌ها سبز شد — ${files.length} فایل بی‌انحراف با docs/migrations-manifest.json`);
