import { runWithRequestId } from '@core/audit';
import { parseApiRateLimitPerMin, parseTokenGetRateLimitPerMin, makeKeyedRateLimiter, API_RATE_LIMIT_WINDOW_MS } from '@app/http';
import { RateLimitError } from '@core/errors';
import { maskSensitivePath } from '@core/shared/log-mask';
import { JSON_API_CSP } from '@core/shared/csp';
import { installRequestId as installRequestIdGeneric, installWriteRateLimit as installWriteRateLimitGeneric, installNoStore as installNoStoreGeneric } from '@app/http/chain';
import type { AppHono } from '@core/shared';
import type { Services } from './composition';

function installLoggerContext(app: AppHono, services: Services): void {
  app.use('*', async (c, next) => {
    c.set('logger', services.logger);
    return next();
  });
}

function installRequestId(app: AppHono): void {
  installRequestIdGeneric(app);
}

function installWriteRateLimit(app: AppHono, services: Services): void {
  installWriteRateLimitGeneric(app, {
    onDisabled: () => services.logger.child('http').warn('api_rate_limit.disabled', { reason: 'API_RATE_LIMIT_PER_MIN=0' })
  });
}

function installTokenGetRateLimit(app: AppHono, services: Services): void {
  const tokenGetLimiter = makeKeyedRateLimiter(API_RATE_LIMIT_WINDOW_MS);
  let tokenGetDisabledLogged = false;
  app.use('*', async (c, next) => {
    if (c.req.method !== 'GET') return next();
    const p = c.req.path;
    if (!/^\/m\/[^/]+/.test(p) && !p.startsWith('/api/m/')) return next();
    const perMin = parseTokenGetRateLimitPerMin(c.env?.API_TOKEN_GET_RATE_LIMIT_PER_MIN);
    if (perMin <= 0) {
      if (!tokenGetDisabledLogged) {
        tokenGetDisabledLogged = true;
        services.logger.child('http').warn('api_token_get_rate_limit.disabled', {
          reason: 'API_TOKEN_GET_RATE_LIMIT_PER_MIN=0'
        });
      }
      return next();
    }
    const ip = (c.req.header('cf-connecting-ip') ?? 'unknown').slice(0, 64);
    if (!tokenGetLimiter.allow(`tg:${perMin}:${ip}`, perMin)) {
      c.header('Retry-After', String(Math.ceil(API_RATE_LIMIT_WINDOW_MS / 1000)));
      throw new RateLimitError(
        Math.ceil(API_RATE_LIMIT_WINDOW_MS / 1000),
        'درخواست‌های لینک عمومی بیش از حد مجاز است — کمی بعد دوباره تلاش کنید'
      );
    }
    return next();
  });
}

function installSecurityAndCacheHeaders(app: AppHono): void {
  app.use('*', async (c, next) => {
    await next();
    c.header('X-Content-Type-Options', 'nosniff');
    c.header('Referrer-Policy', 'strict-origin-when-cross-origin');
    // صفحات فعالیت هم‌مبدأ فریم‌شدنی: مأموریت کودک /m/:token و پیش‌نمایش بستهٔ
    // درمانگر /play/preview/:token (پخش‌کنندهٔ درون‌اپی بانک بازی‌ها)؛ بقیهٔ مسیرها DENY.
    const sameOriginFrameable = /^\/(m|play\/preview)\/[^/]+$/.test(c.req.path);
    c.header('X-Frame-Options', sameOriginFrameable ? 'SAMEORIGIN' : 'DENY');
    c.header('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    c.header('Cross-Origin-Opener-Policy', 'same-origin');
    c.header('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    if (!c.res.headers.get('Content-Security-Policy') && (c.res.headers.get('Content-Type') ?? '').includes('application/json')) {
      c.header('Content-Security-Policy', JSON_API_CSP);
    }
  });

  installNoStoreGeneric(app);

  app.use('/public/exercise-files/*', async (c, next) => {
    await next();
    c.header('Cache-Control', 'private, no-store');
  });
  app.use('/public/announcements', async (c, next) => {
    await next();
    c.header('Cache-Control', 'public, max-age=60');
  });
}

function installRequestLogger(app: AppHono, services: Services): void {
  app.use('*', async (c, next) => {
    const start = Date.now();
    await next();
    services.logger.child('http').info('request', {
      method: c.req.method,
      path: maskSensitivePath(c.req.path),
      status: c.res.status,
      ms: Date.now() - start
    });
  });
}

export function installGlobalMiddleware(app: AppHono, services: Services): void {
  installLoggerContext(app, services);
  installRequestId(app);
  installWriteRateLimit(app, services);
  installTokenGetRateLimit(app, services);
  installSecurityAndCacheHeaders(app);
  installRequestLogger(app, services);
}
