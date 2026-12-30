import { session } from './api.js';
import { el, openModal, icon } from './ui.js';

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

function openMoreSheet() {
  const sheet = openModal({
    title: 'بخش‌های دیگر',
    body: el(
      'div',
      { class: 'dock-more' },
      MORE_ITEMS.map((item) =>
        el(
          'button',
          {
            class: 'dock-more__item',
            type: 'button',
            onclick: () => {
              sheet.close();
              go(item);
            }
          },
          icon(item.icon, 20),
          el('span', {}, item.label)
        )
      )
    )
  });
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
    { class: 'dock__item', type: 'button', 'aria-haspopup': 'dialog', onclick: openMoreSheet },
    el('span', { class: 'dock__ico', 'aria-hidden': 'true' }, icon('dots', 21)),
    el('span', { class: 'dock__label' }, 'بیشتر')
  );

  nav.replaceChildren(
    ind,
    ...DOCK_ITEMS.map((item) =>
      el(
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
      )
    ),
    moreBtn
  );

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
    // نشانگر لغزنده: یک قرصِ نرم پشت ایکون آیتم فعال می‌لغزد (مختصات واقعی — امن در RTL)
    const target = activeBtn ?? (inMore ? moreBtn : null);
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
  window.addEventListener('resize', sync);
  document.body.appendChild(nav);
  sync();
  requestAnimationFrame(sync);
}
