#!/usr/bin/env node
/**
 * ممیزی بانک تمرین — استخراج فقط-SELECT از D1 پروداکشن (سند مهاجرت §۶)
 *
 * زمینه: از سندباکس فعلی دسترسی به D1 پروداکشن نیست (wrangler لاگین نیست و API زنده روی 401 است)؛
 * بنابراین docs/EXERCISE-BANK-AUDIT.md خانه‌های واقعی را «نیازمند بررسی» گذاشته است. این اسکریپت
 * همان استخراج است و هر وقت اعتبار (CLOUDFLARE_API_TOKEN یا wrangler login) آماده باشد، گزارش
 * مارک‌داون §۶ را چاپ می‌کند تا در سند ممیزی جای‌گذاری شود — هیچ مقداری را حدس نمی‌زند.
 *
 * اجرا:  node scripts/exercise-bank-inventory.mjs
 *       CLOUDFLARE_API_TOKEN=... node scripts/exercise-bank-inventory.mjs
 * امنیت: فقط SELECT — هیچ write/delete/DDL در خروجی نیست.
 */
import { execFileSync } from 'node:child_process';

const QUERIES = [
  ['وضعیت رکوردها (منتشر=1/پیش‌نویس=0 — جدول exercises ستون status ندارد)', `SELECT published, COUNT(*) AS n FROM exercises WHERE deleted_at IS NULL GROUP BY published`],
  ['حذف‌شده‌های نرم (خارج از بانک)', `SELECT COUNT(*) AS n FROM exercises WHERE deleted_at IS NOT NULL`],
  ['توزیع نوع تمرین (format)', `SELECT format, COUNT(*) AS n FROM exercises WHERE deleted_at IS NULL GROUP BY format ORDER BY n DESC`],
  ['توزیع مخاطب (ستون 0138 — فعلاً معمولاً خالی)', `SELECT audience, COUNT(*) AS n FROM exercises WHERE deleted_at IS NULL AND audience IS NOT NULL AND audience != '' GROUP BY audience ORDER BY n DESC`],
  ['توزیع پایه تحصیلی (برچسب‌های واقعی ستون grade)', `SELECT t.name, COUNT(DISTINCT et.exercise_id) AS n FROM exercise_tags et JOIN tags t ON t.id = et.tag_id JOIN exercises e ON e.id = et.exercise_id WHERE e.deleted_at IS NULL AND t.category = 'grade' GROUP BY t.name ORDER BY n DESC`],
  ['توزیع برچسب اختلال (ستون disorder)', `SELECT t.name, COUNT(DISTINCT et.exercise_id) AS n FROM exercise_tags et JOIN tags t ON t.id = et.tag_id JOIN exercises e ON e.id = et.exercise_id WHERE e.deleted_at IS NULL AND t.category = 'disorder' GROUP BY t.name ORDER BY n DESC`],
  ['تمرین‌های بدون هدف (پیوند درخت ندارند)', `SELECT COUNT(*) AS n FROM exercises e WHERE e.deleted_at IS NULL AND NOT EXISTS (SELECT 1 FROM exercise_focus_links efl WHERE efl.exercise_id = e.id)`],
  ['تمرین‌های بدون توضیح کوتاهِ کافی (<۲۰ نویسه)', `SELECT COUNT(*) AS n FROM exercises WHERE deleted_at IS NULL AND (description IS NULL OR length(trim(description)) < 20)`],
  ['تمرین‌های بدون روش اجرا (ستون 0138)', `SELECT COUNT(*) AS n FROM exercises WHERE deleted_at IS NULL AND (method IS NULL OR length(trim(method)) < 20)`],
  ['عنوان‌های تکراری (نامزد دوباره‌کاری)', `SELECT lower(title) AS title, COUNT(*) AS n FROM exercises WHERE deleted_at IS NULL GROUP BY lower(title) HAVING n > 1 ORDER BY n DESC`],
  ['پوشش هر کلید درخت هدف (برای مقایسه با درخت کامل کد)', `SELECT focus_key, COUNT(DISTINCT exercise_id) AS n FROM exercise_focus_links GROUP BY focus_key ORDER BY n DESC`],
  ['مدت تقریبی ثبت‌شده (ستون 0138)', `SELECT COUNT(*) AS n FROM exercises WHERE deleted_at IS NULL AND duration_minutes IS NOT NULL`]
];

function runQuery(sql) {
  const opts = { encoding: 'utf8', maxBuffer: 32 * 1024 * 1024, timeout: 120_000 };
  let out;
  try {
    // بدون shell — SQL پرانتز/گلوشن دارد و زیر sh می‌شکند
    out = execFileSync('npx', ['wrangler', 'd1', 'execute', 'center-system-db', '--remote', '--json', '--command', sql], opts);
  } catch (e) {
    // fallback برای نصب‌هایی که npx مستقیم در execFile نمی‌افتد — SQL به‌صورت $1 نقل‌قول‌شده می‌گذرد
    if (e.code !== 'ENOENT') throw e;
    out = execFileSync('sh', ['-c', 'npx wrangler d1 execute center-system-db --remote --json --command "$1"', 'sh', sql], opts);
  }
  const parsed = JSON.parse(out);
  const rows = parsed?.[0]?.results ?? parsed?.results ?? [];
  return rows;
}

console.log('# ممیزی زندهٔ بانک تمرین — خروجی scripts/exercise-bank-inventory.mjs');
console.log(`تاریخ اجرا: ${new Date().toISOString().slice(0, 10)} — فقط-SELECT روی D1 پروداکشن\n`);
for (const [title, sql] of QUERIES) {
  console.log(`## ${title}\n`);
  try {
    const rows = runQuery(sql);
    if (rows.length === 0) {
      console.log('- (بدون ردیف — صفر یا خالی)\n');
      continue;
    }
    const cols = Object.keys(rows[0]);
    console.log(`| ${cols.join(' | ')} |`);
    console.log(`| ${cols.map(() => '---').join(' | ')} |`);
    for (const r of rows) console.log(`| ${cols.map((c) => String(r[c] ?? '')).join(' | ')} |`);
    console.log('');
  } catch (err) {
    console.log(`- خطا در اجرا: ${String(err.message).split('\n')[0]} — خانهٔ مرتبط در سند ممیزی «نیازمند بررسی» می‌ماند\n`);
  }
}
console.log('یادداشت: مقایسهٔ «پوشش هر کلید درخت» با درخت کامل کد (۴ ستون / ۱۹ حوزه / ۵۳ برگ — src/domain/exercise-bank/focus.ts) انجام شود؛ کلیدهای بی‌تمرین = خانه‌های «بدون پوشش» ماتریس سند مهاجرت §۵.');
