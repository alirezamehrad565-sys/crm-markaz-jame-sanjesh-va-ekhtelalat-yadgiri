const FA_DIGITS = '۰۱۲۳۴۵۶۷۸۹';
const faNum = (n) => String(n).replace(/[0-9]/g, (d) => FA_DIGITS[Number(d)]);

import * as fx from '../fx.js';
import { sceneMarkup, kindHero } from '../scene.js';

function esc(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

const GLYPH = { '+': '+', '-': '−', '×': '×' };

function opOf(stim) {
  return stim && typeof stim.op === 'string' && GLYPH[stim.op] ? GLYPH[stim.op] : '+';
}

function numOf(stim, key, fallback) {
  const v = stim && typeof stim[key] === 'number' && Number.isFinite(stim[key]) && stim[key] >= 0
    ? Math.round(stim[key]) : fallback;
  return faNum(v);
}

function eqText(stim) {
  return numOf(stim, 'a', 2) + ' ' + opOf(stim) + ' ' + numOf(stim, 'b', 3) + ' = ؟';
}

function equationCard(stim) {
  return '<div class="play-mathfacts"><div class="play-mathfacts__eq" aria-label="کارت معادله">' +
    eqText(stim) + '</div></div>';
}

function optionsRow(labels, truthIdx, interactive) {
  const row = labels.map((label, i) => {
    const tag = interactive ? 'button type="button"' : 'div';
    const truth = i === truthIdx ? ' play-mathfacts__opt--truth' : '';
    const data = interactive ? ' data-option="' + i + '"' : '';
    return '<' + tag + ' class="play-option play-mathfacts__opt' + truth + '"' + data + ' aria-label="گزینهٔ ' +
      faNum(i + 1) + '"><span class="play-mathfacts__optlabel">' + esc(label) + '</span></' +
      (interactive ? 'button' : 'div') + '>';
  }).join('');
  return '<div class="play-mathfacts"><div class="play-mathfacts__opts">' + row + '</div></div>';
}

export function stimSvg(stim) {
  return '<svg class="play-svg play-mathfacts__fig" viewBox="0 0 120 44" role="img" aria-hidden="true">' +
    '<rect x="4" y="4" width="112" height="36" rx="10" fill="#F5F0E5" stroke="#153E50" stroke-width="2.5"/>' +
    '<rect x="4" y="4" width="10" height="36" rx="5" fill="#438C89"/>' +
    '<text x="62" y="29" text-anchor="middle" font-size="17" font-weight="700" fill="#153E50" style="font-family:inherit">' +
    esc(eqText(stim && typeof stim === 'object' ? stim : null)) + '</text></svg>';
}

export function previewSteps(hint) {
  const h = hint && hint.mathfacts && typeof hint.mathfacts === 'object' ? hint.mathfacts : {};
  const s = h.stim && typeof h.stim === 'object' ? h.stim : null;
  const stim = s || { op: '+', a: 2, b: 3 };
  const rule = typeof h.label === 'string' && h.label.trim() !== '' ? h.label.trim()
    : 'جواب درست را از سه دکمه لمس کن؛ عجله‌ای نیست.';
  return [
    { svg: equationCard(stim), line: rule },
    { svg: optionsRow(['۴', '۵', '۱۲'], -1, false), line: 'سه دکمه می‌آید؛ جواب درست یکی‌شان است.' },
    { svg: optionsRow(['۴', '۵', '۱۲'], 1, false), line: 'دکمهٔ درست را لمس کن؛ اگر سخت بود، با هم نگاهش می‌کنیم.' }
  ];
}

export const intro = {
  name: 'قطار حساب',
  rule: (hint) => {
    const h = hint && hint.mathfacts && typeof hint.mathfacts.label === 'string' ? hint.mathfacts.label.trim() : '';
    return h !== '' ? h : 'جواب درست را از سه دکمه لمس کن؛ عجله‌ای نیست.';
  }
};

const MATHFACTS_PRACTICE = {
  step1: 'جوابِ ۲ + ۳ کدام است؟ دکمهٔ درست را لمس کن.',
  step2: 'حالا یک تفریق: جوابِ ۶ − ۲ کدام است؟',
  success: 'آفرین! جواب درست را گرفتی.',
  retry: 'دوباره نگاه کن؛ جواب نزدیک همین دکمه‌هاست.',
  retryWait: 'هر وقت آماده بودی لمس کن؛ عجله‌ای نیست.',
  practiceDone: 'تمرین تمام شد! قطار حساب راه می‌افتد.'
};

const PRACTICE_WINDOW_MS = 15000;

const PRACTICE_STEPS = [
  { badge: 'قدم ۱ از ۲', stim: { op: '+', a: 2, b: 3 }, labels: ['۴', '۵', '۱۲'], correct: 1, line: MATHFACTS_PRACTICE.step1 },
  { badge: 'قدم ۲ از ۲', stim: { op: '-', a: 6, b: 2 }, labels: ['۳', '۴', '۸'], correct: 1, line: MATHFACTS_PRACTICE.step2 }
];

function decoratePractice(stage) {
  if (!stage) return;
  stage.insertAdjacentHTML('afterbegin', sceneMarkup('teach', { svg: kindHero('mathfacts') }));
  fx.sceneAmbient(stage);
}

function tapOptionWithin(stage, ms, sleeper) {
  return new Promise((resolve) => {
    const buttons = Array.from(stage.querySelectorAll('.play-option'));
    let done = false;
    const finish = (idx) => {
      if (done) return;
      done = true;
      buttons.forEach((b) => { b.removeEventListener('pointerdown', onTap); b.removeEventListener('keydown', onKey); });
      sleeper.cancel();
      resolve(idx === null || idx === undefined ? null : idx);
    };
    const onTap = (ev) => {
      const btn = ev.target.closest('.play-option');
      if (!btn) return;
      ev.preventDefault();
      finish(Number(btn.dataset.option));
    };
    const onKey = (ev) => {
      if ((ev.key !== 'Enter' && ev.key !== ' ' && ev.key !== 'Spacebar') || ev.repeat) return;
      onTap(ev);
    };
    buttons.forEach((b) => { b.addEventListener('pointerdown', onTap); b.addEventListener('keydown', onKey); });
    sleeper.sleep(ms).then(() => finish(null));
  });
}

function practiceCardHtml(badge, step, line) {
  return (badge ? '<span class="play-step-badge">' + esc(badge) + '</span>' : '') +
    equationCard(step.stim) +
    optionsRow(step.labels, -1, true) +
    '<p class="play-line">' + esc(line) + '</p>';
}

function revealTruth(stage, step) {
  const buttons = Array.from(stage.querySelectorAll('.play-mathfacts__opt'));
  for (const b of buttons) {
    const label = b.querySelector ? b.querySelector('.play-mathfacts__optlabel') : null;
    if (label && label.textContent && label.textContent.trim() === step.labels[step.correct] && b.classList) {
      b.classList.add('play-mathfacts__opt--truth');
      return b;
    }
  }
  return null;
}

export async function practiceInteractive(ctx) {
  const { stage, sleeper } = ctx || {};
  if (!stage || !sleeper) return { applied: false, retries: 0 };
  let retries = 0;

  for (const step of PRACTICE_STEPS) {
    let misses = 0;
    for (;;) {
      stage.className = 'play-stage';
      stage.classList.add('play-stage--teach');
      stage.innerHTML = practiceCardHtml(step.badge, step, step.line);
      decoratePractice(stage);
      fx.revealStage(stage);
      fx.popIn(stage.querySelector('.play-mathfacts__eq'), 240, false);
      const picked = await tapOptionWithin(stage, PRACTICE_WINDOW_MS, sleeper);
      if (picked !== null && picked === step.correct) {
        stage.innerHTML = practiceCardHtml(step.badge, step, MATHFACTS_PRACTICE.success);
        decoratePractice(stage);
        fx.revealStage(stage);
        const el = stage.querySelector('.play-mathfacts__opt');
        if (el) {
          const r = el.getBoundingClientRect();
          if (r.width) fx.burstAt(r.left + r.width / 2, r.top + r.height / 2);
        }
        await sleeper.sleep(1200);
        break;
      }
      retries += 1;
      misses += 1;
      const line = picked === null ? MATHFACTS_PRACTICE.retryWait : MATHFACTS_PRACTICE.retry;
      stage.innerHTML = practiceCardHtml(step.badge, step, line);
      decoratePractice(stage);
      fx.revealStage(stage);
      if (misses >= 2) revealTruth(stage, step);
      await sleeper.sleep(1600);
    }
  }

  stage.className = 'play-stage';
  stage.classList.add('play-stage--teach');
  stage.innerHTML = '<p class="play-line">' + esc(MATHFACTS_PRACTICE.practiceDone) + '</p>';
  decoratePractice(stage);
  fx.revealStage(stage);
  await sleeper.sleep(1600);
  stage.className = 'play-stage';
  stage.innerHTML = '';
  return { applied: true, retries };
}

export function debriefMarkup(summary, extra) {
  const s = summary && typeof summary === 'object' ? summary : {};
  const total = s.scored_total ?? 0;
  const correct = s.scored_correct ?? 0;
  if (!Number.isFinite(total) || total <= 0) return '';
  const pct = Math.round((correct / total) * 100);
  let html = '<div class="play-debrief">' +
    '<p class="play-debrief__line">امروز ' + esc(faNum(correct)) + ' جواب درست از ' + esc(faNum(total)) + ' ایستگاه گرفتی.</p>' +
    '<p class="play-debrief__line">دقت امروزت در قطار حساب: ٪' + esc(faNum(pct)) + '</p>';
  if (Number.isFinite(s.median_rt) && s.median_rt > 0) {
    html += '<p class="play-debrief__muted">میانهٔ زمان پاسخ‌هایت: ' +
      esc(faNum(Math.round(s.median_rt / 100) / 10)) + ' ثانیه</p>';
  }
  const retries = extra && Number.isFinite(extra.retries) ? extra.retries : 0;
  if (retries > 0) {
    html += '<p class="play-debrief__muted">' + esc(faNum(retries)) + ' بار در تمرین از نو شروع کردی — و حالا آماده‌ای.</p>';
  }
  return html + '</div>';
}
