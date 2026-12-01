import { classifyTouch } from './machine.js';
import { createFrameMonitor } from './timing.js';

export function createTouchLedger() {
  const counts = { premature: 0, multiple: 0, out_of_surface: 0, primary: 0 };
  const events = [];
  let started = false;
  return {
    start() { started = true; },
    stop() { started = false; },
    record(state, { insideStage = true, alreadyAnswered = false } = {}) {
      if (!started) return null;
      const kind = classifyTouch(state, { alreadyAnswered, insideStage });
      counts[kind] += 1;
      events.push({ name: 'touch_' + kind, at: Math.round(performance.now()) });
      return kind;
    },
    evidenceCounts() {
      return {
        premature_count: counts.premature,
        multiple_count: counts.multiple,
        out_of_surface_count: counts.out_of_surface
      };
    },
    touchCount() {
      return counts.premature + counts.multiple + counts.out_of_surface + counts.primary;
    },
    events() { return events.slice(); },
    get started() { return started; }
  };
}

export function attachTouchEvidence(stage, ledger, getState, getAnswered) {
  const state = () => (typeof getState === 'function' ? getState() : null);
  const answered = () => (typeof getAnswered === 'function' ? getAnswered() === true : false);
  const onTapStage = () => {
    ledger.record(state(), { insideStage: true, alreadyAnswered: answered() });
  };
  const onTapDoc = (ev) => {
    if (ev && ev.target && stage.contains(ev.target)) return;
    ledger.record(state(), { insideStage: false, alreadyAnswered: answered() });
  };
  stage.addEventListener('pointerdown', onTapStage, true);
  document.addEventListener('pointerdown', onTapDoc, true);
  return () => {
    stage.removeEventListener('pointerdown', onTapStage, true);
    document.removeEventListener('pointerdown', onTapDoc, true);
  };
}

export function observeDisplayFrames() {
  const monitor = createFrameMonitor();
  monitor.start();
  return () => monitor.stop();
}
