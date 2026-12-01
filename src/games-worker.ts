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

export default {
  async fetch(request: Request, env: GamesWorkerEnv, ctx: ExecutionContext): Promise<Response> {
    const db = createDb(env.DB);
    const audit = createAuditWriter(db);
    const logger = createLogger('games-worker');
    const app = createGamesApp({
      db,
      audit,
      logger,
      publicBaseUrl: env.PUBLIC_BASE_URL ?? null
    });
    return app.fetch(request, env, ctx);
  }
};
