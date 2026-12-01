import { STATES, windowMsFor, stimulusHideMsFor } from './machine.js';
import { afterPaint, createFrameMonitor, createPausableClock } from './timing.js';
import { collectResponse } from './response.js';
import * as fx from '../fx.js';

const FIXATION_FALLBACK_MS = 400;

export async function runTrial(ctx) {
  const { stage, machine, item, kind, protocol, sleeper, rand, hooks, onEvent } = ctx;
  const p = protocol && protocol.params ? protocol.params : {};
  const windowMs = windowMsFor(item, protocol);
  const fixationMs = typeof p.fixation_ms === 'number' && p.fixation_ms > 100 && p.fixation_ms < 2000 ? p.fixation_ms : FIXATION_FALLBACK_MS;

  const events = [];
  const ev = (name, meta) => {
    events.push({ name, at: Math.round(performance.now()), meta: meta ?? null });
    if (onEvent) onEvent(name, meta);
  };

  machine.to(STATES.FIXATION, { item: item.id });
  ev('fixation_start');
  stage.classList.add('play-stage--quiet');
  stage.innerHTML = '';
  await sleeper.sleep(fixationMs);

  machine.to(STATES.STIMULUS, { item: item.id });
  stage.classList.remove('play-stage--quiet');
  stage.innerHTML = kind.stimSvg ? kind.stimSvg(item.stim) : '<div class="play-svg"></div>';
  const monitor = createFrameMonitor();
  monitor.start();
  const paintAt = await afterPaint();
  const frameStats = monitor.stop();
  ev('stimulus_presented', { presented_at: Math.round(paintAt), frame_drops: frameStats.drops });
  fx.popIn(stage.querySelector('.play-svg'), 240, false);

  const hideMs = stimulusHideMsFor(item, protocol);
  let hideTimer = 0;
  if (hideMs !== null) {
    hideTimer = window.setTimeout(() => {
      hideTimer = 0;
      if (machine.state !== STATES.STIMULUS && machine.state !== STATES.RESPONSE_WINDOW) return;
      const stimElNow = stage.firstElementChild;
      if (!stimElNow) return;
      stimElNow.style.pointerEvents = 'none';
      fx.outThenRemove(stimElNow, 160);
      ev('stimulus_hidden', { at: Math.round(performance.now()), after_ms: hideMs });
    }, hideMs);
  }

  const clock = createPausableClock();
  clock.start();
  if (hooks) {
    hooks.pause = () => clock.pause();
    hooks.resume = () => { if (!clock.running) clock.resume(); };
  }

  machine.to(STATES.RESPONSE_WINDOW, { window_ms: windowMs });
  ev('response_window_open', { window_ms: windowMs });
  const collector = collectResponse(stage, () => machine.state, clock, {
    canAnswer: () => machine.state === STATES.STIMULUS || machine.state === STATES.RESPONSE_WINDOW,
    onTouch: (kindTouch, ts) => {
      if (kindTouch === 'premature') ev('touch_premature', { at: ts });
      else if (kindTouch === 'multiple') ev('touch_multiple', { at: ts });
      else if (kindTouch === 'out_of_surface') ev('touch_out_of_surface', { at: ts });
    }
  });
  sleeper.sleep(windowMs).then(() => collector.resolveNoResponse()).catch(() => undefined);
  const outcome = await collector.promise;
  sleeper.cancel();
  if (hideTimer !== 0) { window.clearTimeout(hideTimer); hideTimer = 0; }
  if (hooks) { hooks.pause = null; hooks.resume = null; }

  machine.to(STATES.INTER_TRIAL_INTERVAL, { item: item.id, touched: outcome.touched });
  const stimEl = stage.firstElementChild;
  if (stimEl) {
    stimEl.style.pointerEvents = 'none';
    fx.outThenRemove(stimEl, 160);
  } else {
    stage.innerHTML = '';
  }
  ev('iti_start');

  const isi = rand(
    typeof p.isi_min_ms === 'number' ? p.isi_min_ms : 800,
    typeof p.isi_max_ms === 'number' ? p.isi_max_ms : 1200
  );

  return {
    item_id: item.id,
    go: null,
    touched: outcome.touched,
    rt_ms: outcome.rt_ms,
    touch_count: outcome.touch_count,
    premature_count: events.filter((e) => e.name === 'touch_premature').length,
    multiple_count: events.filter((e) => e.name === 'touch_multiple').length,
    out_of_surface_count: events.filter((e) => e.name === 'touch_out_of_surface').length,
    presented_at: Math.round(paintAt),
    frame_drops: frameStats.drops,
    max_frame_delta: frameStats.maxDelta,
    window_ms: windowMs,
    isi_ms: isi,
    events
  };
}
