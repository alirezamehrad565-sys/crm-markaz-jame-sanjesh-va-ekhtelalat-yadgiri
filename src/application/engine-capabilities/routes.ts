import type { AppHono } from '@core/shared';
import { APP_VERSION } from '@core/version';

export const ENGINE_PUBLIC_API_MAP = {
  health: '/health',
  restartStatus: '/api/system/restart-status',
  instanceSync: '/api/instance-sync',
  healthPanel: '/api/health/panel',
  nodeSyncStatus: '/api/node-sync/status'
} as const;

export function registerEngineCapabilitiesRoutes(app: AppHono): void {
  app.get('/api/engine/capabilities', (c) =>
    c.json(
      {
        ok: true,
        version: APP_VERSION,
        server_ts: new Date().toISOString(),
        api: ENGINE_PUBLIC_API_MAP
      },
      200,
      { 'Cache-Control': 'no-store' }
    )
  );
}
