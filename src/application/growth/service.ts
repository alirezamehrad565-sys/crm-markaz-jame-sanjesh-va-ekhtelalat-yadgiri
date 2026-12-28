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

// شمارش زندهٔ همهٔ جدول‌ها در «یک» کوئری (UNION ALL از زیرکوئری‌های اسکالر) —
// به‌جای یک COUNT جدا به‌ازای هر جدول (~۱۱۳ کوئری در هر اسنپ‌شات شبانه).
// نام‌ها از sqlite_master می‌آیند؛ با فیلتر سخت‌گیرانهٔ شناسه امن می‌شوند.
function safeTableNames(tables: string[]): string[] {
  return tables.filter((t) => /^[A-Za-z_][A-Za-z0-9_]*$/.test(t));
}

async function liveCounts(db: DbClient, tables: string[]): Promise<Map<string, number>> {
  const out = new Map<string, number>();
  const safe = safeTableNames(tables);
  if (safe.length === 0) return out;
  const rows = await db.query<{ t: string; n: number }>(
    safe.map((t) => `SELECT '${t}' AS t, COUNT(*) AS n FROM "${t}"`).join(' UNION ALL ')
  );
  for (const r of rows) out.set(r.t, Number(r.n));
  return out;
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
      try {
        // مسیر اصلی: شمارش همهٔ جدول‌ها در یک کوئری
        const live = await liveCounts(db, tables);
        for (const [t, n] of live) counts.push({ table: t, rows: n });
      } catch (err) {
        // مسیر پشتیبان مقاوم: شمارش جدول‌به‌جدول (رفتار قدیمی) تا خطای گذرا اسنپ‌شات را حذف نکند
        logger.warn('growth.snapshot.bulk_count_failed', { error: err instanceof Error ? err.message : String(err) });
        for (const t of tables) {
          const n = await liveCount(db, t);
          if (n === null) {
            logger.warn('growth.snapshot.count_failed', { table: t });
            continue;
          }
          counts.push({ table: t, rows: n });
        }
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

      // سه اسکن مجموعه‌ای (آخرین/۷روز/۳۰روز) به‌جای سه کوئری به‌ازای هر جدول —
      // پنل رشد پیش‌تر برای ~۱۱۳ جدول ~۴۵۰ کوئری می‌کشید؛ حالا ~۷ کوئری.
      const snap = GROWTH_TABLE_SELF;
      const latestRows = await db.query<{ table_name: string; row_count: number; snapshot_date: string }>(
        `SELECT table_name, row_count, snapshot_date FROM (
           SELECT table_name, row_count, snapshot_date,
                  ROW_NUMBER() OVER (PARTITION BY table_name ORDER BY snapshot_date DESC) AS rn
           FROM ${snap}) WHERE rn = 1`
      ).catch(() => [] as { table_name: string; row_count: number; snapshot_date: string }[]);
      const ref7Rows = await db.query<{ table_name: string; row_count: number; snapshot_date: string }>(
        `SELECT table_name, row_count, snapshot_date FROM (
           SELECT table_name, row_count, snapshot_date,
                  ROW_NUMBER() OVER (PARTITION BY table_name ORDER BY snapshot_date DESC) AS rn
           FROM ${snap} WHERE snapshot_date <= ?) WHERE rn = 1`,
        [base7]
      ).catch(() => [] as { table_name: string; row_count: number; snapshot_date: string }[]);
      const ref30Rows = await db.query<{ table_name: string; row_count: number; snapshot_date: string }>(
        `SELECT table_name, row_count, snapshot_date FROM (
           SELECT table_name, row_count, snapshot_date,
                  ROW_NUMBER() OVER (PARTITION BY table_name ORDER BY snapshot_date DESC) AS rn
           FROM ${snap} WHERE snapshot_date <= ?) WHERE rn = 1`,
        [base30]
      ).catch(() => [] as { table_name: string; row_count: number; snapshot_date: string }[]);
      const latest = new Map(latestRows.map((r) => [r.table_name, r]));
      const ref7 = new Map(ref7Rows.map((r) => [r.table_name, r]));
      const ref30 = new Map(ref30Rows.map((r) => [r.table_name, r]));
      let live = new Map<string, number>();
      try {
        live = await liveCounts(db, liveTables);
      } catch (err) {
        logger.warn('growth.report.bulk_live_failed', { error: err instanceof Error ? err.message : String(err) });
      }

      const out: GrowthTableReport[] = names.map((name) => {
        const lat = latest.get(name);
        const r7 = ref7.get(name);
        const r30 = ref30.get(name);

        let delta7: number | null = null;
        if (lat && r7) delta7 = Number(lat.row_count) - Number(r7.row_count);
        let delta30: number | null = null;
        if (lat && r30) delta30 = Number(lat.row_count) - Number(r30.row_count);

        let avgDaily: number | null = null;
        if (delta7 !== null) avgDaily = Math.round((delta7 / daysBetween(r7!.snapshot_date, lat!.snapshot_date)) * 10) / 10;
        else if (delta30 !== null) avgDaily = Math.round((delta30 / daysBetween(r30!.snapshot_date, lat!.snapshot_date)) * 10) / 10;

        return {
          table_name: name,
          policy: policyOfTable(name),
          latest_count: lat ? Number(lat.row_count) : null,
          latest_date: lat ? lat.snapshot_date : null,
          delta_7d: delta7,
          delta_30d: delta30,
          avg_daily: avgDaily,
          live_count: live.get(name) ?? null
        };
      });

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
