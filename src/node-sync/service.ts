import { z } from 'zod';
import { hashApiKey } from '@core/auth';
import type { DbClient } from '@core/db';
import type { AuditWriter } from '@core/audit';
import { APP_VERSION } from '@core/version';


export const NODE_PULL_DOMAINS = ['announcements', 'packages', 'library'] as const;
export const NODE_PUSH_DOMAINS = ['usage_summary', 'client_errors', 'health_ping'] as const;

export type NodePullDomain = (typeof NODE_PULL_DOMAINS)[number];
export type NodePushDomain = (typeof NODE_PUSH_DOMAINS)[number];

export const NODE_PULL_DOMAIN_SET: ReadonlySet<string> = new Set(NODE_PULL_DOMAINS);
export const NODE_PUSH_DOMAIN_SET: ReadonlySet<string> = new Set(NODE_PUSH_DOMAINS);


export const NODE_PUSH_MIN_INTERVAL_MS = 15 * 60_000;
export const NODE_PUSH_CATCHUP_HEADER = 'X-CP-Node-Catchup';
export const NODE_PUSH_MAX_ITEMS = 100;
export const NODE_PUSH_BODY_MAX_BYTES = 256 * 1024;
export const NODE_PULL_DEFAULT_LIMIT = 50;
export const NODE_PULL_MAX_LIMIT = 100;
export const NODE_CODE_PATTERN = /^DESKTOP:[A-Za-z0-9][A-Za-z0-9._-]{2,63}$/;

type Stringish = string | undefined | null;

function clean(v: Stringish): string | null {
  const s = v?.trim();
  return s ? s : null;
}

export function bearerToken(header: Stringish): string | null {
  const s = clean(header);
  if (!s) return null;
  return s.startsWith('Bearer ') ? clean(s.slice(7)) : null;
}


const NODE_KEY_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';

export interface GeneratedNodeKey {
  token: string;
  keyHash: string;
  fingerprint: string;
}

function randomKeySuffix(length = 40): string {
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  let out = '';
  for (let i = 0; i < length; i += 1) out += NODE_KEY_ALPHABET[bytes[i] % NODE_KEY_ALPHABET.length];
  return out;
}

export async function generateNodeKey(): Promise<GeneratedNodeKey> {
  const token = `nk_live_${randomKeySuffix()}`;
  const keyHash = await hashApiKey(token);
  return { token, keyHash, fingerprint: keyHash.slice(0, 12) };
}

export function timingSafeHexEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}


export interface SyncNodeRow {
  node_code: string;
  label: string | null;
  key_hash: string;
  key_fingerprint: string;
  key_rotated_at: string;
  active: number;
  last_pull_at: string | null;
  last_push_attempt_at: string | null;
  last_push_ok_at: string | null;
  created_at: string;
}

const NODE_ROW_COLUMNS =
  'node_code, label, key_hash, key_fingerprint, key_rotated_at, active, last_pull_at, last_push_attempt_at, last_push_ok_at, created_at';

export class NodeCodeInvalidError extends Error {
  constructor() {
    super('کد نود باید شکل DESKTOP:<install-id> داشته باشد');
    this.name = 'NodeCodeInvalidError';
  }
}

export interface NodeRegistration {
  node_code: string;
  label: string | null;
  key_fingerprint: string;
  created_at: string;
}

export async function registerNode(
  db: DbClient,
  audit: AuditWriter,
  input: { nodeCode: string; label: string | null; actorStaffId: string }
): Promise<{ registration: NodeRegistration; nodeKey: string }> {
  const code = clean(input.nodeCode);
  if (!code || !NODE_CODE_PATTERN.test(code)) throw new NodeCodeInvalidError();
  const label = clean(input.label)?.slice(0, 120) ?? null;
  const { token, keyHash, fingerprint } = await generateNodeKey();
  const createdAt = new Date().toISOString();

  const registration = await db.transaction(async (tx) => {
    const dup = await tx.queryOne<{ node_code: string }>(
      'SELECT node_code FROM sync_nodes WHERE node_code = ?',
      [code]
    );
    if (dup) {
      throw new Error('NODE_CODE_TAKEN');
    }
    await tx.execute(
      `INSERT INTO sync_nodes (node_code, label, key_hash, key_fingerprint, key_rotated_at, active, created_by, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, 1, ?, ?, ?)`,
      [code, label, keyHash, fingerprint, createdAt, input.actorStaffId, createdAt, createdAt]
    );
    await audit.logInTransaction(tx, {
      actorId: input.actorStaffId,
      action: 'node.register',
      resourceType: 'node',
      resourceId: code,
      changes: { label: { from: null, to: label }, key_fingerprint: { from: null, to: fingerprint } }
    });
    return { node_code: code, label, key_fingerprint: fingerprint, created_at: createdAt };
  });

  return { registration, nodeKey: token };
}

export interface NodeKeyRotation {
  node_code: string;
  key_fingerprint: string;
  rotated_at: string;
}

export async function rotateNodeKey(
  db: DbClient,
  audit: AuditWriter,
  input: { nodeCode: string; actorStaffId: string }
): Promise<{ rotation: NodeKeyRotation; nodeKey: string }> {
  const code = clean(input.nodeCode);
  if (!code) throw new NodeCodeInvalidError();
  const current = await db.queryOne<SyncNodeRow>(`SELECT ${NODE_ROW_COLUMNS} FROM sync_nodes WHERE node_code = ?`, [code]);
  if (!current) throw new Error('NODE_MISSING');
  const { token, keyHash, fingerprint } = await generateNodeKey();
  const rotatedAt = new Date().toISOString();
  await db.transaction(async (tx) => {
    await tx.execute(
      `UPDATE sync_nodes SET key_hash = ?, key_fingerprint = ?, key_rotated_at = ?, updated_at = ? WHERE node_code = ?`,
      [keyHash, fingerprint, rotatedAt, rotatedAt, code]
    );
    await audit.logInTransaction(tx, {
      actorId: input.actorStaffId,
      action: 'node.rotate_key',
      resourceType: 'node',
      resourceId: code,
      changes: { key_fingerprint: { from: current.key_fingerprint, to: fingerprint } }
    });
  });
  return { rotation: { node_code: code, key_fingerprint: fingerprint, rotated_at: rotatedAt }, nodeKey: token };
}

export async function revokeNode(
  db: DbClient,
  audit: AuditWriter,
  input: { nodeCode: string; actorStaffId: string }
): Promise<{ node_code: string; active: 0 }> {
  const code = clean(input.nodeCode);
  if (!code) throw new NodeCodeInvalidError();
  const current = await db.queryOne<SyncNodeRow>(`SELECT ${NODE_ROW_COLUMNS} FROM sync_nodes WHERE node_code = ?`, [code]);
  if (!current) throw new Error('NODE_MISSING');
  await db.transaction(async (tx) => {
    await tx.execute(`UPDATE sync_nodes SET active = 0, updated_at = ? WHERE node_code = ?`, [new Date().toISOString(), code]);
    await audit.logInTransaction(tx, {
      actorId: input.actorStaffId,
      action: 'node.revoke',
      resourceType: 'node',
      resourceId: code,
      changes: { active: { from: current.active === 1, to: false } }
    });
  });
  return { node_code: code, active: 0 };
}

export interface SyncNodeListItem {
  node_code: string;
  label: string | null;
  active: boolean;
  key_fingerprint: string;
  key_rotated_at: string;
  last_pull_at: string | null;
  last_push_ok_at: string | null;
  created_at: string;
}

export async function listNodes(db: DbClient): Promise<SyncNodeListItem[]> {
  const rows = await db.query<SyncNodeRow>(
    `SELECT ${NODE_ROW_COLUMNS} FROM sync_nodes ORDER BY created_at DESC, node_code ASC`,
    []
  );
  return rows.map((r) => ({
    node_code: r.node_code,
    label: r.label,
    active: r.active === 1,
    key_fingerprint: r.key_fingerprint,
    key_rotated_at: r.key_rotated_at,
    last_pull_at: r.last_pull_at,
    last_push_ok_at: r.last_push_ok_at,
    created_at: r.created_at
  }));
}


export type NodeAuthOutcome =
  | { ok: true; node: SyncNodeRow }
  | { ok: false; fingerprint: string };

export async function verifyNodeCredentials(
  db: DbClient,
  input: { nodeCode: Stringish; bearer: Stringish }
): Promise<NodeAuthOutcome> {
  const code = clean(input.nodeCode);
  const key = clean(input.bearer);
  const hash = await hashApiKey(key ?? '');
  const fingerprint = hash.slice(0, 12);
  if (!code || !key) return { ok: false, fingerprint };
  const node = await db.queryOne<SyncNodeRow>(
    `SELECT ${NODE_ROW_COLUMNS} FROM sync_nodes WHERE node_code = ?`,
    [code]
  );
  if (!node || node.active !== 1) return { ok: false, fingerprint };
  if (!timingSafeHexEqual(node.key_hash, hash)) return { ok: false, fingerprint };
  return { ok: true, node };
}


export function shouldAttemptNodePush(
  lastAttemptIso: string | null,
  now: Date,
  minIntervalMs: number = NODE_PUSH_MIN_INTERVAL_MS
): boolean {
  if (!lastAttemptIso) return true;
  const t = Date.parse(lastAttemptIso);
  if (Number.isNaN(t)) return true;
  return now.getTime() - t >= minIntervalMs;
}

export async function stampNodePushAttempt(db: DbClient, nodeCode: string, at: Date): Promise<void> {
  await db.execute(
    `UPDATE sync_nodes SET last_push_attempt_at = ?, updated_at = ? WHERE node_code = ?`,
    [at.toISOString(), at.toISOString(), nodeCode]
  );
}

export async function stampNodePushOk(db: DbClient, nodeCode: string, at: Date): Promise<void> {
  await db.execute(
    `UPDATE sync_nodes SET last_push_ok_at = ?, last_push_attempt_at = ?, updated_at = ? WHERE node_code = ?`,
    [at.toISOString(), at.toISOString(), at.toISOString(), nodeCode]
  );
}

export async function stampNodePull(db: DbClient, nodeCode: string, at: Date): Promise<void> {
  await db.execute(
    `UPDATE sync_nodes SET last_pull_at = ?, updated_at = ? WHERE node_code = ?`,
    [at.toISOString(), at.toISOString(), nodeCode]
  );
}


export interface NodePullItem {
  id: string;
  domain: NodePullDomain;
  updated_at: string;
  payload: Record<string, unknown>;
}

export interface PullPageResult {
  items: NodePullItem[];
  next_cursor: string | null;
}

export interface NodeCursor {
  d: string;
  t: string;
  i: string;
}

function toBase64Url(s: string): string {
  const bytes = new TextEncoder().encode(s);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 1) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(s: string): string | null {
  try {
    const norm = s.replace(/-/g, '+').replace(/_/g, '/');
    const pad = norm.length % 4 === 0 ? '' : '='.repeat(4 - (norm.length % 4));
    const bin = atob(norm + pad);
    const bytes = Uint8Array.from(bin, (ch) => ch.charCodeAt(0));
    return new TextDecoder().decode(bytes);
  } catch {
    return null;
  }
}

export function encodeNodeCursor(c: NodeCursor): string {
  return toBase64Url(JSON.stringify({ d: c.d.slice(0, 40), t: c.t.slice(0, 40), i: c.i.slice(0, 200) }));
}

export function decodeNodeCursor(raw: Stringish): NodeCursor | null {
  const s = clean(raw);
  if (!s) return null;
  if (s.length > 512) return null;
  const json = fromBase64Url(s);
  if (!json) return null;
  try {
    const parsed = JSON.parse(json) as { d?: unknown; t?: unknown; i?: unknown };
    if (typeof parsed.d !== 'string' || typeof parsed.t !== 'string' || typeof parsed.i !== 'string') return null;
    if (parsed.t.length === 0 || parsed.i.length === 0) return null;
    return { d: parsed.d, t: parsed.t, i: parsed.i };
  } catch {
    return null;
  }
}

function parseJsonSafe(text: string | null | undefined): unknown {
  if (!text) return null;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return null;
  }
}

interface PullSource {
  domain: NodePullDomain;
  from: string;
  fromWhere: string;
  idExpr?: string;
  columns: string;
  payload: (data: unknown) => Record<string, unknown>;
}

const ISO_NORM = `strftime('%Y-%m-%dT%H:%M:%SZ', updated_at)`;

const PULL_SOURCES: readonly PullSource[] = [
  {
    domain: 'announcements',
    from: 'announcements',
    columns: `json_object('title', title, 'body', body, 'show_login', show_login, 'show_panel', show_panel,
                           'active', active, 'created_at', created_at)`,
    fromWhere: 'active = 1',
    payload: (d) => {
      const o = (d ?? {}) as Record<string, unknown>;
      return {
        title: o.title,
        body: o.body,
        show_login: o.show_login === 1,
        show_panel: o.show_panel === 1,
        active: o.active === 1,
        created_at: o.created_at
      };
    }
  },
  {
    domain: 'packages',
    from: 'game_packages',
    idExpr: `id || '@' || version`,
    columns: `json_object('version', version, 'title_fa', title_fa, 'evidence_level', evidence_level,
                           'dose_json', dose_json, 'body_json', body_json, 'status', status)`,
    fromWhere: `status = 'published'`,
    payload: (d) => {
      const o = (d ?? {}) as Record<string, unknown>;
      return {
        version: o.version,
        title_fa: o.title_fa,
        evidence_level: o.evidence_level,
        dose: parseJsonSafe(o.dose_json as string | null),
        body: parseJsonSafe(o.body_json as string | null),
        status: o.status
      };
    }
  },
  {
    domain: 'library',
    from: 'network_content',
    columns: `json_object('kind', kind, 'title', title, 'summary', summary, 'body', body,
                           'tags', tags, 'source_center', source_center)`,
    fromWhere: `origin = 'cp' AND active = 1`,
    payload: (d) => {
      const o = (d ?? {}) as Record<string, unknown>;
      return {
        kind: o.kind,
        title: o.title,
        summary: o.summary,
        body: parseJsonSafe(o.body as string | null),
        tags: parseJsonSafe(o.tags as string | null) ?? [],
        source_center: o.source_center
      };
    }
  }
];

export async function pullNodePage(
  db: DbClient,
  opts: { domains: readonly NodePullDomain[]; cursor: NodeCursor | null; limit: number }
): Promise<PullPageResult> {
  const branches: string[] = [];
  const params: unknown[] = [];
  const sources = PULL_SOURCES.filter((s) => opts.domains.includes(s.domain));
  for (const src of sources) {
    let branch = `SELECT '${src.domain}' AS domain, ${src.idExpr ?? 'id'} AS id, ${ISO_NORM} AS updated_at, ${src.columns} AS data
                    FROM ${src.from} WHERE ${src.fromWhere}`;
    if (opts.cursor) {
      branch += ` AND (${ISO_NORM} > ? OR (${ISO_NORM} = ? AND (id > ? OR (id = ? AND '${src.domain}' > ?))))`;
      params.push(opts.cursor.t, opts.cursor.t, opts.cursor.i, opts.cursor.i, opts.cursor.d);
    }
    branches.push(branch);
  }
  if (branches.length === 0) return { items: [], next_cursor: null };

  const sql = `SELECT * FROM (${branches.join(' UNION ALL ')}) ORDER BY updated_at ASC, id ASC, domain ASC LIMIT ?`;
  params.push(opts.limit + 1);
  const rows = await db.query<Record<string, unknown> & { domain: string }>(sql, params);

  const hasMore = rows.length > opts.limit;
  const page = hasMore ? rows.slice(0, opts.limit) : rows;
  const items: NodePullItem[] = page.map((r) => {
    const src = sources.find((s) => s.domain === r.domain) as PullSource;
    return {
      id: String(r.id),
      domain: r.domain as NodePullDomain,
      updated_at: String(r.updated_at),
      payload: src.payload(parseJsonSafe(r.data as string))
    };
  });
  const last = page.length > 0 ? page[page.length - 1] : null;
  return {
    items,
    next_cursor: hasMore && last ? encodeNodeCursor({ d: String(last.domain), t: String(last.updated_at), i: String(last.id) }) : null
  };
}


export const QUOTA_LIMITS = {
  requests: 100_000,
  rows_written: 100_000,
  rows_read: 5_000_000
} as const;

export const NODE_PULL_ROWS_WRITTEN_EST = 1;
export const NODE_PULL_ROWS_READ_EST = 100;
export const NODE_PUSH_ROWS_WRITTEN_EST = 101;
export const NODE_PUSH_ROWS_READ_EST = 100;
export const LOGIN_ROWS_WRITTEN_EST = 4;
export const LOGIN_ROWS_READ_EST = 10;

export type QuotaKind = 'pull' | 'push' | 'login';

const QUOTA_ESTIMATES: Record<QuotaKind, { rowsWritten: number; rowsRead: number }> = {
  pull: { rowsWritten: NODE_PULL_ROWS_WRITTEN_EST, rowsRead: NODE_PULL_ROWS_READ_EST },
  push: { rowsWritten: NODE_PUSH_ROWS_WRITTEN_EST, rowsRead: NODE_PUSH_ROWS_READ_EST },
  login: { rowsWritten: LOGIN_ROWS_WRITTEN_EST, rowsRead: LOGIN_ROWS_READ_EST }
};

export function quotaDayUtc(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export async function bumpQuotaUsage(db: DbClient, kind: QuotaKind, now: Date = new Date()): Promise<void> {
  try {
    const est = QUOTA_ESTIMATES[kind];
    await db.execute(
      `INSERT INTO quota_usage (day, requests, rows_written, rows_read_est)
       VALUES (?, 1, ?, ?)
       ON CONFLICT(day) DO UPDATE SET
         requests = requests + 1,
         rows_written = rows_written + excluded.rows_written,
         rows_read_est = rows_read_est + excluded.rows_read_est`,
      [quotaDayUtc(now), est.rowsWritten, est.rowsRead]
    );
  } catch {
  }
}

export type QuotaLevel = 'ok' | 'warn' | 'danger';

export function quotaLevelFor(percents: { requests: number; rows_written: number; rows_read: number }): QuotaLevel {
  const values = [percents.requests, percents.rows_written, percents.rows_read];
  if (values.some((v) => v >= 95)) return 'danger';
  if (values.some((v) => v >= 80)) return 'warn';
  return 'ok';
}

export function quotaPercent(value: number, limit: number): number {
  return Math.round((value / limit) * 1000) / 10;
}

export interface CentralQuotaSnapshot {
  day: string;
  requests: number;
  rows_written: number;
  rows_read_est: number;
  limits: { requests: number; rows_written: number; rows_read: number };
  percent: { requests: number; rows_written: number; rows_read: number };
  level: QuotaLevel;
  estimated: true;
  failed_logins_24h: number;
}

export async function centralQuotaSnapshot(db: DbClient, now: Date = new Date()): Promise<CentralQuotaSnapshot> {
  const day = quotaDayUtc(now);
  const row = await db.queryOne<{ requests: number; rows_written: number; rows_read_est: number }>(
    'SELECT requests, rows_written, rows_read_est FROM quota_usage WHERE day = ?',
    [day]
  );
  const requests = row?.requests ?? 0;
  const rowsWritten = row?.rows_written ?? 0;
  const rowsRead = row?.rows_read_est ?? 0;

  const cutoffSql = new Date(now.getTime() - 24 * 60 * 60_000).toISOString().slice(0, 19).replace('T', ' ');
  const failedRow = await db.queryOne<{ n: number }>(
    `SELECT COUNT(*) AS n FROM audit_log WHERE action = 'auth.login_failed' AND created_at >= ?`,
    [cutoffSql]
  );

  const percent = {
    requests: quotaPercent(requests, QUOTA_LIMITS.requests),
    rows_written: quotaPercent(rowsWritten, QUOTA_LIMITS.rows_written),
    rows_read: quotaPercent(rowsRead, QUOTA_LIMITS.rows_read)
  };
  return {
    day,
    requests,
    rows_written: rowsWritten,
    rows_read_est: rowsRead,
    limits: { ...QUOTA_LIMITS },
    percent,
    level: quotaLevelFor(percent),
    estimated: true,
    failed_logins_24h: failedRow?.n ?? 0
  };
}


export interface ReconcileDomainStatus {
  domain: NodePullDomain;
  count: number;
  max_updated_at: string | null;
}

export async function reconcileDomainCounts(
  db: DbClient,
  domains: readonly NodePullDomain[]
): Promise<ReconcileDomainStatus[]> {
  const out: ReconcileDomainStatus[] = [];
  for (const domain of domains) {
    const src = PULL_SOURCES.find((s) => s.domain === domain);
    if (!src) continue;
    const row = await db.queryOne<{ n: number; mx: string | null }>(
      `SELECT COUNT(*) AS n, MAX(${ISO_NORM}) AS mx FROM ${src.from} WHERE ${src.fromWhere}`,
      []
    );
    out.push({ domain, count: row?.n ?? 0, max_updated_at: row?.mx ?? null });
  }
  return out;
}


export const NodePushRawItemSchema = z.object({
  id: z.string().min(4).max(120),
  domain: z.string().min(1).max(40),
  at: z.string().max(40).nullish(),
  payload: z.record(z.string(), z.unknown())
});

export const NodePushRawBodySchema = z.object({
  items: z.array(NodePushRawItemSchema).min(1).max(NODE_PUSH_MAX_ITEMS)
});

export type NodePushRawItem = z.infer<typeof NodePushRawItemSchema>;

export const UsageSummaryPayloadSchema = z.record(z.string().min(1).max(64), z.number());

export const ClientErrorPayloadSchema = z.object({
  message: z.string().min(1).max(2000),
  source: z.string().max(300).nullish(),
  line: z.number().int().min(0).max(10_000_000).nullish(),
  col: z.number().int().min(0).max(10_000_000).nullish(),
  stack: z.string().max(8000).nullish(),
  url: z.string().max(300).nullish(),
  app_version: z.string().max(50).nullish()
});

export const HealthPingPayloadSchema = z.object({
  ok: z.boolean().nullish(),
  version: z.string().max(50).nullish(),
  counters: z.record(z.string().min(1).max(64), z.number()).nullish()
});

const PAYLOAD_SCHEMA_BY_DOMAIN: Record<NodePushDomain, z.ZodType> = {
  usage_summary: UsageSummaryPayloadSchema,
  client_errors: ClientErrorPayloadSchema,
  health_ping: HealthPingPayloadSchema
};

export interface ValidatedPushItem {
  id: string;
  domain: NodePushDomain;
  at: string | null;
  payload: Record<string, unknown>;
}

export function validatePushItem(item: NodePushRawItem): ValidatedPushItem {
  if (!NODE_PUSH_DOMAIN_SET.has(item.domain)) {
    throw new Error('NODE_DOMAIN_FORBIDDEN');
  }
  const domain = item.domain as NodePushDomain;
  const payload = PAYLOAD_SCHEMA_BY_DOMAIN[domain].parse(item.payload) as Record<string, unknown>;
  const at = typeof item.at === 'string' && item.at.trim().length > 0 ? item.at.trim() : null;
  return { id: item.id, domain, at, payload };
}

export interface NodePushOutcome {
  accepted: number;
  duplicates: number;
}

export async function pushNodeEvents(
  db: DbClient,
  nodeCode: string,
  items: readonly ValidatedPushItem[]
): Promise<NodePushOutcome> {
  if (items.length === 0) return { accepted: 0, duplicates: 0 };
  const statements = items.map((it) =>
    db.prepare(
      `INSERT INTO node_push_events (node_code, id, domain, payload, occurred_at)
       VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(node_code, id) DO NOTHING`,
      [nodeCode, it.id, it.domain, JSON.stringify(it.payload), it.at]
    )
  );
  const results = await db.batch(statements);
  let accepted = 0;
  for (const r of results) {
    const changes = (r as { meta?: { changes?: number } }).meta?.changes;
    if (typeof changes === 'number') accepted += changes;
  }
  return { accepted, duplicates: items.length - accepted };
}


export const NODE_RATE_LIMIT_PER_MIN_DEFAULT = 120;
export const NODE_RATE_LIMIT_PER_MIN_MAX = 10_000;
export const NODE_RATE_LIMIT_WINDOW_MS = 60_000;

export function parseNodeRateLimitPerMin(raw: unknown): number {
  if (raw === null || raw === undefined || (typeof raw === 'string' && raw.trim() === '')) {
    return NODE_RATE_LIMIT_PER_MIN_DEFAULT;
  }
  const n = typeof raw === 'string' ? Number(raw.trim()) : Number(raw);
  if (!Number.isFinite(n) || n < 0) return NODE_RATE_LIMIT_PER_MIN_DEFAULT;
  if (n === 0) return 0;
  return Math.min(Math.trunc(n), NODE_RATE_LIMIT_PER_MIN_MAX);
}

export interface NodeSlidingWindowLimiter {
  allow(key: string, max: number): boolean;
}

export function makeNodeSlidingWindowLimiter(
  windowMs: number,
  opts?: { maxKeys?: number; now?: () => number }
): NodeSlidingWindowLimiter {
  const maxKeys = opts?.maxKeys ?? 2048;
  const now = opts?.now ?? (() => Date.now());
  const buckets = new Map<string, number[]>();
  return {
    allow(key: string, max: number): boolean {
      const at = now();
      if (!buckets.has(key) && buckets.size >= maxKeys) {
        for (const [k, ts] of buckets) {
          const last = ts[ts.length - 1];
          if (last === undefined || at - last >= windowMs) buckets.delete(k);
        }
        if (buckets.size >= maxKeys) {
          let oldestKey: string | null = null;
          let oldestAt = Number.POSITIVE_INFINITY;
          for (const [k, ts] of buckets) {
            const last = ts[ts.length - 1] ?? Number.NEGATIVE_INFINITY;
            if (last < oldestAt) {
              oldestAt = last;
              oldestKey = k;
            }
          }
          if (oldestKey !== null) buckets.delete(oldestKey);
        }
      }
      const window = buckets.get(key);
      if (!window) {
        buckets.set(key, [at]);
        return true;
      }
      while (window.length > 0 && at - window[0] >= windowMs) window.shift();
      if (window.length >= max) return false;
      window.push(at);
      return true;
    }
  };
}


export const NODE_STALE_AFTER_MS = 24 * 60 * 60_000;

export type CentralNodeMapState = 'synced' | 'stale' | 'revoked' | 'never_seen';

export interface CentralNodeMapStatus {
  state: CentralNodeMapState;
  pending_push: null;
  last_pull_ok_at: string | null;
  last_push_ok_at: string | null;
  reconciliation_ok: null;
}

export interface CentralNodeMapEntry {
  node_id: string;
  name: string;
  registered_at: string;
  last_seen: string | null;
  status: CentralNodeMapStatus;
}

export interface CentralNodesMapQuota {
  day: string;
  percent_requests: number;
  percent_rows_written: number;
  percent_rows_read: number;
  level: QuotaLevel;
}

export interface CentralNodesMapPayload {
  server_ts: string;
  nodes: CentralNodeMapEntry[];
  quota: CentralNodesMapQuota;
  center_version: string;
}

export function nodeLastSeenOf(
  lastPullAt: string | null,
  lastPushAttemptAt: string | null,
  lastPushOkAt: string | null
): string | null {
  let best: string | null = null;
  let bestMs = Number.NEGATIVE_INFINITY;
  for (const iso of [lastPullAt, lastPushAttemptAt, lastPushOkAt]) {
    if (!iso) continue;
    const t = Date.parse(iso);
    if (Number.isNaN(t)) continue;
    if (t > bestMs) {
      bestMs = t;
      best = iso;
    }
  }
  return best;
}

export function nodeMapStateOf(active: boolean, lastSeen: string | null, now: Date): CentralNodeMapState {
  if (!active) return 'revoked';
  if (!lastSeen) return 'never_seen';
  const t = Date.parse(lastSeen);
  if (Number.isNaN(t)) return 'never_seen';
  return now.getTime() - t > NODE_STALE_AFTER_MS ? 'stale' : 'synced';
}

export async function centralNodesMap(db: DbClient, now: Date = new Date()): Promise<CentralNodesMapPayload> {
  const rows = await db.query<SyncNodeRow>(
    `SELECT ${NODE_ROW_COLUMNS} FROM sync_nodes ORDER BY created_at DESC, node_code ASC`,
    []
  );
  const nodes: CentralNodeMapEntry[] = rows.map((r) => {
    const lastSeen = nodeLastSeenOf(r.last_pull_at, r.last_push_attempt_at, r.last_push_ok_at);
    return {
      node_id: r.node_code,
      name: r.label?.trim() ? r.label : r.node_code,
      registered_at: r.created_at,
      last_seen: lastSeen,
      status: {
        state: nodeMapStateOf(r.active === 1, lastSeen, now),
        pending_push: null,
        last_pull_ok_at: r.last_pull_at,
        last_push_ok_at: r.last_push_ok_at,
        reconciliation_ok: null
      }
    };
  });

  const snapshot = await centralQuotaSnapshot(db, now);
  return {
    server_ts: now.toISOString(),
    nodes,
    quota: {
      day: snapshot.day,
      percent_requests: snapshot.percent.requests,
      percent_rows_written: snapshot.percent.rows_written,
      percent_rows_read: snapshot.percent.rows_read,
      level: snapshot.level
    },
    center_version: APP_VERSION
  };
}
