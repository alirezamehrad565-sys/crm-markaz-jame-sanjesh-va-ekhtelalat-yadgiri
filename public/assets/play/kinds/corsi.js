const INK = '#153E50';

import * as fx from '../fx.js';
import { sceneMarkup, kindHero } from '../scene.js';
import * as sdc from './sdcorsi.js';

// پوستهٔ SD فقط با ?pres=sd فعال می‌شود؛ بدون آن رفتار دقیقاً native است.
const USE_SD = (() => {
  try {
    return new URLSearchParams(location.search).get('pres') === 'sd';
  } catch (_) {
    return false;
  }
})();

const DEFAULT_PROMPT = 'صدف‌ها یکی‌یکی روشن می‌شوند؛ همان ترتیب را لمس کن.';

function esc(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

const FA_DIGITS = '۰۱۲۳۴۵۶۷۸۹';
function faNum(n) {
  return String(n).replace(/[0-9]/g, (d) => FA_DIGITS[Number(d)]);
}

function stimOf(item) {
  return item && item.stim && typeof item.stim === 'object' ? item.stim : {};
}

export function seqOf(item) {
  const stim = stimOf(item);
  if (!Array.isArray(stim.seq)) return [];
  return stim.seq.map((v) => Number(v)).filter((v) => Number.isInteger(v) && v >= 0);
}

function shellSvg(idx) {
  return '<svg viewBox="0 0 100 100" aria-hidden="true">' +
    '<path class="play-corsi__shell-body" d="M50 88 C28 88 12 72 12 52 C12 34 24 20 42 14 L46 12 C48 11 52 11 54 12 L58 14 C76 20 88 34 88 52 C88 72 72 88 50 88 Z"/>' +
    '<g class="play-corsi__shell-ribs" fill="none" stroke="' + INK + '" stroke-width="2.5" stroke-linecap="round">' +
      '<path d="M50 84 L50 18"/>' +
      '<path d="M38 82 C34 62 32 42 38 20"/>' +
      '<path d="M62 82 C66 62 68 42 62 20"/>' +
      '<path d="M26 74 C24 56 26 38 34 22"/>' +
      '<path d="M74 74 C76 56 74 38 66 22"/>' +
    '</g>' +
    '<circle class="play-corsi__pearl" cx="50" cy="66" r="7"/>' +
    '</svg>';
}

function gridHtml() {
  let html = '<div class="play-corsi__grid" aria-label="' + faNum(9) + ' صدف خلیج">';
  for (let i = 0; i < 9; i++) {
    html += '<button type="button" class="play-corsi__tile" data-idx="' + i + '" aria-label="صدف ' + faNum(i + 1) + '">' +
      shellSvg(i) + '</button>';
  }
  return html + '</div>';
}

function nativeMarkup(item) {
  const stim = stimOf(item);
  const prompt = item.prompt && String(item.prompt).trim() !== '' ? esc(item.prompt) : DEFAULT_PROMPT;
  const spanLen = Array.isArray(stim.seq) ? stim.seq.length : 0;
  return '<div class="play-corsi">' +
    '<p class="play-corsi__prompt">' + prompt + '</p>' +
    '<p class="play-corsi__status" aria-live="polite">با دقت نگاه کن...</p>' +
    gridHtml() +
    '</div>';
}

export function corsiMarkup(item) {
  const native = nativeMarkup(item);
  return USE_SD ? sdc.corsiMarkup(item, native) : native;
}

export function corsiBeginRecall(stage, spanLen) {
  if (USE_SD && sdc.corsiBeginRecall(stage, spanLen) === true) return;
  if (!stage) return;
  const status = stage.querySelector('.play-corsi__status');
  if (status) status.textContent = 'نوبت توست! ' + faNum(spanLen) + ' صدف را به همان ترتیب لمس کن.';
  const grid = stage.querySelector('.play-corsi__grid');
  if (grid) grid.classList.add('play-corsi__grid--recall');
}

export function corsiRevealTruth(item, stage, answerDisplay) {
  if (USE_SD) sdc.corsiClear(stage);
  if (typeof answerDisplay !== 'string' || answerDisplay.trim() === '') return null;
  const idxs = answerDisplay.split(',').map((v) => Number(v.trim())).filter((v) => Number.isInteger(v) && v >= 0);
  const status = stage && stage.querySelector ? stage.querySelector('.play-corsi__status') : null;
  if (status) status.textContent = 'ترتیب درست این بود:';
  const tiles = stage && stage.querySelectorAll ? stage.querySelectorAll('.play-corsi__tile') : null;
  if (!tiles || tiles.length === 0) return null;
  idxs.forEach((i, order) => {
    const el = stage.querySelector('.play-corsi__tile[data-idx="' + i + '"]');
    if (el && el.classList) {
      el.classList.add('play-corsi__tile--truth');
      el.setAttribute('data-truth-order', String(order + 1));
    }
  });
  return tiles[0];
}

export function corsiResponsePoint(stage) {
  if (!stage || !stage.querySelector) return null;
  const el = stage.querySelector('.play-corsi__grid');
  if (!el || !el.getBoundingClientRect) return null;
  const r = el.getBoundingClientRect();
  if (!r.width) return null;
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
}

export function stimSvg(stim) {
  const s = stim && typeof stim === 'object' ? stim : {};
  const a = Number.isInteger(s.a) && s.a >= 0 && s.a <= 8 ? s.a : 1;
  const b = Number.isInteger(s.b) && s.b >= 0 && s.b <= 8 ? s.b : 5;
  return '<div class="play-corsi play-corsi--sample"><div class="play-corsi__grid">' +
    '<button type="button" class="play-corsi__tile play-corsi__tile--lit" data-idx="' + a + '">' + shellSvg(a) + '</button>' +
    '<button type="button" class="play-corsi__tile" data-idx="' + (a === 0 ? 1 : 0) + '">' + shellSvg(0) + '</button>' +
    '<button type="button" class="play-corsi__tile" data-idx="' + (a === 8 ? 7 : 8) + '">' + shellSvg(0) + '</button>' +
    '<button type="button" class="play-corsi__tile" data-idx="3">' + shellSvg(0) + '</button>' +
    '<button type="button" class="play-corsi__tile play-corsi__tile--lit" data-idx="' + b + '">' + shellSvg(0) + '</button>' +
    '<button type="button" class="play-corsi__tile" data-idx="5">' + shellSvg(0) + '</button>' +
    '<button type="button" class="play-corsi__tile" data-idx="6">' + shellSvg(0) + '</button>' +
    '<button type="button" class="play-corsi__tile" data-idx="7">' + shellSvg(0) + '</button>' +
    '<button type="button" class="play-corsi__tile" data-idx="8">' + shellSvg(0) + '</button>' +
    '</div></div>';
}


export function previewSteps(hint) {
  const h = hint && hint.corsi && typeof hint.corsi === 'object' ? hint.corsi : {};
  const rule = typeof h.label === 'string' && h.label.trim() !== '' ? h.label.trim() : DEFAULT_PROMPT;
  const s = h.stim && typeof h.stim === 'object' ? h.stim : {};
  const a = Number.isInteger(s.a) && s.a >= 0 && s.a <= 8 ? s.a : 1;
  const b = Number.isInteger(s.b) && s.b >= 0 && s.b <= 8 ? s.b : 5;
  return [
    { svg: stimSvg({ a, b }), line: rule },
    { svg: stimSvg({ a, b }), line: 'صدف‌ها یکی‌یکی روشن می‌شوند؛ جای هر کدام را در ذهنت نگه دار.' },
    { svg: stimSvg({ a, b }), line: 'بعد از چشمک، همان ترتیب را لمس کن — اول روشن‌شدن اول، بعد دومی.' }
  ];
}


export const intro = {
  name: 'صدف‌های جادویی',
  rule: (hint) => {
    const h = hint && hint.corsi && typeof hint.corsi.label === 'string' ? hint.corsi.label.trim() : '';
    return h !== '' ? h : 'صدف‌ها یکی‌یکی روشن می‌شوند؛ همان ترتیب را لمس کن.';
  }
};

const CORSI_PRACTICE = {
  step1: 'دو صدف روشن شدند؛ حالا تو همین دو تا را لمس کن.',
  step2: 'حالا دنباله یکی‌یکی چشمک می‌زند؛ به ترتیب لمسش کن.',
  success: 'آفرین! حافظهٔ خلیج داری.',
  retry: 'دوباره نگاه کن؛ اول صدفِ اول، بعد صدفِ دوم.',
  retryWait: 'هر وقت آماده بودی لمس کن؛ عجله‌ای نیست.',
  practiceDone: 'تمرین تمام شد! حالا خلیج واقعی صدف‌ها باز می‌شود.'
};

const PRACTICE_WINDOW_MS = 20000;

function decoratePractice(stage) {
  if (!stage) return;
  stage.insertAdjacentHTML('afterbegin', sceneMarkup('teach', { svg: kindHero('corsi') }));
  fx.sceneAmbient(stage);
}

function tapTwoWithin(stage, wantA, wantB, ms, sleeper) {
  return new Promise((resolve) => {
    const tiles = Array.from(stage.querySelectorAll('.play-corsi__tile'));
    const picked = [];
    let done = false;
    const finish = (ok) => {
      if (done) return;
      done = true;
      tiles.forEach((b) => { b.removeEventListener('pointerdown', onTap); b.removeEventListener('keydown', onKey); });
      sleeper.cancel();
      resolve(ok === true);
    };
    const onTap = (ev) => {
      const btn = ev.target.closest('.play-corsi__tile');
      if (!btn || btn.classList.contains('play-corsi__tile--picked')) return;
      ev.preventDefault();
      btn.classList.add('play-corsi__tile--picked');
      picked.push(Number(btn.dataset.idx));
      if (picked.length >= 2) {
        finish(picked[0] === wantA && picked[1] === wantB);
      }
    };
    const onKey = (ev) => {
      if ((ev.key !== 'Enter' && ev.key !== ' ' && ev.key !== 'Spacebar') || ev.repeat) return;
      onTap(ev);
    };
    tiles.forEach((b) => { b.addEventListener('pointerdown', onTap); b.addEventListener('keydown', onKey); });
    sleeper.sleep(ms).then(() => finish(false));
  });
}

function practiceCardHtml(badge, line) {
  return (badge ? '<span class="play-step-badge">' + esc(badge) + '</span>' : '') +
    '<div class="play-corsi play-corsi--sample">' +
      '<p class="play-corsi__status">' + esc(line) + '</p>' +
      gridHtml() +
    '</div>';
}

async function flashTwo(stage, a, b, sleeper) {
  for (const idx of [a, b]) {
    const tileEl = stage.querySelector('.play-corsi__tile[data-idx="' + idx + '"]');
    if (tileEl) tileEl.classList.add('play-corsi__tile--lit');
    await sleeper.sleep(620);
    if (tileEl) tileEl.classList.remove('play-corsi__tile--lit');
    await sleeper.sleep(240);
  }
}

function resetPicks(stage) {
  if (!stage || !stage.querySelectorAll) return;
  stage.querySelectorAll('.play-corsi__tile--picked').forEach((el) => el.classList.remove('play-corsi__tile--picked'));
}

export async function practiceInteractive(ctx) {
  const { stage, sleeper, hint } = ctx || {};
  if (!stage || !sleeper) return { applied: false, retries: 0 };
  const h = hint && hint.corsi && typeof hint.corsi === 'object' ? hint.corsi : {};
  const s = h.stim && typeof h.stim === 'object' ? h.stim : {};
  const a = Number.isInteger(s.a) && s.a >= 0 && s.a <= 8 ? s.a : 1;
  const b = Number.isInteger(s.b) && s.b >= 0 && s.b <= 8 ? s.b : 5;
  let retries = 0;

  {
    let misses = 0;
    for (;;) {
      stage.className = 'play-stage';
      stage.classList.add('play-stage--teach');
      stage.innerHTML = practiceCardHtml('قدم ۱ از ۲', CORSI_PRACTICE.step1);
      decoratePractice(stage);
      fx.revealStage(stage);
      const ta = stage.querySelector('.play-corsi__tile[data-idx="' + a + '"]');
      const tb = stage.querySelector('.play-corsi__tile[data-idx="' + b + '"]');
      if (ta) ta.classList.add('play-corsi__tile--lit');
      if (tb) tb.classList.add('play-corsi__tile--lit');
      const ok = await tapTwoWithin(stage, a, b, PRACTICE_WINDOW_MS, sleeper);
      if (ok) {
        const status = stage.querySelector('.play-corsi__status');
        if (status) status.textContent = CORSI_PRACTICE.success;
        if (ta) ta.classList.remove('play-corsi__tile--lit');
        if (tb) tb.classList.remove('play-corsi__tile--lit');
        if (ta) ta.classList.add('play-corsi__tile--picked');
        if (tb) tb.classList.add('play-corsi__tile--picked');
        const el = stage.querySelector('.play-corsi__grid');
        if (el) {
          const r = el.getBoundingClientRect();
          if (r.width) fx.burstAt(r.left + r.width / 2, r.top + r.height / 2);
        }
        await sleeper.sleep(1200);
        break;
      }
      retries += 1;
      misses += 1;
      resetPicks(stage);
      const status = stage.querySelector('.play-corsi__status');
      if (status) status.textContent = misses >= 2 ? CORSI_PRACTICE.retryWait : CORSI_PRACTICE.retry;
      if (misses >= 2) {
        if (ta) { ta.classList.add('play-corsi__tile--truth'); ta.setAttribute('data-truth-order', '1'); }
        if (tb) { tb.classList.add('play-corsi__tile--truth'); tb.setAttribute('data-truth-order', '2'); }
      }
      await sleeper.sleep(1600);
    }
  }

  {
    let misses = 0;
    for (;;) {
      stage.className = 'play-stage';
      stage.classList.add('play-stage--teach');
      stage.innerHTML = practiceCardHtml('قدم ۲ از ۲', CORSI_PRACTICE.step2);
      decoratePractice(stage);
      fx.revealStage(stage);
      await flashTwo(stage, a, b, sleeper);
      const status = stage.querySelector('.play-corsi__status');
      if (status) status.textContent = 'نوبت توست! دو صدف را به همان ترتیب لمس کن.';
      const ok = await tapTwoWithin(stage, a, b, PRACTICE_WINDOW_MS, sleeper);
      if (ok) {
        const done = stage.querySelector('.play-corsi__status');
        if (done) done.textContent = CORSI_PRACTICE.success;
        const el = stage.querySelector('.play-corsi__grid');
        if (el) {
          const r = el.getBoundingClientRect();
          if (r.width) fx.burstAt(r.left + r.width / 2, r.top + r.height / 2);
        }
        await sleeper.sleep(1200);
        break;
      }
      retries += 1;
      misses += 1;
      resetPicks(stage);
      const again = stage.querySelector('.play-corsi__status');
      if (again) again.textContent = misses >= 2 ? CORSI_PRACTICE.retryWait : CORSI_PRACTICE.retry;
      if (misses >= 2) {
        const ta = stage.querySelector('.play-corsi__tile[data-idx="' + a + '"]');
        const tb = stage.querySelector('.play-corsi__tile[data-idx="' + b + '"]');
        if (ta) { ta.classList.add('play-corsi__tile--truth'); ta.setAttribute('data-truth-order', '1'); }
        if (tb) { tb.classList.add('play-corsi__tile--truth'); tb.setAttribute('data-truth-order', '2'); }
      }
      await sleeper.sleep(1600);
    }
  }

  stage.className = 'play-stage';
  stage.classList.add('play-stage--teach');
  stage.innerHTML = '<p class="play-line">' + esc(CORSI_PRACTICE.practiceDone) + '</p>';
  decoratePractice(stage);
  fx.revealStage(stage);
  await sleeper.sleep(1600);
  stage.className = 'play-stage';
  stage.innerHTML = '';
  return { applied: true, retries, go_retries: 0, nogo_retries: 0 };
}

export function debriefMarkup(summary, extra) {
  const s = summary && typeof summary === 'object' ? summary : {};
  const total = s.scored_total ?? 0;
  const correct = s.scored_correct ?? 0;
  if (!Number.isFinite(total) || total <= 0) return '';
  const pct = Math.round((correct / total) * 100);
  let html = '<div class="play-debrief">' +
    '<p class="play-debrief__line">دقت امروزت در خلیج صدف‌ها: ٪' + esc(faNum(pct)) + '</p>';
  if (Number.isFinite(s.span_best) && s.span_best > 0) {
    html += '<p class="play-debrief__line">بلندترین دنبالهٔ کامل امروزت: ' + esc(faNum(s.span_best)) + ' صدف</p>';
  }
  if (Number.isFinite(s.median_rt) && s.median_rt > 0) {
    html += '<p class="play-debrief__muted">میانهٔ زمان نخستین لمس‌هایت: ' +
      esc(faNum(Math.round(s.median_rt / 100) / 10)) + ' ثانیه</p>';
  }
  const retries = extra && Number.isFinite(extra.retries) ? extra.retries
    : (extra && Number.isFinite(extra.go_retries) && Number.isFinite(extra.nogo_retries)
      ? extra.go_retries + extra.nogo_retries : 0);
  if (retries > 0) {
    html += '<p class="play-debrief__muted">' + esc(faNum(retries)) + ' بار در تمرین از نو شروع کردی — و حالا آماده‌ای.</p>';
  }
  return html + '</div>';
}
