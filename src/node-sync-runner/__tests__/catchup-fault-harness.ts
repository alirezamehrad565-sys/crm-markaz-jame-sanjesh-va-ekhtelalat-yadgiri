import { createNodeSyncRunner } from '../runner';
import type { NodeSyncRunner } from '../runner';
import { makeWorld } from './catchup-harness';
import type { NodeSyncStore } from '../../node-sync-client/client';

export type FaultKind = 'timeout' | 'half_body' | 'server_500' | 'ack_then_disconnect';
export type FaultTarget = 'pull' | 'ingest' | 'push';

export interface FaultSpec {
  kind: FaultKind;
  target: FaultTarget;
  call: number;
  hangMs?: number;
}

function targetOf(url: string): FaultTarget | null {
  if (url.includes('/node/pull')) return 'pull';
  if (url.includes('/node/push')) return 'push';
  if (url.includes('/api/internal/sync/ingest')) return 'ingest';
  return null;
}

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function randomFaultPositions(seed: number, window = 3, maxSpots = 3): number[] {
  const rnd = mulberry32(seed);
  const spots: number[] = [];
  for (let call = 1; call <= window; call += 1) {
    if (spots.length >= maxSpots) break;
    if (rnd() < 0.55) spots.push(call);
  }
  if (spots.length === 0) spots.push(1);
  return spots;
}

export interface FaultWorld {
  center: ReturnType<typeof makeWorld>['center'];
  engine: ReturnType<typeof makeWorld>['engine'];
  fetch: typeof fetch;
  makeRunner: (store: NodeSyncStore) => NodeSyncRunner;
  fired: string[];
}

const HANG_MS_DEFAULT = 20;

export function makeFaultWorld(specs: FaultSpec[]): FaultWorld {
  const base = makeWorld();
  const fired: string[] = [];
  const consumed = new Set<string>();
  const counters: Record<FaultTarget, number> = { pull: 0, ingest: 0, push: 0 };

  const faultedFetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === 'string' ? input : input.toString();
    const target = targetOf(url);
    if (target === null) return base.fetch(input as never, init);

    counters[target] += 1;
    const call = counters[target];
    const spec = specs.find((s) => s.target === target && s.call === call);
    const key = `${target}|${call}`;
    if (!spec || consumed.has(key)) return base.fetch(input as never, init);
    consumed.add(key);
    fired.push(`${target}@${call}:${spec.kind}`);

    if (spec.kind === 'timeout') {
      await new Promise((r) => setTimeout(r, spec.hangMs ?? HANG_MS_DEFAULT));
      return base.fetch(input as never, init);
    }

    if (spec.kind === 'half_body') {
      const res = await base.fetch(input as never, init);
      const text = await res.text();
      const cut = Math.max(1, Math.floor(text.length / 2));
      return new Response(text.slice(0, cut), { status: res.status });
    }

    if (spec.kind === 'server_500') {
      return new Response(JSON.stringify({ error: 'INTERNAL_ERROR', message: 'خطای سرور — تزریق آزمون EXP-2' }), { status: 500 });
    }

    await base.fetch(input as never, init);
    throw new Error(`disconnect after server ack — تزریق آزمون EXP-2 (${target}@${call})`);
  }) as typeof fetch;

  function makeRunner(store: NodeSyncStore): NodeSyncRunner {
    return createNodeSyncRunner({
      baseUrl: 'https://center.test',
      nodeCode: 'DESKTOP:test-node',
      nodeKey: 'nk_live_test',
      progressStorage: store,
      fetchFn: faultedFetch as never,
      tokenProvider: () => 'sess-token'
    });
  }

  return { center: base.center, engine: base.engine, fetch: faultedFetch, makeRunner, fired };
}
