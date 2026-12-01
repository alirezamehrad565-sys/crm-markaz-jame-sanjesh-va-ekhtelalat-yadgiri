export type CloudVerifyOutcome =
  | 'never'
  | 'ok'
  | 'auth_error'
  | 'network_error'
  | 'bad_url'
  | 'server_error'
  | 'invalid_token';

export interface VerifyStamp {
  at: string;
  outcome: CloudVerifyOutcome;
}

export interface CloudConnRecord {
  version: 1;
  setup_done: boolean;
  worker_url: string | null;
  node_code: string | null;
  node_key_set: boolean;
  cf_token_set: boolean;
  insecure_fallback: boolean;
  last_node_verify: VerifyStamp | null;
  last_cf_verify: VerifyStamp | null;
  updatedAt: string | null;
}

export const CLOUD_CONN_KEY = 'cloud_conn_v1';
export const SECRET_NODE_KEY = 'node_key';
export const SECRET_CF_TOKEN = 'cf_token';

export interface CloudStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface SecureStore {
  get(key: string): Promise<string | null>;
  set(key: string, value: string): Promise<void>;
  delete(key: string): Promise<void>;
}

export const localStorageStore: CloudStore = {
  getItem(key) {
    try {
      const ls = (globalThis as { localStorage?: CloudStore }).localStorage;
      return ls ? ls.getItem(key) : null;
    } catch {
      return null;
    }
  },
  setItem(key, value) {
    try {
      const ls = (globalThis as { localStorage?: CloudStore }).localStorage;
      if (ls) ls.setItem(key, value);
    } catch {
    }
  },
  removeItem(key) {
    try {
      const ls = (globalThis as { localStorage?: CloudStore }).localStorage;
      if (ls) ls.removeItem(key);
    } catch {
    }
  }
};

let activeStore: CloudStore = localStorageStore;

export function setCloudStore(store: CloudStore | null): void {
  activeStore = store ?? localStorageStore;
}

export function emptyCloudRecord(): CloudConnRecord {
  return {
    version: 1,
    setup_done: false,
    worker_url: null,
    node_code: null,
    node_key_set: false,
    cf_token_set: false,
    insecure_fallback: false,
    last_node_verify: null,
    last_cf_verify: null,
    updatedAt: null
  };
}

function parseRecord(raw: string | null): CloudConnRecord | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<CloudConnRecord>;
    if (!parsed || parsed.version !== 1) return null;
    return { ...emptyCloudRecord(), ...parsed, version: 1 };
  } catch {
    return null;
  }
}

export function loadCloudRecord(store: CloudStore = activeStore): CloudConnRecord {
  return parseRecord(store.getItem(CLOUD_CONN_KEY)) ?? emptyCloudRecord();
}

export function saveCloudRecord(record: CloudConnRecord, store: CloudStore = activeStore): void {
  const next: CloudConnRecord = { ...record, version: 1, updatedAt: new Date().toISOString() };
  try {
    store.setItem(CLOUD_CONN_KEY, JSON.stringify(next));
  } catch {
  }
}

export function stampVerify(
  record: CloudConnRecord,
  which: 'last_node_verify' | 'last_cf_verify',
  outcome: CloudVerifyOutcome,
  at: string = new Date().toISOString()
): CloudConnRecord {
  return { ...record, [which]: { at, outcome } };
}

export function completeCloudSetup(
  record: CloudConnRecord,
  skipped: boolean,
  extra?: Partial<CloudConnRecord>
): CloudConnRecord {
  return { ...record, ...extra, setup_done: true, updatedAt: new Date().toISOString() };
}

export function resetCloudRecord(store: CloudStore = activeStore): CloudConnRecord {
  store.removeItem(CLOUD_CONN_KEY);
  return emptyCloudRecord();
}


export function insecureFallbackStore(base: CloudStore = activeStore): SecureStore {
  const prefixed = (key: string) => `__CLOUD_INSECURE__:${key}`;
  return {
    async get(key) {
      return base.getItem(prefixed(key));
    },
    async set(key, value) {
      base.setItem(prefixed(key), value);
    },
    async delete(key) {
      base.removeItem(prefixed(key));
    }
  };
}

interface TauriInternals {
  invoke?: (cmd: string, args?: Record<string, unknown>) => Promise<unknown>;
}

function tauriInvoke(): TauriInternals['invoke'] | null {
  const internals = (globalThis as Record<string, unknown>)['__TAURI_INTERNALS__'] as
    | TauriInternals
    | undefined;
  return internals && typeof internals.invoke === 'function' ? internals.invoke : null;
}

export function tauriSecureStore(
  invoke?: TauriInternals['invoke'] | null
): SecureStore | null {
  const real = invoke ?? tauriInvoke();
  if (!real) return null;
  return {
    async get(key) {
      const out = await real('desktop_secure_store', { action: 'get', key });
      return typeof out === 'string' ? out : null;
    },
    async set(key, value) {
      await real('desktop_secure_store', { action: 'set', key, value });
    },
    async delete(key) {
      await real('desktop_secure_store', { action: 'delete', key });
    }
  };
}

export interface ResolvedSecureStore {
  store: SecureStore;
  insecure: boolean;
}

export async function resolveSecureStore(base: CloudStore = activeStore): Promise<ResolvedSecureStore> {
  const tauri = tauriSecureStore();
  if (tauri) {
    try {
      await tauri.get('__probe__');
      return { store: tauri, insecure: false };
    } catch {
    }
  }
  return { store: insecureFallbackStore(base), insecure: true };
}

export async function readSecret(secure: SecureStore, key: string): Promise<string | null> {
  try {
    return await secure.get(key);
  } catch {
    return null;
  }
}

export function desktopInvoke(cmd: string, args?: Record<string, unknown>): Promise<unknown> | null {
  const inv = tauriInvoke();
  if (!inv) return null;
  try {
    return inv(cmd, args);
  } catch {
    return null;
  }
}
