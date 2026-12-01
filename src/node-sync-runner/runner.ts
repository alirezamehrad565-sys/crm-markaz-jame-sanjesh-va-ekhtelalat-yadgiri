import { createNodeSyncClient } from '@sync/node-sync-client/client.js';
import { NODE_PULL_DOMAINS } from '@sync/node-sync-client/client.js';
import type { NodePullItem, NodeSyncStore } from '@sync/node-sync-client/client.js';
import { APP_VERSION, compareSemver } from '../core/version.js';
import { createLogger } from '@core/logger';
import { SYNC_COORD_KEY } from './coordinator.js';

const reconLog = createLogger('node-sync-reconcile');

export const SYNC_STATUS_KEY = 'nodesync:last-status-v1';
export const SYNC_MAX_PAGES_DEFAULT = 20;
export const PUSH_WATERMARK_KEY = 'nodesync:push-watermark-v1';
const OUTBOX_PATH = '/api/internal/sync/outbox';


export const CATCHUP_CURSOR_KEY = 'nodesync:catchup-cursor-v1';
export const CATCHUP_STATE_KEY = 'nodesync:catchup-state-v1';
export const CATCHUP_MAX_PAGES_DEFAULT = 100;
export const CATCHUP_MAX_PUSH_BATCHES = 50;
export const CATCHUP_PULL_LIMIT = 100;
export const CATCHUP_PUSH_CHUNK = 100;
export const CATCHUP_OUTBOX_PAGE_MAX = 200;
const STATUS_MIRROR_PATH = '/api/node-sync/status';
const CATCHUP_HEADER = 'X-CP-Node-Catchup';
export const CLIENT_CURSOR_KEY = `nodesync:cursor:${[...NODE_PULL_DOMAINS].sort().join('+')}`;


export const NODE_VERSION_KEY = 'nodesync:version-handshake-v1';
export const CLOCK_DRIFT_WARN_MINUTES = 2;


export const RECONCILE_KEY = 'nodesync:reconciliation-v1';
export const RECONCILE_MAX_DETAIL = 5;
export const LOCAL_MAX_KEY = 'nodesync:local-max-v1';
const LOCAL_STATUS_PATH = '/api/internal/sync/status';

export interface ReconcileDetailRow {
  domain: string;
  center: number;
  local: number;
}

export interface NodeReconciliationV1 {
  v: 1;
  at: string;
  ok: boolean;
  differences: number;
  detail: ReconcileDetailRow[] | null;
}

export type ReconcileOutcome =
  | { status: 'ok'; ok: boolean; differences: number }
  | { status: 'unavailable'; reason: string }

export interface NodeVersionSeenV1 {
  v: 1;
  client: string;
  center: string | null;
  min_node: string | null;
  compatible: boolean;
  at: string | null;
  server_ts: string | null;
  clock_drift_minutes: number | null;
  clock_warning: boolean;
}

export type CatchUpStatus =
  | 'ok'
  | 'unconfigured'
  | 'auth_error'
  | 'version_error'
  | 'http_error'
  | 'network_error'
  | 'ingest_error'
  | 'push_failed';

export interface CatchUpOutcome {
  status: CatchUpStatus;
  phase: 'pull' | 'push' | 'done';
  http: number | null;
  code: string | null;
  message: string | null;
  pages: number;
  items_pulled: number;
  by_domain: Record<string, number>;
  batches: number;
  items_pushed: number;
  duplicates_pushed: number;
  pull_done: boolean;
  push_done: boolean;
}

export type CatchUpState = 'idle' | 'catching_up' | 'synced' | 'error' | 'offline';

export interface CatchUpStateV1 {
  v: 1;
  state: CatchUpState;
  started_at: string | null;
  last_run_at: string | null;
  pages_last_run: number;
  items_pulled_last_run: number;
  batches_last_run: number;
  items_pushed_last_run: number;
  last_error_kind: string | null;
  last_error_at: string | null;
  last_catchup: { at: string; pulled: number; pushed: number } | null;
}

export interface NodeSyncStatusMirror {
  v: 1;
  mode: 'auto' | 'quarantined' | 'paused_version';
  state: CatchUpState;
  last_pull_cursor_at: string | null;
  last_push_ok_at: string | null;
  last_pull_ok_at: string | null;
  last_error_kind: string | null;
  last_error_at: string | null;
  push_watermark: string | null;
  client_version: string | null;
  version: { client: string; center: string; compatible: boolean } | null;
  clock_drift_minutes: number | null;
  clock_warning: boolean;
  last_catchup: { at: string; pulled: number; pushed: number } | null;
  reconciliation?: NodeReconciliationV1 | null;
  updated_at: string;
}

export interface SyncStatusV1 {
  v: 1;
  last_ok_at: string | null;
  last_error: string | null;
  last_error_at: string | null;
  items_last_run: number;
  by_domain: Record<string, number>;
  last_push_ok_at?: string | null;
  last_push_error?: string | null;
}

export type SyncNowOutcome =
  | { status: 'ok'; items: number; pages: number; by_domain: Record<string, number> }
  | { status: 'unconfigured' }
  | { status: 'auth_error' }
  | { status: 'http_error'; http: number; code: string | null }
  | { status: 'network_error'; message: string }
  | { status: 'ingest_error'; http: number; message: string | null };

export type PushNowOutcome =
  | { status: 'unconfigured' }
  | { status: 'ok'; sent: number }
  | { status: 'skipped' }
  | { status: 'push_failed'; code: string | null }
  | { status: 'network_error'; message: string }
  | { status: 'outbox_error'; http: number };

interface OutboxItem {
  id: string;
  domain: string;
  at: string | null;
  payload: Record<string, unknown>;
}

export type RunnerFetch = (
  input: string,
  init?: RequestInit
) => Promise<Response | { ok: boolean; status: number; json?: () => Promise<unknown> }>;

type RunnerFetchRes = Awaited<ReturnType<RunnerFetch>>;

export interface NodeSyncRunnerOptions {
  baseUrl: string | null;
  nodeCode: string | null;
  nodeKey: string | null;
  progressStorage?: NodeSyncStore;
  tokenProvider?: () => string | null;
  fetchFn?: RunnerFetch;
  now?: () => Date;
  maxPages?: number;
  ingestPath?: string;
}

export interface NodeSyncRunner {
  configured(): boolean;
  status(): SyncStatusV1;
  syncNow(): Promise<SyncNowOutcome>;
  pushNow(): Promise<PushNowOutcome>;
  catchUp(args?: { maxPages?: number; maxBatches?: number }): Promise<CatchUpOutcome>;
  mirrorStatus?(): void;
  resetStatus(): void;
}

function memoryStore(): NodeSyncStore {
  const m = new Map<string, string>();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v) };
}

function defaultProgressStorage(): NodeSyncStore {
  const g = globalThis as { localStorage?: NodeSyncStore };
  return g.localStorage ?? memoryStore();
}

function emptyStatus(): SyncStatusV1 {
  return {
    v: 1,
    last_ok_at: null,
    last_error: null,
    last_error_at: null,
    items_last_run: 0,
    by_domain: {},
    last_push_ok_at: null,
    last_push_error: null
  };
}

function readStatus(storage: NodeSyncStore): SyncStatusV1 {
  try {
    const raw = storage.getItem(SYNC_STATUS_KEY);
    if (!raw) return emptyStatus();
    const p = JSON.parse(raw) as Partial<SyncStatusV1>;
    if (p?.v !== 1) return emptyStatus();
    return { ...emptyStatus(), ...p, v: 1 };
  } catch {
    return emptyStatus();
  }
}

function parseOutbox(parsed: unknown): { items: OutboxItem[]; generatedAt: string | null } | null {
  if (!parsed || typeof parsed !== 'object') return null;
  const data = (parsed as { data?: unknown }).data;
  if (!data || typeof data !== 'object') return null;
  const d = data as { items?: unknown; generated_at?: unknown };
  if (!Array.isArray(d.items)) return null;
  const items: OutboxItem[] = [];
  for (const raw of d.items) {
    if (!raw || typeof raw !== 'object') continue;
    const r = raw as Record<string, unknown>;
    if (typeof r.id !== 'string' || r.id.length === 0) continue;
    if (typeof r.domain !== 'string' || r.domain.length === 0) continue;
    if (!r.payload || typeof r.payload !== 'object' || Array.isArray(r.payload)) continue;
    items.push({
      id: r.id,
      domain: r.domain,
      at: typeof r.at === 'string' ? r.at : null,
      payload: r.payload as Record<string, unknown>
    });
  }
  return {
    items,
    generatedAt: typeof d.generated_at === 'string' && d.generated_at.length > 0 ? d.generated_at : null
  };
}

function maxAtOf(items: readonly OutboxItem[]): string | null {
  let best: string | null = null;
  let bestT = Number.NaN;
  for (const it of items) {
    if (!it.at) continue;
    const t = Date.parse(it.at);
    if (Number.isNaN(t)) continue;
    if (Number.isNaN(bestT) || t > bestT) {
      bestT = t;
      best = it.at;
    }
  }
  return best;
}


type CatchUpPullItem = NodePullItem;

function parsePullPage(parsed: unknown): { items: CatchUpPullItem[]; nextCursor: string | null } | null {
  if (!parsed || typeof parsed !== 'object') return null;
  const data = (parsed as { data?: unknown }).data;
  if (!data || typeof data !== 'object') return null;
  const d = data as { items?: unknown; next_cursor?: unknown };
  if (!Array.isArray(d.items)) return null;
  const items: CatchUpPullItem[] = [];
  for (const raw of d.items) {
    if (!raw || typeof raw !== 'object') continue;
    const r = raw as Record<string, unknown>;
    if (typeof r.id !== 'string' || r.id.length < 1 || r.id.length > 120) continue;
    if (typeof r.domain !== 'string' || r.domain.length < 1 || r.domain.length > 40) continue;
    if (typeof r.updated_at !== 'string' || r.updated_at.length < 4 || r.updated_at.length > 40) continue;
    if (!r.payload || typeof r.payload !== 'object' || Array.isArray(r.payload)) continue;
    items.push({ id: r.id, domain: r.domain, updated_at: r.updated_at, payload: r.payload as Record<string, unknown> });
  }
  return { items, nextCursor: typeof d.next_cursor === 'string' && d.next_cursor.length > 0 ? d.next_cursor : null };
}

function encodeCursorOf(item: { domain: string; updated_at: string; id: string }): string {
  const json = JSON.stringify({
    d: item.domain.slice(0, 40),
    t: item.updated_at.slice(0, 40),
    i: item.id.slice(0, 200)
  });
  const bytes = new TextEncoder().encode(json);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 1) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function isoMinus1ms(iso: string): string | null {
  const t = Date.parse(iso);
  if (Number.isNaN(t)) return null;
  return new Date(t - 1).toISOString();
}

function chunksOf<T>(items: readonly T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}

function emptyCatchUpState(): CatchUpStateV1 {
  return {
    v: 1,
    state: 'idle',
    started_at: null,
    last_run_at: null,
    pages_last_run: 0,
    items_pulled_last_run: 0,
    batches_last_run: 0,
    items_pushed_last_run: 0,
    last_error_kind: null,
    last_error_at: null,
    last_catchup: null
  };
}

function readCatchUpState(storage: NodeSyncStore): CatchUpStateV1 {
  try {
    const raw = storage.getItem(CATCHUP_STATE_KEY);
    if (!raw) return emptyCatchUpState();
    const p = JSON.parse(raw) as Partial<CatchUpStateV1>;
    if (p?.v !== 1) return emptyCatchUpState();
    return { ...emptyCatchUpState(), ...p, v: 1 };
  } catch {
    return emptyCatchUpState();
  }
}

function readCoordStateSafe(storage: NodeSyncStore): {
  mode: 'auto' | 'quarantined' | 'paused_version';
  last_error_kind: string;
  last_run_at: string | null;
  updated_at: string | null;
} | null {
  try {
    const raw = storage.getItem(SYNC_COORD_KEY);
    if (!raw) return null;
    const p = JSON.parse(raw) as Record<string, unknown>;
    const mode = p.mode === 'quarantined' || p.mode === 'paused_version' ? p.mode : 'auto';
    const kind = typeof p.last_error_kind === 'string' ? p.last_error_kind : 'none';
    return {
      mode,
      last_error_kind: kind,
      last_run_at: typeof p.last_run_at === 'string' ? p.last_run_at : null,
      updated_at: typeof p.updated_at === 'string' ? p.updated_at : null
    };
  } catch {
    return null;
  }
}

export function createNodeSyncRunner(opts: NodeSyncRunnerOptions): NodeSyncRunner {
  const progress = opts.progressStorage ?? defaultProgressStorage();
  const now = opts.now ?? (() => new Date());
  const maxPages = Math.max(1, opts.maxPages ?? SYNC_MAX_PAGES_DEFAULT);
  const ingestPath = opts.ingestPath ?? '/api/internal/sync/ingest';
  const fetchFn = opts.fetchFn ?? ((input: string, init?: RequestInit) => fetch(input, init));

  const credsStorage: NodeSyncStore = {
    getItem: (k) => {
      if (k === 'nodesync:node-code') return opts.nodeCode?.trim() || null;
      if (k === 'nodesync:node-key') return opts.nodeKey?.trim() || null;
      return progress.getItem(k);
    },
    setItem: (k, v) => progress.setItem(k, v)
  };

  const client = createNodeSyncClient({
    baseUrl: opts.baseUrl ?? '',
    storage: credsStorage,
    fetchFn: fetchFn as unknown as typeof fetch,
    now
  });

  function writeStatus(next: SyncStatusV1): void {
    progress.setItem(SYNC_STATUS_KEY, JSON.stringify(next));
  }


  function readWatermark(): string | null {
    try {
      const raw = progress.getItem(PUSH_WATERMARK_KEY);
      return raw && !Number.isNaN(Date.parse(raw)) ? raw : null;
    } catch {
      return null;
    }
  }

  function writeWatermark(v: string): void {
    try {
      progress.setItem(PUSH_WATERMARK_KEY, v);
    } catch {
    }
  }

  function recordPushOk(): void {
    try {
      const st = readStatus(progress);
      writeStatus({ ...st, last_push_ok_at: now().toISOString(), last_push_error: null });
    } catch {
    }
  }

  function recordPushError(message: string): void {
    try {
      const st = readStatus(progress);
      writeStatus({ ...st, last_push_error: message });
    } catch {
    }
  }


  function readCatchUpCursor(): string | null {
    try {
      const raw = progress.getItem(CATCHUP_CURSOR_KEY);
      return raw && raw.length > 0 ? raw : null;
    } catch {
      return null;
    }
  }

  function writeCatchUpCursor(cursor: string | null): void {
    try {
      progress.setItem(CATCHUP_CURSOR_KEY, cursor ?? '');
    } catch {
    }
    try {
      progress.setItem(CLIENT_CURSOR_KEY, cursor ?? '');
    } catch {
    }
  }

  function writeCatchUpState(patch: Partial<CatchUpStateV1> & { state: CatchUpState }): void {
    try {
      const prev = readCatchUpState(progress);
      progress.setItem(CATCHUP_STATE_KEY, JSON.stringify({ ...prev, ...patch, v: 1 }));
    } catch {
    }
  }


  function readVersionSeen(): NodeVersionSeenV1 {
    try {
      const raw = progress.getItem(NODE_VERSION_KEY);
      if (!raw) return emptyVersionSeen();
      const p = JSON.parse(raw) as Partial<NodeVersionSeenV1>;
      if (p?.v !== 1) return emptyVersionSeen();
      return { ...emptyVersionSeen(), ...p, v: 1 };
    } catch {
      return emptyVersionSeen();
    }
  }

  function emptyVersionSeen(): NodeVersionSeenV1 {
    return {
      v: 1,
      client: APP_VERSION,
      center: null,
      min_node: null,
      compatible: true,
      at: null,
      server_ts: null,
      clock_drift_minutes: null,
      clock_warning: false
    };
  }

  function captureCenterEnvelope(data: unknown): { compatible: boolean; minNode: string | null } {
    const prev = readVersionSeen();
    let next = prev;
    if (data && typeof data === 'object') {
      const d = data as Record<string, unknown>;
      const str = (v: unknown): string | null => (typeof v === 'string' && v.length > 0 ? v : null);
      const center = str(d.center_version) ?? prev.center;
      const minNode = str(d.min_node_version) ?? prev.min_node;
      const compatible = minNode ? compareSemver(APP_VERSION, minNode) >= 0 : prev.compatible;
      let driftMinutes = prev.clock_drift_minutes;
      let warning = prev.clock_warning;
      const serverTs = str(d.server_ts);
      if (serverTs !== null) {
        const t = Date.parse(serverTs);
        if (!Number.isNaN(t)) {
          driftMinutes = Math.round(Math.abs(now().getTime() - t) / 60_000);
          warning = driftMinutes > CLOCK_DRIFT_WARN_MINUTES;
        }
      }
      next = {
        v: 1,
        client: APP_VERSION,
        center,
        min_node: minNode,
        compatible,
        at: now().toISOString(),
        server_ts: serverTs ?? prev.server_ts,
        clock_drift_minutes: driftMinutes,
        clock_warning: warning
      };
      try {
        progress.setItem(NODE_VERSION_KEY, JSON.stringify(next));
      } catch {
      }
    }
    return { compatible: next.compatible, minNode: next.min_node };
  }


  function readLocalMax(): Record<string, string> {
    try {
      const raw = progress.getItem(LOCAL_MAX_KEY);
      if (!raw) return {};
      const p = JSON.parse(raw) as unknown;
      if (!p || typeof p !== 'object' || Array.isArray(p)) return {};
      const out: Record<string, string> = {};
      for (const [k, v] of Object.entries(p as Record<string, unknown>)) {
        if (typeof k === 'string' && k.length > 0 && typeof v === 'string' && v.length > 0) out[k] = v;
      }
      return out;
    } catch {
      return {};
    }
  }

  function recordLocalMax(items: readonly { domain: string; updated_at: string }[]): void {
    if (items.length === 0) return;
    try {
      const cur = readLocalMax();
      let changed = false;
      for (const it of items) {
        const prev = cur[it.domain];
        if (prev === undefined || Date.parse(it.updated_at) > Date.parse(prev)) {
          cur[it.domain] = it.updated_at;
          changed = true;
        }
      }
      if (changed) progress.setItem(LOCAL_MAX_KEY, JSON.stringify(cur));
    } catch {
    }
  }

  function readReconciliation(): NodeReconciliationV1 | null {
    try {
      const raw = progress.getItem(RECONCILE_KEY);
      if (!raw) return null;
      const p = JSON.parse(raw) as Partial<NodeReconciliationV1>;
      if (p?.v !== 1 || typeof p.at !== 'string' || typeof p.ok !== 'boolean') return null;
      const differences = typeof p.differences === 'number' && p.differences >= 0 ? p.differences : 0;
      return { v: 1, at: p.at, ok: p.ok, differences, detail: Array.isArray(p.detail) ? p.detail.slice(0, RECONCILE_MAX_DETAIL) : null };
    } catch {
      return null;
    }
  }

  function writeReconciliation(rec: NodeReconciliationV1): void {
    try {
      progress.setItem(RECONCILE_KEY, JSON.stringify(rec));
    } catch {
    }
  }

  async function localInboxCounts(): Promise<Record<string, number> | null> {
    try {
      const token = opts.tokenProvider?.() ?? null;
      const res = await fetchFn(LOCAL_STATUS_PATH, {
        method: 'GET',
        headers: token ? { Authorization: `Bearer ${token}` } : {}
      });
      if (res.status !== 200) return null;
      let parsed: unknown = null;
      try {
        if ('json' in res && typeof res.json === 'function') parsed = await res.json();
      } catch {
        parsed = null;
      }
      const byDomain = (parsed as { data?: { by_domain?: unknown } } | null)?.data?.by_domain;
      if (!byDomain || typeof byDomain !== 'object' || Array.isArray(byDomain)) return null;
      const out: Record<string, number> = {};
      for (const [d, n] of Object.entries(byDomain as Record<string, unknown>)) {
        if (typeof n === 'number' && Number.isFinite(n) && n >= 0) out[d] = Math.floor(n);
      }
      return out;
    } catch {
      return null;
    }
  }

  async function reconcileNow(): Promise<ReconcileOutcome> {
    const localCounts = await localInboxCounts();
    if (localCounts === null) {
      return { status: 'unavailable', reason: 'شمارش صندوق محلی در دسترس نیست' };
    }
    const rec = await client.reconcile({ domains: [...NODE_PULL_DOMAINS] });
    if (rec.status !== 'ok') {
      return { status: 'unavailable', reason: `پاسخ مرکز: ${rec.status}` };
    }
    const localMax = readLocalMax();
    const detail: ReconcileDetailRow[] = [];
    for (const row of rec.domains) {
      if (!(NODE_PULL_DOMAINS as readonly string[]).includes(row.domain)) continue;
      const localCount = localCounts[row.domain] ?? 0;
      let same = row.count === localCount;
      const centerMaxT = row.max_updated_at !== null ? Date.parse(row.max_updated_at) : Number.NaN;
      const localMaxIso = localMax[row.domain] ?? null;
      const localMaxT = localMaxIso !== null ? Date.parse(localMaxIso) : Number.NaN;
      if (!Number.isNaN(centerMaxT) && !Number.isNaN(localMaxT) && centerMaxT !== localMaxT) same = false;
      if (!same) {
        detail.push({ domain: row.domain, center: row.count, local: localCount });
        reconLog.warn('node-sync.reconcile.mismatch', { domain: row.domain, center: row.count, local: localCount });
      }
    }
    const at = now().toISOString();
    if (detail.length === 0) {
      reconLog.info('node-sync.reconcile.ok');
      writeReconciliation({ v: 1, at, ok: true, differences: 0, detail: null });
      return { status: 'ok', ok: true, differences: 0 };
    }
    writeReconciliation({
      v: 1,
      at,
      ok: false,
      differences: detail.length,
      detail: detail.slice(0, RECONCILE_MAX_DETAIL)
    });
    return { status: 'ok', ok: false, differences: detail.length };
  }

  function mirrorStatus(): void {
    void (async () => {
      try {
        const token = opts.tokenProvider?.() ?? null;
        const st = readStatus(progress);
        const cu = readCatchUpState(progress);
        const co = readCoordStateSafe(progress);
        const vs = readVersionSeen();
        const hasError = Boolean(co && co.last_error_kind && co.last_error_kind !== 'none');
        const body: NodeSyncStatusMirror = {
          v: 1,
          mode: co?.mode ?? 'auto',
          state: cu.state,
          last_pull_cursor_at: st.last_ok_at,
          last_push_ok_at: st.last_push_ok_at ?? null,
          last_pull_ok_at: st.last_ok_at,
          last_error_kind: hasError ? (co?.last_error_kind ?? null) : null,
          last_error_at: hasError ? (co?.last_run_at ?? co?.updated_at ?? null) : null,
          push_watermark: readWatermark(),
          client_version: APP_VERSION,
          version: vs.center
            ? { client: vs.client, center: vs.center, compatible: vs.compatible }
            : null,
          clock_drift_minutes: vs.clock_drift_minutes,
          clock_warning: vs.clock_warning,
          last_catchup: cu.last_catchup ?? null,
          reconciliation: readReconciliation(),
          updated_at: now().toISOString()
        };
        await fetchFn(STATUS_MIRROR_PATH, {
          method: 'POST',
          headers: token
            ? { 'content-type': 'application/json', Authorization: `Bearer ${token}` }
            : { 'content-type': 'application/json' },
          body: JSON.stringify(body)
        });
      } catch {
      }
    })();
  }

  return {
    configured() {
      return Boolean(opts.baseUrl && opts.nodeCode && opts.nodeKey);
    },

    status() {
      return readStatus(progress);
    },

    resetStatus() {
      writeStatus(emptyStatus());
    },

    async syncNow() {
      if (!opts.baseUrl || !opts.nodeCode || !opts.nodeKey) return { status: 'unconfigured' };

      const token = opts.tokenProvider?.() ?? null;
      let items = 0;
      let pages = 0;
      const by_domain: Record<string, number> = {};

      for (let page = 0; page < maxPages; page++) {
        const pull = await client.pull();
        if (pull.status !== 'ok') {
          const st = readStatus(progress);
          let message: string;
          if (pull.status === 'network_error') message = pull.message;
          else if (pull.status === 'http_error') message = `HTTP ${pull.http}${pull.code ? ` (${pull.code})` : ''}`;
          else message = pull.status;
          writeStatus({ ...st, last_error: message, last_error_at: now().toISOString() });
          if (pull.status === 'auth_error') return { status: 'auth_error' };
          if (pull.status === 'network_error') return { status: 'network_error', message: pull.message };
          if (pull.status === 'http_error') return { status: 'http_error', http: pull.http, code: pull.code };
          return { status: 'auth_error' };
        }

        captureCenterEnvelope({
          center_version: pull.centerVersion,
          min_node_version: pull.minNodeVersion,
          server_ts: pull.serverTs
        });

        if (pull.items.length > 0) {
          let res: { status: number };
          try {
            res = await fetchFn(ingestPath, {
              method: 'POST',
              headers: token
                ? { 'content-type': 'application/json', Authorization: `Bearer ${token}` }
                : { 'content-type': 'application/json' },
              body: JSON.stringify({ items: pull.items })
            });
          } catch (err) {
            const st = readStatus(progress);
            const message = err instanceof Error ? err.message : String(err);
            writeStatus({ ...st, last_error: `استقرار: ${message}`, last_error_at: now().toISOString() });
            return { status: 'ingest_error', http: 0, message };
          }
          if (res.status !== 200) {
            const st = readStatus(progress);
            writeStatus({ ...st, last_error: `استقرار: HTTP ${res.status}`, last_error_at: now().toISOString() });
            return { status: 'ingest_error', http: res.status, message: `HTTP ${res.status}` };
          }
          for (const it of pull.items) by_domain[it.domain] = (by_domain[it.domain] ?? 0) + 1;
          items += pull.items.length;
          recordLocalMax(pull.items);
        }

        pages += 1;
        if (!pull.nextCursor) break;
      }

      const st = readStatus(progress);
      writeStatus({
        ...st,
        last_ok_at: now().toISOString(),
        last_error: null,
        last_error_at: null,
        items_last_run: items,
        by_domain
      });
      return { status: 'ok', items, pages, by_domain };
    },

    async pushNow() {
      if (!opts.baseUrl || !opts.nodeCode || !opts.nodeKey) return { status: 'unconfigured' };

      const since = readWatermark();
      const token = opts.tokenProvider?.() ?? null;
      let res: RunnerFetchRes;
      try {
        res = await fetchFn(`${OUTBOX_PATH}${since ? `?since=${encodeURIComponent(since)}` : ''}`, {
          method: 'GET',
          headers: token ? { Authorization: `Bearer ${token}` } : {}
        });
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        recordPushError(`outbox: ${message}`);
        return { status: 'network_error', message };
      }
      if (res.status !== 200) {
        recordPushError(`outbox: HTTP ${res.status}`);
        return { status: 'outbox_error', http: res.status };
      }

      let parsed: unknown = null;
      try {
        if ('json' in res && typeof res.json === 'function') parsed = await res.json();
      } catch {
        parsed = null;
      }
      const box = parseOutbox(parsed);
      if (!box) {
        recordPushError(`outbox: HTTP ${res.status} (بدنهٔ خارج از قرارداد)`);
        return { status: 'outbox_error', http: res.status };
      }

      if (box.items.length === 0) {
        if (box.generatedAt) writeWatermark(box.generatedAt);
        recordPushOk();
        return { status: 'ok', sent: 0 };
      }

      const push = await client.push({ items: box.items });
      if (push.status === 'ok' || push.status === 'throttled') {
        captureCenterEnvelope({
          center_version: push.centerVersion,
          min_node_version: push.minNodeVersion,
          server_ts: push.serverTs
        });
      }
      if (push.status === 'ok') {
        const mark = maxAtOf(box.items) ?? box.generatedAt;
        if (mark) writeWatermark(mark);
        recordPushOk();
        return { status: 'ok', sent: box.items.length };
      }
      if (push.status === 'skipped') {
        return { status: 'skipped' };
      }

      if (push.status === 'network_error') {
        recordPushError(`push: ${push.message}`);
        return { status: 'network_error', message: push.message };
      }
      let code: string | null;
      if (push.status === 'http_error') {
        code = push.code;
        recordPushError(`push: HTTP ${push.http}${push.code ? ` (${push.code})` : ''}`);
      } else if (push.status === 'throttled') {
        code = 'throttled';
        recordPushError(`push: throttled${push.retryAfterS !== null ? ` (retry_after_s=${push.retryAfterS})` : ''}`);
      } else if (push.status === 'rejected_domains') {
        code = 'rejected_domains';
        recordPushError(`push: rejected_domains (${push.domains.join(',')})`);
      } else if (push.status === 'auth_error') {
        code = 'auth_error';
        recordPushError('push: auth_error');
      } else {
        code = 'unconfigured';
        recordPushError('push: unconfigured');
      }
      return { status: 'push_failed', code };
    },

    mirrorStatus,

    async catchUp(args) {
      const pageBound = Math.max(1, args?.maxPages ?? CATCHUP_MAX_PAGES_DEFAULT);
      const batchBound = Math.max(1, args?.maxBatches ?? CATCHUP_MAX_PUSH_BATCHES);
      const startedAt = now().toISOString();
      const outcome: CatchUpOutcome = {
        status: 'ok',
        phase: 'done',
        http: null,
        code: null,
        message: null,
        pages: 0,
        items_pulled: 0,
        by_domain: {},
        batches: 0,
        items_pushed: 0,
        duplicates_pushed: 0,
        pull_done: false,
        push_done: false
      };

      if (!opts.baseUrl || !opts.nodeCode || !opts.nodeKey) {
        outcome.status = 'unconfigured';
        outcome.phase = 'pull';
        writeCatchUpState({
          state: 'offline',
          started_at: startedAt,
          last_run_at: now().toISOString(),
          pages_last_run: 0,
          items_pulled_last_run: 0,
          batches_last_run: 0,
          items_pushed_last_run: 0,
          last_error_kind: 'unconfigured',
          last_error_at: null
        });
        mirrorStatus();
        return outcome;
      }
      const baseUrl: string = opts.baseUrl;
      const nodeCode: string = opts.nodeCode;
      const nodeKey: string = opts.nodeKey;

      writeCatchUpState({ state: 'catching_up', started_at: startedAt, last_run_at: now().toISOString() });
      mirrorStatus();

      let cursor = readCatchUpCursor();
      let pullFailure: { status: CatchUpStatus; http: number | null; code: string | null; message: string | null } | null = null;

      for (let page = 0; page < pageBound; page += 1) {
        const pullUrl = new URL(`${baseUrl.replace(/\/+$/, '')}/node/pull`);
        pullUrl.searchParams.set('domains', NODE_PULL_DOMAINS.join(','));
        pullUrl.searchParams.set('limit', String(CATCHUP_PULL_LIMIT));
        if (cursor) pullUrl.searchParams.set('cursor', cursor);
        let res: RunnerFetchRes;
        try {
          res = await fetchFn(pullUrl.toString(), {
            method: 'GET',
            headers: { 'X-CP-Node-Code': nodeCode, Authorization: `Bearer ${nodeKey}` }
          });
        } catch (err) {
          pullFailure = { status: 'network_error', http: null, code: null, message: err instanceof Error ? err.message : String(err) };
          break;
        }
        if (res.status === 401) {
          pullFailure = { status: 'auth_error', http: 401, code: null, message: null };
          break;
        }
        if (res.status !== 200) {
          let errBody: unknown = null;
          try {
            if ('json' in res && typeof res.json === 'function') errBody = await res.json();
          } catch {
            errBody = null;
          }
          const envCode =
            errBody && typeof errBody === 'object' && typeof (errBody as Record<string, unknown>).error === 'string'
              ? ((errBody as Record<string, unknown>).error as string)
              : null;
          const isVersion = res.status === 426 || envCode === 'NODE_MIN_VERSION';
          pullFailure = { status: isVersion ? 'version_error' : 'http_error', http: res.status, code: envCode, message: null };
          break;
        }
        let parsed: unknown = null;
        try {
          if ('json' in res && typeof res.json === 'function') parsed = await res.json();
        } catch {
          parsed = null;
        }
        const pageData = parsePullPage(parsed);
        if (!pageData) {
          pullFailure = { status: 'http_error', http: res.status, code: 'NODE_PULL_BODY_INVALID', message: null };
          break;
        }

        const hand = captureCenterEnvelope((parsed as { data?: unknown } | null)?.data ?? null);
        if (!hand.compatible) {
          pullFailure = {
            status: 'version_error',
            http: null,
            code: 'NODE_MIN_VERSION',
            message:
              hand.minNode !== null
                ? `نسخهٔ نود ${APP_VERSION} کمتر از حداقل نسخهٔ مجاز مرکز (${hand.minNode}) است`
                : null
          };
          break;
        }

        if (pageData.items.length > 0) {
          const token = opts.tokenProvider?.() ?? null;
          let ingRes: RunnerFetchRes;
          try {
            ingRes = await fetchFn(ingestPath, {
              method: 'POST',
              headers: token
                ? { 'content-type': 'application/json', Authorization: `Bearer ${token}` }
                : { 'content-type': 'application/json' },
              body: JSON.stringify({ items: pageData.items })
            });
          } catch (err) {
            pullFailure = { status: 'ingest_error', http: 0, code: null, message: err instanceof Error ? err.message : String(err) };
            break;
          }
          if (ingRes.status !== 200) {
            pullFailure = { status: 'ingest_error', http: ingRes.status, code: null, message: `استقرار: HTTP ${ingRes.status}` };
            break;
          }
          for (const it of pageData.items) outcome.by_domain[it.domain] = (outcome.by_domain[it.domain] ?? 0) + 1;
          outcome.items_pulled += pageData.items.length;
          recordLocalMax(pageData.items);
        }

        outcome.pages += 1;
        const last = pageData.items.length > 0 ? pageData.items[pageData.items.length - 1] : null;
        if (pageData.nextCursor) {
          cursor = pageData.nextCursor;
          writeCatchUpCursor(cursor);
        } else {
          if (last) writeCatchUpCursor(encodeCursorOf(last));
          else if (!cursor) writeCatchUpCursor(null);
          outcome.pull_done = true;
          break;
        }
      }

      if (pullFailure) {
        outcome.status = pullFailure.status;
        outcome.phase = 'pull';
        outcome.http = pullFailure.http;
        outcome.code = pullFailure.code;
        outcome.message = pullFailure.message;
        const st = readStatus(progress);
        writeStatus({
          ...st,
          last_error:
            pullFailure.message ??
            (pullFailure.http ? `HTTP ${pullFailure.http}${pullFailure.code ? ` (${pullFailure.code})` : ''}` : pullFailure.status),
          last_error_at: now().toISOString()
        });
      } else {
        const st = readStatus(progress);
        writeStatus({
          ...st,
          last_ok_at: now().toISOString(),
          last_error: null,
          last_error_at: null,
          items_last_run: outcome.items_pulled,
          by_domain: outcome.by_domain
        });
      }

      const skipPush =
        outcome.status === 'unconfigured' || outcome.status === 'auth_error' || outcome.status === 'version_error';
      if (!skipPush) {
        const token = opts.tokenProvider?.() ?? null;
        {
          let pushFailure: { status: CatchUpStatus; http: number | null; code: string | null; message: string | null } | null = null;
          let watermark = readWatermark();
          for (;;) {
            if (outcome.batches >= batchBound) break;
            let boxRes: RunnerFetchRes;
            try {
              boxRes = await fetchFn(`${OUTBOX_PATH}${watermark ? `?since=${encodeURIComponent(watermark)}` : ''}`, {
                method: 'GET',
                headers: token ? { Authorization: `Bearer ${token}` } : {}
              });
            } catch (err) {
              pushFailure = { status: 'network_error', http: null, code: 'outbox_error', message: err instanceof Error ? err.message : String(err) };
              break;
            }
            if (boxRes.status !== 200) {
              pushFailure = { status: 'push_failed', http: boxRes.status, code: 'outbox_error', message: `outbox: HTTP ${boxRes.status}` };
              break;
            }
            let boxParsed: unknown = null;
            try {
              if ('json' in boxRes && typeof boxRes.json === 'function') boxParsed = await boxRes.json();
            } catch {
              boxParsed = null;
            }
            const box = parseOutbox(boxParsed);
            if (!box) {
              pushFailure = { status: 'push_failed', http: boxRes.status, code: 'outbox_error', message: 'outbox: بدنهٔ خارج از قرارداد' };
              break;
            }
            if (box.items.length === 0) {
              if (box.generatedAt) writeWatermark(box.generatedAt);
              outcome.push_done = true;
              break;
            }
            let chunkFailure: { status: CatchUpStatus; http: number | null; code: string | null; message: string | null } | null = null;
            for (const chunk of chunksOf(box.items, CATCHUP_PUSH_CHUNK)) {
              if (outcome.batches >= batchBound) break;
              let pushRes: RunnerFetchRes;
              try {
                pushRes = await fetchFn(`${baseUrl.replace(/\/+$/, '')}/node/push`, {
                  method: 'POST',
                  headers: {
                    'X-CP-Node-Code': nodeCode,
                    Authorization: `Bearer ${nodeKey}`,
                    [CATCHUP_HEADER]: '1'
                  },
                  body: JSON.stringify({ items: chunk })
                });
              } catch (err) {
                chunkFailure = { status: 'network_error', http: null, code: null, message: err instanceof Error ? err.message : String(err) };
                break;
              }
              outcome.batches += 1;
              if (pushRes.status === 401) {
                chunkFailure = { status: 'auth_error', http: 401, code: null, message: null };
                break;
              }
              let pushBody: unknown = null;
              try {
                if ('json' in pushRes && typeof pushRes.json === 'function') pushBody = await pushRes.json();
              } catch {
                pushBody = null;
              }
              if (pushRes.status !== 200) {
                const envCode =
                  pushBody && typeof pushBody === 'object' && typeof (pushBody as Record<string, unknown>).error === 'string'
                    ? ((pushBody as Record<string, unknown>).error as string)
                    : null;
                const isVersion = pushRes.status === 426 || envCode === 'NODE_MIN_VERSION';
                chunkFailure = {
                  status: isVersion ? 'version_error' : 'push_failed',
                  http: pushRes.status,
                  code: envCode,
                  message: `push: HTTP ${pushRes.status}${envCode ? ` (${envCode})` : ''}`
                };
                break;
              }
              const data = (pushBody as { data?: { accepted?: unknown; duplicates?: unknown; throttled?: unknown; retry_after_s?: unknown } } | null)?.data;
              const hand = captureCenterEnvelope(data ?? null);
              if (!hand.compatible) {
                chunkFailure = {
                  status: 'version_error',
                  http: null,
                  code: 'NODE_MIN_VERSION',
                  message:
                    hand.minNode !== null
                      ? `نسخهٔ نود ${APP_VERSION} کمتر از حداقل نسخهٔ مجاز مرکز (${hand.minNode}) است`
                      : null
                };
                break;
              }
              if (data?.throttled === true) {
                chunkFailure = {
                  status: 'push_failed',
                  http: 200,
                  code: 'throttled',
                  message: 'push: throttled' + (typeof data.retry_after_s === 'number' ? ` (retry_after_s=${data.retry_after_s})` : '')
                };
                break;
              }
              const accepted = typeof data?.accepted === 'number' ? data.accepted : 0;
              const duplicates = typeof data?.duplicates === 'number' ? data.duplicates : 0;
              if (accepted <= 0 && duplicates <= 0) {
                chunkFailure = { status: 'push_failed', http: 200, code: 'NODE_PUSH_BODY_INVALID', message: 'push: پاکت پاسخ ناقص است' };
                break;
              }
              outcome.items_pushed += chunk.length;
              outcome.duplicates_pushed += duplicates;
            }
            if (chunkFailure) {
              pushFailure = chunkFailure;
              break;
            }
            const maxAt = maxAtOf(box.items);
            const mark = box.items.length >= CATCHUP_OUTBOX_PAGE_MAX && maxAt ? isoMinus1ms(maxAt) : maxAt ?? box.generatedAt;
            if (mark) {
              writeWatermark(mark);
              watermark = mark;
            }
          }

          if (pushFailure) {
            if (outcome.phase === 'done') outcome.phase = 'push';
            outcome.status = pushFailure.status;
            outcome.http = pushFailure.http;
            outcome.code = pushFailure.code;
            outcome.message = pushFailure.message;
            recordPushError(pushFailure.message ?? 'push ناموفق');
          } else {
            recordPushOk();
          }
        }
      }

      const failed = outcome.status !== 'ok';
      const finalState: CatchUpState = failed
        ? 'error'
        : outcome.pull_done && outcome.push_done
          ? 'synced'
          : 'catching_up';
      const statePatch: Partial<CatchUpStateV1> & { state: CatchUpState } = {
        state: finalState,
        last_run_at: now().toISOString(),
        pages_last_run: outcome.pages,
        items_pulled_last_run: outcome.items_pulled,
        batches_last_run: outcome.batches,
        items_pushed_last_run: outcome.items_pushed,
        last_error_kind: failed ? outcome.status : null,
        last_error_at: failed ? now().toISOString() : null
      };
      if (finalState === 'synced' && outcome.items_pulled + outcome.items_pushed > 0) {
        statePatch.last_catchup = {
          at: now().toISOString(),
          pulled: outcome.items_pulled,
          pushed: outcome.items_pushed
        };
      }
      writeCatchUpState(statePatch);
      if (finalState === 'synced') {
        try {
          await reconcileNow();
        } catch {
        }
      }
      mirrorStatus();
      return outcome;
    }
  };
}
