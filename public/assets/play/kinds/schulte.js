import * as fx from '../fx.js';
import { sceneMarkup, kindHero } from '../scene.js';

const DEFAULT_PROMPT = 'همهٔ خانه‌ها از اول پیدا هستند؛ ستارهٔ ۱ را پیدا کن و به ترتیب عدد پیش برو.';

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

function colsOf(stim) {
  return Number.isInteger(stim.cols) && stim.cols > 0 && stim.cols <= 10 ? stim.cols : 5;
}

function rowsOf(stim) {
  return Number.isInteger(stim.rows) && stim.rows > 0 && stim.rows <= 10 ? stim.rows : 3;
}

function cellNum(cell, fallback) {
  return cell && typeof cell === 'object' && Number.isInteger(cell.n) && cell.n >= 1 ? cell.n : fallback;
}

function cellHtml(cell, idx) {
  const n = cellNum(cell, idx + 1);
  const warm = cell && cell.c === 'warm';
  const cool = cell && cell.c === 'cool';
  const tone = warm ? ' play-schulte__cell--warm' : (cool ? ' play-schulte__cell--cool' : '');
  const name = warm ? 'ستارهٔ کهربایی ' + faNum(n) : (cool ? 'ستارهٔ نیلی ' + faNum(n) : 'خانهٔ ' + faNum(n));
  return '<button type="button" class="play-schulte__cell' + tone + '" data-idx="' + idx + '" aria-label="' + esc(name) + '">' +
    '<span class="play-schulte__num">' + faNum(n) + '</span></button>';
}

function legendHtml(stim) {
  const hasTone = Array.isArray(stim.grid) && stim.grid.some((cell) => cell && typeof cell === 'object' && (cell.c === 'warm' || cell.c === 'cool'));
  if (stim.mode !== 'gorbov' || !hasTone) return '';
  return '<div class="play-schulte__legend">' +
    '<span class="play-schulte__legend-item"><span class="play-schulte__dot play-schulte__dot--warm"></span>کهربایی: از ۱ به بالا</span>' +
    '<span class="play-schulte__legend-item"><span class="play-schulte__dot play-schulte__dot--cool"></span>نیلی: از بزرگ به کوچک</span>' +
    '</div>';
}

function gridHtml(stim) {
  const cols = colsOf(stim);
  const rows = rowsOf(stim);
  const cells = Array.isArray(stim.grid) ? stim.grid : [];
  let html = '<div class="play-schulte__grid" style="--schulte-cols:' + cols + '" aria-label="آسمان ' + faNum(rows * cols) + ' خانه‌ای">';
  for (let i = 0; i < rows * cols; i++) {
    html += cellHtml(cells[i], i);
  }
  return html + '</div>';
}

export function schulteMarkup(item) {
  const stim = stimOf(item);
  const prompt = item.prompt && String(item.prompt).trim() !== '' ? esc(item.prompt) : DEFAULT_PROMPT;
  return '<div class="play-schulte">' +
    '<p class="play-schulte__prompt">' + prompt + '</p>' +
    '<p class="play-schulte__status" aria-live="polite">آرام و با دقت پیش برو؛ عجله‌ای نیست.</p>' +
    legendHtml(stim) +
    gridHtml(stim) +
    '</div>';
}

export function schulteRevealTruth(item, stage, answerDisplay) {
  if (typeof answerDisplay !== 'string' || answerDisplay.trim() === '') return null;
  const plain = answerDisplay.replace(/[۰-۹]/g, (d) => String(FA_DIGITS.indexOf(d))).replace(/،/g, ',');
  const idxs = plain.split(',').map((v) => Number(v.trim())).filter((v) => Number.isInteger(v) && v >= 0);
  const status = stage && stage.querySelector ? stage.querySelector('.play-schulte__status') : null;
  if (status) status.textContent = 'ترتیب درست این بود:';
  const cells = stage && stage.querySelectorAll ? stage.querySelectorAll('.play-schulte__cell') : null;
  if (!cells || cells.length === 0) return null;
  idxs.forEach((i, order) => {
    const el = stage.querySelector('.play-schulte__cell[data-idx="' + i + '"]');
    if (el && el.classList) {
      el.classList.add('play-schulte__cell--truth');
      el.setAttribute('data-truth-order', String(order + 1));
    }
  });
  return cells[0];
}

export function schulteResponsePoint(stage) {
  if (!stage || !stage.querySelector) return null;
  const el = stage.querySelector('.play-schulte__grid');
  if (!el || !el.getBoundingClientRect) return null;
  const r = el.getBoundingClientRect();
  if (!r.width) return null;
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
}

export function stimSvg(stim) {
  const s = stim && typeof stim === 'object' ? stim : {};
  const gorbov = s.mode === 'gorbov';
  const sample = Array.isArray(s.grid) && s.grid.length > 0
    ? s.grid.slice(0, 6)
    : (gorbov
      ? [{ n: 1, c: 'warm' }, { n: 4, c: 'cool' }, { n: 2, c: 'warm' }, { n: 3, c: 'cool' }, { n: 3, c: 'warm' }, { n: 2, c: 'cool' }]
      : [{ n: 1 }, { n: 2 }, { n: 3 }, { n: 4 }, { n: 5 }, { n: 6 }]);
  let html = '<div class="play-schulte play-schulte--sample"><div class="play-schulte__grid" style="--schulte-cols:3">';
  for (let i = 0; i < sample.length; i++) {
    const cell = sample[i] && typeof sample[i] === 'object' ? sample[i] : {};
    const lit = i === 0 ? ' play-schulte__cell--lit' : '';
    const warm = cell.c === 'warm' ? ' play-schulte__cell--warm' : '';
    const cool = cell.c === 'cool' ? ' play-schulte__cell--cool' : '';
    html += '<button type="button" class="play-schulte__cell' + warm + cool + lit + '" data-idx="' + i + '" tabindex="-1">' +
      '<span class="play-schulte__num">' + faNum(cellNum(cell, i + 1)) + '</span></button>';
  }
  return html + '</div>' + (gorbov ? legendHtml(s) : '') + '</div>';
}

export function previewSteps(hint) {
  const h = hint && hint.schulte && typeof hint.schulte === 'object' ? hint.schulte : {};
  const rule = typeof h.label === 'string' && h.label.trim() !== '' ? h.label.trim() : DEFAULT_PROMPT;
  const s = h.stim && typeof h.stim === 'object' ? h.stim : {};
  const gorbov = s.mode === 'gorbov';
  return [
    { svg: stimSvg(s), line: rule },
    { svg: stimSvg(s), line: gorbov
      ? 'اول کهرباییِ ۱ را لمس کن، بعد نیلیِ بزرگ‌ترین؛ یکی‌درمیان پیش برو.'
      : 'شمارهٔ ۱ را بین ستاره‌ها پیدا کن و لمسش کن.' },
    { svg: stimSvg(s), line: gorbov
      ? 'ترتیب ادامه دارد: کهرباییِ بعدی، نیلیِ بعدی — تا آخرین خانه.'
      : 'بعد خانه‌های بعدی را به ترتیب عدد لمس کن — بدون عجله تا آخرین خانه.' }
  ];
}

export const intro = {
  name: 'آسمان پرستاره',
  rule: (hint) => {
    const h = hint && hint.schulte && typeof hint.schulte.label === 'string' ? hint.schulte.label.trim() : '';
    return h !== '' ? h : DEFAULT_PROMPT;
  }
};

const SCHULTE_PRACTICE = {
  step1: 'خانه‌های روشن را به ترتیب لمس کن: اول ۱، بعد ۲.',
  step2: 'نوبت توست! خانه‌های ۱ و ۲ و ۳ را به ترتیب لمس کن.',
  success: 'آفرین! ستاره‌شناس ماهری.',
  retry: 'دوباره نگاه کن؛ اول خانهٔ ۱، بعد خانهٔ ۲.',
  retry3: 'اول ۱، بعد ۲، بعد ۳ — خانه‌ها جایشان نمی‌روند.',
  retryWait: 'هر وقت آماده بودی لمس کن؛ عجله‌ای نیست.',
  practiceDone: 'تمرین تمام شد! حالا آسمان واقعی پرستاره باز می‌شود.'
};

const PRACTICE_WINDOW_MS = 20000;

function practiceGridHtml() {
  return gridHtml({ cols: 3, rows: 2, grid: [{ n: 1 }, { n: 2 }, { n: 3 }, { n: 4 }, { n: 5 }, { n: 6 }] });
}

function decoratePractice(stage) {
  if (!stage) return;
  stage.insertAdjacentHTML('afterbegin', sceneMarkup('teach', { svg: kindHero('schulte') }));
  fx.sceneAmbient(stage);
}

function tapSequenceWithin(stage, wantIdxs, ms, sleeper) {
  return new Promise((resolve) => {
    const cells = Array.from(stage.querySelectorAll('.play-schulte__cell'));
    const picked = [];
    let done = false;
    const finish = (ok) => {
      if (done) return;
      done = true;
      cells.forEach((b) => { b.removeEventListener('pointerdown', onTap); b.removeEventListener('keydown', onKey); });
      sleeper.cancel();
      resolve(ok === true);
    };
    const onTap = (ev) => {
      const btn = ev.target.closest('.play-schulte__cell');
      if (!btn || btn.classList.contains('play-schulte__cell--picked')) return;
      ev.preventDefault();
      btn.classList.add('play-schulte__cell--picked');
      picked.push(Number(btn.dataset.idx));
      if (picked.length >= wantIdxs.length) {
        finish(wantIdxs.every((w, i) => picked[i] === w));
      }
    };
    const onKey = (ev) => {
      if ((ev.key !== 'Enter' && ev.key !== ' ' && ev.key !== 'Spacebar') || ev.repeat) return;
      onTap(ev);
    };
    cells.forEach((b) => { b.addEventListener('pointerdown', onTap); b.addEventListener('keydown', onKey); });
    sleeper.sleep(ms).then(() => finish(false));
  });
}

function practiceCardHtml(badge, line) {
  return (badge ? '<span class="play-step-badge">' + esc(badge) + '</span>' : '') +
    '<div class="play-schulte play-schulte--sample">' +
      '<p class="play-schulte__status">' + esc(line) + '</p>' +
      practiceGridHtml() +
    '</div>';
}

function markTruth(stage, idxs) {
  idxs.forEach((idx, order) => {
    const el = stage.querySelector('.play-schulte__cell[data-idx="' + idx + '"]');
    if (el) {
      el.classList.add('play-schulte__cell--truth');
      el.setAttribute('data-truth-order', String(order + 1));
    }
  });
}

function resetPicks(stage) {
  if (!stage || !stage.querySelectorAll) return;
  stage.querySelectorAll('.play-schulte__cell--picked').forEach((el) => el.classList.remove('play-schulte__cell--picked'));
}

export async function practiceInteractive(ctx) {
  const { stage, sleeper } = ctx || {};
  if (!stage || !sleeper) return { applied: false, retries: 0 };
  let retries = 0;

  {
    let misses = 0;
    for (;;) {
      stage.className = 'play-stage';
      stage.classList.add('play-stage--teach');
      stage.innerHTML = practiceCardHtml('قدم ۱ از ۲', SCHULTE_PRACTICE.step1);
      decoratePractice(stage);
      fx.revealStage(stage);
      const ta = stage.querySelector('.play-schulte__cell[data-idx="0"]');
      const tb = stage.querySelector('.play-schulte__cell[data-idx="1"]');
      if (ta) ta.classList.add('play-schulte__cell--lit');
      if (tb) tb.classList.add('play-schulte__cell--lit');
      const ok = await tapSequenceWithin(stage, [0, 1], PRACTICE_WINDOW_MS, sleeper);
      if (ok) {
        const status = stage.querySelector('.play-schulte__status');
        if (status) status.textContent = SCHULTE_PRACTICE.success;
        if (ta) ta.classList.remove('play-schulte__cell--lit');
        if (tb) tb.classList.remove('play-schulte__cell--lit');
        if (ta) ta.classList.add('play-schulte__cell--hit');
        if (tb) tb.classList.add('play-schulte__cell--hit');
        const el = stage.querySelector('.play-schulte__grid');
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
      const status = stage.querySelector('.play-schulte__status');
      if (status) status.textContent = misses >= 2 ? SCHULTE_PRACTICE.retryWait : SCHULTE_PRACTICE.retry;
      if (misses >= 2) markTruth(stage, [0, 1]);
      await sleeper.sleep(1600);
    }
  }

  {
    let misses = 0;
    for (;;) {
      stage.className = 'play-stage';
      stage.classList.add('play-stage--teach');
      stage.innerHTML = practiceCardHtml('قدم ۲ از ۲', SCHULTE_PRACTICE.step2);
      decoratePractice(stage);
      fx.revealStage(stage);
      const ok = await tapSequenceWithin(stage, [0, 1, 2], PRACTICE_WINDOW_MS, sleeper);
      if (ok) {
        const done = stage.querySelector('.play-schulte__status');
        if (done) done.textContent = SCHULTE_PRACTICE.success;
        const el = stage.querySelector('.play-schulte__grid');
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
      const again = stage.querySelector('.play-schulte__status');
      if (again) again.textContent = misses >= 2 ? SCHULTE_PRACTICE.retryWait : SCHULTE_PRACTICE.retry3;
      if (misses >= 2) markTruth(stage, [0, 1, 2]);
      await sleeper.sleep(1600);
    }
  }

  stage.className = 'play-stage';
  stage.classList.add('play-stage--teach');
  stage.innerHTML = '<p class="play-line">' + esc(SCHULTE_PRACTICE.practiceDone) + '</p>';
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
    '<p class="play-debrief__line">دقت امروزت در آسمان پرستاره: ٪' + esc(faNum(pct)) + '</p>';
  if (Number.isFinite(s.span_best) && s.span_best > 0) {
    html += '<p class="play-debrief__line">بزرگ‌ترین آسمانی که کامل کردی: ' + esc(faNum(s.span_best)) + ' خانه</p>';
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
