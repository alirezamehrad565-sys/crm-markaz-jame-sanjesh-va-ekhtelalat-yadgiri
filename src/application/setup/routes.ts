import { z } from 'zod';
import { hashPassword, requireRole } from '@core/auth';
import { ConflictError } from '@core/errors';
import type { AppHono } from '@core/shared';
import { createDb } from '@core/db';
import type { DbClient } from '@core/db';
import type { AuditWriter } from '@core/audit';
import type { Logger } from '@core/logger';

export const DEMO_STAFF_IDS = [
  '30000000-0000-4000-8000-000000000301',
  '30000000-0000-4000-8000-000000000302',
  '30000000-0000-4000-8000-000000000303'
] as const;

const SETUP_DONE_KEY = 'setup_completed';

async function readSetupFlag(db: DbClient, key: string): Promise<boolean> {
  const row = await db.queryOne<{ value: string }>(
    `SELECT value FROM settings WHERE key = ? LIMIT 1`,
    [key]
  );
  if (!row) return false;
  return String(row.value).trim() === '1';
}

export async function getSetupStatus(db: DbClient): Promise<{ initialized: boolean; demo_active: boolean }> {
  let completed = false;
  try {
    completed = await readSetupFlag(db, SETUP_DONE_KEY);
  } catch {
    completed = false;
  }
  if (completed) return { initialized: true, demo_active: false };

  let realStaffActive = 0;
  try {
    const placeholders = DEMO_STAFF_IDS.map(() => '?').join(',');
    const row = await db.queryOne<{ n: number }>(
      `SELECT COUNT(*) AS n FROM staff WHERE active = 1 AND id NOT IN (${placeholders})`,
      [...DEMO_STAFF_IDS]
    );
    realStaffActive = row?.n ?? 0;
  } catch {
    realStaffActive = 0;
  }
  return { initialized: realStaffActive > 0, demo_active: realStaffActive === 0 };
}

export interface SetupCompleteDeps {
  db: DbClient;
  audit: AuditWriter;
  logger: Logger;
}

export async function completeSetup(deps: SetupCompleteDeps, closeDemo: boolean): Promise<{ demo_locked: number }> {
  const { db, audit, logger } = deps;
  if (await readSetupFlag(db, SETUP_DONE_KEY)) {
    throw new ConflictError('راه‌اندازی نخست قبلاً کامل شده است');
  }

  let locked = 0;
  if (closeDemo) {
    const randomHash = await hashPassword(crypto.randomUUID() + ':' + crypto.randomUUID());
    for (const id of DEMO_STAFF_IDS) {
      const res = await db.query(
        `UPDATE staff SET active = 0, password_hash = ?, updated_at = ? WHERE id = ? AND active = 1`,
        [randomHash, new Date().toISOString(), id]
      );
      const row = await db.queryOne<{ id: string }>(`SELECT id FROM staff WHERE id = ?`, [id]);
      if (row) {
        locked += 1;
        await audit.log({
          actorId: row.id,
          action: 'setup.demo_locked',
          resourceType: 'staff',
          resourceId: id,
          changes: { active: { from: 1, to: 0 } }
        });
      }
      void res;
    }
  }

  await db.query(
    `INSERT INTO settings (key, value) VALUES (?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
    [SETUP_DONE_KEY, '1']
  );
  await audit.log({
    actorId: 'setup',
    action: 'setup.completed',
    resourceType: 'settings',
    resourceId: SETUP_DONE_KEY,
    changes: { close_demo: { from: null, to: closeDemo } }
  });
  logger.info('setup.completed', { close_demo: closeDemo, demo_locked: locked });
  return { demo_locked: locked };
}

export function registerSetupStatusRoutes(app: AppHono, deps: { logger: Logger }): void {
  app.get('/api/setup/status', async (c) => {
    try {
      const st = await getSetupStatus(createDb(c.env.DB));
      return c.json({ data: st }, 200);
    } catch (err) {
      deps.logger.child('setup').warn('setup.status_failed', {
        error: err instanceof Error ? err.message : String(err)
      });
      return c.json({ data: { initialized: true, demo_active: false } }, 200);
    }
  });
}

const CompleteSchema = z.object({ close_demo: z.boolean().optional().default(true) });

export function registerSetupCompleteRoutes(app: AppHono, deps: SetupCompleteDeps): void {
  app.post('/api/setup/complete', requireRole('manager'), async (c) => {
    const body = CompleteSchema.parse(await c.req.json<unknown>().catch(() => ({})));
    const out = await completeSetup(deps, body.close_demo);
    return c.json({ data: out }, 200);
  });
}
