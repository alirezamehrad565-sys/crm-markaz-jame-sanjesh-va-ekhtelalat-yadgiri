import type { Context } from 'hono';
import { z } from 'zod';
import type { AppHono, AppBindings, AppVariables } from '@core/shared';
import { getAuthContext } from '@core/auth';
import type { DbClient } from '@core/db';
import type { Logger } from '@core/logger';
import { NotFoundError, ValidationError } from '@core/errors';
import { IngestBodySchema, ingestInboxItem, inboxStatusCounts, splitByWhitelist, syncedAnnouncementsCount, listSyncedAnnouncements } from './service';
import { buildOutboxPage, parseOutboxSince } from './outbox';

export interface InternalSyncRoutesDeps {
  db: DbClient;
  logger: Logger;
}

type Env = { Bindings: AppBindings; Variables: AppVariables };

function requireDesktopEngine(c: Context<Env>): void {
  if ((c.env as unknown as Record<string, unknown>)?.CENTER_DESKTOP_ENGINE !== '1') {
    throw new NotFoundError('مسیر یافت نشد');
  }
}

export function registerInternalSyncRoutes(app: AppHono, deps: InternalSyncRoutesDeps): void {
  const log = deps.logger.child('internal-sync');

  app.post('/api/internal/sync/ingest', async (c) => {
    requireDesktopEngine(c);
    const ctx = getAuthContext(c);
    const parsed = IngestBodySchema.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) throw new ValidationError('بدنهٔ استقرار نامعتبر است');
    const { allowed, forbiddenDomains } = splitByWhitelist(parsed.data.items);
    if (forbiddenDomains.length > 0) {
      return c.json({ error: 'NODE_DOMAIN_FORBIDDEN', message: 'دامنهٔ بیرون فهرست سفید سینک است' }, 403);
    }
    const counts = { inserted: 0, updated: 0, duplicates: 0 };
    const by_domain: Record<string, number> = {};
    for (const item of allowed) {
      const r = await ingestInboxItem(deps.db, item, log);
      if (r === 'inserted') counts.inserted += 1;
      else if (r === 'updated') counts.updated += 1;
      else counts.duplicates += 1;
      by_domain[item.domain] = (by_domain[item.domain] ?? 0) + 1;
    }
    log.info('ingest.ok', { staffId: ctx.staffId, ...counts });
    return c.json({ data: { ...counts, by_domain } }, 200);
  });

  app.get('/api/internal/sync/status', async (c) => {
    requireDesktopEngine(c);
    getAuthContext(c);
    const status = await inboxStatusCounts(deps.db);
    const synced_announcements = await syncedAnnouncementsCount(deps.db);
    return c.json({ data: { ...status, synced_announcements } }, 200);
  });

  app.get('/api/internal/sync/announcements', async (c) => {
    requireDesktopEngine(c);
    const ctx = getAuthContext(c);
    const items = await listSyncedAnnouncements(deps.db);
    log.info('synced-ann.ok', { staffId: ctx.staffId, count: items.length });
    return c.json({ data: items }, 200);
  });

  app.get('/api/internal/sync/outbox', async (c) => {
    requireDesktopEngine(c);
    const ctx = getAuthContext(c);
    const since = parseOutboxSince(c.req.query('since'));
    const page = await buildOutboxPage(deps.db, since);
    log.info('outbox.ok', { staffId: ctx.staffId, items: page.items.length });
    return c.json({ data: page }, 200);
  });
}
