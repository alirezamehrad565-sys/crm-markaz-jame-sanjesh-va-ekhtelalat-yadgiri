import type { AppHono } from '@core/shared';
import { getAuthContext, requireRole } from '@core/auth';
import { humanizeError } from '@core/errors';
import { pushHumanEvent } from '@core/human-events';
import type { AuditWriter } from '@core/audit';
import type { Logger } from '@core/logger';
import type { DbClient } from '@core/db';
import { buildErrorPackage } from './error-package';

export const RESTART_MARKER_KEY = 'sys_restart_scheduled';

let restartFlag = false;

export function isRestartScheduled(): boolean {
  return restartFlag;
}

export interface SystemRoutesDeps {
  db: DbClient;
  audit: AuditWriter;
  logger: Logger;
  envName?: string | null;
}

export function parseLanInfo(raw: unknown): {
  host: string; port: number; games_port: number;
  lan_ips: string[]; main_urls: string[]; local_url: string;
  games_urls: string[]; games_local_url: string; boot_at: string | null;
} | null {
  if (typeof raw !== 'string' || !raw) return null;
  let p: unknown = null;
  try { p = JSON.parse(raw); } catch { return null; }
  if (!p || typeof p !== 'object') return null;
  const o = p as Record<string, unknown>;
  const port = Number(o.port);
  const gamesPort = Number(o.games_port);
  if (!Number.isFinite(port) || port <= 0) return null;
  const ips = Array.isArray(o.lan_ips) ? o.lan_ips.filter((x): x is string => typeof x === 'string' && !!x) : [];
  const urls = Array.isArray(o.main_urls) ? o.main_urls.filter((x): x is string => typeof x === 'string' && !!x) : [];
  const gameUrls = Array.isArray(o.games_urls) ? o.games_urls.filter((x): x is string => typeof x === 'string' && !!x) : [];
  return {
    host: typeof o.host === 'string' && o.host ? o.host : '0.0.0.0',
    port,
    games_port: Number.isFinite(gamesPort) && gamesPort > 0 ? gamesPort : 0,
    lan_ips: ips,
    main_urls: urls,
    local_url: typeof o.local_url === 'string' && o.local_url ? o.local_url : `http://127.0.0.1:${port}`,
    games_urls: gameUrls,
    games_local_url: typeof o.games_local_url === 'string' && o.games_local_url ? o.games_local_url : '',
    boot_at: typeof o.boot_at === 'string' && o.boot_at ? o.boot_at : null
  };
}

export function registerSystemPublicRoutes(app: AppHono, deps: Pick<SystemRoutesDeps, 'db'>): void {
  app.get('/api/system/restart-status', async (c) => {
    let scheduled = false;
    try {
      const row = await deps.db.queryOne<{ value: string }>('SELECT value FROM settings WHERE key = ?', [
        RESTART_MARKER_KEY
      ]);
      scheduled = Boolean(row?.value);
    } catch {
      scheduled = isRestartScheduled();
    }
    return c.json({ ok: true, scheduled }, 200, { 'Cache-Control': 'no-store' });
  });
}

export function registerSystemRoutes(app: AppHono, deps: SystemRoutesDeps): void {
  app.post('/api/system/restart', requireRole('manager'), async (c) => {    const actor = getAuthContext(c);
    const already = restartFlag;
    restartFlag = true;
    try {
      await deps.db.execute(
        `INSERT INTO settings (key, value, updated_by, updated_at)
         VALUES (?, ?, ?, datetime('now'))
         ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_by = excluded.updated_by, updated_at = datetime('now')`,
        [RESTART_MARKER_KEY, JSON.stringify({ ts: new Date().toISOString(), actor_id: actor.staffId }), actor.staffId]
      );
    } catch (err) {
      deps.logger.warn('system.restart.marker_failed', { error: err instanceof Error ? err.message : String(err) });
    }
    try {
      await deps.audit.log({
        actorId: actor.staffId,
        action: 'system.restart_request',
        resourceType: 'system',
        resourceId: 'engine',
        changes: { scheduled: { from: null, to: true }, already: { from: null, to: already } }
      });
    } catch (err) {
      deps.logger.warn('system.restart.audit_failed', { error: err instanceof Error ? err.message : String(err) });
    }
    await pushHumanEvent(deps.db, 'راه‌اندازی دوبارهٔ سامانه از پنل', 'panel');
    return c.json(already ? { ok: true, scheduled: true, already: true } : { ok: true, scheduled: true }, 200, {
      'Cache-Control': 'no-store'
    });
  });

  app.get('/api/support/error-package', requireRole('manager'), async (c) => {
    const pkg = await buildErrorPackage(deps.db, { envName: deps.envName ?? null });
    try {
      await deps.audit.log({
        actorId: getAuthContext(c).staffId,
        action: 'system.error_package',
        resourceType: 'support',
        resourceId: pkg.filename
      });
    } catch (err) {
      deps.logger.warn('system.error_package.audit_failed', { error: err instanceof Error ? err.message : String(err) });
    }
    return new Response(pkg.bytes as unknown as BodyInit, {
      status: 200,
      headers: {
        'Content-Type': 'application/zip',
        'Content-Disposition': `attachment; filename="${pkg.filename}"`,
        'Cache-Control': 'no-store'
      }
    });
  });

  app.get('/api/system/lan', requireRole('manager'), async (c) => {
    const lan = parseLanInfo(c.env?.LAN_INFO);
    return c.json({ ok: true, lan }, 200, { 'Cache-Control': 'no-store' });
  });
}
