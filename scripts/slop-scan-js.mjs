#!/usr/bin/env node
// Slop scan adapted from Hallmark gates for the vanilla-JS SPA layer.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = '/home/z/my-project/repo/public/assets/js';
const findings = [];

const EMOJI = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{FE0F}\u{2705}\u{274C}\u{2B50}]/u;
const FA_BUZZ = /(هوشمند|شگفت\u200cانگیز|شگفت‌انگیز|فوق\u200cالعاده|فوق‌العاده|قدرت\u200cمند|بی\u200cنظیر|بی‌نظیر|عالی\u200cترین|بهترین\u200cهای|انقلاب|سحر\u200cآمیز|جادویی|پیشرفته\u200cترین)/;
const EN_BUZZ = /\b(seamless|robust|empower|supercharge|elevate|effortless|unlock|unleash|next-generation|world-class|best-in-class|cutting-edge|revolutionary)\b/i;
const MIDDOT = /[«»]?\s*[·•]\s*/;
const ARROW_GLUED = /(button|btn|link|href)[^>]*>[^<{]*[→←»«]/;
const GRADIENT = /linear-gradient|radial-gradient|conic-gradient/i;
const INLINE_STYLE = /style\s*=\s*["'`]([^"'`]{25,})["'`]/;
const TRANSITION_ALL = /transition\s*:\s*all/i;
const HE = /&#\d+;|[\u{1F600}-\u{1F64F}]/u;
const PLACEHOLDER = /(لورم|Lorem|lorem|TODO|FIXME|XXX|placeholder|دمو\s*فیک|نمونه\u200cی\s*فیک)/;

function walk(dir) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) walk(p);
    else if (e.name.endsWith('.js')) scan(p);
  }
}

function scan(file) {
  const src = readFileSync(file, 'utf8');
  const lines = src.split('\n');
  lines.forEach((line, i) => {
    const n = file.replace(ROOT + '/', '') + ':' + (i + 1);
    if (EMOJI.test(line)) findings.push(['30a emoji-in-icon/copy', n, line.trim().slice(0, 160)]);
    if (FA_BUZZ.test(line)) findings.push(['19 fa-buzzword', n, line.trim().slice(0, 160)]);
    if (EN_BUZZ.test(line)) findings.push(['19 en-buzzword', n, line.trim().slice(0, 160)]);
    if (PLACEHOLDER.test(line)) findings.push(['19/46 placeholder', n, line.trim().slice(0, 160)]);
    if (GRADIENT.test(line) && !/svg|chart|arcade|play/.test(file)) findings.push(['2/29 gradient', n, line.trim().slice(0, 160)]);
    const m = line.match(INLINE_STYLE);
    if (m && !/width|height|left|top|transform|translate|background-image|flex-basis|max-width|min-width|object|grid-template|--|px\)|%|deg|svg|path|stroke|fill/.test(m[1])) {
      findings.push(['48 inline-style magic', n, m[0].slice(0, 160)]);
    }
    if (TRANSITION_ALL.test(line)) findings.push(['10a transition:all', n, line.trim().slice(0, 160)]);
    if (/·|•/.test(line) && /title|label|meta|head|html|join|text|push|`|"/.test(line)) findings.push(['63 middot-sep', n, line.trim().slice(0, 160)]);
  });
}

walk(ROOT);
const byType = {};
for (const f of findings) (byType[f[0]] ??= []).push(f);
for (const [t, list] of Object.entries(byType).sort((a, b) => b[1].length - a[1].length)) {
  console.log(`\n### ${t} — ${list.length}`);
  for (const [, n, ev] of list.slice(0, 12)) console.log(' ', n, ev);
}
console.log('\nTOTAL', findings.length);
