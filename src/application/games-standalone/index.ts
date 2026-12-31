import { Hono } from 'hono';
import type { AppHono, AppBindings, AppVariables } from '@core/shared';
import { APP_VERSION } from '@core/version';
import { authMiddleware, supervisorGate } from '@core/auth';
import type { DbClient } from '@core/db';
import type { AuditWriter } from '@core/audit';
import type { Logger } from '@core/logger';
import { createInternalChannel, createNotifyService } from '@core/notify';
import { createGamesService, registerGamesRoutes, registerGamesPublicRoutes } from '@domain/games';
import type { PathProbeInjector } from '@domain/games';
import { registerAuthRoutes, registerLogoutRoute } from '@app/auth';
import { errorHandler } from '@app/http';
import { enqueueToMany } from '@app/notify/enqueue-to-many';
import { applyGenericChain, installNotFound } from '@app/http/chain';

export interface GamesAppDeps {
  db: DbClient;
  audit: AuditWriter;
  logger: Logger;
  publicBaseUrl?: string | null;
  injectPathProbe?: PathProbeInjector;
}

export function createGamesApp(deps: GamesAppDeps): AppHono {
  const { db, audit, logger } = deps;
  const games = createGamesService({
    db,
    audit,
    logger,
    publicBaseUrl: deps.publicBaseUrl ?? null,
    ...(deps.injectPathProbe ? { injectPathProbe: deps.injectPathProbe } : {})
  });

  /* موج D-4 «ارسال بازی به دانش‌آموز» — ورکر مستقل بازی‌ها هسته اعلان خودش را دارد: ردیف notifications
     می‌نویسد و با کانال داخلی می‌فرستد (کانال بله مال هسته اصلی است و اینجا ثبت نمی‌شود)؛
     همین ردیف‌ها در تایم‌لاین دانش‌آموز و تب ارتباطات پدیدار می‌شوند. */
  const notifyCore = createNotifyService({ db, logger });
  notifyCore.registerChannel(createInternalChannel(logger));
  games.setNotifyObserver(async (input) => enqueueToMany(notifyCore, {
    channel: 'internal',
    template: input.template,
    chats: input.chats,
    payloadFor: () => ({ ...input.vars }),
    dedupKeyFor: (chat) => `${input.dedupBase}:${chat}`,
    studentId: input.studentId
  }));

  const app: AppHono = new Hono<{ Bindings: AppBindings; Variables: AppVariables }>();

  (app as unknown as { __games?: ReturnType<typeof createGamesService> }).__games = games;

  app.use('*', async (c, next) => {
    c.set('logger', logger);
    return next();
  });

  applyGenericChain(app, {
    writeLimit: { exceptionPaths: ['/api/auth/login'] },
    notFound: { message: 'مسیر درخواستی یافت نشد' }
  });

  app.use('*', async (c, next) => {
    await next();
    c.header('X-Content-Type-Options', 'nosniff');
    c.header('Referrer-Policy', 'strict-origin-when-cross-origin');
    // صفحات فعالیت هم‌مبدأ فریم‌شدنی: مأموریت کودک /m/:token و پیش‌نمایش بسته
    // درمانگر /play/preview/:token (پخش‌کننده درون‌اپی بانک بازی‌ها)؛ بقیه مسیرها DENY.
    const sameOriginFrameable = /^\/(m|play\/preview)\/[^/]+$/.test(c.req.path);
    c.header('X-Frame-Options', sameOriginFrameable ? 'SAMEORIGIN' : 'DENY');
    c.header('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    c.header('Cross-Origin-Opener-Policy', 'same-origin');
    c.header('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  });

  app.use('*', async (c, next) => {
    const start = Date.now();
    await next();
    logger.child('http').info('request', {
      method: c.req.method,
      path: c.req.path,
      status: c.res.status,
      ms: Date.now() - start
    });
  });

  const BOOT_TS = new Date().toISOString();
  app.get('/health', async (c) => {
    let dbOk = true;
    try {
      await db.queryOne('SELECT 1 AS ok');
    } catch {
      dbOk = false;
    }
    const now = new Date().toISOString();
    return c.json(
      {
        ok: dbOk,
        db: dbOk ? 'up' : 'down',
        module: 'games',
        version: APP_VERSION,
        ts: now,
        worker: 'games',
        server_ts: now,
        boot_ts: BOOT_TS
      },
      dbOk ? 200 : 503,
      { 'Cache-Control': 'no-store' }
    );
  });

  registerGamesPublicRoutes(app, games);

  registerAuthRoutes(app, { audit, logger });

  app.use('/api/*', authMiddleware());
  app.use('/api/*', supervisorGate(audit));

  registerLogoutRoute(app, { audit, logger });

  app.get('/api/me', (c) => {
    const { sessionId: _omit, ...me } = c.get('authContext');
    return c.json({ data: me }, 200);
  });

  registerGamesRoutes(app, games);

  app.onError(errorHandler);
  installNotFound(app, 'مسیر درخواستی یافت نشد');

  return app;
}
