#!/usr/bin/env node
// ممیزی محتوای کتابخانه — اندازه‌گیری عمق بخش‌ها + الگوهای ماشینی (تطبیق فارسیِ قرارداد unslop)
//   node scripts/content-audit.mjs            → جدول ممیزی پیش‌نویس‌ها + لایه‌های JS
// خروجی فقط گزارش است؛ هیچ فایلی را تغییر نمی‌دهد.
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIR = path.join(ROOT, 'library-drafts');

// الگوهای ماشینی — تطبیق فارسیِ دسته‌بندی‌های unslop (formulaic framing / empty uplift /
// unsupported certainty / moralizing recap). تطبیق الگو = مشکوک؛ تأیید فقط با خوانش کارکردی.
const SLOP = [
  { cat: 'framing', re: /در دنیای (امروز|پرسرعت|امروزه)/g },
  { cat: 'framing', re: /همان‌طور که می‌دانید|همان‌گونه که مشخص است/g },
  { cat: 'uplift', re: /(نکتهٔ (مهم|کلیدی|قابل توجه))|(شایان ذکر)|(لازم به ذکر)/g },
  { cat: 'uplift', re: /کلید (موفقیت|یادگیری)|رمز موفقیت/g },
  { cat: 'certainty', re: /(بی‌شک|قطعاً|همواره|هرگز فراموش نکنید|مطمئن باشید که)/g },
  { cat: 'coda', re: /با کمی تلاش|در نهایت .*می‌رسید|به سفری (دلپذیر|موفق)/g },
  { cat: 'generic', re: /(بسیار| really )مهم است که|بسیار مؤثر است|نقش مهمی دارد/g }
];

const SECTIONS = ['۱', '۲', '۳', '۴', '۵', '۶'];

function slopScan(text) {
  const hits = [];
  for (const { cat, re } of SLOP) {
    for (const m of text.matchAll(re)) hits.push(`${cat}:${m[0].slice(0, 24)}`);
  }
  return hits;
}

// ─── لایهٔ پیش‌نویس‌ها ───
const files = readdirSync(DIR).filter((f) => /^\d{2}-[a-z_]+\.md$/.test(f)).sort();
const rows = [];
const sentenceCount = new Map(); // برای یافتن جمله‌های تکراری بین پیش‌نویس‌ها

for (const f of files) {
  const text = readFileSync(path.join(DIR, f), 'utf8');
  const body = text.replace(/^---\n[\s\S]*?\n---\n/, '');
  const secs = [];
  for (const n of SECTIONS) {
    const m = body.match(new RegExp(`##\\s*${n}\\)`));
    if (!m) { secs.push(0); continue; }
    const start = m.index + m[0].length;
    const next = body.slice(start).search(/^## /m);
    secs.push(body.slice(start, next === -1 ? undefined : start + next).trim().length);
  }
  const refCount = (body.match(/^\s*(?:-|\d+\.)\s+\S/gm) ?? []).length; // تقریبی؛ لینت دقیق‌تر است
  const hits = slopScan(body);
  // جمله‌های بلند تکراری (کاندید استاب کاتالوگ) — بیش از ۴۰ نویسه، بین فایل‌ها
  for (const line of body.split('\n')) {
    const s = line.trim();
    if (s.length > 40 && !s.startsWith('#') && !s.startsWith('|') && !s.startsWith('-')) {
      sentenceCount.set(s, (sentenceCount.get(s) ?? 0) + 1);
    }
  }
  rows.push({ f, total: body.length, secs, refs: refCount, slop: hits });
}

console.log('فایل | کل | §۱ | §۲ | §۳ | §۴ | §۵ | §۶ | ماشینی');
let sum = 0, thin = 0, slopTotal = 0;
for (const r of rows) {
  sum += r.total;
  const thinSecs = r.secs.filter((n) => n > 0 && n < 200).length;
  if (thinSecs >= 2) thin++;
  slopTotal += r.slop.length;
  console.log(`${r.f} | ${r.total} | ${r.secs.join(' | ')} | ${r.slop.length}${r.slop.length ? ' ← ' + r.slop.slice(0, 3).join('، ') : ''}`);
}
console.log(`\nمجموع پیش‌نویس: ${rows.length} · میانگین ${Math.round(sum / rows.length)} نویسه · پیش‌نویس با ≥۲ بخش کم‌تر از ۲۰۰ نویسه: ${thin} · نشانه‌های ماشینی: ${slopTotal}`);

const dupes = [...sentenceCount.entries()].filter(([, n]) => n >= 3).sort((a, b) => b[1] - a[1]).slice(0, 8);
console.log('\nجمله‌های تکراری بین ≥۳ پیش‌نویس (استاب کاتالوگ):');
for (const [s, n] of dupes) console.log(`  ×${n} — ${s.slice(0, 70)}`);

// ─── لایهٔ JS (گروه‌ها + بازی‌ها) ───
const jc = readFileSync(path.join(ROOT, 'public/assets/js/library-content.js'), 'utf8');
const noticeBodies = [...jc.matchAll(/body: \[([^\]]+)\]/g)].map((m) => m[1].length);
console.log(`\nlibrary-content.js — متوسط بدنهٔ notice/family: ${Math.round(noticeBodies.reduce((a, b) => a + b, 0) / Math.max(1, noticeBodies.length))} نویسه × ${noticeBodies.length} بلوک`);
console.log('نشانه‌های ماشینی JS:', slopScan(jc).length ? slopScan(jc).join('، ') : 'صفر');
