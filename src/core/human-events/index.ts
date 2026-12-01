import type { DbClient } from '@core/db';

export const HUMAN_EVENTS_QUEUE_KEY = 'sys_human_events';

export const HUMAN_EVENTS_MAX = 200;

export interface HumanEvent {
  ts: string;
  source: string;
  msg: string;
}

export async function pushHumanEvent(db: DbClient, msg: string, source: string): Promise<void> {
  try {
    let list: HumanEvent[] = [];
    const row = await db.queryOne<{ value: string }>(`SELECT value FROM settings WHERE key = ?`, [
      HUMAN_EVENTS_QUEUE_KEY
    ]);
    if (row?.value) {
      const parsed: unknown = JSON.parse(row.value);
      if (Array.isArray(parsed)) list = parsed as HumanEvent[];
    }
    list.push({ ts: new Date().toISOString(), source, msg });
    while (list.length > HUMAN_EVENTS_MAX) list.shift();
    await db.execute(
      `INSERT INTO settings (key, value, updated_by) VALUES (?, ?, 'system')
       ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_by = 'system', updated_at = datetime('now')`,
      [HUMAN_EVENTS_QUEUE_KEY, JSON.stringify(list)]
    );
  } catch {
  }
}

export async function readHumanEvents(db: DbClient, limit: number = HUMAN_EVENTS_MAX): Promise<HumanEvent[]> {
  try {
    const row = await db.queryOne<{ value: string }>(`SELECT value FROM settings WHERE key = ?`, [
      HUMAN_EVENTS_QUEUE_KEY
    ]);
    if (!row?.value) return [];
    const parsed: unknown = JSON.parse(row.value);
    return Array.isArray(parsed) ? (parsed as HumanEvent[]).slice(-limit) : [];
  } catch {
    return [];
  }
}
