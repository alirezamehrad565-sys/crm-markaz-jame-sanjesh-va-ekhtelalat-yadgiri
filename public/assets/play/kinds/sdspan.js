const FA_DIGITS = '۰۱۲۳۴۵۶۷۸۹';

// پل سمت والد — تمرین span با پوستهٔ Synapse-Dojo (موج R1) · قرارداد: docs/games/sd-map/BRIDGE-DESIGN.md
// فعال‌سازی فقط با ?pres=sd · موتور session.js و API دست‌نخورده؛ کلید پاسخ فقط سرور؛ هر آیتم یک تلاش.

const SD_FRAME_SRC_BASE = '/play/sd/game.html?ex=span&locale=fa&profile=clinic';
const RELAY_STEP_MS = 60; // فاصلهٔ tapهای synthetic؛ موتور خودش digits را پر و attempt را می‌بندد

const state = {
  seq: null,       // دنبالهٔ آیتم فعلی (از item.stim.seq — همان چیزی که session.js روی کلاینت دارد)
  paceMs: 760, // هم‌ساز با مرجع سرعت موتور (۷۶۰ms) — G7 سند نقد افزودنی؛ پیش‌فرض ۶۵۰ دو منبع حقیقت بود
  mode: 'forward', // فقط رو به جلو (واخوانی معکوس در kind فعلی ما تعریف نشده)
  labels: null,    // واژگان native میزبان (PROTOCOL-V2.md §3)
  audio: false,    // واریانت echo: ارائهٔ شنیداری (fallback دیداری داخل child)
  digitMs: 0,
  stage: null,     // عنصر صحنهٔ فعلی
  ready: false,    // sd:ready رسید؟
  armed: false,    // موتور وارد فاز پاسخ شده (spanBeginInput)؟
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
    if (m.ex && m.ex !== 'span') return; // §1: فریم تمرین اشتباه بار شده — native ادامه می‌دهد
    state.ready = true;
    frame.style.opacity = '1';
    frame.style.pointerEvents = 'auto';
    if (state.seq) {
      send(frame, {
        type: 'sd:present',
        seq: state.seq,
        paceMs: state.paceMs,
        mode: state.mode,
        labels: state.labels,
        audio: state.audio,
        digitMs: state.digitMs,
      });
    }
    return;
  }

  if (m.type === 'sd:response') {
    if (state.settled) return; // گارد تک‌ارسال — idempotency سمت relay
    if (!state.armed) {
      state.pending = m; // پاسخ زودرس: وقتی موتور arm شد تحویل می‌شود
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
  const digits = Array.isArray(m.digits) ? m.digits.slice(0, 9) : [];
  const taps = digits.map((d) => String(d));
  taps.push('go'); // موتور با tap روی go تلاش را می‌بندد و attempt را با idem خودش می‌فرستد
  let i = 0;
  const step = () => {
    const stage = state.stage;
    if (!stage || !stage.isConnected || i >= taps.length) return;
    const el = stage.querySelector('.play-span__key[data-key="' + taps[i++] + '"]');
    if (el) el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true }));
    setTimeout(step, RELAY_STEP_MS);
  };
  setTimeout(step, 80);
}

// ── هوک‌هایی که kinds/span.js به اینجا delegate می‌کند ──────────────────────────────

function faNum(n) {
  return String(n).replace(/[0-9]/g, (d) => FA_DIGITS[Number(d)]);
}

// nativeHtml = مارکاپ کامل native از span.js؛ زیر iframe می‌ماند تا fallback و بازخورد train روی آن کار کند.
export function spanMarkup(item, nativeHtml, variant) {
  state.seq = null;
  state.ready = false;
  state.armed = false;
  state.settled = false;
  state.pending = null;
  state.stage = null;

  const stim = item && item.stim && typeof item.stim === 'object' ? item.stim : {};
  const seq = Array.isArray(stim.seq)
    ? stim.seq.filter((d) => Number.isInteger(d) && d >= 0 && d <= 9).slice(0, 9)
    : null;
  if (seq && seq.length) state.seq = seq;
  const pace = Number(stim.pace_ms ?? stim.pace);
  state.paceMs = Number.isFinite(pace) && pace > 0 ? Math.min(1400, Math.max(450, pace > 2 ? pace : pace * 1000)) : 760;
  state.mode = 'forward';
  // برچسب‌ها از والد می‌روند (PROTOCOL-V2.md §3) — همان واژگان native؛ صوت «بهبود» است نه پیش‌نیاز.
  state.labels = variant === 'echo'
    ? {
        watch: 'به دقت گوش کن؛ ارقام را به خاطر بسپار',
        forward: 'رو به جلو',
        backward: 'برعکس',
        recallFor: 'حالا همان ارقام را به همان ترتیب وارد کن',
        recallBack: 'حالا ارقام را از آخر به اول وارد کن',
      }
    : {
        watch: 'به دقت نگاه کن؛ ' + faNum(state.seq ? state.seq.length : 0) + ' رقم می‌آید',
        forward: 'رو به جلو',
        backward: 'برعکس',
        recallFor: 'حالا همان ارقام را به همان ترتیب وارد کن',
        recallBack: 'حالا ارقام را از آخر به اول وارد کن',
      };
  state.audio = variant === 'echo';
  state.digitMs = 200;
  const src = SD_FRAME_SRC_BASE + (variant === 'echo' ? '&variant=echo' : '');

  const iframe =
    '<iframe class="sd-frame" title="تمرین شناختی" src="' + src + '"' +
    ' style="position:absolute;inset:0;width:100%;height:100%;border:0;background:#f4f5fb;' +
    'opacity:0;pointer-events:none;transition:opacity .15s linear;z-index:5" allow="autoplay"></iframe>';
  return '<div class="sd-wrap" style="position:relative">' + nativeHtml + iframe + '</div>';
}

// true = فاز پاسخ با پل مدیریت شد؛ false = fallback native (span.js مسیر native را ادامه می‌دهد)
export function spanBeginInput(stage, spanLen) {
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
export function spanRevealTruth(stage) {
  const frame = stage && stage.querySelector ? stage.querySelector('iframe.sd-frame') : null;
  if (frame) frame.remove();
  state.armed = false;
}
