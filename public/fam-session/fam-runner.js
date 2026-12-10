import { capMinutesOf, childAgeOfUrl } from '../assets/js/session-child-plan.js';

const FA_DIGITS = '۰۱۲۳۴۵۶۷۸۹';
/* موج ۱.۲۷.۱۷۵ — حکم دور ۴: سقف نرم شش فعالیت — برش خانواده هم با صف شش‌آیتی درمانگر هم‌سو شد
   (پیش از این آیتم‌های پنجم و ششم در لینک خانواده بی‌صدا می‌افتادند). */
const MAX_ITEMS = 6;
const LOAD_TIMEOUT_MS = 10000;

export const INTRO_TITLE = 'جلسهٔ بازی برای خانواده';
export const INTRO_HINT = 'هر بازی پس از پایان، خودبه‌خود به بازی بعدی می‌رود؛ اگر پیش رفتید، دکمهٔ «بعدی» را بزنید.';
export const EMPTY_MESSAGE = 'پیوند جلسه کامل نیست — از درمانگر بخواهید پیوند تازه بفرستد.';
export const EXPIRED_MESSAGE = 'پیوند نشست منقضی شد — از درمانگر بخواهید پیوند تازه بفرستد.';
export const FINISH_TITLE = 'همهٔ فعالیت‌ها انجام شد — خسته نباشید!';
export const ACTIVITY_WORD = 'فعالیت';
export const START_LABEL = 'شروع';
export const NEXT_LABEL = 'بعدی';
export const END_LABEL = 'پایان';
export const RESTART_LABEL = 'بازگشت به آغاز';
export const RETRY_LABEL = 'تلاش دوباره';
export const SKIP_LABEL = 'فعالیت بعدی';
export const CAP_PAUSE_TITLE = 'مکث آرام';
export const CAP_PAUSE_MESSAGE = 'این بازی همین‌جا آرام تمام می‌شود؛ بازی بعدی خودش باز می‌شود.';
export const CAP_PAUSE_MS = 30000;

export function faDigits(value) {
  return String(value ?? '').replace(/[0-9]/g, (d) => FA_DIGITS[Number(d)]);
}

export function stepCounterOf(index, total) {
  return `${ACTIVITY_WORD} ${faDigits(index + 1)} از ${faDigits(total)}`;
}

export function railLabelOf(index, total) {
  return index + 1 >= total ? END_LABEL : NEXT_LABEL;
}

export function itemTitleOf(item) {
  const title = item && typeof item === 'object' ? item.n : '';
  return typeof title === 'string' && title.trim() ? title.trim() : ACTIVITY_WORD;
}

function base64UrlDecode(text) {
  const compact = String(text ?? '').replace(/=+$/, '');
  if (!compact || /[^A-Za-z0-9\-_]/.test(compact)) return '';
  const standard = compact.replace(/-/g, '+').replace(/_/g, '/');
  return atob(standard + '='.repeat((4 - (standard.length % 4)) % 4));
}

function utf8Decode(binary) {
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i) & 0xff;
  return new TextDecoder('utf-8').decode(bytes);
}

function utf8Encode(text) {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) binary += String.fromCharCode(bytes[i]);
  return binary;
}

function base64UrlEncode(binary) {
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function validSeqItemOf(item) {
  const u = item && typeof item === 'object' ? item.u : null;
  if (typeof u !== 'string' || !u.startsWith('/')) return null;
  return { n: itemTitleOf(item), u };
}

export function decodeSeq(payload) {
  const compact = typeof payload === 'string' ? payload.trim() : '';
  if (!compact) return null;
  let data;
  try {
    data = JSON.parse(utf8Decode(base64UrlDecode(compact)));
  } catch {
    return null;
  }
  if (!data || typeof data !== 'object' || Array.isArray(data) || data.v !== 1) return null;
  if (!Array.isArray(data.items) || data.items.length === 0) return null;
  const items = [];
  for (const item of data.items.slice(0, MAX_ITEMS)) {
    const valid = validSeqItemOf(item);
    if (!valid) return null;
    items.push(valid);
  }
  return { v: 1, items };
}

export function encodeSeq(seq) {
  if (!seq || typeof seq !== 'object' || seq.v !== 1 || !Array.isArray(seq.items)) return '';
  const items = [];
  for (const item of seq.items.slice(0, MAX_ITEMS)) {
    const valid = validSeqItemOf(item);
    if (!valid) return '';
    items.push(valid);
  }
  if (items.length === 0) return '';
  return base64UrlEncode(utf8Encode(JSON.stringify({ v: 1, items })));
}

function safeDecodeComponent(value) {
  try {
    return decodeURIComponent(value);
  } catch {
    return '';
  }
}

export function parseSeqQuery(search) {
  const m = /[?&]seq=([^&]*)/.exec(String(search ?? ''));
  return m ? decodeSeq(safeDecodeComponent(m[1])) : null;
}

function withEmbedParams(src) {
  const hashAt = src.indexOf('#');
  const head = hashAt === -1 ? src : src.slice(0, hashAt);
  const tail = hashAt === -1 ? '' : src.slice(hashAt);
  const queryAt = head.indexOf('?');
  if (queryAt === -1) return `${head}?embed=1&theme=dark${tail}`;
  if (/(?:^|&)embed=/.test(head.slice(queryAt + 1))) return src;
  return `${head}&embed=1&theme=dark${tail}`;
}

export function frameSrcForItem(u) {
  const src = typeof u === 'string' ? u : '';
  if (!src.startsWith('/')) return '';
  if (!src.startsWith('/arcade/')) return src;
  return withEmbedParams(src);
}

const state = { seq: null, index: 0, view: 'idle', ready: false, loadDone: false, loadTimer: 0, capTimer: 0, root: null, railBtn: null };

function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs ?? {})) {
    if (value === null || value === undefined) continue;
    if (key === 'text') { node.textContent = value; continue; }
    if (key.slice(0, 2) === 'on' && typeof value === 'function') { node.addEventListener(key.slice(2), value); continue; }
    node.setAttribute(key, value);
  }
  for (const child of children.flat(Infinity)) {
    if (child === null || child === undefined || child === false) continue;
    node.append(child);
  }
  return node;
}

function clearWatchdog() {
  if (state.loadTimer) {
    clearTimeout(state.loadTimer);
    state.loadTimer = 0;
  }
  if (state.capTimer) {
    clearTimeout(state.capTimer);
    state.capTimer = 0;
  }
}

function scheduleWatchdog(index) {
  clearWatchdog();
  state.loadDone = false;
  state.loadTimer = setTimeout(() => {
    state.loadTimer = 0;
    if (state.view === 'run' && state.index === index && !state.loadDone) showExpired();
  }, LOAD_TIMEOUT_MS);
}

function showCard(role, ...children) {
  state.root.replaceChildren(
    el('div', { class: 'frs__stage' },
      el('section', { class: 'frs__card', role }, ...children)));
}

function showEmpty() {
  state.view = 'empty';
  clearWatchdog();
  showCard('alert',
    el('h1', { class: 'frs__title', text: INTRO_TITLE }),
    el('p', { class: 'frs__msg frs__msg--alert', text: EMPTY_MESSAGE }));
}

function showIntro() {
  state.view = 'intro';
  clearWatchdog();
  const items = state.seq.items.map((item, i) =>
    el('li', { class: 'frs__list-item', text: `${faDigits(i + 1)}. ${itemTitleOf(item)}` }));
  showCard(null,
    el('h1', { class: 'frs__title', text: INTRO_TITLE }),
    el('ol', { class: 'frs__list' }, items),
    el('p', { class: 'frs__hint', text: INTRO_HINT }),
    el('div', { class: 'frs__actions' },
      el('button', { class: 'frs__btn frs__btn--primary', type: 'button', text: START_LABEL, onclick: startRun })));
}

function showFinish() {
  state.view = 'finish';
  clearWatchdog();
  showCard(null,
    el('h1', { class: 'frs__title', text: FINISH_TITLE }),
    el('div', { class: 'frs__actions' },
      el('button', { class: 'frs__btn frs__btn--primary', type: 'button', text: RESTART_LABEL, onclick: restart })));
}

function showCapPause() {
  state.view = 'cap';
  clearWatchdog();
  showCard(null,
    el('h1', { class: 'frs__title', text: CAP_PAUSE_TITLE }),
    el('p', { class: 'frs__msg', text: CAP_PAUSE_MESSAGE }),
    el('div', { class: 'frs__actions' },
      el('button', { class: 'frs__btn frs__btn--primary', type: 'button', text: NEXT_LABEL, onclick: goNext })));
  state.capTimer = setTimeout(() => {
    state.capTimer = 0;
    if (state.view === 'cap') goNext();
  }, CAP_PAUSE_MS);
}

function scheduleCapPause(index, item) {
  const age = childAgeOfUrl(item && typeof item === 'object' ? item.u : null);
  const minutes = capMinutesOf(age, null, 'main');
  if (!Number.isInteger(minutes) || minutes <= 0) return;
  if (index + 1 >= state.seq.items.length) return;
  state.capTimer = setTimeout(() => {
    state.capTimer = 0;
    if (state.view === 'run' && state.index === index) showCapPause();
  }, minutes * 60000);
}

function showExpired() {
  if (state.view === 'expired') return;
  clearWatchdog();
  const hasNext = Boolean(state.seq) && state.index + 1 < state.seq.items.length;
  state.view = 'expired';
  showCard('alert',
    el('p', { class: 'frs__msg frs__msg--alert', text: EXPIRED_MESSAGE }),
    el('div', { class: 'frs__actions' },
      el('button', { class: 'frs__btn frs__btn--primary', type: 'button', text: RETRY_LABEL, onclick: retryStep }),
      hasNext ? el('button', { class: 'frs__btn frs__btn--ghost', type: 'button', text: SKIP_LABEL, onclick: goNext }) : null));
}

function goStep(index) {
  if (!state.seq || state.seq.items.length === 0) { showEmpty(); return; }
  clearWatchdog();
  const items = state.seq.items;
  const idx = Math.max(0, Math.min(index, items.length - 1));
  state.index = idx;
  state.ready = false;
  state.railBtn = null;
  state.view = 'run';
  const item = items[idx];
  const frame = el('iframe', {
    class: 'frs__frame',
    src: frameSrcForItem(item.u),
    title: stepCounterOf(idx, items.length),
    allow: 'fullscreen; autoplay'
  });
  frame.addEventListener('load', () => {
    if (state.index === idx && state.view === 'run') {
      state.loadDone = true;
      clearWatchdog();
    }
  });
  const railBtn = el('button', {
    class: 'frs__btn frs__btn--primary frs__rail-btn',
    type: 'button',
    text: railLabelOf(idx, items.length),
    onclick: goNext
  });
  state.railBtn = railBtn;
  state.root.replaceChildren(
    el('div', { class: 'frs__run' },
      frame,
      el('div', { class: 'frs__topbar' },
        el('span', { class: 'frs__topbar-label', text: `${stepCounterOf(idx, items.length)} — ${itemTitleOf(item)}` })),
      el('div', { class: 'frs__rail' }, railBtn)));
  scheduleWatchdog(idx);
  scheduleCapPause(idx, item);
}

function startRun() {
  if (!state.seq) return;
  goStep(0);
}

function goNext() {
  if (!state.seq) return;
  if (state.index + 1 < state.seq.items.length) goStep(state.index + 1);
  else showFinish();
}

function retryStep() {
  if (!state.seq) return;
  goStep(state.index);
}

function restart() {
  if (!state.seq) return;
  showIntro();
}

function markReady() {
  state.ready = true;
  if (state.view === 'run' && state.railBtn) state.railBtn.classList.add('frs__rail-btn--ready');
}

function onWindowMessage(event) {
  if (event.origin !== location.origin) return;
  const data = event.data;
  if (!data || typeof data !== 'object') return;
  if (data.type === 'seq_expired') {
    if (state.view === 'run') showExpired();
    return;
  }
  if (data.type === 'seq_done' && state.view === 'run' && data.index === state.index) {
    markReady();
    if (state.index + 1 < state.seq.items.length) goStep(state.index + 1);
  }
}

function boot() {
  if (typeof document === 'undefined' || typeof window === 'undefined') return;
  const root = document.getElementById('fam-root');
  if (!root) return;
  state.root = root;
  root.classList.add('frs');
  window.addEventListener('message', onWindowMessage);
  const seq = parseSeqQuery(location.search);
  if (seq) {
    state.seq = seq;
    showIntro();
  } else {
    showEmpty();
  }
}

boot();
