import { APP_VERSION } from '@core/version';
import type { DbClient } from '@core/db';
import type { Logger } from '@core/logger';
import { createBugReportService } from '@domain/bug-reports';
import type { BugReportRecord } from '@domain/bug-reports';
import { readJsonCapped, readTextCapped } from '@app/cp-link/body';

export const BUG_REPORT_ATTEMPT_KEY = 'bug_report.forward_attempt_at';
export const BUG_REPORT_REPLY_SINCE_KEY = 'bug_report.reply_since_at';
export const BUG_REPORT_MIN_INTERVAL_MS = 5 * 60_000;
export const BUG_REPORT_TIMEOUT_MS = 15_000;
export const BUG_REPORT_BATCH_MAX = 20;

export interface BugReportForwardConfig {
  cpOrigin: string | null;
  cpNodeCode: string | null;
  cpNodeKey: string | null;
}

type Stringish = string | undefined | null;

function clean(v: Stringish): string | null {
  const s = typeof v === 'string' ? v.trim() : '';
  return s ? s : null;
}

export function cpOriginFrom(v: Stringish): string | null {
  const raw = clean(v);
  if (!raw) return null;
  try {
    return new URL(raw).origin;
  } catch {
    return null;
  }
}

export function buildBugReportConfig(env: {
  CP_SYNC_URL?: Stringish;
  CP_NODE_CODE?: Stringish;
  CP_NODE_KEY?: Stringish;
}): BugReportForwardConfig {
  return {
    cpOrigin: cpOriginFrom(env.CP_SYNC_URL),
    cpNodeCode: clean(env.CP_NODE_CODE),
    cpNodeKey: clean(env.CP_NODE_KEY)
  };
}

export type BugReportForwardResult =
  | { status: 'skipped' }
  | { status: 'done'; sent: number; failed: number; remaining: number; pulled: number };

function nodeHeaders(config: BugReportForwardConfig): Record<string, string> {
  return {
    'X-CP-Node-Code': config.cpNodeCode as string,
    Authorization: `Bearer ${config.cpNodeKey}`,
    'X-CP-Node-Version': APP_VERSION,
    'content-type': 'application/json'
  };
}

function cpFetchOf(
  deps: { binding?: Fetcher | null; fetchFn?: typeof fetch }
): (url: string, init: RequestInit) => Promise<Response> {
  if (deps.binding) return (url, init) => deps.binding!.fetch(url, init);
  const doFetch = deps.fetchFn ?? fetch;
  return (url, init) => doFetch(url, init);
}

function feedbackBodyOf(rec: BugReportRecord): Record<string, unknown> {
  return {
    id: rec.id,
    areas: rec.areas,
    severity: rec.severity,
    description: rec.description,
    page: rec.page,
    app_version: rec.appVersion,
    reporter_name: rec.staffName,
    created_at: rec.createdAt
  };
}

async function readSettingsIso(db: DbClient, key: string): Promise<string | null> {
  const row = await db.queryOne<{ value: string }>('SELECT value FROM settings WHERE key = ? LIMIT 1', [key]);
  if (!row) return null;
  try {
    const parsed: unknown = JSON.parse(row.value);
    if (typeof parsed === 'string' && parsed.length > 0) return parsed;
  } catch {
  }
  return null;
}

async function writeSettingsIso(db: DbClient, key: string, iso: string): Promise<void> {
  await db.execute(
    `INSERT INTO settings (key, value, updated_by, updated_at)
     VALUES (?, ?, ?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_by = excluded.updated_by, updated_at = excluded.updated_at`,
    [key, JSON.stringify(iso), 'bug-report-forward', new Date().toISOString().replace('T', ' ').slice(0, 19)]
  );
}

export async function runBugReportForward(deps: {
  db: DbClient;
  logger: Logger;
  config: BugReportForwardConfig;
  binding?: Fetcher | null;
  fetchFn?: typeof fetch;
  now?: () => Date;
  force?: boolean;
}): Promise<BugReportForwardResult> {
  const { db, logger, config } = deps;
  if (!config.cpOrigin || !config.cpNodeCode || !config.cpNodeKey) return { status: 'skipped' };
  const now = deps.now ?? (() => new Date());
  const doCpFetch = cpFetchOf(deps);
  const service = createBugReportService(db, silentAudit());

  const lastIso = await readSettingsIso(db, BUG_REPORT_ATTEMPT_KEY);
  const last = lastIso ? Date.parse(lastIso) : 0;
  if (!deps.force && Number.isFinite(last) && now().getTime() - last < BUG_REPORT_MIN_INTERVAL_MS) {
    return { status: 'skipped' };
  }
  await writeSettingsIso(db, BUG_REPORT_ATTEMPT_KEY, now().toISOString());

  let pulled = 0;
  try {
    const since = await readSettingsIso(db, BUG_REPORT_REPLY_SINCE_KEY);
    const repliesUrl = `${config.cpOrigin}/api/node/feedback/replies${since ? `?since=${encodeURIComponent(since)}` : ''}`;
    const res = await doCpFetch(repliesUrl, {
      method: 'GET',
      headers: nodeHeaders(config),
      signal: AbortSignal.timeout(BUG_REPORT_TIMEOUT_MS)
    });
    if (res.ok) {
      const body = (await readJsonCapped(res).catch(() => null)) as { data?: { server_time?: string; items?: unknown[] } } | null;
      const items = Array.isArray(body?.data?.items) ? (body?.data?.items as never[]) : [];
      if (items.length > 0) {
        pulled = await service.applyReplies(items);
        logger.info('bug_report.replies.applied', { pulled });
      }
      await writeSettingsIso(db, BUG_REPORT_REPLY_SINCE_KEY, body?.data?.server_time ?? now().toISOString());
    } else {
      logger.warn('bug_report.replies.pull_failed', { status: res.status });
    }
  } catch (err) {
    logger.warn('bug_report.replies.pull_error', { error: err instanceof Error ? err.message : String(err) });
  }

  const open = await service.listOpen(BUG_REPORT_BATCH_MAX);
  const url = `${config.cpOrigin}/api/node/feedback`;
  let sent = 0;
  let failed = 0;
  for (const rec of open) {
    try {
      const res = await doCpFetch(url, {
        method: 'POST',
        headers: nodeHeaders(config),
        body: JSON.stringify(feedbackBodyOf(rec)),
        signal: AbortSignal.timeout(BUG_REPORT_TIMEOUT_MS)
      });
      if (res.ok) {
        await service.markSent(rec.id, now().toISOString().replace('T', ' ').slice(0, 19));
        sent += 1;
      } else {
        const text = (await readTextCapped(res).catch(() => '')).slice(0, 200);
        await service.markForwardError(rec.id, `HTTP ${res.status} ${text}`);
        failed += 1;
      }
    } catch (err) {
      await service.markForwardError(rec.id, err instanceof Error ? err.message : String(err));
      failed += 1;
    }
  }
  const remaining = (await service.listOpen(1)).length;
  logger.info('bug_report.forward.done', { sent, failed, remaining, pulled });
  return { status: 'done', sent, failed, remaining, pulled };
}


function silentAudit() {
  return {
    log: async () => undefined,
    logInTransaction: async () => undefined,
    pruneOld: async () => 0
  };
}
