import type { DbClient } from '@core/db';

export interface AuditEntry {
  actorId: string;
  action: string;
  resourceType: string;
  resourceId: string;
  changes?: Record<string, { from: unknown; to: unknown }>;
  requestId?: string;
}

export interface AuditWriter {
  log(entry: AuditEntry): Promise<void>;
  logInTransaction(tx: DbClient, entry: AuditEntry): Promise<void>;
  pruneOld(): Promise<number>;
}

export const AUDIT_RETENTION_DAYS_DEFAULT = 180;

export function parseAuditRetentionDays(raw: unknown): number {
  if (raw === null || raw === undefined || (typeof raw === 'string' && raw.trim() === '')) {
    return AUDIT_RETENTION_DAYS_DEFAULT;
  }
  const n = typeof raw === 'string' ? Number(raw.trim()) : Number(raw);
  if (!Number.isFinite(n) || n < 0) return AUDIT_RETENTION_DAYS_DEFAULT;
  return Math.trunc(n);
}

interface ALSLike {
  getStore(): { requestId: string } | undefined;
  run<T>(store: { requestId: string }, callback: () => T): T;
}

function pickAsyncLocalStorage(): ALSLike | null {
  try {
    const probe = (globalThis as unknown as {
      process?: { getBuiltinModule?: (id: string) => { AsyncLocalStorage?: unknown } | undefined };
    }).process?.getBuiltinModule?.('node:async_hooks');
    const ALS = probe?.AsyncLocalStorage as (new () => ALSLike) | undefined;
    return ALS ? new ALS() : null;
  } catch {
    return null;
  }
}

const requestIdALS = pickAsyncLocalStorage();

export function runWithRequestId<T>(requestId: string, fn: () => Promise<T>): Promise<T> {
  if (!requestIdALS) return fn();
  return requestIdALS.run({ requestId }, fn);
}

function currentRequestId(): string | null {
  return requestIdALS?.getStore()?.requestId ?? null;
}

function buildInsert(entry: AuditEntry): { sql: string; params: unknown[] } {
  return {
    sql: `INSERT INTO audit_log (id, actor_id, action, resource_type, resource_id, changes, request_id)
          VALUES (?, ?, ?, ?, ?, ?, ?)`,
    params: [
      crypto.randomUUID(),
      entry.actorId,
      entry.action,
      entry.resourceType,
      entry.resourceId,
      entry.changes ? JSON.stringify(entry.changes) : null,
      entry.requestId ?? currentRequestId()
    ]
  };
}

export function createAuditWriter(db: DbClient, opts?: { retentionDays?: number }): AuditWriter {
  const retentionDays = opts?.retentionDays !== undefined ? parseAuditRetentionDays(opts.retentionDays) : AUDIT_RETENTION_DAYS_DEFAULT;
  return {
    async log(entry: AuditEntry): Promise<void> {
      const { sql, params } = buildInsert(entry);
      await db.execute(sql, params);
    },
    async logInTransaction(tx: DbClient, entry: AuditEntry): Promise<void> {
      const { sql, params } = buildInsert(entry);
      await tx.execute(sql, params);
    },
    async pruneOld(): Promise<number> {
      if (retentionDays === 0) return 0;
      const cutoff = new Date(Date.now() - retentionDays * 24 * 3600 * 1000)
        .toISOString()
        .slice(0, 19)
        .replace('T', ' ');
      const res = await db.execute(`DELETE FROM audit_log WHERE created_at < ?`, [cutoff]);
      return typeof res?.meta?.changes === 'number' ? res.meta.changes : 0;
    }
  };
}
