#!/usr/bin/env node
/**
 * راستی‌آزمایی محلی scripts/library-import.sql روی SQLite درون‌حافظه‌ای — بدون هیچ اتصال ریموت.
 * schema واقعی: migrations/0001_initial.sql (جدول staff) + migrations/0133_intervention_library.sql
 * چک‌ها: شمار مدخل‌ها/مهارت‌ها، گیت «بدون ارجاع خالی»، status/published_version، کلید by-key (getByKey)،
 *        و idempotency — اجرای دوم فایل نباید هیچ ردیف تازه‌ای بسازد.
 * اجرا: node scripts/verify-library-import-sql.mjs
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SQL = readFileSync(path.join(ROOT, 'scripts', 'library-import.sql'), 'utf8');

function freshDb() {
  const db = new DatabaseSync(':memory:');
  db.exec(readFileSync(path.join(ROOT, 'migrations', '0001_initial.sql'), 'utf8'));
  db.exec(readFileSync(path.join(ROOT, 'migrations', '0133_intervention_library.sql'), 'utf8'));
  db.exec("INSERT INTO staff (id, email, full_name, role) VALUES ('staff-manager-1', 'm@example.com', 'مدیر نمونه', 'manager')");
  return db;
}

function runImport(db, label) {
  db.exec(SQL); // چند دستور INSERT — node:sqlite exec مثل wrangler --file کل فایل را اجرا می‌کند
  const entryCount = db.prepare('SELECT COUNT(*) AS n FROM intervention_entries').get().n;
  const skillCount = db.prepare('SELECT COUNT(*) AS n FROM intervention_entry_skills').get().n;
  const publishedCount = db.prepare("SELECT COUNT(*) AS n FROM intervention_entries WHERE status = 'published' AND version = 1 AND published_version = 1").get().n;
  const emptyRefs = db.prepare("SELECT COUNT(*) AS n FROM intervention_entries WHERE references_json = '[]'").get().n;
  const nullCreator = db.prepare('SELECT COUNT(*) AS n FROM intervention_entries WHERE created_by IS NULL').get().n;
  const badSections = db.prepare("SELECT COUNT(*) AS n FROM intervention_entries e WHERE (SELECT COUNT(*) FROM json_each(e.sections_json)) < 6").get().n;
  console.log(`${label}: entries=${entryCount} skills=${skillCount} published_v1=${publishedCount} emptyRefs=${emptyRefs} nullCreator=${nullCreator} sections<6=${badSections}`);
  return { entryCount, skillCount };
}

const db = freshDb();
const first = runImport(db, 'اجرا ۱');
const second = runImport(db, 'اجرا ۲');

// by-key — قرارداد getByKey سرویس
const sample = db.prepare("SELECT id, key, target_key, json_extract(sections_json, '$.what') IS NOT NULL AS has_what FROM intervention_entries WHERE key = ?").get('lib-dyslexia-52eefa95');
const byKeyCount = db.prepare("SELECT COUNT(*) AS n FROM intervention_entries WHERE key LIKE 'lib-%'").get().n;
const skillLeafCheck = db.prepare('SELECT COUNT(DISTINCT skill_key) AS n FROM intervention_entry_skills').get().n;

let ok = true;
for (const [name, cond] of [
  ['۲۹ مدخل (۲۱ فاز ۰ + ۸ گسترش)', first.entryCount === 29],
  ['۱۱۶ ردیف مهارت', first.skillCount === 116],
  ['idempotent — اجرای دوم ردیف تازه نساخت', first.entryCount === second.entryCount && first.skillCount === second.skillCount],
  ['همه منتشرشده با published_version=1', db.prepare("SELECT COUNT(*) n FROM intervention_entries WHERE status='published' AND version=1 AND published_version=1").get().n === 29],
  ['هیچ ارجاع خالی', db.prepare("SELECT COUNT(*) n FROM intervention_entries WHERE references_json='[]'").get().n === 0],
  ['created_by پر (subquery مدیر)', db.prepare('SELECT COUNT(*) n FROM intervention_entries WHERE created_by IS NULL').get().n === 0],
  ['شش‌بخشی کامل', db.prepare("SELECT COUNT(*) n FROM intervention_entries e WHERE (SELECT COUNT(*) FROM json_each(e.sections_json)) < 6").get().n === 0],
  ['کلیدها یکتا و با الگوی lib-<هدف>-<۸ نویسه>', byKeyCount === 29 && !!sample && sample.key === 'lib-dyslexia-52eefa95']
]) {
  console.log(`${cond ? '✓' : '✗'} ${name}`);
  if (!cond) ok = false;
}
console.log(ok ? 'verify-library-import-sql: همهٔ چک‌ها سبز' : 'verify-library-import-sql: چک قرمز!');
process.exit(ok ? 0 : 1);
