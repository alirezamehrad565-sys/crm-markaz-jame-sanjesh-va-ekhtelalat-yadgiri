import { createNodeSyncRunner, CATCHUP_STATE_KEY } from './runner.js';
import { createLogger } from '@core/logger';

const bootLog = createLogger('node-sync-boot');
import type { CatchUpStateV1, NodeSyncRunner, RunnerFetch } from './runner.js';
import { createSyncCoordinator, COORD_INTERVAL_MS_DEFAULT } from './coordinator.js';
import type { SyncCoordinator } from './coordinator.js';
import type { NodeSyncStore } from '@sync/node-sync-client/client.js';

export interface BootCatchUpDeps {
  getCreds: () => Promise<{ baseUrl: string | null; nodeCode: string | null; nodeKey: string | null }>;
  progressStorage?: NodeSyncStore;
  tokenProvider: () => string | null;
  fetchFn?: RunnerFetch;
  now?: () => Date;
  coordinatorFactory?: (runner: NodeSyncRunner) => SyncCoordinator;
}

let bootCatchUpStarted = false;

export function resetNodeSyncBootCatchUpForTests(): void {
  bootCatchUpStarted = false;
}

export function startNodeSyncBootCatchUp(deps: BootCatchUpDeps): { started: boolean } {
  if (bootCatchUpStarted) return { started: false };
  bootCatchUpStarted = true;
  const nowFn = deps.now ?? (() => new Date());

  void (async () => {
    try {
      const creds = await deps.getCreds();
      const runner = createNodeSyncRunner({
        baseUrl: creds.baseUrl,
        nodeCode: creds.nodeCode,
        nodeKey: creds.nodeKey,
        progressStorage: deps.progressStorage,
        tokenProvider: deps.tokenProvider,
        fetchFn: deps.fetchFn,
        now: deps.now
      });
      const coordinator = deps.coordinatorFactory
        ? deps.coordinatorFactory(runner)
        : createSyncCoordinator({
            runner,
            progressStorage: deps.progressStorage,
            now: deps.now,
            intervalMs: COORD_INTERVAL_MS_DEFAULT
          });
      coordinator.start();
      await coordinator.runCatchUp();
    } catch (err) {
      try {
        const g = globalThis as { localStorage?: NodeSyncStore };
        const progress = deps.progressStorage ?? g.localStorage;
        progress?.setItem(
          CATCHUP_STATE_KEY,
          JSON.stringify({
            v: 1,
            state: 'error',
            started_at: null,
            last_run_at: nowFn().toISOString(),
            pages_last_run: 0,
            items_pulled_last_run: 0,
            batches_last_run: 0,
            items_pushed_last_run: 0,
            last_error_kind: 'network',
            last_error_at: nowFn().toISOString(),
            last_catchup: null
          } satisfies CatchUpStateV1)
        );
      } catch {
      }
      const message = err instanceof Error ? err.message : String(err);
      bootLog.warn('node-sync.boot.catchup_failed', { message });
    }
  })();

  return { started: true };
}
