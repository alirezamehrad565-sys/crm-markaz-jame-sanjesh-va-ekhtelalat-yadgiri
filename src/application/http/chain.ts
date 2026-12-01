import type { AppHono } from '@core/shared';
import { RateLimitError } from '@core/errors';
import { runWithRequestId } from '@core/audit';
import { API_RATE_LIMIT_WINDOW_MS, makeKeyedRateLimiter, parseApiRateLimitPerMin } from './rate-limit';

export function installRequestId(app: AppHono, path = '/api/*'): void {
  app.use(path, async (c, next) => {
    const requestId = `req-${crypto.randomUUID()}`;
    c.set('requestId', requestId);
    try {
      return await runWithRequestId(requestId, () => next());
    } finally {
      c.header('X-Request-Id', requestId);
    }
  });
}

export interface WriteLimitOptions {
  path?: string;
  exceptionPaths?: string[];
  keyPrefix?: string;
  message?: string;
  onDisabled?: () => void;
}

export function installWriteRateLimit(app: AppHono, opts: WriteLimitOptions = {}): void {
  const path = opts.path ?? '/api/*';
  const exceptions = opts.exceptionPaths ?? ['/api/auth/login'];
  const keyPrefix = opts.keyPrefix ?? '';
  const message = opts.message ?? 'درخواست‌های نوشتنی بیش از حد مجاز است — کمی بعد دوباره تلاش کنید';
  const apiRateLimiter = makeKeyedRateLimiter(API_RATE_LIMIT_WINDOW_MS);
  let disabledLogged = false;
  app.use(path, async (c, next) => {
    if (c.req.method !== 'POST' && c.req.method !== 'PUT' && c.req.method !== 'PATCH' && c.req.method !== 'DELETE') {
      return next();
    }
    if (exceptions.includes(c.req.path)) return next();
    const perMin = parseApiRateLimitPerMin(c.env?.API_RATE_LIMIT_PER_MIN);
    if (perMin <= 0) {
      if (opts.onDisabled && !disabledLogged) {
        disabledLogged = true;
        opts.onDisabled();
      }
      return next();
    }
    const ip = (c.req.header('cf-connecting-ip') ?? 'unknown').slice(0, 64);
    if (!apiRateLimiter.allow(`${keyPrefix}${perMin}:${ip}`, perMin)) {
      c.header('Retry-After', String(Math.ceil(API_RATE_LIMIT_WINDOW_MS / 1000)));
      throw new RateLimitError(Math.ceil(API_RATE_LIMIT_WINDOW_MS / 1000), message);
    }
    return next();
  });
}


export function installNoStore(app: AppHono, path = '/api/*'): void {
  app.use(path, async (c, next) => {
    await next();
    c.header('Cache-Control', 'no-store');
  });
}

export function installNotFound(app: AppHono, message?: string): void {
  app.notFound((c) =>
    c.json(message ? { error: 'NOT_FOUND', message } : { error: 'NOT_FOUND' }, 404)
  );
}

export interface GenericChainOptions {
  requestIdPath?: string;
  writeLimit?: WriteLimitOptions;
  noStorePath?: string;
  notFound?: { message?: string } | null;
}

export function applyGenericChain(app: AppHono, opts: GenericChainOptions = {}): void {
  installRequestId(app, opts.requestIdPath ?? '/api/*');
  if (opts.writeLimit) installWriteRateLimit(app, opts.writeLimit);
  installNoStore(app, opts.noStorePath ?? '/api/*');
  if (opts.notFound !== null) installNotFound(app, opts.notFound?.message);
}
