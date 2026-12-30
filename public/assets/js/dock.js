import { session } from './api.js';
import { el, openModal, icon, motionOK } from './ui.js';

const DOCK_ITEMS = [
  { hash: '#/dashboard', label: 'امروز', icon: 'dashboard', badge: true },
  { hash: '#/appointments', label: 'تقویم', icon: 'calendar' },
  { hash: '#/students', label: 'پرونده‌ها', icon: 'student' },
  { hash: '#/exercises', label: 'تمرین‌ها', icon: 'grid' },
  { hash: '#/reports', label: 'آمار من', icon: 'trendingUp' }
];

const MORE_ITEMS = [
  { hash: '#/waitlist', label: 'لیست انتظار', icon: 'waitlist' },
  { hash: '#/screening', label: 'سنجش روزانه', icon: 'checklist' },
  { hash: '#/treatment-plans', label: 'طرح درمان', icon: 'clipboard' },
  { hash: '#/games', label: 'بازی‌های تعاملی', icon: 'gamepad' },
  { hash: '#/case-event-types', label: 'فرم‌ها و پرسش‌نامه‌ها', icon: 'timeline' },
  { hash: '#/settings', label: 'تنظیمات', icon: 'settings' },
  { hash: '#/bug-report', label: 'گزارش به پشتیبانی', icon: 'bug' }
];

/* آستانهٔ فشار طولانی به سبک تلگرام — نگه‌داشتن روی «بیشتر» */
const LONGPRESS_MS = 420;

function pathOf(hash) {
  return String(hash || '').replace(/^#\/?/, '').split('?')[0];
}

function isActive(item, path) {
  const target = pathOf(item.hash);
  return path === target || path.startsWith(`${target}/`);
}

function go(item) {
  if (location.hash === item.hash) return;
  location.hash = item.hash;
}

/* پرش ایکون به سبک دک تلگرام: رشد کوتاه و بازگشتِ فنری — بازخورد لمسی بدون haptic.
   با Web Animations API اجرا می‌شود (نه transition CSS) و پیش از هر اجرا گارد حرکت‌کاهشی چک می‌شود */
function bounceIcon(ico) {
  if (!motionOK(ico)) return;
  ico.animate(
    [
      { transform: 'scale(1)' },
      { transform: 'scale(1.16)', offset: 0.35 },
      { transform: 'scale(0.94)', offset: 0.72 },
      { transform: 'scale(1)' }
    ],
    { duration: 340, easing: 'ease-out' }
  );
}

/* شبکهٔ گزینه‌های «بیشتر» — یک منبع واحد برای شیت کامل و منوی سریع شناور */
function moreGrid(onPick) {
  return el(
    'div',
    { class: 'dock-more' },
    MORE_ITEMS.map((item) =>
      el(
        'button',
        {
          class: 'dock-more__item',
          type: 'button',
          role: 'menuitem',
          onclick: () => onPick(item)
        },
        icon(item.icon, 20),
        el('span', {}, item.label)
      )
    )
  );
}

/* — منوی سریع شناور بالای دکمهٔ «بیشتر» (الگوی فشار طولانی تلگرام) —
   یک نمونهٔ سراسری؛ باز/بسته با toggle؛ Esc و بیرون‌کلیک می‌بندد */
let popEl = null;
let popTrigger = null;

function closeQuickPop() {
  if (!popEl) return;
  popEl.remove();
  popEl = null;
  if (popTrigger) {
    popTrigger.setAttribute('aria-expanded', 'false');
    popTrigger = null;
  }
  document.removeEventListener('pointerdown', onPopOutside, true);
  document.removeEventListener('keydown', onPopKeydown, true);
}

function onPopOutside(e) {
  if (!popEl) return;
  if (popEl.contains(e.target) || popTrigger?.contains(e.target)) return;
  closeQuickPop();
}

function onPopKeydown(e) {
  if (!popEl) return;
  if (e.key === 'Escape') {
    e.preventDefault();
    const trigger = popTrigger;
    closeQuickPop();
    trigger?.focus();
    return;
  }
  if (e.key !== 'Tab') return;
  const items = [...popEl.querySelectorAll('button')];
  if (!items.length) return;
  const idx = items.indexOf(document.activeElement);
  if (e.shiftKey && idx <= 0) {
    e.preventDefault();
    items[items.length - 1].focus();
  } else if (!e.shiftKey && (idx === -1 || idx === items.length - 1)) {
    e.preventDefault();
    items[0].focus();
  }
}

function openQuickPop(trigger) {
  if (popEl) {
    const wasConnected = popEl.isConnected;
    closeQuickPop();
    if (wasConnected) return; /* toggle واقعی؛ نمونهٔ جداشدهٔ بیرونی فقط پاک‌سازی می‌شود */
  }
  popEl = el('div', { class: 'dock-pop', role: 'menu', 'aria-label': 'بخش‌های دیگر' }, moreGrid((item) => {
    closeQuickPop();
    go(item);
  }));
  document.body.appendChild(popEl);

  /* لنگرگیری: مرکز افقی دکمهٔ «بیشتر»، بسته به عرض صفحه؛ فاصلهٔ ۱۰px از لبهٔ بالایی دک */
  const r = trigger.getBoundingClientRect();
  const pr = popEl.getBoundingClientRect();
  const top = Math.max(8, Math.round(r.top - pr.height - 10));
  const left = Math.max(
    8,
    Math.min(
      Math.round(r.left + r.width / 2 - pr.width / 2),
      Math.round(window.innerWidth - pr.width - 8)
    )
  );
  popEl.style.left = `${left}px`;
  popEl.style.top = `${top}px`;

  popTrigger = trigger;
  popTrigger.setAttribute('aria-expanded', 'true');
  document.addEventListener('pointerdown', onPopOutside, true);
  document.addEventListener('keydown', onPopKeydown, true);

  const first = popEl.querySelector('button');
  if (first) first.focus();

  if (motionOK(popEl)) {
    popEl.animate(
      [
        { opacity: 0, transform: 'scale(0.95) translateY(6px)' },
        { opacity: 1, transform: 'none' }
      ],
      { duration: 160, easing: 'ease-out' }
    );
  }
}

function openMoreSheet() {
  const sheet = openModal({
    title: 'بخش‌های دیگر',
    body: moreGrid((item) => {
      sheet.close();
      go(item);
    })
  });
}

/* سیم‌کشی «بیشتر»: کلیک = شیت کامل، فشار طولانی/راست‌کلیک = منوی سریع شناور.
   حرکت انگشت (>۸px) یا رهاکردن زودهنگام، فشار طولانی را لغو می‌کند تا با اسکرول اشتباه نشود */
function wireQuickPop(moreBtn) {
  let lpTimer = 0;
  let lpStart = null;
  let lpConsumed = false;
  const cancelLp = () => {
    clearTimeout(lpTimer);
    lpTimer = 0;
  };
  moreBtn.addEventListener('click', () => {
    if (lpConsumed) {
      lpConsumed = false; /* فشار طولانی خودش منوی سریع را باز کرده — کلیک پسماند خنثی */
      return;
    }
    openMoreSheet();
  });
  moreBtn.addEventListener('pointerdown', (e) => {
    if (e.button && e.button !== 0) return; /* راست‌کلیک مسیر خودش را دارد */
    lpConsumed = false;
    lpStart = { x: e.clientX, y: e.clientY };
    cancelLp();
    lpTimer = setTimeout(() => {
      lpTimer = 0;
      lpConsumed = true;
      openQuickPop(moreBtn);
    }, LONGPRESS_MS);
  });
  /* فعال‌سازی کیبوردی (Enter/Space) بدون pointerdown است — پرچمِ پسماند فشار طولانی را پاک کن */
  moreBtn.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') lpConsumed = false;
  });
  moreBtn.addEventListener('pointermove', (e) => {
    if (!lpTimer || !lpStart) return;
    if (Math.hypot(e.clientX - lpStart.x, e.clientY - lpStart.y) > 8) cancelLp();
  });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach((t) => moreBtn.addEventListener(t, cancelLp));
  moreBtn.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    if (lpConsumed) {
      lpConsumed = false; /* فشار طولانی لمسی، contextmenu مرورگر را هم می‌سازد — دوبار باز نشود */
      return;
    }
    openQuickPop(moreBtn);
  });
}

/* یک آیتم دک — سازندهٔ واحد برای پنج مقصد اصلی */
function dockItem(item, badge) {
  return el(
    'button',
    {
      class: 'dock__item',
      type: 'button',
      dataset: { nav: item.hash },
      onclick: () => go(item)
    },
    el('span', { class: 'dock__ico', 'aria-hidden': 'true' }, icon(item.icon, 21)),
    el('span', { class: 'dock__label' }, item.label),
    item.badge ? badge : null
  );
}

export function installDock() {
  if (session.user?.role !== 'therapist') return;
  if (document.querySelector('.dock')) return;
  document.body.classList.add('dock-mode');

  const nav = el('nav', { class: 'dock', 'aria-label': 'ناوبری اصلی' });
  const ind = el('span', { class: 'dock__ind', hidden: true, 'aria-hidden': 'true' });
  const badge = el('span', { class: 'dock__badge', hidden: true });
  const moreBtn = el(
    'button',
    {
      class: 'dock__item',
      type: 'button',
      'aria-haspopup': 'dialog',
      'aria-expanded': 'false'
    },
    el('span', { class: 'dock__ico', 'aria-hidden': 'true' }, icon('dots', 21)),
    el('span', { class: 'dock__label' }, 'بیشتر')
  );
  wireQuickPop(moreBtn);

  nav.replaceChildren(ind, ...DOCK_ITEMS.map((item) => dockItem(item, badge)), moreBtn);

  let lastActiveKey = null;
  const sync = () => {
    const path = pathOf(location.hash);
    let activeBtn = null;
    nav.querySelectorAll('.dock__item[data-nav]').forEach((btn) => {
      const item = DOCK_ITEMS.find((i) => i.hash === btn.dataset.nav);
      const on = item ? isActive(item, path) : false;
      if (on) activeBtn = btn;
      btn.classList.toggle('is-active', on);
      if (on) btn.setAttribute('aria-current', 'page');
      else btn.removeAttribute('aria-current');
    });
    const inMore = !activeBtn && MORE_ITEMS.some((item) => isActive(item, path));
    moreBtn.classList.toggle('is-active', inMore);
    if (inMore) moreBtn.setAttribute('aria-current', 'page');
    else moreBtn.removeAttribute('aria-current');

    /* پرش ایکون فقط هنگام تغییر مقصد — نه در نخستین ترسیم */
    const target = activeBtn ?? (inMore ? moreBtn : null);
    const key = target ? (target.dataset.nav ?? '__more__') : null;
    if (key && lastActiveKey !== null && key !== lastActiveKey) {
      bounceIcon(target?.querySelector('.dock__ico'));
    }
    if (key) lastActiveKey = key;

    // نشانگر لغزنده: یک قرصِ نرم پشت ایکون آیتم فعال می‌لغزد (مختصات واقعی — امن در RTL)
    const ico = target?.querySelector('.dock__ico');
    if (!target || !ico) {
      ind.hidden = true;
      return;
    }
    const navR = nav.getBoundingClientRect();
    const icoR = ico.getBoundingClientRect();
    ind.hidden = false;
    ind.style.translate = `${Math.round(icoR.left - navR.left - 4)}px 0`;
  };

  window.addEventListener('hashchange', sync);
  /* هنگام تغییر اندازه، لنگر منوی سریع کهنه می‌شود — مثل تلگرام بسته می‌شود */
  window.addEventListener('resize', () => {
    sync();
    closeQuickPop();
  });
  document.body.appendChild(nav);
  sync();
  requestAnimationFrame(sync);
}
