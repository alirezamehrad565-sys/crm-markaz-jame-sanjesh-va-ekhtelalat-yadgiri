#!/usr/bin/env node
import { readFileSync, writeFileSync } from 'node:fs';

const target = process.argv[2];
if (!/^\d+\.\d+\.\d+$/.test(target ?? '')) {
  console.error('مصرف: node scripts/bump-version.mjs <نسخهٔ هدف مثل 1.27.8> [--from 1.27.18]');
  process.exit(1);
}
const fromArg = process.argv.includes('--from') ? process.argv[process.argv.indexOf('--from') + 1] : null;
if (process.argv.includes('--from') && !/^\d+\.\d+\.\d+$/.test(fromArg ?? '')) {
  console.error('--from باید نسخهٔ سه‌نقطه‌ای باشد');
  process.exit(1);
}

const versionTs = readFileSync('src/core/version.ts', 'utf8');
const current = versionTs.match(/APP_VERSION = '([^']+)'/)?.[1];
if (!current) {
  console.error('نسخهٔ فعلی از src/core/version.ts خوانده نشد');
  process.exit(1);
}
const old = fromArg ?? current;

const desktopStamps = [
  ['desktop/src-tauri/tauri.conf.json', /"version": "[^"]+"/, /"version": "([^"]+)"/, `"version": "${target}"`, 'tauri.conf.json'],
  ['desktop/src-tauri/Cargo.toml', /(\[package\][\s\S]*?\bversion = ")[^"]+(")/, /\[package\][\s\S]*?\bversion = "([^"]+)"/, `$1${target}$2`, 'Cargo.toml (CARGO_PKG_VERSION)'],
];

if (!fromArg && current === target) {
  const drift = desktopStamps.some(([f, , reGet]) => {
    try { return (readFileSync(f, 'utf8').match(reGet)?.[1] ?? target) !== target; }
    catch { return false; }
  });
  if (!drift) {
    console.error(`نسخهٔ فعلی همان ${target} است — چیزی برای بامپ نیست`);
    process.exit(1);
  }
  console.warn(`⚠ version.ts از قبل روی ${target} است — فقط مهرهای دسکتاپ جامانده‌اند؛ صلب رانش (کلاس ۱.۲۷.۸۸)`);
}

const files = [
  'src/core/version.ts',
  'src/__tests__/front-12561.test.ts',
  'src/__tests__/front-supervisor-readonly.test.ts',
  'src/__tests__/front-ux-pro-max.test.ts',
  'src/__tests__/front-12581.test.ts',
  'package.json',
  'package-lock.json',
  'public/sw.js',
  'desktop/src-tauri/resources/engine/public/sw.js',
  'desktop/src-tauri/resources/engine/public/index.html',
  'public/index.html',
];

let total = 0;
for (const f of files) {
  let before;
  try {
    before = readFileSync(f, 'utf8');
  } catch {
    console.warn(`${f}: غایب — رد شد (بیلد نصاب مقدار تازه را می‌نویسد)`);
    continue;
  }
  const n = before.split(old).length - 1;
  const escOld = old.split('.').join('\\.');
  const escTarget = target.split('.').join('\\.');
  const escN = escOld !== old ? before.split(escOld).length - 1 : 0;
  if (n + escN > 0) writeFileSync(f, before.split(escOld).join(escTarget).split(old).join(target));
  total += n + escN;
  console.log(`${f}: ${n + escN} جایگزینی`);
}

for (const [f, reSet, reGet, to, label] of desktopStamps) {
  const before = readFileSync(f, 'utf8');
  const oldVal = before.match(reGet)?.[1];
  if (oldVal && oldVal !== current) {
    console.warn(`⚠ رانش مهر: ${label} روی ${oldVal} بود (نه ${current}) — مقدارگذاری به ${target} (کلاس گزارش کارفرمای ۱.۲۷.۱۸)`);
  }
  if (!reSet.test(before)) {
    console.error(`✗ مهر ${label} یافت نشد — وارسی دستی`);
    process.exit(1);
  }
  writeFileSync(f, before.replace(reSet, to));
  console.log(`${f}: مقدارگذاری ${oldVal ?? '?'} → ${target}`);
  total += 1;
}

console.log(`جمع: ${total} جایگزینی — ${current} → ${target}`);
if (total === 0) {
  console.error('هیچ جایگزینی رخ نداد — شمار مکان‌ها را وارسی کن');
  process.exit(1);
}
