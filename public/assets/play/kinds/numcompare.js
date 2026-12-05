const FA_DIGITS = '۰۱۲۳۴۵۶۷۸۹';

function faNum(n) {
  return String(n).replace(/[0-9]/g, (d) => FA_DIGITS[Number(d)]);
}

const INK = '#153E50';
const AMBER = '#E4AA46';
const VIEW_W = 100;
const VIEW_H = 70;
const DEFAULT_PROMPT = 'کدام گله بزرگ‌تر است؟';
const HERD_NAMES = ['گلهٔ اول', 'گلهٔ دوم'];
const FALLBACK_LINE = 'این کارت گله ندارد.';

import * as fx from '../fx.js';
import { sceneMarkup, kindHero } from '../scene.js';

function esc(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function numPt(p) {
  let x = null;
  let y = null;
  if (Array.isArray(p) && typeof p[0] === 'number' && Number.isFinite(p[0]) && typeof p[1] === 'number' && Number.isFinite(p[1])) {
    x = p[0];
    y = p[1];
  } else if (p && typeof p === 'object' && typeof p.x === 'number' && Number.isFinite(p.x) && typeof p.y === 'number' && Number.isFinite(p.y)) {
    x = p.x;
    y = p.y;
  }
  if (x === null || y === null) return null;
  return [clamp(x, 0, VIEW_W), clamp(y, 0, VIEW_H)];
}

function herdOf(item, i) {
  const stim = item && typeof item.stim === 'object' && item.stim ? item.stim : {};
  const raw = Array.isArray(stim.herd) ? stim.herd[i] : null;
  if (!raw || typeof raw !== 'object') return null;
  const pts = (Array.isArray(raw.pts) ? raw.pts : []).map(numPt).filter(Boolean).slice(0, 64);
  if (pts.length === 0) return null;
  const dot = typeof raw.dot_mm === 'number' && Number.isFinite(raw.dot_mm) && raw.dot_mm >= 2 && raw.dot_mm <= 40
    ? raw.dot_mm
    : 10;
  return { pts, dot };
}

function herdCircles(herd) {
  const r = herd.dot / 2;
  return herd.pts.map((p) =>
    '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="' + r + '" fill="' + AMBER + '" stroke="' + INK + '" stroke-width="1.5"/>'
  ).join('');
}

function cardHtml(i, herd) {
  return '<button type="button" class="play-option play-herd__card" data-option="' + i + '" aria-label="' + esc(HERD_NAMES[i]) + '">' +
    '<svg class="play-herd__svg" viewBox="0 0 ' + VIEW_W + ' ' + VIEW_H + '" role="img" aria-hidden="true">' + herdCircles(herd) + '</svg>' +
    '<span class="play-herd__name">' + esc(HERD_NAMES[i]) + '</span>' +
    '</button>';
}

export function numcompareMarkup(item, helpers) {
  void helpers;
  const h0 = herdOf(item, 0);
  const h1 = herdOf(item, 1);
  if (!h0 || !h1) return '<p class="play-muted">' + FALLBACK_LINE + '</p>';
  const prompt = item && typeof item.prompt === 'string' && item.prompt.trim() !== '' ? esc(item.prompt.trim()) : '';
  return '<div class="play-numcompare">' +
    (prompt !== '' ? '<p class="play-numcompare__prompt">' + prompt + '</p>' : '') +
    '<div class="play-numcompare__herds" dir="ltr">' +
      cardHtml(0, h0) +
      cardHtml(1, h1) +
    '</div>' +
    '</div>';
}

export function numcompareRevealTruth(item, stage, answerDisplay) {
  void item;
  if (typeof answerDisplay !== 'string' || answerDisplay.trim() === '') return null;
  if (!stage || !stage.querySelectorAll) return null;
  const cards = stage.querySelectorAll('.play-herd__card');
  if (!cards || cards.length === 0) return null;
  const want = answerDisplay.trim();
  for (const card of cards) {
    const name = card.querySelector ? card.querySelector('.play-herd__name') : null;
    if (name && name.textContent && name.textContent.trim() === want && card.classList) {
      card.classList.add('play-herd__card--truth');
      return card;
    }
  }
  return null;
}

export function numcompareResponsePoint(stage) {
  if (!stage || !stage.querySelector) return null;
  const picked = stage.querySelector('.play-herd__card--truth, .play-option--picked, .play-herd__card');
  if (!picked || !picked.getBoundingClientRect) return null;
  const r = picked.getBoundingClientRect();
  if (!r.width) return null;
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
}

export function stimSvg() {
  const left = [[10, 14], [20, 26], [30, 14], [16, 34]];
  const right = [[58, 12], [68, 24], [78, 12], [88, 24], [98, 12], [63, 34], [73, 34], [83, 34], [93, 34]];
  const dot = (p) => '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="4.5" fill="' + AMBER + '" stroke="' + INK + '" stroke-width="1.4"/>';
  return '<svg class="play-svg" viewBox="0 0 120 44" role="img" aria-hidden="true">' +
    left.map(dot).join('') + right.map(dot).join('') +
    '</svg>';
}

function samplePts(count, dot) {
  const margin = dot / 2 + 1;
  const sx = dot + 7;
  const sy = (dot + 6) * 0.9;
  const pts = [];
  for (let j = 0; pts.length < count; j++) {
    const y = margin + j * sy;
    if (y > VIEW_H - margin) return pts;
    const off = (j % 2) * (sx / 2);
    for (let i = 0; i < 40 && pts.length < count; i++) {
      const x = margin + i * sx + off;
      if (x > VIEW_W - margin) break;
      pts.push([Math.round(x * 10) / 10, Math.round(y * 10) / 10]);
    }
  }
  return pts;
}

const SAMPLE_EASY_A = { pts: [[16, 16], [42, 12], [30, 40], [58, 38]], dot: 16 };
const SAMPLE_EASY_B = { pts: samplePts(12, 9), dot: 9 };
const SAMPLE_NEAR_A = { pts: samplePts(8, 12), dot: 12 };
const SAMPLE_NEAR_B = { pts: samplePts(11, 12), dot: 12 };

function sampleCard(herd, truth) {
  return '<div class="play-herd__card' + (truth ? ' play-herd__card--truth' : '') + '">' +
    '<svg class="play-herd__svg" viewBox="0 0 ' + VIEW_W + ' ' + VIEW_H + '" role="img" aria-hidden="true">' + herdCircles(herd) + '</svg>' +
    '</div>';
}

function sampleRow(a, b, truthIdx) {
  return '<div class="play-numcompare play-numcompare--sample" dir="ltr">' +
    sampleCard(a, truthIdx === 0) +
    sampleCard(b, truthIdx === 1) +
    '</div>';
}

export function previewSteps(hint) {
  void hint;
  return [
    { svg: sampleRow(SAMPLE_EASY_A, SAMPLE_EASY_B), line: 'دو گله را می‌بینی؛ هر گله چند نقطه دارد.' },
    { svg: sampleRow(SAMPLE_EASY_A, SAMPLE_EASY_B), line: 'شمارش نکن؛ فقط نگاه کن و گلهٔ بزرگ‌تر را لمس کن.' },
    { svg: sampleRow(SAMPLE_NEAR_A, SAMPLE_NEAR_B, 1), line: 'گاهی گله‌ها نزدیک هم‌اند؛ با حوصله نگاه کنی، درست می‌زنی.' }
  ];
}

export const intro = {
  name: 'مقایسهٔ گله‌ها',
  rule: (hint) => {
    if (hint && typeof hint === 'object') {
      for (const key of ['choice', 'numcompare']) {
        const h = hint[key];
        if (h && typeof h.label === 'string' && h.label.trim() !== '') return h.label.trim();
      }
    }
    return 'دو گله را ببین؛ گلهٔ بزرگ‌تر را لمس کن.';
  }
};

const PRACTICE_WINDOW_MS = 15000;

const PRACTICE_SMALL_6 = [[16, 14], [40, 12], [64, 16], [28, 42], [52, 44], [76, 40]];
const PRACTICE_NEAR_9 = [[15, 14], [38, 10], [61, 15], [84, 12], [26, 36], [49, 32], [74, 40], [37, 56], [58, 54]];
const PRACTICE_NEAR_12 = [[12, 12], [34, 10], [58, 12], [82, 14], [22, 30], [46, 28], [70, 32], [90, 30], [14, 50], [38, 48], [62, 50], [86, 48]];

const PRACTICE_STEPS = [
  {
    badge: 'قدم ۱ از ۲',
    truth: 0,
    line: 'گله‌ها خیلی فرق دارند؛ گلهٔ بزرگ‌تر را لمس کن.',
    herds: [
      { count: 18, dot_mm: 9, pts: samplePts(18, 9) },
      { count: 6, dot_mm: 15, pts: PRACTICE_SMALL_6 }
    ]
  },
  {
    badge: 'قدم ۲ از ۲',
    truth: 1,
    line: 'حالا نزدیک‌ترند؛ همان قاعده — گلهٔ بزرگ‌تر را لمس کن.',
    herds: [
      { count: 9, dot_mm: 14, pts: PRACTICE_NEAR_9 },
      { count: 12, dot_mm: 10, pts: PRACTICE_NEAR_12 }
    ]
  }
];

const PRACTICE_TEXT = {
  success: 'آفرین! گلهٔ بزرگ‌تر را گرفتی.',
  retry: 'دوباره نگاه کن؛ شمارش نکن، فقط نگاه کن.',
  retryWait: 'هر وقت آماده بودی لمس کن؛ گله‌ها نمی‌روند.',
  practiceDone: 'تمرین تمام شد! حالا گله‌های واقعی می‌آیند.'
};

function decoratePractice(stage) {
  if (!stage) return;
  stage.insertAdjacentHTML('afterbegin', sceneMarkup('teach', { svg: kindHero('numcompare') }));
  fx.sceneAmbient(stage);
}

function tapCardWithin(stage, ms, sleeper) {
  return new Promise((resolve) => {
    const cards = Array.from(stage.querySelectorAll('.play-herd__card'));
    let done = false;
    const finish = (idx) => {
      if (done) return;
      done = true;
      cards.forEach((c) => { c.removeEventListener('pointerdown', onTap); c.removeEventListener('keydown', onKey); });
      sleeper.cancel();
      resolve(idx === null || idx === undefined ? null : idx);
    };
    const onTap = (ev) => {
      const card = ev.target.closest('.play-herd__card');
      if (!card) return;
      ev.preventDefault();
      finish(Number(card.dataset.option));
    };
    const onKey = (ev) => {
      if ((ev.key !== 'Enter' && ev.key !== ' ' && ev.key !== 'Spacebar') || ev.repeat) return;
      onTap(ev);
    };
    cards.forEach((c) => { c.addEventListener('pointerdown', onTap); c.addEventListener('keydown', onKey); });
    sleeper.sleep(ms).then(() => finish(null));
  });
}

function practiceCardHtml(badge, fakeItem, line) {
  return (badge ? '<span class="play-step-badge">' + esc(badge) + '</span>' : '') +
    numcompareMarkup(fakeItem) +
    '<p class="play-line">' + esc(line) + '</p>';
}

export async function practiceInteractive(ctx) {
  const { stage, sleeper } = ctx || {};
  if (!stage || !sleeper) return { applied: false, retries: 0, go_retries: 0, nogo_retries: 0 };
  let retries = 0;

  for (const step of PRACTICE_STEPS) {
    const fakeItem = {
      prompt: '',
      options: HERD_NAMES.map((label) => ({ label })),
      stim: { herd: step.herds }
    };
    let misses = 0;
    for (;;) {
      stage.className = 'play-stage';
      stage.classList.add('play-stage--teach');
      stage.innerHTML = practiceCardHtml(step.badge, fakeItem, step.line);
      decoratePractice(stage);
      fx.revealStage(stage);
      const picked = await tapCardWithin(stage, PRACTICE_WINDOW_MS, sleeper);
      if (picked !== null && picked === step.truth) {
        stage.innerHTML = practiceCardHtml(step.badge, fakeItem, PRACTICE_TEXT.success);
        decoratePractice(stage);
        fx.revealStage(stage);
        const cards = stage.querySelectorAll('.play-herd__card');
        const el = cards && cards[step.truth] ? cards[step.truth] : null;
        if (el) {
          const r = el.getBoundingClientRect();
          if (r.width) fx.burstAt(r.left + r.width / 2, r.top + r.height / 2);
        }
        await sleeper.sleep(1200);
        break;
      }
      retries += 1;
      misses += 1;
      const line = picked === null ? PRACTICE_TEXT.retryWait : PRACTICE_TEXT.retry;
      stage.innerHTML = practiceCardHtml(step.badge, fakeItem, line);
      decoratePractice(stage);
      fx.revealStage(stage);
      if (misses >= 2) numcompareRevealTruth(fakeItem, stage, HERD_NAMES[step.truth]);
      await sleeper.sleep(1600);
    }
  }

  stage.className = 'play-stage';
  stage.classList.add('play-stage--teach');
  stage.innerHTML = '<p class="play-line">' + esc(PRACTICE_TEXT.practiceDone) + '</p>';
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
    '<p class="play-debrief__line">دقت امروزت در چمنزار: ٪' + esc(faNum(pct)) + '</p>';
  if (Number.isFinite(s.median_rt) && s.median_rt > 0) {
    html += '<p class="play-debrief__muted">میانهٔ زمان لمس‌هایت: ' +
      esc(faNum(Math.round(s.median_rt / 100) / 10)) + ' ثانیه</p>';
  }
  const retries = extra && Number.isFinite(extra.retries) ? extra.retries : 0;
  if (retries > 0) {
    html += '<p class="play-debrief__muted">' + esc(faNum(retries)) + ' بار در تمرین از نو شروع کردی — و حالا آماده‌ای.</p>';
  }
  return html + '</div>';
}
