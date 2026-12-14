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

const FILE = process.argv[2];
if (!FILE) {
  console.error('مصرف: node scripts/import-exercise-bank.mjs <فایل SQL بانک>');
  process.exit(1);
}

const TARGETS = ['rahbi-cog-db', 'rahgosha-cog-db', 'sv-cog-db'];
const opts = { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, timeout: 300_000 };

for (const db of TARGETS) {
  execFileSync('npx', ['wrangler', 'd1', 'execute', db, '--remote', '--file', FILE], opts);
  const out = execFileSync(
    'npx',
    ['wrangler', 'd1', 'execute', db, '--remote', '--json', '--command',
     'SELECT (SELECT COUNT(*) FROM exercises WHERE deleted_at IS NULL) ex, (SELECT COUNT(*) FROM exercise_packages) pk, (SELECT COUNT(DISTINCT id) FROM game_packages) gp'],
    opts
  );
  const r = JSON.parse(out)?.[0]?.results?.[0] ?? {};
  console.log(`✓ ${db} — کارت‌های زنده: ${r.ex} | بستهٔ تمرین: ${r.pk} | بستهٔ بازی: ${r.gp}`);
}
