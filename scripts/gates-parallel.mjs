#!/usr/bin/env node
// رانر موازی گیت‌های محلی — موج ۱.۲۷.۱۶۵
// هدف: کوتاه‌کردن دیوار زمانی گیت موج؛ گیت‌های مستقل هم‌زمان اجرا می‌شوند و خلاصه زمانی چاپ می‌شود.
// کاربرد:
//   npm run gates:parallel                     (همه گیت‌های پیش‌فرض)
//   npm run gates:parallel -- --skip vitest    (همه به‌جز آزمون کامل)
//   npm run gates:parallel -- --only vitest,qa-games
//   npm run gates:parallel -- --list
// خروجی هر گیت بافر می‌شود؛ در شکست، ۲۰ خط آخر چاپ می‌شود. خروج کل = ناموفق اگر هر گیت سرخ شد.
import { spawn } from 'node:child_process';
import os from 'node:os';

const ROOT = new URL('..', import.meta.url).pathname.replace(/\/$/, '');

// ترتیب = طولانی‌ترین اول (LPT) تا دو هسته ماشین اشباع بماند
const GATES = [
  { name: 'vitest', cmd: 'npx', args: ['vitest', 'run', '--reporter=dot'], heavy: true },
  { name: 'qa-games', cmd: 'npm', args: ['run', 'qa:games', '--', '--skip-vitest'] },
  { name: 'typecheck', cmd: 'npm', args: ['run', 'typecheck'] },
  { name: 'sec-audit', cmd: 'node', args: ['scripts/sec-audit.mjs'] },
  { name: 'bundle-smoke', cmd: 'npm', args: ['run', 'smoke:games'] },
  { name: 'desktop-check', cmd: 'npm', args: ['run', 'desktop:check'] },
  { name: 'contrast', cmd: 'node', args: ['scripts/contrast-check.mjs'] },
  { name: 'ui-voice', cmd: 'node', args: ['scripts/ui-voice-check.mjs'] },
  { name: 'complexity', cmd: 'node', args: ['scripts/complexity-bench.mjs', '--gate'] },
  { name: 'csp-hash', cmd: 'npm', args: ['run', 'check:csp-hash'] },
  { name: 'migrations-doc', cmd: 'npm', args: ['run', 'check:migrations-doc'] },
  { name: 'check-versions', cmd: 'node', args: ['scripts/check-versions.mjs'] },
  { name: 'presentation-ux', cmd: 'node', args: ['scripts/check-presentation-ux.mjs'] }
];

function parseArgs(argv) {
  const pick = (flag) => {
    const i = argv.indexOf(flag);
    return i >= 0 ? (argv[i + 1] ?? '').split(',').map((s) => s.trim()).filter(Boolean) : null;
  };
  return { only: pick('--only'), skip: pick('--skip'), list: argv.includes('--list') };
}

function selectGates({ only, skip }) {
  if (only) {
    const unknown = only.filter((n) => !GATES.some((g) => g.name === n));
    if (unknown.length) throw new Error(`گیت ناشناخته: ${unknown.join(', ')} — با --list ببینید`);
    return GATES.filter((g) => only.includes(g.name));
  }
  if (skip) {
    const unknown = skip.filter((n) => !GATES.some((g) => g.name === n));
    if (unknown.length) throw new Error(`گیت ناشناخته: ${unknown.join(', ')} — با --list ببینید`);
    return GATES.filter((g) => !skip.includes(g.name));
  }
  return GATES;
}

function runGate(gate) {
  return new Promise((resolve) => {
    const started = Date.now();
    const child = spawn(gate.cmd, gate.args, { cwd: ROOT, env: process.env });
    let out = '';
    child.stdout.on('data', (d) => { out += d; if (out.length > 400000) out = out.slice(-400000); });
    child.stderr.on('data', (d) => { out += d; if (out.length > 400000) out = out.slice(-400000); });
    child.on('close', (code) => resolve({ gate, code, out, ms: Date.now() - started }));
  });
}

function fmtMs(ms) {
  const s = Math.round(ms / 100) / 10;
  return `${String(s).replace('.', '٫')} ثانیه`;
}

function tailLines(text, n) {
  const lines = text.split('\n').filter((l) => l.trim().length > 0);
  return lines.slice(-n).join('\n');
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.list) {
    for (const g of GATES) console.log(`${g.name.padEnd(14)} ${g.cmd} ${g.args.join(' ')}`);
    return;
  }
  const gates = selectGates(opts);
  const workers = Math.max(1, Math.min(os.cpus().length, gates.length));
  const startedAll = Date.now();
  console.log(`── گیت‌های موازی (${gates.length} گیت روی ${workers} کارگر) ──`);
  const pending = [...gates];
  const running = new Set();
  const done = [];
  const onDone = (r) => {
    running.delete(r.gate.name);
    done.push(r);
    const mark = r.code === 0 ? 'سبز' : 'سرخ';
    console.log(`[${mark}] ${r.gate.name} — ${fmtMs(r.ms)}`);
  };
  while (pending.length > 0 || running.size > 0) {
    while (running.size < workers && pending.length > 0) {
      const gate = pending.shift();
      running.add(gate.name);
      runGate(gate).then(onDone);
    }
    await new Promise((res) => setTimeout(res, 150));
  }
  const wall = Date.now() - startedAll;
  const failed = done.filter((r) => r.code !== 0);
  console.log('── خلاصه ──');
  for (const r of [...done].sort((a, b) => b.ms - a.ms)) {
    console.log(`${r.gate.name.padEnd(14)} ${r.code === 0 ? 'سبز' : 'سرخ'}  ${fmtMs(r.ms)}`);
  }
  console.log(`دیوار زمانی: ${fmtMs(wall)}`);
  for (const r of failed) {
    console.log(`─── ۲۰ خط آخر ${r.gate.name} ───`);
    console.log(tailLines(r.out, 20));
  }
  if (failed.length > 0) {
    console.error(`گیت‌های سرخ: ${failed.map((r) => r.gate.name).join('، ')}`);
    process.exit(1);
  }
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
