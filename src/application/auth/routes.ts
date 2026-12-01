import type { AppHono } from '@core/shared';
import { LoginSchema } from '@core/shared';
import { findStaffByUsername, signSessionJwt, verifyPassword, hashPassword, passwordNeedsUpgrade, resolveSessionSecret, getAuthContext, buildSessionCookie, clearSessionCookie } from '@core/auth';
import { createDb } from '@core/db';
import { AuthError, RateLimitError } from '@core/errors';
import type { AuditWriter } from '@core/audit';
import type { Logger } from '@core/logger';
import { bumpQuotaUsage } from '@sync/node-sync/service';

const LOGIN_MAX_FAILURES = 5;
const LOGIN_IP_MAX_FAILURES = 20;
const LOGIN_WINDOW_MINUTES = 15;
const LOGIN_WINDOW_MS = LOGIN_WINDOW_MINUTES * 60 * 1000;

let dummyHashPromise: Promise<string> | null = null;
function getDummyHash(): Promise<string> {
  dummyHashPromise ??= hashPassword(crypto.randomUUID() + crypto.randomUUID());
  return dummyHashPromise;
}

function windowFloorIso(): string {
  return new Date(Date.now() - LOGIN_WINDOW_MS).toISOString();
}

async function throttleRemainingSeconds(db: D1Database, identity: string, maxFailures: number): Promise<number> {
  const row = await db
    .prepare('SELECT fail_count, window_start FROM login_throttle WHERE identity = ? LIMIT 1')
    .bind(identity)
    .first<{ fail_count: number; window_start: string }>();
  if (!row) return 0;
  const started = Date.parse(row.window_start);
  if (!Number.isFinite(started)) return 0;
  const elapsed = Date.now() - started;
  if (elapsed >= LOGIN_WINDOW_MS) return 0;
  if (row.fail_count < maxFailures) return 0;
  return Math.max(1, Math.ceil((LOGIN_WINDOW_MS - elapsed) / 1000));
}

async function recordLoginFailure(db: D1Database, identity: string): Promise<void> {
  await db
    .prepare(
      `INSERT INTO login_throttle (identity, fail_count, window_start)
       VALUES (?, 1, ?)
       ON CONFLICT(identity) DO UPDATE SET
         fail_count = CASE
           WHEN login_throttle.window_start <= ? THEN 1
           ELSE login_throttle.fail_count + 1
         END,
         window_start = CASE
           WHEN login_throttle.window_start <= ? THEN excluded.window_start
           ELSE login_throttle.window_start
         END`
    )
    .bind(identity, new Date().toISOString(), windowFloorIso(), windowFloorIso())
    .run();
}

async function clearThrottle(db: D1Database, identity: string): Promise<void> {
  try {
    await db.prepare('DELETE FROM login_throttle WHERE identity = ? OR window_start <= ?').bind(identity, windowFloorIso()).run();
  } catch {
  }
}

export interface AuthRoutesDeps {
  audit: AuditWriter;
  logger: Logger;
}

export function registerAuthRoutes(app: AppHono, deps: AuthRoutesDeps): void {
  app.post('/api/auth/login', async (c) => {
    const body = LoginSchema.parse(await c.req.json<unknown>());

    await bumpQuotaUsage(createDb(c.env.DB), 'login');

    const identity = body.username.trim().toLowerCase();
    const ip = (c.req.header('cf-connecting-ip') ?? 'unknown').slice(0, 64);
    const ipKey = `ip:${ip}`;

    const blockedFor = await throttleRemainingSeconds(c.env.DB, identity, LOGIN_MAX_FAILURES);
    if (blockedFor > 0) {
      await deps.audit.log({
        actorId: 'anonymous',
        action: 'auth.login_throttled',
        resourceType: 'staff',
        resourceId: identity,
        changes: { retryAfterSeconds: { from: null, to: blockedFor }, scope: { from: null, to: 'identity' } }
      });
      throw new RateLimitError(
        blockedFor,
        `تلاش‌های ناموفق بیش از حد مجاز است — ${Math.ceil(blockedFor / 60)} دقیقه دیگر دوباره تلاش کنید`
      );
    }
    const ipBlockedFor = await throttleRemainingSeconds(c.env.DB, ipKey, LOGIN_IP_MAX_FAILURES);
    if (ipBlockedFor > 0) {
      await deps.audit.log({
        actorId: 'anonymous',
        action: 'auth.login_throttled',
        resourceType: 'staff',
        resourceId: ipKey,
        changes: { retryAfterSeconds: { from: null, to: ipBlockedFor }, scope: { from: null, to: 'ip' } }
      });
      throw new RateLimitError(
        ipBlockedFor,
        `تلاش‌های ناموفق بیش از حد مجاز است — ${Math.ceil(ipBlockedFor / 60)} دقیقه دیگر دوباره تلاش کنید`
      );
    }

    const staff = await findStaffByUsername(c.env.DB, body.username);
    const idKey = staff ? `staff:${staff.id}` : null;
    if (staff && idKey) {
      const idBlockedFor = await throttleRemainingSeconds(c.env.DB, idKey, LOGIN_MAX_FAILURES);
      if (idBlockedFor > 0) {
        await deps.audit.log({
          actorId: 'anonymous',
          action: 'auth.login_throttled',
          resourceType: 'staff',
          resourceId: staff.id,
          changes: { retryAfterSeconds: { from: null, to: idBlockedFor }, scope: { from: null, to: 'identity' } }
        });
        throw new RateLimitError(
          idBlockedFor,
          `تلاش‌های ناموفق بیش از حد مجاز است — ${Math.ceil(idBlockedFor / 60)} دقیقه دیگر دوباره تلاش کنید`
        );
      }
    }

    if (!staff || staff.active !== 1) {
      await verifyPassword(body.password, await getDummyHash());
      await recordLoginFailure(c.env.DB, identity);
      await recordLoginFailure(c.env.DB, ipKey);
      if (idKey) await recordLoginFailure(c.env.DB, idKey);
      await deps.audit.log({
        actorId: 'anonymous',
        action: 'auth.login_failed',
        resourceType: 'staff',
        resourceId: staff?.id ?? 'unknown',
        changes: { reason: { from: null, to: staff ? 'inactive' : 'not_found' } }
      });
      throw new AuthError('نام کاربری یا رمز عبور اشتباه است');
    }

    const ok = await verifyPassword(body.password, staff.password_hash ?? '');
    if (!ok) {
      await recordLoginFailure(c.env.DB, identity);
      await recordLoginFailure(c.env.DB, ipKey);
      if (idKey) await recordLoginFailure(c.env.DB, idKey);
      await deps.audit.log({
        actorId: staff.id,
        action: 'auth.login_failed',
        resourceType: 'staff',
        resourceId: staff.id,
        changes: { reason: { from: null, to: 'bad_password' } }
      });
      throw new AuthError('نام کاربری یا رمز عبور اشتباه است');
    }

    await clearThrottle(c.env.DB, identity);
    if (idKey) await clearThrottle(c.env.DB, idKey);

    if (passwordNeedsUpgrade(staff.password_hash ?? '')) {
      try {
        const upgraded = await hashPassword(body.password);
        await c.env.DB.prepare('UPDATE staff SET password_hash = ? WHERE id = ?')
          .bind(upgraded, staff.id)
          .run();
        deps.logger.child('auth').info('login.password_upgraded', { staffId: staff.id });
      } catch (err) {
        deps.logger.child('auth').warn('login.password_upgrade_failed', {
          error: err instanceof Error ? err.message : String(err)
        });
      }
    }

    const { token, expiresAt, sid } = await signSessionJwt(
      { id: staff.id, fullName: staff.full_name, role: staff.role, email: staff.email },
      await resolveSessionSecret(c.env)
    );

    const nowIso = new Date().toISOString();
    await c.env.DB.prepare(
      'INSERT INTO auth_sessions (sid, staff_id, issued_at, expires_at) VALUES (?, ?, ?, ?)'
    )
      .bind(sid, staff.id, nowIso, expiresAt)
      .run();
    await c.env.DB.prepare('DELETE FROM auth_sessions WHERE expires_at < ?').bind(nowIso).run();

    await deps.audit.log({
      actorId: staff.id,
      action: 'auth.login',
      resourceType: 'staff',
      resourceId: staff.id
    });

    deps.logger.child('auth').info('login.ok', { role: staff.role });

    c.header('Set-Cookie', buildSessionCookie(token));
    return c.json(
      {
        data: {
          token,
          expiresAt,
          staff: {
            id: staff.id,
            fullName: staff.full_name,
            role: staff.role,
            username: staff.username,
            email: staff.email
          }
        }
      },
      200
    );
  });

}

export function registerLogoutRoute(app: AppHono, deps: AuthRoutesDeps): void {
  app.post('/api/auth/logout', async (c) => {
    const ctx = getAuthContext(c);
    if (ctx.sessionId) {
      await c.env.DB.prepare(
        'UPDATE auth_sessions SET revoked_at = ? WHERE sid = ? AND revoked_at IS NULL'
      )
        .bind(new Date().toISOString(), ctx.sessionId)
        .run();
    }
    await deps.audit.log({
      actorId: ctx.staffId,
      action: 'auth.logout',
      resourceType: 'staff',
      resourceId: ctx.staffId
    });
    deps.logger.child('auth').info('logout.ok', { role: ctx.role });
    c.header('Set-Cookie', clearSessionCookie());
    return c.json({ data: { ok: true } }, 200);
  });
}
