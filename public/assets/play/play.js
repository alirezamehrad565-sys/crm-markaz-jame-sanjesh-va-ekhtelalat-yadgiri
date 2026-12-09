const root = document.getElementById('play-root');
const stage = document.getElementById('play-stage');
const bubble = document.getElementById('play-bubble');
const basketEl = document.getElementById('play-basket');
const countEl = document.getElementById('play-basket-count');
const heroEl = document.getElementById('play-hero');

const TOKEN = root ? root.dataset.token : '';
const KIND = root ? (root.dataset.kind || '') : '';
// موج ۱.۲۷.۱۶۷ — فقط kind=scan مکانیک ستاره/بازخورد را از دست می‌دهد؛ دیگر نوع‌بازی‌ها عین پوستهٔ پیشین.
const SCAN_MODE = KIND === 'scan';
const API = '/api/m/' + encodeURIComponent(TOKEN);

const FA_DIGITS = '۰۱۲۳۴۵۶۷۸۹';

function faNum(n) {
  return String(n).replace(/[0-9]/g, (d) => FA_DIGITS[Number(d)]);
}

function faToInt(s) {
  return Number(String(s || '').replace(/[۰-۹]/g, (d) => String(FA_DIGITS.indexOf(d))).replace(/[^0-9]/g, '')) || 0;
}

function stageMetaOf() {
  try { return JSON.parse(root && root.dataset.stage ? root.dataset.stage : 'null'); }
  catch (err) { return null; }
}

function seqKicker() {
  const seq = root && typeof root.dataset.seq === 'string' ? root.dataset.seq.trim() : '';
  const m = seq.match(/^([0-9]+)\/([0-9]+)$/);
  if (m && Number(m[2]) > 0) return 'فعالیت ' + faNum(Number(m[1])) + ' از ' + faNum(Number(m[2]));
  return 'مرحلهٔ امروز';
}

function dotsHtml(meta) {
  if (!meta || !Number.isFinite(meta.index) || !Number.isFinite(meta.total) || meta.total < 1) return '';
  const total = Math.trunc(meta.total);
  const cur = Math.min(Math.max(Math.trunc(meta.index), 1), total);
  let dots = '';
  for (let n = 1; n <= total; n++) {
    const cls = n < cur ? 'play-dots__dot play-dots__dot--done'
      : n === cur ? 'play-dots__dot play-dots__dot--cur'
        : 'play-dots__dot play-dots__dot--todo';
    dots += '<span class="' + cls + '"></span>';
  }
  return '<div class="play-dots" aria-hidden="true">' + dots + '</div>' +
    '<span class="play-sr play-dots__sr">مرحلهٔ ' + faNum(cur) + ' از ' + faNum(total) + '</span>';
}

const MAP_STAR_D = 'M60 8 L74 46 L115 46 L81 71 L94 112 L60 87 L26 112 L39 71 L5 46 L46 46 Z';

function mapHtml(meta) {
  if (!meta || !Number.isFinite(meta.index) || !Number.isFinite(meta.total) || meta.total < 1) return '';
  const total = Math.trunc(meta.total);
  const cur = Math.min(Math.max(Math.trunc(meta.index), 1), total);
  const doneUpto = cur - 1;
  let nodes = '';
  for (let n = 1; n <= total; n++) {
    if (n <= doneUpto) {
      nodes += '<span class="play-map__node play-map__node--done"><svg class="play-map__glyph play-map__glyph--full" viewBox="0 0 120 124" aria-hidden="true"><path d="' + MAP_STAR_D + '"/></svg></span>';
    } else if (n === cur) {
      nodes += '<span class="play-map__node play-map__node--cur"><svg class="play-map__glyph play-map__glyph--hollow" viewBox="0 0 120 124" aria-hidden="true"><path d="' + MAP_STAR_D + '"/></svg></span>';
    } else {
      nodes += '<span class="play-map__node play-map__node--lock"><span class="play-map__glyph play-map__glyph--dot"></span></span>';
    }
    if (n < total) nodes += '<span class="play-map__trail"></span>';
  }
  return '<div class="play-map"><div class="play-map__cap">مسیر مراحل امروز</div>' +
    '<div class="play-map__row" aria-hidden="true">' + nodes + '</div></div>';
}

function dotsNodes(meta) {
  const tpl = document.createElement('template');
  tpl.innerHTML = dotsHtml(meta);
  return Array.prototype.slice.call(tpl.content.children);
}

function rootDotsNodes() {
  if (!root) return [];
  return Array.prototype.slice.call(root.querySelectorAll(':scope > .play-dots, :scope > .play-dots__sr'));
}

function placeDots(target, intoCard) {
  const meta = stageMetaOf();
  if (!root || !meta || root.dataset.mode === 'assessment') return;
  let nodes = rootDotsNodes();
  if (nodes.length === 0) nodes = dotsNodes(meta);
  const stageEl = document.getElementById('play-stage');
  if (intoCard) {
    const btn = target.querySelector('.play-btn--intro');
    const parent = btn && btn.parentElement ? btn.parentElement : target;
    for (const el of nodes) parent.insertBefore(el, btn);
  } else if (stageEl) {
    for (const el of nodes) root.insertBefore(el, stageEl);
  }
}

function playCheer() {
  if (SCAN_MODE) return;
  if (!basketEl || basketEl.querySelector('.play-cheer')) return;
  if (!root || root.dataset.mode === 'assessment') return;
  if (faToInt(countEl ? countEl.textContent : '') < 1) return;
  const ring = document.createElement('span');
  ring.className = 'play-cheer';
  basketEl.appendChild(ring);
  window.setTimeout(() => { ring.remove(); }, 950);
}

function augmentIntro(target) {
  const nameEl = target.querySelector('.play-intro__name');
  if (!nameEl || target.querySelector('.play-intro__row')) return;
  const badge = target.querySelector('.play-step-badge');
  const kicker = document.createElement('span');
  kicker.className = 'play-intro__kicker';
  kicker.textContent = seqKicker();
  if (badge) badge.replaceWith(kicker);
  else target.prepend(kicker);
  const heroLocal = heroEl || target.querySelector('.play-hero');
  if (heroLocal) {
    heroLocal.hidden = false;
    if (heroLocal.parentElement !== target) target.prepend(heroLocal);
  }
  const remain = target.querySelector('.play-intro__remain');
  if (remain) remain.remove();
  const row = document.createElement('div');
  row.className = 'play-intro__row';
  target.prepend(row);
  if (heroLocal) row.appendChild(heroLocal);
  row.appendChild(kicker);
  row.appendChild(nameEl);
  const meta = stageMetaOf();
  if (!meta) return;
  placeDots(target, true);
  const btn = target.querySelector('.play-btn--intro');
  if (SCAN_MODE) return;
  if (btn) btn.insertAdjacentHTML('afterend', mapHtml(meta));
  else target.insertAdjacentHTML('beforeend', mapHtml(meta));
}

function augmentEnd(target) {
  if (!root || root.dataset.mode === 'assessment') return;
  if (!stageMetaOf()) return;
  if (target.querySelector('.play-map')) return;
  if (!SCAN_MODE) target.insertAdjacentHTML('beforeend', mapHtml(stageMetaOf()));
  playCheer();
}

function augment(target) {
  try {
    if (target.querySelector('.play-intro__name')) {
      augmentIntro(target);
      return;
    }
    placeDots(target, false);
    if (target.classList.contains('play-stage--end')) augmentEnd(target);
  } catch (err) { void err; }
}

function withStageAugment(el) {
  if (!el) return el;
  return new Proxy(el, {
    get(target, prop) {
      const v = Reflect.get(target, prop);
      return typeof v === 'function' ? v.bind(target) : v;
    },
    set(target, prop, value) {
      Reflect.set(target, prop, value);
      if (prop === 'innerHTML') augment(target);
      return true;
    }
  });
}

async function requestJson(path, options) {
  const attempt = () => fetch(API + path, {
    method: options && options.method ? options.method : 'GET',
    headers: options && options.body ? { 'content-type': 'application/json' } : undefined,
    body: options && options.body ? JSON.stringify(options.body) : undefined,
    cache: 'no-store'
  });
  let res;
  try {
    res = await attempt();
  } catch (err) {
    await new Promise((r) => setTimeout(r, 1200));
    try { res = await attempt(); } catch (err2) { throw new Error('network'); }
  }
  if (!res.ok) throw new Error('http-' + res.status);
  const body = await res.json();
  return body && typeof body === 'object' && 'data' in body ? body.data : body;
}


const PENDING_KEY = 'play-pending-attempt:v1:' + (TOKEN || 'anon');

function readPendingAttempt() {
  try {
    const raw = window.localStorage.getItem(PENDING_KEY);
    if (!raw) return null;
    const v = JSON.parse(raw);
    return v && typeof v === 'object' && v.body && typeof v.body.idem_key === 'string' && v.body.idem_key ? v : null;
  } catch (err) { void err; return null; }
}

function savePendingAttempt(body) {
  try { window.localStorage.setItem(PENDING_KEY, JSON.stringify({ saved_at: Date.now(), body })); }
  catch (err) { void err; }
}

function clearPendingAttempt() {
  try { window.localStorage.removeItem(PENDING_KEY); } catch (err) { void err; }
}

const TRANSPORT_ERR = 'network';
const isTransportErr = (err) => !!(err && typeof err.message === 'string' && err.message === TRANSPORT_ERR);
const RETRY_DELAYS_MS = [1200, 2400];

async function submitWithBuffer(body) {
  try {
    const out = await requestJson('/attempts', { method: 'POST', body });
    clearPendingAttempt();
    return out;
  } catch (err) {
    if (!isTransportErr(err)) throw err;
  }
  savePendingAttempt(body);
  for (const waitMs of RETRY_DELAYS_MS) {
    await new Promise((r) => window.setTimeout(r, waitMs));
    try {
      const out = await requestJson('/attempts', { method: 'POST', body });
      clearPendingAttempt();
      return out;
    } catch (err) {
      if (!isTransportErr(err)) throw err;
    }
  }
  throw new Error(TRANSPORT_ERR);
}

async function flushPendingAttempt() {
  const entry = readPendingAttempt();
  if (!entry) return;
  try {
    await requestJson('/attempts', { method: 'POST', body: entry.body });
    clearPendingAttempt();
  } catch (err) { void err; }
}


function calmPanel() {
  stage.className = 'play-stage play-stage--teach';
  stage.innerHTML =
    '<p class="play-line">اتصال قطع شد؛ نتیجهٔ این قسمت ثبت نشد.</p>' +
    '<p class="play-muted">اشکالی نداره؛ هر وقت اینترنت آمد دوباره تلاش می‌کنیم.</p>' +
    '<p class="play-muted">مأموریت همین‌جا برایت مونده است؛ هر وقت برگردی از همین قدم ادامه پیدا می‌کند.</p>';
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'play-btn';
  btn.textContent = 'تلاش دوباره';
  btn.addEventListener('click', () => {
    btn.disabled = true;
    location.reload();
  });
  stage.appendChild(btn);
  augment(stage);
}


const GENERIC = {
  previewSteps: () => [],
  stimSvg: () => '<div class="play-svg"></div>'
};

function collectKindHooks(mod) {
  const out = { markupFor: {}, revealFor: {}, pointFor: {} };
  for (const name of Object.keys(mod)) {
    const fn = mod[name];
    if (typeof fn !== 'function') continue;
    if (name.endsWith('Markup')) out.markupFor[name.slice(0, -'Markup'.length)] = fn;
    else if (name.endsWith('RevealTruth')) out.revealFor[name.slice(0, -'RevealTruth'.length)] = fn;
    else if (name.endsWith('ResponsePoint')) out.pointFor[name.slice(0, -'ResponsePoint'.length)] = fn;
  }
  return out;
}

async function loadKind() {
  if (!KIND) return GENERIC;
  try {
    const mod = await import('./kinds/' + KIND + '.js');
    const hooks = collectKindHooks(mod);
    return {
      previewSteps: mod.previewSteps || GENERIC.previewSteps,
      stimSvg: mod.stimSvg || GENERIC.stimSvg,
      ...hooks,
      intro: mod.intro || null,
      practiceInteractive: mod.practiceInteractive || null,
      debriefMarkup: mod.debriefMarkup || null,
      numlineMarkup: mod.numlineMarkup || null,
      numlineValueFromTap: mod.numlineValueFromTap || null,
      numlinePlaceGuess: mod.numlinePlaceGuess || null,
      numlineRevealTruth: mod.numlineRevealTruth || null,
      numlineGuessPoint: mod.numlineGuessPoint || null,
      scanMarkup: mod.scanMarkup || null,
      scanRevealTruth: mod.scanRevealTruth || null,
      scanCatchPoint: mod.scanCatchPoint || null,
      corsiMarkup: mod.corsiMarkup || null,
      corsiBeginRecall: mod.corsiBeginRecall || null,
      corsiRevealTruth: mod.corsiRevealTruth || null,
      corsiResponsePoint: mod.corsiResponsePoint || null,
      spanMarkup: mod.spanMarkup || null,
      spanBeginInput: mod.spanBeginInput || null,
      spanRevealTruth: mod.spanRevealTruth || null,
      spanResponsePoint: mod.spanResponsePoint || null,
      simonMarkup: mod.simonMarkup || null,
      simonBeginRecall: mod.simonBeginRecall || null,
      simonRevealTruth: mod.simonRevealTruth || null,
      simonResponsePoint: mod.simonResponsePoint || null
    };
  } catch (err) {
    return GENERIC;
  }
}


(async function run() {
  if (!root) return;

  await flushPendingAttempt();

  let protocol = null;
  try { protocol = JSON.parse(root.dataset.protocol || 'null'); } catch (err) { protocol = null; }

  let hint = null;
  try { hint = JSON.parse(root.dataset.hint || 'null'); } catch (err) { hint = null; }

  let stageMeta = null;
  try { stageMeta = JSON.parse(root.dataset.stage || 'null'); } catch (err) { stageMeta = null; }

  let resume = null;
  try { resume = JSON.parse(root.dataset.resume || 'null'); } catch (err) { resume = null; }

  // موج ۱.۲۷.۱۶۷ — گیت اسکن: مکانیک ستاره/بازخورد فقط برای این نوع‌بازی از behavior پروتکل حذف می‌شود؛ payload دست‌نخورده.
  if (SCAN_MODE && protocol && protocol.behavior && typeof protocol.behavior === 'object') {
    protocol.behavior = { ...protocol.behavior, star_basket: false, feedback_in_main: false };
  }
  if (SCAN_MODE && stageMeta && typeof stageMeta === 'object') {
    const meta = { ...stageMeta };
    delete meta.best_stars;
    stageMeta = meta;
  }

  const kind = await loadKind();
  const { runSession } = await import('./engine/session.js');

  await runSession({
    root, stage: withStageAugment(stage), bubble,
    basketEl: SCAN_MODE ? null : basketEl,
    countEl: SCAN_MODE ? null : countEl,
    protocol,
    kind,
    hint,
    stageMeta,
    resume,
    api: {
      nextItem: () => requestJson('/next-item'),
      submit: (body) => submitWithBuffer(body),
      finish: async (body) => {
        const out = await requestJson('/finish', { method: 'POST', body: body ?? {} });
        clearPendingAttempt();
        return out;
      }
    },
    onNetworkFail: calmPanel
  });
})();
