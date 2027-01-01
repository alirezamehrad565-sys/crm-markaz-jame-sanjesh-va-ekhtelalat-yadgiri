/*
  progress-panel.js — دو کارت تحلیلی پرونده (موج ۱۹): «پیشنهاد بازی بر پایه پرونده» (recBox)
  و «گزارش پیشرفت تمرین‌ها» (progressBox). واکشی دو endpoint قرارداد §۴ موج؛ بلوک‌های پنل
  به ترتیب §۲ سند طراحی: جمله‌های روند → دوز → پرچم‌ها → کارت هر بازی → پیشنهاد برای جلسه بعد.
  متن‌ساز خالص در progress-lines.js است؛ این ماژول فقط DOM و واکشی.
*/

import { api } from './api.js';
import { el, icon, lockBtn, skeletonState, errorState, emptyState } from './ui.js';
import { fa, formatJalaliNumeric, tehranYmdOfIso } from './format.js';
import { trendVerdict, sparkPoints, doseLineFa, progressSummaryFa, formatPrimaryFa,
         verdictFaOf, metricLabelFa, primaryValueOf, valueSpanFa,
         KIND_RECIPE_TITLES } from './progress-lines.js';

/* بازصادره کارت سوم پروفایل — student-profile.js هر سه کارت تحلیلی/انگیزشی را با یک ایمپورت پویای
   همین ماژول می‌چیند (نقش «ورودی پنل بازی‌های پرونده»)؛ renderEffortCard فقط در child-motivation.js
   تعریف می‌شود و اینجا بازصادره می‌شود تا زنجیره promise پروفایل نصف نماند (اصلاح موج ۱۵۹).
   گزینه غیرچرخه‌ای: child-motivation.js به این ماژول هیچ اشاره‌ای ندارد (فقط api/ui و rehacom پویا)
   → یال یک‌سویه progress-panel → child-motivation، بدون چرخه ایمپورت؛ سیم‌کشی سه‌کارت پروفایل
   دست‌نخورده می‌ماند و هر سه کارت خطای مستقل خود را دارند. جای خط: در سرِ فایل کنار ایمپورت‌ها تا
   سطح صادره ماژول (ورودی پروفایل) بی‌درنگ دیده شود. */
export { renderEffortCard } from './child-motivation.js';

const PROGRESS_WEEKS = 12;
const SESSION_DRAFT_KEY = 'gmk_session_draft';
const REC_CACHE_TTL = 15000;
const REC_DISCLAIMER = 'پیشنهاد سامانه است؛ انتخاب نهایی با درمانگر.';

/* برچسب اسلات‌ها از ROLE_LABELS صادره rehacom.js می‌آید؛ این کپی فقط fallback قطعیِ
   نبودِ کاتالوگ است — واژه‌ها عین منبع‌اند (بند الف-۲-۱ سند توصیه‌گر). */
const ROLE_LABELS_FALLBACK = { warmup: 'گرم‌کردن', main: 'بلوک اصلی', closing: 'خاتمه‌کننده' };
const SLOT_RANK_FALLBACK = { warmup: 0, main: 1, closing: 2 };

/* برچسب باندهای سنی قرارداد §۴ موج — کپی محلی برای پرهیز از چرخه ایمپورت (بند الف-۳-۳).
   واژه «سال» انتهایی AGE_BANDS در چیپ نمی‌آید — رشته قطعی پین‌شده: «۸ ساله — باند ۷ تا ۱۲». */
const AGE_BAND_LABELS = {
  band4_6: '۴ تا ۶',
  band7_12: '۷ تا ۱۲',
  band13_15: '۱۳+ — روی نردبان ۷ تا ۱۲',
  all: 'همه سن‌ها'
};

const REC_SLOT_LABELS = { warmup: 'گرم‌کردن', main: 'اصلی', closing: 'خاتمه' };

const FLAG_META = {
  long_gap: { icon: 'clock', cls: 'gmk-pr-flag--warning' },
  abandoned_streak: { icon: 'alert', cls: 'gmk-pr-flag--error' },
  no_history: { icon: 'gamepad', cls: 'gmk-pr-flag--neutral' }
};

/* کش ماژول‌سطح سبک روی پاسخ recommendations (بند الف-۳-۵): دو کارت از یک GET مشترک می‌خوانند */
const recCache = new Map();

export async function fetchRecommendations(childId) {
  const key = String(childId ?? '');
  const hit = recCache.get(key);
  if (hit && Date.now() - hit.at < REC_CACHE_TTL) return hit.data;
  const data = await api.get(`/api/games/children/${encodeURIComponent(key)}/recommendations`);
  recCache.set(key, { at: Date.now(), data });
  return data;
}

/* کاتالوگ یک‌بار در سطح ماژول واکشی می‌شود — عناوین میراث و گروه‌ها از همین‌جا */
let catalogPromise = null;
function catalog() {
  if (!catalogPromise) catalogPromise = import('./rehacom.js').catch(() => null);
  return catalogPromise;
}

function titleResolverOf(R) {
  return (slug) => {
    const clean = typeof slug === 'string' ? slug.trim() : '';
    if (clean === '') return '—';
    if (R?.LEGACY_ARCADE_TITLES?.[clean]) return R.LEGACY_ARCADE_TITLES[clean];
    return (R?.ARCADE_GAMES ?? []).find((g) => g.slug === clean)?.titleFa ?? clean;
  };
}

function roleLabelOf(R, slot) {
  return R?.ROLE_LABELS?.[slot] ?? ROLE_LABELS_FALLBACK[slot] ?? String(slot ?? '—');
}

function slotRankOf(R, slot) {
  return R?.ROLE_RANK?.[slot] ?? SLOT_RANK_FALLBACK[slot] ?? 9;
}

/* حل عنوان آیتم دستور جلسه — تک‌قاعده بند الف-۲-۲ سند توصیه‌گر */
function recipeTitleOf(item, titleOf) {
  if (item?.type === 'kind') return KIND_RECIPE_TITLES[item?.ref] ?? 'فعالیت بسته هم‌نقش';
  return titleOf(item?.ref);
}

function ageChipFa(rec) {
  const label = AGE_BAND_LABELS[rec?.band];
  if (!label) return null;
  const age = rec?.age_years;
  if (age === null || age === undefined || age === '') return `باند ${label}`;
  return `${fa(age)} ساله — باند ${label}`;
}

/* نوشتن پیش‌نویس جلسه — عیناً الگوی addToSession در games.js (قرارداد §۵ موج) */
function writeDraft(items) {
  try { sessionStorage.setItem(SESSION_DRAFT_KEY, JSON.stringify(items)); } catch {}
  location.hash = '#/games?session=1';
}

/* ================= کارت توصیه‌گر (recBox) — بخش الف سند توصیه‌گر ================= */

export async function renderRecommendationCard(box, childId) {
  const id = String(childId ?? '');
  const bodyEl = el('div', { class: 'gmk-pr-card__body' });
  const agechip = el('span', { class: 'gmk-pr-card__agechip', title: 'سن کودک و باند پیشنهاد' });
  const bulkMount = el('span', {});
  const root = el('div', {
    class: 'gmk-pr-card gmk-pr-card--rec',
    role: 'region',
    'aria-labelledby': 'gmk-pr-rec-title'
  },
    el('div', { class: 'gmk-pr-card__head' },
      el('div', { class: 'gmk-pr-card__title', id: 'gmk-pr-rec-title' }, icon('sparkles', 16), 'پیشنهاد تمرین بر پایه پرونده'),
      agechip,
      bulkMount),
    bodyEl);
  box.replaceChildren(root);
  bodyEl.replaceChildren(skeletonState('list', 3));

  let rec;
  try {
    rec = await fetchRecommendations(id);
    rec = rec?.data ?? rec ?? {};
  } catch (err) {
    const safeErr = (err instanceof Error && err.message) ? err : new Error('دریافت پیشنهادها ناموفق بود');
    bodyEl.replaceChildren(errorState(safeErr, () => renderRecommendationCard(box, childId)));
    return;
  }

  const R = await catalog();
  const titleOf = titleResolverOf(R);
  const chip = ageChipFa(rec);
  if (chip) agechip.replaceChildren(chip);
  else agechip.remove();

  const recipe = Array.isArray(rec.session_recipe) ? rec.session_recipe : [];
  if (recipe.length >= 2) {
    bulkMount.replaceChildren(el('button', {
      class: 'btn btn--primary btn--sm', type: 'button',
      'aria-label': 'چیدن همه پیشنهادها در جلسه درمانی',
      onclick: (e) => lockBtn(e.currentTarget, () => writeDraft(recipe
        .map(({ slot, type, ref }) => ({ slot, type, ref }))
        .sort((a, b) => slotRankOf(R, a.slot) - slotRankOf(R, b.slot))))
    }, icon('send', 14), 'چیدن همه پیشنهاد در جلسه'));
  }

  if (recipe.length === 0) {
    bodyEl.replaceChildren(
      emptyState({
        iconName: 'sparkles',
        title: 'پیشنهادی برای این پرونده ساخته نشده است',
        hint: 'پس از نخستین جلسه تمرین، دستور جلسه پیشنهادی همین‌جا ظاهر می‌شود.'
      }),
      disclaimerEl(rec));
    return;
  }

  const practice = Array.isArray(rec.practice_items) ? rec.practice_items : [];
  const zeroData = rec?.inputs?.runs_count === 0
    && Array.isArray(rec?.inputs?.focus_keys) && rec.inputs.focus_keys.length === 0;

  bodyEl.replaceChildren(
    el('div', { class: 'gmk-pr-recipe' },
      el('p', { class: 'gmk-pr-recipe__cap' }, 'دستور جلسه پیشنهادی'),
      el('ol', { class: 'gmk-pr-recipe__list', 'aria-label': 'آیتم‌های دستور جلسه' },
        ...recipe.map((item) => recipeItemEl(item, R, titleOf)))),
    ...(zeroData ? [el('div', { class: 'gmk-pr-note' }, 'پرونده هنوز سابقه تمرین ندارد؛ پیشنهادها بر پایه باند سنی چیده شده‌اند.')] : []),
    ...(practice.length > 0 ? [practiceBlockOf(practice, R, titleOf)] : []),
    disclaimerEl(rec));
}

function disclaimerEl(rec) {
  const text = rec?.disclaimer_fa;
  const safe = (typeof text === 'string' && text.trim()) ? text : REC_DISCLAIMER;
  return el('p', { class: 'gmk-pr-disclaimer' },
    icon('info', 13),
    safe);
}

function recipeItemEl(item, R, titleOf) {
  const title = recipeTitleOf(item, titleOf);
  const slot = item?.slot;
  const slotCls = slot === 'warmup' ? 'gmk-pr-slot--warm'
    : slot === 'closing' ? 'gmk-pr-slot--close'
      : slot === 'main' ? 'gmk-pr-slot--main' : '';
  return el('li', { class: 'gmk-pr-item' },
    el('span', { class: `gmk-pr-item__slot${slotCls ? ` ${slotCls}` : ''}` }, roleLabelOf(R, slot)),
    el('b', { class: 'gmk-pr-item__title' }, title),
    item?.type === 'kind' ? el('span', { class: 'badge badge--neutral' }, 'بسته') : null,
    el('span', { class: 'gmk-pr-item__reason' }, String(item?.reason_fa ?? '')),
    el('button', {
      class: 'btn btn--soft btn--sm', type: 'button',
      'aria-label': `افزودن ${title} به جلسه`,
      onclick: (e) => lockBtn(e.currentTarget, () => writeDraft([{ slot, type: item?.type, ref: item?.ref }]))
    }, icon('send', 13), 'افزودن به جلسه'));
}

function groupChipEl(R, groupId) {
  const g = R?.REHACOM_GROUP_BY_ID?.[groupId] ?? R?.REHACOM_GROUP_BY_ID?.general ?? null;
  return g ? el('span', { class: `gmk-chip ${g.cls}` },
    el('span', { class: 'gmk-chip__dot', 'aria-hidden': 'true' }), g.title) : null;
}

function practiceBlockOf(practice, R, titleOf) {
  return el('div', { class: 'gmk-pr-practice' },
    el('p', { class: 'gmk-pr-practice__cap' }, 'تمرین‌های مکمل برای دیده‌بانی'),
    el('ul', { class: 'gmk-pr-practice__list' },
      ...practice.map((item) => el('li', { class: 'gmk-pr-practice__item' },
        groupChipEl(R, item?.group),
        el('b', { class: 'gmk-pr-practice__title' }, recipeTitleOf(item, titleOf)),
        el('span', { class: 'cell-sub' }, String(item?.reason_fa ?? ''))))));
}

/* ================= پنل گزارش پیشرفت (progressBox) — سند PROGRESS-REPORT-PANEL ================= */

export async function renderProgressPanel(box, childId, opts = {}) {
  box.replaceChildren(skeletonState('list', 3));
  const id = String(childId ?? '');
  const [cat, prog, rec] = await Promise.allSettled([
    catalog(),
    api.get(`/api/games/children/${encodeURIComponent(id)}/progress?weeks=${PROGRESS_WEEKS}`),
    fetchRecommendations(id)
  ]);

  if (prog.status === 'rejected') {
    box.replaceChildren(errorState(prog.reason, () => renderProgressPanel(box, childId, opts)));
    return;
  }
  const report = prog.value?.data ?? prog.value ?? {};
  const titleOf = titleResolverOf(cat.status === 'fulfilled' ? cat.value : null);
  const R = cat.status === 'fulfilled' ? cat.value : null;

  const totals = report?.totals ?? {};
  const runs = totals.runs ?? 0;
  const meta = {
    childName: typeof opts.childName === 'string' ? opts.childName.trim() : '',
    weeks: report?.weeks ?? PROGRESS_WEEKS,
    generatedAt: report?.generated_at ?? null
  };

  const bodyEl = el('div', { class: 'card__body gmk-pr__body' });
  const headEl = el('div', { class: 'card__head' },
    el('div', { class: 'card__title' }, 'گزارش پیشرفت'),
    runs > 0 ? el('span', { class: 'gmk-fact' }, `${fa(meta.weeks)} هفته اخیر`) : null,
    runs > 0 ? el('button', {
      class: 'btn btn--soft btn--sm gmk-pr__print', type: 'button',
      'aria-label': 'چاپ گزارش پیشرفت',
      onclick: () => printProgressPanel(bodyEl, meta)
    }, icon('printer', 14), 'چاپ') : null);
  const section = el('section', { class: 'card gmk-pr', role: 'region', 'aria-label': 'گزارش پیشرفت تمرین‌ها' }, headEl, bodyEl);
  box.replaceChildren(section);

  /* حالت بی‌سابقه: فقط سرکارت + جمله خالی؛ قاب توصیه‌گر همچنان فعال (§۴ سند طراحی) */
  if (!(runs > 0)) {
    bodyEl.replaceChildren(
      el('div', { class: 'gmk-pr__trend', 'aria-live': 'polite' },
        el('p', { class: 'gmk-pr__trend-line' }, progressSummaryFa(report)[0])),
      recSlotEl(rec, R, titleOf, id));
    return;
  }

  const slugGroup = new Map();
  const groupTitle = {};
  for (const g of R?.ARCADE_GAMES ?? []) slugGroup.set(g.slug, g.group);
  for (const [gid, g] of Object.entries(R?.REHACOM_GROUP_BY_ID ?? {})) groupTitle[gid] = g.title;
  const summaryCtx = {
    gameTitleOf: titleOf,
    slugGroupOf: (slug) => slugGroup.get(String(slug ?? '')) ?? null,
    groupTitleOf: (gid) => groupTitle[gid] ?? null
  };

  const gameCount = (Array.isArray(report?.games) ? report.games : []).filter((g) => (g?.runs ?? 0) > 0).length;
  const metaText = [
    meta.generatedAt ? `تا ${formatJalaliNumeric(tehranYmdOfIso(meta.generatedAt))}` : null,
    `${fa(runs)} اجرا در ${fa(gameCount)} تمرین`
  ].filter(Boolean).join('؛ '); /* گیت ۶۳ */

  const flags = Array.isArray(report?.flags) ? report.flags : [];

  bodyEl.replaceChildren(
    el('p', { class: 'cell-sub gmk-pr__meta' }, metaText),
    el('div', { class: 'gmk-pr__trend', 'aria-live': 'polite' },
      ...progressSummaryFa(report, summaryCtx).map((s) => el('p', { class: 'gmk-pr__trend-line' }, s))),
    el('p', { class: 'gmk-pr__dose' }, doseLineFa(report) ?? ''),
    ...(flags.length > 0
      ? [el('div', { class: 'gmk-pr__flags', role: 'list', 'aria-label': 'پرچم‌های هشدار پیشرفت' },
          ...flags.map(flagChipEl))]
      : []),
    el('div', { class: 'gmk-pr__games' },
      ...gameCardsOf(report, titleOf, analysisBySlugOf(report))),
    recSlotEl(rec, R, titleOf, id));
}

function flagChipEl(flag) {
  const def = FLAG_META[flag?.kind] ?? { icon: 'bell', cls: 'gmk-pr-flag--neutral' };
  return el('span', { class: `gmk-pr-flag ${def.cls}`, role: 'listitem' },
    icon(def.icon, 13), String(flag?.message_fa ?? ''));
}

function gameCardsOf(report, titleOf, analysisBySlug) {
  const games = (Array.isArray(report?.games) ? report.games : []).filter((g) => (g?.runs ?? 0) > 0);
  return games
    .map((g, i) => ({ g, i }))
    .sort((a, b) => {
      const av = a.g?.last_played_at;
      const bv = b.g?.last_played_at;
      if (av && bv) return String(av).localeCompare(String(bv)) > 0 ? -1 : 1;
      if (av) return -1;
      if (bv) return 1;
      return a.i - b.i;
    })
    .map(({ g }) => gameCardFa(g, titleOf, analysisBySlug?.get(g.slug) ?? null));
}

/* موج موتور تحلیل — جدول تحلیل بازی‌به‌بازی از کلید افزودهٔ report.analysis */
function analysisBySlugOf(report) {
  const list = Array.isArray(report?.analysis) ? report.analysis : [];
  const map = new Map();
  for (const a of list) {
    if (a && typeof a.slug === 'string') map.set(a.slug, a);
  }
  return map;
}

/* موج «نتایج برای درمانگر به‌شدت ساده» — هر بازی فقط یک خط: چیپ وضعیت + یک جملهٔ بی‌اصطلاح
 * (سرخط از موتور تحلیل؛ جزئیات فنی دیگر در پنل نمی‌آید — جدول و اسپارک‌لاین خودش جزئیات‌اند) */
const STATUS_META = {
  good: { cls: 'badge--success', label: 'روند خوب' },
  watch: { cls: 'badge--warning', label: 'جای دیده‌بانی' },
  steady: { cls: 'badge--neutral', label: 'پایدار' },
  nodata: { cls: 'badge--neutral', label: 'دادهٔ کم' }
};

function statusLineEl(analysis) {
  const headline = typeof analysis?.headline_fa === 'string' ? analysis.headline_fa.trim() : '';
  if (headline === '') return null;
  const meta = STATUS_META[analysis?.status_kind] ?? STATUS_META.steady;
  return el('p', { class: 'cell-sub gmk-pr-game__status' },
    el('span', { class: `badge ${meta.cls}` }, meta.label),
    ` ${headline}`);
}

/* چیپ روند — طبق §۲.۴ سند طراحی از سه اجرای معتبر بیشتر اظهار می‌شود (دو اجرا یا کمتر → بدون چیپ؛
   جمله روند همان دامنه با پسوند «بر پایه دو اجرا» در بلوک ۱ می‌آید) */
/* خط «قدم بعدی» — یک خط برای هر بازی، مشتق از حکم چیپ روند؛ بدون تفسیر بالینی */
function nextStepFaOf(verdict) {
  if (!verdict?.kind) return 'نخستین اجرا — خط پایه خودش ساخته می‌شود';
  if (verdict.kind === 'up') return 'ادامه همین ریتم تمرین';
  if (verdict.kind === 'down') return 'تکرار کوتاه‌تر با راهنمایی درمانگر در جلسه بعد';
  return 'تمرین در همین سطح با پله آسان‌تر برای شروع';
}

function gameCardFa(game, titleOf, analysisOf) {
  const title = titleOf(game?.slug);
  const primary = game?.primary ?? null;
  const key = primary?.key ?? null;
  const series = Array.isArray(game?.series) ? game.series : [];
  const validRuns = key
    ? series.filter((r) => r?.end_state === 'completed' && primaryValueOf(r, key) !== null)
        .sort((a, b) => String(a.at).localeCompare(String(b.at)))
    : [];
  const verdict = key ? trendVerdict(series, primary) : { kind: null, deltaFa: null };

  const head = el('header', { class: 'gmk-pr-game__head' },
    el('h3', { class: 'gmk-pr-game__title' }, title),
    el('span', { class: 'gmk-pr-game__count' }, `${fa(game?.runs ?? 0)} اجرا؛ ${fa(game?.completed ?? 0)} کامل`),
    key ? el('span', { class: 'gmk-pr-game__dir' }, primary.direction === 'lower' ? 'کمتر بهتر' : 'بیشتر بهتر') : null,
    (key && validRuns.length > 2 && verdict.kind) ? deltaChipEl(verdict) : null);

  const parts = [head];
  const spark = sparkElOf(title, key, validRuns, verdict);
  if (spark) parts.push(spark);
  parts.push(runsTableOf(title, key, series));
  const statusEl = statusLineEl(analysisOf);
  if (statusEl) parts.push(statusEl);
  parts.push(el('p', { class: 'cell-sub gmk-pr-game__next' }, `قدم بعدی: ${nextStepFaOf(verdict)}`));
  return el('article', { class: 'gmk-pr-game' }, ...parts);
}

function deltaChipEl(verdict) {
  const cls = verdict.kind === 'up' ? 'gmk-pr-delta--up'
    : verdict.kind === 'down' ? 'gmk-pr-delta--down' : 'gmk-pr-delta--flat';
  return el('span', { class: `gmk-pr-delta ${cls}` }, verdictFaOf(verdict));
}

const round1 = (n) => Math.round(n * 10) / 10;
const sparkXOf = (x) => 118 - (x / 100) * 116;
const sparkYOf = (y) => 25 - (y / 100) * 20;

/* اسپارک‌لاین — مشخصه قطعی §۲.۴.۲: viewBox 120×28، زمان راست‌به‌چپ، نقطه پایان چپ‌ترین */
function sparkElOf(title, key, validRuns, verdict) {
  if (!key || validRuns.length === 0) return null;
  const pts = sparkPoints(validRuns, { key });
  const label = validRuns.length === 1
    ? `تنها اجرای ${title}: ${formatPrimaryFa(key, primaryValueOf(validRuns[0], key))} در ${formatJalaliNumeric(tehranYmdOfIso(validRuns[0]?.at))}`
    : `روند ${title} از ${formatJalaliNumeric(tehranYmdOfIso(validRuns[0]?.at))} تا ${formatJalaliNumeric(tehranYmdOfIso(validRuns[validRuns.length - 1]?.at))} — ${metricLabelFa(key)}: ${valueSpanFa(key, primaryValueOf(validRuns[0], key), false)} به ${valueSpanFa(key, primaryValueOf(validRuns[validRuns.length - 1], key), true)}؛ ${verdictFaOf(verdict)}`;
  const children = [];
  if (pts.length > 1) {
    children.push(el('polyline', {
      'aria-hidden': 'true', fill: 'none', stroke: 'var(--primary)', 'stroke-width': '2',
      'stroke-linecap': 'round', 'stroke-linejoin': 'round',
      points: pts.map((p) => `${round1(sparkXOf(p.x))},${round1(sparkYOf(p.y))}`).join(' ')
    }));
  }
  const end = pts[pts.length - 1];
  children.push(el('circle', {
    'aria-hidden': 'true', cx: `${round1(sparkXOf(end.x))}`, cy: `${round1(sparkYOf(end.y))}`,
    r: '2.5', fill: 'var(--primary)'
  }));
  return el('svg', {
    class: 'gmk-pr-game__spark', viewBox: '0 0 120 28', preserveAspectRatio: 'none',
    role: 'img', 'aria-label': label
  }, ...children);
}

/* جدول ۵ اجرای آخر — سرستون‌ها و رندر سلول‌ها عین §۲.۴.۱ سند طراحی */
function runsTableOf(title, key, series) {
  const all = (Array.isArray(series) ? series : [])
    .map((r, i) => ({ r, i }))
    .sort((a, b) => {
      const av = String(a.r?.at ?? '');
      const bv = String(b.r?.at ?? '');
      return av === bv ? a.i - b.i : (av.localeCompare(bv) > 0 ? 1 : -1);
    })
    .slice(-5)
    .reverse()
    .map(({ r }) => r);
  const rows = all.map((run) => {
    const val = (key && run?.end_state === 'completed')
      ? formatPrimaryFa(key, primaryValueOf(run, key))
      : '—';
    const dur = run?.duration_ms == null
      ? '—'
      : `${fa(Math.max(1, Math.round(run.duration_ms / 60000)))} دقیقه`;
    const state = run?.end_state === 'completed'
      ? el('span', { class: 'badge badge--success' }, 'کامل')
      : run?.end_state === 'abandoned'
        ? el('span', { class: 'badge badge--warning' }, 'ناتمام')
        : el('span', { class: 'badge badge--neutral' }, String(run?.end_state ?? '—'));
    return el('tr', {},
      el('td', {}, run?.at ? formatJalaliNumeric(tehranYmdOfIso(run.at)) : '—'),
      el('td', {}, val),
      el('td', {}, dur),
      el('td', {}, state));
  });
  /* جدول در wrapper با overflow-x:auto (الگوی .table-wrap components.css) تا در موبایل صفحه را نشکند */
  return el('div', { class: 'table-wrap' },
    el('table', { class: 'gmk-pr-game__table', 'aria-label': `${title} — اجراهای اخیر` },
      el('thead', {}, el('tr', {},
        el('th', { scope: 'col' }, 'تاریخ'),
        el('th', { scope: 'col' }, 'مقدار اصلی'),
        el('th', { scope: 'col' }, 'مدت'),
        el('th', { scope: 'col' }, 'وضعیت'))),
      el('tbody', {}, ...rows)));
}

/* قاب «پیشنهاد برای جلسه بعد» — §۵ سند طراحی؛ نقاش بلوک fetch نمی‌کند */
export function renderRecBlock(slot, rec, ctx) {
  const recipe = Array.isArray(rec?.session_recipe) ? rec.session_recipe : [];
  if (recipe.length === 0) { slot.replaceChildren(); return; }
  const titleOf = ctx?.gameTitleOf ?? ((s) => String(s ?? '—'));
  slot.replaceChildren(
    el('div', { class: 'gmk-pr-rec__head' }, icon('target', 15), el('b', {}, 'پیشنهاد برای جلسه بعد')),
    el('ul', { class: 'gmk-pr-rec__list' },
      ...recipe.map((item) => el('li', { class: 'gmk-pr-rec__item' },
        el('span', { class: 'gmk-pr-rec__slot' }, REC_SLOT_LABELS[item?.slot] ?? String(item?.slot ?? '—')),
        ` ${recipeTitleOf(item, titleOf)} — `,
        el('span', { class: 'cell-sub' }, String(item?.reason_fa ?? ''))))),
    el('button', {
      class: 'btn btn--primary btn--sm gmk-pr-rec__add', type: 'button',
      'aria-label': 'افزودن پیشنهادها به جلسه',
      onclick: (e) => lockBtn(e.currentTarget, () => writeDraft(sortRecipeOf(recipe, ctx)))
    }, icon('send', 14), 'افزودن به جلسه'),
    el('p', { class: 'cell-sub gmk-pr-rec__disclaimer' }, String(rec?.disclaimer_fa ?? REC_DISCLAIMER)));
}

/* ترتیب پایدار اسلات‌ها برای پیش‌پُر شدن صحیح prefillDraft (بند الف-۲-۵ سند توصیه‌گر) */
function sortRecipeOf(recipe, ctx) {
  const rankOf = ctx?.slotRankOf ?? ((slot) => SLOT_RANK_FALLBACK[slot] ?? 9);
  return recipe
    .map(({ slot, type, ref }) => ({ slot, type, ref }))
    .sort((a, b) => rankOf(a.slot) - rankOf(b.slot));
}

function recSlotEl(rec, R, titleOf, childId) {
  const slot = el('div', { class: 'gmk-pr__rec', 'data-slot': 'recommender' });
  if (rec.status === 'rejected') {
    slot.replaceChildren(el('p', { class: 'cell-sub' }, 'پیشنهاد برای جلسه بعد این بار در دسترس نیست.'));
    return slot;
  }
  const data = rec.value?.data ?? rec.value ?? null;
  const recipe = Array.isArray(data?.session_recipe) ? data.session_recipe : [];
  if (recipe.length === 0) { slot.replaceChildren(); return slot; }
  renderRecBlock(slot, data, { childId, gameTitleOf: titleOf, slotRankOf: (slot) => slotRankOf(R, slot) });
  return slot;
}

/* چاپ — الگوی printSnapshot پروفایل؛ محتوا در #print-root ساخته می‌شود (§۶ سند طراحی) */
export function printProgressPanel(sourceBody, meta) {
  let root = document.getElementById('print-root');
  if (!root) { root = el('div', { id: 'print-root' }); document.body.appendChild(root); }
  const clone = sourceBody.cloneNode(true);
  clone.querySelectorAll('.gmk-pr__print, .gmk-pr-rec__add').forEach((n) => n.remove());
  root.replaceChildren(
    el('div', { class: 'print-doc' },
      el('div', { class: 'print-doc__head' },
        el('div', { class: 'print-doc__title' }, 'گزارش پیشرفت'),
        el('div', {}, `${meta.childName ? meta.childName + ' — ' : ''}بازه ${fa(meta.weeks)} هفته اخیر — تا ${meta.generatedAt ? formatJalaliNumeric(tehranYmdOfIso(meta.generatedAt)) : '—'}`)),
      clone));
  document.body.classList.add('gmk-pr-print', 'printing-doc');
  const cleanup = () => { root.replaceChildren(); document.body.classList.remove('gmk-pr-print', 'printing-doc'); window.removeEventListener('afterprint', cleanup); };
  window.addEventListener('afterprint', cleanup);
  window.print();
}
