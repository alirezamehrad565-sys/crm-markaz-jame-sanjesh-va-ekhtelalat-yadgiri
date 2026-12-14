#!/usr/bin/env node
// خروجی بانک تمرین (محتوای authored: کارت‌ها + برچسب‌ها + پیوندهای هدف + بسته‌ها + فایل‌ها)
// از نمونهٔ اصلی (center-system-db) به شکل SQL قابل‌درج برای نمونه‌های مرکز.
//
// مصرف:
//   CLOUDFLARE_API_TOKEN=<توکن اکانت اصلی> CLOUDFLARE_ACCOUNT_ID=<شناسه اکانت اصلی> \
//     node scripts/export-exercise-bank.mjs [--db center-system-db] [--out /tmp/exercise-bank.sql]
//
// فقط-SELECT؛ هیچ ردیفی تغییر نمی‌کند. دادهٔ کاربران (دانش‌آموز/ارسالی/محولات) خروجی نمی‌شود.
import { execFileSync } from 'node:child_process';
import { statSync, writeFileSync } from 'node:fs';

const DB = process.argv.includes('--db')
  ? process.argv[process.argv.indexOf('--db') + 1]
  : 'center-system-db';
const OUT = process.argv.includes('--out')
  ? process.argv[process.argv.indexOf('--out') + 1]
  : '/tmp/exercise-bank.sql';

// ترتیب مهم است: والد قبل از فرزند
const TABLES = [
  ['tags', 'SELECT * FROM tags ORDER BY id'],
  ['exercises', 'SELECT * FROM exercises WHERE deleted_at IS NULL ORDER BY id'],
  ['exercise_tags', 'SELECT et.* FROM exercise_tags et JOIN exercises e ON e.id = et.exercise_id WHERE e.deleted_at IS NULL ORDER BY et.exercise_id, et.tag_id'],
  ['exercise_focus_links', 'SELECT efl.* FROM exercise_focus_links efl JOIN exercises e ON e.id = efl.exercise_id WHERE e.deleted_at IS NULL ORDER BY efl.exercise_id'],
  ['exercise_packages', 'SELECT * FROM exercise_packages ORDER BY id'],
  ['exercise_package_items', 'SELECT * FROM exercise_package_items ORDER BY package_id, position'],
  ['exercise_package_tags', 'SELECT * FROM exercise_package_tags ORDER BY package_id, tag_id'],
  ['exercise_attachments', 'SELECT ea.* FROM exercise_attachments ea JOIN exercises e ON e.id = ea.exercise_id WHERE e.deleted_at IS NULL ORDER BY ea.exercise_id, ea.id'],
  ['exercise_files', "SELECT DISTINCT f.* FROM exercise_files f JOIN exercise_attachments a ON a.file_key = f.key JOIN exercises e ON e.id = a.exercise_id WHERE e.deleted_at IS NULL ORDER BY f.key"],
  ['exercise_file_chunks', "SELECT DISTINCT c.* FROM exercise_file_chunks c JOIN exercise_attachments a ON a.file_key = c.key JOIN exercises e ON e.id = a.exercise_id WHERE e.deleted_at IS NULL ORDER BY c.key, c.seq"],
];

function sqlValue(v) {
  if (v === null || v === undefined) return 'NULL';
  if (typeof v === 'number') return String(v);
  if (typeof v === 'object') return `'${JSON.stringify(v).replaceAll("'", "''")}'`;
  return `'${String(v).replaceAll("'", "''")}'`;
}

function runQuery(sql) {
  const opts = { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, timeout: 180_000 };
  const out = execFileSync('npx', ['wrangler', 'd1', 'execute', DB, '--remote', '--json', '--command', sql], opts);
  const parsed = JSON.parse(out);
  return parsed?.[0]?.results ?? [];
}

const parts = [
  `-- بانک تمرین — خروجی از ${DB} (${new Date().toISOString().slice(0, 10)})`,
  '-- درج در نمونه‌های مرکز: node scripts/import-exercise-bank.mjs /tmp/exercise-bank.sql',
  'BEGIN;',
];
const summary = [];
for (const [table, query] of TABLES) {
  const rows = runQuery(query);
  summary.push(`${table}: ${rows.length}`);
  for (const r of rows) {
    const cols = Object.keys(r);
    parts.push(
      `INSERT OR IGNORE INTO ${table} (${cols.join(', ')}) VALUES (${cols.map((c) => sqlValue(r[c])).join(', ')});`
    );
  }
}
parts.push('COMMIT;');
writeFileSync(OUT, parts.join('\n') + '\n', 'utf8');
console.log(`✓ ${OUT} — bytes: ${statSync(OUT).size}`);
console.log('  ' + summary.join(' | '));
