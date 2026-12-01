import { onCLS, onFCP, onINP, onLCP, onTTFB } from '../vendor/web-vitals.attribution.js';

const ENDPOINT = '/public/rum';
const MAX_BEACONS = 8;

let sent = 0;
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
    device_memory: typeof navigator.deviceMemory === 'number' ? navigator.deviceMemory : null,
    prm,
    theme
  };
}

function send(metric) {
  if (sent >= MAX_BEACONS) return;
  sent += 1;
  const event = {
    metric: metric.name,
    value: Math.round(metric.value * 1000) / 1000,
    rating: metric.rating,
    nav_id: typeof metric.navigationId === 'string' && metric.navigationId ? metric.navigationId.slice(0, 64) : navId,
    ...contextOf()
  };
  const payload = JSON.stringify({ events: [event] });
  try {
    if (navigator.sendBeacon && navigator.sendBeacon(ENDPOINT, new Blob([payload], { type: 'application/json' }))) return;
  } catch {}
  try {
    fetch(ENDPOINT, { method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json' }, body: payload }).catch(() => {});
  } catch {}
}

export function initRum() {
  try {
    onTTFB(send);
    onFCP(send);
    onLCP(send);
    onCLS(send);
    onINP(send);
  } catch {}
}
