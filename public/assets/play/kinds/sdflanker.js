const FA_DIGITS = '۰۱۲۳۴۵۶۷۸۹';

// پل سمت والد — flanker با پوستهٔ Synapse-Dojo (موج R2) · قرارداد: docs/games/sd-map/PROTOCOL-V2.md
// فعال‌سازی فقط با ?pres=sd · موتور session.js و API دست‌نخورده؛ کلید فقط سرور؛ هر آیتم یک تلاش.

const SD_FRAME_SRC = '/play/sd/game.html?ex=flanker&locale=fa&profile=clinic';
const RELAY_STEP_MS = 60;

const state = {
  arrows: null,    // ['L'|'R'] — از item.stim.arrows (همان سطح افشای session.js معمولی)
  windowMs: 3000,
  labels: null,    // واژگان native میزبان (PROTOCOL-V2.md §3)
  stage: null,
  ready: false,    // sd:ready رسید؟
  armed: false,    // موتور وارد پنجرهٔ پاسخ شده (flankerResponsePoint)؟
  settled: false,  // relay انجام شده؟
  pending: null,   // sd:response زودرس که قبل از arm رسید
};

function send(frame, msg) {
  const w = frame && frame.contentWindow;
  if (!w) return;
  try {
    w.postMessage(JSON.stringify({ ...msg, v: 1 }), location.origin);
  } catch (_) {
    /* والد نباید به‌خاطر child مرده بشکند */
  }
}

// یک listener برای کل ماژول؛ فریم فعال از خودِ DOM خوانده می‌شود (هر آیتم iframe تازه می‌سازد)
function onMessage(ev) {
  if (ev.origin !== location.origin) return;
  const frame = document.querySelector('iframe.sd-frame');
  if (!frame || ev.source !== frame.contentWindow) return;
  let m;
  try {
    m = JSON.parse(typeof ev.data === 'string' ? ev.data : '');
  } catch (_) {
    return;
  }
  if (!m || m.v !== 1 || typeof m.type !== 'string') return;

  if (m.type === 'sd:ready') {
    if (m.ex && m.ex !== 'flanker') return; // §1: فریم تمرین اشتباه بار شده — native ادامه می‌دهد
    state.ready = true;
    // صحنهٔ زندهٔ آیتم همین‌جا گرفته می‌شود: flankerArm تنها «بعد از» پنجرهٔ پاسخ صدا زده می‌شود
    // (session.js:1317) و اتکا به آن یعنی سوختن همهٔ آیتم‌ها — یافتهٔ QA موج R2.
    state.stage = frame.closest('.sd-wrap') || state.stage;
    frame.style.opacity = '1';
    frame.style.pointerEvents = 'auto';
    if (state.arrows) {
      send(frame, { type: 'sd:present', arrows: state.arrows, windowMs: state.windowMs, labels: state.labels });
      state.armed = true; // در flanker ارائه و پاسخ هم‌پنجره‌اند (PROTOCOL-V2.md §4)
    }
    return;
  }

  if (m.type === 'sd:response') {
    if (state.settled) return; // گارد تک‌ارسال — idempotency سمت relay
    if (!state.armed) {
      state.pending = m;
      return;
    }
    relay(frame, m);
  }
}

// گارد محیط: همین ماژول در سناریوهای qa داخل Node هم import می‌شود (بدون window)
if (typeof window !== 'undefined') window.addEventListener('message', onMessage);

function relay(frame, m) {
  if (state.settled) return;
  state.settled = true;
  const dir = m.dir === 'left' || m.dir === 'L' ? '0' : m.dir === 'right' || m.dir === 'R' ? '1' : null;
  if (dir === null) return; // timedOut: بدون tap؛ موتور خودش پنجره را با option:null می‌بندد
  setTimeout(() => {
    const frameNow = document.querySelector('iframe.sd-frame');
    const stage = state.stage && state.stage.isConnected ? state.stage : frameNow ? frameNow.closest('.sd-wrap') : null;
    if (!stage) return;
    const el = stage.querySelector('.play-option[data-option="' + dir + '"]');
    if (el) el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true }));
  }, RELAY_STEP_MS);
}

// nativeHtml = مارکاپ کامل native از flanker.js؛ زیر iframe می‌ماند تا fallback و بازخورد train روی آن کار کند.
export function flankerMarkup(item, nativeHtml) {
  state.arrows = null;
  state.ready = false;
  state.armed = false;
  state.settled = false;
  state.pending = null;
  state.stage = null;

  const stim = item && item.stim && typeof item.stim === 'object' ? item.stim : {};
  const raw = Array.isArray(stim.arrows) ? stim.arrows : [];
  if (raw.length >= 3 && raw.length <= 7 && raw.length % 2 === 1 && raw.every((v) => v === 'L' || v === 'R')) {
    state.arrows = raw.slice();
  }
  const w = Number(stim.window_ms);
  state.windowMs = Number.isFinite(w) ? Math.min(8000, Math.max(800, w)) : 3000;
  const prompt = item && typeof item.prompt === 'string' && item.prompt.trim() !== ''
    ? item.prompt.trim()
    : 'فقط نگاهِ گرگِ وسط را دنبال کن.';
  state.labels = { prompt: prompt, left: 'چپ', right: 'راست' };

  const iframe =
    '<iframe class="sd-frame" title="تمرین شناختی" src="' + SD_FRAME_SRC + '"' +
    ' style="position:absolute;inset:0;width:100%;height:100%;border:0;background:#f4f5fb;' +
    'opacity:0;pointer-events:none;transition:opacity .15s linear;z-index:5" allow="autoplay"></iframe>';
  return '<div class="sd-wrap" style="position:relative">' + nativeHtml + iframe + '</div>';
}

// موتور این هوک را در آغاز پنجرهٔ پاسخ صدا می‌زند — tapهای relay حتماً بعد از فعال‌شدن
// لیسنرهای موتور می‌رسند (PROTOCOL-V2.md §4).
export function flankerArm(stage) {
  state.stage = stage || null;
  if (!stage) return;
  const frame = stage.querySelector('iframe.sd-frame');
  if (!frame || !state.ready || !state.arrows) {
    // آماده نبود: حذف iframe و ادامهٔ کامل native — هیچ چیزی از تجربه نمی‌سوزد
    if (frame) frame.remove();
    state.armed = false;
    return;
  }
  if (state.pending) {
    const p = state.pending;
    state.pending = null;
    relay(frame, p);
  }
}

// بازخورد train (جهت درست) باید روی ناحیهٔ native دیده شود — iframe کنار می‌رود
export function flankerRevealTruth(stage) {
  const frame = stage && stage.querySelector ? stage.querySelector('iframe.sd-frame') : null;
  if (frame) frame.remove();
  state.armed = false;
}
