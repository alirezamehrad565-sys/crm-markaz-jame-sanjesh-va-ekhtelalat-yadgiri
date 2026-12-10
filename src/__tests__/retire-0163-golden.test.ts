import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import {
  buildRetire0163Sql,
  RETIRE_BANK_IDS,
  AUDIT_ROWS,
  LEDGER_MAX,
} from '../../scripts/make-retire-0163.mjs';

const { DatabaseSync } = createRequire(import.meta.url)('node:sqlite') as typeof import('node:sqlite');

const MIGRATION = join(__dirname, '../../migrations/0163_retire_gonogo_bank.sql');

const DDL = `CREATE TABLE game_packages (
  id TEXT NOT NULL,
  version TEXT NOT NULL,
  title_fa TEXT NOT NULL,
  evidence_level TEXT NOT NULL CHECK (evidence_level IN ('A','B','C')),
  dose_json TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','review','published','retired')),
  body_json TEXT NOT NULL,
  reviewed_by TEXT,
  reviewed_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (id, version)
);`;

/** عکس واقعی D1 تولیدی در لحظهٔ ممیزی — ردیف‌ها عیناً از AUDIT_ROWS مولد می‌آیند */
const SEED_ROWS: Array<[string, string, string]> = AUDIT_ROWS.map(
  (r) => [r.id, r.version, r.status] as [string, string, string],
);

type SqliteDb = InstanceType<typeof import('node:sqlite').DatabaseSync>;

function freshDb(): SqliteDb {
  const db = new DatabaseSync(':memory:');
  db.exec(DDL);
  const stmt = db.prepare(
    `INSERT OR IGNORE INTO game_packages (id, version, title_fa, evidence_level, dose_json, status, body_json)
     VALUES (?, ?, 'عنوان آزمون', 'B', '{}', ?, '{}')`,
  );
  for (const [id, version, status] of SEED_ROWS) stmt.run(id, version, status);
  return db;
}

const rowsOf = (db: SqliteDb) =>
  db.prepare('SELECT id, version, status FROM game_packages ORDER BY id, version').all() as Array<{
    id: string;
    version: string;
    status: string;
  }>;

describe('گیت طلایی retire موج حکم کامل بازی‌ها — 0163_retire_gonogo_bank.sql ↔ make-retire-0163.mjs', () => {
  it('خروجی مولد هم‌بایت با فایل مایگریشن 0163 است', () => {
    expect(buildRetire0163Sql()).toBe(readFileSync(MIGRATION, 'utf8'));
  });

  it('مولد قطعی است — دو اجرای پیاپی یک رشته می‌سازند و از زمانه/تصادف استفاده نمی‌کنند', () => {
    const a = buildRetire0163Sql();
    const b = buildRetire0163Sql();
    expect(a).toBe(b);
    expect(a).not.toContain('new Date');
    expect(a).not.toContain('Math.random');
  });

  it('سربرگ مایگریشن 0163 است و دفتر ریموت (بند ۷ RULES.md) را ثبت می‌کند', () => {
    const sql = buildRetire0163Sql();
    expect(sql.startsWith('-- 0163')).toBe(true);
    expect(sql).toContain('0163_retire_gonogo_bank.sql');
    expect(LEDGER_MAX).toBe('0162_game_session_link_jti.sql');
  });

  it('قرارداد retire — بخش اجرایی فقط UPDATE است؛ بدون حذف/درج/تعریف/تراکنش', () => {
    const executable = buildRetire0163Sql()
      .split('\n')
      .filter((l) => !l.trim().startsWith('--'))
      .join('\n');
    expect(executable).toContain('UPDATE game_packages');
    expect(executable).not.toContain('DELETE');
    expect(executable).not.toContain('INSERT');
    expect(executable).not.toContain('ALTER');
    expect(executable).not.toContain('CREATE');
    expect(executable).not.toContain('BEGIN');
    expect(executable).not.toContain('COMMIT');
  });

  it('هدف دقیق — دو بانک گو/نوگو و قطار حساب، با تمام نسخه‌ها و فقط منتشرها', () => {
    expect(RETIRE_BANK_IDS).toEqual(['attention2', 'mathfacts1']);
    const sql = buildRetire0163Sql();
    expect(sql).toContain("WHERE id IN ('attention2', 'mathfacts1')");
    expect(sql).toContain("AND status = 'published'");
  });

  it('اجرای واقعی روی SQLite — فقط ردیف‌های publishedِ دو بانک قطع می‌شوند و بقیه سالم می‌مانند', () => {
    const db = freshDb();
    db.exec(buildRetire0163Sql());
    const rows = rowsOf(db);
    for (const r of rows) {
      if (RETIRE_BANK_IDS.includes(r.id)) {
        expect(r.status).toBe('retired');
      } else {
        expect(r.status).toBe(AUDIT_ROWS.find((a) => a.id === r.id && a.version === r.version)?.status);
      }
    }
    const retired = rows.filter((r) => r.status === 'retired');
    expect(retired).toHaveLength(
      AUDIT_ROWS.filter((r) => RETIRE_BANK_IDS.includes(r.id)).length +
        AUDIT_ROWS.filter((r) => r.status === 'retired' && !RETIRE_BANK_IDS.includes(r.id)).length,
    );
  });

  it('اجرای دوباره بی‌اثر است — idempotency صفر تغییر', () => {
    const db = freshDb();
    db.exec(buildRetire0163Sql());
    const first = rowsOf(db);
    db.exec(buildRetire0163Sql());
    expect(rowsOf(db)).toEqual(first);
  });

  it('تجویز قفل‌برنسخه — ردیف بازنشسته برای loadPackage بدون فیلتر وضعیت خوانده می‌شود', () => {
    // قرارداد 0145/0152: resolveLink بسته را با id+version بدون فیلتر status می‌خواند؛
    // این آزمون همان معنا را روی ردیف‌ها می‌بندد — ردیف هست و status retired است.
    const db = freshDb();
    db.exec(buildRetire0163Sql());
    const row = db
      .prepare("SELECT status FROM game_packages WHERE id = 'attention2' AND version = '1.3.0'")
      .get() as { status: string };
    expect(row.status).toBe('retired');
    expect(row.status).toBeTruthy();
  });
});
