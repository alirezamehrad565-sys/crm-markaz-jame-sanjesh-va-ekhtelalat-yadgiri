import { api } from '../api.js';
import { fa, formatJalaliDateTime } from '../format.js';
import {
  el, icon, toast, toastError, lockBtn, confirmModal, skeletonState, errorState, tabs, emptyState, openModal, rowMenu
} from '../ui.js';
import { renderRxPanel, renderGamesReportPanel, prescribeModal } from '../games-console.js';
import {
  REHACOM_GROUPS,
  REHACOM_GROUP_BY_ID,
  REHACOM_GROUP_BY_GOAL,
  rehacomGroupOfGoal,
  ARCADE_GAMES
} from '../rehacom.js';
import { session } from '../api.js';


const MODE_LABEL = { training: 'تمرین', assessment: 'ارزیابی' };
const STATUS_LABEL = {
  draft: 'پیش‌نویس',
  review: 'در بازبینی',
  published: 'منتشر شده',
  retired: 'بازنشسته'
};
const STATUS_CLASS = {
  draft: 'badge--neutral',
  review: 'badge--warning',
  published: 'badge--success',
  retired: 'badge--neutral'
};

// دسته‌بندی بانک بازی‌ها بر پایهٔ دسته‌ها و ماژول‌های رسمی RehaCom (hasomed)
// نگاشت کامل و فعالیت‌های مستقل (arcade) در rehacom.js تعریف شده‌اند.
const DOMAIN_BY_GOAL = REHACOM_GROUP_BY_GOAL;
const FALLBACK_DOMAIN = REHACOM_GROUP_BY_ID.general;
const DOMAIN_ORDER = REHACOM_GROUPS.map((g) => g.title);

function domainOf(pkg, goalNames) {
  const goals = Array.isArray(pkg.body?.goals) ? pkg.body.goals : [];
  for (const g of goals) {
    const gid = rehacomGroupOfGoal(g, goalNames?.[g] ?? '');
    if (gid) return REHACOM_GROUP_BY_ID[gid] ?? FALLBACK_DOMAIN;
  }
  return FALLBACK_DOMAIN;
}

function domainOfEntry(entry) {
  return entry.kind === 'arcade'
    ? (REHACOM_GROUP_BY_ID[entry.game.group] ?? FALLBACK_DOMAIN)
    : domainOf(entry.pkg, entry.goalNames);
}

function difficultyOf(pkg) {
  if ((pkg.body?.mode ?? 'training') === 'assessment') return 'پروتکل ثابت';
  if (pkg.body?.stages_enabled === false) return 'تک‌مرحله‌ای';
  return `${fa(5)} مرحلهٔ پیشرفتی`;
}

function ageOf(pkg, goals) {
  const age = pkg.body?.age;
  if (age?.min != null && age?.max != null) return age;
  const goalsArr = Array.isArray(pkg.body?.goals) ? pkg.body.goals : [];
  for (const gid of goalsArr) {
    const g = goals.find((x) => x.id === gid);
    if (g?.age_min != null && g?.age_max != null) return { min: g.age_min, max: g.age_max };
  }
  return null;
}

function badge(label, cls) {
  return el('span', { class: `badge ${cls ?? 'badge--neutral'}` }, label);
}

function isManager() {
  return session.user?.role === 'manager';
}

async function openPreview(pkg) {
  let data;
  try {
    data = (await api.post('/api/games/preview', { package_id: pkg.id, version: pkg.version })).data;
  } catch (err) {
    toastError(err);
    return;
  }
  window.open(data.url, '_blank', 'noopener');
  toast('پیش‌نمایش در تب تازه باز شد — هیچ داده‌ای ثبت نمی‌شود و ۳۰ دقیقه اعتبار دارد.', 'success');
}

async function publishPkg(pkg, onDone) {
  const ok = await confirmModal({
    title: 'انتشار بسته',
    message: `«${pkg.titleFa || pkg.id}» نسخهٔ ${fa(pkg.version)} منتشر می‌شود؛ پس از انتشار، نسخه تغییرناپذیر است و فقط با نسخهٔ جدید می‌توان محتوا را عوض کرد.`,
    confirmLabel: 'انتشار'
  });
  if (!ok) return;
  try {
    await api.post(`/api/games/packages/${encodeURIComponent(pkg.id)}/${encodeURIComponent(pkg.version)}/publish`, {});
    toast('بسته منتشر شد — از همین لحظه قابل ارسال به دانش‌آموز است.', 'success');
    onDone?.();
  } catch (err) {
    toastError(err);
  }
}

async function retirePkg(pkg, onDone) {
  const ok = await confirmModal({
    title: 'بازنشسته‌کردن بسته',
    message: `«${pkg.titleFa || pkg.id}» نسخهٔ ${fa(pkg.version)} دیگر قابل ارسال نیست. ارسال‌های موجود به همان نسخه قفل می‌مانند و کارشان قطع نمی‌شود.`,
    confirmLabel: 'بازنشستگی', danger: true
  });
  if (!ok) return;
  try {
    await api.post(`/api/games/packages/${encodeURIComponent(pkg.id)}/${encodeURIComponent(pkg.version)}/retire`, {});
    toast('بسته بازنشسته شد — ارسال تازه از این نسخه بسته شد.', 'success');
    onDone?.();
  } catch (err) {
    toastError(err);
  }
}

function doseText(dose) {
  if (!dose?.days_per_week) return null;
  const parts = [`${fa(dose.days_per_week)} روز/هفته`];
  if (dose.minutes != null) parts.push(`${fa(dose.minutes)} دقیقه`);
  if (dose.max_missions_per_day != null) parts.push(`سقف ${fa(dose.max_missions_per_day)}/روز`);
  return parts.join(' · ');
}

function openPkgDetails(pkg, goals, goalNames, onDone) {
  const domain = domainOf(pkg, goalNames);
  const missions = Array.isArray(pkg.body?.missions) ? pkg.body.missions : [];
  const age = ageOf(pkg, goals ?? []);
  const goalIds = Array.isArray(pkg.body?.goals) ? pkg.body.goals : [];
  const published = pkg.status === 'published';
  const canPublish = pkg.status === 'draft' || pkg.status === 'review';

  const detail = (label, value) => [
    el('div', { class: 'gmk-detail__dt' }, label),
    el('div', { class: 'gmk-detail__dd' }, value)
  ];

  const body = el('div', {},
    el('div', { class: 'gmk-detail__grid' },
      ...detail('شناسه', el('span', { class: 'gmk-ltr' }, pkg.id)),
      ...detail('نسخه', fa(pkg.version)),
      ...detail('وضعیت', badge(STATUS_LABEL[pkg.status] ?? pkg.status, STATUS_CLASS[pkg.status])),
      ...detail('حالت', MODE_LABEL[pkg.body?.mode] ?? 'تمرین'),
      ...detail('سطح شواهد', fa(pkg.evidenceLevel ?? '—')),
      ...detail('سطح دشواری', difficultyOf(pkg)),
      ...detail('گروه سنی', age ? `${fa(age.min)} تا ${fa(age.max)} سال` : 'ثبت نشده'),
      ...detail('دوز', doseText(pkg.dose) ?? 'ثبت نشده')
    ),
    el('div', { class: 'gmk-detail__sec' },
      el('b', {}, 'هدف‌های درمانی'),
      goalIds.length
        ? el('div', { class: 'gmk-card__facts' },
            goalIds.map((g) => el('span', { class: 'badge badge--neutral' }, goalNames?.[g] ?? g)))
        : el('span', { class: 'gmk-fact' }, 'هدف مستقلی ثبت نشده')
    ),
    el('div', { class: 'gmk-detail__sec' },
      el('b', {}, `مأموریت‌ها (${fa(missions.length)})`),
      missions.length
        ? el('div', { class: 'gmk-missions' },
            missions.map((m, i) => el('div', { class: 'gmk-mission' },
              el('span', { class: 'gmk-mission__n' }, fa(i + 1)),
              el('b', {}, m.title ?? m.id),
              el('span', { class: 'cell-sub' }, `${fa(m.items?.length ?? 0)} آزمون`)
            )))
        : el('span', { class: 'gmk-fact' }, 'مأموریتی تعریف نشده')
    ),
    pkg.reviewedAt
      ? el('p', { class: 'cell-sub', style: { marginTop: 'var(--sp-3)' } }, `آخرین بازبینی: ${formatJalaliDateTime(pkg.reviewedAt)}`)
      : null
  );

  const actions = [];
  if (published) {
    actions.push((close) => el('button', {
      class: 'btn btn--primary', type: 'button',
      onclick: (e) => lockBtn(e.currentTarget, async () => { close(); await openPreview(pkg); })
    }, icon('eye', 15), 'پیش‌نمایش'));
    actions.push((close) => el('button', {
      class: 'btn btn--soft', type: 'button',
      onclick: (e) => lockBtn(e.currentTarget, () => {
        close();
        prescribeModal({ childId: null, childName: '', onCreated: onDone });
      })
    }, icon('send', 15), 'ارسال به دانش‌آموز'));
  }
  if (canPublish) {
    actions.push((close) => el('button', {
      class: 'btn btn--soft', type: 'button',
      onclick: (e) => lockBtn(e.currentTarget, () => { close(); publishPkg(pkg, onDone); })
    }, icon('check', 15), 'انتشار'));
  }
  if (published && isManager()) {
    actions.push((close) => el('button', {
      class: 'btn btn--ghost', type: 'button', style: { color: 'var(--error)' },
      onclick: () => { close(); retirePkg(pkg, onDone); }
    }, icon('x', 15), 'بازنشستگی'));
  }
  actions.push((close) => el('button', { class: 'btn btn--ghost', type: 'button', onclick: close }, 'بستن'));

  openModal({
    title: `${pkg.titleFa || pkg.id} — جزئیات بازی`,
    body,
    actions
  });
}

function pkgCard(pkg, goals, goalNames, onDone) {
  const published = pkg.status === 'published';
  const retired = pkg.status === 'retired';
  const domain = domainOf(pkg, goalNames);
  const age = ageOf(pkg, goals ?? []);
  const missionsCount = Array.isArray(pkg.body?.missions) ? pkg.body.missions.length : 0;

  const manageItems = [];
  if (pkg.status === 'draft' || pkg.status === 'review') {
    manageItems.push({
      label: 'انتشار', icon: 'check',
      onclick: () => publishPkg(pkg, onDone)
    });
  }
  if (published && isManager()) {
    manageItems.push({
      label: 'بازنشستگی', icon: 'x', danger: true,
      onclick: () => retirePkg(pkg, onDone)
    });
  }

  const actions = el('div', { class: 'gmk-card__actions' },
    published
      ? el('button', {
          class: 'btn btn--primary btn--sm', type: 'button',
          title: 'اجرای آزمایشی بازی در تب جدید — بدون ثبت داده (۳۰ دقیقه اعتبار)',
          'aria-label': `پیش‌نمایش ${pkg.titleFa || pkg.id}`,
          onclick: (e) => lockBtn(e.currentTarget, () => openPreview(pkg))
        }, icon('eye', 14), 'پیش‌نمایش')
      : null,
    el('button', {
      class: 'btn btn--soft btn--sm', type: 'button',
      'aria-label': `جزئیات ${pkg.titleFa || pkg.id}`,
      onclick: (e) => lockBtn(e.currentTarget, () => openPkgDetails(pkg, goals, goalNames, onDone))
    }, icon('info', 14), 'جزئیات'),
    retired ? el('span', { class: 'gmk-fact' }, 'ارسال تازه بسته است') : null,
    manageItems.length ? el('span', { style: { flex: '1' } }) : null,
    manageItems.length ? rowMenu({ label: 'مدیریت بازی', items: manageItems }) : null
  );

  return el('div', { class: 'card gmk-card', 'data-pkg': pkg.id, 'data-domain': domain.title },
    el('div', { class: 'gmk-card__head' },
      el('span', { class: `gmk-card__icon ${domain.cls}`, 'aria-hidden': 'true' }, icon(domain.icon, 20)),
      el('div', { class: 'gmk-card__titlewrap' },
        el('div', { class: 'gmk-card__title' }, pkg.titleFa || pkg.id),
        el('div', { class: 'gmk-card__badges' },
          badge(STATUS_LABEL[pkg.status] ?? fa(pkg.status), STATUS_CLASS[pkg.status] ?? 'badge--neutral'),
          pkg.body?.mode ? badge(`حالت ${MODE_LABEL[pkg.body.mode] ?? fa(pkg.body.mode)}`, 'badge--accent') : null
        )
      )
    ),
    el('div', { class: 'gmk-card__facts' },
      el('span', { class: `gmk-chip ${domain.cls}` },
        el('span', { class: 'gmk-chip__dot', 'aria-hidden': 'true' }), domain.title),
      age ? el('span', { class: 'gmk-fact' }, icon('student', 12), `سن ${fa(age.min)} تا ${fa(age.max)}`) : null,
      el('span', { class: 'gmk-fact' }, icon('layers', 12), difficultyOf(pkg))
    ),
    el('div', { class: 'gmk-card__meta' },
      el('span', { class: 'gmk-id' }, pkg.id),
      el('span', {}, `نسخهٔ ${fa(pkg.version)}`),
      el('span', {}, `شواهد ${fa(pkg.evidenceLevel ?? '—')}`),
      el('span', {}, `${fa(missionsCount)} مأموریت`)
    ),
    doseText(pkg.dose) ? el('div', { class: 'gmk-card__dose' }, icon('clock', 12), doseText(pkg.dose)) : null,
    actions
  );
}

function arcadeCard(game) {
  const d = REHACOM_GROUP_BY_ID[game.group] ?? FALLBACK_DOMAIN;
  return el('div', { class: 'card gmk-card gmk-card--arcade', 'data-arcade': game.slug, 'data-domain': d.title },
    el('div', { class: 'gmk-card__head' },
      el('span', { class: `gmk-card__icon ${d.cls}`, 'aria-hidden': 'true' }, icon(d.icon, 20)),
      el('div', { class: 'gmk-card__titlewrap' },
        el('div', { class: 'gmk-card__title' }, game.titleFa),
        el('div', { class: 'gmk-card__badges' },
          badge('فعالیت مستقل', 'badge--accent'),
          badge('سطح صفر', 'badge--neutral')
        )
      )
    ),
    el('div', { class: 'gmk-card__facts' },
      el('span', { class: `gmk-chip ${d.cls}` },
        el('span', { class: 'gmk-chip__dot', 'aria-hidden': 'true' }), d.title),
      game.reha ? el('span', { class: 'gmk-fact' }, icon('star', 12), game.reha) : null
    ),
    el('p', { class: 'gmk-arcade__desc' }, game.desc),
    el('div', { class: 'gmk-card__meta' },
      el('span', { class: 'gmk-id' }, game.slug),
      el('span', {}, game.source)
    ),
    el('div', { class: 'gmk-card__actions' },
      el('button', {
        class: 'btn btn--primary btn--sm', type: 'button',
        title: 'اجرای مستقیم روی تبلت در جلسهٔ درمان — بدون ثبت نتیجه',
        'aria-label': `بازکردن فعالیت ${game.titleFa}`,
        onclick: (e) => lockBtn(e.currentTarget, () => {
          window.open(`/arcade/${game.slug}/`, '_blank', 'noopener');
        })
      }, icon('eye', 14), 'بازکردن فعالیت')
    )
  );
}

function pkgToolbar(state, domains, onFilter) {
  const search = el('input', {
    class: 'input', type: 'search', placeholder: 'جست‌وجوی نام بازی…',
    'aria-label': 'جست‌وجوی بازی', autocomplete: 'off'
  });
  search.addEventListener('input', () => { state.q = search.value.trim(); onFilter(); });

  const domainSel = el('select', { class: 'select', 'aria-label': 'فیلتر حوزهٔ شناختی' },
    el('option', { value: '' }, 'همهٔ حوزه‌ها'),
    ...domains.map((d) => el('option', { value: d }, d)));
  domainSel.addEventListener('change', () => { state.domain = domainSel.value; onFilter(); });

  const statusSel = el('select', { class: 'select', 'aria-label': 'فیلتر وضعیت انتشار' },
    el('option', { value: '' }, 'همهٔ وضعیت‌ها'),
    ...Object.entries(STATUS_LABEL).map(([k, v]) => el('option', { value: k }, v)));
  statusSel.addEventListener('change', () => { state.status = statusSel.value; onFilter(); });

  const count = el('span', { class: 'gmk-toolbar__count', 'data-count': '' }, '');

  return {
    root: el('div', { class: 'gmk-toolbar' },
      el('div', { class: 'gmk-toolbar__search' }, search),
      el('div', { class: 'gmk-toolbar__filters' }, domainSel, statusSel, count)
    ),
    setCount: (shown, total) => {
      count.textContent = shown === total ? `${fa(total)} بازی` : `${fa(shown)} از ${fa(total)} بازی`;
    }
  };
}

function matchesFilters(entry, state, goalNames) {
  const domain = domainOfEntry(entry);
  if (state.status && entry.kind === 'pkg' && entry.pkg.status !== state.status) return false;
  if (state.status && entry.kind === 'arcade' && state.status !== 'published') return false;
  if (state.domain && domain.title !== state.domain) return false;
  if (state.q) {
    const hay = entry.kind === 'arcade'
      ? `${entry.game.titleFa ?? ''} ${entry.game.slug} ${entry.game.reha ?? ''} ${entry.game.desc ?? ''}`
      : `${entry.pkg.titleFa ?? ''} ${entry.pkg.id} ${(entry.pkg.body?.goals ?? []).map((g) => goalNames?.[g] ?? '').join(' ')}`;
    if (!hay.includes(state.q)) return false;
  }
  return true;
}

const STATUS_RANK = { published: 0, review: 1, draft: 2, retired: 3 };

function groupedDeck(entries, goals, goalNames, onDone) {
  const byDomain = new Map();
  for (const e of entries) {
    const d = domainOfEntry(e);
    if (!byDomain.has(d.title)) {
      byDomain.set(d.title, { cls: d.cls, icon: d.icon, codes: d.codes ?? '', pkgs: [], arcade: [] });
    }
    const g = byDomain.get(d.title);
    (e.kind === 'arcade' ? g.arcade : g.pkgs).push(e);
  }
  const titles = [...byDomain.keys()].sort((a, b) => {
    const ia = DOMAIN_ORDER.indexOf(a), ib = DOMAIN_ORDER.indexOf(b);
    return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
  });
  const wrap = el('div', {});
  for (const t of titles) {
    const g = byDomain.get(t);
    g.pkgs.sort((a, b) =>
      (STATUS_RANK[a.pkg.status] ?? 9) - (STATUS_RANK[b.pkg.status] ?? 9) ||
      (a.pkg.id < b.pkg.id ? -1 : a.pkg.id > b.pkg.id ? 1 : 0));
    g.arcade.sort((a, b) => (a.game.slug < b.game.slug ? -1 : a.game.slug > b.game.slug ? 1 : 0));
    const count = g.pkgs.length + g.arcade.length;
    wrap.appendChild(el('section', { class: 'gmk-group' },
      el('div', { class: 'gmk-group__head' },
        el('span', { class: `gmk-chip ${g.cls}` }, el('span', { class: 'gmk-chip__dot', 'aria-hidden': 'true' }), t),
        el('b', { class: 'gmk-group__title' }, `${fa(count)} بازی`),
        g.codes ? el('span', { class: 'gmk-group__codes' }, `ماژول‌های مرجع RehaCom: ${g.codes}`) : null,
        el('span', { class: 'gmk-group__line', 'aria-hidden': 'true' })
      ),
      el('div', { class: 'gmk-deck' },
        g.pkgs.map((e) => pkgCard(e.pkg, goals, goalNames, onDone)),
        g.arcade.map((e) => arcadeCard(e.game))
      )
    ));
  }
  return wrap;
}

async function renderPackagesTab(container) {
  container.replaceChildren(skeletonState('cards', 6));
  let packages = [];
  let goals = [];
  let goalNames = null;
  try {
    const [pkgsRes, goalsRes] = await Promise.all([
      api.get('/api/games/packages'),
      api.get('/api/games/goals').catch(() => null)
    ]);
    packages = pkgsRes.data ?? [];
    if (goalsRes?.data) {
      goals = goalsRes.data;
      goalNames = Object.fromEntries(goals.map((g) => [g.id, g.title_fa]));
    }
  } catch (err) {
    container.replaceChildren(errorState(err, () => renderPackagesTab(container)));
    return;
  }

  const state = { q: '', domain: '', status: '' };
  const entries = [
    ...packages.map((p) => ({ kind: 'pkg', pkg: p, goalNames })),
    ...ARCADE_GAMES.map((g) => ({ kind: 'arcade', game: g }))
  ];
  const domains = [...new Set(entries.map((e) => domainOfEntry(e).title))]
    .sort((a, b) => {
      const ia = DOMAIN_ORDER.indexOf(a), ib = DOMAIN_ORDER.indexOf(b);
      return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
    });
  const toolbar = pkgToolbar(state, domains, apply);
  const rehacomNote = el('p', { class: 'gmk-rehacom-note' },
    icon('star', 13),
    'دسته‌بندی بانک بازی‌ها بر پایهٔ دسته‌ها و ماژول‌های رسمی RehaCom (hasomed) است؛ کارت‌های «فعالیت مستقل» برای اجرای مستقیم روی تبلت در جلسهٔ درمان ساخته شده‌اند و نتیجه‌شان ثبت نمی‌شود.');
  const listWrap = el('div', {});
  const refreshBtn = el('button', {
    class: 'btn btn--ghost btn--icon', type: 'button', title: 'به‌روزرسانی فهرست',
    'aria-label': 'به‌روزرسانی فهرست بازی‌ها',
    onclick: (e) => lockBtn(e.currentTarget, () => renderPackagesTab(container))
  }, icon('refresh', 16));
  toolbar.root.insertBefore(refreshBtn, toolbar.root.firstChild);

  function apply() {
    const filtered = entries.filter((e) => matchesFilters(e, state, goalNames));
    const total = packages.length + ARCADE_GAMES.length;
    toolbar.setCount(filtered.length, total);
    if (!packages.length) {
      listWrap.replaceChildren(emptyState({
        iconName: 'gamepad',
        title: 'هنوز بسته‌ای در بانک بازی‌ها ثبت نشده است',
        hint: 'بسته‌های بازی با نصب یا به‌روزرسانی سامانه در این بانک ثبت می‌شوند — پس از انتشارِ نسخه، برای ارسال به دانش‌آموز آماده می‌شوند.'
      }));
      return;
    }
    if (!filtered.length) {
      listWrap.replaceChildren(emptyState({
        iconName: 'search',
        title: 'با این فیلترها بازی‌ای پیدا نشد',
        hint: 'جست‌وجو یا فیلترها را ساده‌تر کنید.'
      }));
      return;
    }
    listWrap.replaceChildren(groupedDeck(filtered, goals, goalNames, () => renderPackagesTab(container)));
  }

  container.replaceChildren(rehacomNote, toolbar.root, listWrap);
  apply();
}

function renderPrescriptionsTab(container, childId) {
  const wrap = el('div', {},
    el('div', { 'data-rx-panel': '' })
  );
  container.replaceChildren(wrap);
  renderRxPanel(wrap.querySelector('[data-rx-panel]'), { childId: childId || null });
}

function renderReportTab(container, childId) {
  const wrap = el('div', {});
  container.replaceChildren(wrap);
  renderGamesReportPanel(wrap, { childId: childId || null });
}

export async function renderGames(container) {
  const hashQuery = location.hash.split('?')[1] ?? '';
  const params = new URLSearchParams(hashQuery);
  const childId = params.get('child');
  const initialTab = childId ? 'rx' : 'packages';

  const body = el('div', {});
  const tabBar = tabs([
    { key: 'packages', label: 'بانک بازی‌ها', icon: 'gamepad', onSelect: (k) => select(k) },
    { key: 'rx', label: 'ارسال به دانش‌آموز', icon: 'clipboard', onSelect: (k) => select(k) },
    { key: 'report', label: 'گزارش', icon: 'trendingUp', onSelect: (k) => select(k) }
  ], initialTab);

  const wrap = el('div', {},
    el('div', { class: 'page-head' },
      el('div', {},
        el('div', { class: 'page-head__title' }, 'بازی‌ها — میز درمانگر'),
        el('div', { class: 'page-head__desc' },
          'بانک بازی‌ها، ارسال به دانش‌آموز و گزارش اجرا — پیش‌نمایش هر بازی بدون ثبت داده باز می‌شود.')
      )
    ),
    tabBar.root,
    el('div', { style: { marginTop: 'var(--sp-4)' } }, body)
  );
  container.replaceChildren(wrap);

  function select(key) {
    tabBar.setActive(key);
    if (key === 'packages') renderPackagesTab(body);
    else if (key === 'rx') renderPrescriptionsTab(body, childId);
    else renderReportTab(body, childId);
  }
  select(initialTab);
}
