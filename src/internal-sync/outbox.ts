import { z } from 'zod';
import { APP_VERSION } from '@core/version';
import type { DbClient } from '@core/db';
import { ValidationError } from '@core/errors';
import {
  NODE_PUSH_DOMAIN_SET,
  ClientErrorPayloadSchema,
  HealthPingPayloadSchema,
  UsageSummaryPayloadSchema
} from '@sync/node-sync';
import type { NodePushDomain } from '@sync/node-sync';


export const OUTBOX_MAX_ITEMS = 200;

export const OutboxSinceSchema = z.iso.datetime();

export function parseOutboxSince(raw: string | null | undefined): string | null {
  const s = raw?.trim();
  if (!s) return null;
  const parsed = OutboxSinceSchema.safeParse(s);
  if (!parsed.success) throw new ValidationError('پارامتر since باید ISO-UTC معتبر باشد (پسوند Z)');
  return parsed.data;
}


export interface OutboxItem {
  id: string;
  domain: NodePushDomain;
  at: string;
  payload: Record<string, unknown>;
}

export interface OutboxPage {
  items: OutboxItem[];
  generated_at: string;
}


interface ClientErrorQueryRow {
  id: string;
  at: string;
  message: string;
  source: string | null;
  line: number | null;
  col: number | null;
  stack: string | null;
  url: string | null;
  app_version: string | null;
}

const CLIENT_ERROR_COLUMNS = `id,
  COALESCE(strftime('%Y-%m-%dT%H:%M:%SZ', occurred_at), occurred_at) AS at,
  message, source, line_no AS line, col_no AS col, stack, url, app_version`;

function sinceToSqlCutoff(sinceIso: string): string {
  return sinceIso.slice(0, 19).replace('T', ' ');
}

async function clientErrorItems(db: DbClient, since: string | null): Promise<OutboxItem[]> {
  const sql = `SELECT ${CLIENT_ERROR_COLUMNS}
                 FROM client_errors
                 ${since ? 'WHERE occurred_at > ?' : ''}
                ORDER BY occurred_at ASC, id ASC
                LIMIT ?`;
  const params = since ? [sinceToSqlCutoff(since), OUTBOX_MAX_ITEMS] : [OUTBOX_MAX_ITEMS];
  const rows = await db.query<ClientErrorQueryRow>(sql, params);
  if (!NODE_PUSH_DOMAIN_SET.has('client_errors')) return [];
  const items: OutboxItem[] = [];
  for (const r of rows) {
    const parsed = ClientErrorPayloadSchema.safeParse({
      message: r.message,
      source: r.source,
      line: r.line,
      col: r.col,
      stack: r.stack,
      url: r.url,
      app_version: r.app_version
    });
    if (!parsed.success) continue;
    items.push({ id: String(r.id), domain: 'client_errors', at: String(r.at), payload: parsed.data as Record<string, unknown> });
  }
  return items;
}


async function healthPingItem(db: DbClient, now: Date): Promise<OutboxItem> {
  const errs24h = await db.queryOne<{ n: number }>(
    "SELECT COUNT(*) AS n FROM client_errors WHERE occurred_at >= datetime('now', '-24 hours')"
  );
  const hour = now.toISOString().slice(0, 13);
  const payload = HealthPingPayloadSchema.parse({
    ok: true,
    version: APP_VERSION,
    counters: { client_errors_24h: Number(errs24h?.n ?? 0) }
  });
  return {
    id: `ping-${hour}`,
    domain: 'health_ping',
    at: `${hour}:00:00Z`,
    payload: payload as Record<string, unknown>
  };
}


interface UsageCounterQuery {
  key: string;
  sql: string;
}

const USAGE_COUNTERS: readonly UsageCounterQuery[] = [
  { key: 'students_active', sql: 'SELECT COUNT(*) AS n FROM students WHERE active = 1' },
  { key: 'appointments_total', sql: 'SELECT COUNT(*) AS n FROM appointments' },
  {
    key: 'appointments_7d',
    sql: "SELECT COUNT(*) AS n FROM appointments WHERE created_at >= datetime('now', '-7 days')"
  },
  { key: 'day_notes_total', sql: 'SELECT COUNT(*) AS n FROM day_notes' },
  {
    key: 'audit_events_24h',
    sql: "SELECT COUNT(*) AS n FROM audit_log WHERE created_at >= datetime('now', '-24 hours')"
  },
  { key: 'inbox_items_total', sql: 'SELECT COUNT(*) AS n FROM node_sync_inbox' }
];

async function usageSummaryItem(db: DbClient, now: Date): Promise<OutboxItem | null> {
  if (!NODE_PUSH_DOMAIN_SET.has('usage_summary')) return null;
  const counters: Record<string, number> = {};
  for (const c of USAGE_COUNTERS) {
    try {
      const row = await db.queryOne<{ n: number }>(c.sql);
      const n = Number(row?.n ?? 0);
      if (Number.isFinite(n)) counters[c.key] = n;
    } catch {
    }
  }
  const parsed = UsageSummaryPayloadSchema.safeParse(counters);
  if (!parsed.success) return null;
  const day = now.toISOString().slice(0, 10);
  return {
    id: `usage-${day}`,
    domain: 'usage_summary',
    at: `${day}T00:00:00Z`,
    payload: parsed.data as Record<string, unknown>
  };
}


export async function buildOutboxPage(
  db: DbClient,
  since: string | null,
  now: Date = new Date()
): Promise<OutboxPage> {
  const [errors, ping, usage] = await Promise.all([
    clientErrorItems(db, since),
    healthPingItem(db, now),
    usageSummaryItem(db, now)
  ]);
  const includePing = !since || Date.parse(ping.at) > Date.parse(since);
  const includeUsage = usage !== null && (!since || Date.parse(usage.at) > Date.parse(since));
  const items: OutboxItem[] = [...errors];
  if (includeUsage && usage) items.push(usage);
  if (includePing) items.push(ping);
  items.sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  return { items: items.slice(0, OUTBOX_MAX_ITEMS), generated_at: now.toISOString() };
}
