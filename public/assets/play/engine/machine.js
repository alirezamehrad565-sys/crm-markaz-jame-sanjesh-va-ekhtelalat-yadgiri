export const STATES = {
  IDLE: 'IDLE',
  INSTRUCTION: 'INSTRUCTION',
  DEMONSTRATION: 'DEMONSTRATION',
  PRACTICE: 'PRACTICE',
  READY: 'READY',
  FIXATION: 'FIXATION',
  STIMULUS: 'STIMULUS',
  RESPONSE_WINDOW: 'RESPONSE_WINDOW',
  INTER_TRIAL_INTERVAL: 'INTER_TRIAL_INTERVAL',
  BREAK: 'BREAK',
  COMPLETED: 'COMPLETED',
  PAUSED: 'PAUSED',
  INTERRUPTED: 'INTERRUPTED',
  INVALID: 'INVALID'
};

const TRANSITIONS = {
  IDLE: ['INSTRUCTION'],
  INSTRUCTION: ['DEMONSTRATION', 'PRACTICE', 'READY', 'INTERRUPTED'],
  DEMONSTRATION: ['PRACTICE', 'READY', 'INTERRUPTED'],
  PRACTICE: ['FIXATION', 'BREAK', 'INTERRUPTED', 'PAUSED', 'READY', 'COMPLETED'],
  READY: ['FIXATION', 'BREAK', 'INTERRUPTED', 'COMPLETED'],
  FIXATION: ['STIMULUS', 'PAUSED', 'INTERRUPTED'],
  STIMULUS: ['RESPONSE_WINDOW', 'INTER_TRIAL_INTERVAL', 'PAUSED', 'INTERRUPTED'],
  RESPONSE_WINDOW: ['INTER_TRIAL_INTERVAL', 'PAUSED', 'INTERRUPTED'],
  INTER_TRIAL_INTERVAL: ['READY', 'PRACTICE', 'BREAK', 'COMPLETED', 'INTERRUPTED'],
  BREAK: ['READY', 'PRACTICE', 'INTERRUPTED'],
  PAUSED: ['READY', 'PRACTICE', 'FIXATION', 'STIMULUS', 'RESPONSE_WINDOW', 'INTER_TRIAL_INTERVAL', 'INTERRUPTED', 'INVALID'],
  INTERRUPTED: ['READY', 'INVALID'],
  COMPLETED: [],
  INVALID: []
};

export function isTerminalState(s) {
  return s === STATES.COMPLETED || s === STATES.INVALID;
}

export function createMachine(onChange) {
  let current = STATES.IDLE;
  const history = [];
  const t0 = performance.now();

  function can(to) {
    return (TRANSITIONS[current] ?? []).includes(to);
  }

  function to(next, meta) {
    if (!can(next)) {
      throw new Error('گذار غیرمجاز ماشین حالت: ' + current + ' → ' + next);
    }
    const from = current;
    current = next;
    history.push({ from, to: next, at: Math.round(performance.now() - t0), meta: meta ?? null });
    if (typeof onChange === 'function') onChange(current, from, meta ?? null);
    return current;
  }

  function resumeTo(resumeState, meta) {
    return to(resumeState, meta);
  }

  return {
    get state() { return current; },
    can,
    to,
    resumeTo,
    history: () => history.slice(),
    lastAt: () => (history.length ? history[history.length - 1].at : 0)
  };
}


export function classifyTouch(state, { alreadyAnswered = false, insideStage = true } = {}) {
  if (!insideStage) return 'out_of_surface';
  if (alreadyAnswered) return 'multiple';
  if (state === STATES.STIMULUS || state === STATES.RESPONSE_WINDOW) return 'primary';
  return 'premature';
}

export function windowMsFor(item, protocol) {
  const p = protocol && protocol.params ? protocol.params : {};
  const go = typeof p.response_window_go_ms === 'number' ? p.response_window_go_ms : 1500;
  const override = item && item.stim && typeof item.stim.window_ms === 'number'
    ? item.stim.window_ms : null;
  const w = override !== null ? override : go;
  return w > 300 && w < 8000 ? w : go;
}

export function stimulusHideMsFor(item, protocol) {
  const p = protocol && protocol.params ? protocol.params : {};
  const raw = typeof p.stimulus_duration_ms === 'number' && Number.isFinite(p.stimulus_duration_ms)
    ? Math.round(p.stimulus_duration_ms) : null;
  if (raw === null) return null;
  const w = windowMsFor(item, protocol);
  return raw >= 150 && raw <= w - 50 ? raw : null;
}
