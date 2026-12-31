import { api, clearSession } from './api.js';
import { bindThemeBtn, confirmModal, el, emptyState, icon, initTheme, motionOK, skeletonState, toast, toastError } from './ui.js';
import { register, start, render, registerNotFound } from './router.js';
import { renderLoginPage, showApp } from './login.js';

import { renderDashboard } from './views/dashboard.js';
import { initAnnouncementBanners } from './announcements.js';
import { fa } from './format.js';
import { installDock } from './dock.js';

(() => {
  const href = document.querySelector('link[rel="stylesheet"][href*="base.css"]')?.href ?? '';
  const v = href ? new URL(href).searchParams.get('v') : null;
  const elVer = document.getElementById('shell-version');
  if (v && elVer) elVer.textContent = `نسخه ${fa(v)}`;
})();

let __clientErrCount = 0;
function reportClientError(message, source, line, col, stack) {
  if (__clientErrCount >= 10) return;
  __clientErrCount += 1;
  try {
    const v = document.querySelector('link[rel="stylesheet"][href*="base.css"]')?.href ?? '';
    const ver = v ? new URL(v).searchParams.get('v') : null;
    fetch('/public/client-errors', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      keepalive: true,
      body: JSON.stringify({
        message: String(message ?? '').slice(0, 500),
        source: source ? String(source).slice(0, 300) : null,
        line: Number.isFinite(line) ? Math.trunc(line) : null,
        col: Number.isFinite(col) ? Math.trunc(col) : null,
        stack: stack ? String(stack).slice(0, 6000) : null,
        url: String(location.href).slice(0, 300),
        app_version: ver ? String(ver).slice(0, 20) : null
      })
    }).catch(() => {});
  } catch {}
}
window.addEventListener('error', (e) => {
  reportClientError(String(e.message ?? 'script error'), e.filename ?? null, e.lineno ?? null, e.colno ?? null, e.error?.stack ?? null);
});
window.addEventListener('unhandledrejection', (e) => {
  const r = e.reason;
  reportClientError(String(r?.message ?? r ?? 'unhandledrejection'), null, null, null, r?.stack ?? null);
});

import { session } from './api.js';
import { initRum } from './rum.js';
import { serverStateView, installServerStatusFeed, subscribeServerStatus } from './views/server-pill.js';

initRum();

const NAV = [
  { hash: '#/dashboard', label: 'داشبورد', icon: 'dashboard', group: 'امروز' },
  { hash: '#/appointments', label: 'تقویم نوبت‌ها', icon: 'calendar', group: 'برنامه‌ریزی', roles: ['manager', 'secretary'] },
  { hash: '#/appointments', label: 'تقویم من', icon: 'calendar', group: 'برنامه‌ریزی', roles: ['therapist'] },
  { hash: '#/working-day', label: 'روز کاری', icon: 'board', group: 'امروز', roles: ['manager', 'secretary'] },
  { hash: '#/screening', label: 'سنجش روزانه', icon: 'checklist', group: 'امروز', roles: ['manager', 'secretary'] },
  { hash: '#/reports', label: 'آمار دوره', icon: 'trendingUp', group: 'ارزیابی و درمان', roles: ['manager', 'secretary'] },
  { hash: '#/reports', label: 'آمار من', icon: 'trendingUp', group: 'ارزیابی و درمان', roles: ['therapist'] },
  { hash: '#/staff', label: 'کارکنان', icon: 'users', group: 'مرکز', roles: ['manager'] },
  { hash: '#/schools', label: 'مدارس', icon: 'school', group: 'دانش‌آموزان', roles: ['manager', 'secretary'] },
  { hash: '#/students', label: 'دانش‌آموزان', icon: 'student', group: 'دانش‌آموزان' },
  { hash: '#/waitlist', label: 'لیست انتظار', icon: 'waitlist', group: 'برنامه‌ریزی', roles: ['manager', 'secretary', 'therapist'] },
  { hash: '#/archive', label: 'آرشیو', icon: 'archive', group: 'دانش‌آموزان', roles: ['manager', 'secretary'] },
  { hash: '#/treatment-plans', label: 'طرح درمان', icon: 'clipboard', group: 'ارزیابی و درمان', roles: ['manager', 'therapist'] },
  { hash: '#/exercises', label: 'بانک تمرین‌ها', icon: 'grid', group: 'ارزیابی و درمان' },
  { hash: '#/games', label: 'بازی‌های تعاملی', icon: 'gamepad', group: 'ارزیابی و درمان', roles: ['manager', 'therapist'] },
  { hash: '#/outbox', label: 'صندوق اعلان‌ها', icon: 'bell', group: 'مرکز', roles: ['manager', 'secretary'] },
  { hash: '#/clearbook', label: 'کلر بوک مرکز', icon: 'book', group: 'مرکز', roles: ['manager', 'secretary'] },
  { hash: '#/docs', label: 'نمون‌برگ‌ها و اسناد خام', icon: 'file', group: 'سند و تنظیمات', roles: ['manager', 'secretary'] },
  { hash: '#/finance', label: 'بودجه و مالی', icon: 'calculator', group: 'مرکز', roles: ['manager'] },
  { hash: '#/case-event-types', label: 'فرم‌ها و پرسش‌نامه‌ها', icon: 'timeline', group: 'ارزیابی و درمان', roles: ['manager', 'secretary', 'therapist'] },
  { hash: '#/family-surveys', label: 'نظرسنجی خانواده‌ها', icon: 'heart', group: 'مرکز', roles: ['manager'] },
  { hash: '#/special-needs', label: 'نیازهای ویژه', icon: 'clip', group: 'سند و تنظیمات', roles: ['manager', 'secretary'] },
  { hash: '#/settings', label: 'تنظیمات', icon: 'settings', group: 'سند و تنظیمات', roles: ['manager', 'secretary'] },
  { hash: '#/backup', label: 'پشتیبان‌گیری', icon: 'save', group: 'سند و تنظیمات', roles: ['manager'] },
  { hash: '#/bug-report', label: 'گزارش به پشتیبانی', icon: 'bug', group: 'سند و تنظیمات' }
];

const GROUP_ORDER = ['امروز', 'برنامه‌ریزی', 'دانش‌آموزان', 'ارزیابی و درمان', 'مرکز', 'سند و تنظیمات'];

function navGroupsFor(role) {
  if (role === 'supervisor') {
    const readHashes = ['#/dashboard', '#/appointments', '#/students', '#/waitlist', '#/archive', '#/reports', '#/exercises'];
    const seen = new Set();
    const items = NAV.filter((item) => {
      if (!readHashes.includes(item.hash) || seen.has(item.hash)) return false;
      seen.add(item.hash);
      return true;
    });
    return [{ label: 'مشاهده مرکز', items }];
  }
  const items = NAV.filter((item) => !item.roles || (role && item.roles.includes(role)));
  return GROUP_ORDER.map((label) => ({ label, items: items.filter((i) => i.group === label) })).filter((g) => g.items.length > 0);
}

function navItemsFor(role) {
  return navGroupsFor(role).flatMap((g) => g.items);
}

function buildSidebar() {
  const sidebar = document.getElementById('sidebar');
  const nav = sidebar.querySelector('.nav');
  const role = session.user?.role ?? null;
  nav.replaceChildren(
    ...navGroupsFor(role).map((group) => {
      const items = group.items.map((item) => {
        const btn = el(
          'button',
          { class: 'nav__item', dataset: { nav: item.hash }, onclick: () => { location.hash = item.hash; } },
          icon(item.icon),
          el('span', {}, item.label)
        );
        btn.addEventListener('pointerenter', () => prefetchView(item.hash));
        btn.addEventListener('focus', () => prefetchView(item.hash));
        btn.addEventListener('touchstart', () => prefetchView(item.hash), { passive: true });
        if (item.hash === '#/waitlist') btn.appendChild(el('span', { class: 'nav__badge nav__badge--waitlist', hidden: true }));
        if (item.hash === '#/dashboard') btn.appendChild(el('span', { class: 'nav__badge nav__badge--todos', hidden: true }));
        return btn;
      });
      return el(
        'details',
        { class: 'nav__group', open: true },
        el(
          'summary',
          { class: 'nav__label' },
          el('span', {}, group.label || ''),
          el('span', { class: 'nav__group-chev', 'aria-hidden': 'true' }, icon('chevD', 13))
        ),
        ...items
      );
    })
  );
}

async function updateWaitlistBadge() {
  const badge = document.querySelector('.nav__badge--waitlist');
  if (!badge) return;
  try {
    const res = await api.getDetached('/api/waitlist/badge');
    const overdue = res.data?.overdue ?? 0;
    if (overdue > 0) {
      badge.textContent = fa(overdue);
      badge.hidden = false;
    } else {
      badge.hidden = true;
    }
  } catch {
    badge.hidden = true;
  }
}
window.addEventListener('waitlist:changed', updateWaitlistBadge);

async function updateTodosBadge() {
  const badges = [...document.querySelectorAll('.nav__badge--todos, .dock__badge')];
  const role = session.user?.role;
  const isOffice = role === 'manager' || role === 'secretary';
  if (!badges.length || (!isOffice && role !== 'therapist')) return;
  let attention = 0;
  try {
    const res = isOffice
      ? await api.getDetached('/api/todos?box=inbox')
      : await api.getDetached('/api/dashboard/attention');
    attention = isOffice ? (res.badge?.attention ?? 0) : (res.data?.missingReports ?? 0) + (res.data?.pendingSurveys ?? 0);
  } catch {}
  for (const badge of badges) {
    if (attention > 0) {
      const wasHidden = badge.hidden;
      badge.textContent = fa(attention);
      badge.hidden = false;
      /* پاپ بج هنگام آشکارشدن (سبک دک تلگرام) — فقط از حالت مخفی، با گارد حرکت‌کاهشی */
      if (wasHidden && motionOK(badge)) {
        badge.animate(
          [{ transform: 'scale(0.5)' }, { transform: 'scale(1.15)', offset: 0.7 }, { transform: 'scale(1)' }],
          { duration: 260, easing: 'ease-out' }
        );
      }
    } else {
      badge.hidden = true;
    }
  }
}
window.addEventListener('todos:changed', updateTodosBadge);

function closeSidebar() {
  const sidebar = document.getElementById('sidebar');
  const backdrop = document.querySelector('.sidebar-backdrop');
  sidebar.classList.remove('is-open');
  document.getElementById('menu-btn')?.setAttribute('aria-expanded', 'false');
  backdrop?.remove();
  document.removeEventListener('keydown', sidebarEsc);
  const opener = document.getElementById('menu-btn');
  if (opener && sidebar.dataset.focusFromDrawer !== '1') opener.focus();
  delete sidebar.dataset.focusFromDrawer;
}

function sidebarEsc(e) {
  if (e.key === 'Escape') closeSidebar();
}

function syncNav(path, notFound = false) {
  document.querySelectorAll('.nav__item').forEach((btn) => {
    const target = btn.dataset.nav.replace('#/', '');
    btn.classList.toggle('is-active', path.startsWith(target));
  });
  const active = navItemsFor(session.user?.role).find((n) => path.startsWith(n.hash.replace('#/', '')));
  const titleEl = document.getElementById('page-title');
  const crumbEl = document.getElementById('topbar-crumb');
  if (active) {
    const group = active.group || 'پنل مدیریت';
    if (crumbEl) {
      const parts = [el('span', { class: 'topbar__crumb-group' }, group)];
      if (group !== active.label) {
        parts.push(el('span', { class: 'topbar__crumb-sep', 'aria-hidden': 'true' }, '/'));
        parts.push(el('span', { class: 'topbar__crumb-page' }, active.label));
      }
      crumbEl.replaceChildren(...parts);
    }
    titleEl.textContent = active.label;
    document.title = `${active.label} — ${document.title.split(' — ').pop()?.trim() || 'مرکز جامع سنجش، آموزش، توان‌بخشی و مداخلات بهنگام'}`;
  } else if (notFound) {
    if (crumbEl) crumbEl.textContent = 'صفحه پیدا نشد';
    titleEl.textContent = 'صفحه پیدا نشد';
    document.title = `صفحه پیدا نشد — ${document.title.split(' — ').pop()?.trim() || 'مرکز جامع سنجش، آموزش، توان‌بخشی و مداخلات بهنگام'}`;
  } else {
    if (crumbEl) crumbEl.textContent = 'پنل مدیریت';
    titleEl.textContent = 'پنل مدیریت';
  }
}

function renderUserChip() {
  const chip = document.getElementById('user-chip');
  if (session.user) {
    chip.replaceChildren(
      el('span', { class: 'avatar', 'aria-hidden': 'true' }, (session.user.displayName || '؟').trim().charAt(0)),
      el('b', {}, session.user.displayName),
      el('span', { class: 'badge badge--neutral' }, roleLabel(session.user.role))
    );
  } else {
    chip.replaceChildren(el('span', {}, 'کاربر نامشخص'));
  }
}

function roleLabel(role) {
  return { manager: 'مدیر', therapist: 'درمانگر', secretary: 'منشی', supervisor: 'ناظر (فقط مشاهده)' }[role] ?? role;
}

function installServerStatusPill() {
  try {
    const tauri = globalThis.__TAURI__;
    const topbar = document.querySelector('.topbar');
    if (!tauri || !topbar || document.getElementById('server-status-pill')) return;
    installServerStatusFeed();
    const pill = el('button', {
      id: 'server-status-pill',
      class: 'badge badge--neutral',
      type: 'button',
      title: 'وضعیت سرور محلی — کلیک: پنل سلامت',
      onclick: () => { location.hash = '#/health-panel'; },
      style: { cursor: 'pointer', border: 'none', maxWidth: '260px', flex: 'none' }
    },
      el('span', { class: 'dot dot--neutral', 'aria-hidden': 'true' }),
      el('span', { style: { overflow: 'hidden', textOverflow: 'ellipsis' } }, '…')
    );
    const themeBtnEl = document.getElementById('theme-btn');
    if (themeBtnEl) topbar.insertBefore(pill, themeBtnEl); else topbar.appendChild(pill);
    const paint = (status) => {
      const view = serverStateView(status?.state, status?.degradedReason);
      pill.setAttribute('role', 'status');
      pill.setAttribute('aria-live', 'polite');
      pill.className = `badge ${view.badge}`;
      const dotEl = pill.querySelector('.dot');
      if (dotEl) dotEl.className = `dot ${view.dot}`;
      const labelEl = pill.lastElementChild;
      if (labelEl) labelEl.textContent = view.label;
      pill.title = `${view.label} — کلیک: پنل سلامت`;
    };
    paint(null);
    subscribeServerStatus(paint);
  } catch {}
}

function rebuildNavForRole() {
  buildSidebar();
  syncNav(location.hash.replace(/^#\//, '') || 'dashboard');
  updateWaitlistBadge();
}

async function loadCurrentUser() {
  try {
    const res = await api.getDetached('/api/me');
    session.user = res.data;
    renderUserChip();
    rebuildNavForRole();
    showApp();
    return true;
  } catch (err) {
    if (err.status === 401 || err.status === 403) {
      session.user = null;
      renderUserChip();
      renderLoginPage((staff) => {
        session.user = { staffId: staff.id, displayName: staff.fullName, role: staff.role, email: staff.email };
        renderUserChip();
        rebuildNavForRole();
        toast(`خوش آمدید، ${staff.fullName}`, 'success');
      });
      return false;
    }
    toastError(err);
    return false;
  }
}

async function logout() {
  const ok = await confirmModal({
    title: 'خروج از حساب',
    message: `از حساب «${session.user?.displayName ?? ''}» خارج می‌شوید. برای ورود دوباره، نام کاربری و رمز لازم است.`,
    confirmLabel: 'خروج',
    danger: true
  });
  if (!ok) return;
  try { await api.post('/api/auth/logout'); } catch {}
  clearSession();
  session.user = null;
  location.reload();
}

function managerOnly(render) {
  return roleOnly(['manager'], render, 'این بخش فقط برای مدیر مرکز فعال است.');
}

function isDesktopShell() {
  return Boolean(globalThis.__TAURI__);
}
function desktopOnly(render) {
  return (container, ctx) => {
    if (isDesktopShell()) return render(container, ctx);
    container.replaceChildren(
      emptyState({
        iconName: 'settings',
        title: 'این بخش در نسخه میز مرکز است',
        hint: 'پنل سلامت و ویزارد پیکربندی ابری روی نسخه وب/کلادفلر از رابط قطع شده‌اند؛ برای این بخش، نسخه میز (دسکتاپ) مرکز را باز کنید. تنظیمات عمومی مرکز در همین نسخه وب از «تنظیمات» در دسترس است.',
        actionLabel: 'رفتن به تنظیمات',
        onAction: () => { location.hash = '#/settings'; }
      })
    );
  };
}

const CLOUD_SETUP_SEEN_KEY = 'cloudSetupSeen';
const CLOUD_SETUP_BANNER_KEY = 'cs.cloudSetupBannerDismissed';
const CLOUD_SETUP_SKIP_KEY = 'cs.cloudSetupSkipped';

function cloudSetupRouteActive() {
  return ['', 'dashboard'].includes(location.hash.replace(/^#\//, '').split('?')[0]);
}

function withCloudSetupBanner(dashboardRender) {
  return async (container, ctx) => {
    await dashboardRender(container, ctx);
    try {
      if (session.user?.role !== 'manager') return;
      if (!isDesktopShell()) return;
      try {
        if (sessionStorage.getItem(CLOUD_SETUP_BANNER_KEY) === '1' || sessionStorage.getItem(CLOUD_SETUP_SKIP_KEY) === '1') return;
      } catch {}
      if (!cloudSetupRouteActive()) return;
      const res = await api.getDetached('/api/instance-sync/status');
      const st = res?.data && typeof res.data === 'object' ? res.data : null;
      if (!st || st.configured !== false) return;
      if (!cloudSetupRouteActive()) return;
      const banner = el('div', { class: 'alert alert--info', style: { marginBottom: 'var(--sp-4)' } },
        icon('link', 18),
        el('div', { class: 'alert__body' },
          el('span', {}, 'این نصب هنوز به ابر وصل نیست — هم‌گامی دوسویه و پشتیبان ابری فعال نیست. پیکربندی یک‌بار با ویزارد انجام می‌شود.'),
          el('div', { class: 'alert__actions' },
            el('button', {
              class: 'btn btn--soft btn--sm',
              onclick: () => {
                if (!isDesktopShell()) {
                  location.hash = '#/settings';
                  toast('پیکربندی ابری فقط در نسخه میز مرکز فعال است — تنظیمات همین نسخه وب همین‌جا در دسترس است', 'warning');
                  return;
                }
                location.hash = '#/health-panel';
              }
            }, icon('settings', 14), 'شروع پیکربندی ابری'),
            el('button', {
              class: 'btn btn--ghost btn--sm',
              onclick: (e) => {
                try { sessionStorage.setItem(CLOUD_SETUP_BANNER_KEY, '1'); } catch {}
                e.currentTarget.closest('.alert')?.remove();
              }
            }, 'بعداً')
          )
        )
      );
      container.prepend(banner);
    } catch {}
  };
}

function armFirstRunCloudSetup() {
  try {
    if (session.user?.role !== 'manager') return;
    if (!isDesktopShell()) return;
    if (localStorage.getItem(CLOUD_SETUP_SEEN_KEY) === '1') return;
    if (!cloudSetupRouteActive()) return;
    api.getDetached('/api/instance-sync/status')
      .then((res) => {
        const st = res?.data && typeof res.data === 'object' ? res.data : null;
        if (!st || st.configured !== false) return;
        try { localStorage.setItem(CLOUD_SETUP_SEEN_KEY, '1'); } catch {}
        if (cloudSetupRouteActive()) location.hash = '#/cloud-setup';
      })
      .catch(() => {});
  } catch {}
}

const viewChunks = {};

function reloadIfStaleChunk() {
  const key = 'cs.stale-chunk-reload';
  try {
    if (sessionStorage.getItem(key) === '1') return;
    sessionStorage.setItem(key, '1');
  } catch { return; }
  setTimeout(() => location.reload(), 50);
}

function lazyView(load, exportName, hash) {
  let cached = null;
  const ensure = () => (cached ? Promise.resolve(cached) : load().then((m) => (cached = m)));
  if (hash) viewChunks[hash] = { preload: () => { ensure().catch(() => {}); } };
  return async (container, ctx) => {
    const skel = setTimeout(() => { if (!cached) container.replaceChildren(skeletonState('table', 5)); }, 150);
    let m;
    try {
      try { m = await ensure(); }
      catch { m = await ensure(); }
    } catch (err) {
      clearTimeout(skel);
      cached = null;
      reloadIfStaleChunk();
      throw err;
    }
    clearTimeout(skel);
    try { sessionStorage.removeItem('cs.stale-chunk-reload'); } catch {}
    return m[exportName](container, ctx);
  };
}

function prefetchView(hash) {
  viewChunks[hash]?.preload();
}

function roleOnly(roles, render, hint = 'این بخش فقط برای منشی و مدیر مرکز فعال است.') {
  return (container, ctx) => {
    if (!roles.includes(session.user?.role)) {
      container.replaceChildren(
        emptyState({ iconName: 'alert', title: 'دسترسی مجاز نیست', hint })
      );
      return;
    }
    return render(container, ctx);
  };
}

register('#/dashboard', { title: 'داشبورد', render: withCloudSetupBanner(renderDashboard) });
// مقصد واقعی گیت «از دست رفتن احراز» (api.js → '#/login') — فرم ورود اصلی، نه صفحه ۴۰۴
register('#/login', { title: 'ورود به سامانه', render: (container) => {
  container.replaceChildren();
  if (session.user) { location.hash = '#/dashboard'; return; }
  renderLoginPage((staff) => {
    session.user = { staffId: staff.id, displayName: staff.fullName, role: staff.role, email: staff.email };
    renderUserChip();
    rebuildNavForRole();
    toast(`خوش آمدید، ${staff.fullName}`, 'success');
  });
  window.addEventListener('hashchange', () => {
    if (!location.hash.startsWith('#/login')) showApp();
  }, { once: true });
} });
register('#/appointments', {
  title: 'تقویم نوبت‌ها',
  render: roleOnly(
    ['manager', 'secretary', 'therapist', 'supervisor'],
    lazyView(() => import('./views/appointments.js'), 'renderAppointments', '#/appointments'),
    'این بخش برای دفتر (کل مرکز) و درمانگر (فقط برنامه خودش) فعال است.'
  )
});
register('#/my-scheduling', { title: 'تقویم من', render: (c) => { location.hash = '#/appointments'; } });
register('#/working-day', {
  title: 'روز کاری',
  render: roleOnly(
    ['manager', 'secretary'],
    lazyView(() => import('./views/working-day.js'), 'renderWorkingDay', '#/working-day'),
    'این بخش برای دفتر مرکز (مدیر و منشی) فعال است — ساعات و روز کاری توسط مرکز تنظیم می‌شود.'
  )
});
register('#/my-attendance', { title: 'روز کاری', render: (c) => { location.hash = '#/working-day'; } });
register('#/my-reports', { title: 'روز کاری', render: (c) => { location.hash = '#/working-day'; } });
register('#/screening', { title: 'سنجش روزانه', render: roleOnly(['manager', 'secretary'], lazyView(() => import('./views/screening.js'), 'renderScreening', '#/screening'), 'سنجش روزانه برای دفتر مرکز (مدیر و منشی) فعال است.') });
register('#/attendance', { title: 'روز کاری', render: (c) => { location.hash = '#/working-day'; } });
const myStatsView = lazyView(() => import('./views/my-stats.js'), 'renderMyStats');
register('#/reports', {
  title: 'گزارش‌ها',
  render: (c) => {
    if (session.user?.role === 'therapist') return myStatsView(c);
    return reportsView(c);
  }
});
const reportsView = lazyView(() => import('./views/reports.js'), 'renderReports', '#/reports');
register('#/staff', { title: 'کارکنان', render: managerOnly(lazyView(() => import('./views/staff.js'), 'renderStaff', '#/staff')) });
register('#/settings', { title: 'تنظیمات', render: roleOnly(['manager', 'secretary'], lazyView(() => import('./views/settings.js'), 'renderSettings', '#/settings'), 'تنظیمات مرکز (شامل روز و ساعات کاری) برای دفتر مرکز فعال است — درمانگر به آن دسترسی ندارد.') });
register('#/backup', { title: 'پشتیبان‌گیری و بازیابی', render: managerOnly(lazyView(() => import('./views/backup.js'), 'renderBackup', '#/backup')) });
register('#/health-panel', { title: 'پنل سلامت', render: managerOnly(desktopOnly(lazyView(() => import('./views/health-panel.js'), 'renderHealthPanel', '#/health-panel'))) });
register('#/cloud-setup', { title: 'پیکربندی اتصال ابری', render: managerOnly(desktopOnly(lazyView(() => import('./views/cloud-setup.js'), 'renderCloudSetup', '#/cloud-setup'))) });
register('#/working-hours', { title: 'تنظیمات', render: roleOnly(['manager', 'secretary'], lazyView(() => import('./views/settings.js'), 'renderSettings', '#/working-hours'), 'تنظیمات مرکز (شامل روز و ساعات کاری) برای دفتر مرکز فعال است — درمانگر به آن دسترسی ندارد.') });
register('#/schools', { title: 'مدارس', render: roleOnly(['manager', 'secretary'], lazyView(() => import('./views/schools.js'), 'renderSchools', '#/schools')) });
register('#/students', { title: 'دانش‌آموزان', render: lazyView(() => import('./views/students.js'), 'renderStudents', '#/students') });
register('#/students/:id', { title: 'پرونده دانش‌آموز', render: lazyView(() => import('./views/student-profile.js'), 'renderStudentProfile', '#/students/') });
register('#/students/:id/progress-report', { title: 'گزارش پیشرفت', render: lazyView(() => import('./views/progress-report.js'), 'renderProgressReport', '#/students/') });
register('#/waitlist', { title: 'لیست انتظار', render: roleOnly(['manager', 'secretary', 'therapist', 'supervisor'], lazyView(() => import('./waitlist.js'), 'renderWaitlistModule', '#/waitlist'), 'این بخش برای دفتر و ثبت متقاضی توسط درمانگر فعال است.') });
register('#/archive', { title: 'آرشیو', render: roleOnly(['manager', 'secretary', 'supervisor'], lazyView(() => import('./views/archive.js'), 'renderArchive', '#/archive')) });
register('#/exercises', { title: 'بانک تمرین‌ها', render: lazyView(() => import('./views/exercises.js'), 'renderExercises', '#/exercises') });
register('#/exercises/:id', { title: 'شناسنامه تمرین', render: lazyView(() => import('./views/exercises.js'), 'renderExerciseSheet', '#/exercises/') });
register('#/games', { title: 'بازی‌های تعاملی', render: roleOnly(['manager', 'therapist'], lazyView(() => import('./views/games.js'), 'renderGames', '#/games'), 'بخش بازی‌های تعاملی برای مدیر و درمانگر فعال است.') });
register('#/treatment-plans', { title: 'طرح درمان', render: roleOnly(['manager', 'therapist'], lazyView(() => import('./views/treatment-plans.js'), 'renderTreatmentPlans', '#/treatment-plans'), 'این بخش برای مدیر و درمانگر (معلم LD) فعال است.') });
register('#/outbox', { title: 'صندوق اعلان‌ها', render: roleOnly(['manager', 'secretary'], lazyView(() => import('./views/outbox.js'), 'renderOutbox', '#/outbox')) });
register('#/clearbook', { title: 'کلر بوک مرکز', render: roleOnly(['manager', 'secretary'], lazyView(() => import('./views/clearbook.js'), 'renderClearbook', '#/clearbook'), 'کلر بوک فقط برای دفتر مرکز (مدیر و منشی) فعال است.') });
register('#/docs', { title: 'نمون‌برگ‌ها و اسناد خام', render: roleOnly(['manager', 'secretary'], lazyView(() => import('./views/docs.js'), 'renderDocsList', '#/docs'), 'اسناد خام فقط برای دفتر مرکز (مدیر و منشی) فعال است.') });
register('#/docs/:id', { title: 'سند', render: roleOnly(['manager', 'secretary'], lazyView(() => import('./views/docs.js'), 'renderDocsDetail', '#/docs/'), 'اسناد خام فقط برای دفتر مرکز (مدیر و منشی) فعال است.') });
register('#/finance', { title: 'بودجه و مالی', render: managerOnly(lazyView(() => import('./views/finance.js'), 'renderFinance', '#/finance')) });
register('#/case-event-types', { title: 'فرم‌ها و پرسش‌نامه‌ها', render: roleOnly(['manager', 'secretary', 'therapist'], lazyView(() => import('./views/case-event-types.js'), 'renderCaseEventTypes', '#/case-event-types'), 'این بخش برای همکاران مرکز فعال است.') });
register('#/form-builder', { title: 'فرم‌ها و پرسش‌نامه‌ها', render: roleOnly(['manager', 'secretary', 'therapist'], (container) => {
  container.replaceChildren();
  location.hash = '#/case-event-types';
}) });
register('#/family-surveys', { title: 'نظرسنجی خانواده‌ها', render: managerOnly(lazyView(() => import('./views/family-surveys.js'), 'renderFamilySurveys', '#/family-surveys')) });
register('#/special-needs', { title: 'نیازهای ویژه', render: roleOnly(['manager', 'secretary'], lazyView(() => import('./views/special-needs.js'), 'renderSpecialNeeds', '#/special-needs')) });
register('#/bug-report', { title: 'گزارش به پشتیبانی', render: lazyView(() => import('./views/bug-report.js'), 'renderBugReport', '#/bug-report') });

registerNotFound({ title: 'صفحه پیدا نشد', render: lazyView(() => import('./views/not-found.js'), 'renderNotFound', '#/404') });

document.addEventListener('routechange', (e) => syncNav(e.detail.path, e.detail.notFound === true));

window.addEventListener('hashchange', () => {
  syncNav(location.hash.replace(/^#\//, '') || 'dashboard');
});

let gsPromise = null;
const lazySearch = () => {
  gsPromise = gsPromise ?? import('./global-search.js').then((m) => { m.initGlobalSearch(); return m; });
  return gsPromise.then((m) => m.openPalette());
};
document.getElementById('global-search-btn')?.addEventListener('click', lazySearch);
document.getElementById('topbar-search-btn')?.addEventListener('click', lazySearch);
document.addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && String(e.key).toLowerCase() === 'k') { e.preventDefault(); lazySearch(); return; }
  if (e.key === '/') {
    const t = e.target;
    const tag = t && t.tagName ? t.tagName.toLowerCase() : '';
    if (tag !== 'input' && tag !== 'select' && tag !== 'textarea' && !(t && t.isContentEditable)) { e.preventDefault(); lazySearch(); }
  }
});

installServerStatusPill();

initTheme();
bindThemeBtn(document.getElementById('theme-btn'));

document.getElementById('menu-btn').addEventListener('click', () => {
  const sidebar = document.getElementById('sidebar');
  sidebar.classList.add('is-open');
  document.getElementById('menu-btn')?.setAttribute('aria-expanded', 'true');
  const backdrop = el('button', { class: 'sidebar-backdrop', 'aria-label': 'بستن منو', onclick: closeSidebar });
  document.body.appendChild(backdrop);
  const first = sidebar.querySelector('button, a[href], input');
  if (first) {
    sidebar.dataset.focusFromDrawer = '1';
    first.focus();
  }
  const activeItem = sidebar.querySelector('.nav__item.is-active');
  if (activeItem) {
    activeItem.closest('details.nav__group')?.setAttribute('open', '');
    activeItem.scrollIntoView({ block: 'nearest' });
  }
  document.addEventListener('keydown', sidebarEsc);
});

document.getElementById('sidebar-close')?.addEventListener('click', closeSidebar);

const outlet = document.getElementById('outlet');
loadCurrentUser().then((ok) => {
  if (!ok) return;
  initAnnouncementBanners();
  start(outlet);
  installDock();
  updateWaitlistBadge();
  updateTodosBadge();
  armFirstRunCloudSetup();
  if (globalThis.__DESKTOP_SHELL__ === true && session.user) {
    import('../../../src/cloud-setup/index.ts')
      .then((s) => s.maybeRunSetup(session.user))
      .catch(() => false)
      .then((setupRan) =>
        import('../../../src/tutorial/index.ts').then((m) => {
          if (setupRan !== true) void m.maybeStartTutorial(session.user);
        })
      )
      .catch(() => {});
  }
});

document.getElementById('user-chip').addEventListener('click', () => {
  if (!session.user) return;
  // تأیید یک‌باره داخل logout() است — پنجره دوم حذف شد (۱۲۷.۱۲۸: دو تأیید پشت‌سرهم)
  logout();
});
