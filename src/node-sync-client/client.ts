export const NODE_PULL_DOMAINS = ['announcements', 'packages', 'library'] as const;
export const NODE_PUSH_DOMAINS = ['usage_summary', 'client_errors', 'health_ping'] as const;

export const NODE_PULL_DOMAIN_SET: ReadonlySet<string> = new Set(NODE_PULL_DOMAINS);
export const NODE_PUSH_DOMAIN_SET: ReadonlySet<string> = new Set(NODE_PUSH_DOMAINS);

export const NODE_PUSH_MIN_INTERVAL_MS = 15 * 60_000;

export interface NodeSyncStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export interface NodePushItemInput {
  id: string;
  domain: string;
  at?: string | null;
  payload: Record<string, unknown>;
}

export interface NodePullItem {
  id: string;
  domain: string;
  updated_at: string;
  payload: Record<string, unknown>;
}

export interface CenterEnvelopeInfo {
  centerVersion: string | null;
  minNodeVersion: string | null;
  serverTs: string | null;
}

export type PullOutcome =
  | ({ status: 'ok'; items: NodePullItem[]; nextCursor: string | null; serverTime: string | null } & CenterEnvelopeInfo)
  | { status: 'unconfigured' }
  | { status: 'auth_error' }
  | { status: 'network_error'; message: string }
  | { status: 'http_error'; http: number; code: string | null };


export interface NodeReconcileDomainRow {
  domain: string;
  count: number;
  max_updated_at: string | null;
}

export type ReconcileOutcome =
  | { status: 'ok'; serverTs: string | null; domains: NodeReconcileDomainRow[] }
  | { status: 'unconfigured' }
  | { status: 'auth_error' }
  | { status: 'network_error'; message: string }
  | { status: 'http_error'; http: number; code: string | null };

export type PushOutcome =
  | ({ status: 'ok'; accepted: number; duplicates: number; rejectedDomains: string[] } & CenterEnvelopeInfo)
  | ({ status: 'throttled'; retryAfterS: number | null; rejectedDomains: string[] } & CenterEnvelopeInfo)
  | { status: 'skipped'; reason: 'interval_gate'; rejectedDomains: string[] }
  | { status: 'rejected_domains'; domains: string[] }
  | { status: 'unconfigured'; rejectedDomains: string[] }
  | { status: 'auth_error'; rejectedDomains: string[] }
  | { status: 'network_error'; message: string; rejectedDomains: string[] }
  | { status: 'http_error'; http: number; code: string | null; rejectedDomains: string[] };

export interface NodeSyncClientOptions {
  baseUrl: string;
  storage: NodeSyncStore;
  nodeCodeKey?: string;
  nodeKeyKey?: string;
  fetchFn?: typeof fetch;
  now?: () => Date;
  pushMinIntervalMs?: number;
  clientVersion?: string;
}

const CODE_KEY_DEFAULT = 'nodesync:node-code';
const KEY_KEY_DEFAULT = 'nodesync:node-key';
const ATTEMPT_KEY = 'nodesync:last-push-attempt';

export interface NodeSyncClient {
  pull(args?: { domains?: readonly string[]; limit?: number }): Promise<PullOutcome>;
  reconcile(args?: { domains?: readonly string[] }): Promise<ReconcileOutcome>;
  push(args: { items: readonly NodePushItemInput[] }): Promise<PushOutcome>;
  credentials(): { nodeCode: string | null; hasKey: boolean };
  resetCursor(domains?: readonly string[]): void;
}

export function createNodeSyncClient(opts: NodeSyncClientOptions): NodeSyncClient {
  const storage = opts.storage;
  const fetchFn = opts.fetchFn ?? fetch;
  const now = opts.now ?? (() => new Date());
  const minIntervalMs = opts.pushMinIntervalMs ?? NODE_PUSH_MIN_INTERVAL_MS;
  const codeKey = opts.nodeCodeKey ?? CODE_KEY_DEFAULT;
  const keyKey = opts.nodeKeyKey ?? KEY_KEY_DEFAULT;
  const base = opts.baseUrl.replace(/\/+$/, '');

  function readCreds(): { nodeCode: string | null; nodeKey: string | null } {
    const code = storage.getItem(codeKey)?.trim() || null;
    const key = storage.getItem(keyKey)?.trim() || null;
    return { nodeCode: code, nodeKey: key };
  }

  function cursorKeyFor(domains: readonly string[]): string {
    return `nodesync:cursor:${domains.length > 0 ? [...domains].sort().join('+') : 'all'}`;
  }

  function domainKeyOf(domains?: readonly string[]): string[] {
    const requested = domains && domains.length > 0 ? [...domains] : [...NODE_PULL_DOMAINS];
    return requested;
  }

  async function rawRequest(
    method: 'GET' | 'POST',
    url: string,
    headers: Record<string, string>,
    body?: string
  ): Promise<{ http: number; body: unknown; networkError: string | null }> {
    try {
      const res = await fetchFn(url, {
        method,
        headers: body !== undefined ? { ...headers, 'content-type': 'application/json' } : headers,
        body
      });
      let parsed: unknown = null;
      try {
        const text = await res.text();
        if (text.length > 0) parsed = JSON.parse(text) as unknown;
      } catch {
        parsed = null;
      }
      return { http: res.status, body: parsed, networkError: null };
    } catch (err) {
      return { http: 0, body: null, networkError: err instanceof Error ? err.message : String(err) };
    }
  }

  function errorEnvelopeOf(body: unknown): string | null {
    if (body && typeof body === 'object' && 'error' in (body as Record<string, unknown>)) {
      const code = (body as Record<string, unknown>).error;
      return typeof code === 'string' ? code : null;
    }
    return null;
  }

  function envelopeInfoOf(body: unknown): CenterEnvelopeInfo {
    const data = (body as { data?: Record<string, unknown> } | null)?.data;
    const str = (v: unknown): string | null => (typeof v === 'string' && v.length > 0 ? v : null);
    return {
      centerVersion: str(data?.center_version),
      minNodeVersion: str(data?.min_node_version),
      serverTs: str(data?.server_ts)
    };
  }

  return {
    credentials() {
      const { nodeCode, nodeKey } = readCreds();
      return { nodeCode, hasKey: Boolean(nodeKey) };
    },

    resetCursor(domains) {
      storage.setItem(cursorKeyFor(domainKeyOf(domains)), '');
    },

    async pull(args) {
      try {
        const domains = domainKeyOf(args?.domains);
        const { nodeCode, nodeKey } = readCreds();
        if (!nodeCode || !nodeKey) return { status: 'unconfigured' };

        const cursorStoreKey = cursorKeyFor(domains);
        const cursor = storage.getItem(cursorStoreKey);
        const url = new URL(`${base}/node/pull`);
        url.searchParams.set('domains', domains.join(','));
        if (cursor) url.searchParams.set('cursor', cursor);
        if (args?.limit && args.limit > 0) url.searchParams.set('limit', String(Math.min(args.limit, 100)));

        const r = await rawRequest('GET', url.toString(), {
          'X-CP-Node-Code': nodeCode,
          Authorization: `Bearer ${nodeKey}`,
          ...(opts.clientVersion ? { 'X-CP-Node-Version': opts.clientVersion } : {})
        });
        if (r.networkError !== null) return { status: 'network_error', message: r.networkError };
        if (r.http === 401) return { status: 'auth_error' };
        if (r.http !== 200) {
          return { status: 'http_error', http: r.http, code: errorEnvelopeOf(r.body) };
        }
        const data = (r.body as { data?: { items?: unknown; next_cursor?: unknown; server_time?: unknown } } | null)?.data;
        const items = Array.isArray(data?.items) ? (data?.items as NodePullItem[]) : [];
        const nextCursor = typeof data?.next_cursor === 'string' ? (data?.next_cursor as string) : null;
        storage.setItem(cursorStoreKey, nextCursor ?? '');
        return {
          status: 'ok',
          items,
          nextCursor,
          serverTime: typeof data?.server_time === 'string' ? (data?.server_time as string) : null,
          ...envelopeInfoOf(r.body)
        };
      } catch (err) {
        return { status: 'network_error', message: err instanceof Error ? err.message : String(err) };
      }
    },

    async reconcile(args) {
      try {
        const domains = domainKeyOf(args?.domains);
        const { nodeCode, nodeKey } = readCreds();
        if (!nodeCode || !nodeKey) return { status: 'unconfigured' };

        const url = new URL(`${base}/node/reconcile`);
        url.searchParams.set('domains', domains.join(','));
        const r = await rawRequest('GET', url.toString(), {
          'X-CP-Node-Code': nodeCode,
          Authorization: `Bearer ${nodeKey}`,
          ...(opts.clientVersion ? { 'X-CP-Node-Version': opts.clientVersion } : {})
        });
        if (r.networkError !== null) return { status: 'network_error', message: r.networkError };
        if (r.http === 401) return { status: 'auth_error' };
        if (r.http !== 200) {
          return { status: 'http_error', http: r.http, code: errorEnvelopeOf(r.body) };
        }
        const root = (r.body as { data?: Record<string, unknown> } | null)?.data ?? (r.body as Record<string, unknown> | null);
        const data = root && typeof root === 'object' ? root : null;
        const rawRows = Array.isArray(data?.domains) ? (data?.domains as unknown[]) : null;
        if (!rawRows) return { status: 'http_error', http: r.http, code: 'NODE_RECONCILE_BODY_INVALID' };
        const rows: NodeReconcileDomainRow[] = [];
        for (const raw of rawRows) {
          if (!raw || typeof raw !== 'object') continue;
          const rec = raw as Record<string, unknown>;
          if (typeof rec.domain !== 'string' || rec.domain.length === 0) continue;
          const count = typeof rec.count === 'number' && Number.isFinite(rec.count) && rec.count >= 0 ? Math.floor(rec.count) : -1;
          if (count < 0) continue;
          const maxAt = typeof rec.max_updated_at === 'string' && rec.max_updated_at.length > 0 ? rec.max_updated_at : null;
          rows.push({ domain: rec.domain, count, max_updated_at: maxAt });
        }
        return {
          status: 'ok',
          serverTs: typeof data?.server_ts === 'string' && data.server_ts.length > 0 ? data.server_ts : null,
          domains: rows
        };
      } catch (err) {
        return { status: 'network_error', message: err instanceof Error ? err.message : String(err) };
      }
    },

    async push(args) {
      try {
        const items = [...(args?.items ?? [])];
        const allowed = items.filter((it) => NODE_PUSH_DOMAIN_SET.has(it.domain));
        const rejectedDomains = [...new Set(items.filter((it) => !NODE_PUSH_DOMAIN_SET.has(it.domain)).map((it) => it.domain))];
        if (allowed.length === 0) {
          return rejectedDomains.length > 0
            ? { status: 'rejected_domains', domains: rejectedDomains }
            : { status: 'rejected_domains', domains: [] };
        }

        const { nodeCode, nodeKey } = readCreds();
        if (!nodeCode || !nodeKey) return { status: 'unconfigured', rejectedDomains };

        const at = now();
        const last = storage.getItem(ATTEMPT_KEY);
        const lastT = last ? Date.parse(last) : Number.NaN;
        if (!Number.isNaN(lastT) && at.getTime() - lastT < minIntervalMs) {
          return { status: 'skipped', reason: 'interval_gate', rejectedDomains };
        }
        storage.setItem(ATTEMPT_KEY, at.toISOString());

        const r = await rawRequest(
          'POST',
          `${base}/node/push`,
          {
            'X-CP-Node-Code': nodeCode,
            Authorization: `Bearer ${nodeKey}`,
            ...(opts.clientVersion ? { 'X-CP-Node-Version': opts.clientVersion } : {})
          },
          JSON.stringify({ items: allowed })
        );
        if (r.networkError !== null) return { status: 'network_error', message: r.networkError, rejectedDomains };
        if (r.http === 401) return { status: 'auth_error', rejectedDomains };
        if (r.http !== 200) return { status: 'http_error', http: r.http, code: errorEnvelopeOf(r.body), rejectedDomains };

        const data = (r.body as { data?: { accepted?: unknown; duplicates?: unknown; throttled?: unknown; retry_after_s?: unknown } } | null)?.data;
        if (data?.throttled === true) {
          return {
            status: 'throttled',
            retryAfterS: typeof data.retry_after_s === 'number' ? data.retry_after_s : null,
            rejectedDomains,
            ...envelopeInfoOf(r.body)
          };
        }
        return {
          status: 'ok',
          accepted: typeof data?.accepted === 'number' ? data.accepted : 0,
          duplicates: typeof data?.duplicates === 'number' ? data.duplicates : 0,
          rejectedDomains,
          ...envelopeInfoOf(r.body)
        };
      } catch (err) {
        return { status: 'network_error', message: err instanceof Error ? err.message : String(err), rejectedDomains: [] };
      }
    }
  };
}
