import { createDb } from '@core/db';
import { createAuditWriter } from '@core/audit';
import { createLogger } from '@core/logger';
import { createGamesApp } from '@app/games-standalone';

export interface GamesWorkerEnv {
  DB: D1Database;
  ENV: string;
  CF_ACCESS_TEAM_DOMAIN: string;
  AUTH_SECRET?: string;
  PUBLIC_BASE_URL?: string;
  API_RATE_LIMIT_PER_MIN?: string;
}

// کش اپ در سطح isolate — همان الگوی src/index.ts (getFetchApp): createGamesApp یک بار
// در هر isolate ساخته می‌شود نه در هر درخواست؛ WeakMap روی env.DB تا بین envهای آزمون نشتی نگیرد.
const gamesAppCache = new WeakMap<object, ReturnType<typeof createGamesApp>>();

export default {
  async fetch(request: Request, env: GamesWorkerEnv, ctx: ExecutionContext): Promise<Response> {
    let app = gamesAppCache.get(env.DB);
    if (!app) {
      const db = createDb(env.DB);
      const audit = createAuditWriter(db);
      const logger = createLogger('games-worker');
      app = createGamesApp({
        db,
        audit,
        logger,
        publicBaseUrl: env.PUBLIC_BASE_URL ?? null
      });
      gamesAppCache.set(env.DB, app);
    }
    return app.fetch(request, env, ctx);
  }
};
