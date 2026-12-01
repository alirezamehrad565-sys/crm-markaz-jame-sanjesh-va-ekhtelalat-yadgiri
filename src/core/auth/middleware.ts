import type { Context, MiddlewareHandler } from 'hono';
import type { AppBindings, AppVariables, AuthContext } from '@core/shared';
import { FEATURES } from '@core/shared';
import { AuthError, ForbiddenError } from '@core/errors';
import { verifyAccessToken } from './jwt';
import { verifySessionJwt } from './session-jwt';
import { resolveSessionSecret } from './runtime-secret';
import { getStaffById, resolveStaffByEmail } from './staff';
import { findApiKeyByHash, hashApiKey, looksLikeApiKey, touchApiKeyLastUsed } from './api-keys';
import { readSessionCookie } from './session-cookie';

type Env = { Bindings: AppBindings; Variables: AppVariables };

const DEV_STAFF_HEADER = 'X-Dev-Staff-Id';
const ACCESS_JWT_HEADER = 'Cf-Access-Jwt-Assertion';
const API_KEY_HEADER = 'X-Api-Key';

export function authMiddleware(): MiddlewareHandler<Env> {
  return async (c: Context<Env>, next) => {
    const env = c.env;
    const db = env.DB;

    if (env.ENV === 'development' && env.DEV_IMPERSONATION === '1') {
      const devStaffId = c.req.header(DEV_STAFF_HEADER);
      if (devStaffId) {
        const staff = await getStaffById(db, devStaffId);
        if (!staff || staff.active !== 1) {
          throw new AuthError('کاربر یافت نشد یا غیرفعال است');
        }
        c.set('authContext', {
          staffId: staff.id,
          email: staff.email,
          role: staff.role,
          displayName: staff.full_name
        } satisfies AuthContext);
        return next();
      }
    }

    const apiKey = FEATURES.apiKeys ? c.req.header(API_KEY_HEADER) : undefined;
    if (apiKey) {
      if (!looksLikeApiKey(apiKey)) {
        throw new AuthError('شکل کلید API معتبر نیست');
      }
      const keyHash = await hashApiKey(apiKey);
      const keyRow = await findApiKeyByHash(db, keyHash);
      if (!keyRow || keyRow.active !== 1) {
        throw new AuthError('کلید API نامعتبر یا باطل‌شده است');
      }
      const owner = await getStaffById(db, keyRow.created_by);
      if (!owner || owner.active !== 1) {
        throw new AuthError('مالک کلید فعال نیست');
      }
      c.executionCtx.waitUntil(touchApiKeyLastUsed(db, keyRow.id));
      c.set('authContext', {
        staffId: owner.id,
        email: `api-key+${keyRow.prefix}@keys.local`,
        role: keyRow.role,
        displayName: `کلید: ${keyRow.name}`
      } satisfies AuthContext);
      return next();
    }

    const authHeader = c.req.header('Authorization');
    const bearerToken = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : undefined;
    const fromCookie = !bearerToken;
    const sessionToken = fromCookie
      ? readSessionCookie(c.req.header('Cookie'))
      : bearerToken;
    if (sessionToken) {
      if (fromCookie) {
        const method = c.req.method.toUpperCase();
        const origin = c.req.header('Origin');
        if (method !== 'GET' && method !== 'HEAD' && method !== 'OPTIONS' && origin) {
          if (origin !== new URL(c.req.url).origin) {
            throw new ForbiddenError('درخواست بین‌مبدأ با کوکی نشست مجاز نیست');
          }
        }
      }
      const payload = await verifySessionJwt(sessionToken, await resolveSessionSecret(env));
      if (payload) {
        if (!payload.sid) {
          throw new AuthError('توکن فاقد شناسهٔ نشست است — ورود دوباره لازم است');
        }
        const nowIso = new Date().toISOString();
        const session = await db
          .prepare('SELECT revoked_at, expires_at, staff_id FROM auth_sessions WHERE sid = ?')
          .bind(payload.sid)
          .first<{ revoked_at: string | null; expires_at: string; staff_id: string }>();
        if (!session || session.revoked_at !== null || session.expires_at <= nowIso) {
          throw new AuthError('نشست باطل یا منقضی شده است — ورود دوباره لازم است');
        }
        if (session.staff_id !== payload.sub) {
          throw new AuthError('نشست به کاربر دیگری تعلق دارد — ورود دوباره لازم است');
        }
        const staff = await getStaffById(db, payload.sub);
        if (!staff || staff.active !== 1) {
          throw new AuthError('کاربر یافت نشد یا غیرفعال است');
        }
        c.set('authContext', {
          staffId: staff.id,
          email: staff.email,
          role: staff.role,
          displayName: staff.full_name,
          sessionId: payload.sid
        } satisfies AuthContext);
        return next();
      }
    }

    const token = c.req.header(ACCESS_JWT_HEADER);
    if (!token) {
      throw new AuthError('توکن دسترسی موجود نیست');
    }

    const payload = await verifyAccessToken(token, env.CF_ACCESS_TEAM_DOMAIN);
    if (!payload) {
      throw new AuthError('توکن دسترسی نامعتبر است');
    }

    const staff = await resolveStaffByEmail(db, payload.email);
    if (!staff || staff.active !== 1) {
      throw new AuthError('کاربر مجاز نیست');
    }

    c.set('authContext', {
      staffId: staff.id,
      email: staff.email,
      role: staff.role,
      displayName: staff.full_name
    } satisfies AuthContext);

    return next();
  };
}

export function requireRole(...roles: string[]): MiddlewareHandler<Env> {
  return async (c: Context<Env>, next) => {
    const ctx = c.get('authContext');
    if (!ctx) throw new AuthError();
    if (roles.length > 0 && !roles.includes(ctx.role)) {
      throw new ForbiddenError('نقش کاربر مجاز نیست');
    }
    return next();
  };
}

export function supervisorGate(audit: { log(entry: { actorId: string; action: string; resourceType: string; resourceId: string; changes?: unknown }): Promise<void> }): MiddlewareHandler<Env> {
  return async (c: Context<Env>, next) => {
    const ctx = c.get('authContext');
    if (!ctx || ctx.role !== 'supervisor') return next();

    const path = new URL(c.req.url).pathname;
    const method = c.req.method.toUpperCase();
    const allowed = method === 'GET';

    if (!allowed) {
      try {
        await audit.log({
          actorId: ctx.staffId,
          action: 'supervisor.denied',
          resourceType: 'route',
          resourceId: `${method} ${path}`,
          changes: { role: { from: null, to: 'supervisor' } }
        });
      } catch {
      }
      throw new ForbiddenError('حساب ناظر فقط خواندنی است — ثبت یا تغییر اطلاعات مجاز نیست');
    }
    return next();
  };
}

export function getAuthContext(c: Context<Env>): AuthContext {
  const ctx = c.get('authContext');
  if (!ctx) throw new AuthError();
  return ctx;
}
