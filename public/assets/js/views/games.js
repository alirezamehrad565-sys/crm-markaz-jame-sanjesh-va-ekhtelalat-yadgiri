import { api } from '../api.js';
import { fa, formatJalaliDateTime } from '../format.js';
import {
  el, icon, toast, toastError, lockBtn, confirmModal, skeletonState, errorState, tabs, emptyState, openModal
} from '../ui.js';
import { renderGamesReportPanel } from '../games-console.js';
import { renderSessionMode } from './session-mode.js';
import { sameOriginPathOf } from './session-mode.js';
import {
  CATALOG_THEMES,
  CATALOG_THEME_BY_ID,
  REHACOM_GROUP_BY_ID,
  REHACOM_GROUP_BY_GOAL,
  rehacomGroupOfGoal,
  ARCADE_GAMES,
  LEGACY_ARCADE_TITLES,
  TIER_STEP_LABELS,
  ROLE_LABELS,
  ROLE_RANK,
  AGE_BANDS,
  KIND_TIER_ROLE,
  kindTierRoleOfPkg,
  pkgMatchesKind,
  pathwaySuggestOf,
  ageFitsBand,
  unsuitableUnder8EntryOf,
  MIND_TARGETS,
  mindOfSd,
  mindOfKind,
  mindOfArcade,
  themeOfSlug,
  themeOfKind,
  latestPackageOf
} from '../rehacom.js';
import { session } from '../api.js';
import { SD_EXERCISES, SD_DOMAINS } from '../sd-exercises.js';
import { openGamePlayer, arcadePlayerSrc, sdPlayerSrc } from '../game-player.js';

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
/* موج ۱.۲۷.۱۶۶ — فاز ۱ حکم داوری کاتالوگ: واژگان موضوعی واحد (CATALOG_THEMES در rehacom.js) جایگزین
   دو واژگان موازی گروه مرکز/حوزهٔ وندور در کاتالوگ می‌شود؛ گروه‌های REHACOM برای توصیه‌گر، راهنمای
   درمانگر و گزارش پیشرفت دست‌نخورده می‌مانند. گروه ناشناخته به کف ورود می‌رود تا رابط زنده بماند. */
const FALLBACK_THEME = 't-attention';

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

/* موج ۱.۲۷.۱۶۶ — گروه موضوعی هر مدخل بانک: بسته با kind خود، بازی با اسلاگ خود (تک‌منبع rehacom.js) */
function themeOfEntry(entry) {
  return entry.kind === 'arcade'
    ? themeOfSlug(entry.game.slug)
    : themeOfKind(kindRefOfPkg(entry.pkg));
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
    toast('بسته منتشر شد — از همین لحظه در حالت جلسه قابل استفاده است.', 'success');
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

/* ردیف کلید/مقدار مشترک مودال‌های جزئیات */
function detailRow(label, value) {
  return [
    el('div', { class: 'gmk-detail__dt' }, label),
    el('div', { class: 'gmk-detail__dd' }, value)
  ];
}

function rolesTextOf(roles) {
  return (roles ?? []).map((r) => ROLE_LABELS[r] ?? r).join('، ');
}

/* بخش «شناسنامهٔ شناختی» مودال جزئیات — جداشده تا مودال‌ها در سقف طول بمانند */
function mindDetailsSection(ids) {
  const rows = mindTitlesOf(ids);
  return el('div', { class: 'gmk-detail__sec' },
    el('b', {}, 'شناسنامهٔ شناختی'),
    rows.length
      ? el('div', { class: 'gmk-mindlist' },
          rows.map((t) => el('div', { class: 'gmk-mindlist__row' },
            el('span', { class: 'gmk-mind-chip' }, t.title),
            el('span', { class: 'cell-sub' }, t.desc))))
      : el('span', { class: 'gmk-fact' }, 'هدف شناختی مستقلی ثبت نشده'));
}

function openPkgDetails(pkg, goals, goalNames, onDone, goSession) {
  const domain = domainOf(pkg, goalNames);
  const missions = Array.isArray(pkg.body?.missions) ? pkg.body.missions : [];
  const age = ageOf(pkg, goals ?? []);
  const goalIds = Array.isArray(pkg.body?.goals) ? pkg.body.goals : [];
  const published = pkg.status === 'published';
  const tr = kindTierRoleOfPkg(pkg);

  const body = el('div', {},
    el('div', { class: 'gmk-detail__grid' },
      ...detailRow('شناسهٔ بسته', el('span', { class: 'gmk-ltr' }, pkg.id)),
      ...detailRow('نسخه', fa(pkg.version)),
      ...detailRow('وضعیت', badge(STATUS_LABEL[pkg.status] ?? pkg.status, STATUS_CLASS[pkg.status])),
      ...detailRow('حالت', MODE_LABEL[pkg.body?.mode] ?? 'تمرین'),
      ...detailRow('سطح دشواری', difficultyOf(pkg)),
      ...detailRow('گروه سنی', age ? `${fa(age.min)} تا ${fa(age.max)} سال` : 'ثبت نشده'),
      ...detailRow('دوز', doseText(pkg.dose) ?? 'ثبت نشده')
    ),
    el('div', { class: 'gmk-detail__sec' },
      el('b', {}, 'هدف‌های درمانی'),
      goalIds.length
        ? el('div', { class: 'gmk-card__facts' },
            goalIds.map((g) => el('span', { class: 'badge badge--neutral' }, goalNames?.[g] ?? g)))
        : el('span', { class: 'gmk-fact' }, 'هدف مستقلی ثبت نشده')
    ),
    mindDetailsSection(mindOfKind(kindRefOfPkg(pkg))),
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
  }
  if (pkg.status === 'draft' || pkg.status === 'review') {
    actions.push((close) => el('button', {
      class: 'btn btn--soft', type: 'button', onclick: () => { close(); publishPkg(pkg, onDone); }
    }, icon('check', 15), 'انتشار'));
  }
  if (published && isManager()) {
    actions.push((close) => el('button', {
      class: 'btn btn--danger', type: 'button', onclick: () => { close(); retirePkg(pkg, onDone); }
    }, icon('x', 15), 'بازنشستگی'));
  }
  actions.push((close) => el('button', { class: 'btn btn--ghost', type: 'button', onclick: close }, 'بستن'));

  openModal({
    title: `${pkg.titleFa || pkg.id} — جزئیات تمرین`,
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

  /* اکشن‌های یکنواخت هر سه کارت: شروع تمرین + افزودن به جلسه + جزئیات */
  const actions = el('div', { class: 'gmk-card__actions' },
    el('button', {
      class: 'btn btn--primary btn--sm', type: 'button',
      title: 'اجرای تمرین درون اپ — بدون ثبت نتیجه (ثبت فقط در حالت جلسه)',
      'aria-label': `شروع تمرین ${pkg.titleFa || pkg.id}`,
      onclick: (e) => lockBtn(e.currentTarget, () => previewInPlayer(pkg, domain))
    }, icon('play', 14), 'شروع تمرین'),
    el('button', {
      class: 'btn btn--soft btn--sm', type: 'button',
      title: 'یک‌کلیکه به جلسه اضافه می‌شود — اسلاتِ نقش اصلی این تمرین پیش‌فرض می‌شود',
      'aria-label': `افزودن ${pkg.titleFa || pkg.id} به جلسه`,
      onclick: (e) => lockBtn(e.currentTarget, () => {
        addToSession([{ slot: primaryRole(tr.roles), type: 'kind', ref: kindRefOfPkg(pkg) }], goSession);
      })
    }, icon('plus', 14), 'افزودن به جلسه'),
    el('button', {
      class: 'btn btn--ghost btn--sm', type: 'button',
      'aria-label': `جزئیات ${pkg.titleFa || pkg.id}`,
      onclick: () => openPkgDetails(pkg, goals, goalNames, onDone, goSession)
    }, icon('info', 14), 'جزئیات')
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
    mindChipsOf(mindOfKind(kindRefOfPkg(pkg))),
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
    mindChipsOf(mindOfArcade(game.slug)),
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
      }, icon('plus', 14), 'افزودن به جلسه'),
      el('button', {
        class: 'btn btn--ghost btn--sm', type: 'button',
        'aria-label': `جزئیات ${game.titleFa}`,
        onclick: () => openArcadeDetails(entry, goSession)
      }, icon('info', 14), 'جزئیات')
    )
  );
}

/* مودال جزئیات بازی تعاملی — همان سه‌گانهٔ اکشن کارت */
function openArcadeDetails(entry, goSession) {
  const game = entry.game;
  const d = REHACOM_GROUP_BY_ID[game.group] ?? FALLBACK_DOMAIN;
  const meta = metaOf(entry, []);
  const ages = meta.ages;
  const body = el('div', {},
    el('div', { class: 'gmk-detail__grid' },
      ...detailRow('گروه', d.title),
      ...detailRow('نقش در جلسه', rolesTextOf(meta.roles)),
      ...detailRow('مدت', minutesText(meta.minutes) ?? 'ثبت نشده'),
      ...detailRow('باند سنی', hasAgeRange(ages) ? `${fa(ages.min)} تا ${fa(ages.max)} سال` : 'همهٔ سنین')
    ),
    el('p', { class: 'gmk-arcade__desc' }, game.desc),
    mindDetailsSection(mindOfArcade(game.slug))
  );
  openModal({
    title: `${game.titleFa} — جزئیات تمرین`,
    body,
    actions: [
      (close) => el('button', {
        class: 'btn btn--primary', type: 'button',
        title: 'اجرای تمرین درون اپ — بدون ثبت نتیجه (ثبت فقط در حالت جلسه)',
        onclick: (e) => lockBtn(e.currentTarget, () => {
          close();
          openGamePlayer({ title: game.titleFa, chip: d.title, chipCls: d.cls, src: arcadePlayerSrc(game.slug) });
        })
      }, icon('play', 15), 'شروع تمرین'),
      (close) => el('button', {
        class: 'btn btn--soft', type: 'button',
        onclick: (e) => lockBtn(e.currentTarget, () => {
          close();
          addToSession([{ slot: primaryRole(meta.roles), type: 'arcade', ref: game.slug }], goSession);
        })
      }, icon('plus', 15), 'افزودن به جلسه'),
      (close) => el('button', { class: 'btn btn--ghost', type: 'button', onclick: close }, 'بستن')
    ]
  });
}

/* موج ۱.۲۷.۱۴۱ — نوار واحد فیلتر زیر کلید قدیمی gmk_sd_domain؛ موج ۱.۲۷.۱۶۶ — مقدار ذخیره‌شده اکنون
   شناسهٔ «گروه موضوعی» است (مقادیر قدیمی id گروه REHACOM نامعتبر شمرده می‌شوند → ''؛ بدون مایگریشن)؛
   مقدار نامعتبر → '' و localStorage معلول → پیش‌فرض (§۷-۸). */
const SD_CLUB_DOMAIN_KEY = 'gmk_sd_domain';
const SD_CLUB_MIND_KEY = 'gmk_sd_mind';

/* موج ۱.۲۷.۱۴۴ — فیلتر «هدف تمرین» از شناسنامهٔ شناختی (تک‌منبع MIND_TARGETS در rehacom.js):
   انتخاب یک هدف، هم‌زمان بانک و باشگاه را پالایش می‌کند (هم‌الگو با سلکت گروه). */
function mindLoad() {
  try {
    const v = localStorage.getItem(SD_CLUB_MIND_KEY) ?? '';
    return !v || MIND_TARGETS.some((t) => t.id === v) ? v : '';
  } catch (e) { return ''; }
}
const mindState = { target: mindLoad() };

function mindPersist() {
  try { localStorage.setItem(SD_CLUB_MIND_KEY, mindState.target); } catch (e) { /* بی‌اهمیت */ }
}

function mindTitlesOf(ids) {
  const byId = new Map(MIND_TARGETS.map((t) => [t.id, t]));
  return (ids ?? []).map((id) => byId.get(id)).filter(Boolean);
}

function mindChipsOf(ids, cls) {
  const rows = mindTitlesOf(ids).slice(0, 3);
  if (!rows.length) return null;
  return el('div', { class: 'gmk-card__mind' + (cls ? ` ${cls}` : '') },
    rows.map((t) => el('span', { class: 'gmk-mind-chip', title: t.desc }, t.title)));
}

/* موج ۱.۲۷.۱۵۸ — سلکت «هدف تمرین» از نوار جداگانهٔ gmk-mindbar به کارت فیلتر واحد منتقل شد؛
   aria-label، title، گزینه‌ها و رفتار پایداری بایت‌به‌بیت همان است — فقط ظرف میزبان و برچسب دیدنی تازه شده. */
function mindSelectEl(onFilter) {
  const sel = el('select', {
    class: 'select', 'aria-label': 'فیلتر هدف تمرین از شناسنامهٔ شناختی',
    title: 'کاتالوگ تمرین‌ها و باشگاه ذهن هم‌زمان بر پایهٔ هدف شناختی فیلتر می‌شوند'
  },
    el('option', { value: '' }, 'همهٔ هدف‌ها'),
    ...MIND_TARGETS.map((t) => el('option', { value: t.id }, t.title)));
  sel.addEventListener('change', () => { mindState.target = sel.value; mindPersist(); onFilter(); });
  if (mindState.target) sel.value = mindState.target;
  return sel;
}

function mindPasses(ids) {
  return !mindState.target || (ids ?? []).includes(mindState.target);
}

function sdLoadGroup() {
  try { const v = localStorage.getItem(SD_CLUB_DOMAIN_KEY) ?? ''; return v && CATALOG_THEME_BY_ID[v] ? v : ''; } catch (e) { return ''; }
}
function sdPersist(state) {
  try { localStorage.setItem(SD_CLUB_DOMAIN_KEY, state.group); } catch (e) { /* بی‌اهمیت */ }
}

/* موج ۱.۲۷.۱۶۶ — پایداری حالت باز/بستهٔ آکاردئون موضوعی؛ فهرست شناسهٔ گروه‌های باز در localStorage.
   مقدار نامعتبر (گروه حذف‌شده) در خواندن صافی می‌شود؛ localStorage معلول → null یعنی «هنوز دست نزده»
   و در آن حالت گروه پیش‌فرض (گروه نخستین فعالیت مسیر پیشنهادی یا کف ورود) باز می‌ماند (§۳-۱ طرح). */
const ACC_OPEN_KEY = 'gmk_cat_acc';

function accLoadOpen() {
  try {
    const v = JSON.parse(localStorage.getItem(ACC_OPEN_KEY) ?? 'null');
    if (!Array.isArray(v)) return null;
    return new Set(v.filter((x) => typeof x === 'string' && CATALOG_THEME_BY_ID[x]));
  } catch (e) { return null; }
}

function accSaveOpen(openSet) {
  try { localStorage.setItem(ACC_OPEN_KEY, JSON.stringify([...openSet])); } catch (e) { /* بی‌اهمیت */ }
}

/* «بازکردن همه / جمع‌کردن همه» — حالت گذرای همین بار رندر؛ در localStorage نمی‌نشیند (§۳-۱ طرح) */
const accToggleState = { all: false };

/* آیا فیلتری فعال است؟ با فیلتر فعال، گروه‌های دارای نتیجه خودکار باز می‌شوند و حالت دستی کنار می‌رود (§۳-۳ طرح) */
function catalogFilterActive(state) {
  return !!(state.q || state.group || mindState.target || state.showOut);
}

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
  const ageFact = unsuitableUnder8EntryOf(ex.id);
  return el('div', { class: 'card gmk-card gmk-sd-card', 'data-sd-ex': ex.id, 'data-sd-group': ex.group },
    el('div', { class: 'gmk-card__head' },
      el('span', { class: 'gmk-sd-card__fig', 'aria-hidden': 'true' }, sdSvgNode(ex.svg)),
      el('div', { class: 'gmk-card__titlewrap' },
        el('div', { class: 'gmk-card__title' }, ex.name),
        el('div', { class: 'gmk-sd-card__sub' }, dom.title)
      )
    ),
    mindChipsOf(mindOfSd(ex.id), 'gmk-card__mind--sd'),
    el('div', { class: 'gmk-card__facts' },
      el('span', { class: `gmk-chip ${group.cls || 'gmk-chip--d1'}`, title: group.desc },
        el('span', { class: 'gmk-chip__dot', 'aria-hidden': 'true' }), group.title),
      /* ages:null — مرز سنی تمرین‌های باشگاه باز است؛ باند سنی بانک روی باشگاه اثری ندارد (spec §۱-بند ۸، §۲.۴)
         و همین چیپِ «همهٔ سنین» روی خود کارت، توضیحِ دیدنیِ آن رفتار است؛
         موج ۱.۲۷.۱۵۸ CL-6: سه تمرین نامناسب ۶-۷ سال به‌جایش نشان صادقانهٔ «از ۸ سالگی» می‌گیرند */
      ageFact
        ? el('span', { class: 'gmk-fact gmk-fact--age8', title: ageFact.title }, icon('student', 12), ageFact.chip)
        : el('span', { class: 'gmk-fact' }, icon('student', 12), 'همهٔ سنین'),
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
      }, icon('plus', 14), 'افزودن به جلسه'),
      el('button', {
        class: 'btn btn--ghost btn--sm', type: 'button',
        'aria-label': `جزئیات ${ex.name}`,
        onclick: () => openSdDetails(ex, goSession)
      }, icon('info', 14), 'جزئیات')
    )
  );
}

/* مودال جزئیات تمرین باشگاه ذهن — مرز سنی باز است؛ سه تمرین نامناسب ۶-۷ سال با نشان صادقانه عرضه می‌شوند (موج ۱.۲۷.۱۵۸ CL-6) */
function openSdDetails(ex, goSession) {
  const dom = SD_DOMAINS.find((d) => d.id === ex.domain) ?? SD_DOMAINS[0];
  const group = REHACOM_GROUP_BY_ID[ex.group] ?? REHACOM_GROUP_BY_ID.general;
  const ageFact = unsuitableUnder8EntryOf(ex.id);
  const body = el('div', {},
    el('div', { class: 'gmk-detail__grid' },
      ...detailRow('گروه علمی', group.title),
      ...detailRow('حوزهٔ تمرین', dom.title),
      ...detailRow('توضیح', group.desc),
      ...detailRow('گروه سنی', ageFact ? `${ageFact.chip} — ${ageFact.title}` : 'همهٔ سنین')
    ),
    mindDetailsSection(mindOfSd(ex.id))
  );
  openModal({
    title: `${ex.name} — جزئیات تمرین`,
    body,
    actions: [
      (close) => el('button', {
        class: 'btn btn--primary', type: 'button',
        title: 'اجرای تمرین درون اپ — بدون ثبت نتیجه (ثبت فقط در حالت جلسه)',
        onclick: (e) => lockBtn(e.currentTarget, () => {
          close();
          openGamePlayer({ title: ex.name, chip: dom.title, chipCls: dom.cls, src: sdPlayerSrc(ex.id) });
        })
      }, icon('play', 15), 'شروع تمرین'),
      (close) => el('button', {
        class: 'btn btn--soft', type: 'button',
        onclick: (e) => lockBtn(e.currentTarget, () => {
          close();
          addToSession([{ slot: 'main', type: 'arcade', ref: 'sd-' + ex.id + '-fa' }], goSession);
        })
      }, icon('plus', 15), 'افزودن به جلسه'),
      (close) => el('button', { class: 'btn btn--ghost', type: 'button', onclick: close }, 'بستن')
    ]
  });
}

/* موج ۱.۲۷.۱۶۶ — آکاردئون موضوعی کاتالوگ (فاز ۱ حکم داوری مسابقهٔ طراحی، §۳ سند طرح):
   دو دکٔ همیشه‌باز موازی (بانک بر پایهٔ گروه مرکز + باشگاه بر پایهٔ حوزهٔ وندور) در یک آکاردئون
   details/summary بومی ادغام شد — همان الگوی «مسیر جلسهٔ پیشنهادی» و «پیش‌نویس‌ها»؛ بدون کتابخانه.
   هر گروه یک details با شناسهٔ پایدار gmk-cat-<tid>؛ سربرگ = چیپ رنگی + شمارنده + فلش چرخان؛
   بدنه = دکٔ کارت با همان سه سازندهٔ کارت (pkg/arcade/sd) — کارت‌ها دست‌نخورده‌اند.
   ترتیب درون‌گروه: بانک با compareEntries (تیر/نقش/تناسب سنی) سپس باشگاه با نام فارسی (D7).
   حالت باز/بسته: با فیلتر فعال همهٔ گروه‌های دارای نتیجه خودکار باز می‌شوند؛ بی‌فیلتر حالت دستی
   localStorage (gmk_cat_acc) و در نبود آن گروه پیش‌فرض (نخستین فعالیت مسیر پیشنهادی یا کف ورود).
   کیبورد: Enter/Space بومی summary؛ فلش بالا/پایین فوکوس را بین سربرگ‌ها می‌چرخاند (§۳-۵ طرح). */
function accordionDeck(bankShown, sdShown, band, goals, goalNames, onDone, goSession, opts) {
  const buckets = new Map();
  for (const t of CATALOG_THEMES) buckets.set(t.id, { theme: t, bank: [], sd: [] });
  for (const e of bankShown) {
    const bk = buckets.get(themeOfEntry(e)) ?? buckets.get(FALLBACK_THEME);
    bk.bank.push(e);
  }
  for (const ex of sdShown) {
    const bk = buckets.get(themeOfSlug('sd-' + ex.id + '-fa')) ?? buckets.get(FALLBACK_THEME);
    bk.sd.push(ex);
  }
  const manual = opts.filterActive ? null : accLoadOpen();
  const summaries = [];
  const wrap = el('div', { class: 'gmk-accwrap' });
  for (const t of CATALOG_THEMES) {
    const bk = buckets.get(t.id);
    const n = bk.bank.length + bk.sd.length;
    if (!n) continue;
    const bankRows = bk.bank.map((e) => ({
      kind: e.kind,
      pkg: e.pkg,
      game: e.game,
      goalNames: e.goalNames,
      id: e.kind === 'pkg' ? e.pkg.id : e.game.slug,
      status: e.kind === 'pkg' ? e.pkg.status : 'published',
      meta: metaOf(e, goals)
    }));
    bankRows.sort((a, b) => compareEntries(a, b, band));
    const cards = bankRows.map((r) => r.kind === 'pkg'
      ? pkgCard(r, goals, goalNames, band, onDone, goSession)
      : arcadeCard(r, band, goSession));
    /* مرتب‌سازی درون‌گروه باشگاه: نام فارسی (D7) */
    const sdRows = [...bk.sd].sort((a, b) => a.name.localeCompare(b.name, 'fa'));
    cards.push(...sdRows.map((e) => sdCard(e, goSession)));
    const summary = el('summary', { class: 'gmk-acc__summary' },
      el('span', { class: `gmk-chip ${t.cls}` },
        el('span', { class: 'gmk-chip__dot', 'aria-hidden': 'true' }), t.title),
      el('span', { class: 'gmk-acc__count' }, `(${fa(n)})`),
      el('span', { class: 'gmk-acc__arrow', 'aria-hidden': 'true' }, icon('chevD', 14)));
    const details = el('details', { class: 'gmk-acc', id: `gmk-cat-${t.id}`, 'data-theme-id': t.id },
      summary,
      el('div', { class: 'gmk-acc__body' }, el('div', { class: 'gmk-deck' }, cards)));
    if (opts.openAll || opts.filterActive || (manual ? manual.has(t.id) : t.id === opts.defaultOpenId)) details.open = true;
    /* پایداری فقط با ژست کاربر: click روی سربرگ (کلیک ماوس یا Enter/Space بومی summary).
       رویداد toggle عمداً مصرف نمی‌شود چون باز شدن برنامه‌ای هر بار رندر هم رویداد می‌فرستد
       و حالت خودکار (فیلتر/بازکردن همه) را به‌اشتباه در localStorage می‌نویسد. */
    summary.addEventListener('click', () => {
      if (opts.filterActive) return;
      setTimeout(() => {
        const cur = accLoadOpen() ?? new Set();
        if (details.open) cur.add(t.id); else cur.delete(t.id);
        accSaveOpen(cur);
      }, 0);
    });
    summaries.push(summary);
    wrap.appendChild(details);
  }
  summaries.forEach((s, i) => s.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    e.preventDefault();
    const next = summaries[(i + (e.key === 'ArrowDown' ? 1 : summaries.length - 1)) % summaries.length];
    next?.focus();
  }));
  return wrap;
}

/* کارت معرفی «باشگاه ذهن» — کپی همان کارت پیشین (پین T2)؛ فقط از دکٔ جدا شده و بالای آکاردئون می‌نشیند */
function clubIntroCard() {
  return el('div', { class: 'card gmk-card gmk-sd__intro' },
    el('div', { class: 'gmk-card__head' },
      el('span', { class: 'gmk-sd__brand', 'aria-hidden': 'true' },
        sdSvgNode(SD_EXERCISES.find((x) => x.id === 'memoria').svg, 'sd-fig--brand')),
      el('div', { class: 'gmk-card__titlewrap' },
        el('div', { class: 'gmk-card__title' }, 'باشگاه ذهن'),
        el('div', { class: 'gmk-sd-card__sub' }, 'تمرین‌های شناختی فارسی‌سازی‌شده برای کودکان — اجرا در جلسهٔ درمانگر و ثبت نتیجه در پرونده.')
      )
    ),
    el('p', { class: 'gmk-card__desc' },
      `${fa(SD_EXERCISES.length)} تمرین بر پایهٔ پارادایم‌های شناختی شناخته‌شده (فلنکر، استروپ، کورسی و…) در ۸ گروه موضوعی. هر تمرین از طریق جلسه برای کودک صادر می‌شود، نتیجه‌اش در پرونده می‌نشیند و روند جلسه‌به‌جلسه در کارت «گزارش پیشرفت» پرونده دیده می‌شود.`),
    el('div', { class: 'gmk-card__actions' },
      el('button', { class: 'btn btn--primary btn--sm', type: 'button',
        'aria-label': 'اجرای باشگاه ذهن درون اپ',
        onclick: (e) => lockBtn(e.currentTarget, () => {
          /* اپ باشگاه ذهن هم‌مبدأ است (سرصفحه‌هایش در موج موازی فریم‌پذیر می‌شود) */
          openGamePlayer({ title: 'باشگاه ذهن', src: '/play/sd/?embed=1&theme=dark' });
        })
      }, icon('play', 14), 'شروع باشگاه'),
      el('a', { class: 'btn btn--soft btn--sm', href: '/arcade/therapist-guide/', target: '_blank', rel: 'noopener',
        'aria-label': 'راهنمای درمانگر در تب تازه' }, icon('book', 14), 'راهنمای درمانگر')
    )
  );
}

/* موج ۱.۲۷.۱۵۸ — ری‌ورک فیلتر کاتالوگ به فرمان کارفرما («اون فیلتر تمرین بالای صفحه رو ریورک کن»):
   دو نوار جدا و ناهماهنگ قدیمی در یک کارت واحد gmk-filterbar سه‌ردیفی ادغام شدند.
   موج ۱.۲۷.۱۶۶ — فاز ۱ حکم داوری: سلکت «گروه علمی» → «گروه موضوعی» (واژگان واحد CATALOG_THEMES)،
   شمارندهٔ واحد با دو زیرشمارش بانک/باشگاه (رفع A2) و دکمهٔ «بازکردن همه / جمع‌کردن همه» در ردیف جست‌وجو.
   هوک‌های آزمون: class 'gmk-toolbar' روی ردیف جست‌وجو، 'data-count' روی شمارش، 'data-sd-count' زیرشمارش باشگاه. */
function pkgFilterbar(state, ageBarEl, onFilter) {
  const search = el('input', {
    class: 'input', type: 'search', placeholder: 'جست‌وجوی تمرین…',
    'aria-label': 'جست‌وجوی تمرین‌ها', autocomplete: 'off'
  });
  search.addEventListener('input', () => { state.q = search.value.trim(); onFilter(); });

  /* سلکت گروه موضوعی — اهرم مشترک بانک + باشگاه (§۳-۳ طرح):
     فهرست گزینه‌ها ثابت و کامل است (نه دینامیک از ردیف‌های موجود) تا واژگان پایدار بماند. */
  const themeSel = el('select', {
    class: 'select', 'aria-label': 'فیلتر گروه موضوعی کاتالوگ',
    title: 'کاتالوگ تمرین‌ها و باشگاه ذهن هم‌زمان بر پایهٔ گروه موضوعی فیلتر می‌شوند'
  },
    el('option', { value: '' }, 'همهٔ گروه‌ها'),
    ...CATALOG_THEMES.map((t) => el('option', { value: t.id }, t.title)));
  themeSel.addEventListener('change', () => { state.group = themeSel.value; sdPersist(state); onFilter(); });
  if (state.group) themeSel.value = state.group;

  const count = el('span', { class: 'gmk-toolbar__count', 'data-count': '', 'aria-live': 'polite' }, '');

  const openAllBtn = el('button', { class: 'btn btn--soft btn--sm', type: 'button' });
  openAllBtn.addEventListener('click', () => {
    accToggleState.all = !accToggleState.all;
    /* حالت بازکردن/جمع‌کردن همه به‌عنوان حالت دستی ثبت می‌شود تا رندر بعدی با گروه پیش‌فرض آن را برهم نزند (§۳-۱ طرح) */
    accSaveOpen(accToggleState.all ? new Set(CATALOG_THEMES.map((t) => t.id)) : new Set());
    onFilter();
  });

  return {
    root: el('section', { class: 'card gmk-filterbar', role: 'group', 'aria-label': 'فیلتر کاتالوگ تمرین‌ها و باشگاه ذهن' },
      /* ردیف ۱ — جست‌وجو + شمارش واحد + بازکردن همه؛ ظرف gmk-toolbar هوک آزمون است و با پوستهٔ کارت هم‌ریخته می‌شود */
      el('div', { class: 'gmk-toolbar' },
        el('div', { class: 'gmk-filterbar__search' }, search),
        count,
        openAllBtn),
      /* ردیف ۲ — دو سلکت برچسب‌دار */
      el('div', { class: 'gmk-filterbar__fields' },
        el('div', { class: 'gmk-filterbar__field' },
          el('span', { class: 'gmk-filterbar__label' }, icon('layers', 15), 'گروه موضوعی'),
          themeSel),
        el('div', { class: 'gmk-filterbar__field', role: 'group', 'aria-label': 'فیلتر هدف تمرین (شناسنامهٔ شناختی تمرین‌ها)' },
          el('span', { class: 'gmk-filterbar__label' }, icon('brain', 15), 'هدف تمرین'),
          mindSelectEl(onFilter))),
      /* ردیف ۳ — چیپ‌های باند سنی (همان ageBandBar؛ فقط بانک را فیلتر می‌کند) */
      ageBarEl),
    /* شمارندهٔ واحد کاتالوگ (رفع A2): «N فعالیت — بانک n · باشگاه m» با ارقام فارسی؛
       زیرشمارش باشگاه در span جدا با هوک 'data-sd-count' می‌نشیند. */
    setCount: (shown, total, bankShown, bankTotal, sdShown, sdTotal) => {
      const main = shown === total
        ? `${fa(total)} فعالیت`
        : `${fa(shown)} از ${fa(total)} فعالیت`;
      const bankPart = shown === total
        ? `${fa(bankTotal)}`
        : `${fa(bankShown)} از ${fa(bankTotal)}`;
      const sdPart = shown === total
        ? `${fa(sdTotal)}`
        : `${fa(sdShown)} از ${fa(sdTotal)}`;
      count.replaceChildren(
        document.createTextNode(`${main} — بانک ${bankPart} ·`),
        el('span', { class: 'gmk-toolbar__subcount', 'data-sd-count': '' }, ` باشگاه ${sdPart}`)
      );
    },
    setToggle: (all) => {
      openAllBtn.replaceChildren(icon(all ? 'chevU' : 'chevD', 14), all ? 'جمع‌کردن همه' : 'بازکردن همه');
      openAllBtn.setAttribute('aria-label', all ? 'جمع‌کردن همهٔ گروه‌های موضوعی' : 'بازکردن همهٔ گروه‌های موضوعی');
      openAllBtn.setAttribute('aria-pressed', String(all === true));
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
  /* چیپ‌های باند سنی فقط بانک را فیلتر می‌کنند (spec §۱-بند ۸، §۱.۱): تمرین‌های باشگاه ages:null دارند،
     همیشه از این فیلتر می‌گذرند و در منطق پالایش باشگاه (sdClubSection) اصلاً حضور ندارند. */
  return el('div', { class: 'gmk-agetabs', role: 'group', 'aria-label': 'انتخاب باند سنی برای کاتالوگ تمرین‌ها' },
    ...buttons);
}

function bandOfState(state) {
  return AGE_BANDS.find((b) => b.id === state.band) ?? AGE_BANDS[0];
}

function matchesBase(entry, state, goalNames) {
  const domain = domainOfEntry(entry);
  /* موج ۱.۲۷.۱۴۱ (D4/D9) — فیلتر گروه با شناسهٔ گروه؛ موج ۱.۲۷.۱۶۶ — فیلتر «گروه موضوعی» با واژگان واحد
     (تک‌منبع THEME_BY_SLUG/THEME_BY_KIND در rehacom.js)؛ بافتار جست‌وجو با عنوان هر دو واژگان گسترش یافته
     تا جست‌وجوی «حافظه» یا «توجه» در بانک و باشگاه رفتار یکسان داشته باشد */
  if (state.group && themeOfEntry(entry) !== state.group) return false;
  if (state.q) {
    const themeTitle = CATALOG_THEME_BY_ID[themeOfEntry(entry)]?.title ?? '';
    const mindHay = entry.kind === 'arcade'
      ? mindTitlesOf(mindOfArcade(entry.game.slug)).map((t) => t.title).join(' ')
      : mindTitlesOf(mindOfKind(kindRefOfPkg(entry.pkg))).map((t) => t.title).join(' ');
    const hay = entry.kind === 'arcade'
      ? `${entry.game.titleFa ?? ''} ${entry.game.slug} ${entry.game.reha ?? ''} ${entry.game.desc ?? ''} ${domain.title} ${themeTitle} ${mindHay}`
      : `${entry.pkg.titleFa ?? ''} ${entry.pkg.id} ${(entry.pkg.body?.goals ?? []).map((g) => goalNames?.[g] ?? '').join(' ')} ${domain.title} ${themeTitle} ${mindHay}`;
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
  /* موج ۱.۲۷.۱۴۴ — فیلتر هدف تمرین: بانک با شناسهٔ نوع خود، بازی قدیمی با اسلاگ */
  if (entry.kind === 'pkg' && !mindPasses(mindOfKind(kindRefOfPkg(entry.pkg)))) return false;
  if (entry.kind === 'arcade' && !mindPasses(mindOfArcade(entry.game.slug))) return false;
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
    packages = latestPackageOf(pkgsRes.data ?? []);
    if (goalsRes?.data) {
      goals = goalsRes.data;
      goalNames = Object.fromEntries(goals.map((g) => [g.id, g.title_fa]));
    }
  } catch (err) {
    container.replaceChildren(errorState(err, () => renderPackagesTab(container, goSession)));
    return;
  }

  const state = { q: '', group: sdLoadGroup(), band: 'all', showOut: false };
  const pkgEntries = packages.map((p) => ({ kind: 'pkg', pkg: p, goalNames }));
  const publishedPkgs = pkgEntries.filter((e) => e.pkg.status === 'published');
  const draftPkgs = pkgEntries.filter((e) => e.pkg.status === 'draft' || e.pkg.status === 'review');
  const entries = [
    ...publishedPkgs,
    /* موج ۱.۲۷.۱۳۷ — تمرین‌های sd-* در بخش «باشگاه ذهن» رندر می‌شوند، نه در دستهٔ اصلی */
    /* موج ۱.۲۷.۱۴۱ — چهار تکراری قدیمی از کاتالوگ حذف شدند؛ نتایج/پیش‌نویس‌های قدیمی با LEGACY_ARCADE_TITLES خوانده می‌شوند */
    ...ARCADE_GAMES.filter((g) => !g.slug.startsWith('sd-') && !g.retired).map((g) => ({ kind: 'arcade', game: g }))
  ];
  const ageBar = ageBandBar(state, apply);
  const toolbar = pkgFilterbar(state, ageBar, apply);
  const bandToggleWrap = el('div', { class: 'gmk-outband__wrap' });
  const pathWrap = el('div', {});
  const listWrap = el('div', {});

  const currentBand = () => bandOfState(state);

  function resolveRef(rec) {
    if (rec.type === 'arcade') {
      const game = ARCADE_GAMES.find((x) => x.slug === rec.ref);
      if (!game) {
        /* موج ۱.۲۷.۱۴۱ — عنوان میراث نتایج/پیش‌نویس‌های قدیمی؛ اول نقشهٔ میراث، بعد کاتالوگ زنده */
        return { present: false, legacyTitle: LEGACY_ARCADE_TITLES[rec.ref] ?? null, groupId: null, groupTitle: '', type: rec.type, ref: rec.ref };
      }
      const d = REHACOM_GROUP_BY_ID[game.group] ?? FALLBACK_DOMAIN;
      return { present: true, title: game.titleFa, sd: game.slug.startsWith('sd-'), groupId: d.id, groupTitle: d.title, type: rec.type, ref: rec.ref };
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

  /* موج ۱.۲۷.۱۶۶ — گروه پیش‌فرض باز (§۳-۱ طرح): گروهِ موضوعیِ نخستین فعالیتِ مسیر جلسهٔ پیشنهادی همین
     باند؛ ساده‌سازی صادقانهٔ فاز ۱: مبنا «مسیر پیشنهادی باند جاری» است نه واکشی آخرین جلسهٔ کودک —
     بدون API تازه و بدون ریسک؛ رکورد در سند موج. بدون مسیر قابل‌حل → کف ورود «توجه و تمرکز». */
  function defaultOpenThemeId() {
    for (const s of pathwaySlotsOf(currentBand().id)) {
      const res = s.rows.map(resolveRef).find((r) => r.present);
      if (!res) continue;
      return res.type === 'kind' ? themeOfKind(res.ref) : themeOfSlug(res.ref);
    }
    return FALLBACK_THEME;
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
        /* موج ۱.۲۷.۱۶۶ — پرش به لنگر گروه موضوعی (یگانه)؛ گروه بسته در jumpToGroup پیش از اسکرول باز می‌شود */
        const tid = res.type === 'kind' ? themeOfKind(res.ref) : themeOfSlug(res.ref);
        return res.present
          ? el('a', {
              class: 'gmk-path__item', href: `#gmk-cat-${tid}`,
              onclick: (e) => { e.preventDefault(); jumpToGroup(tid); }
            }, res.title)
          : el('a', {
              class: 'gmk-path__item gmk-path__item--norec', href: `#gmk-cat-${tid}`,
              onclick: (e) => { e.preventDefault(); jumpToGroup(tid); }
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

  /* پرش لنگری به گروه موضوعی (فاز ۱ حکم داوری §۳-۱): گروه بسته پیش از اسکرول باز می‌شود،
     وگرنه پرش از «مسیر جلسهٔ پیشنهادی» روی گروه بسته بی‌اثر می‌ماند */
  function jumpToGroup(themeId) {
    if (!themeId) return;
    const acc = document.getElementById(`gmk-cat-${themeId}`);
    if (acc && acc.tagName === 'DETAILS') acc.open = true;
    acc?.scrollIntoView({ behavior: 'smooth', block: 'start' });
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
      ? 'پنهان‌کردن تمرین‌های خارج از باند'
      : `نمایشِ ${fa(hiddenCount)} تمرینِ خارج از این باند سنی`));
  }

  function apply() {
    const band = currentBand();
    sdWrap.replaceChildren(clubIntroCard());
    /* پالایش باشگاه با واژگان موضوعی واحد (§۲.۴): گروهِ مشترک بانک+باشگاه ∧ هدف تمرین ∧ جست‌وجو.
       باند سنی عمداً در این منطق حضور ندارد: ages:null همیشه سازگار می‌گذرد (spec §۱-بند ۸، §۲.۴)
       و چیپ «همهٔ سنین» روی خود کارت، توضیحِ دیدنیِ همین رفتار است. */
    const domTitle = (id) => (SD_DOMAINS.find((d) => d.id === id) ?? {}).title ?? '';
    const groupTitle = (id) => (REHACOM_GROUP_BY_ID[id] ?? {}).title ?? '';
    const sdShown = SD_EXERCISES.filter((e) => {
      if (state.group && themeOfSlug('sd-' + e.id + '-fa') !== state.group) return false;
      if (!mindPasses(mindOfSd(e.id))) return false;
      if (!state.q) return true;
      const themeTitle = CATALOG_THEME_BY_ID[themeOfSlug('sd-' + e.id + '-fa')]?.title ?? '';
      const hay = `${e.name} ${e.id} ${domTitle(e.domain)} ${groupTitle(e.group)} ${themeTitle} ${mindTitlesOf(mindOfSd(e.id)).map((t) => t.title).join(' ')}`;
      return hay.includes(state.q);
    });
    const shown = entries.filter((e) => matchesFilters(e, state, goalNames, goals));
    /* موج ۱.۲۷.۱۶۶ — شمارندهٔ واحد کاتالوگ (رفع A2 حکم داوری): یک نوار با دو زیرشمارش بانک/باشگاه؛
       پیش‌تر دو شمارندهٔ ناهم‌خوان در دو نوار بود و sd در شمارش بانک دیده نمی‌شد (موج ۱.۲۷.۱۳۷). */
    toolbar.setCount(shown.length + sdShown.length, entries.length + SD_EXERCISES.length, shown.length, entries.length, sdShown.length, SD_EXERCISES.length);
    toolbar.setToggle(accToggleState.all);
    renderBandToggle(entries.filter((e) => matchesBase(e, state, goalNames) && bandHides(e, band, goals)).length);
    pathWrap.replaceChildren(pathPanel());
    const draftsWrap = draftGroup();
    const accOpts = { filterActive: catalogFilterActive(state), defaultOpenId: defaultOpenThemeId(), openAll: accToggleState.all };
    if (!packages.length || !publishedPkgs.length) {
      const acc = accordionDeck([], sdShown, band, goals, goalNames, () => renderPackagesTab(container, goSession), goSession, accOpts);
      listWrap.replaceChildren(...[emptyState({
        iconName: 'gamepad',
        title: 'هنوز تمرینی در بانک ثبت نشده است',
        hint: 'بسته‌های تمرین با نصب یا به‌روزرسانی سامانه در این بانک ثبت می‌شوند — پس از انتشارِ نسخه، از «افزودن به جلسه» در حالت جلسه استفاده می‌شود.'
      }), acc, draftsWrap].filter(Boolean));
      return;
    }
    if (!shown.length && !sdShown.length) {
      listWrap.replaceChildren(...[draftsWrap, emptyState({
        iconName: 'search',
        title: 'با این فیلترها تمرینی پیدا نشد',
        hint: 'گروه موضوعی یا باند سنی را تغییر دهید یا واژهٔ جست‌وجو را ساده‌تر کنید.'
      })].filter(Boolean));
      return;
    }
    const acc = accordionDeck(shown, sdShown, band, goals, goalNames, () => renderPackagesTab(container, goSession), goSession, accOpts);
    listWrap.replaceChildren(...(draftsWrap ? [acc, draftsWrap] : [acc]));
  }

  const sdWrap = el('div', { class: 'gmk-sd' });
  /* موج ۱.۲۷.۱۵۸ — نوار mindBar جدا حذف شد؛ کارت فیلتر واحد (toolbar.root) هر سه ردیف را در خود دارد */
  /* موج ۱.۲۷.۱۶۶ — sdWrap اکنون فقط کارت معرفی باشگاه را دارد؛ بانک+باشگاه در آکاردئونِ listWrap ادغام شدند */
  container.replaceChildren(pathWrap, toolbar.root, bandToggleWrap, sdWrap, listWrap);
  apply();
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
  const initialTab = wantsSession ? 'session' : 'packages';

  const body = el('div', {});
  const tabBar = tabs([
    { key: 'packages', label: 'کاتالوگ تمرین‌ها', icon: 'gamepad', onSelect: (k) => select(k) },
    { key: 'report', label: 'گزارش', icon: 'trendingUp', onSelect: (k) => select(k) },
    { key: 'session', label: 'حالت جلسه', icon: 'zap', onSelect: (k) => select(k) }
  ], initialTab);

  const wrap = el('div', {},
    el('div', { class: 'page-head gmk-pagehead' },
      el('div', {},
        el('div', { class: 'page-head__title' }, 'بازی‌های تعاملی — میز درمانگر'),
        el('div', { class: 'page-head__desc' },
          'تشخیص هدف، چیدن جلسه و پیگیری پیشرفت — کاتالوگ بر پایهٔ گروه‌های موضوعی.')
      )
    ),
    tabBar.root,
    el('div', { style: { marginTop: 'var(--sp-2)' } }, body)
  );
  container.replaceChildren(wrap);

  function select(key) {
    tabBar.setActive(key);
    if (key === 'packages') renderPackagesTab(body, () => select('session'));
    else if (key === 'report') renderReportTab(body, childId);
    else renderSessionTab(body, childId);
  }
  select(initialTab);
}
