import { api } from './api.js';
import { el, icon } from './ui.js';

const DISMISS_KEY = 'cs.annDismissed';

function dismissedSet() {
  try {
    return new Set(JSON.parse(sessionStorage.getItem(DISMISS_KEY) || '[]'));
  } catch {
    return new Set();
  }
}

function rememberDismissed(id) {
  const set = dismissedSet();
  set.add(id);
  sessionStorage.setItem(DISMISS_KEY, JSON.stringify([...set]));
}

export async function initAnnouncementBanners() {
  const mount = document.getElementById('ann-banner-root');
  if (!mount) return;

  const items = new Map();
  try {
    const pub = await api.getDetached('/public/announcements');
    for (const a of pub.data ?? []) items.set(a.id, a);
  } catch {
  }
  try {
    const panel = await api.getDetached('/api/announcements');
    for (const a of panel.data ?? []) items.set(a.id, a);
  } catch {
  }
  const syncedIds = new Set();
  if (globalThis.__TAURI__ === true) {
    // منبع سوم فقط میز (موتور دسکتاپ) — در وب مسیر داخلی sync فراخوانی نمی‌شود
    try {
      const synced = await api.getDetached('/api/internal/sync/announcements');
      for (const a of synced.data ?? []) {
        if (Number(a.active) === 1) {
          items.set(a.id, a);
          syncedIds.add(a.id);
        }
      }
    } catch {
    }
  }

  if (items.size === 0) {
    mount.replaceChildren();
    return;
  }

  const dismissed = dismissedSet();
  const banners = [...items.values()]
    .filter((a) => !dismissed.has(a.id))
    .map((a) =>
      el(
        'div',
        { class: 'ann-banner' },
        icon('bell', 18),
        el('div', { class: 'ann-banner__text' },
          el('b', {},
            a.title,
            ...(syncedIds.has(a.id) ? [el('span', { class: 'ann-banner__src' }, 'از مرکز — سینک میز')] : [])
          ),
          el('p', {}, a.body)
        ),
        el('button', {
          class: 'ann-banner__close',
          'aria-label': 'بستن اعلان',
          onclick: () => {
            rememberDismissed(a.id);
            banner.classList.add('is-leaving');
            setTimeout(() => {
              banner.remove();
              if (!mount.querySelector('.ann-banner')) mount.replaceChildren();
            }, 200);
          }
        }, icon('x', 15))
      )
    );
  const banner = el('div', { class: 'ann-stack', role: 'status', 'aria-label': 'اعلان‌های مرکز' }, banners);
  mount.replaceChildren(banner);
}
