#!/usr/bin/env node
// موج ۳ — گیت ضد-slop در CI: رانش‌گیر «صفر یافتهٔ تازه» بر baseline مهرشده
// افزایش هر (grade,gate) در sloplint یا هر نوع تازه در اسکنر JS = شکست؛ --update برای موج‌های آینده
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const BASE = `${REPO}/toolchain/hallmark/slop-baseline.json`;
const FILES = ['public/index.html', 'public/assets/css/base.css', 'public/assets/css/components.css', 'public/assets/css/views.css'];

const lint = spawnSync('node', [`${REPO}/toolchain/hallmark/sloplint.mjs`, ...FILES, '--scope', 'app', '--json'], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
if (!lint.stdout) { console.error('✗ sloplint اجرا نشد:', lint.stderr?.slice(0, 300)); process.exit(2); }
const L = JSON.parse(lint.stdout);

const jsScan = spawnSync('node', [`${REPO}/scripts/slop-scan-js.mjs`], { encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 });
const jsTypes = {};
for (const m of (jsScan.stdout ?? '').matchAll(/^### (.+?) — (\d+)$/gm)) jsTypes[m[1]] = Number(m[2]);

if (process.argv.includes('--update')) {
  const gateCounts = {};
  for (const f of L.findings) { const k = f.grade + ':' + f.gate; gateCounts[k] = (gateCounts[k] || 0) + 1; }
  writeFileSync(BASE, JSON.stringify({ generated: new Date().toISOString().slice(0, 10), sloplint: L.summary, gates: gateCounts, js: jsTypes }, null, 2));
  console.log('✓ baseline مهر شد:', BASE);
  process.exit(0);
}

if (!existsSync(BASE)) { console.error('✗ baseline یافت نشد — با --update بساز'); process.exit(2); }
const B = JSON.parse(readFileSync(BASE, 'utf8'));
const cur = {};
for (const f of L.findings) { const k = f.grade + ':' + f.gate; cur[k] = (cur[k] || 0) + 1; }

const bad = [];
for (const [k, n] of Object.entries(cur)) {
  const b = (B.gates && B.gates[k]) ?? 0;
  if (n > b) bad.push(`  ▲ ${k}: ${b} → ${n} (+${n - b})`);
}
for (const [t, n] of Object.entries(jsTypes)) {
  const b = B.js?.[t] ?? 0;
  if (n > b) bad.push(`  ▲ JS «${t}»: ${b} → ${n} (+${n - b})`);
}
console.log(`sloplint: FAIL ${L.summary.fails} · REFLEX ${L.summary.reflexs ?? L.summary.reflex} · WARN ${L.summary.warns} — اسکنر JS: ${Object.values(jsTypes).reduce((a, b) => a + b, 0)}`);
if (bad.length) { console.error('✗ رانش‌گیر ضد-slop: یافتهٔ تازه:\n' + bad.join('\n')); process.exit(1); }
console.log('✓ گیت ضد-slop سبز — صفر یافتهٔ تازه نسبت به baseline مهرشده');
