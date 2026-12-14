#!/usr/bin/env node
// ورود بانک تمرین خروجی‌گرفته از نمونهٔ اصلی به هر سه نمونهٔ مرکز (rahbi/rahgosha/sv).
//
// مصرف:
//   node scripts/import-exercise-bank.mjs /tmp/exercise-bank.sql
//
// با CLOUDFLARE_API_TOKEN/CLOUDFLARE_ACCOUNT_ID اکانت سه‌گانهٔ مرکزها اجرا شود
// (همان محیطی که wrangler.rahbi.toml با آن دیپلوی می‌شود). درج‌ها INSERT OR IGNORE است —
// اجرای تکراری ردیف تازه نمی‌سازد و دادهٔ محلی را بازنویسی نمی‌کند.
import { execFileSync } from 'node:child_process';
import { readFileSync, mkdtempSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

const FILE = process.argv[2];
if (!FILE) {
  console.error('مصرف: node scripts/import-exercise-bank.mjs <فایل SQL بانک>');
  process.exit(1);
}

const TARGETS = ['rahbi-cog-db', 'rahgosha-cog-db', 'sv-cog-db'];
const opts = { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, timeout: 900_000 };
const raw = readFileSync(FILE, 'utf8');
const work = mkdtempSync(join(tmpdir(), 'bank-'));

// created_by خروجی با جای‌نگهدار آمده — در هر مرکز به مدیرِ همان مرکز نگاشت می‌شود
function managerId(db) {
  const out = execFileSync(
    'npx',
    ['wrangler', 'd1', 'execute', db, '--remote', '--json', '--command',
     "SELECT id FROM staff WHERE role='manager' ORDER BY created_at LIMIT 1"],
    opts
  );
  const id = JSON.parse(out)?.[0]?.results?.[0]?.id;
  if (!id) throw new Error(`${db}: حساب مدیر پیدا نشد`);
  return id;
}

for (const db of TARGETS) {
  const mid = managerId(db);
  const sql = raw.replaceAll("'__CENTER_MANAGER__'", `'${mid}'`);
  const f = join(work, `${db}.sql`);
  writeFileSync(f, sql, 'utf8');
  execFileSync('npx', ['wrangler', 'd1', 'execute', db, '--remote', '--file', f], opts);
  const out = execFileSync(
    'npx',
    ['wrangler', 'd1', 'execute', db, '--remote', '--json', '--command',
     'SELECT (SELECT COUNT(*) FROM exercises WHERE deleted_at IS NULL) ex, (SELECT COUNT(*) FROM exercise_attachments) at, (SELECT COUNT(*) FROM exercise_file_chunks) ch, (SELECT COUNT(DISTINCT id) FROM game_packages) gp'],
    opts
  );
  const r = JSON.parse(out)?.[0]?.results?.[0] ?? {};
  console.log(`✓ ${db} (مدیر=${mid}) — کارت‌های زنده: ${r.ex} | پیوست: ${r.at} | قطعهٔ فایل: ${r.ch} | بستهٔ بازی: ${r.gp}`);
}
