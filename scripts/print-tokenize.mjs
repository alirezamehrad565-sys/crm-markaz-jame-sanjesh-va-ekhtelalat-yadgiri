#!/usr/bin/env node
// موج ۲ — گیت ۴۸ hallmark: بلوک‌های چاپ به توکن‌های --print-* (شناسنامهٔ جوهر چاپ)
// فقط در محدوده‌های مشخص بلوک‌های چاپ؛ گزارش باقی‌مانده‌ها = واوِ نیازمند ثبت
import { readFileSync, writeFileSync } from 'node:fs';
const FILE = '/home/z/my-project/repo/public/assets/css/views.css';
const src = readFileSync(FILE, 'utf8');
const lines = src.split('\n');

const ranges = [
  { name: 'print-general', from: 782, to: 783 },
  { name: 'cbp', from: 4033, to: 4089 },
  { name: 'fin-report', from: 4426, to: 4442 },
  { name: 'print-doc', from: 4585, to: 4592 },
  { name: 'print-gmk-pr', from: 4925, to: 4960 },
];
// sanity anchors
const expect = [[781, 'body { background: #fff'], [4032, '#cb-print-root .cbp {'], [4585, '#print-root .print-doc {']];
for (const [idx, anchor] of expect) {
  if (!lines[idx]?.includes(anchor.replace(/^.*: /, '').slice(0, 20)) && !lines[idx]?.includes('#cb-print-root') && !lines[idx]?.includes('#print-root')) {
    // soft check: warn only, ranges may have drifted
    console.warn(`⚠ anchor line ${idx + 1}: ${JSON.stringify(lines[idx]?.slice(0, 60))}`);
  }
}

const MAP = [
  [/Vazirmatn,\s*Tahoma,\s*sans-serif/gi, 'var(--print-font)'],
  [/#1a1a1a\b/gi, 'var(--print-ink)'],
  [/#333\b/gi, 'var(--print-ink-strong)'],
  [/#444\b/gi, 'var(--print-ink-2)'],
  [/#555\b/gi, 'var(--print-ink-3)'],
  [/#666\b/gi, 'var(--print-ink-4)'],
  [/#777\b/gi, 'var(--print-ink-5)'],
  [/#888\b/gi, 'var(--print-ink-muted)'],
  [/#999\b/gi, 'var(--print-ink-faint)'],
  [/#ccc\b/gi, 'var(--print-line-soft)'],
  [/#ddd\b/gi, 'var(--print-line)'],
  [/#f6f6f6\b/gi, 'var(--print-fill)'],
  [/#171b20\b/gi, 'var(--print-warm-ink)'],
  [/#968b76\b/gi, 'var(--print-warm-line)'],
  [/#d0cabb\b/gi, 'var(--print-warm-line-soft)'],
  [/#0d72a8\b/gi, 'var(--print-accent)'],
  [/#0b6798\b/gi, 'var(--print-accent-deep)'],
];
// paper: only background:#fff patterns (باید کاغذ بماند)
let changed = 0; const leftover = [];
for (const r of ranges) {
  for (let i = r.from - 1; i <= r.to - 1; i++) {
    if (i >= lines.length) break;
    const before = lines[i];
    let line = lines[i];
    for (const [re, to] of MAP) line = line.replace(re, to);
    line = line.replace(/background:\s*#fff(?:fff)?\b/gi, 'background: var(--print-paper)');
    if (line !== before) { lines[i] = line; changed++; console.log(`${r.name}:${i + 1}: ${before.trim().slice(0, 86)} → ${line.trim().slice(0, 70)}`); }
    const rest = line.match(/#[0-9a-fA-F]{3,8}\b/g);
    if (rest && !/rgba\(/.test(line)) for (const hx of rest) if (!/^#(?:[0-9a-fA-F]{8})$/.test(hx)) leftover.push(`${r.name}:${i + 1} ${hx}`);
  }
}
writeFileSync(FILE, lines.join('\n'));
console.log(`\nchanged lines: ${changed}`);
console.log('leftover hex in ranges:', leftover.length ? leftover.join(' | ') : '—');
