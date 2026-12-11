const FA_DIGITS = '۰۱۲۳۴۵۶۷۸۹';

// پل سمت والد — corsi با پوستهٔ Synapse-Dojo (موج R2) · قرارداد: docs/games/sd-map/PROTOCOL-V2.md
// فعال‌سازی فقط با ?pres=sd · موتور session.js و API دست‌نخورده؛ کلید فقط سرور؛ هر آیتم یک تلاش.
// شبکه فقط ۳×۳ row-major با نگاشت identity (ریسک ۴ R2)؛ چشمک توالی‌وار مثل native.

const SD_FRAME_SRC = '/play/sd/game.html?ex=corsi&locale=fa&profile=clinic';
const RELAY_STEP_MS = 60;

const state = {
  seq: null,       // اندیس‌های ۰..۸ — از item.stim.seq
  flashMs: 620,
  gapMs: 240,
  windowMs: 16000,
  labels: null,
  stage: null,
  ready: false,
  armed: false,    // موتور وارد فاز یادآوری شده (corsiBeginRecall)؟
  settled: false,
  pending: null,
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
    if (m.ex && m.ex !== 'corsi') return; // §1: فریم تمرین اشتباه بار شده — native ادامه می‌دهد
    state.ready = true;
    frame.style.opacity = '1';
    frame.style.pointerEvents = 'auto';
    if (state.seq) {
      send(frame, {
        type: 'sd:present',
        seq: state.seq,
        flashMs: state.flashMs,
        gapMs: state.gapMs,
        windowMs: state.windowMs,
        cols: 3,
        labels: state.labels,
      });
    }
    return;
  }

  if (m.type === 'sd:response') {
    if (state.settled) return; // گارد تک‌ارسال — idempotency سمت relay
    if (!state.armed) {
      state.pending = m; // پاسخ زودرس: وقتی موتور فاز یادآوری را باز کرد تحویل می‌شود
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
  const order = Array.isArray(m.order) ? m.order.slice(0, 9) : [];
  let i = 0;
  const step = () => {
    const stage = state.stage;
    if (!stage || !stage.isConnected || i >= order.length) return;
    const el = stage.querySelector('.play-corsi__tile[data-idx="' + order[i++] + '"]');
    if (el) el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true }));
    setTimeout(step, RELAY_STEP_MS);
  };
  setTimeout(step, 80);
  // بدون tap پایانی — موتور خودش با order.length>=seq.length تلاش را می‌بندد (PROTOCOL-V2.md §4)
}

// nativeHtml = مارکاپ کامل native از corsi.js؛ زیر iframe می‌ماند تا fallback و بازخورد train روی آن کار کند.
export function corsiMarkup(item, nativeHtml) {
  state.seq = null;
  state.ready = false;
  state.armed = false;
  state.settled = false;
  state.pending = null;
  state.stage = null;

  const stim = item && item.stim && typeof item.stim === 'object' ? item.stim : {};
  const raw = Array.isArray(stim.seq) ? stim.seq : [];
  const seen = new Set();
  const seq = [];
  for (const d of raw) {
    if (Number.isInteger(d) && d >= 0 && d <= 8 && !seen.has(d)) {
      seen.add(d);
      seq.push(d);
    }
  }
  if (seq.length >= 2 && seq.length <= 9) state.seq = seq;
  const f = Number(stim.flash_ms);
  state.flashMs = Number.isFinite(f) ? Math.min(1200, Math.max(350, f)) : 620;
  const g = Number(stim.gap_ms);
  state.gapMs = Number.isFinite(g) ? Math.min(600, Math.max(120, g)) : 240;
  const w = Number(stim.window_ms);
  state.windowMs = Number.isFinite(w) ? Math.min(60000, Math.max(6000, w)) : 16000;
  const len = state.seq ? state.seq.length : 0;
  state.labels = {
    watch: 'با دقت نگاه کن...',
    recall: 'نوبت توست! ' + String(len).replace(/[0-9]/g, (d) => FA_DIGITS[Number(d)]) + ' صدف را به همان ترتیب لمس کن.',
  };

  const iframe =
    '<iframe class="sd-frame" title="تمرین شناختی" src="' + SD_FRAME_SRC + '"' +
    ' style="position:absolute;inset:0;width:100%;height:100%;border:0;background:#f4f5fb;' +
    'opacity:0;pointer-events:none;transition:opacity .15s linear;z-index:5" allow="autoplay"></iframe>';
  return '<div class="sd-wrap" style="position:relative">' + nativeHtml + iframe + '</div>';
}

// true = فاز یادآوری با پل مدیریت شد؛ false = fallback native (corsi.js مسیر native را ادامه می‌دهد)
export function corsiBeginRecall(stage, spanLen) {
  state.stage = stage || null;
  if (!stage) return false;
  const frame = stage.querySelector('iframe.sd-frame');
  if (!frame || !state.ready || !state.seq) {
    // آماده نبود: حذف iframe و ادامهٔ کامل native — هیچ چیزی از تجربه نمی‌سوزد
    if (frame) frame.remove();
    state.armed = false;
    return false;
  }
  state.armed = true;
  if (state.pending) {
    const p = state.pending;
    state.pending = null;
    relay(frame, p);
  }
  return true;
}

// بازخورد train (ترتیب درست) باید روی ناحیهٔ native دیده شود — iframe کنار می‌رود
export function corsiClear(stage) {
  const frame = stage && stage.querySelector ? stage.querySelector('iframe.sd-frame') : null;
  if (frame) frame.remove();
  state.armed = false;
}
