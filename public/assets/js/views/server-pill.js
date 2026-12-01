const SERVER_STATE_VIEWS = {
  Ready: { badge: 'badge--success', dot: 'dot--success', label: 'سرور محلی در حال اجرا' },
  Degraded: { badge: 'badge--warning', dot: 'dot--warning', label: 'سرور محلی ناتمام' },
  Failed: { badge: 'badge--error', dot: 'dot--error', label: 'سرور بالا نیامد' },
  Booting: { badge: 'badge--warning', dot: 'dot--warning', label: 'در حال راه‌اندازی…' },
  Validating: { badge: 'badge--warning', dot: 'dot--warning', label: 'در حال راه‌اندازی…' },
  Starting: { badge: 'badge--warning', dot: 'dot--warning', label: 'در حال راه‌اندازی…' },
  Recovering: { badge: 'badge--error', dot: 'dot--error', label: 'در حال بازیابی…' },
  Restarting: { badge: 'badge--warning', dot: 'dot--warning', label: 'در حال بازیابی…' }
};

const SERVER_STATE_UNKNOWN = { badge: 'badge--neutral', dot: 'dot--neutral', label: 'وضعیت نامشخص' };

const DEGRADED_REASON_VIEWS = {
  games_unhealthy: 'بخش بازی‌ها ناسالم است'
};

export function degradedReasonView(reason) {
  return DEGRADED_REASON_VIEWS[reason] ?? 'دلیل نامشخص';
}

export function serverStateView(state, degradedReason) {
  const base = SERVER_STATE_VIEWS[state] ?? SERVER_STATE_UNKNOWN;
  if (state === 'Degraded') {
    return { ...base, label: `${base.label} — ${degradedReasonView(degradedReason)}` };
  }
  return base;
}

export function unwrapEngineStatus(payload) {
  const raw = payload && typeof payload === 'object' ? payload : null;
  if (!raw) return null;
  const known = ['state', 'port', 'gamesPort', 'startedAtUnix', 'lastEventAtUnix', 'degradedReason', 'appVersion']
    .some((k) => k in raw);
  return known ? raw : null;
}

const SERVER_STATUS_POLL_MS = 30_000;
const SERVER_STATUS_EVENT = 'engine:status';
const SERVER_STATUS_COMMAND = 'engine_status';

let serverStatusFeedInstalled = false;
let serverStatusFeedTimer = null;
let lastServerStatusPayload = null;
const serverStatusCallbacks = new Set();

function notifyServerStatus(payload) {
  const clean = unwrapEngineStatus(payload);
  if (!clean) return;
  lastServerStatusPayload = clean;
  for (const cb of [...serverStatusCallbacks]) {
    try { cb(clean); } catch {}
  }
}

async function pollEngineStatusOnce(invokeFn) {
  try {
    notifyServerStatus(await invokeFn(SERVER_STATUS_COMMAND));
  } catch {}
}

export function installServerStatusFeed() {
  if (serverStatusFeedInstalled) return { installed: true };
  try {
    const tauri = globalThis.__TAURI__;
    const listen = tauri && tauri.event && typeof tauri.event.listen === 'function' ? tauri.event.listen : null;
    const invoke = tauri && typeof tauri.invoke === 'function' ? tauri.invoke : null;
    if (!listen && !invoke) return { installed: false, reason: 'no-tauri-channel' };
    serverStatusFeedInstalled = true;
    if (listen) {
      void (async () => {
        try { await listen(SERVER_STATUS_EVENT, (ev) => notifyServerStatus(ev?.payload)); }
        catch {}
      })();
    }
    void pollEngineStatusOnce(invoke ?? (async () => null));
    serverStatusFeedTimer = setInterval(() => void pollEngineStatusOnce(invoke ?? (async () => null)), SERVER_STATUS_POLL_MS);
    return { installed: true };
  } catch {
    return { installed: false, reason: 'unexpected' };
  }
}

export function subscribeServerStatus(cb) {
  if (typeof cb !== 'function') return () => {};
  serverStatusCallbacks.add(cb);
  if (lastServerStatusPayload) {
    try { cb(lastServerStatusPayload); } catch {}
  }
  return () => serverStatusCallbacks.delete(cb);
}

export function lastServerStatus() {
  return lastServerStatusPayload;
}

export function resetServerStatusFeedForTests() {
  serverStatusFeedInstalled = false;
  if (serverStatusFeedTimer) { clearInterval(serverStatusFeedTimer); serverStatusFeedTimer = null; }
  serverStatusCallbacks.clear();
  lastServerStatusPayload = null;
}
