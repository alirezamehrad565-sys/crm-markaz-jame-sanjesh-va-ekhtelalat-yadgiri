import { z } from 'zod';
import { NODE_PULL_DOMAIN_SET } from '@sync/node-sync';
import type { DbClient } from '@core/db';
import type { Logger } from '@core/logger';

export const SYNC_INGEST_MAX_ITEMS = 100;

export const IngestItemSchema = z.object({
  id: z.string().min(1).max(120),
  domain: z.string().min(1).max(40),
  updated_at: z.string().min(4).max(40),
  payload: z.record(z.string(), z.unknown())
});

export const IngestBodySchema = z.object({
  items: z.array(IngestItemSchema).min(1).max(SYNC_INGEST_MAX_ITEMS)
});

export type IngestItem = z.infer<typeof IngestItemSchema>;

export type IngestResult = 'inserted' | 'updated' | 'duplicate';

export interface IngestCounts {
  inserted: number;
  updated: number;
  duplicates: number;
  by_domain: Record<string, number>;
}

export async function projectSyncedAnnouncement(
  db: DbClient,
  id: string,
  payload: Record<string, unknown>,
  log?: Logger
): Promise<boolean> {
  try {
    const title = typeof payload.title === 'string' ? payload.title : '';
    if (title.trim().length === 0) return false;
    const body = typeof payload.body === 'string' ? payload.body : '';
    const publishedAt =
      typeof payload.published_at === 'string' && payload.published_at.length > 0
        ? payload.published_at
        : (typeof payload.created_at === 'string' && payload.created_at.length > 0 ? payload.created_at : null);
    const active = payload.active === false || payload.active === 0 ? 0 : 1;
    await db.query(
      `INSERT INTO synced_announcements (id, title, body, published_at, active, received_at)
       VALUES (?, ?, ?, ?, ?, datetime('now'))
       ON CONFLICT(id) DO UPDATE SET
         title = excluded.title,
         body = excluded.body,
         published_at = excluded.published_at,
         active = excluded.active,
         received_at = datetime('now')`,
      [id, title, body, publishedAt, active]
    );
    return true;
  } catch (err) {
    log?.warn('internal_sync.announcement_projection_failed', { id, error: String(err) });
    return false;
  }
}

async function projectIfAnnouncement(db: DbClient, item: IngestItem, log?: Logger): Promise<void> {
  if (item.domain !== 'announcements') return;
  await projectSyncedAnnouncement(db, item.id, item.payload, log);
}

export async function ingestInboxItem(db: DbClient, item: IngestItem, log?: Logger): Promise<IngestResult> {
  const payloadJson = JSON.stringify(item.payload);
  const existing = await db.queryOne<{ updated_at: string; payload: string }>(
    'SELECT updated_at, payload FROM node_sync_inbox WHERE domain = ? AND id = ?',
    [item.domain, item.id]
  );
  if (!existing) {
    await db.query(
      'INSERT INTO node_sync_inbox (domain, id, updated_at, payload) VALUES (?, ?, ?, ?) ON CONFLICT(domain, id) DO UPDATE SET updated_at = excluded.updated_at, payload = excluded.payload WHERE excluded.updated_at >= node_sync_inbox.updated_at',
      [item.domain, item.id, item.updated_at, payloadJson]
    );
    await projectIfAnnouncement(db, item, log);
    return 'inserted';
  }
  if (existing.updated_at === item.updated_at && existing.payload === payloadJson) {
    await projectIfAnnouncement(db, item, log);
    return 'duplicate';
  }
  // گارد نسخه هم‌سو با مسیر upsert بالایی: رکورد دیررس با updated_at کهنه‌تر نباید داده صندوق را به عقب برگرداند.
  const res = await db.execute(
    'UPDATE node_sync_inbox SET updated_at = ?, payload = ?, received_at = datetime(\'now\') WHERE domain = ? AND id = ? AND updated_at <= ?',
    [item.updated_at, payloadJson, item.domain, item.id, item.updated_at]
  );
  const changed = typeof res?.meta?.changes === 'number' ? Number(res.meta.changes) : 0;
  if (changed === 0) {
    log?.warn('internal_sync.stale_ingest_ignored', { domain: item.domain, id: item.id, updated_at: item.updated_at });
    return 'duplicate';
  }
  await projectIfAnnouncement(db, item, log);
  return 'updated';
}

export function splitByWhitelist(items: readonly IngestItem[]): { allowed: IngestItem[]; forbiddenDomains: string[] } {
  const allowed = items.filter((it) => NODE_PULL_DOMAIN_SET.has(it.domain));
  const forbiddenDomains = [...new Set(items.filter((it) => !NODE_PULL_DOMAIN_SET.has(it.domain)).map((it) => it.domain))];
  return { allowed, forbiddenDomains };
}

export async function inboxStatusCounts(db: DbClient): Promise<{ total: number; by_domain: Record<string, number> }> {
  const rows = await db.query<{ domain: string; n: number }>(
    'SELECT domain, COUNT(*) AS n FROM node_sync_inbox GROUP BY domain ORDER BY domain'
  );
  const by_domain: Record<string, number> = {};
  let total = 0;
  for (const r of rows) {
    by_domain[r.domain] = Number(r.n);
    total += Number(r.n);
  }
  return { total, by_domain };
}

export async function syncedAnnouncementsCount(db: DbClient): Promise<number> {
  const row = await db.queryOne<{ n: number }>('SELECT COUNT(*) AS n FROM synced_announcements');
  return Number(row?.n ?? 0);
}

export interface SyncedAnnouncementRow {
  id: string;
  title: string;
  body: string;
  publishedAt: string | null;
  active: number;
  receivedAt: string;
}

export async function listSyncedAnnouncements(db: DbClient, limit = 50): Promise<SyncedAnnouncementRow[]> {
  return db.query<SyncedAnnouncementRow>(
    `SELECT id, title, body, published_at AS publishedAt, active, received_at AS receivedAt
       FROM synced_announcements
      ORDER BY (published_at IS NULL) ASC, published_at DESC, received_at DESC
      LIMIT ?`,
    [limit]
  );
}
