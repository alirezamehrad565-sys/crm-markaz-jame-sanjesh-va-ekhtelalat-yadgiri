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
  ARCADE_GAMES,
  TIER_LABELS,
  TIER_STEP_LABELS,
  ROLE_LABELS,
  ROLE_RANK,
  AGE_BANDS,
  KIND_TIER_ROLE,
  kindTierRoleOfPkg,
  pkgMatchesKind,
  PATHWAY_SUGGEST,
  ageFitsBand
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
const STATUS_RANK = { published: 0, review: 1, draft: 2, retired: 3 };

const DOMAIN_BY_GOAL = REHACOM_GROUP_BY_GOAL;
const FALLBACK_DOMAIN = REHACOM_GROUP_BY_ID.general;
const DOMAIN_ORDER = REHACOM_GROUPS.map((g) => g.title);

const ROLE_CLASS = { warmup: 'gmk-role--warm', main: 'gmk-role--main', closing: 'gmk-role--close' };
const SLOT_CLASS = { warmup: 'gmk-path__step--warm', main: 'gmk-path__step--main', closing: 'gmk-path__step--close' };
const PATH_SLOTS = [
  { slot: 'warmup', title: ROLE_LABELS.warmup, time: '۲ تا ۴ دقیقه', cap: 1 },
  { slot: 'main', title: ROLE_LABELS.main, time: '۱۰ تا ۲۰ دقیقه', cap: 2 },
  { slot: 'closing', title: ROLE_LABELS.closing, time: '۲ تا ۴ دقیقه', cap: 1 }
];
const GROUP_ORDER_NOTE = {
  attention: `ترتیب ارائه در جلسه: ${TIER_LABELS.join(' ← ')}`,
  visualmotor: 'کاندید خاتمه‌کنندهٔ جلسه'
};
const GROUP_ORDER_DEFAULT = 'این دسته در بلوک اصلی جلسه می‌نشیند';
const SESSION_DRAFT_KEY = 'gmk_session_draft';
const SESSION_MODULE_SPEC = ['./session-mode.js'].join('');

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

function metaOf(entry, goals) {
  if (entry.kind === 'arcade') {
    return {
      tier: entry.game.tier ?? null,
      roles: entry.game.roles ?? ['main'],
      ages: entry.game.ages ?? null,
      minutes: entry.game.minutes ?? null
    };
  }
  const tr = kindTierRoleOfPkg(entry.pkg);
  return { tier: tr.tier, roles: tr.roles, ages: ageOf(entry.pkg, goals ?? []), minutes: null };
}

function primaryRole(roles) {
  return roles[0] ?? 'main';
}

function roleRankOf(roles) {
  return Math.min(...roles.map((r) => ROLE_RANK[r] ?? 1));
}

function hasAgeRange(ages) {
  return !!(ages && ages.min != null && ages.max != null);
}

function minutesText(minutes) {
  if (!hasAgeRange(minutes)) return null;
  const mid = Math.round((minutes.min + minutes.max) / 2);
  return `حدود ${fa(mid)} دقیقه`;
}

function kindRefOfPkg(pkg) {
  const keys = [];
  const missions = Array.isArray(pkg.body?.missions) ? pkg.body.missions : [];
  for (const m of missions) {
    if (m?.game) keys.push(m.game);
    if (Array.isArray(m?.items)) for (const it of m.items) if (it?.type) keys.push(it.type);
  }
  keys.push(...(Array.isArray(pkg.body?.goals) ? pkg.body.goals : []));
  for (const k of keys) if (KIND_TIER_ROLE[k]) return k;
  return pkg.id;
}

function badge(label, cls) {
  return el('span', { class: `badge ${cls ?? 'badge--neutral'}` }, label);
}

function roleChips(roles) {
  return roles.slice(0, 2).map((r) =>
    el('span', { class: `gmk-role ${ROLE_CLASS[r] ?? 'gmk-role--main'}` }, ROLE_LABELS[r] ?? r));
}

function tierChip(tier, show) {
  if (!show || tier == null) return null;
  return el('span', { class: 'gmk-tier' }, TIER_STEP_LABELS[tier] ?? '');
}

function fitBadgeEl(fits, band) {
  if (band?.min == null || fits == null) return null;
  return el('span', { class: 'gmk-card__fit' }, fits ? `مناسب ${band.label} سال` : 'بیرون از این باند');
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

function addToSession(items, goSession) {
  sessionStorage.setItem(SESSION_DRAFT_KEY, JSON.stringify(items));
  goSession?.();
}

function openPkgDetails(pkg, goals, goalNames, onDone, goSession) {
  const domain = domainOf(pkg, goalNames);
  const missions = Array.isArray(pkg.body?.missions) ? pkg.body.missions : [];
  const age = ageOf(pkg, goals ?? []);
  const goalIds = Array.isArray(pkg.body?.goals) ? pkg.body.goals : [];
  const published = pkg.status === 'published';
  const canPublish = pkg.status === 'draft' || pkg.status === 'review';
  const tr = kindTierRoleOfPkg(pkg);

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
        addToSession([{ slot: primaryRole(tr.roles), type: 'kind', ref: kindRefOfPkg(pkg) }], goSession);
      })
    }, icon('plus', 15), 'افزودن به جلسهٔ درمانی'));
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

function pkgCard(entry, goals, goalNames, band, onDone, goSession) {
  const pkg = entry.pkg;
  const published = pkg.status === 'published';
  const retired = pkg.status === 'retired';
  const domain = domainOf(pkg, goalNames);
  const meta = metaOf(entry, goals);
  const age = meta.ages;
  const missionsCount = Array.isArray(pkg.body?.missions) ? pkg.body.missions.length : 0;
  const ageKnown = hasAgeRange(age);
  const fits = ageFitsBand(age, band);
  const fitState = band?.min != null && ageKnown ? (fits ? 'fit' : 'out') : null;
  const cardCls = ['card', 'gmk-card'];
  if (fitState === 'fit') cardCls.push('gmk-card--agefit');
  if (fitState === 'out') cardCls.push('gmk-card--dim');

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
      'aria-label': `جزئیات و افزودن ${pkg.titleFa || pkg.id} به جلسه`,
      onclick: (e) => lockBtn(e.currentTarget, () => openPkgDetails(pkg, goals, goalNames, onDone, goSession))
    }, icon('plus', 14), 'افزودن به جلسه'),
    retired ? el('span', { class: 'gmk-fact' }, 'ارسال تازه بسته است') : null,
    manageItems.length ? el('span', { style: { flex: '1' } }) : null,
    manageItems.length ? rowMenu({ label: 'مدیریت بازی', items: manageItems }) : null
  );

  return el('div', { class: cardCls.join(' '), 'data-pkg': pkg.id, 'data-domain': domain.title },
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
      ...roleChips(meta.roles),
      tierChip(meta.tier, domain.id === 'attention'),
      age ? el('span', { class: 'gmk-fact' }, icon('student', 12), `سن ${fa(age.min)} تا ${fa(age.max)}`) : null,
      el('span', { class: 'gmk-fact' }, icon('layers', 12), difficultyOf(pkg)),
      fitBadgeEl(fitState === 'fit' ? true : fitState === 'out' ? false : null, band)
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

function arcadeCard(entry, band, goSession) {
  const game = entry.game;
  const d = REHACOM_GROUP_BY_ID[game.group] ?? FALLBACK_DOMAIN;
  const meta = metaOf(entry, []);
  const fits = ageFitsBand(meta.ages, band);
  const fitState = band?.min != null ? (fits ? 'fit' : 'out') : null;
  const cardCls = ['card', 'gmk-card', 'gmk-card--arcade'];
  if (fitState === 'fit') cardCls.push('gmk-card--agefit');
  if (fitState === 'out') cardCls.push('gmk-card--dim');
  const mins = minutesText(meta.minutes);

  return el('div', { class: cardCls.join(' '), 'data-arcade': game.slug, 'data-domain': d.title },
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
      ...roleChips(meta.roles),
      tierChip(meta.tier, d.id === 'attention'),
      game.reha ? el('span', { class: 'gmk-fact' }, icon('star', 12), game.reha) : null,
      fitBadgeEl(fitState === 'fit' ? true : fitState === 'out' ? false : null, band)
    ),
    el('p', { class: 'gmk-arcade__desc' }, game.desc),
    el('div', { class: 'gmk-card__meta' },
      el('span', { class: 'gmk-id' }, game.slug),
      el('span', {}, game.source),
      mins ? el('span', {}, icon('clock', 12), mins) : null
    ),
    el('div', { class: 'gmk-card__actions' },
      el('button', {
        class: 'btn btn--primary btn--sm', type: 'button',
        title: 'اجرای مستقیم روی تبلت در جلسهٔ درمان — بدون ثبت نتیجه',
        'aria-label': `بازکردن فعالیت ${game.titleFa}`,
        onclick: (e) => lockBtn(e.currentTarget, () => {
          window.open(`/arcade/${game.slug}/`, '_blank', 'noopener');
        })
      }, icon('eye', 14), 'بازکردن فعالیت'),
      el('button', {
        class: 'btn btn--soft btn--sm', type: 'button',
        'aria-label': `افزودن ${game.titleFa} به جلسه`,
        onclick: (e) => lockBtn(e.currentTarget, () => {
          addToSession([{ slot: primaryRole(meta.roles), type: 'arcade', ref: game.slug }], goSession);
        })
      }, icon('plus', 14), 'افزودن به جلسه')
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

function ageBandBar(state, onBand) {
  const buttons = AGE_BANDS.map((b) => el('button', {
    class: 'gmk-agetab', type: 'button', dataset: { band: b.id }, 'aria-pressed': 'false',
    onclick: () => { state.band = b.id; sync(); onBand(); }
  }, b.label));
  function sync() {
    for (const [i, b] of buttons.entries()) {
      const on = AGE_BANDS[i].id === state.band;
      b.classList.toggle('gmk-agetab--on', on);
      b.setAttribute('aria-pressed', String(on));
    }
  }
  sync();
  return el('div', { class: 'gmk-agetabs', role: 'group', 'aria-label': 'انتخاب باند سنی' },
    el('span', { class: 'gmk-agetabs__label' }, 'سن کودک'),
    ...buttons);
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

function compareEntries(a, b, band) {
  const ta = a.meta.tier ?? 0;
  const tb = b.meta.tier ?? 0;
  if (ta !== tb) return ta - tb;
  const ra = roleRankOf(a.meta.roles);
  const rb = roleRankOf(b.meta.roles);
  if (ra !== rb) return ra - rb;
  const fa_ = ageFitsBand(a.meta.ages, band) ? 0 : 1;
  const fb = ageFitsBand(b.meta.ages, band) ? 0 : 1;
  if (fa_ !== fb) return fa_ - fb;
  const sa = STATUS_RANK[a.status] ?? 9;
  const sb = STATUS_RANK[b.status] ?? 9;
  if (sa !== sb) return sa - sb;
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

function tierLegend(groupEntries) {
  const present = new Set(groupEntries.map((e) => e.meta.tier).filter((t) => t != null));
  return el('div', { class: 'gmk-tierrow', 'aria-label': 'گام‌های سلسله‌مراتب توجه' },
    ...TIER_STEP_LABELS.map((label, i) => present.has(i)
      ? el('span', { class: 'gmk-tier' }, label)
      : el('span', { class: 'gmk-tier gmk-tier--empty' }, `${TIER_LABELS[i]} — در صف موج بعد`)));
}

function groupedDeck(entries, goals, goalNames, band, onDone, goSession) {
  const byDomain = new Map();
  for (const e of entries) {
    const d = domainOfEntry(e);
    if (!byDomain.has(d.title)) {
      byDomain.set(d.title, { gid: d.id, cls: d.cls, icon: d.icon, codes: d.codes ?? '', rows: [] });
    }
    byDomain.get(d.title).rows.push(e);
  }
  const titles = [...byDomain.keys()].sort((a, b) => {
    const ia = DOMAIN_ORDER.indexOf(a), ib = DOMAIN_ORDER.indexOf(b);
    return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
  });
  const wrap = el('div', {});
  for (const t of titles) {
    const g = byDomain.get(t);
    const rows = g.rows.map((e) => ({
      kind: e.kind,
      pkg: e.pkg,
      game: e.game,
      goalNames: e.goalNames,
      id: e.kind === 'pkg' ? e.pkg.id : e.game.slug,
      status: e.kind === 'pkg' ? e.pkg.status : 'published',
      meta: metaOf(e, goals)
    }));
    rows.sort((a, b) => compareEntries(a, b, band));
    const cards = rows.map((r) => r.kind === 'pkg'
      ? pkgCard(r, goals, goalNames, band, onDone, goSession)
      : arcadeCard(r, band, goSession));
    wrap.appendChild(el('section', { class: 'gmk-group', id: `gmk-cat-${g.gid}` },
      el('div', { class: 'gmk-group__head' },
        el('span', { class: `gmk-chip ${g.cls}` }, el('span', { class: 'gmk-chip__dot', 'aria-hidden': 'true' }), t),
        el('b', { class: 'gmk-group__title' }, `${fa(rows.length)} بازی`),
        g.codes ? el('span', { class: 'gmk-group__codes' }, `ماژول‌های مرجع RehaCom: ${g.codes}`) : null,
        el('span', { class: 'gmk-group__line', 'aria-hidden': 'true' }),
        el('span', { class: 'gmk-group__order' }, GROUP_ORDER_NOTE[g.gid] ?? GROUP_ORDER_DEFAULT)
      ),
      g.gid === 'attention' ? tierLegend(rows) : null,
      el('div', { class: 'gmk-deck' }, cards)
    ));
  }
  return wrap;
}

async function renderPackagesTab(container, goSession) {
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
    container.replaceChildren(errorState(err, () => renderPackagesTab(container, goSession)));
    return;
  }

  const state = { q: '', domain: '', status: '', band: 'all' };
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
    'دسته‌بندی و ترتیب این بانک از کاتالوگ رسمی RehaCom و سلسله‌مراتب توجه Sohlberg و Mateer پیروی می‌کند؛ فعالیت‌های مستقل برای اجرای حضوری روی تبلت ساخته شده‌اند و نتیجه‌شان ثبت نمی‌شود.');
  const ageBar = ageBandBar(state, apply);
  const pathWrap = el('div', {});
  const listWrap = el('div', {});
  const refreshBtn = el('button', {
    class: 'btn btn--ghost btn--icon', type: 'button', title: 'به‌روزرسانی فهرست',
    'aria-label': 'به‌روزرسانی فهرست بازی‌ها',
    onclick: (e) => lockBtn(e.currentTarget, () => renderPackagesTab(container, goSession))
  }, icon('refresh', 16));
  toolbar.root.insertBefore(refreshBtn, toolbar.root.firstChild);

  const currentBand = () => AGE_BANDS.find((b) => b.id === state.band) ?? AGE_BANDS[0];

  function resolveRef(rec) {
    if (rec.type === 'arcade') {
      const game = ARCADE_GAMES.find((x) => x.slug === rec.ref);
      if (!game) return { present: false, groupId: null, groupTitle: '', type: rec.type, ref: rec.ref };
      const d = REHACOM_GROUP_BY_ID[game.group] ?? FALLBACK_DOMAIN;
      return { present: true, title: game.titleFa, groupId: d.id, groupTitle: d.title, type: rec.type, ref: rec.ref };
    }
    const matched = packages.filter((p) => p.status !== 'retired' && pkgMatchesKind(p, rec.ref));
    const pkg = matched.find((p) => p.status === 'published') ?? matched[0];
    if (!pkg) {
      const d = REHACOM_GROUP_BY_ID[KIND_TIER_ROLE[rec.ref]?.group] ?? null;
      return { present: false, groupId: d?.id ?? null, groupTitle: d?.title ?? 'هم‌نقش', type: rec.type, ref: rec.ref };
    }
    const d = domainOf(pkg, goalNames);
    return { present: true, title: pkg.titleFa || pkg.id, groupId: d.id, groupTitle: d.title, type: rec.type, ref: rec.ref };
  }

  function pathPanel() {
    const band = currentBand();
    const sugKey = PATHWAY_SUGGEST[band.id] ? band.id : '۷تا۹';
    const sug = PATHWAY_SUGGEST[sugKey];
    const bandLabel = band.id === 'all' ? 'همهٔ سن‌ها (بر پایهٔ باند ۷ تا ۹ سال)' : `باند ${band.label} سال`;
    const slotNames = PATH_SLOTS.map((s) => {
      const rec = (sug[s.slot] ?? []).map(resolveRef).find((r) => r.present);
      return rec?.title ?? s.title;
    });
    const steps = PATH_SLOTS.map((s, i) => {
      const items = (sug[s.slot] ?? []).slice(0, 3).map((rec) => {
        const res = resolveRef(rec);
        return res.present
          ? el('a', {
              class: 'gmk-path__item', href: `#gmk-cat-${res.groupId}`,
              onclick: (e) => { e.preventDefault(); jumpToGroup(res.groupId); }
            }, res.title)
          : el('a', {
              class: 'gmk-path__item gmk-path__item--norec', href: `#gmk-cat-${res.groupId}`,
              onclick: (e) => { e.preventDefault(); jumpToGroup(res.groupId); }
            }, `فعالیت هم‌نقش دیگری از دستهٔ ${res.groupTitle} را انتخاب کنید`);
      });
      return el('div', { class: `gmk-path__step ${SLOT_CLASS[s.slot]}` },
        el('span', { class: 'gmk-path__kicker' }, `گام ${fa(i + 1)} از ${fa(PATH_SLOTS.length)}`),
        el('b', {}, s.title),
        el('span', { class: 'gmk-path__time' }, s.time),
        el('div', { class: 'gmk-path__list' }, ...items));
    });
    const flow = [];
    steps.forEach((s, i) => {
      flow.push(s);
      if (i < steps.length - 1) {
        flow.push(el('span', { class: 'gmk-path__arrow', 'aria-hidden': 'true' }, icon('chevL', 16)));
      }
    });
    return el('details', { class: 'gmk-path' },
      el('summary', { class: 'gmk-path__summary' },
        icon('clock', 15),
        el('b', {}, 'مسیر جلسهٔ پیشنهادی'),
        el('span', { class: 'gmk-path__band' }, bandLabel),
        el('span', { class: 'gmk-path__peek' }, slotNames.join(' ← '))
      ),
      el('div', { class: 'gmk-path__body' },
        el('div', { class: 'gmk-path__steps' }, ...flow),
        el('div', { class: 'gmk-path__actions' },
          el('button', {
            class: 'btn btn--primary gmk-path__cta', type: 'button',
            onclick: (e) => lockBtn(e.currentTarget, placePath)
          }, icon('clipboard', 15), 'چیدن این مسیر در جلسه')
        )
      )
    );
  }

  function jumpToGroup(gid) {
    if (!gid) return;
    document.getElementById(`gmk-cat-${gid}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function placePath() {
    const caps = Object.fromEntries(PATH_SLOTS.map((s) => [s.slot, s.cap]));
    const bandId = currentBand().id;
    const sug = PATHWAY_SUGGEST[PATHWAY_SUGGEST[bandId] ? bandId : '۷تا۹'];
    const draft = [];
    for (const s of PATH_SLOTS) {
      const recs = (sug[s.slot] ?? []).map(resolveRef).filter((r) => r.present);
      for (const r of recs.slice(0, caps[s.slot])) {
        draft.push({ slot: s.slot, type: r.type, ref: r.ref });
      }
    }
    sessionStorage.setItem(SESSION_DRAFT_KEY, JSON.stringify(draft));
    goSession?.();
  }

  function apply() {
    const filtered = entries.filter((e) => matchesFilters(e, state, goalNames));
    const total = packages.length + ARCADE_GAMES.length;
    toolbar.setCount(filtered.length, total);
    pathWrap.replaceChildren(pathPanel());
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
        hint: 'باند سنی را روی همهٔ سن‌ها برگردانید یا فیلترها را ساده‌تر کنید.'
      }));
      return;
    }
    listWrap.replaceChildren(groupedDeck(filtered, goals, goalNames, currentBand(), () => renderPackagesTab(container, goSession), goSession));
  }

  container.replaceChildren(rehacomNote, ageBar, pathWrap, toolbar.root, listWrap);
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

function renderSessionTab(container, childId) {
  const host = el('div', { 'data-session-host': '' });
  container.replaceChildren(host);
  import(SESSION_MODULE_SPEC)
    .then((m) => {
      const render = m?.renderSessionMode;
      if (typeof render !== 'function') throw new Error('renderSessionMode');
      render(host, { childId: childId || null });
    })
    .catch(() => {
      host.replaceChildren(emptyState({ iconName: 'gamepad', title: 'این بخش هنوز فعال نشده است' }));
    });
}

export async function renderGames(container) {
  const hashQuery = location.hash.split('?')[1] ?? '';
  const params = new URLSearchParams(hashQuery);
  const childId = params.get('child');
  const wantsSession = params.get('session') === '1';
  const initialTab = childId ? 'rx' : wantsSession ? 'session' : 'packages';

  const body = el('div', {});
  const tabBar = tabs([
    { key: 'packages', label: 'بانک بازی‌ها', icon: 'gamepad', onSelect: (k) => select(k) },
    { key: 'rx', label: 'ارسال به دانش‌آموز', icon: 'clipboard', onSelect: (k) => select(k) },
    { key: 'report', label: 'گزارش', icon: 'trendingUp', onSelect: (k) => select(k) },
    { key: 'session', label: 'حالت جلسه', icon: 'zap', onSelect: (k) => select(k) }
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
    if (key === 'packages') renderPackagesTab(body, () => select('session'));
    else if (key === 'rx') renderPrescriptionsTab(body, childId);
    else if (key === 'report') renderReportTab(body, childId);
    else renderSessionTab(body, childId);
  }
  select(initialTab);
}
