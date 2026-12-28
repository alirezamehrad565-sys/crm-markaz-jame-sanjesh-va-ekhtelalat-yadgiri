import { onCLS, onFCP, onINP, onLCP, onTTFB } from '../vendor/web-vitals.attribution.js';

const ENDPOINT = '/public/rum';
const MAX_EVENTS = 16;
const FLUSH_SIZE = 5;
const FLUSH_DELAY_MS = 1500;

let buffer = [];
let sent = 0;
let timer = 0;
let navId = '';
try {
  navId = crypto.randomUUID ? crypto.randomUUID() : `nav-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
} catch {
  navId = `nav-${Date.now()}`;
}

function contextOf() {
  const conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
  let theme = 'light';
  try { theme = document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light'; } catch {}
  let prm = false;
  try { prm = Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch {}
  return {
    path: (location.pathname + location.hash).slice(0, 300),
    viewport_w: window.innerWidth || 0,
    viewport_h: window.innerHeight || 0,
    conn: conn && conn.effectiveType ? String(conn.effectiveType).slice(0, 20) : null,
    device_memory: typeof navigator.deviceMemory === 'number' ? Math.round(navigator.deviceMemory) : null,
    prm,
    theme
  };
}

// batch (موج ۱.۳۰.۱۳ — کاهش مصرف منابع): به‌جای یک beacon به‌ازای هر متریک (۵ فراخوانی
// ورکر + ۵ INSERT در هر بارگیری صفحه)، رویدادها انباشته و در یک beacon ارسال می‌شوند —
// فلاش با تأخیر کوتاه، پرشدن دسته، یا رفتن تب به پس‌زمینه/بستن صفحه. سرور تا ۱۰ رویداد
// در هر درخواست می‌پذیرد؛ FLUSH_SIZE=۵ بدنه را زیر سقف ۴۰۹۶ بایت نگه می‌دارد.
function flush() {
  if (timer) { clearTimeout(timer); timer = 0; }
  while (buffer.length > 0) {
    const events = buffer.splice(0, FLUSH_SIZE);
    const payload = JSON.stringify({ events });
    let queued = false;
    try {
      queued = Boolean(navigator.sendBeacon && navigator.sendBeacon(ENDPOINT, new Blob([payload], { type: 'application/json' })));
    } catch {}
    if (!queued) {
      try {
        fetch(ENDPOINT, { method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json' }, body: payload }).catch(() => {});
        queued = true;
      } catch {}
    }
    if (!queued) {
      timer = setTimeout(flush, FLUSH_DELAY_MS); // دستهٔ مانده در فرصت بعدی فلاش شود
      break;
    }
  }
}

function send(metric) {
  if (sent >= MAX_EVENTS) return;
  sent += 1;
  const event = {
    metric: metric.name,
    value: Math.round(metric.value * 1000) / 1000,
    rating: metric.rating,
    nav_id: typeof metric.navigationId === 'string' && metric.navigationId ? metric.navigationId.slice(0, 64) : navId,
    ...contextOf()
  };
  buffer.push(event);
  if (buffer.length >= FLUSH_SIZE) flush();
  else if (!timer) timer = setTimeout(flush, FLUSH_DELAY_MS);
}

export function initRum() {
  try {
    document.addEventListener('visibilitychange', () => { if (document.hidden) flush(); });
    addEventListener('pagehide', flush);
  } catch {}
  try {
    onTTFB(send);
    onFCP(send);
    onLCP(send);
    onCLS(send);
    onINP(send);
  } catch {}
}
