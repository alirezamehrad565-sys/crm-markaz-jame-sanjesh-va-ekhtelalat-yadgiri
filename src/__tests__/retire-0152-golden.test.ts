import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import {
  buildRetire0152Sql,
  KEEP_ROWS,
  RETIRE_TARGETS,
  ALREADY_RETIRED,
  AUDIT_ROWS,
  LEDGER_MAX,
} from '../../scripts/make-retire-0152.mjs';

const { DatabaseSync } = createRequire(import.meta.url)('node:sqlite') as typeof import('node:sqlite');

const MIGRATION = join(__dirname, '../../migrations/0152_retire_schulte_simon.sql');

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

const statusOf = (db: SqliteDb, id: string, version: string): string =>
  (db.prepare('SELECT status FROM game_packages WHERE id = ? AND version = ?').get(id, version) as { status: string })
    .status;

const countOf = (db: SqliteDb, status: string): number =>
  (db.prepare('SELECT COUNT(*) AS n FROM game_packages WHERE status = ?').get(status) as { n: number }).n;

describe('گیت طلایی retire موج کپی — 0152_retire_schulte_simon.sql ↔ make-retire-0152.mjs', () => {
  it('خروجی مولد هم‌بایت با فایل مایگریشن 0152 است', () => {
    expect(buildRetire0152Sql()).toBe(readFileSync(MIGRATION, 'utf8'));
  });

  it('مولد قطعی است — دو اجرای پیاپی یک رشته می‌سازند و از زمانه/تصادف استفاده نمی‌کنند', () => {
    const a = buildRetire0152Sql();
    const b = buildRetire0152Sql();
    expect(a).toBe(b);
    expect(a).not.toContain('new Date');
    expect(a).not.toContain('Math.random');
  });

  it('سربرگ مایگریشن 0152 است و دفتر ریموت (بند ۷ RULES.md) را ثبت می‌کند', () => {
    const sql = buildRetire0152Sql();
    expect(sql.startsWith('-- 0152')).toBe(true);
    expect(sql).toContain('0152_retire_schulte_simon.sql');
    expect(LEDGER_MAX).toBe('0151_mathfacts_bank.sql');
  });

  it('قرارداد retire — بخش اجرایی فقط UPDATE است؛ بدون حذف/درج/تعریف/تراکنش', () => {
    const executable = buildRetire0152Sql()
      .split('\n')
      .filter((l) => !l.trim().startsWith('--'))
      .join('\n');
    expect(executable.trim()).toMatch(/^UPDATE game_packages/);
    expect(executable).not.toMatch(/\bDELETE\b/i);
    expect(executable).not.toMatch(/\bINSERT\b/i);
    expect(executable).not.toMatch(/\bDROP\b/i);
    expect(executable).not.toMatch(/\bALTER\b/i);
    expect(executable).not.toMatch(/\bPRAGMA\b/i);
    expect(executable).not.toMatch(/\bBEGIN\b/i);
    expect(executable).not.toMatch(/\bREPLACE\b/i);
  });

  it('نشانه‌گذاری هدف — فقط چهار نسخهٔ شولته و هم‌صداها قطع می‌شوند؛ هر ۸ ردیف نگه‌داشتن لمس نمی‌شوند', () => {
    expect(RETIRE_TARGETS.map((t) => `${t.id}@${t.version}`)).toEqual([
      'schulte1@1.0.0',
      'schulte2@1.0.0',
      'schulte2@1.1.0',
      'simon1@1.0.0',
    ]);
    expect(KEEP_ROWS.map((r) => `${r.id}@${r.version}`).sort()).toEqual(
      [
        'attention2@1.2.0',
        'flanker1@1.0.0',
        'mathfacts1@1.0.0',
        'numcompare1@1.0.0',
        'numline1@1.0.0',
        'numline1@1.1.0',
        'stroop1@1.1.0',
        'swarm1@1.0.0',
      ].sort(),
    );
    expect(ALREADY_RETIRED.map((r) => `${r.id}@${r.version}`).sort()).toEqual(
      ['stroop1@1.0.0', 'trail1@1.0.0'].sort(),
    );
    const sql = buildRetire0152Sql();
    expect(sql).toContain("WHERE id = 'schulte1'");
    expect(sql).toContain("WHERE id = 'schulte2'");
    expect(sql).toContain("WHERE id = 'simon1'");
    expect(sql).toContain("AND version = '1.0.0'");
    expect(sql).toContain("AND version = '1.1.0'");
    expect(sql).toContain("AND status = 'published'");
    // هیچ ردیف نگه‌داشتن در شرط UPDATE نیامده است:
    expect(sql).not.toContain("id = 'attention2'");
    expect(sql).not.toContain("id = 'flanker1'");
    expect(sql).not.toContain("id = 'mathfacts1'");
    expect(sql).not.toContain("id = 'numcompare1'");
    expect(sql).not.toContain("id = 'numline1'");
    expect(sql).not.toContain("id = 'stroop1'");
    expect(sql).not.toContain("id = 'swarm1'");
    expect(sql).not.toContain("version = '1.2.0'");
  });

  it('رفتار واقعی روی SQLite — فقط چهار هدف بازنشسته می‌شوند و اجرای دوباره بی‌اثر است', () => {
    const db = freshDb();
    expect(countOf(db, 'published')).toBe(12);
    expect(countOf(db, 'retired')).toBe(2);

    db.exec(readFileSync(MIGRATION, 'utf8'));

    expect(statusOf(db, 'schulte1', '1.0.0')).toBe('retired');
    expect(statusOf(db, 'schulte2', '1.0.0')).toBe('retired');
    expect(statusOf(db, 'schulte2', '1.1.0')).toBe('retired');
    expect(statusOf(db, 'simon1', '1.0.0')).toBe('retired');
    // نسخهٔ منتشرِ فعلی هر kind دست‌نخورده:
    for (const r of KEEP_ROWS) {
      expect(statusOf(db, r.id, r.version)).toBe('published');
    }
    // قبلاً بازنشسته‌ها هنوز بازنشسته:
    expect(statusOf(db, 'stroop1', '1.0.0')).toBe('retired');
    expect(statusOf(db, 'trail1', '1.0.0')).toBe('retired');
    expect(countOf(db, 'published')).toBe(8);
    expect(countOf(db, 'retired')).toBe(6);

    // اجرای دوباره — idempotent:
    db.exec(readFileSync(MIGRATION, 'utf8'));
    expect(countOf(db, 'published')).toBe(8);
    expect(countOf(db, 'retired')).toBe(6);
    expect(statusOf(db, 'schulte1', '1.0.0')).toBe('retired');
    expect(statusOf(db, 'simon1', '1.0.0')).toBe('retired');
    db.close();
  });

  it('عکس ممیزی با شمار ردیف‌های واقعی D1 هم‌خوان است — ۱۴ ردیف، هیچ ردیف گم‌شده', () => {
    expect(AUDIT_ROWS).toHaveLength(14);
    const keys = AUDIT_ROWS.map((r) => `${r.id}@${r.version}`).sort();
    expect(new Set(keys).size).toBe(14);
    expect(keys).toEqual(
      [
        'attention2@1.2.0',
        'flanker1@1.0.0',
        'mathfacts1@1.0.0',
        'numcompare1@1.0.0',
        'numline1@1.0.0',
        'numline1@1.1.0',
        'schulte1@1.0.0',
        'schulte2@1.0.0',
        'schulte2@1.1.0',
        'simon1@1.0.0',
        'stroop1@1.0.0',
        'stroop1@1.1.0',
        'swarm1@1.0.0',
        'trail1@1.0.0',
      ].sort(),
    );
    for (const t of RETIRE_TARGETS) {
      expect(t.reason.length).toBeGreaterThan(40);
      expect(t.reason).not.toMatch(/TODO|XXX|placeholder/i);
    }
  });
});
