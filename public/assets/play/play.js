const root = document.getElementById('play-root');
const stage = document.getElementById('play-stage');
const bubble = document.getElementById('play-bubble');
const bar = document.getElementById('play-bar');
const basketEl = document.getElementById('play-basket');
const countEl = document.getElementById('play-basket-count');

const TOKEN = root ? root.dataset.token : '';
const KIND = root ? (root.dataset.kind || '') : '';
const API = '/api/m/' + encodeURIComponent(TOKEN);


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
      simonResponsePoint: mod.simonResponsePoint || null,
      schulteMarkup: mod.schulteMarkup || null,
      schulteRevealTruth: mod.schulteRevealTruth || null,
      schulteResponsePoint: mod.schulteResponsePoint || null
    };
  } catch (err) {
    return GENERIC;
  }
}


(async function run() {
  if (!root) return;

  let protocol = null;
  try { protocol = JSON.parse(root.dataset.protocol || 'null'); } catch (err) { protocol = null; }

  let hint = null;
  try { hint = JSON.parse(root.dataset.hint || 'null'); } catch (err) { hint = null; }

  let stageMeta = null;
  try { stageMeta = JSON.parse(root.dataset.stage || 'null'); } catch (err) { stageMeta = null; }

  let resume = null;
  try { resume = JSON.parse(root.dataset.resume || 'null'); } catch (err) { resume = null; }

  const kind = await loadKind();
  const { runSession } = await import('./engine/session.js');

  await runSession({
    root, stage, bubble, bar, basketEl, countEl,
    protocol,
    kind,
    hint,
    stageMeta,
    resume,
    api: {
      nextItem: () => requestJson('/next-item'),
      submit: (body) => requestJson('/attempts', { method: 'POST', body }),
      finish: (body) => requestJson('/finish', { method: 'POST', body: body ?? {} })
    },
    onNetworkFail: calmPanel
  });
})();
