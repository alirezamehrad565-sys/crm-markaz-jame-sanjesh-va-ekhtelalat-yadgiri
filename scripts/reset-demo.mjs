/* بازسازی پایگاه دادهٔ دموی محلی از صفر — یک دستور (مرحلهٔ ۶ رودمپ ارائه 1.30)
 *
 * استفاده:
 *   node scripts/reset-demo.mjs                # پاک‌سازی مسیر دادهٔ استاندارد محلی (engine-data) + مایگریشن + سید نمایشی
 *   node scripts/reset-demo.mjs --check        # فقط شمارش‌های پایگاه دمو را می‌خواند (بدون تغییر)
 *   node scripts/reset-demo.mjs --data-dir X   # مسیر دادهٔ دلخواه (پیش‌فرض: <repo>/engine-data — همان مسیر engine.mjs)
 *
 * مسیر استاندارد دادهٔ محلی از scripts/engine/engine-paths.mjs خوانده می‌شود (همان منبع engine.mjs و
 * apply-migrations.mjs). فقط برای محیط دموی محلی است — پاک‌سازی دادهٔ تستِ «واقعی» محیط تولید از راه
 * رویهٔ دستی دیپلوی مالک (سند 1.28.16) انجام می‌شود و ربطی به این اسکریپت ندارد.
 * صفر مایگریشن: migrations موجود از scripts/engine/apply-migrations.mjs اعمال می‌شود و سپس
 * seedDemo از scripts/engine/seed-demo.mjs دادهٔ نمایشی می‌ریزد.
 */
import { existsSync, mkdirSync, rmSync } from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
const { DatabaseSync } = createRequire(import.meta.url)('node:sqlite');
import { REPO_ROOT, d1DiskPath, d1SqlitePath } from './engine/engine-paths.mjs';
import { applyMigrations } from './engine/apply-migrations.mjs';
import { seedDemo } from './engine/seed-demo.mjs';

function parseArgs(argv) {
  const out = { dataDir: path.join(REPO_ROOT, 'engine-data'), check: false };
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === '--data-dir') out.dataDir = argv[i + 1];
    else if (argv[i] === '--check') out.check = true;
  }
  return out;
}

export function demoCounts(dbPath) {
  const db = new DatabaseSync(dbPath, { readOnly: true });
  const one = (sql) => Number(db.prepare(sql).get()?.c ?? 0);
  const counts = {
    staff: one(`SELECT COUNT(*) AS c FROM staff`),
    children: one(`SELECT COUNT(*) AS c FROM students`),
    demo_children: one(`SELECT COUNT(*) AS c FROM students WHERE first_name LIKE 'نمونه — %'`),
    results: one(`SELECT COUNT(*) AS c FROM arcade_results`),
    demo_results: one(`SELECT COUNT(*) AS c FROM arcade_results WHERE group_id LIKE 'demo-%'`),
    invoices: one(`SELECT COUNT(*) AS c FROM finance_invoices WHERE deleted_at IS NULL`),
    invoices_deleted: one(`SELECT COUNT(*) AS c FROM finance_invoices WHERE deleted_at IS NOT NULL`),
    attendance: one(`SELECT COUNT(*) AS c FROM staff_attendance`),
    donations: one(`SELECT COUNT(*) AS c FROM finance_donations`),
  };
  db.close();
  return counts;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const opts = parseArgs(process.argv.slice(2));
  const dbPath = d1SqlitePath(opts.dataDir);

  if (opts.check) {
    if (!existsSync(dbPath)) {
      console.log(`[engine] پایگاه دمو در این مسیر ساخته نشده است — برای ساخت: node scripts/reset-demo.mjs — ${opts.dataDir}`);
    } else {
      const c = demoCounts(dbPath);
      console.log(`[engine] شمارش دموی ${dbPath}:`);
      console.log(`[engine] کاربران: ${c.staff} · کودکان: ${c.children} (نمونه: ${c.demo_children}) · نتایج arcade: ${c.results} (نمونه: ${c.demo_results}) · فاکتور فعال: ${c.invoices} (ابطال‌شده: ${c.invoices_deleted}) · حضور: ${c.attendance} · کمک خانواده: ${c.donations}`);
    }
  } else {
    // بازسازی کامل: پاک‌سازی پوشهٔ d1 (همراه wal/shm) سپس مایگریشن + سید روی مسیر استاندارد
    const disk = d1DiskPath(opts.dataDir);
    if (existsSync(disk)) rmSync(disk, { recursive: true, force: true });
    mkdirSync(opts.dataDir, { recursive: true });
    const mig = applyMigrations(dbPath);
    const seed = seedDemo(dbPath);
    const c = demoCounts(dbPath);
    console.log(`[engine] بازسازی دمو کامل شد: ${mig.appliedCount}/${mig.total} مایگریشن · ${seed.usersCreated} کاربر · ${c.demo_children} کودک نمایشی · ${c.demo_results} نتیجهٔ چندهفته‌ای · ${c.invoices} فاکتور فعال · ${c.attendance} حضور — ${dbPath}`);
    console.log('[engine] ورود دمو: manager / secretary / therapist — رمز ۱۲۳۴ (فقط دموی محلی؛ پاک‌سازی دادهٔ واقعی تولید طبق رویهٔ دستی 1.28.16 مالک است)');
  }
}
