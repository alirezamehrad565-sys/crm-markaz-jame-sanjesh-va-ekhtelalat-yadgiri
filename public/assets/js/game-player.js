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

/** ساعت mm:ss با ارقام فارسی — مثلا ۶۵ ثانیه → «۰۱:۰۵» (دیگر در کروم پخش‌کننده استفاده نمی‌شود؛ صادره می‌ماند تا ایمپورت‌های موجود نشکنند) */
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
  let backBtn = null;
  let hintEl = null;
  let armTimerId = null;
  let armedAt = 0;
  let prevFocus = null;
  let onCloseCb = null;
  let onKeydown = null;
  /* شنوندهٔ ESC روی سند فریم (هم‌مبدأ) — مرجع سند و تابع برای برداشتن در بستن */
  let frameDoc = null;
  let frameKeydown = null;

  /* کروم آرام: خروج دومرتازه — یک مهلت تأیید ۲٫۵ ثانیه‌ای با یک مهلت زمانی واحد برای بازگشت به حالت آیکونی */
  const ARM_MS = 2500;
  const HINT_TEXT = 'دوباره لمس کنید تا خارج شوید';

  function disarmExit() {
    if (armTimerId) { clearTimeout(armTimerId); armTimerId = null; }
    armedAt = 0;
    if (root) root.removeAttribute('data-arm');
    if (hintEl) hintEl.textContent = '';
  }

  function onBackTap() {
    if (!root) return;
    /* لمس دوم در مهلت تأیید (۲٫۵ ثانیه) — خروج */
    if (armedAt && Date.now() - armedAt <= ARM_MS) {
      closePlayer();
      return;
    }
    /* لمس نخست: دکمه به pill راهنما باز می‌شود و ناحیهٔ زنده همین حالا اعلام می‌کند */
    armedAt = Date.now();
    root.setAttribute('data-arm', '1');
    if (hintEl) hintEl.textContent = HINT_TEXT;
    if (armTimerId) clearTimeout(armTimerId); /* هر لمس مهلت تازه می‌سازد — فقط یک مهلت زمانی در هر لحظه */
    armTimerId = setTimeout(disarmExit, ARM_MS);
  }

  function closePlayer() {
    if (!root) return; /* ای‌دیم‌پوتنت — وقتی پخش‌کننده‌ای باز نیست بی‌اثر است */
    disarmExit(); /* مهلت تأیید خروج همیشه با بسته‌شدن لغو می‌شود */
    if (onKeydown) document.removeEventListener('keydown', onKeydown);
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
    backBtn = null;
    hintEl = null;
    prevFocus = null;
    onCloseCb = null;
    onKeydown = null;
    frameDoc = null;
    frameKeydown = null;
    cb?.();
  }

  function openPlayer(opts = {}) {
    /* opts: { title, chip, chipCls, src, onOpen, onClose } — chip/chipCls برای سازگاری فراخوانی‌ها پذیرفته
       می‌شوند اما دیگر در کروم نمایش داده نمی‌شوند (کروم آرام: فقط دکمهٔ بازگشت؛ بدون عنوان، چیپ و تایمر) */
    const { title, src, onOpen, onClose } = opts;
    if (!title) throw new Error('عنوان تمرین لازم است');
    if (!src) throw new Error('آدرس تمرین لازم است');
    closePlayer(); /* هر لحظه فقط یک پخش‌کننده — بازکردن دوباره اول قبلی را می‌بندد */

    onCloseCb = typeof onClose === 'function' ? onClose : null;
    prevFocus = document.activeElement;

    backBtn = el('button', {
      class: 'gplayer__back', type: 'button',
      'aria-label': 'بازگشت',
      onclick: onBackTap
    }, icon('chevR', 16));

    /* ناحیهٔ زندهٔ اعلام خروج دومرتازه — متن فقط هنگام مسلح‌شدن ست می‌شود تا صفحه‌خوان همان لحظه اعلام کند */
    hintEl = el('span', { class: 'gplayer__backhint', role: 'status', 'aria-live': 'polite' });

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
      el('div', { class: 'gplayer__chrome' }, backBtn, hintEl),
      el('div', { class: 'gplayer__stage' }, frame, loading)
    );

    document.body.appendChild(root);
    document.documentElement.classList.add('gplayer-host'); /* قلاب قفل اسکرول در استایل */

    /* تمام‌صفحهٔ خودکار — در جریان کلیک واقعی کاربر مجاز است؛ خطا بی‌صدا نادیده گرفته می‌شود
       (مرورگر اجازه نداد پخش‌کننده داخل صفحهٔ عادی می‌ماند؛ ESC و دکمهٔ بازگشت مسیر خروج‌اند) */
    try {
      if (root.requestFullscreen) root.requestFullscreen().catch(() => {});
    } catch (e) { /* پشتیبانی تمام‌صفحه در دسترس نیست — بی‌اهمیت */ }

    onKeydown = (e) => { if (e.key === 'Escape') closePlayer(); };
    document.addEventListener('keydown', onKeydown);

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
