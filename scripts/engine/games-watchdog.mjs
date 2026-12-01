export const GAMES_WATCHDOG_POLICY = {
  backoffs_ms: [2_000, 5_000, 10_000],
  max_attempts: 3,
  window_ms: 10 * 60_000,
};

export const GAMES_FAIL_THRESHOLD = 2;

export function nextAction(history, nowMs, failureAtMs) {
  const p = GAMES_WATCHDOG_POLICY;
  const first = history.length > 0 ? Math.min(...history.map((r) => r.at_ms)) : null;
  if (first === null) return { kind: 'restart', delay_ms: p.backoffs_ms[0] };
  if (nowMs - first > p.window_ms || failureAtMs - first > p.window_ms) {
    return { kind: 'reset_window' };
  }
  if (history.length >= p.max_attempts) return { kind: 'give_up' };
  const idx = Math.min(history.length, p.backoffs_ms.length - 1);
  return { kind: 'restart', delay_ms: p.backoffs_ms[idx] };
}

export function eventsFor(action, attempt) {
  if (action.kind === 'restart') return { name: 'games:restarting', attempt, delay_ms: action.delay_ms };
  if (action.kind === 'reset_window') return { name: 'games:reset_window' };
  return { name: 'games:down', attempts: attempt };
}

const FA_DIGITS = '۰۱۲۳۴۵۶۷۸۹';
const faNum = (n) => String(n).replace(/\d/g, (d) => FA_DIGITS[Number(d)]);

export function restartMessage(attempt) {
  return `ورکر بازی‌ها ری‌استارت شد (تلاش ${faNum(attempt)})`;
}
