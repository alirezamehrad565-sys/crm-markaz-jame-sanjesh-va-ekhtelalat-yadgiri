import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import type { DatabaseSyncInstance } from './node-d1';

const TRACKING_TABLE = '_selfhost_migrations';
const SCHEMA_SENTINEL_TABLE = 'staff';

export interface MigrationOutcome {
  applied: string[];
  skipped: number;
  assumedFromSchema: boolean;
}

export function applySelfhostMigrations(
  store: DatabaseSyncInstance,
  migrationsDir: string,
  log: (msg: string) => void = () => undefined
): MigrationOutcome {
  store.exec(
    `CREATE TABLE IF NOT EXISTS ${TRACKING_TABLE} (name TEXT PRIMARY KEY, applied_at TEXT NOT NULL)`
  );

  const appliedRows = store.prepare(`SELECT name FROM ${TRACKING_TABLE}`).all() as { name: string }[];
  const applied = new Set(appliedRows.map((r) => r.name));

  const files = readdirSync(migrationsDir)
    .filter((f) => f.endsWith('.sql'))
    .sort();
  if (files.length === 0) throw new Error(`هیچ فایل مهاجرتی در ${migrationsDir} یافت نشد`);

  if (applied.size === 0) {
    const sentinel = store
      .prepare(`SELECT name FROM sqlite_master WHERE type = 'table' AND name = ?`)
      .get(SCHEMA_SENTINEL_TABLE);
    if (sentinel !== undefined) {
      const insert = store.prepare(
        `INSERT INTO ${TRACKING_TABLE} (name, applied_at) VALUES (?, ?)`
      );
      const now = new Date().toISOString();
      store.exec('BEGIN IMMEDIATE');
      try {
        for (const f of files) insert.run(f, now);
        store.exec('COMMIT');
      } catch (err) {
        store.exec('ROLLBACK');
        throw err;
      }
      log(`اسکمای موجود (dump) شناسایی شد — ${files.length} مهاجرت بدون اجرا ثبت شد`);
      return { applied: [], skipped: 0, assumedFromSchema: true };
    }
  }

  const newlyApplied: string[] = [];
  for (const f of files) {
    if (applied.has(f)) continue;
    const sql = readFileSync(path.join(migrationsDir, f), 'utf8');
    try {
      store.exec(sql);
      store
        .prepare(`INSERT INTO ${TRACKING_TABLE} (name, applied_at) VALUES (?, ?)`)
        .run(f, new Date().toISOString());
      newlyApplied.push(f);
      log(`✓ مهاجرت اعمال شد: ${f}`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      throw new Error(`مهاجرت ${f} شکست خورد: ${msg}`);
    }
  }

  return { applied: newlyApplied, skipped: files.length - newlyApplied.length, assumedFromSchema: false };
}
