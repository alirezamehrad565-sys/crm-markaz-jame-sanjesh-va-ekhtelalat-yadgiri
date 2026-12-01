import { z } from 'zod';
import type { Context } from 'hono';
import type { AppHono, AppBindings, AppVariables } from '@core/shared';
import { getAuthContext } from '@core/auth';
import type { DbClient } from '@core/db';
import type { Logger } from '@core/logger';
import { NotFoundError, ValidationError } from '@core/errors';

type Env = { Bindings: AppBindings; Variables: AppVariables };

export const NODE_SYNC_STATUS_MIRROR_KEY = 'nodesync:status-mirror-v1';

const SYNC_MODES = ['auto', 'quarantined', 'paused_version'] as const;
const SYNC_STATES = ['idle', 'catching_up', 'synced', 'error', 'offline'] as const;
const FAILURE_KINDS = ['none', 'network', 'server', 'throttled', 'auth', 'version', 'ingest', 'unconfigured'] as const;

export type NodeSyncMode = (typeof SYNC_MODES)[number];
export type NodeSyncUiState = (typeof SYNC_STATES)[number];
export type NodeSyncFailureKind = (typeof FAILURE_KINDS)[number];

export const NodeSyncStatusMirrorSchema = z.object({
  v: z.literal(1),
  mode: z.enum(SYNC_MODES),
  state: z.enum(SYNC_STATES),
  last_pull_cursor_at: z.iso.datetime().nullable(),
  last_push_ok_at: z.iso.datetime().nullable(),
  last_pull_ok_at: z.iso.datetime().nullable(),
  last_error_kind: z.enum(FAILURE_KINDS).nullable(),
  last_error_at: z.iso.datetime().nullable(),
  push_watermark: z.iso.datetime().nullable(),
  client_version: z.string().max(50).nullable(),
  version: z
    .object({
      client: z.string().min(1).max(50),
      center: z.string().min(1).max(50),
      compatible: z.boolean()
    })
    .nullable()
    .optional(),
  clock_drift_minutes: z.number().int().min(0).max(525_600).nullable().optional(),
  clock_warning: z.boolean().optional(),
  last_catchup: z
    .object({
      at: z.iso.datetime(),
      pulled: z.number().int().min(0),
      pushed: z.number().int().min(0)
    })
    .nullable()
    .optional(),
  reconciliation: z
    .object({
      at: z.iso.datetime(),
      ok: z.boolean(),
      differences: z.number().int().min(0),
      detail: z
        .array(
          z.object({
            domain: z.string().min(1).max(40),
            center: z.number().int().min(0),
            local: z.number().int().min(0)
          })
        )
        .max(5)
        .nullable()
    })
    .nullable()
    .optional(),
  updated_at: z.iso.datetime()
});

export type NodeSyncStatusMirror = z.infer<typeof NodeSyncStatusMirrorSchema>;

export interface NodeSyncVersionInfo {
  client: string;
  center: string;
  compatible: boolean;
}

export interface NodeSyncCatchupSummary {
  at: string;
  pulled: number;
  pushed: number;
}

export interface NodeSyncReconciliationInfo {
  at: string;
  ok: boolean;
  differences: number;
  detail: Array<{ domain: string; center: number; local: number }> | null;
}

export interface NodeSyncStatusPayload {
  mode: NodeSyncMode;
  state: NodeSyncUiState;
  pending_push: number;
  last_pull_cursor_age_days: number | null;
  last_push_ok_at: string | null;
  last_pull_ok_at: string | null;
  last_error: { kind: Exclude<NodeSyncFailureKind, 'none'>; at: string } | null;
  version: NodeSyncVersionInfo | null;
  clock_drift_minutes: number | null;
  clock_warning: boolean;
  last_catchup: NodeSyncCatchupSummary | null;
  reconciliation: NodeSyncReconciliationInfo | null;
}

export interface NodeSyncStatusRouteDeps {
  db: DbClient;
  logger: Logger;
}

function requireDesktopEngine(c: Context<Env>): void {
  if ((c.env as unknown as Record<string, unknown>)?.CENTER_DESKTOP_ENGINE !== '1') {
    throw new NotFoundError('مسیر یافت نشد');
  }
}

async function readMirror(db: DbClient): Promise<NodeSyncStatusMirror | null> {
  try {
    const row = await db.queryOne<{ value: string }>(
      'SELECT value FROM settings WHERE key = ?',
      [NODE_SYNC_STATUS_MIRROR_KEY]
    );
    if (!row) return null;
    const parsed = NodeSyncStatusMirrorSchema.safeParse(JSON.parse(row.value));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

async function writeMirror(db: DbClient, mirror: NodeSyncStatusMirror): Promise<void> {
  await db.execute(
    `INSERT INTO settings (key, value, updated_at) VALUES (?, ?, datetime('now'))
     ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')`,
    [NODE_SYNC_STATUS_MIRROR_KEY, JSON.stringify(mirror)]
  );
}

async function pendingPushCount(db: DbClient, watermark: string | null): Promise<number> {
  let count = 0;
  try {
    if (watermark) {
      const cutoff = watermark.slice(0, 19).replace('T', ' ');
      const row = await db.queryOne<{ n: number }>(
        'SELECT COUNT(*) AS n FROM client_errors WHERE occurred_at > ?',
        [cutoff]
      );
      count += Number(row?.n ?? 0);
    } else {
      const row = await db.queryOne<{ n: number }>('SELECT COUNT(*) AS n FROM client_errors');
      count += Number(row?.n ?? 0);
    }
  } catch {
  }
  try {
    const nowIso = new Date().toISOString();
    const hourBucket = `${nowIso.slice(0, 13)}:00:00Z`;
    const dayBucket = `${nowIso.slice(0, 10)}T00:00:00Z`;
    const ahead = (at: string): boolean => !watermark || Date.parse(at) > Date.parse(watermark);
    if (ahead(hourBucket)) count += 1;
    if (ahead(dayBucket)) count += 1;
  } catch {
  }
  return count;
}

function cursorAgeDays(cursorAt: string, nowMs: number): number | null {
  const t = Date.parse(cursorAt);
  if (Number.isNaN(t)) return null;
  return Math.max(0, Math.round(((nowMs - t) / 86_400_000) * 10) / 10);
}

export function registerNodeSyncStatusRoute(app: AppHono, deps: NodeSyncStatusRouteDeps): void {
  const log = deps.logger.child('node-sync-status');

  app.post('/api/node-sync/status', async (c) => {
    requireDesktopEngine(c);
    getAuthContext(c);
    const parsed = NodeSyncStatusMirrorSchema.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) throw new ValidationError('اسنپ‌شات وضعیت سینک نامعتبر است');
    await writeMirror(deps.db, parsed.data);
    log.info('status_mirror.ok', { state: parsed.data.state, mode: parsed.data.mode });
    return c.json({ data: { ok: true } }, 200);
  });

  app.get('/api/node-sync/status', async (c) => {
    requireDesktopEngine(c);
    getAuthContext(c);
    const mirror = await readMirror(deps.db);
    const nowMs = Date.now();
    const errorKind = mirror?.last_error_kind ?? null;
    const payload: NodeSyncStatusPayload = {
      mode: mirror?.mode ?? 'auto',
      state: mirror?.state ?? 'idle',
      pending_push: await pendingPushCount(deps.db, mirror?.push_watermark ?? null),
      last_pull_cursor_age_days: mirror?.last_pull_cursor_at ? cursorAgeDays(mirror.last_pull_cursor_at, nowMs) : null,
      last_push_ok_at: mirror?.last_push_ok_at ?? null,
      last_pull_ok_at: mirror?.last_pull_ok_at ?? null,
      last_error:
        errorKind && errorKind !== 'none' && mirror?.last_error_at
          ? { kind: errorKind as Exclude<NodeSyncFailureKind, 'none'>, at: mirror.last_error_at }
          : null,
      version: mirror?.version ?? null,
      clock_drift_minutes: mirror?.clock_drift_minutes ?? null,
      clock_warning: mirror?.clock_warning === true,
      last_catchup: mirror?.last_catchup ?? null,
      reconciliation: mirror?.reconciliation ?? null
    };
    return c.json(payload, 200);
  });
}
