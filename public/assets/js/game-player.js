/*
  game-player.js — پخش‌کنندهٔ تمام‌صفحهٔ درون‌اپی تمرین‌ها (موج یکدست‌سازی کارت‌های بانک بازی‌ها)
  هر کارتِ قابل‌اجرا در بانک بازی‌ها با «شروع تمرین» همین لایه را روی خود اپ باز می‌کند؛
  لانچ بازی با window.open یا تب تازه حذف شده است (فقط مستندات راهنما استثناست).
  iframe هم‌مبدأ: /arcade/* و /m/:token و /play/sd با CSP frame-ancestors 'self' قابل فریم‌شدن‌اند.
  کلاس‌های gplayer__* قرارداد با لایهٔ استایل است — بدون هماهنگی تغییر ندهید.
*/

import { fa } from './format.js';
import { el, icon } from './ui.js';

/* ---------- توابع خالص (در مرورگر و Node یکی) ---------- */

/** ساعت mm:ss با ارقام فارسی — مثلا ۶۵ ثانیه → «۰۱:۰۵» */
export function formatClock(totalSeconds) {
  const t = Number.isFinite(totalSeconds) ? Math.max(0, Math.floor(totalSeconds)) : 0;
  const mm = String(Math.floor(t / 60)).padStart(2, '0');
  const ss = String(t % 60).padStart(2, '0');
  return fa(`${mm}:${ss}`);
}

/** آدرس پخشِ فعالیت آرکید در قالب جاسازی‌شونده — اسلاگ سفارشی‌شدهٔ ASCII و خط‌تیره */
export function arcadePlayerSrc(slug) {
  if (typeof slug !== 'string' || !/^[a-z0-9-]+$/i.test(slug)) {
    throw new Error('اسلاگ نامعتبر');
  }
  return `/arcade/${slug}/?embed=1&theme=dark`;
}

/** آدرس پخشِ تمرین سیناپس‌دوجو از مسیر پل استاندارد /arcade/sd-<id>-fa */
export function sdPlayerSrc(id) {
  if (typeof id !== 'string' || !/^[a-zA-Z0-9]{1,32}$/.test(id)) {
    throw new Error('شناسهٔ تمرین نامعتبر');
  }
  return `/arcade/sd-${id}-fa/?embed=1&theme=dark`;
}

/* ---------- پیاده‌سازی مرورگر: ساخت DOM، شنونده‌ها و وضعیت پخش ---------- */
let implOpen = null;
let implClose = null;

if (typeof document === 'undefined') {
  /* تست Node — فقط توابع خالص بالا ایمپورت می‌شوند؛ کد DOM اجرا نمی‌شود */
} else {
  let root = null;
  let timerId = null;
  let elapsed = 0;
  let timeEl = null;
  let fsBtn = null;
  let prevFocus = null;
  let onCloseCb = null;
  let onKeydown = null;
  let onFsChange = null;
  /* شنوندهٔ ESC روی سند فریم (هم‌مبدأ) — مرجع سند و تابع برای برداشتن در بستن */
  let frameDoc = null;
  let frameKeydown = null;

  function setFsIcon(on) {
    if (!fsBtn || !fsBtn.isConnected) return;
    fsBtn.replaceChildren(icon(on ? 'minimize' : 'maximize', 15));
  }

  function toggleFs() {
    if (document.fullscreenElement === root) {
      if (document.exitFullscreen) document.exitFullscreen().catch(() => {});
    } else if (root && root.requestFullscreen) {
      root.requestFullscreen().catch(() => {});
    }
  }

  function closePlayer() {
    if (!root) return; /* ای‌دیم‌پوتنت — وقتی پخش‌کننده‌ای باز نیست بی‌اثر است */
    if (timerId) { clearInterval(timerId); timerId = null; }
    if (onKeydown) document.removeEventListener('keydown', onKeydown);
    if (onFsChange) document.removeEventListener('fullscreenchange', onFsChange);
    if (frameDoc && frameKeydown) {
      try { frameDoc.removeEventListener('keydown', frameKeydown); } catch (e) { /* سند فریم از دسترس خارج شده */ }
    }
    if (document.fullscreenElement === root && document.exitFullscreen) {
      document.exitFullscreen().catch(() => {});
    }
    root.remove();
    document.documentElement.classList.remove('gplayer-host');
    if (prevFocus && prevFocus.isConnected && typeof prevFocus.focus === 'function') prevFocus.focus();
    const cb = onCloseCb;
    root = null;
    timerId = null;
    elapsed = 0;
    timeEl = null;
    fsBtn = null;
    prevFocus = null;
    onCloseCb = null;
    onKeydown = null;
    onFsChange = null;
    frameDoc = null;
    frameKeydown = null;
    cb?.();
  }

  function openPlayer(opts = {}) {
    const { title, chip = null, chipCls = null, src, onOpen, onClose } = opts;
    if (!title) throw new Error('عنوان تمرین لازم است');
    if (!src) throw new Error('آدرس تمرین لازم است');
    closePlayer(); /* هر لحظه فقط یک پخش‌کننده — بازکردن دوباره اول قبلی را می‌بندد */

    elapsed = 0;
    onCloseCb = typeof onClose === 'function' ? onClose : null;
    prevFocus = document.activeElement;

    const time = el('b', { class: 'gplayer__time' }, formatClock(0));
    timeEl = time;

    const backBtn = el('button', {
      class: 'gplayer__back btn btn--ghost btn--sm', type: 'button',
      'aria-label': 'بازگشت به بانک بازی‌ها',
      onclick: () => closePlayer()
    }, icon('chevR', 15), 'بازگشت');

    const meta = el('div', { class: 'gplayer__meta' },
      el('span', { class: 'gplayer__title' }, title),
      chip ? el('span', { class: 'gmk-chip' + (chipCls ? ' ' + chipCls : '') },
        el('span', { class: 'gmk-chip__dot', 'aria-hidden': 'true' }), chip) : null
    );

    fsBtn = el('button', {
      class: 'gplayer__fs btn btn--ghost btn--sm', type: 'button',
      'aria-label': 'تمام‌صفحه', onclick: toggleFs
    }, icon('maximize', 15));

    const frame = el('iframe', {
      class: 'gplayer__frame', src, title,
      allow: 'fullscreen; autoplay'
    });
    const loading = el('div', { class: 'gplayer__loading' },
      el('span', { class: 'gplayer__spin', 'aria-hidden': 'true' }),
      'در حال بارگذاری تمرین…');
    frame.addEventListener('load', () => {
      loading.remove();
      /* ESC داخل فریم هم‌مبدأ: تمرین‌ها فوکوس کیبورد را به داخل iframe می‌برند و Escape
         به سند والد نمی‌رسد — پس بعد از بارگذاری روی سند خودِ فریم هم گوش می‌دهیم.
         دسترسی به contentDocument فقط در فریم هم‌مبدأ ممکن است؛ با گارد null و try
         (صفحهٔ خطای هم‌مبدأ هم سند دارد و بی‌خطر است). شنونده در closePlayer برداشته
         می‌شود؛ بارگذاری مجدد فریم، شنوندهٔ سند قبلی را پیش از اتصال تازه برمی‌دارد. */
      try {
        if (frameDoc && frameKeydown) frameDoc.removeEventListener('keydown', frameKeydown);
        const fdoc = frame.contentDocument;
        if (fdoc && typeof fdoc.addEventListener === 'function') {
          frameKeydown = (e) => { if (e.key === 'Escape') closePlayer(); };
          fdoc.addEventListener('keydown', frameKeydown);
          frameDoc = fdoc;
        }
      } catch (e) { /* سند فریم در دسترس نیست؛ ESC سند والد همچنان کار می‌کند */ }
    });

    root = el('div', {
      class: 'gplayer', role: 'dialog', 'aria-modal': 'true',
      'aria-label': `تمرین — ${title}`, 'data-open': '1'
    },
      el('div', { class: 'gplayer__bar' }, backBtn, meta,
        el('span', { class: 'gplayer__timer', role: 'timer', 'aria-label': 'زمان سپری‌شده' }, icon('clock', 14), time),
        fsBtn),
      el('div', { class: 'gplayer__stage' }, frame, loading)
    );

    document.body.appendChild(root);
    document.documentElement.classList.add('gplayer-host'); /* قلاب قفل اسکرول در استایل */

    /* تایمر فقط تا وقتی پخش‌کننده باز است تیک می‌خورد */
    timerId = setInterval(() => {
      elapsed += 1;
      if (timeEl && timeEl.isConnected) timeEl.textContent = formatClock(elapsed);
    }, 1000);

    onKeydown = (e) => { if (e.key === 'Escape') closePlayer(); };
    document.addEventListener('keydown', onKeydown);

    onFsChange = () => setFsIcon(document.fullscreenElement === root);
    document.addEventListener('fullscreenchange', onFsChange);

    backBtn.focus();
    onOpen?.();
  }

  implOpen = openPlayer;
  implClose = closePlayer;
}

/** بازکردن پخش‌کنندهٔ تمام‌صفحهٔ تمرین — opts: { title, chip, chipCls, src, onOpen, onClose } */
export function openGamePlayer(opts) {
  if (!implOpen) throw new Error('پخش‌کنندهٔ تمرین فقط در مرورگر در دسترس است');
  return implOpen(opts);
}

/** بستن پخش‌کننده — وقتی باز نیست بی‌اثر است */
export function closeGamePlayer() {
  if (!implClose) return;
  return implClose();
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { formatClock, arcadePlayerSrc, sdPlayerSrc };
}
