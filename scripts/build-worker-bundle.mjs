#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const out = path.join(root, 'worker', 'bundle.js');

const esbuild = path.join(root, 'node_modules', '.bin', 'esbuild');
const args = [
  path.join(root, 'worker', 'src-entry.mjs'),
  '--bundle',
  '--format=esm',
  '--platform=neutral',
  '--target=es2022',
  '--keep-names',
  // minify + charset=utf8 (موج ۱.۳۰.۱۳ — سبک‌سازی منابع): باندل خام ~۴.۶MB → ~۲MB؛
  // charset=utf8 escapeهای ‎\uXXXX‎ متن فارسی را حذف می‌کند (≈ ‎−۴۵۰KB‎) و پارس isolate سرد سبک‌تر می‌شود.
  '--minify',
  '--charset=utf8',
  `--outfile=${out}`
];
execFileSync(esbuild, args, { stdio: 'inherit' });

const banner = `/**
 * بک‌اند کامل سامانه (Hono + D1) — ساخته‌شده از منبع با scripts/build-worker-bundle.mjs
 * هشدار این فایل را دستی ویرایش نکنید — تغییرها را در src/ بدهید و باندل را بازسازی کنید.
 * سامانه مرکز جامع سنجش، آموزش، توان‌بخشی و مداخلات بهنگام · @sdt144
 */
`;
const body = readFileSync(out, 'utf8');
writeFileSync(out, banner + body, 'utf8');

const version = readFileSync(path.join(root, 'src', 'core', 'version.ts'), 'utf8')
  .match(/APP_VERSION = '([^']+)'/)?.[1] ?? '?';

const htmlPath = path.join(root, 'public', 'index.html');
const html = readFileSync(htmlPath, 'utf8');
const htmlSynced = html.replace(/([?&]v=)\d+\.\d+\.\d+/g, `$1${version}`);
if (htmlSynced !== html) {
  writeFileSync(htmlPath, htmlSynced, 'utf8');
  console.log(`✓ public/index.html — همه «?v=» با نسخه ${version} همگام شد`);
}

const size = Buffer.byteLength(body, 'utf8');
console.log(`✓ worker/bundle.js بازسازی شد — نسخه ${version} — ${(size / 1024 / 1024).toFixed(2)}MB`);
