import { STATES, createMachine } from './machine.js';
import { createSleeper, createPausableClock } from './timing.js';
import { runTrial } from './trials.js';
import { createTouchLedger, attachTouchEvidence, observeDisplayFrames } from './observe.js';
import { summarizeSession, medianOf } from './scoring.js';
import * as fx from '../fx.js';
import { sceneMarkup, kindHero } from '../scene.js';

const rand = (min, max) => Math.floor(min + Math.random() * (max - min + 1));
const FA_DIGITS = '۰۱۲۳۴۵۶۷۸۹';
const faNum = (n) => String(n).replace(/[0-9]/g, (d) => FA_DIGITS[Number(d)]);

function decorateScene(stage, variant, hero) {
  if (!stage) return;
  stage.insertAdjacentHTML('afterbegin', sceneMarkup(variant, hero));
  fx.sceneAmbient(stage);
}

const HERO_FISH_COLOR = '#E8925A';

function kindOf(root) {
  return root && typeof root.dataset === 'object' && typeof root.dataset.kind === 'string'
    ? root.dataset.kind.trim() : '';
}

function missionTitleOf(root, fallback) {
  const t = root && typeof root.dataset === 'object' && typeof root.dataset.title === 'string'
    ? root.dataset.title.trim() : '';
  return t !== '' ? t : fallback;
}

function esc(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function card(line, muted) {
  return '<p class="play-line">' + esc(line) + '</p>' + (muted ? '<p class="play-muted">' + esc(muted) + '</p>' : '');
}

const HERD_LABELS = ['گلهٔ اول', 'گلهٔ دوم'];

function herdDotsSvg(herd) {
  const pts = Array.isArray(herd && herd.pts) ? herd.pts : [];
  const r = typeof herd.dot_mm === 'number' && herd.dot_mm > 0 ? herd.dot_mm / 2 : 5;
  let dots = '';
  for (const p of pts) {
    if (!Array.isArray(p) || typeof p[0] !== 'number' || typeof p[1] !== 'number') continue;
    dots += '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="' + r + '" fill="#438C89"/>';
  }
  return '<svg viewBox="0 0 100 70" aria-hidden="true">' + dots + '</svg>';
}

function herdMarkup(item) {
  const promptHtml = item.prompt ? '<p class="play-line">' + esc(item.prompt) + '</p>' : '';
  const herds = Array.isArray(item.stim && item.stim.herd) ? item.stim.herd : [];
  if (herds.length < 2 || !herds[0] || typeof herds[0] !== 'object' || !herds[1] || typeof herds[1] !== 'object') {
    return promptHtml +
      '<div class="play-options">' +
      (Array.isArray(item.options) ? item.options : []).map((o, i) =>
        '<button type="button" class="play-option" data-option="' + i + '">' + esc(o.label ?? o) + '</button>').join('') +
      '</div>';
  }
  const cards = [0, 1].map((i) =>
    '<button type="button" class="play-option play-herd__card" data-option="' + i + '" aria-label="' + HERD_LABELS[i] + '">' +
      herdDotsSvg(herds[i]) + '</button>').join('');
  return promptHtml + '<div class="play-herd" dir="ltr">' + cards + '</div>';
}

function sessionIdemKey() {
  try {
    if (typeof crypto !== 'undefined' && crypto && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
    if (typeof crypto !== 'undefined' && crypto && typeof crypto.getRandomValues === 'function') {
      const bytes = crypto.getRandomValues(new Uint8Array(16));
      bytes[6] = (bytes[6] & 0x0f) | 0x40;
      bytes[8] = (bytes[8] & 0x3f) | 0x80;
      const hex = Array.prototype.map.call(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
      return hex.slice(0, 8) + '-' + hex.slice(8, 12) + '-' + hex.slice(12, 16) + '-' + hex.slice(16, 20) + '-' + hex.slice(20);
    }
  } catch (err) { void err; }
  return 'idem-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 12);
}

function isActivateKey(ev) {
  return (ev.key === 'Enter' || ev.key === ' ' || ev.key === 'Spacebar') && ev.repeat !== true;
}

function fakeTapAtCenter(el) {
  const r = el && el.getBoundingClientRect ? el.getBoundingClientRect() : null;
  if (!r || !r.width) return { clientX: 0, clientY: 0, preventDefault() {} };
  return { clientX: r.left + r.width / 2, clientY: r.top + r.height / 2, preventDefault() {} };
}

function safeProtocol(snap) {
  const p = snap && snap.params ? snap.params : {};
  const n = (v, d) => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : d);
  return {
    ...snap,
    params: {
      response_window_go_ms: n(p.response_window_go_ms, 1500),
      response_window_nogo_ms: n(p.response_window_nogo_ms, n(p.response_window_go_ms, 1500)),
      isi_min_ms: n(p.isi_min_ms, 800),
      isi_max_ms: n(p.isi_max_ms, 1200),
      go_ratio: n(p.go_ratio, 75) / 100,
      max_consecutive_same: n(p.max_consecutive_same, 3),
      block_size: n(p.block_size, 24),
      break_min_ms: n(p.break_min_ms, 3500),
      assessment_blocks: n(p.assessment_blocks, 3),
      stimulus_scale_vmin: n(p.stimulus_scale_vmin, 33),
      feedback_ms: n(p.feedback_ms, 1400),
      preview_step_ms: n(p.preview_step_ms, 2000),
      fixation_ms: n(p.fixation_ms, 250),
      stimulus_duration_ms: typeof p.stimulus_duration_ms === 'number' && Number.isFinite(p.stimulus_duration_ms)
        ? p.stimulus_duration_ms : null,
      response_window_extended_ms: n(p.response_window_extended_ms, 30000),
      response_window_ms: typeof p.response_window_ms === 'number' && Number.isFinite(p.response_window_ms) &&
        p.response_window_ms >= 1200 && p.response_window_ms <= 8000 ? Math.round(p.response_window_ms) : null
    },
    behavior: {
      feedback_in_main: false,
      star_basket: false,
      adaptive: false,
      progress_visible: true,
      instruction_style: 'standard',
      ...((snap && snap.behavior) || {})
    }
  };
}

export async function runSession(ctx) {
  const { root, stage, bubble, bar, basketEl, countEl, api, protocol: rawProtocol, kind, hint, stageMeta, resume, onNetworkFail } = ctx;
  const protocol = safeProtocol(rawProtocol);
  const isAssessment = protocol.mode === 'assessment';
  const P = protocol.params;
  const B = protocol.behavior;

  root.dataset.mode = protocol.mode === 'assessment' ? 'assessment' : 'training';
  root.style.setProperty('--stim-scale', String(P.stimulus_scale_vmin));
  if (B.star_basket && !isAssessment && basketEl) root.dataset.basket = 'on';
  else if (basketEl) root.removeAttribute('data-basket');

  const KIND_NAME = root.dataset.kind || '';
  if (KIND_NAME && /^[a-z][a-z0-9]*$/.test(KIND_NAME)) root.classList.add('play-skin--' + KIND_NAME);
  if (bubble && typeof bubble.setAttribute === 'function') bubble.setAttribute('aria-live', 'polite');

  const trialHooks = { pause: null, resume: null };
  const pauseTracker = { count: 0, total_ms: 0, since: null };
  let lastStimEnd = null;
  const pausedMsTotal = () => pauseTracker.total_ms +
    (pauseTracker.since !== null ? performance.now() - pauseTracker.since : 0);
  const measureIsi = (shownAt) => lastStimEnd === null ? 0
    : Math.max(0, Math.round((shownAt - lastStimEnd.at) - (pausedMsTotal() - lastStimEnd.pausedMs)));
  const markStimEnd = () => { lastStimEnd = { at: performance.now(), pausedMs: pausedMsTotal() }; };
  const machine = createMachine((state, from) => {
    const inMain = state === STATES.FIXATION || state === STATES.STIMULUS ||
      state === STATES.RESPONSE_WINDOW || state === STATES.INTER_TRIAL_INTERVAL;
    stage.classList.toggle('play-stage--main', inMain && machine.practiceMode !== true);
  });
  const sleeper = createSleeper();

  let pausedFrom = null;
  const pausableStates = [STATES.FIXATION, STATES.STIMULUS, STATES.RESPONSE_WINDOW, STATES.INTER_TRIAL_INTERVAL, STATES.PRACTICE, STATES.READY];
  const gatePause = () => {
    const s = machine.state;
    if (!pausableStates.includes(s) || pausedFrom !== null) return;
    pausedFrom = s;
    sleeper.pause();
    if (trialHooks.pause) trialHooks.pause();
    if (pauseTracker.since === null) pauseTracker.since = performance.now();
    machine.to(STATES.PAUSED, { from: s });
  };
  const gateResume = () => {
    if (machine.state !== STATES.PAUSED || pausedFrom === null) return;
    if (pauseTracker.since !== null) {
      pauseTracker.count += 1;
      pauseTracker.total_ms += performance.now() - pauseTracker.since;
      pauseTracker.since = null;
    }
    if (trialHooks.resume) trialHooks.resume();
    sleeper.resume();
    machine.resumeTo(pausedFrom, { resumed: true });
    pausedFrom = null;
  };
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) gatePause();
    else gateResume();
  });

  machine.to(STATES.INSTRUCTION);
  stage.className = 'play-stage';
  stage.classList.add(isAssessment ? 'play-stage--main' : 'play-stage--teach');
  const intro = kind && typeof kind.intro === 'object' && kind.intro && typeof kind.intro.name === 'string'
    && kind.intro.name.trim() !== '' && typeof kind.intro.rule === 'function' ? kind.intro : null;
  if (isAssessment) {
    stage.innerHTML = card('سلام! به دستورالعمل گوش کن.', 'برای شروع، صفحه را لمس کن');
    fx.revealStage(stage);
    await tapToContinue(stage);
  } else if (intro) {
    const ruleLine = intro.rule(hint);
    const introName = missionTitleOf(root, intro.name);
    const remainN = resume && Number.isFinite(resume.total) && Number.isFinite(resume.done)
      ? Math.max(0, resume.total - resume.done) : null;
    stage.innerHTML =
      '<span class="play-step-badge">مأموریت امروز</span>' +
      '<p class="play-intro__name">' + esc(introName) + '</p>' +
      (ruleLine ? '<p class="play-line">' + esc(ruleLine) + '</p>' : '') +
      (resume && Number.isFinite(resume.done) && resume.done > 0
        ? '<p class="play-muted">این مأموریت نیمه‌تمام مونده بود؛ از همین‌جا ادامه می‌دهیم.</p>' +
          (remainN !== null
            ? '<p class="play-intro__remain">' + (remainN > 0
              ? faNum(remainN) + ' قدم مانده؛ بی‌عجله!'
              : 'همین قدم‌های آخر باقی مانده؛ بی‌عجله!') + '</p>'
            : '')
        : '<p class="play-muted">دکمهٔ بزرگ را لمس کن تا شروع کنیم.</p>') +
      '<button type="button" class="play-btn play-btn--intro">شروع!</button>';
    decorateScene(stage, 'teach', { svg: kindHero(kindOf(root)) });
    fx.revealStage(stage);
    fx.popIn(stage.querySelector('.play-intro__name'));
    await bigButtonContinue(stage);
  } else {
    stage.innerHTML = card('سلام!', 'برای شروع، صفحه را لمس کن');
    decorateScene(stage, 'teach', { svg: kindHero(kindOf(root)) });
    fx.revealStage(stage);
    await tapToContinue(stage);
  }
  stage.className = 'play-stage';
  stage.innerHTML = '';

  machine.to(STATES.DEMONSTRATION);
  let practiceRetries = null;
  if (isAssessment) {
    stage.classList.add('play-stage--teach');
    stage.innerHTML = card('وقتی شکل آمد، صفحه را لمس کن؛ وقتیش نیامد، دست نزن.', 'قسمت‌های تمرینی کوتاه اول می‌آیند');
    await sleeper.sleep(P.preview_step_ms);
  } else if (typeof kind.practiceInteractive === 'function') {
    const practiced = await kind.practiceInteractive({ stage, sleeper, hint });
    if (practiced && practiced.applied) {
      practiceRetries = { go_retries: practiced.go_retries, nogo_retries: practiced.nogo_retries, retries: practiced.retries };
    } else {
      const steps = typeof kind.previewSteps === 'function' ? kind.previewSteps(hint) : [];
      let step = 0;
      for (const s of steps) {
        step++;
        stage.classList.add('play-stage--teach');
        stage.innerHTML = '<span class="play-step-badge">قدم ' + faNum(step) + ' از ' + faNum(steps.length) + '</span>' +
          s.svg + '<p class="play-line">' + esc(s.line) + '</p>';
        fx.revealStage(stage);
        fx.popIn(stage.querySelector('.play-svg'));
        await sleeper.sleep(P.preview_step_ms);
      }
    }
  } else {
    const steps = typeof kind.previewSteps === 'function' ? kind.previewSteps(hint) : [];
    let step = 0;
    for (const s of steps) {
      step++;
      stage.classList.add('play-stage--teach');
      stage.innerHTML = '<span class="play-step-badge">قدم ' + faNum(step) + ' از ' + faNum(steps.length) + '</span>' +
        s.svg + '<p class="play-line">' + esc(s.line) + '</p>';
      fx.revealStage(stage);
      fx.popIn(stage.querySelector('.play-svg'));
      await sleeper.sleep(P.preview_step_ms);
    }
  }
  stage.className = 'play-stage';

  if (!isAssessment && stageMeta && typeof stageMeta.index === 'number' && stageMeta.title_fa) {
    stage.className = 'play-stage';
    stage.classList.add('play-stage--teach');
    stage.innerHTML =
      '<span class="play-step-badge">مرحلهٔ ' + faNum(stageMeta.index) + ' از ' + faNum(stageMeta.total || 6) + '</span>' +
      '<p class="play-line">' + esc(stageMeta.title_fa) + '</p>' +
      (stageMeta.goal_fa ? '<p class="play-muted">' + esc(stageMeta.goal_fa) + '</p>' : '') +
      fx.starRow(stageMeta.best_stars);
    decorateScene(stage, 'teach');
    fx.revealStage(stage);
    fx.popStars(stage);
    await tapToContinue(stage);
    stage.className = 'play-stage';
    stage.innerHTML = '';
  }

  machine.to(isAssessment ? STATES.READY : STATES.PRACTICE);
  const trials = [];
  let starCount = 0;
  let streak = 0;
  let doneCount = 0;
  let stepsLeftShown = false;
  let scoredTotal = 0;
  let scoredCorrect = 0;
  let spanBest = 0;
  let practiceMode = true;
  machine.practiceMode = practiceMode;

  for (;;) {
    let next;
    try {
      next = await api.nextItem();
    } catch (err) {
      machine.to(STATES.INTERRUPTED, { reason: 'network' });
      onNetworkFail();
      return;
    }
    const item = next.item;
    if (B.progress_visible && bar) setProgress(bar, next.progress.done, next.progress.total);
    if (!item) break;

    if (!isAssessment && !stepsLeftShown && next.progress && Number.isFinite(next.progress.total) && next.progress.total > 0) {
      const remainN = Math.max(0, next.progress.total - next.progress.done);
      if (remainN > 0 && remainN <= 3) {
        stepsLeftShown = true;
        fx.pillShow(remainN === 1 ? 'فقط یک قدم مانده!' : faNum(remainN) + ' قدم مانده؛ داریم به پایان می‌رسیم!');
      }
    }

    const isPractice = item.phase === 'train';
    if (isPractice !== practiceMode) {
      practiceMode = isPractice;
      machine.practiceMode = practiceMode;
    }

    if (doneCount > 0 && P.block_size > 0 && doneCount % P.block_size === 0) {
      machine.to(STATES.BREAK, { after_items: doneCount });
      stage.className = 'play-stage';
      stage.classList.add('play-stage--teach');
      stage.innerHTML = card('استراحت کوچولو', isAssessment
        ? 'هر وقت آماده بودی لمس کن.'
        : 'یک نفس عمیق بکش؛ هر وقت آماده بودی لمس کن.');
      if (!isAssessment) decorateScene(stage, 'teach', { svg: kindHero(kindOf(root)) });
      fx.revealStage(stage);
      await sleeper.sleep(Math.min(P.break_min_ms, 2000));
      await tapToContinue(stage);
      stage.className = 'play-stage';
      stage.innerHTML = '';
      machine.to(practiceMode ? STATES.PRACTICE : STATES.READY, { after_break: true });
    }

    await sleeper.sleep(rand(P.isi_min_ms, P.isi_max_ms));

    if (item.type === 'numline' && Array.isArray(item.range) && typeof kind.numlineMarkup === 'function') {
      machine.to(STATES.FIXATION, { item: item.id, numline: true });
      const ledgerN = createTouchLedger();
      ledgerN.start();
      let answeredN = false;
      const stopTouchN = attachTouchEvidence(stage, ledgerN, () => machine.state, () => answeredN);
      stage.classList.remove('play-stage--quiet');
      stage.innerHTML = kind.numlineMarkup(item);
      const stopFramesN = observeDisplayFrames();
      fx.popIn(stage.querySelector('.play-numline__chip'), 240, false);
      machine.to(STATES.STIMULUS, { item: item.id, numline: true });
      const shownAt = performance.now();
      const clockN = createPausableClock();
      clockN.start();
      trialHooks.pause = () => clockN.pause();
      trialHooks.resume = () => { if (!clockN.running) clockN.resume(); };
      const winN = Math.min(60000, Math.max(5000, P.response_window_extended_ms));
      const pick = await new Promise((resolve) => {
        const road = stage.querySelector('.play-numline__road');
        const onTap = (ev) => {
          ev.preventDefault();
          road.removeEventListener('pointerdown', onTap);
          road.removeEventListener('keydown', onRoadKey);
          answeredN = true;
          const rt = clockN.peek();
          clockN.pause();
          resolve({ value: kind.numlineValueFromTap(item, stage, ev), at: performance.now(), rt, timedOut: false });
        };
        const onRoadKey = (ev) => {
          if (!isActivateKey(ev)) return;
          onTap(fakeTapAtCenter(road));
        };
        road.addEventListener('pointerdown', onTap);
        road.addEventListener('keydown', onRoadKey);
        sleeper.sleep(winN).then(() => resolve({ value: null, at: null, rt: null, timedOut: true }));
      });
      const timedOutN = pick.timedOut === true;
      const isiMeasuredN = measureIsi(shownAt);
      markStimEnd();
      sleeper.cancel();
      trialHooks.pause = null;
      trialHooks.resume = null;
      stopTouchN();
      const framesN = stopFramesN();
      if (pick.value !== null) {
        const guessEl = kind.numlinePlaceGuess(item, stage, pick.value);
        fx.popIn(guessEl, 240, false);
      }
      machine.to(STATES.INTER_TRIAL_INTERVAL, { item: item.id, numline: true });
      const recordNum = {
        item_id: item.id,
        go: null,
        touched: !timedOutN,
        rt_ms: timedOutN ? null : (pick.rt !== null && pick.rt >= 0 ? pick.rt : null),
        touch_count: timedOutN ? 0 : 1,
        ...ledgerN.evidenceCounts(),
        presented_at: shownAt,
        frame_drops: framesN.drops,
        max_frame_delta: framesN.maxDelta,
        window_ms: winN,
        isi_ms: isiMeasuredN,
        events: ledgerN.events()
      };
      trials.push(recordNum);
      doneCount += 1;
      let fbN = null;
      try {
        fbN = await api.submit({
          item_id: item.id,
          response: {
            chosen: pick.value,
            timed_out: timedOutN,
            presented_at: Math.round(shownAt),
            frame_drops: framesN.drops,
            max_frame_delta: framesN.maxDelta,
            touch_count: recordNum.touch_count,
            ...ledgerN.evidenceCounts(),
            window_ms: winN
          },
          rt_ms: recordNum.rt_ms,
          idem_key: sessionIdemKey()
        });
      } catch (err) {
        machine.to(STATES.INTERRUPTED, { reason: 'network', item: item.id });
        onNetworkFail();
        return;
      }
      const okN = fbN !== null && typeof fbN === 'object' && fbN.correct === true;
      const canFeedbackN = !isAssessment && fbN && fbN.phase === 'train' && fbN.message && B.feedback_in_main;
      if (canFeedbackN) {
        fx.popBubble(bubble, fbN.message, okN ? 'ok' : 'calm', P.feedback_ms);
        if (!okN && fbN.answer_display != null && typeof kind.numlineRevealTruth === 'function') {
          const truthEl = kind.numlineRevealTruth(item, stage, Number(fbN.answer_display));
          fx.popIn(truthEl, 300);
          await sleeper.sleep(P.feedback_ms + 600);
        } else {
          const pt = okN && typeof kind.numlineGuessPoint === 'function'
            ? kind.numlineGuessPoint(stage)
            : null;
          if (pt) fx.burstAt(pt.x, pt.y);
          await sleeper.sleep(P.feedback_ms);
        }
      } else {
        await sleeper.sleep(Math.max(400, 600));
      }
      if (!isAssessment && B.star_basket && fbN && fbN.phase === 'train' && okN) {
        starCount += 1;
        if (countEl) countEl.textContent = faNum(starCount);
        fx.flyStar(stage, basketEl);
        window.setTimeout(() => fx.popCount(countEl), 560);
        if (starCount % 5 === 0) {
          fx.popBubble(bubble, faNum(starCount) + ' ستاره جمع شد!', 'ok', P.feedback_ms);
          await sleeper.sleep(P.feedback_ms);
        }
      }
      if (okN) streak += 1; else if (fbN && fbN.correct === false) streak = 0;
      const streakMsgN = streakLine(streak);
      if (canFeedbackN && streakMsgN) fx.pillShow(streakMsgN);
      if (machine.state === STATES.INTER_TRIAL_INTERVAL) {
        machine.to(practiceMode ? STATES.PRACTICE : STATES.READY, { after_items: doneCount });
      }
      continue;
    }

    if (item.type === 'scan' && item.stim && Array.isArray(item.stim.tiles) && typeof kind.scanMarkup === 'function') {
      machine.to(STATES.FIXATION, { item: item.id, scan: true });
      const ledgerS = createTouchLedger();
      ledgerS.start();
      let scanAnswered = false;
      const stopTouchS = attachTouchEvidence(stage, ledgerS, () => machine.state, () => scanAnswered);
      stage.classList.remove('play-stage--quiet');
      stage.classList.add('play-stage--scan');
      await sleeper.sleep(400);
      stage.innerHTML = kind.scanMarkup(item);
      const stopFramesS = observeDisplayFrames();
      machine.to(STATES.STIMULUS, { item: item.id, scan: true });
      const shownAt = performance.now();
      const clockS = createPausableClock();
      clockS.start();
      const stimRaw = item.stim || {};
      const waveMs = typeof stimRaw.wave_ms === 'number' && Number.isFinite(stimRaw.wave_ms) && stimRaw.wave_ms >= 4000
        ? Math.min(30000, Math.round(stimRaw.wave_ms))
        : 15000;
      const result = await new Promise((resolve) => {
        const tiles = stage.querySelectorAll('.play-scan__tile');
        const confirmBtn = stage.querySelector('.play-scan__confirm');
        const hits = new Set();
        let firstAt = null;
        let tapCount = 0;
        let settled = false;
        trialHooks.pause = () => clockS.pause();
        trialHooks.resume = () => { if (!clockS.running) clockS.resume(); };
        const finishWave = () => {
          if (settled) return;
          settled = true;
          scanAnswered = true;
          sleeper.cancel();
          trialHooks.pause = null;
          trialHooks.resume = null;
          tiles.forEach((b) => b.removeEventListener('pointerdown', onTile));
          if (confirmBtn) confirmBtn.removeEventListener('pointerdown', onConfirm);
          if (confirmBtn) confirmBtn.removeEventListener('keydown', onConfirmKey);
          stage.removeEventListener('keydown', onTile);
          resolve({ hits: [...hits], firstRt: firstAt !== null ? clockS.peek() : null, tapCount, usedMs: clockS.peek() });
        };
        const onTile = (ev) => {
          const btn = ev.target.closest('.play-scan__tile');
          if (!btn) return;
          ev.preventDefault();
          tapCount += 1;
          if (firstAt === null) firstAt = performance.now();
          const idx = Number(btn.dataset.idx);
          if (hits.has(idx)) { hits.delete(idx); btn.classList.remove('play-scan__tile--catch'); }
          else { hits.add(idx); btn.classList.add('play-scan__tile--catch'); }
        };
        const onConfirm = (ev) => {
          ev.preventDefault();
          finishWave();
        };
        const onConfirmKey = (ev) => {
          if (!isActivateKey(ev)) return;
          onConfirm(ev);
        };
        tiles.forEach((b) => b.addEventListener('pointerdown', onTile));
        if (confirmBtn) confirmBtn.addEventListener('pointerdown', onConfirm);
        if (confirmBtn) confirmBtn.addEventListener('keydown', onConfirmKey);
        stage.addEventListener('keydown', onTile);
        sleeper.sleep(waveMs).then(finishWave);
      });
      const isiMeasuredS = measureIsi(shownAt);
      markStimEnd();
      machine.to(STATES.INTER_TRIAL_INTERVAL, { item: item.id, scan: true });
      stopTouchS();
      const framesS = stopFramesS();
      const sortedHits = result.hits.slice().sort((a, b) => a - b);
      const usedMs = result.usedMs;
      const recordScan = {
        item_id: item.id,
        go: null,
        touched: sortedHits.length > 0,
        rt_ms: result.firstRt !== null && result.firstRt >= 0 ? result.firstRt : null,
        touch_count: result.tapCount,
        ...ledgerS.evidenceCounts(),
        presented_at: shownAt,
        frame_drops: framesS.drops,
        max_frame_delta: framesS.maxDelta,
        window_ms: null,
        isi_ms: isiMeasuredS,
        events: ledgerS.events(),
        scan_hits: sortedHits
      };
      trials.push(recordScan);
      doneCount += 1;
      let fbS = null;
      try {
        fbS = await api.submit({
          item_id: item.id,
          response: {
            hits: sortedHits,
            wave_used_ms: usedMs,
            presented_at: Math.round(shownAt),
            frame_drops: framesS.drops,
            max_frame_delta: framesS.maxDelta,
            touch_count: result.tapCount,
            ...ledgerS.evidenceCounts(),
            window_ms: waveMs
          },
          rt_ms: recordScan.rt_ms,
          idem_key: sessionIdemKey()
        });
      } catch (err) {
        machine.to(STATES.INTERRUPTED, { reason: 'network', item: item.id });
        onNetworkFail();
        return;
      }
      const okS = fbS !== null && typeof fbS === 'object' && fbS.correct === true;
      const canFeedbackS = !isAssessment && fbS && fbS.phase === 'train' && fbS.message && B.feedback_in_main;
      if (canFeedbackS) {
        fx.popBubble(bubble, fbS.message, okS ? 'ok' : 'calm', P.feedback_ms);
        if (!okS && fbS.answer_display != null && typeof kind.scanRevealTruth === 'function') {
          kind.scanRevealTruth(item, stage, String(fbS.answer_display));
          await sleeper.sleep(P.feedback_ms + 600);
        } else {
          if (okS) {
            const pt = typeof kind.scanCatchPoint === 'function' ? kind.scanCatchPoint(stage) : null;
            if (pt) fx.burstAt(pt.x, pt.y);
          }
          await sleeper.sleep(P.feedback_ms);
        }
      } else {
        await sleeper.sleep(Math.max(400, 600));
      }
      stage.classList.remove('play-stage--scan');
      stage.innerHTML = '';
      if (!isAssessment && B.star_basket && fbS && fbS.phase === 'train' && okS) {
        starCount += 1;
        if (countEl) countEl.textContent = faNum(starCount);
        fx.flyStar(stage, basketEl);
        window.setTimeout(() => fx.popCount(countEl), 560);
        if (starCount % 5 === 0) {
          fx.popBubble(bubble, faNum(starCount) + ' ستاره جمع شد!', 'ok', P.feedback_ms);
          await sleeper.sleep(P.feedback_ms);
        }
      }
      if (okS) streak += 1; else if (fbS && fbS.correct === false) streak = 0;
      const streakMsgS = streakLine(streak);
      if (canFeedbackS && streakMsgS) fx.pillShow(streakMsgS);
      if (machine.state === STATES.INTER_TRIAL_INTERVAL) {
        machine.to(practiceMode ? STATES.PRACTICE : STATES.READY, { after_items: doneCount });
      }
      continue;
    }

    if (item.type === 'corsi' && item.stim && Array.isArray(item.stim.seq) && typeof kind.corsiMarkup === 'function') {
      machine.to(STATES.FIXATION, { item: item.id, corsi: true });
      const ledgerK = createTouchLedger();
      ledgerK.start();
      let corsiAnswered = false;
      const stopTouchK = attachTouchEvidence(stage, ledgerK, () => machine.state, () => corsiAnswered);
      stage.classList.remove('play-stage--quiet');
      stage.classList.add('play-stage--corsi');
      await sleeper.sleep(250);
      stage.innerHTML = kind.corsiMarkup(item);
      machine.to(STATES.STIMULUS, { item: item.id, corsi: true });
      const shownAtK = performance.now();
      const stimK = item.stim;
      const seqK = stimK.seq.map((v) => Number(v)).filter((v) => Number.isInteger(v) && v >= 0);
      const flashMs = typeof stimK.flash_ms === 'number' && Number.isFinite(stimK.flash_ms)
        ? Math.min(1200, Math.max(350, Math.round(stimK.flash_ms))) : 620;
      const gapMs = typeof stimK.gap_ms === 'number' && Number.isFinite(stimK.gap_ms)
        ? Math.min(600, Math.max(120, Math.round(stimK.gap_ms))) : 240;
      for (const idx of seqK) {
        const tileEl = stage.querySelector('.play-corsi__tile[data-idx="' + idx + '"]');
        if (tileEl) tileEl.classList.add('play-corsi__tile--lit');
        await sleeper.sleep(flashMs);
        if (tileEl) tileEl.classList.remove('play-corsi__tile--lit');
        await sleeper.sleep(gapMs);
      }
      if (typeof kind.corsiBeginRecall === 'function') kind.corsiBeginRecall(stage, seqK.length);
      const clockK = createPausableClock();
      clockK.start();
      const stopFramesK = observeDisplayFrames();
      const winK = typeof stimK.window_ms === 'number' && Number.isFinite(stimK.window_ms)
        ? Math.min(60000, Math.max(6000, Math.round(stimK.window_ms))) : 16000;
      const resultK = await new Promise((resolve) => {
        const tiles = stage.querySelectorAll('.play-corsi__tile');
        const order = [];
        let firstAt = null;
        let tapCount = 0;
        let settled = false;
        trialHooks.pause = () => clockK.pause();
        trialHooks.resume = () => { if (!clockK.running) clockK.resume(); };
        const finishRecall = (timedOut) => {
          if (settled) return;
          settled = true;
          corsiAnswered = true;
          sleeper.cancel();
          trialHooks.pause = null;
          trialHooks.resume = null;
          tiles.forEach((b) => b.removeEventListener('pointerdown', onTile));
          stage.removeEventListener('keydown', onTile);
          resolve({ order: order.slice(), firstRt: firstAt !== null ? clockK.peek() : null, tapCount, timedOut, usedMs: clockK.peek() });
        };
        const onTile = (ev) => {
          const btn = ev.target.closest('.play-corsi__tile');
          if (!btn || btn.classList.contains('play-corsi__tile--picked')) return;
          ev.preventDefault();
          tapCount += 1;
          if (firstAt === null) firstAt = performance.now();
          btn.classList.add('play-corsi__tile--picked');
          order.push(Number(btn.dataset.idx));
          if (seqK.length > 0 && order.length >= seqK.length) finishRecall(false);
        };
        tiles.forEach((b) => b.addEventListener('pointerdown', onTile));
        stage.addEventListener('keydown', onTile);
        sleeper.sleep(winK).then(() => finishRecall(true));
      });
      const isiMeasuredK = measureIsi(shownAtK);
      markStimEnd();
      machine.to(STATES.INTER_TRIAL_INTERVAL, { item: item.id, corsi: true });
      stopTouchK();
      const framesK = stopFramesK();
      const recordK = {
        item_id: item.id,
        go: null,
        touched: resultK.order.length > 0,
        rt_ms: resultK.firstRt !== null && resultK.firstRt >= 0 ? resultK.firstRt : null,
        touch_count: resultK.tapCount,
        ...ledgerK.evidenceCounts(),
        presented_at: shownAtK,
        frame_drops: framesK.drops,
        max_frame_delta: framesK.maxDelta,
        window_ms: winK,
        isi_ms: isiMeasuredK,
        events: ledgerK.events(),
        corsi_order: resultK.order.slice()
      };
      trials.push(recordK);
      doneCount += 1;
      let fbK = null;
      try {
        fbK = await api.submit({
          item_id: item.id,
          response: {
            order: resultK.order,
            used_ms: resultK.usedMs,
            timed_out: resultK.timedOut,
            presented_at: Math.round(shownAtK),
            frame_drops: framesK.drops,
            max_frame_delta: framesK.maxDelta,
            touch_count: resultK.tapCount,
            ...ledgerK.evidenceCounts(),
            window_ms: winK
          },
          rt_ms: recordK.rt_ms,
          idem_key: sessionIdemKey()
        });
      } catch (err) {
        machine.to(STATES.INTERRUPTED, { reason: 'network', item: item.id });
        onNetworkFail();
        return;
      }
      const okK = fbK !== null && typeof fbK === 'object' && fbK.correct === true;
      if (okK && seqK.length > spanBest) spanBest = seqK.length;
      const canFeedbackK = !isAssessment && fbK && fbK.phase === 'train' && fbK.message && B.feedback_in_main;
      if (canFeedbackK) {
        fx.popBubble(bubble, fbK.message, okK ? 'ok' : 'calm', P.feedback_ms);
        if (!okK && fbK.answer_display != null && typeof kind.corsiRevealTruth === 'function') {
          kind.corsiRevealTruth(item, stage, String(fbK.answer_display));
          await sleeper.sleep(P.feedback_ms + 800);
        } else {
          if (okK && typeof kind.corsiResponsePoint === 'function') {
            const ptK = kind.corsiResponsePoint(stage);
            if (ptK) fx.burstAt(ptK.x, ptK.y);
          }
          await sleeper.sleep(P.feedback_ms);
        }
      } else {
        await sleeper.sleep(Math.max(400, 600));
      }
      stage.classList.remove('play-stage--corsi');
      stage.innerHTML = '';
      if (!isAssessment && B.star_basket && fbK && fbK.phase === 'train' && okK) {
        starCount += 1;
        if (countEl) countEl.textContent = faNum(starCount);
        fx.flyStar(stage, basketEl);
        window.setTimeout(() => fx.popCount(countEl), 560);
        if (starCount % 5 === 0) {
          fx.popBubble(bubble, faNum(starCount) + ' ستاره جمع شد!', 'ok', P.feedback_ms);
          await sleeper.sleep(P.feedback_ms);
        }
      }
      if (okK) streak += 1; else if (fbK && fbK.correct === false) streak = 0;
      const streakMsgK = streakLine(streak);
      if (canFeedbackK && streakMsgK) fx.pillShow(streakMsgK);
      if (machine.state === STATES.INTER_TRIAL_INTERVAL) {
        machine.to(practiceMode ? STATES.PRACTICE : STATES.READY, { after_items: doneCount });
      }
      continue;
    }

    if (item.type === 'schulte' && item.stim && Array.isArray(item.stim.grid) && Array.isArray(item.correct) &&
        item.correct.length > 0 && typeof kind.schulteMarkup === 'function') {
      machine.to(STATES.FIXATION, { item: item.id, schulte: true });
      const ledgerZ = createTouchLedger();
      ledgerZ.start();
      let schulteAnswered = false;
      const stopTouchZ = attachTouchEvidence(stage, ledgerZ, () => machine.state, () => schulteAnswered);
      stage.classList.remove('play-stage--quiet');
      stage.classList.add('play-stage--schulte');
      await sleeper.sleep(250);
      stage.innerHTML = kind.schulteMarkup(item);
      machine.to(STATES.STIMULUS, { item: item.id, schulte: true });
      const shownAtZ = performance.now();
      const clockZ = createPausableClock();
      clockZ.start();
      const stopFramesZ = observeDisplayFrames();
      const correctZ = item.correct.map((v) => Number(v)).filter((v) => Number.isInteger(v) && v >= 0);
      const winZ = typeof item.stim.window_ms === 'number' && Number.isFinite(item.stim.window_ms)
        ? Math.min(120000, Math.max(20000, Math.round(item.stim.window_ms))) : 90000;
      const resultZ = await new Promise((resolve) => {
        const cells = stage.querySelectorAll('.play-schulte__cell');
        const orderZ = [];
        let lockedCount = 0;
        let firstAt = null;
        let tapCount = 0;
        let errorCount = 0;
        let settled = false;
        let errTimer = 0;
        trialHooks.pause = () => clockZ.pause();
        trialHooks.resume = () => { if (!clockZ.running) clockZ.resume(); };
        const finishHunt = (timedOut) => {
          if (settled) return;
          settled = true;
          schulteAnswered = true;
          sleeper.cancel();
          trialHooks.pause = null;
          trialHooks.resume = null;
          cells.forEach((b) => b.removeEventListener('pointerdown', onCell));
          stage.removeEventListener('keydown', onCell);
          if (errTimer) { window.clearTimeout(errTimer); errTimer = 0; }
          resolve({
            order: orderZ.slice(),
            firstRt: firstAt !== null ? firstAt : null,
            tapCount,
            errorCount,
            timedOut,
            usedMs: clockZ.peek()
          });
        };
        const onCell = (ev) => {
          const btn = ev.target.closest('.play-schulte__cell');
          if (!btn || btn.classList.contains('play-schulte__cell--hit')) return;
          ev.preventDefault();
          tapCount += 1;
          if (firstAt === null) firstAt = clockZ.peek();
          const idx = Number(btn.dataset.idx);
          if (correctZ[lockedCount] === idx) {
            lockedCount += 1;
            btn.classList.add('play-schulte__cell--hit');
            orderZ.push(idx);
            if (lockedCount >= correctZ.length) finishHunt(false);
          } else {
            errorCount += 1;
            btn.classList.remove('play-schulte__cell--err');
            void btn.offsetWidth;
            btn.classList.add('play-schulte__cell--err');
            if (errTimer) window.clearTimeout(errTimer);
            errTimer = window.setTimeout(() => {
              errTimer = 0;
              btn.classList.remove('play-schulte__cell--err');
            }, 320);
          }
        };
        cells.forEach((b) => b.addEventListener('pointerdown', onCell));
        stage.addEventListener('keydown', onCell);
        sleeper.sleep(winZ).then(() => finishHunt(true));
      });
      const isiMeasuredZ = measureIsi(shownAtZ);
      markStimEnd();
      machine.to(STATES.INTER_TRIAL_INTERVAL, { item: item.id, schulte: true });
      stopTouchZ();
      const framesZ = stopFramesZ();
      const recordZ = {
        item_id: item.id,
        go: null,
        touched: resultZ.tapCount > 0,
        rt_ms: resultZ.firstRt !== null && resultZ.firstRt >= 0 ? resultZ.firstRt : null,
        touch_count: resultZ.tapCount,
        ...ledgerZ.evidenceCounts(),
        presented_at: shownAtZ,
        frame_drops: framesZ.drops,
        max_frame_delta: framesZ.maxDelta,
        window_ms: winZ,
        isi_ms: isiMeasuredZ,
        events: ledgerZ.events(),
        schulte_order: resultZ.order.slice(),
        schulte_errors: resultZ.errorCount
      };
      trials.push(recordZ);
      doneCount += 1;
      let fbZ = null;
      try {
        fbZ = await api.submit({
          item_id: item.id,
          response: {
            order: resultZ.order,
            error_count: resultZ.errorCount,
            used_ms: resultZ.usedMs,
            timed_out: resultZ.timedOut,
            presented_at: Math.round(shownAtZ),
            frame_drops: framesZ.drops,
            max_frame_delta: framesZ.maxDelta,
            touch_count: resultZ.tapCount,
            ...ledgerZ.evidenceCounts(),
            window_ms: winZ
          },
          rt_ms: recordZ.rt_ms,
          idem_key: sessionIdemKey()
        });
      } catch (err) {
        machine.to(STATES.INTERRUPTED, { reason: 'network', item: item.id });
        onNetworkFail();
        return;
      }
      const okZ = fbZ !== null && typeof fbZ === 'object' && fbZ.correct === true;
      if (okZ && correctZ.length > spanBest) spanBest = correctZ.length;
      const canFeedbackZ = !isAssessment && fbZ && fbZ.phase === 'train' && fbZ.message && B.feedback_in_main;
      if (canFeedbackZ) {
        fx.popBubble(bubble, fbZ.message, okZ ? 'ok' : 'calm', P.feedback_ms);
        if (!okZ && fbZ.answer_display != null && typeof kind.schulteRevealTruth === 'function') {
          kind.schulteRevealTruth(item, stage, String(fbZ.answer_display));
          await sleeper.sleep(P.feedback_ms + 800);
        } else {
          if (okZ && typeof kind.schulteResponsePoint === 'function') {
            const ptZ = kind.schulteResponsePoint(stage);
            if (ptZ) fx.burstAt(ptZ.x, ptZ.y);
          }
          await sleeper.sleep(P.feedback_ms);
        }
      } else {
        await sleeper.sleep(Math.max(400, 600));
      }
      stage.classList.remove('play-stage--schulte');
      stage.innerHTML = '';
      if (!isAssessment && B.star_basket && fbZ && fbZ.phase === 'train' && okZ) {
        starCount += 1;
        if (countEl) countEl.textContent = faNum(starCount);
        fx.flyStar(stage, basketEl);
        window.setTimeout(() => fx.popCount(countEl), 560);
        if (starCount % 5 === 0) {
          fx.popBubble(bubble, faNum(starCount) + ' ستاره جمع شد!', 'ok', P.feedback_ms);
          await sleeper.sleep(P.feedback_ms);
        }
      }
      if (okZ) streak += 1; else if (fbZ && fbZ.correct === false) streak = 0;
      const streakMsgZ = streakLine(streak);
      if (canFeedbackZ && streakMsgZ) fx.pillShow(streakMsgZ);
      if (machine.state === STATES.INTER_TRIAL_INTERVAL) {
        machine.to(practiceMode ? STATES.PRACTICE : STATES.READY, { after_items: doneCount });
      }
      continue;
    }

    if (item.type === 'simon' && item.stim && Array.isArray(item.stim.seq) && typeof kind.simonMarkup === 'function') {
      machine.to(STATES.FIXATION, { item: item.id, simon: true });
      const ledgerM = createTouchLedger();
      ledgerM.start();
      let simonAnswered = false;
      const stopTouchM = attachTouchEvidence(stage, ledgerM, () => machine.state, () => simonAnswered);
      stage.classList.remove('play-stage--quiet');
      stage.classList.add('play-stage--simon');
      await sleeper.sleep(250);
      stage.innerHTML = kind.simonMarkup(item);
      machine.to(STATES.STIMULUS, { item: item.id, simon: true });
      const shownAtM = performance.now();
      const stimM = item.stim;
      const seqM = stimM.seq.map((v) => Number(v)).filter((v) => Number.isInteger(v) && v >= 0);
      const flashMsM = typeof stimM.flash_ms === 'number' && Number.isFinite(stimM.flash_ms)
        ? Math.min(1200, Math.max(220, Math.round(stimM.flash_ms))) : 620;
      const gapMsM = typeof stimM.gap_ms === 'number' && Number.isFinite(stimM.gap_ms)
        ? Math.min(600, Math.max(90, Math.round(stimM.gap_ms))) : 240;
      for (const idx of seqM) {
        const padEl = stage.querySelector('.play-simon__pad[data-idx="' + idx + '"]');
        if (padEl) padEl.classList.add('play-simon__pad--lit');
        await sleeper.sleep(flashMsM);
        if (padEl) padEl.classList.remove('play-simon__pad--lit');
        await sleeper.sleep(gapMsM);
      }
      if (typeof kind.simonBeginRecall === 'function') kind.simonBeginRecall(stage, seqM.length);
      const clockM = createPausableClock();
      clockM.start();
      const stopFramesM = observeDisplayFrames();
      const winM = typeof stimM.window_ms === 'number' && Number.isFinite(stimM.window_ms)
        ? Math.min(60000, Math.max(6000, Math.round(stimM.window_ms))) : 16000;
      const resultM = await new Promise((resolve) => {
        const pads = stage.querySelectorAll('.play-simon__pad');
        const order = [];
        let firstAt = null;
        let tapCount = 0;
        let settled = false;
        trialHooks.pause = () => clockM.pause();
        trialHooks.resume = () => { if (!clockM.running) clockM.resume(); };
        const finishRecall = (timedOut) => {
          if (settled) return;
          settled = true;
          simonAnswered = true;
          sleeper.cancel();
          trialHooks.pause = null;
          trialHooks.resume = null;
          pads.forEach((b) => b.removeEventListener('pointerdown', onPad));
          stage.removeEventListener('keydown', onPad);
          resolve({ order: order.slice(), firstRt: firstAt !== null ? clockM.peek() : null, tapCount, timedOut, usedMs: clockM.peek() });
        };
        const onPad = (ev) => {
          const btn = ev.target.closest('.play-simon__pad');
          if (!btn || btn.classList.contains('play-simon__pad--picked')) return;
          ev.preventDefault();
          tapCount += 1;
          if (firstAt === null) firstAt = performance.now();
          btn.classList.add('play-simon__pad--picked');
          order.push(Number(btn.dataset.idx));
          if (seqM.length > 0 && order.length >= seqM.length) finishRecall(false);
        };
        pads.forEach((b) => b.addEventListener('pointerdown', onPad));
        stage.addEventListener('keydown', onPad);
        sleeper.sleep(winM).then(() => finishRecall(true));
      });
      const isiMeasuredM = measureIsi(shownAtM);
      markStimEnd();
      machine.to(STATES.INTER_TRIAL_INTERVAL, { item: item.id, simon: true });
      stopTouchM();
      const framesM = stopFramesM();
      const recordM = {
        item_id: item.id,
        go: null,
        touched: resultM.order.length > 0,
        rt_ms: resultM.firstRt !== null && resultM.firstRt >= 0 ? resultM.firstRt : null,
        touch_count: resultM.tapCount,
        ...ledgerM.evidenceCounts(),
        presented_at: shownAtM,
        frame_drops: framesM.drops,
        max_frame_delta: framesM.maxDelta,
        window_ms: winM,
        isi_ms: isiMeasuredM,
        events: ledgerM.events(),
        simon_order: resultM.order.slice()
      };
      trials.push(recordM);
      doneCount += 1;
      let fbM = null;
      try {
        fbM = await api.submit({
          item_id: item.id,
          response: {
            order: resultM.order,
            used_ms: resultM.usedMs,
            timed_out: resultM.timedOut,
            presented_at: Math.round(shownAtM),
            frame_drops: framesM.drops,
            max_frame_delta: framesM.maxDelta,
            touch_count: resultM.tapCount,
            ...ledgerM.evidenceCounts(),
            window_ms: winM
          },
          rt_ms: recordM.rt_ms,
          idem_key: sessionIdemKey()
        });
      } catch (err) {
        machine.to(STATES.INTERRUPTED, { reason: 'network', item: item.id });
        onNetworkFail();
        return;
      }
      const okM = fbM !== null && typeof fbM === 'object' && fbM.correct === true;
      if (okM && seqM.length > spanBest) spanBest = seqM.length;
      const canFeedbackM = !isAssessment && fbM && fbM.phase === 'train' && fbM.message && B.feedback_in_main;
      if (canFeedbackM) {
        fx.popBubble(bubble, fbM.message, okM ? 'ok' : 'calm', P.feedback_ms);
        if (!okM && fbM.answer_display != null && typeof kind.simonRevealTruth === 'function') {
          kind.simonRevealTruth(item, stage, String(fbM.answer_display));
          await sleeper.sleep(P.feedback_ms + 800);
        } else {
          if (okM && typeof kind.simonResponsePoint === 'function') {
            const ptM = kind.simonResponsePoint(stage);
            if (ptM) fx.burstAt(ptM.x, ptM.y);
          }
          await sleeper.sleep(P.feedback_ms);
        }
      } else {
        await sleeper.sleep(Math.max(400, 600));
      }
      stage.classList.remove('play-stage--simon');
      stage.innerHTML = '';
      if (!isAssessment && B.star_basket && fbM && fbM.phase === 'train' && okM) {
        starCount += 1;
        if (countEl) countEl.textContent = faNum(starCount);
        fx.flyStar(stage, basketEl);
        window.setTimeout(() => fx.popCount(countEl), 560);
        if (starCount % 5 === 0) {
          fx.popBubble(bubble, faNum(starCount) + ' ستاره جمع شد!', 'ok', P.feedback_ms);
          await sleeper.sleep(P.feedback_ms);
        }
      }
      if (okM) streak += 1; else if (fbM && fbM.correct === false) streak = 0;
      const streakMsgM = streakLine(streak);
      if (canFeedbackM && streakMsgM) fx.pillShow(streakMsgM);
      if (machine.state === STATES.INTER_TRIAL_INTERVAL) {
        machine.to(practiceMode ? STATES.PRACTICE : STATES.READY, { after_items: doneCount });
      }
      continue;
    }

    if (item.type === 'span' && item.stim && Array.isArray(item.stim.seq) && typeof kind.spanMarkup === 'function') {
      machine.to(STATES.FIXATION, { item: item.id, span: true });
      const ledgerD = createTouchLedger();
      ledgerD.start();
      let spanAnswered = false;
      const stopTouchD = attachTouchEvidence(stage, ledgerD, () => machine.state, () => spanAnswered);
      stage.classList.remove('play-stage--quiet');
      stage.classList.add('play-stage--span');
      await sleeper.sleep(250);
      stage.innerHTML = kind.spanMarkup(item);
      machine.to(STATES.STIMULUS, { item: item.id, span: true });
      const shownAtD = performance.now();
      const stimD = item.stim;
      const seqD = stimD.seq.map((v) => Number(v)).filter((v) => Number.isInteger(v) && v >= 0);
      const paceMs = typeof stimD.pace_ms === 'number' && Number.isFinite(stimD.pace_ms)
        ? Math.min(1400, Math.max(450, Math.round(stimD.pace_ms))) : 760;
      const gapMsD = typeof stimD.gap_ms === 'number' && Number.isFinite(stimD.gap_ms)
        ? Math.min(600, Math.max(150, Math.round(stimD.gap_ms))) : 340;
      for (const d of seqD) {
        const bubbleEl = stage.querySelector('.play-span__bubble');
        if (bubbleEl) {
          bubbleEl.textContent = faNum(d);
          bubbleEl.classList.add('play-span__bubble--show');
        }
        await sleeper.sleep(paceMs);
        if (bubbleEl) bubbleEl.classList.remove('play-span__bubble--show');
        await sleeper.sleep(gapMsD);
      }
      if (typeof kind.spanBeginInput === 'function') kind.spanBeginInput(stage, seqD.length);
      const clockD = createPausableClock();
      clockD.start();
      const stopFramesD = observeDisplayFrames();
      const winD = typeof stimD.window_ms === 'number' && Number.isFinite(stimD.window_ms)
        ? Math.min(60000, Math.max(8000, Math.round(stimD.window_ms))) : 24000;
      const resultD = await new Promise((resolve) => {
        const pad = stage.querySelector('.play-span__pad');
        const entryEl = stage.querySelector('.play-span__entry');
        const digits = [];
        let firstAt = null;
        let tapCount = 0;
        let settled = false;
        const renderEntry = () => {
          if (!entryEl) return;
          const slots = Math.max(seqD.length, digits.length);
          let html = '';
          for (let i = 0; i < slots; i++) {
            html += '<span class="play-span__slot' + (digits[i] !== undefined ? ' play-span__slot--filled' : '') + '">' +
              (digits[i] !== undefined ? faNum(digits[i]) : '') + '</span>';
          }
          entryEl.innerHTML = html;
        };
        trialHooks.pause = () => clockD.pause();
        trialHooks.resume = () => { if (!clockD.running) clockD.resume(); };
        const finishInput = (timedOut) => {
          if (settled) return;
          settled = true;
          spanAnswered = true;
          sleeper.cancel();
          trialHooks.pause = null;
          trialHooks.resume = null;
          if (pad) pad.removeEventListener('pointerdown', onPad);
          stage.removeEventListener('keydown', onPad);
          resolve({ digits: digits.slice(), firstRt: firstAt !== null ? clockD.peek() : null, tapCount, timedOut, usedMs: clockD.peek() });
        };
        const onPad = (ev) => {
          const key = ev.target.closest('[data-key]');
          if (!key) return;
          ev.preventDefault();
          tapCount += 1;
          if (firstAt === null) firstAt = performance.now();
          const k = key.getAttribute('data-key');
          if (k === 'back') { digits.pop(); renderEntry(); return; }
          if (k === 'go') { finishInput(false); return; }
          const d = Number(k);
          if (!Number.isInteger(d) || digits.length >= Math.max(seqD.length, 3) + 2) return;
          digits.push(d);
          renderEntry();
        };
        if (pad) pad.addEventListener('pointerdown', onPad);
        stage.addEventListener('keydown', onPad);
        renderEntry();
        sleeper.sleep(winD).then(() => finishInput(true));
      });
      const isiMeasuredD = measureIsi(shownAtD);
      markStimEnd();
      machine.to(STATES.INTER_TRIAL_INTERVAL, { item: item.id, span: true });
      stopTouchD();
      const framesD = stopFramesD();
      const recordD = {
        item_id: item.id,
        go: null,
        touched: resultD.digits.length > 0,
        rt_ms: resultD.firstRt !== null && resultD.firstRt >= 0 ? resultD.firstRt : null,
        touch_count: resultD.tapCount,
        ...ledgerD.evidenceCounts(),
        presented_at: shownAtD,
        frame_drops: framesD.drops,
        max_frame_delta: framesD.maxDelta,
        window_ms: winD,
        isi_ms: isiMeasuredD,
        events: ledgerD.events(),
        span_digits: resultD.digits.slice()
      };
      trials.push(recordD);
      doneCount += 1;
      let fbD = null;
      try {
        fbD = await api.submit({
          item_id: item.id,
          response: {
            digits: resultD.digits,
            used_ms: resultD.usedMs,
            timed_out: resultD.timedOut,
            presented_at: Math.round(shownAtD),
            frame_drops: framesD.drops,
            max_frame_delta: framesD.maxDelta,
            touch_count: resultD.tapCount,
            ...ledgerD.evidenceCounts(),
            window_ms: winD
          },
          rt_ms: recordD.rt_ms,
          idem_key: sessionIdemKey()
        });
      } catch (err) {
        machine.to(STATES.INTERRUPTED, { reason: 'network', item: item.id });
        onNetworkFail();
        return;
      }
      const okD = fbD !== null && typeof fbD === 'object' && fbD.correct === true;
      if (okD && seqD.length > spanBest) spanBest = seqD.length;
      const canFeedbackD = !isAssessment && fbD && fbD.phase === 'train' && fbD.message && B.feedback_in_main;
      if (canFeedbackD) {
        fx.popBubble(bubble, fbD.message, okD ? 'ok' : 'calm', P.feedback_ms);
        if (!okD && fbD.answer_display != null && typeof kind.spanRevealTruth === 'function') {
          kind.spanRevealTruth(item, stage, String(fbD.answer_display));
          await sleeper.sleep(P.feedback_ms + 800);
        } else {
          if (okD && typeof kind.spanResponsePoint === 'function') {
            const ptD = kind.spanResponsePoint(stage);
            if (ptD) fx.burstAt(ptD.x, ptD.y);
          }
          await sleeper.sleep(P.feedback_ms);
        }
      } else {
        await sleeper.sleep(Math.max(400, 600));
      }
      stage.classList.remove('play-stage--span');
      stage.innerHTML = '';
      if (!isAssessment && B.star_basket && fbD && fbD.phase === 'train' && okD) {
        starCount += 1;
        if (countEl) countEl.textContent = faNum(starCount);
        fx.flyStar(stage, basketEl);
        window.setTimeout(() => fx.popCount(countEl), 560);
        if (starCount % 5 === 0) {
          fx.popBubble(bubble, faNum(starCount) + ' ستاره جمع شد!', 'ok', P.feedback_ms);
          await sleeper.sleep(P.feedback_ms);
        }
      }
      if (okD) streak += 1; else if (fbD && fbD.correct === false) streak = 0;
      const streakMsgD = streakLine(streak);
      if (canFeedbackD && streakMsgD) fx.pillShow(streakMsgD);
      if (machine.state === STATES.INTER_TRIAL_INTERVAL) {
        machine.to(practiceMode ? STATES.PRACTICE : STATES.READY, { after_items: doneCount });
      }
      continue;
    }

    if ((item.type === 'stroop' || item.type === 'flanker' || item.type === 'nback') &&
        (typeof kind.markupFor?.[item.type] === 'function' || (Array.isArray(item.options) && item.options.length > 0))) {
      machine.to(STATES.FIXATION, { item: item.id, timedchoice: true });
      const ledgerT = createTouchLedger();
      ledgerT.start();
      let answeredT = false;
      const stopTouchT = attachTouchEvidence(stage, ledgerT, () => machine.state, () => answeredT);
      stage.classList.remove('play-stage--quiet');
      stage.classList.add('play-stage--' + item.type);
      const nbackTc = item.type === 'nback';
      const fixationTc = nbackTc ? Math.min(1500, Math.max(120, Math.round(P.fixation_ms))) : 250;
      const isiMinTc = Math.min(6000, Math.max(200, Math.round(P.isi_min_ms)));
      const isiMaxTc = Math.min(6000, Math.max(isiMinTc, Math.round(P.isi_max_ms)));
      const isiJitterTc = nbackTc ? rand(isiMinTc, isiMaxTc) : 0;
      await sleeper.sleep(fixationTc);
      stage.innerHTML = typeof kind.markupFor?.[item.type] === 'function'
        ? kind.markupFor[item.type](item)
        : (item.prompt ? '<p class="play-line">' + esc(item.prompt) + '</p>' : '') +
          '<div class="play-options">' +
          item.options.map((o, i) => '<button type="button" class="play-option" data-option="' + i + '">' + esc(o.label ?? o) + '</button>').join('') +
          '</div>';
      machine.to(STATES.STIMULUS, { item: item.id, timedchoice: true });
      const shownAtTc = performance.now();
      const clockT = createPausableClock();
      clockT.start();
      const stopFramesT = observeDisplayFrames();
      const stimTc = item.stim && typeof item.stim === 'object' ? item.stim : {};
      const winMs = P.response_window_ms !== null && P.response_window_ms !== undefined ? Math.min(8000, Math.max(800, Math.round(P.response_window_ms))) : (typeof stimTc.window_ms === 'number' && Number.isFinite(stimTc.window_ms) ? Math.min(8000, Math.max(800, Math.round(stimTc.window_ms))) : 3000); // اهرم L۴ ن‌پشت: پنجرهٔ مرحله‌ای سرور (۱۲۰۰..۸۰۰۰) اگر در snapshot باشد بر پنجرهٔ بانک مقدم است.
      const pickTc = await new Promise((resolve) => {
        const buttons = stage.querySelectorAll('.play-option');
        let settled = false;
        trialHooks.pause = () => clockT.pause();
        trialHooks.resume = () => { if (!clockT.running) clockT.resume(); };
        const finishWindow = (val) => {
          if (settled) return;
          settled = true;
          answeredT = val && val.option !== null ? true : answeredT;
          sleeper.cancel();
          trialHooks.pause = null;
          trialHooks.resume = null;
          buttons.forEach((b) => b.removeEventListener('pointerdown', onTap));
          stage.removeEventListener('keydown', onTap);
          resolve(val);
        };
        const onTap = (ev) => {
          const btn = ev.target.closest('.play-option');
          if (!btn) return;
          ev.preventDefault();
          const rt = clockT.peek();
          finishWindow({ option: Number(btn.dataset.option), at: performance.now(), rt });
        };
        buttons.forEach((b) => b.addEventListener('pointerdown', onTap));
        stage.addEventListener('keydown', onTap);
        sleeper.sleep(winMs).then(() => finishWindow({ option: null, at: null, rt: null }));
      });
      const timedOutTc = pickTc.option === null;
      const isiMeasuredTc = measureIsi(shownAtTc);
      markStimEnd();
      machine.to(STATES.INTER_TRIAL_INTERVAL, { item: item.id, timedchoice: true });
      stopTouchT();
      const framesTc = stopFramesT();
      const recordTc = {
        item_id: item.id,
        go: null,
        touched: !timedOutTc,
        rt_ms: !timedOutTc && pickTc.rt !== null && pickTc.rt >= 0 ? pickTc.rt : null,
        touch_count: pickTc.option !== null ? 1 : 0,
        ...ledgerT.evidenceCounts(),
        presented_at: shownAtTc,
        frame_drops: framesTc.drops,
        max_frame_delta: framesTc.maxDelta,
        window_ms: winMs,
        isi_ms: isiMeasuredTc,
        events: ledgerT.events(),
        choice_response: { option: pickTc.option, timed_out: timedOutTc }
      };
      trials.push(recordTc);
      doneCount += 1;
      let fbT = null;
      try {
        fbT = await api.submit({
          item_id: item.id,
          response: {
            option: pickTc.option,
            timed_out: timedOutTc,
            presented_at: Math.round(shownAtTc),
            frame_drops: framesTc.drops,
            max_frame_delta: framesTc.maxDelta,
            touch_count: recordTc.touch_count,
            ...ledgerT.evidenceCounts(),
            window_ms: winMs
          },
          rt_ms: recordTc.rt_ms,
          idem_key: sessionIdemKey()
        });
      } catch (err) {
        machine.to(STATES.INTERRUPTED, { reason: 'network', item: item.id });
        onNetworkFail();
        return;
      }
      const okT = fbT !== null && typeof fbT === 'object' && fbT.correct === true;
      const canFeedbackT = !isAssessment && fbT && fbT.phase === 'train' && fbT.message && B.feedback_in_main;
      if (canFeedbackT) {
        fx.popBubble(bubble, fbT.message, okT ? 'ok' : 'calm', P.feedback_ms);
        if (!okT && fbT.answer_display != null && typeof kind.revealFor?.[item.type] === 'function') {
          kind.revealFor[item.type](item, stage, fbT.answer_display);
          await sleeper.sleep(P.feedback_ms + 600);
        } else {
          if (okT && typeof kind.pointFor?.[item.type] === 'function') {
            const ptT = kind.pointFor[item.type](stage);
            if (ptT) fx.burstAt(ptT.x, ptT.y);
          }
          await sleeper.sleep(P.feedback_ms);
        }
      } else {
        await sleeper.sleep(Math.max(400, 600));
      }
      stage.classList.remove('play-stage--' + item.type);
      stage.innerHTML = '';
      if (nbackTc && isiJitterTc > 0) await sleeper.sleep(isiJitterTc);
      if (!isAssessment && B.star_basket && fbT && fbT.phase === 'train' && okT) {
        starCount += 1;
        if (countEl) countEl.textContent = faNum(starCount);
        fx.flyStar(stage, basketEl);
        window.setTimeout(() => fx.popCount(countEl), 560);
        if (starCount % 5 === 0) {
          fx.popBubble(bubble, faNum(starCount) + ' ستاره جمع شد!', 'ok', P.feedback_ms);
          await sleeper.sleep(P.feedback_ms);
        }
      }
      if (okT) streak += 1; else if (fbT && fbT.correct === false) streak = 0;
      const streakMsgT = streakLine(streak);
      if (canFeedbackT && streakMsgT) fx.pillShow(streakMsgT);
      if (machine.state === STATES.INTER_TRIAL_INTERVAL) {
        machine.to(practiceMode ? STATES.PRACTICE : STATES.READY, { after_items: doneCount });
      }
      continue;
    }


    if (item.type === 'choice' && item.stim && Array.isArray(item.stim.herd)) {
      machine.to(STATES.FIXATION, { item: item.id, herd: true });
      const ledgerH = createTouchLedger();
      ledgerH.start();
      let answeredH = false;
      const stopTouchH = attachTouchEvidence(stage, ledgerH, () => machine.state, () => answeredH);
      stage.classList.remove('play-stage--quiet');
      stage.innerHTML = typeof kind.markupFor?.numcompare === 'function'
        ? kind.markupFor.numcompare(item)
        : herdMarkup(item);
      const stopFramesH = observeDisplayFrames();
      machine.to(STATES.STIMULUS, { item: item.id, herd: true });
      const shownAtH = performance.now();
      const clockH = createPausableClock();
      clockH.start();
      trialHooks.pause = () => clockH.pause();
      trialHooks.resume = () => { if (!clockH.running) clockH.resume(); };
      const winH = Math.min(60000, Math.max(5000, P.response_window_extended_ms));
      const pickH = await new Promise((resolve) => {
        const buttons = stage.querySelectorAll('.play-option');
        const onTapH = (ev) => {
          const btn = ev.target.closest('.play-option');
          if (!btn) return;
          buttons.forEach((b) => b.removeEventListener('pointerdown', onTapH));
          stage.removeEventListener('keydown', onTapH);
          answeredH = true;
          const rt = clockH.peek();
          clockH.pause();
          resolve({ option: Number(btn.dataset.option), at: performance.now(), rt, timedOut: false });
        };
        buttons.forEach((b) => b.addEventListener('pointerdown', onTapH));
        stage.addEventListener('keydown', onTapH);
        sleeper.sleep(winH).then(() => resolve({ option: null, at: null, rt: null, timedOut: true }));
      });
      const timedOutH = pickH.timedOut === true;
      const isiMeasuredH = measureIsi(shownAtH);
      markStimEnd();
      sleeper.cancel();
      trialHooks.pause = null;
      trialHooks.resume = null;
      machine.to(STATES.INTER_TRIAL_INTERVAL, { item: item.id, herd: true });
      stopTouchH();
      const framesH = stopFramesH();
      stage.innerHTML = '';
      const recordHerd = {
        item_id: item.id,
        go: null,
        touched: !timedOutH,
        rt_ms: timedOutH ? null : (pickH.rt !== null && pickH.rt >= 0 ? pickH.rt : null),
        touch_count: timedOutH ? 0 : 1,
        ...ledgerH.evidenceCounts(),
        presented_at: shownAtH,
        frame_drops: framesH.drops,
        max_frame_delta: framesH.maxDelta,
        window_ms: winH,
        isi_ms: isiMeasuredH,
        events: ledgerH.events(),
        choice_response: { option: pickH.option, timed_out: timedOutH }
      };
      trials.push(recordHerd);
      doneCount += 1;
      let fbH = null;
      try {
        fbH = await api.submit({
          item_id: item.id,
          response: {
            option: pickH.option,
            timed_out: timedOutH,
            presented_at: Math.round(shownAtH),
            frame_drops: framesH.drops,
            max_frame_delta: framesH.maxDelta,
            touch_count: recordHerd.touch_count,
            ...ledgerH.evidenceCounts(),
            window_ms: winH
          },
          rt_ms: recordHerd.rt_ms,
          idem_key: sessionIdemKey()
        });
      } catch (err) {
        machine.to(STATES.INTERRUPTED, { reason: 'network', item: item.id });
        onNetworkFail();
        return;
      }
      const okH = fbH !== null && typeof fbH === 'object' && fbH.correct === true;
      const canFeedbackH = !isAssessment && fbH && fbH.phase === 'train' && fbH.message && B.feedback_in_main;
      if (canFeedbackH) {
        fx.popBubble(bubble, fbH.message, okH ? 'ok' : 'calm', P.feedback_ms);
        if (!okH && fbH.answer_display != null && typeof kind.revealFor?.numcompare === 'function') {
          kind.revealFor.numcompare(item, stage, fbH.answer_display);
          await sleeper.sleep(P.feedback_ms + 600);
        } else {
          if (okH && typeof kind.pointFor?.numcompare === 'function') {
            const ptH = kind.pointFor.numcompare(stage);
            if (ptH) fx.burstAt(ptH.x, ptH.y);
          }
          await sleeper.sleep(P.feedback_ms);
        }
      } else {
        await sleeper.sleep(Math.max(400, 600));
      }
      stage.innerHTML = '';
      if (!isAssessment && B.star_basket && fbH && fbH.phase === 'train' && okH) {
        starCount += 1;
        if (countEl) countEl.textContent = faNum(starCount);
        fx.flyStar(stage, basketEl);
        window.setTimeout(() => fx.popCount(countEl), 560);
        if (starCount % 5 === 0) {
          fx.popBubble(bubble, faNum(starCount) + ' ستاره جمع شد!', 'ok', P.feedback_ms);
          await sleeper.sleep(P.feedback_ms);
        }
      }
      if (okH) streak += 1; else if (fbH && fbH.correct === false) streak = 0;
      const streakMsgH = streakLine(streak);
      if (canFeedbackH && streakMsgH) fx.pillShow(streakMsgH);
      if (machine.state === STATES.INTER_TRIAL_INTERVAL) {
        machine.to(practiceMode ? STATES.PRACTICE : STATES.READY, { after_items: doneCount });
      }
      continue;
    }

    if (item.type === 'choice' && Array.isArray(item.options) && item.options.length > 0) {
      machine.to(STATES.FIXATION, { item: item.id, choice: true });
      const ledgerC = createTouchLedger();
      ledgerC.start();
      let answeredC = false;
      const stopTouchC = attachTouchEvidence(stage, ledgerC, () => machine.state, () => answeredC);
      stage.classList.remove('play-stage--quiet');
      stage.innerHTML = (item.prompt ? '<p class="play-line">' + esc(item.prompt) + '</p>' : '') +
        '<div class="play-options">' +
        item.options.map((o, i) => '<button type="button" class="play-option" data-option="' + i + '">' + esc(o.label) + '</button>').join('') +
        '</div>';
      const stopFramesC = observeDisplayFrames();
      machine.to(STATES.STIMULUS, { item: item.id, choice: true });
      const pickStart = performance.now();
      const clockC = createPausableClock();
      clockC.start();
      trialHooks.pause = () => clockC.pause();
      trialHooks.resume = () => { if (!clockC.running) clockC.resume(); };
      const winC = Math.min(60000, Math.max(5000, P.response_window_extended_ms));
      const pickAt = await new Promise((resolve) => {
        const buttons = stage.querySelectorAll('.play-option');
        const onTap = (ev) => {
          const btn = ev.target.closest('.play-option');
          if (!btn) return;
          buttons.forEach((b) => b.removeEventListener('pointerdown', onTap));
          stage.removeEventListener('keydown', onTap);
          answeredC = true;
          const rt = clockC.peek();
          clockC.pause();
          resolve({ option: Number(btn.dataset.option), at: performance.now(), rt, timedOut: false });
        };
        buttons.forEach((b) => b.addEventListener('pointerdown', onTap));
        stage.addEventListener('keydown', onTap);
        sleeper.sleep(winC).then(() => resolve({ option: null, at: null, rt: null, timedOut: true }));
      });
      const timedOutC = pickAt.timedOut === true;
      const isiMeasuredC = measureIsi(pickStart);
      markStimEnd();
      sleeper.cancel();
      trialHooks.pause = null;
      trialHooks.resume = null;
      machine.to(STATES.INTER_TRIAL_INTERVAL, { item: item.id, choice: true });
      stopTouchC();
      const framesC = stopFramesC();
      stage.innerHTML = '';
      const recordChoice = {
        item_id: item.id,
        go: null,
        touched: !timedOutC,
        rt_ms: timedOutC ? null : (pickAt.rt !== null && pickAt.rt >= 0 ? pickAt.rt : null),
        touch_count: timedOutC ? 0 : 1,
        ...ledgerC.evidenceCounts(),
        presented_at: pickStart,
        frame_drops: framesC.drops,
        max_frame_delta: framesC.maxDelta,
        window_ms: winC,
        isi_ms: isiMeasuredC,
        events: ledgerC.events(),
        choice_response: { option: pickAt.option, timed_out: timedOutC }
      };
      trials.push(recordChoice);
      doneCount += 1;
      let fbC = null;
      try {
        fbC = await api.submit({
          item_id: item.id,
          response: {
            option: pickAt.option,
            timed_out: timedOutC,
            presented_at: Math.round(pickStart),
            frame_drops: framesC.drops,
            max_frame_delta: framesC.maxDelta,
            touch_count: recordChoice.touch_count,
            ...ledgerC.evidenceCounts(),
            window_ms: winC
          },
          rt_ms: recordChoice.rt_ms,
          idem_key: sessionIdemKey()
        });
      } catch (err) {
        machine.to(STATES.INTERRUPTED, { reason: 'network', item: item.id });
        onNetworkFail();
        return;
      }
      const canFeedbackC = !isAssessment && fbC && fbC.phase === 'train' && fbC.message && B.feedback_in_main;
      if (canFeedbackC) {
        fx.popBubble(bubble, fbC.message, fbC.correct === true ? 'ok' : 'calm', P.feedback_ms);
        await sleeper.sleep(P.feedback_ms);
      } else {
        await sleeper.sleep(Math.max(400, 600));
      }
      if (machine.state === STATES.INTER_TRIAL_INTERVAL) {
        machine.to(practiceMode ? STATES.PRACTICE : STATES.READY, { after_items: doneCount });
      }
      continue;
    }

    if (item.type !== 'touch_report') {
      machine.to(STATES.COMPLETED, { reason: 'unsupported_kind', item: item.id });
      break;
    }

    const record = await runTrial({
      stage, machine, item, kind, protocol, sleeper, rand,
      hooks: trialHooks
    });
    trials.push(record);
    doneCount += 1;
    markStimEnd();

    let fb = null;
    try {
      fb = await api.submit({
        item_id: item.id,
        response: {
          touched: record.touched,
          touch_count: record.touch_count,
          premature_count: record.premature_count,
          multiple_count: record.multiple_count,
          out_of_surface_count: record.out_of_surface_count,
          presented_at: record.presented_at,
          frame_drops: record.frame_drops,
          window_ms: record.window_ms
        },
        rt_ms: record.rt_ms,
        idem_key: sessionIdemKey()
      });
    } catch (err) {
      machine.to(STATES.INTERRUPTED, { reason: 'network', item: item.id });
      onNetworkFail();
      return;
    }

    const canFeedback = !isAssessment && fb && fb.phase === 'train' && fb.message && B.feedback_in_main;
    const trialOk = fb !== null && typeof fb === 'object' && fb.correct === true;
    if (fb && typeof fb === 'object' && typeof fb.correct === 'boolean') {
      scoredTotal += 1;
      if (trialOk) scoredCorrect += 1;
    }
    if (canFeedback) {
      fx.popBubble(bubble, fb.message, trialOk ? 'ok' : 'calm', P.feedback_ms);
      if (trialOk) fx.burstCenter(stage);
      await sleeper.sleep(P.feedback_ms);
    } else {
      await sleeper.sleep(record.isi_ms);
    }

    if (!isAssessment && B.star_basket && fb && fb.phase === 'train' && fb.correct === true) {
      starCount += 1;
      if (countEl) countEl.textContent = faNum(starCount);
      fx.flyStar(stage, basketEl);
      window.setTimeout(() => fx.popCount(countEl), 560);
      if (starCount % 5 === 0) {
        fx.popBubble(bubble, faNum(starCount) + ' ستاره جمع شد!', 'ok', P.feedback_ms);
        await sleeper.sleep(P.feedback_ms);
      }
    }

    if (trialOk) streak += 1; else if (fb && fb.correct === false) streak = 0;
    const streakMsg = streakLine(streak);
    if (canFeedback && streakMsg) fx.pillShow(streakMsg);

    if (machine.state === STATES.INTER_TRIAL_INTERVAL) {
      machine.to(practiceMode ? STATES.PRACTICE : STATES.READY, { after_items: doneCount });
    }
  }

  machine.to(STATES.COMPLETED);
  const summary = summarizeSession(trials);
  stage.className = 'play-stage';
  stage.classList.add('play-stage--end');
  stage.classList.remove('play-stage--main');
  stage.innerHTML = isAssessment
    ? card('تمام شد. ممنون از توجهت!', 'فردا هم یک جلسهٔ تازه داری.')
    : (stageMeta && typeof stageMeta.title_fa === 'string'
        ? card('مرحلهٔ «' + esc(stageMeta.title_fa) + '» تمام شد. آفرین!', 'فردا یک مأموریت تازه در راه است.')
        : card('مأموریت امروز تمام شد. خسته نباشی!', 'فردا هم یک مأموریت تازه داری.')) +
      (B.star_basket && starCount > 0
        ? '<p class="play-muted">' + faNum(starCount) + ' ستاره در سبد تو جمع شد.</p>' : '');
  if (!isAssessment) decorateScene(stage, 'end', { svg: kindHero(kindOf(root)) });
  if (!isAssessment && typeof kind.debriefMarkup === 'function') {
    const touchedRts = trials.filter((x) => x.touched === true && Number.isFinite(x.rt_ms)).map((x) => x.rt_ms);
    const debriefHtml = kind.debriefMarkup({
      scored_total: scoredTotal,
      scored_correct: scoredCorrect,
      median_rt: medianOf(touchedRts),
      span_best: spanBest
    }, practiceRetries);
    if (debriefHtml) {
      const debriefEl = document.createElement('div');
      debriefEl.innerHTML = debriefHtml;
      stage.appendChild(debriefEl.firstElementChild);
    }
  }
  fx.revealStage(stage);
  if (!isAssessment && starCount > 0) fx.burstCenter(stage, 10);
  const finishBtn = document.createElement('button');
  finishBtn.type = 'button';
  finishBtn.className = 'play-btn';
  finishBtn.textContent = isAssessment ? 'اتمام جلسه' : 'اتمام مأموریت';
  finishBtn.addEventListener('click', async () => {
    finishBtn.disabled = true;
    try {
      await api.finish({ session_evidence: { pause_count: pauseTracker.count, pause_total_ms: Math.round(pauseTracker.total_ms) } });
      location.reload();
    } catch (err) {
      onNetworkFail();
    }
  });
  stage.appendChild(finishBtn);
  return { summary, starCount, machine };
}


function tapToContinue(stage) {
  return new Promise((resolve) => {
    const done = () => {
      stage.removeEventListener('pointerdown', onTap);
      stage.removeEventListener('keydown', onKey);
      resolve();
    };
    const onTap = () => done();
    const onKey = (ev) => {
      if (!isActivateKey(ev)) return;
      ev.preventDefault();
      done();
    };
    stage.addEventListener('pointerdown', onTap);
    stage.addEventListener('keydown', onKey);
  });
}

function bigButtonContinue(stage) {
  return new Promise((resolve) => {
    const btn = stage.querySelector('.play-btn--intro');
    if (!btn) { resolve(); return; }
    const onGo = () => {
      btn.removeEventListener('click', onGo);
      resolve();
    };
    btn.addEventListener('click', onGo);
  });
}

function streakLine() {
  return null;
}

function setProgress(bar, done, total) {
  if (!bar || !total) return;
  const pct = Math.max(0, Math.min(100, Math.round((done / total) * 100)));
  bar.style.width = pct + '%';
}
