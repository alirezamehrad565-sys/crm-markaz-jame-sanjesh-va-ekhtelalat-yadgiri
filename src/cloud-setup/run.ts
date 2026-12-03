import { setupFlagEnabled } from './flags.js';
import {
  SECRET_CF_TOKEN,
  SECRET_NODE_KEY,
  loadCloudRecord,
  readSecret,
  resetCloudRecord,
  resolveSecureStore,
  saveCloudRecord,
  stampVerify,
  localStorageStore,
  type CloudStore,
  type SecureStore
} from './state.js';
import {
  buildCloudSection,
  csButton,
  csEl,
  defaultCloudDocument,
  type CsDocument,
  type CsElement
} from './dom-build.js';
import { openSetupWizard } from './wizard.js';
import { verifyCloudNode, type FetchLike } from './verify.js';

export interface SetupUser {
  role?: string | null;
}

export interface RunDeps {
  doc?: CsDocument;
  store?: CloudStore;
  secure?: SecureStore;
  insecure?: boolean;
  fetchImpl?: FetchLike;
  onFinished?: (skipped: boolean) => void;
  now?: () => string;
  force?: boolean;
}

const globalFetch: FetchLike = (input, init) =>
  fetch(input, init as Parameters<typeof fetch>[1]);

let testDeps: Partial<RunDeps> | null = null;

export function setCloudSetupDepsForTests(deps: Partial<RunDeps> | null): void {
  testDeps = deps;
}

async function startTutorialAfterSetup(user: SetupUser | null): Promise<void> {
  try {
    const tutorial = await import('../tutorial/index.js');
    void tutorial.maybeStartTutorial(user as Parameters<typeof tutorial.maybeStartTutorial>[0]);
  } catch {
  }
}

export async function maybeRunSetup(user: SetupUser | null, deps?: Partial<RunDeps>): Promise<boolean> {
  const merged: Partial<RunDeps> = { ...(testDeps ?? {}), ...(deps ?? {}) };
  if (!setupFlagEnabled()) return false;
  const doc = merged.doc ?? defaultCloudDocument();
  if (!doc) return false;
  const store: CloudStore = merged.store ?? localStorageStore;
  void (async () => {
    try {
      const boot = await import('../node-sync-runner/boot.js');
      boot.startNodeSyncBootCatchUp({
        getCreds: async () => {
          const secureRes = merged.secure ? { store: merged.secure } : await resolveSecureStore(store);
          const key = await readSecret(secureRes.store, SECRET_NODE_KEY);
          const fresh = loadCloudRecord(store);
          return { baseUrl: fresh.worker_url, nodeCode: fresh.node_code, nodeKey: key };
        },
        progressStorage: store,
        tokenProvider: () => null,
        fetchFn: (input: string, init?: RequestInit) => (merged.fetchImpl ?? globalFetch)(input, init as never)
      });
    } catch {
    }
  })();
  const record = loadCloudRecord(store);
  if (record.setup_done && merged.force !== true) return false;
  const secureRes = merged.secure
    ? { store: merged.secure, insecure: merged.insecure ?? false }
    : await resolveSecureStore(store);
  openSetupWizard({
    doc,
    store,
    secure: secureRes.store,
    insecure: secureRes.insecure,
    fetchImpl: merged.fetchImpl ?? globalFetch,
    now: merged.now,
    onFinished: (skipped) => {
      merged.onFinished?.(skipped);
      if (!skipped) void startTutorialAfterSetup(user);
      void (async () => {
        try {
          const panel = await import('../node-sync-runner/panel.js');
          panel.notifySyncCredentialsChanged();
        } catch {
        }
      })();
    }
  });
  return true;
}

export function cloudSetupSection(user: SetupUser | null, deps?: Partial<RunDeps>): CsElement | null {
  const merged: Partial<RunDeps> = { ...(testDeps ?? {}), ...(deps ?? {}) };
  if (!setupFlagEnabled()) return null;
  const doc = merged.doc ?? defaultCloudDocument();
  if (!doc) return null;
  const store: CloudStore = merged.store ?? localStorageStore;
  const record = loadCloudRecord(store);
  const box = buildCloudSection(doc, record, merged.insecure ?? record.insecure_fallback);
  const status = csEl(doc, 'div', 'cloud-setup-status');
  status.style.display = 'none';

  const showStatus = (text: string): void => {
    status.textContent = text;
    status.style.display = 'block';
  };

  async function secureFor(): Promise<{ store: SecureStore; insecure: boolean }> {
    return merged.secure
      ? { store: merged.secure, insecure: merged.insecure ?? false }
      : await resolveSecureStore(store);
  }

  box.appendChild(
    csButton(doc, 'آزمون دوبارهٔ اتصال', 'cloud-btn cloud-btn-secondary', () => {
      void (async () => {
        const secureRes = await secureFor();
        const key = await readSecret(secureRes.store, SECRET_NODE_KEY);
        const fresh = loadCloudRecord(store);
        if (!fresh.worker_url || !fresh.node_code || !key) {
          showStatus('اتصال کامل ذخیره نشده — با «ویرایش اتصال» کاملش کنید.');
          return;
        }
        const r = await verifyCloudNode(merged.fetchImpl ?? globalFetch, {
          workerUrl: fresh.worker_url,
          nodeCode: fresh.node_code,
          nodeKey: key
        });
        saveCloudRecord(stampVerify(fresh, 'last_node_verify', r.outcome), store);
        showStatus((r.ok ? 'موفق: ' : 'ناموفق: ') + r.message);
      })();
    })
  );

  box.appendChild(
    csButton(doc, 'ویرایش اتصال', 'cloud-btn cloud-btn-secondary', () => {
      void maybeRunSetup(user, { ...merged, force: true });
    })
  );

  box.appendChild(
    csButton(doc, 'پاک‌سازی اتصال', 'cloud-btn cloud-btn-skip', () => {
      void (async () => {
        const secureRes = await secureFor();
        try {
          await secureRes.store.delete(SECRET_NODE_KEY);
        } catch {
        }
        try {
          await secureRes.store.delete(SECRET_CF_TOKEN);
        } catch {
        }
        resetCloudRecord(store);
        showStatus('اتصال ابر پاک شد. برای اتصال دوباره از «ویرایش اتصال» استفاده کنید.');
      })();
    })
  );

  box.appendChild(status);

  void (async () => {
    const { buildSyncSection } = await import('../node-sync-runner/panel.js');
    box.appendChild(
      buildSyncSection(doc, {
        getCreds: async () => {
          const secureRes = await secureFor();
          const key = await readSecret(secureRes.store, SECRET_NODE_KEY);
          const fresh = loadCloudRecord(store);
          return { baseUrl: fresh.worker_url, nodeCode: fresh.node_code, nodeKey: key };
        },
        progressStorage: store,
        tokenProvider: () => null,
        fetchFn: (input: string, init?: RequestInit) => (merged.fetchImpl ?? globalFetch)(input, init as never)
      })
    );
  })();
  return box;
}
