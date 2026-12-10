import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';

const ROOT = join(__dirname, '../..');
const bridgeJs = readFileSync(join(ROOT, 'public/assets/arcade/bridge/arcade-bridge.js'), 'utf8');
const PENDING_KEY = '__arcade_bridge_pending';
const TOKEN = 'bridge-token-abc123';

type ReportResult = { sent: boolean; queued: boolean };

type BridgeApi = {
  begin: () => void;
  report: (payload: unknown) => Promise<ReportResult>;
  context: () => { in_session: boolean; game_slug: string | null; activity_index: number | null };
};

type FetchInit = {
  method?: string;
  headers?: Record<string, string>;
  credentials?: string;
  keepalive?: boolean;
  body?: string;
};

type FetchCall = { url: string; init: FetchInit };
type BeaconCall = { url: string; data: unknown };
type PostMessageCall = { message: unknown; origin: unknown };
type ListenerRecord = { kind: 'window' | 'document'; type: string; handler: () => void };

type SandboxOptions = {
  search: string;
  pathname?: string;
  origin?: string;
  fetchImpl?: (url: string, init: FetchInit) => Promise<unknown>;
  sendBeacon?: ((url: string, data: unknown) => boolean) | null;
  nowSequence?: number[];
  store?: Map<string, string>;
};

type Sandbox = {
  api: BridgeApi;
  fetchCalls: FetchCall[];
  beaconCalls: BeaconCall[];
  postMessages: PostMessageCall[];
  listeners: ListenerRecord[];
  store: Map<string, string>;
  doc: { visibilityState: string };
  fireVisibilitychange: () => void;
  firePagehide: () => void;
};

const OK = { ok: true, status: 200 };

const sha256Hex = (value: string): string => createHash('sha256').update(value, 'utf8').digest('hex');

const flush = async (): Promise<void> => {
  for (let round = 0; round < 4; round += 1) {
    await new Promise<void>((resolve) => { setTimeout(resolve, 0); });
  }
};

const payloadOf = (over: Record<string, unknown> = {}): Record<string, unknown> => ({
  schema_version: 1,
  game_slug: 'stop-signal-fa',
  level_index: 2,
  end_state: 'completed',
  score_raw: 2,
  age_years: 8,
  metrics: { stars: 2, passed: 1 },
  ...over
});

/* موج ۱۷۷ — برچسب بافت صفر-ورودی پل: سندباکس بدون matchMedia و ontouchstart → mouse؛
   ساعت اجرا از Date واقعی نود می‌آید (همیشه ۰..۲۳) */
const expectCtxStamps = (metrics: Record<string, unknown>, prefix = 'ctx_'): void => {
  expect(metrics[`${prefix}device`]).toBe('mouse');
  const hour = metrics[`${prefix}hour_local`];
  expect(typeof hour).toBe('number');
  expect(hour as number).toBeGreaterThanOrEqual(0);
  expect(hour as number).toBeLessThanOrEqual(23);
};

const makeSandbox = (options: SandboxOptions): Sandbox => {
  const listeners: ListenerRecord[] = [];
  const fetchCalls: FetchCall[] = [];
  const beaconCalls: BeaconCall[] = [];
  const postMessages: PostMessageCall[] = [];
  const store = options.store ?? new Map<string, string>();
  const sequence = options.nowSequence ?? [0];
  let nowCursor = 0;
  const doc = { visibilityState: 'visible' };

  const localStorage = {
    getItem: (key: string): string | null => (store.has(key) ? (store.get(key) as string) : null),
    setItem: (key: string, value: string): void => { store.set(key, String(value)); },
    removeItem: (key: string): void => { store.delete(key); }
  };

  const recordWindowListener = (type: string, handler: () => void): void => {
    listeners.push({ kind: 'window', type, handler });
  };

  const recordDocumentListener = (type: string, handler: () => void): void => {
    listeners.push({ kind: 'document', type, handler });
  };

  const nav: Record<string, unknown> = {};
  const beaconImpl = options.sendBeacon;
  if (beaconImpl) {
    nav.sendBeacon = (url: string, data: unknown): boolean => {
      beaconCalls.push({ url, data });
      return beaconImpl(url, data) !== false;
    };
  }

  const fetchImpl = options.fetchImpl ?? (async () => OK);

  const sandboxWindow: Record<string, unknown> = {
    location: {
      search: options.search,
      pathname: options.pathname ?? '/arcade/stop-signal-fa/',
      origin: options.origin ?? 'https://arcade.example'
    },
    localStorage,
    performance: {
      now: (): number => {
        const value = sequence[Math.min(nowCursor, sequence.length - 1)];
        nowCursor += 1;
        return value;
      }
    },
    crypto: (globalThis as unknown as { crypto: unknown }).crypto,
    navigator: nav,
    parent: {
      postMessage: (message: unknown, origin: unknown): void => {
        postMessages.push({ message, origin });
      }
    },
    document: {
      get visibilityState(): string { return doc.visibilityState; },
      set visibilityState(value: string) { doc.visibilityState = value; },
      addEventListener: recordDocumentListener
    },
    addEventListener: recordWindowListener,
    fetch: (url: string, init: FetchInit): Promise<unknown> => {
      fetchCalls.push({ url, init });
      return fetchImpl(url, init);
    }
  };

  new Function('window', bridgeJs)(sandboxWindow);

  const api = sandboxWindow.ArcadeBridge as BridgeApi;
  if (!api || typeof api.begin !== 'function' || typeof api.report !== 'function' || typeof api.context !== 'function') {
    throw new Error('ArcadeBridge روی window نصب نشد');
  }

  const handlersOf = (kind: 'window' | 'document', type: string): Array<() => void> =>
    listeners.filter((record) => record.kind === kind && record.type === type).map((record) => record.handler);

  return {
    api,
    fetchCalls,
    beaconCalls,
    postMessages,
    listeners,
    store,
    doc,
    fireVisibilitychange: (): void => {
      handlersOf('document', 'visibilitychange').forEach((handler) => { handler(); });
    },
    firePagehide: (): void => {
      handlersOf('window', 'pagehide').forEach((handler) => { handler(); });
    }
  };
};

describe('پل arcade-bridge — قرارداد بند ۱ سند طراحی', () => {
  test('ساختار فایل: IIFE با use strict، بدون import/export، بدون console و بدون ایموجی یا متن فارسی', () => {
    expect(bridgeJs.trimStart().startsWith('(function ()')).toBe(true);
    expect(bridgeJs).toContain("'use strict';");
    expect(bridgeJs).not.toMatch(/\b(import|export)\b/);
    expect(bridgeJs).not.toMatch(/console\./);
    expect(bridgeJs).not.toMatch(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u);
    expect(bridgeJs).not.toMatch(/[\u0600-\u06FF]/);
    expect(bridgeJs).not.toContain('/*');
    expect(bridgeJs).not.toContain('*/');
    expect(bridgeJs).not.toMatch(/(^|\n)\s*\/\//);
    for (const needle of [
      '__arcade_bridge_pending',
      "'Content-Type': 'application/json'",
      "credentials: 'omit'",
      'keepalive: true',
      'sendBeacon',
      'visibilitychange',
      'pagehide',
      "'SHA-256'",
      'crypto.subtle',
      'seq_done',
      'ArcadeBridge',
      'performance.now'
    ]) {
      expect(bridgeJs).toContain(needle);
    }
  });

  test('حالت مستقل بدون bridge: هیچ fetch، هیچ نوشتن localStorage و هیچ seq_done', async () => {
    const sandbox = makeSandbox({ search: '' });
    const ctx = sandbox.api.context();
    expect(ctx.in_session).toBe(false);
    expect(ctx.game_slug).toBe('stop-signal-fa');
    expect(ctx.activity_index).toBe(null);

    sandbox.api.begin();
    const result = await sandbox.api.report(payloadOf());
    expect(result).toEqual({ sent: false, queued: false });

    sandbox.doc.visibilityState = 'hidden';
    sandbox.fireVisibilitychange();
    sandbox.fireVisibilitychange();
    sandbox.firePagehide();
    await flush();

    expect(sandbox.fetchCalls).toHaveLength(0);
    expect(sandbox.beaconCalls).toHaveLength(0);
    expect(sandbox.postMessages).toHaveLength(0);
    expect(sandbox.store.size).toBe(0);
  });

  test('report با توکن: POST به /api/arcade/<token>/results با هدر، credentials omit، keepalive و duration_ms عددی از مُهر begin', async () => {
    const sandbox = makeSandbox({
      search: `?bridge=${TOKEN}&ai=2`,
      nowSequence: [1000, 5000, 9000],
      fetchImpl: async () => OK
    });
    expect(sandbox.api.context()).toEqual({ in_session: true, game_slug: 'stop-signal-fa', activity_index: 2 });

    sandbox.api.begin();
    sandbox.api.begin();
    const result = await sandbox.api.report(payloadOf());
    expect(result).toEqual({ sent: true, queued: false });

    expect(sandbox.fetchCalls).toHaveLength(1);
    const call = sandbox.fetchCalls[0];
    expect(call.url).toBe(`/api/arcade/${TOKEN}/results`);
    expect(call.init.method).toBe('POST');
    expect(call.init.headers).toEqual({ 'Content-Type': 'application/json' });
    expect(call.init.credentials).toBe('omit');
    expect(call.init.keepalive).toBe(true);
    const body = JSON.parse(call.init.body as string) as Record<string, unknown>;
    expect(typeof body.duration_ms).toBe('number');
    expect(body.duration_ms).toBe(4000);
    expect(body.end_state).toBe('completed');
    expect(body.game_slug).toBe('stop-signal-fa');
    const metrics = body.metrics as Record<string, unknown>;
    expectCtxStamps(metrics);
    expect(metrics.stars).toBe(2);
    expect(metrics.passed).toBe(1);
  });

  test('سقف duration_ms روی ۳٬۶۰۰٬۰۰۰ میلی‌ثانیه بسته می‌شود', async () => {
    const sandbox = makeSandbox({
      search: `?bridge=${TOKEN}&ai=0`,
      nowSequence: [0, 4000000],
      fetchImpl: async () => OK
    });
    sandbox.api.begin();
    await sandbox.api.report(payloadOf());
    expect(sandbox.fetchCalls).toHaveLength(1);
    const body = JSON.parse(sandbox.fetchCalls[0].init.body as string) as Record<string, unknown>;
    expect(body.duration_ms).toBe(3600000);
  });

  test('payload نامعتبر: بدون پرتاب استثنا، بدون fetch و بدون صف معلق', async () => {
    const sandbox = makeSandbox({ search: `?bridge=${TOKEN}&ai=1`, fetchImpl: async () => OK });
    const circular: Record<string, unknown> = { end_state: 'completed' };
    circular.self = circular;
    const invalids: unknown[] = [null, undefined, 42, 'completed', [], circular];
    for (const bad of invalids) {
      const result = await sandbox.api.report(bad);
      expect(result).toEqual({ sent: false, queued: false });
    }
    expect(sandbox.fetchCalls).toHaveLength(0);
    expect(sandbox.postMessages).toHaveLength(0);
    expect(sandbox.store.size).toBe(0);
  });

  test('end_state completed → postMessage seq_done با index فعالیت ai و origin قاب؛ غیر completed پیامی ندارد', async () => {
    const sandbox = makeSandbox({ search: `?bridge=${TOKEN}&ai=3`, fetchImpl: async () => OK });
    sandbox.api.begin();
    await sandbox.api.report(payloadOf());
    expect(sandbox.postMessages).toHaveLength(1);
    expect(sandbox.postMessages[0].message).toEqual({ type: 'seq_done', index: 3 });
    expect(sandbox.postMessages[0].origin).toBe('https://arcade.example');

    const sandboxOther = makeSandbox({ search: `?bridge=${TOKEN}&ai=3`, fetchImpl: async () => OK });
    sandboxOther.api.begin();
    await sandboxOther.api.report(payloadOf({ end_state: 'abandoned' }));
    expect(sandboxOther.postMessages).toHaveLength(0);
  });

  test('latch پایان بی‌حرکت: دو بار hidden و pagehide فقط یک ارسال abandoned با sendBeacon و duration اندازه‌گرفته', async () => {
    const sandbox = makeSandbox({
      search: `?bridge=${TOKEN}&ai=2`,
      nowSequence: [2000, 7000, 12000],
      sendBeacon: () => true,
      fetchImpl: async () => OK
    });
    sandbox.api.begin();

    sandbox.fireVisibilitychange();
    expect(sandbox.beaconCalls).toHaveLength(0);

    sandbox.doc.visibilityState = 'hidden';
    sandbox.fireVisibilitychange();
    sandbox.fireVisibilitychange();
    sandbox.firePagehide();
    await flush();

    expect(sandbox.beaconCalls).toHaveLength(1);
    expect(sandbox.fetchCalls).toHaveLength(0);
    expect(sandbox.beaconCalls[0].url).toBe(`/api/arcade/${TOKEN}/results`);
    const body = JSON.parse(sandbox.beaconCalls[0].data as string) as Record<string, unknown>;
    expect(body.end_state).toBe('abandoned');
    expect(body.duration_ms).toBe(5000);
    expect(body.game_slug).toBe('stop-signal-fa');
    expect(body.score_raw).toBe(null);
    /* موج ۱۷۷ — بدنهٔ ناتمام تازه هم مُهر بافت می‌گیرد */
    expectCtxStamps(body.metrics as Record<string, unknown>);
  });

  test('latch بدون sendBeacon با fetch keepalive می‌فرستد؛ پس از report موفق یا بدون begin هیچ ارسالی نیست', async () => {
    const sandbox = makeSandbox({
      search: `?bridge=${TOKEN}&ai=0`,
      sendBeacon: null,
      nowSequence: [0, 3000],
      fetchImpl: async () => OK
    });
    sandbox.api.begin();
    sandbox.doc.visibilityState = 'hidden';
    sandbox.fireVisibilitychange();
    sandbox.fireVisibilitychange();
    expect(sandbox.fetchCalls).toHaveLength(1);
    expect(sandbox.fetchCalls[0].init.keepalive).toBe(true);
    expect(sandbox.fetchCalls[0].init.credentials).toBe('omit');
    const body = JSON.parse(sandbox.fetchCalls[0].init.body as string) as Record<string, unknown>;
    expect(body.end_state).toBe('abandoned');
    expect(body.duration_ms).toBe(3000);

    const sandboxDelivered = makeSandbox({
      search: `?bridge=${TOKEN}&ai=0`,
      sendBeacon: () => true,
      fetchImpl: async () => OK
    });
    sandboxDelivered.api.begin();
    await sandboxDelivered.api.report(payloadOf());
    const fetchCountAfterReport = sandboxDelivered.fetchCalls.length;
    expect(fetchCountAfterReport).toBe(1);
    sandboxDelivered.doc.visibilityState = 'hidden';
    sandboxDelivered.fireVisibilitychange();
    sandboxDelivered.firePagehide();
    expect(sandboxDelivered.beaconCalls).toHaveLength(0);
    expect(sandboxDelivered.fetchCalls).toHaveLength(fetchCountAfterReport);

    const sandboxIdle = makeSandbox({
      search: `?bridge=${TOKEN}&ai=0`,
      sendBeacon: () => true,
      fetchImpl: async () => OK
    });
    sandboxIdle.doc.visibilityState = 'hidden';
    sandboxIdle.fireVisibilitychange();
    sandboxIdle.firePagehide();
    expect(sandboxIdle.beaconCalls).toHaveLength(0);
  });

  test('شکست شبکه → رکورد معلق با هش SHA-256 توکن (بدون رشتهٔ خام) و تلاش دوباره در نخستین begin با همان توکن', async () => {
    const expectedHex = sha256Hex(TOKEN);
    const store = new Map<string, string>();
    const failing = makeSandbox({
      search: `?bridge=${TOKEN}&ai=1`,
      nowSequence: [0, 1000],
      store,
      fetchImpl: async () => { throw new Error('network down'); }
    });
    failing.api.begin();
    const result = await failing.api.report(payloadOf());
    expect(result).toEqual({ sent: false, queued: true });

    const raw = store.get(PENDING_KEY);
    expect(typeof raw).toBe('string');
    expect(raw).not.toContain(TOKEN);
    const record = JSON.parse(raw as string) as { token_hash: string; payload: Record<string, unknown> };
    expect(Object.keys(record)).toEqual(['token_hash', 'payload']);
    expect(record.token_hash).toBe(expectedHex);
    expect(record.payload.end_state).toBe('completed');
    expect(record.payload.duration_ms).toBe(1000);

    const retrying = makeSandbox({ search: `?bridge=${TOKEN}&ai=1`, store, fetchImpl: async () => OK });
    retrying.api.begin();
    await flush();
    expect(retrying.fetchCalls).toHaveLength(1);
    expect(retrying.fetchCalls[0].url).toBe(`/api/arcade/${TOKEN}/results`);
    const retriedBody = JSON.parse(retrying.fetchCalls[0].init.body as string) as Record<string, unknown>;
    expect(retriedBody.duration_ms).toBe(1000);
    expect(retriedBody.end_state).toBe('completed');
    expect(store.has(PENDING_KEY)).toBe(false);

    const staleStore = new Map<string, string>([
      [PENDING_KEY, JSON.stringify({ token_hash: 'deadbeef', payload: payloadOf() })]
    ]);
    const stale = makeSandbox({ search: `?bridge=${TOKEN}&ai=1`, store: staleStore, fetchImpl: async () => OK });
    stale.api.begin();
    await flush();
    expect(stale.fetchCalls).toHaveLength(0);
    expect(staleStore.has(PENDING_KEY)).toBe(true);
  });

  test('پنهان‌شدن صفحه پس از شکست شبکه → بیکان، خودِ گزارش کاملِ صف‌شده را می‌فرستد نه برچسب رهاشده (موج ۱.۲۷.۱۶۵)', async () => {
    /* پیش از این موج: report ناموفق صف می‌شد و سپس onIdleEnd بدنهٔ abandoned می‌فرستاد؛
       سرور با upsert آخرین‌نویس، اجرای کامل کودک را «رهاشده» ثبت می‌کرد. */
    const store = new Map<string, string>();
    const beacon = makeSandbox({
      search: `?bridge=${TOKEN}&ai=1`,
      nowSequence: [0, 1000],
      store,
      fetchImpl: async () => { throw new Error('network down'); },
      sendBeacon: () => true
    });
    beacon.api.begin();
    const result = await beacon.api.report(payloadOf());
    expect(result).toEqual({ sent: false, queued: true });
    await flush();

    beacon.doc.visibilityState = 'hidden';
    beacon.fireVisibilitychange();

    expect(beacon.beaconCalls).toHaveLength(1);
    expect(beacon.beaconCalls[0].url).toBe(`/api/arcade/${TOKEN}/results`);
    const body = JSON.parse(beacon.beaconCalls[0].data as string) as Record<string, unknown>;
    expect(body.end_state).toBe('completed');
    expect(body.schema_version).toBe(1);
    expect(body.game_slug).toBe('stop-signal-fa');
    const queuedMetrics = body.metrics as Record<string, unknown>;
    expectCtxStamps(queuedMetrics);
    expect(queuedMetrics.stars).toBe(2);
    expect(queuedMetrics.passed).toBe(1);

    /* بدون صف معلق (بافت ناامن بدون crypto.subtle — صف‌سازی هم نمی‌شود)،
       رفتار پیشین پابرجاست: بیکان همان برچسب رهاشده */
    const globalDesc = Object.getOwnPropertyDescriptor(globalThis, 'crypto');
    Object.defineProperty(globalThis, 'crypto', { value: undefined, configurable: true });
    let idleBody: Record<string, unknown>;
    try {
      const idleOnly = makeSandbox({
        search: `?bridge=${TOKEN}&ai=1`,
        nowSequence: [0, 1000],
        fetchImpl: async () => { throw new Error('network down'); },
        sendBeacon: () => true
      });
      idleOnly.api.begin();
      const idleResult = await idleOnly.api.report(payloadOf());
      expect(idleResult.queued).toBe(false);
      idleOnly.doc.visibilityState = 'hidden';
      idleOnly.fireVisibilitychange();
      expect(idleOnly.beaconCalls).toHaveLength(1);
      idleBody = JSON.parse(idleOnly.beaconCalls[0].data as string) as Record<string, unknown>;
    } finally {
      if (globalDesc) { Object.defineProperty(globalThis, 'crypto', globalDesc); }
    }
    expect(idleBody.end_state).toBe('abandoned');
  });

  test('موج ۱۷۷ — برچسب بافت روی اسلاگ sd با پیشوند sd_ctx_ می‌نشیند و کلید بی‌پیشوند نمی‌سازد', async () => {
    const sandbox = makeSandbox({
      search: `?bridge=${TOKEN}&ai=0`,
      fetchImpl: async () => OK
    });
    sandbox.api.begin();
    const result = await sandbox.api.report(payloadOf({
      game_slug: 'sd-span-fa',
      metrics: { sd_detail: '۸ از ۱۰ درست', sd_level: 7 }
    }));
    expect(result).toEqual({ sent: true, queued: false });
    expect(sandbox.fetchCalls).toHaveLength(1);
    const body = JSON.parse(sandbox.fetchCalls[0].init.body as string) as Record<string, unknown>;
    const metrics = body.metrics as Record<string, unknown>;
    expectCtxStamps(metrics, 'sd_ctx_');
    expect(metrics.sd_detail).toBe('۸ از ۱۰ درست');
    expect(metrics.sd_level).toBe(7);
    expect(metrics.ctx_device).toBeUndefined();
    expect(metrics.ctx_hour_local).toBeUndefined();
  });

  test('موج ۱۷۷ — پیلود بدون metrics یا با metrics نامعتبر، گزارش را نمی‌شکند و بافت روی metrics تازه می‌نشیند', async () => {
    const sandbox = makeSandbox({
      search: `?bridge=${TOKEN}&ai=0`,
      fetchImpl: async () => OK
    });
    sandbox.api.begin();
    const result = await sandbox.api.report(payloadOf({ metrics: 'nope' as unknown as Record<string, unknown> }));
    expect(result).toEqual({ sent: true, queued: false });
    const body = JSON.parse(sandbox.fetchCalls[0].init.body as string) as Record<string, unknown>;
    expectCtxStamps(body.metrics as Record<string, unknown>);
  });
});
