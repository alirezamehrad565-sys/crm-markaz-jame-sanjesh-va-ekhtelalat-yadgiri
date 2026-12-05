import { api } from '../api.js';
import { fa, formatJalaliDateTime } from '../format.js';
import {
  el, icon, toast, toastError, lockBtn, confirmModal, skeletonState, errorState, tabs, emptyState, openModal, rowMenu
} from '../ui.js';
import { renderRxPanel, renderGamesReportPanel, prescribeModal } from '../games-console.js';
import { renderSessionMode } from './session-mode.js';
import { sameOriginPathOf } from './session-mode.js';
import {
  REHACOM_GROUPS,
  REHACOM_GROUP_BY_ID,
  REHACOM_GROUP_BY_GOAL,
  rehacomGroupOfGoal,
  ARCADE_GAMES,
  TIER_STEP_LABELS,
  ROLE_LABELS,
  ROLE_RANK,
  AGE_BANDS,
  KIND_TIER_ROLE,
  kindTierRoleOfPkg,
  pkgMatchesKind,
  pathwaySuggestOf,
  ageFitsBand
} from '../rehacom.js';
import { session } from '../api.js';
import { SD_EXERCISES, SD_DOMAINS } from '../sd-exercises.js';
import { openGamePlayer, arcadePlayerSrc, sdPlayerSrc } from '../game-player.js';

/* درجهٔ شواهد علمی تمرین‌های سیناپس‌دوجو (موج ۱.۲۷.۱۳۷ — سند کامل: docs/games/SCIENTIFIC-TAXONOMY.fa.md) */
const SD_TIER_LABEL = { A: 'پایهٔ آزمون استاندارد', B: 'پارادایم شناخته‌شده', C: 'بازی الهام‌گرفته' };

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
  { slot: 'warmup', title: ROLE_LABELS.warmup, cap: 1 },
  { slot: 'main', title: ROLE_LABELS.main, cap: 2 },
  { slot: 'closing', title: ROLE_LABELS.closing, cap: 1 }
];
const SESSION_DRAFT_KEY = 'gmk_session_draft';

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

const KIND_STAGE_COUNT = { gonogo: 6, numline: 6 };

function difficultyOf(pkg) {
  if ((pkg.body?.mode ?? 'training') === 'assessment') return 'پروتکل ثابت';
  if (pkg.body?.stages_enabled === false) return 'تک‌مرحله‌ای';
  const game = pkg.body?.missions?.[0]?.game;
  return `${fa(KIND_STAGE_COUNT[game] ?? 5)} مرحلهٔ پیشرفتی`;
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
  const r = roles[0] ?? 'main';
  return [el('span', { class: `gmk-role ${ROLE_CLASS[r] ?? 'gmk-role--main'}` }, ROLE_LABELS[r] ?? r)];
}

function tierChip(tier, show) {
  if (!show || tier == null) return null;
  return el('span', { class: 'gmk-tier' }, TIER_STEP_LABELS[tier] ?? '');
}

function fitBadgeEl(fits, band) {
  if (band?.min == null || fits == null) return null;
  return el('span', { class: 'gmk-card__fit' }, fits ? `مناسب ${band.label}` : 'بیرون از این باند');
}

export function slotMinutesFa(minutes) {
  if (!minutes || minutes.length !== 2 || minutes[0] == null || minutes[1] == null) return '';
  return `${fa(minutes[0])} تا ${fa(minutes[1])} دقیقه`;
}

export function pathwaySlotsOf(bandId) {
  const sug = pathwaySuggestOf(bandId);
  return PATH_SLOTS.map((s) => {
    const rows = sug.filter((r) => r.slot === s.slot);
    return { slot: s.slot, title: s.title, cap: s.cap, minutes: rows[0]?.minutes ?? null, rows };
  });
}

function isManager() {
  return session.user?.role === 'manager';
}

/* پیش‌نمایش بستهٔ منتشرشده در پخش‌کنندهٔ درون‌اپ — سرور نشانی را با publicBaseUrl مطلق هم می‌سازد؛
   با sameOriginPathOf به مسیر نسبی هم‌مبدأ تبدیل می‌شود تا فریم‌شدن درون‌اپی همیشه مجاز بماند
   (مسیر کودک /m/:token و /play/preview/:token دست‌نخورده می‌ماند)؛ هیچ داده‌ای ثبت نمی‌شود و توکن ۳۰ دقیقه اعتبار دارد. */
async function previewInPlayer(pkg, domain) {
  let data;
  try {
    data = (await api.post('/api/games/preview', { package_id: pkg.id, version: pkg.version })).data;
  } catch (err) {
    toastError(err);
    return;
  }
  openGamePlayer({
    title: pkg.titleFa || pkg.id,
    chip: domain?.title ?? null,
    chipCls: domain?.cls ?? null,
    src: sameOriginPathOf(data.url)
  });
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
  const tr = kindTierRoleOfPkg(pkg);

  const detail = (label, value) => [
    el('div', { class: 'gmk-detail__dt' }, label),
    el('div', { class: 'gmk-detail__dd' }, value)
  ];

  const body = el('div', {},
    el('div', { class: 'gmk-detail__grid' },
      ...detail('شناسهٔ بسته', el('span', { class: 'gmk-ltr' }, pkg.id)),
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
      onclick: (e) => lockBtn(e.currentTarget, async () => { close(); await previewInPlayer(pkg, domain); })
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
  actions.push((close) => el('button', { class: 'btn btn--ghost', type: 'button', onclick: close }, 'بستن'));
  // انتشار/بازنشستگی فقط از منوی «مدیریت بازی» روی کارت در دسترس است — کنار اکشن جلسه نمی‌نشیند.

  openModal({
    title: `${pkg.titleFa || pkg.id} — جزئیات بازی`,
    body,
    actions
  });
}

function pkgDesc(pkg, goalNames, domain) {
  const goalIds = Array.isArray(pkg.body?.goals) ? pkg.body.goals : [];
  const goalTitle = goalIds.length ? goalNames?.[goalIds[0]] : null;
  return `تمرینِ ${goalTitle || domain.title}`;
}

function pkgCard(entry, goals, goalNames, band, onDone, goSession) {
  const pkg = entry.pkg;
  const published = pkg.status === 'published';
  const domain = domainOf(pkg, goalNames);
  const meta = metaOf(entry, goals);
  const age = meta.ages;
  const tr = kindTierRoleOfPkg(pkg);
  const ageKnown = hasAgeRange(age);
  const fits = ageFitsBand(age, band);
  const fitState = band?.min != null && ageKnown ? (fits ? 'fit' : 'out') : null;
  const cardCls = ['card', 'gmk-card'];
  if (fitState === 'fit') cardCls.push('gmk-card--agefit');
  if (fitState === 'out') cardCls.push('gmk-card--dim');

  const manageItems = [
    /* جزئیات از ردیف اکشن‌ها به منوی مدیریت منتقل شد — منو حالا همیشه روی کارت بسته هست */
    {
      label: 'جزئیات', icon: 'info',
      onclick: () => openPkgDetails(pkg, goals, goalNames, onDone, goSession)
    }
  ];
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
          'aria-label': `شروع تمرین ${pkg.titleFa || pkg.id}`,
          onclick: (e) => lockBtn(e.currentTarget, () => previewInPlayer(pkg, domain))
        }, icon('play', 14), 'شروع تمرین')
      : null,
    published
      ? el('button', {
          class: 'btn btn--soft btn--sm', type: 'button',
          title: 'یک‌کلیکه به جلسه اضافه می‌شود — اسلاتِ نقش اصلی این بازی پیش‌فرض می‌شود',
          'aria-label': `افزودن ${pkg.titleFa || pkg.id} به جلسه`,
          onclick: (e) => lockBtn(e.currentTarget, () => {
            addToSession([{ slot: primaryRole(tr.roles), type: 'kind', ref: kindRefOfPkg(pkg) }], goSession);
          })
        }, icon('plus', 14), 'افزودن به جلسه')
      : null,
    el('span', { style: { flex: '1' } }),
    rowMenu({ label: 'مدیریت بازی', items: manageItems })
  );

  return el('div', { class: cardCls.join(' '), 'data-pkg': pkg.id, 'data-domain': domain.title },
    el('div', { class: 'gmk-card__head' },
      el('span', { class: `gmk-card__icon ${domain.cls}`, 'aria-hidden': 'true' }, icon(domain.icon, 20)),
      el('div', { class: 'gmk-card__titlewrap' },
        el('div', { class: 'gmk-card__title' }, pkg.titleFa || pkg.id),
        published ? null : el('div', { class: 'gmk-card__badges' },
          badge(STATUS_LABEL[pkg.status] ?? fa(pkg.status), STATUS_CLASS[pkg.status] ?? 'badge--neutral'))
      )
    ),
    el('p', { class: 'gmk-card__desc' }, pkgDesc(pkg, goalNames, domain)),
    el('div', { class: 'gmk-card__facts' },
      el('span', { class: `gmk-chip ${domain.cls}` },
        el('span', { class: 'gmk-chip__dot', 'aria-hidden': 'true' }), domain.title),
      ...roleChips(meta.roles),
      tierChip(meta.tier, domain.id === 'attention'),
      ageKnown ? el('span', { class: 'gmk-fact' }, icon('student', 12), `سن ${fa(age.min)} تا ${fa(age.max)}`) : null,
      fitBadgeEl(fitState === 'fit' ? true : fitState === 'out' ? false : null, band)
    ),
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
        el('div', { class: 'gmk-card__title' }, game.titleFa)
      )
    ),
    el('p', { class: 'gmk-arcade__desc' }, game.desc),
    el('div', { class: 'gmk-card__facts' },
      el('span', { class: `gmk-chip ${d.cls}` },
        el('span', { class: 'gmk-chip__dot', 'aria-hidden': 'true' }), d.title),
      ...roleChips(meta.roles),
      mins ? el('span', { class: 'gmk-fact' }, icon('clock', 12), mins) : null,
      fitBadgeEl(fitState === 'fit' ? true : fitState === 'out' ? false : null, band)
    ),
    el('div', { class: 'gmk-card__actions' },
      el('button', {
        class: 'btn btn--primary btn--sm', type: 'button',
        title: 'اجرای تمرین درون اپ — بدون ثبت نتیجه (ثبت فقط در حالت جلسه)',
        'aria-label': `شروع تمرین ${game.titleFa}`,
        onclick: (e) => lockBtn(e.currentTarget, () => {
          openGamePlayer({ title: game.titleFa, chip: d.title, chipCls: d.cls, src: arcadePlayerSrc(game.slug) });
        })
      }, icon('play', 14), 'شروع تمرین'),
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

const SD_CLUB_DOMAIN_KEY = 'gmk_sd_domain';

function sdSvgNode(svgHtml, extraCls) {
  const span = document.createElement('span');
  span.className = 'sd-fig' + (extraCls ? ` ${extraCls}` : '');
  span.setAttribute('aria-hidden', 'true');
  span.innerHTML = svgHtml;
  return span;
}

function sdMinutesText(minutes) {
  const [a, b] = minutes ?? [2, 3];
  return a === b ? `حدود ${fa(a)} دقیقه` : `${fa(a)} تا ${fa(b)} دقیقه`;
}

function sdCard(ex, goSession) {
  const dom = SD_DOMAINS.find((d) => d.id === ex.domain) ?? SD_DOMAINS[0];
  const group = REHACOM_GROUP_BY_ID[ex.group] ?? REHACOM_GROUP_BY_ID.general;
  const tierLabel = SD_TIER_LABEL[ex.tier] ?? '';
  return el('div', { class: 'card gmk-card gmk-sd-card', 'data-sd-ex': ex.id, 'data-sd-group': ex.group },
    el('div', { class: 'gmk-card__head' },
      el('span', { class: 'gmk-sd-card__fig', 'aria-hidden': 'true' }, sdSvgNode(ex.svg)),
      el('div', { class: 'gmk-card__titlewrap' },
        el('div', { class: 'gmk-card__title' }, ex.name),
        el('div', { class: 'gmk-sd-card__sub' }, dom.title)
      )
    ),
    el('div', { class: 'gmk-card__facts' },
      el('span', { class: `gmk-chip ${group.cls || 'gmk-chip--d1'}`, title: group.desc },
        el('span', { class: 'gmk-chip__dot', 'aria-hidden': 'true' }), group.title),
      el('span', { class: `gmk-sd-tier gmk-sd-tier--${ex.tier}`, title: `${tierLabel} — مبنای علمی: ${ex.ref}` }, `شواهد ${ex.tier}`),
      el('span', { class: 'gmk-fact' }, icon('clock', 12), sdMinutesText(ex.minutes))
    ),
    el('div', { class: 'gmk-card__actions' },
      el('button', {
        class: 'btn btn--primary btn--sm', type: 'button',
        title: 'اجرای تمرین درون اپ — بدون ثبت نتیجه (ثبت فقط در حالت جلسه)',
        'aria-label': `شروع تمرین ${ex.name}`,
        onclick: (e) => lockBtn(e.currentTarget, () => {
          openGamePlayer({ title: ex.name, chip: dom.title, chipCls: dom.cls, src: sdPlayerSrc(ex.id) });
        })
      }, icon('play', 14), 'شروع تمرین'),
      el('button', {
        class: 'btn btn--soft btn--sm', type: 'button',
        'aria-label': `افزودن ${ex.name} به جلسه`,
        onclick: (e) => lockBtn(e.currentTarget, () => {
          addToSession([{ slot: 'main', type: 'arcade', ref: 'sd-' + ex.id + '-fa' }], goSession);
        })
      }, icon('plus', 14), 'افزودن به جلسه')
    )
  );
}

function sdClubSection(state, onFilter, goSession) {
  const q = (state.q || '').trim();
  const domTitle = (id) => (SD_DOMAINS.find((d) => d.id === id) ?? {}).title ?? '';
  const groupTitle = (id) => (REHACOM_GROUP_BY_ID[id] ?? {}).title ?? '';
  /* گروه‌های مرکز حاضر در کاتالوگ، به ترتیب رسمی REHACOM_GROUPS */
  const presentGroups = REHACOM_GROUPS.filter((g) => SD_EXERCISES.some((e) => e.group === g.id));
  if (sdState.group && !presentGroups.some((g) => g.id === sdState.group)) sdState.group = '';
  const filtered = SD_EXERCISES.filter((e) => {
    if (sdState.group && e.group !== sdState.group) return false;
    if (!q) return true;
    const hay = `${e.name} ${e.id} ${domTitle(e.domain)} ${groupTitle(e.group)} ${e.ref ?? ''}`;
    return hay.includes(q);
  });

  const chips = [
    el('button', {
      class: 'gmk-sd-chip' + (sdState.group === '' ? ' gmk-sd-chip--on' : ''), type: 'button',
      'aria-pressed': String(sdState.group === ''),
      onclick: () => { sdState.group = ''; sdPersist(); onFilter(); }
    }, 'همهٔ گروه‌های مرکز'),
    ...presentGroups.map((g) => el('button', {
      class: 'gmk-sd-chip' + (sdState.group === g.id ? ' gmk-sd-chip--on' : ''), type: 'button',
      'aria-pressed': String(sdState.group === g.id),
      title: g.desc,
      onclick: () => { sdState.group = g.id; sdPersist(); onFilter(); }
    }, g.title))
  ];

  const count = filtered.length === SD_EXERCISES.length
    ? `${fa(SD_EXERCISES.length)} تمرین`
    : `${fa(filtered.length)} از ${fa(SD_EXERCISES.length)} تمرین`;

  const deck = filtered.length
    ? el('div', { class: 'gmk-deck gmk-sd__deck' }, ...filtered.map((e) => sdCard(e, goSession)))
    : emptyState({
      iconName: 'search',
      title: 'با این فیلتر تمرینی پیدا نشد',
      hint: 'گروه را روی «همهٔ گروه‌های مرکز» برگردانید یا واژهٔ جست‌وجو را ساده‌تر کنید.'
    });

  return [
    el('div', { class: 'card gmk-card gmk-sd__intro' },
      el('div', { class: 'gmk-card__head' },
        el('span', { class: 'gmk-sd__brand', 'aria-hidden': 'true' },
          sdSvgNode(SD_EXERCISES.find((x) => x.id === 'memoria').svg, 'sd-fig--brand')),
        el('div', { class: 'gmk-card__titlewrap' },
          el('div', { class: 'gmk-card__title' }, 'باشگاه سیناپس‌دوجو'),
          el('div', { class: 'gmk-sd-card__sub' }, 'کاتالوگ کامل تمرین‌های شناختی و دوسویه — متن و فونت فارسی، بدون تغییر در خود بازی‌ها')
        )
      ),
      el('p', { class: 'gmk-card__desc' },
        '۴۰ تمرین بر پایهٔ پارادایم‌های شناختی شناخته‌شده (فلنکر، استروپ، کورسی، ن‌پشت، برج لندن و…)، دسته‌بندی‌شده در گروه‌های علمی مرکز با درجه‌بندی شواهد (A آزمون استاندارد / B پارادایم شناخته‌شده / C بازی الهام‌گرفته). از طریق جلسهٔ درمانگر برای دانش‌آموز صادر می‌شود و نتیجه‌اش در موتور ثبت نتایج و پروفایل دانش‌آموز می‌نشیند.'),
      el('div', { class: 'gmk-card__actions' },
        el('button', { class: 'btn btn--primary btn--sm', type: 'button',
          'aria-label': 'اجرای باشگاه سیناپس‌دوجو درون اپ',
          onclick: (e) => lockBtn(e.currentTarget, () => {
            /* اپ وندور سیناپس‌دوجو هم‌مبدأ است (سرصفحه‌هایش در موج موازی فریم‌پذیر می‌شود) */
            openGamePlayer({ title: 'باشگاه سیناپس‌دوجو', src: '/play/sd/?embed=1&theme=dark' });
          })
        }, icon('play', 14), 'شروع باشگاه'),
        el('a', { class: 'btn btn--soft btn--sm', href: '/play/sd/guide.html', target: '_blank', rel: 'noopener',
          'aria-label': 'راهنمای تمرین‌های سیناپس‌دوجو در تب تازه' }, icon('book', 14), 'راهنمای کامل')
      )
    ),
    el('div', { class: 'gmk-sd__bar' },
      el('div', { class: 'gmk-sd__chips', role: 'group', 'aria-label': 'فیلتر گروه علمی مرکز برای تمرین‌های سیناپس‌دوجو' }, ...chips),
      el('span', { class: 'gmk-toolbar__count' }, count)
    ),
    deck
  ];
}

function sdPersist() {
  try { localStorage.setItem(SD_CLUB_DOMAIN_KEY, sdState.group); } catch (e) { /* بی‌اهمیت */ }
}

const sdState = { group: (function () {
  try { return localStorage.getItem(SD_CLUB_DOMAIN_KEY) ?? ''; } catch (e) { return ''; }
})() };

function pkgToolbar(state, domains, ageBarEl, onFilter) {
  const search = el('input', {
    class: 'input', type: 'search', placeholder: 'جست‌وجوی نام بازی…',
    'aria-label': 'جست‌وجوی بازی', autocomplete: 'off'
  });
  search.addEventListener('input', () => { state.q = search.value.trim(); onFilter(); });

  const domainSel = el('select', { class: 'select', 'aria-label': 'فیلتر حوزهٔ شناختی' },
    el('option', { value: '' }, 'همهٔ حوزه‌ها'),
    ...domains.map((d) => el('option', { value: d }, d)));
  domainSel.addEventListener('change', () => { state.domain = domainSel.value; onFilter(); });

  const count = el('span', { class: 'gmk-toolbar__count', 'data-count': '' }, '');

  return {
    root: el('div', { class: 'gmk-toolbar' },
      el('div', { class: 'gmk-toolbar__search' }, search),
      el('div', { class: 'gmk-toolbar__filters' }, domainSel),
      ageBarEl,
      count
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
    ...buttons);
}

function bandOfState(state) {
  return AGE_BANDS.find((b) => b.id === state.band) ?? AGE_BANDS[0];
}

function matchesBase(entry, state, goalNames) {
  const domain = domainOfEntry(entry);
  if (state.domain && domain.title !== state.domain) return false;
  if (state.q) {
    const hay = entry.kind === 'arcade'
      ? `${entry.game.titleFa ?? ''} ${entry.game.slug} ${entry.game.reha ?? ''} ${entry.game.desc ?? ''}`
      : `${entry.pkg.titleFa ?? ''} ${entry.pkg.id} ${(entry.pkg.body?.goals ?? []).map((g) => goalNames?.[g] ?? '').join(' ')}`;
    if (!hay.includes(state.q)) return false;
  }
  return true;
}

function bandHides(entry, band, goals) {
  const ages = metaOf(entry, goals).ages;
  return hasAgeRange(ages) && !ageFitsBand(ages, band);
}

function matchesFilters(entry, state, goalNames, goals) {
  if (!matchesBase(entry, state, goalNames)) return false;
  if (!state.showOut && bandHides(entry, bandOfState(state), goals)) return false;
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

function groupedDeck(entries, goals, goalNames, band, onDone, goSession) {
  const byDomain = new Map();
  for (const e of entries) {
    const d = domainOfEntry(e);
    if (!byDomain.has(d.title)) {
      byDomain.set(d.title, { gid: d.id, cls: d.cls, rows: [] });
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
        el('span', { class: 'gmk-group__line', 'aria-hidden': 'true' })
      ),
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

  const state = { q: '', domain: '', band: 'all', showOut: false };
  const pkgEntries = packages.map((p) => ({ kind: 'pkg', pkg: p, goalNames }));
  const publishedPkgs = pkgEntries.filter((e) => e.pkg.status === 'published');
  const draftPkgs = pkgEntries.filter((e) => e.pkg.status === 'draft' || e.pkg.status === 'review');
  const entries = [
    ...publishedPkgs,
    /* موج ۱.۲۷.۱۳۷ — تمرین‌های sd-* در بخش «باشگاه سیناپس‌دوجو» رندر می‌شوند، نه در دستهٔ اصلی */
    /* بازی‌های بازنشسته از دستهٔ اصلی پنهان می‌شوند؛ صفحه‌ها و نتایج قدیمی دست‌نخورده می‌مانند */
    ...ARCADE_GAMES.filter((g) => !g.slug.startsWith('sd-') && !g.retired).map((g) => ({ kind: 'arcade', game: g }))
  ];
  const domains = [...new Set(entries.map((e) => domainOfEntry(e).title))]
    .sort((a, b) => {
      const ia = DOMAIN_ORDER.indexOf(a), ib = DOMAIN_ORDER.indexOf(b);
      return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
    });
  const ageBar = ageBandBar(state, apply);
  const toolbar = pkgToolbar(state, domains, ageBar, apply);
  const bandToggleWrap = el('div', { class: 'gmk-outband__wrap' });
  const pathWrap = el('div', {});
  const listWrap = el('div', {});

  const currentBand = () => bandOfState(state);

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
    const slots = pathwaySlotsOf(band.id);
    const bandLabel = band.id === 'all' ? 'همهٔ سن‌ها (بر پایهٔ نردبان ۷ تا ۱۲ سال)' : `باند ${band.label}`;
    const slotNames = slots.map((s) => {
      const rec = s.rows.map(resolveRef).find((r) => r.present);
      return rec?.title ?? s.title;
    });
    const steps = slots.map((s, i) => {
      const items = s.rows.slice(0, 3).map((rec) => {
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
        el('span', { class: 'gmk-path__kicker' }, `گام ${fa(i + 1)} از ${fa(slots.length)}`),
        el('b', {}, s.title),
        el('span', { class: 'gmk-path__time' }, slotMinutesFa(s.minutes)),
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
    const slots = pathwaySlotsOf(currentBand().id);
    const draft = [];
    for (const s of slots) {
      const recs = s.rows.map(resolveRef).filter((r) => r.present);
      for (const r of recs.slice(0, s.cap)) {
        draft.push({ slot: s.slot, type: r.type, ref: r.ref });
      }
    }
    sessionStorage.setItem(SESSION_DRAFT_KEY, JSON.stringify(draft));
    goSession?.();
  }

  function draftGroup() {
    if (!isManager() || !draftPkgs.length) return null;
    const cards = draftPkgs.map((e) => pkgCard(e, goals, goalNames, currentBand(), () => renderPackagesTab(container, goSession), goSession));
    return el('details', { class: 'gmk-drafts' },
      el('summary', { class: 'gmk-drafts__summary' },
        icon('edit', 15),
        el('b', {}, `پیش‌نویس‌ها و در بازبینی (${fa(draftPkgs.length)})`)
      ),
      el('div', { class: 'gmk-drafts__deck gmk-deck' }, cards)
    );
  }

  function renderBandToggle(hiddenCount) {
    if (hiddenCount < 1) {
      bandToggleWrap.replaceChildren();
      return;
    }
    bandToggleWrap.replaceChildren(el('button', {
      class: 'btn btn--ghost btn--sm gmk-outband', type: 'button',
      'aria-pressed': String(state.showOut === true),
      onclick: () => { state.showOut = !state.showOut; apply(); }
    },
    icon(state.showOut ? 'x' : 'eye', 14),
    state.showOut
      ? 'پنهان‌کردن بازی‌های خارج از باند'
      : `نمایشِ ${fa(hiddenCount)} بازیِ خارج از این باند سنی`));
  }

  function apply() {
    const band = currentBand();
    sdWrap.replaceChildren(...sdClubSection(state, apply, goSession));
    const shown = entries.filter((e) => matchesFilters(e, state, goalNames, goals));
    toolbar.setCount(shown.length, entries.length);
    renderBandToggle(entries.filter((e) => matchesBase(e, state, goalNames) && bandHides(e, band, goals)).length);
    pathWrap.replaceChildren(pathPanel());
    const draftsWrap = draftGroup();
    if (!packages.length || !publishedPkgs.length) {
      listWrap.replaceChildren(...[draftsWrap, emptyState({
        iconName: 'gamepad',
        title: 'هنوز بسته‌ای در بانک بازی‌ها ثبت نشده است',
        hint: 'بسته‌های بازی با نصب یا به‌روزرسانی سامانه در این بانک ثبت می‌شوند — پس از انتشارِ نسخه، برای ارسال به دانش‌آموز آماده می‌شوند.'
      })].filter(Boolean));
      return;
    }
    if (!shown.length) {
      listWrap.replaceChildren(...[draftsWrap, emptyState({
        iconName: 'search',
        title: 'با این فیلترها بازی‌ای پیدا نشد',
        hint: 'باند سنی را روی همهٔ سن‌ها برگردانید یا فیلترها را ساده‌تر کنید.'
      })].filter(Boolean));
      return;
    }
    const deck = groupedDeck(shown, goals, goalNames, band, () => renderPackagesTab(container, goSession), goSession);
    listWrap.replaceChildren(...(draftsWrap ? [deck, draftsWrap] : [deck]));
  }

  const sdWrap = el('div', { class: 'gmk-sd' });
  container.replaceChildren(pathWrap, toolbar.root, bandToggleWrap, sdWrap, listWrap);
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
  renderSessionMode(host, { childId: childId || null }).catch(() => {
    host.replaceChildren(errorState(new Error('حالت جلسه بارگذاری نشد'), () => renderSessionTab(container, childId)));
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
    el('div', { class: 'page-head gmk-pagehead' },
      el('div', {},
        el('div', { class: 'page-head__title' }, 'بازی‌ها — میز درمانگر'),
        el('div', { class: 'page-head__desc' },
          'بانک بازی‌ها بر پایهٔ کاتالوگ RehaCom و سلسله‌مراتب توجه — ارسال، گزارش و حالت جلسه در تب‌های بعدی.')
      )
    ),
    tabBar.root,
    el('div', { style: { marginTop: 'var(--sp-2)' } }, body)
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
