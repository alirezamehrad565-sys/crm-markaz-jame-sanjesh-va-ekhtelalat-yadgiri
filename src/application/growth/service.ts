import type { DbClient } from '@core/db';
import type { Logger } from '@core/logger';

export const GROWTH_SNAPSHOT_SEAL_KEY = 'growth.last_snapshot_at';
export const GROWTH_SEAL_HOURS = 24;
export const GROWTH_TABLE_SELF = 'table_growth_snapshots';

const TABLE_POLICIES: Record<string, string> = {
  audit_log: '۱۸۰ روز',
  rum_events: '۹۰ روز',
  client_errors: '۹۰ روز',
  node_push_events: '۹۰ روز',
  node_sync_inbox: '۹۰ روز',
  quota_usage: '۴۰۰ روز',
  exercise_file_chunks: 'پاکسازی یتیم‌ها هر شب',
  report_snapshots: 'ماندگار — با حذف قطعی دانش‌آموز پاک می‌شود',
  network_content: 'فقط-افزودنی',
  game_links: 'پاکسازی دوره‌ای',
  game_preview_tokens: 'پاکسازی دوره‌ای',
  login_throttle: 'پاکسازی دوره‌ای',
  [GROWTH_TABLE_SELF]: 'بازنویسی روزانه (خودپایش)'
};

const POLICY_UNKNOWN = 'بی‌سیاست';

export function policyOfTable(name: string): string {
  return TABLE_POLICIES[name] ?? POLICY_UNKNOWN;
}

export interface GrowthCaptureResult {
  skipped: boolean;
  reason?: 'sealed';
  last_snapshot_at?: string | null;
  tables: number;
}

export interface GrowthTableReport {
  table_name: string;
  policy: string;
  latest_count: number | null;
  latest_date: string | null;
  delta_7d: number | null;
  delta_30d: number | null;
  avg_daily: number | null;
  live_count: number | null;
}

export interface GrowthReport {
  generated_at: string;
  last_snapshot_at: string | null;
  snapshot_days: number;
  tables: GrowthTableReport[];
}

export interface GrowthDeps {
  db: DbClient;
  logger: Logger;
}

async function listUserTables(db: DbClient): Promise<string[]> {
  const rows = await db.query<{ name: string }>(
    `SELECT name FROM sqlite_master WHERE type = 'table'
      AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '_cf_%'
      ORDER BY name`
  );
  return rows.map((r) => r.name);
}

async function readIsoStamp(db: DbClient, key: string): Promise<string | null> {
  try {
    const row = await db.queryOne<{ value: string }>('SELECT value FROM settings WHERE key = ?', [key]);
    if (!row) return null;
    const parsed: unknown = JSON.parse(row.value);
    return typeof parsed === 'string' && parsed.length > 0 ? parsed : null;
  } catch {
    return null;
  }
}

async function writeIsoStamp(db: DbClient, key: string, iso: string): Promise<void> {
  await db.execute(
    `INSERT INTO settings (key, value, updated_by, updated_at)
     VALUES (?, ?, 'growth-cron', datetime('now'))
     ON CONFLICT(key) DO UPDATE SET
       value = excluded.value, updated_by = excluded.updated_by, updated_at = excluded.updated_at`,
    [key, JSON.stringify(iso)]
  );
}

async function liveCount(db: DbClient, table: string): Promise<number | null> {
  try {
    const row = await db.queryOne<{ n: number }>(`SELECT COUNT(*) AS n FROM "${table}"`);
    return row?.n ?? null;
  } catch {
    return null;
  }
}

function daysBetween(fromYmd: string, toYmd: string): number {
  const from = Date.parse(`${fromYmd}T00:00:00Z`);
  const to = Date.parse(`${toYmd}T00:00:00Z`);
  if (Number.isNaN(from) || Number.isNaN(to)) return 1;
  return Math.max(1, Math.round((to - from) / 86_400_000));
}

export interface GrowthService {
  captureDaily(): Promise<GrowthCaptureResult>;
  report(): Promise<GrowthReport>;
}

export function createGrowthService(deps: GrowthDeps): GrowthService {
  const { db, logger } = deps;

  return {
    async captureDaily(): Promise<GrowthCaptureResult> {
      const lastIso = await readIsoStamp(db, GROWTH_SNAPSHOT_SEAL_KEY);
      if (lastIso) {
        const ageMs = Date.now() - Date.parse(lastIso);
        if (!Number.isNaN(ageMs) && ageMs >= 0 && ageMs < GROWTH_SEAL_HOURS * 3600 * 1000) {
          return { skipped: true, reason: 'sealed', last_snapshot_at: lastIso, tables: 0 };
        }
      }

      const now = new Date();
      const snapshotDate = now.toISOString().slice(0, 10);
      const capturedAt = now.toISOString();

      const tables = (await listUserTables(db)).filter((t) => t !== GROWTH_TABLE_SELF);

      const counts: { table: string; rows: number }[] = [];
      for (const t of tables) {
        const n = await liveCount(db, t);
        if (n === null) {
          logger.warn('growth.snapshot.count_failed', { table: t });
          continue;
        }
        counts.push({ table: t, rows: n });
      }

      const UPSERT = `INSERT INTO table_growth_snapshots (snapshot_date, table_name, row_count, captured_at)
                      VALUES (?, ?, ?, ?)
                      ON CONFLICT(snapshot_date, table_name) DO UPDATE SET
                        row_count = excluded.row_count, captured_at = excluded.captured_at`;
      const CHUNK = 50;
      for (let i = 0; i < counts.length; i += CHUNK) {
        const chunk = counts.slice(i, i + CHUNK);
        await db.batch(chunk.map((c) => db.prepare(UPSERT, [snapshotDate, c.table, c.rows, capturedAt])));
      }

      await writeIsoStamp(db, GROWTH_SNAPSHOT_SEAL_KEY, capturedAt);
      logger.info('growth.snapshot.done', { date: snapshotDate, tables: counts.length });
      return { skipped: false, last_snapshot_at: capturedAt, tables: counts.length };
    },

    async report(): Promise<GrowthReport> {
      const nowIso = new Date().toISOString();
      const today = nowIso.slice(0, 10);
      const base7 = new Date(Date.parse(`${today}T00:00:00Z`) - 7 * 86_400_000).toISOString().slice(0, 10);
      const base30 = new Date(Date.parse(`${today}T00:00:00Z`) - 30 * 86_400_000).toISOString().slice(0, 10);

      const liveTables = await listUserTables(db);
      const snapTables = await db.query<{ table_name: string }>(
        'SELECT DISTINCT table_name AS table_name FROM table_growth_snapshots'
      ).catch(() => [] as { table_name: string }[]);
      const names = [...new Set([...liveTables, ...snapTables.map((s) => s.table_name)])].sort();

      const daysRow = await db.queryOne<{ n: number }>(
        'SELECT COUNT(DISTINCT snapshot_date) AS n FROM table_growth_snapshots'
      ).catch(() => null);

      const lastSnapshotIso = await readIsoStamp(db, GROWTH_SNAPSHOT_SEAL_KEY);

      const out: GrowthTableReport[] = [];
      for (const name of names) {
        const latest = await db
          .queryOne<{ row_count: number; snapshot_date: string }>(
            'SELECT row_count, snapshot_date FROM table_growth_snapshots WHERE table_name = ? ORDER BY snapshot_date DESC LIMIT 1',
            [name]
          )
          .catch(() => null);
        const ref7 = await db
          .queryOne<{ row_count: number; snapshot_date: string }>(
            'SELECT row_count, snapshot_date FROM table_growth_snapshots WHERE table_name = ? AND snapshot_date <= ? ORDER BY snapshot_date DESC LIMIT 1',
            [name, base7]
          )
          .catch(() => null);
        const ref30 = await db
          .queryOne<{ row_count: number; snapshot_date: string }>(
            'SELECT row_count, snapshot_date FROM table_growth_snapshots WHERE table_name = ? AND snapshot_date <= ? ORDER BY snapshot_date DESC LIMIT 1',
            [name, base30]
          )
          .catch(() => null);

        let delta7: number | null = null;
        if (latest && ref7) delta7 = Number(latest.row_count) - Number(ref7.row_count);
        let delta30: number | null = null;
        if (latest && ref30) delta30 = Number(latest.row_count) - Number(ref30.row_count);

        let avgDaily: number | null = null;
        if (delta7 !== null) avgDaily = Math.round((delta7 / daysBetween(ref7!.snapshot_date, latest!.snapshot_date)) * 10) / 10;
        else if (delta30 !== null) avgDaily = Math.round((delta30 / daysBetween(ref30!.snapshot_date, latest!.snapshot_date)) * 10) / 10;

        out.push({
          table_name: name,
          policy: policyOfTable(name),
          latest_count: latest ? Number(latest.row_count) : null,
          latest_date: latest ? latest.snapshot_date : null,
          delta_7d: delta7,
          delta_30d: delta30,
          avg_daily: avgDaily,
          live_count: await liveCount(db, name)
        });
      }

      out.sort((a, b) => {
        const pa = a.policy === POLICY_UNKNOWN ? 0 : 1;
        const pb = b.policy === POLICY_UNKNOWN ? 0 : 1;
        if (pa !== pb) return pa - pb;
        return a.table_name.localeCompare(b.table_name);
      });

      return {
        generated_at: nowIso,
        last_snapshot_at: lastSnapshotIso,
        snapshot_days: daysRow?.n ?? 0,
        tables: out
      };
    }
  };
}
