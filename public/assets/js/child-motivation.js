/*
  child-motivation.js — کارت «کارنامهٔ تلاش کودک» (لایهٔ انگیزشی §۱۰ سند نقد کاپیتان‌لاگ — W159)
  فقط لایهٔ ۱: مشتق از همان گزارش پیشرفت پرونده (ChildProgressReportPayload)؛ صفر مایگریشن، صفر قرارداد تازه.
  مرزهای لحن §۱۰-۳: جمله‌ها خودبا-خود («نسبت به روند خودش»)؛ بی‌رتبهٔ اجتماعی، بی‌واژهٔ شکست و عقب‌ماندگی؛
  flags[] به‌کلی نادیده گرفته می‌شود — پرچم‌ها کار پنل درمانگر است، نه کارت خانواده.
  خط مرزی همیشه روی کارت: «این کارنامه برای انگیزه است؛ گزارش بالینی با درمانگر است.»
  قاعدهٔ قلم مرزی: effortSummaryFa خالص خط مرزی را تنها به‌عنوان آخرین خطِ شاخهٔ داده می‌دهد؛
  کلاس «gmk-effort__line--boundary» (قاعدهٔ موجود views.css — جداساز نقطه‌چین و رنگ کم‌رنگ) را
  رندرکننده روی همان آخرین خط می‌نشاند تا متن‌ساز خالص و بدون DOM بماند؛ شاخهٔ بی‌سابقه هرگز
  کلاس مرزی نمی‌گیرد.
  متن‌ساز خالص (faNumOf/effortSummaryFa/titleResolverOf) بدون هیچ ایمپورتی است تا جداگانه آزمون‌پذیر بماند
  (الگوی helperهای محلی progress-lines.js)؛ این ماژول فقط DOM و واکشی را می‌افزاید.
  چاپ: دکمهٔ چاپ در این موج نیست — printProgressPanel سربرگ ثابت «گزارش پیشرفت» (پنل درمانگر) را
  می‌سازد و برای برگ روبه‌خانواده کافی نیست؛ چاپ اختصاصی کارت انگیزه در W160 (نسخهٔ A5) می‌آید.
*/

import { api } from './api.js';
import { el, skeletonState, errorState } from './ui.js';

const EFFORT_WEEKS = 12;
const MAX_GAME_LINES = 6;
const IMPROVE_CLAUSE = '؛ روندش رو به بهبود است';
const BOUNDARY_LINE = 'این کارنامه برای انگیزه است؛ گزارش بالینی با درمانگر است.';
const EMPTY_LINE = 'هنوز تمرینی ثبت نشده است؛ اولین جلسه در راه است.';
const FA_DIGITS = '۰۱۲۳۴۵۶۷۸۹';

/* ارقام فارسی — کپیِ محلیِ ایمن‌شدهٔ fa در format.js (تهی/نامعتبر → «۰») تا ماژول خالص بی‌ایمپورت بماند */
export function faNumOf(n) {
  return String(n ?? 0).replace(/[0-9]/g, (d) => FA_DIGITS[Number(d)]);
}

/* کاتالوگ یک‌بار در سطح ماژول واکشی می‌شود — عین الگوی tolerant progress-panel.js:
   شکست ایمپورت پویا هرگز نمی‌پرد؛ فقط null می‌شود تا کارت بدون کاتالوگ هم بی‌خط بماند */
let catalogPromise = null;
function catalog() {
  if (!catalogPromise) catalogPromise = import('./rehacom.js').catch(() => null);
  return catalogPromise;
}

/* حل‌گر عنوان بازی — helper خالص خودبسنده (بدون ایمپورت، همان قاعدهٔ progress-panel.js):
   اسلاگ تهی → «—»؛ سپس عنوان میراث از LEGACY_ARCADE_TITLES؛ سپس titleFa از ARCADE_GAMES؛
   کاتالوگ در دسترس نبود (R تهی) یا اسلاگ ناشناخته بود → خود اسلاگ خام برمی‌گردد */
export function titleResolverOf(R) {
  return (slug) => {
    const clean = typeof slug === 'string' ? slug.trim() : '';
    if (clean === '') return '—';
    if (R?.LEGACY_ARCADE_TITLES?.[clean]) return R.LEGACY_ARCADE_TITLES[clean];
    return (R?.ARCADE_GAMES ?? []).find((g) => g.slug === clean)?.titleFa ?? clean;
  };
}

/* سری مرتب صعودی — مبنای «اولین» و «آخرین»؛ ترتیب پایدار با اندیس اصلی (الگوی runsTableOf پنل) */
function orderedSeriesOf(game) {
  return (Array.isArray(game?.series) ? game.series : [])
    .map((p, i) => ({ p, i }))
    .sort((a, b) => {
      const av = String(a.p?.at ?? '');
      const bv = String(b.p?.at ?? '');
      return av === bv ? a.i - b.i : (av.localeCompare(bv) > 0 ? 1 : -1);
    })
    .map((x) => x.p);
}

/* مقدار سنجهٔ اصلی یک اجرا — عین قاعدهٔ primaryValueOf گزارش: score_raw از ستون ردیف، بقیه از metrics؛
   فقط اجرای کامل صاحب مقدار است */
function valueOfPoint(point, key) {
  if (!point || point.end_state !== 'completed') return null;
  const v = key === 'score_raw' ? point.score_raw : point.metrics?.[key];
  return (typeof v === 'number' && Number.isFinite(v)) ? v : null;
}

/* اولین و آخرین مقدار معتبر سنجه — کمتر از دو مقدار معتبر یعنی «هنوز روندی برای گفتن نیست» */
function selfSpanOf(game) {
  const key = game?.primary?.key;
  if (typeof key !== 'string' || key === '') return null;
  const vals = orderedSeriesOf(game).map((p) => valueOfPoint(p, key)).filter((v) => v !== null);
  if (vals.length < 2) return null;
  return { first: vals[0], last: vals[vals.length - 1] };
}

/* بهبود خودبا-خود — فقط مقایسهٔ آخرین اجرای کودک با اولین اجرای خودش در جهت سنجه؛ برابر → هیچ.
   (value_best در این قضاوت نمی‌آید — کارت «تلاش» است نه «رکورد») */
function selfImprovedOf(game) {
  const span = selfSpanOf(game);
  if (!span) return false;
  if (game.primary.direction === 'lower') return span.last < span.first;
  return span.last > span.first;
}

/* پلهٔ فعلی — level_index فقط از آخرین نقطهٔ سری خوانده می‌شود، نه بهترین پلهٔ تاریخچه */
function latestLevelOf(game) {
  const series = orderedSeriesOf(game);
  if (series.length === 0) return null;
  const v = series[series.length - 1]?.level_index;
  return (typeof v === 'number' && Number.isFinite(v)) ? v : null;
}

/* بازی‌ها به‌ترتیب بیشترین جلسه — گره ترتیب با اندیس اصلی تا گزارشِ ورودی پایدار بماند */
function rankedGamesOf(report) {
  return (Array.isArray(report?.games) ? report.games : [])
    .map((g, i) => ({ g, i }))
    .filter((x) => (x.g?.runs ?? 0) > 0)
    .sort((a, b) => (b.g?.runs ?? 0) - (a.g?.runs ?? 0) || a.i - b.i)
    .map((x) => x.g);
}

/* خط هر بازی — «{عنوان} — {n} جلسه» + پلهٔ فعلی (اگر هست) + جملهٔ بهبود خودبا-خود (اگر هست) */
function gameLineFa(game, titleOf) {
  let line = `${titleOf(game?.slug)} — ${faNumOf(game?.runs ?? 0)} جلسه`;
  const level = latestLevelOf(game);
  if (level !== null) line += ` (پلهٔ ${faNumOf(level)})`;
  if (selfImprovedOf(game)) line += IMPROVE_CLAUSE;
  return line;
}

/* متن‌ساز خالص کارنامه — ورودی همان ChildProgressReportPayload؛ خروجی خط‌های آمادهٔ کارت.
   flags[] عمداً خوانده نمی‌شود؛ بازی‌ها بیشترین‌جلسه‌اول و سقف ۶ خط + «و n تمرین دیگر». */
export function effortSummaryFa(report, opts = {}) {
  const totals = report?.totals ?? {};
  const runs = (typeof totals.runs === 'number' && Number.isFinite(totals.runs)) ? totals.runs : 0;
  if (!(runs > 0)) return { hasData: false, lines: [EMPTY_LINE] };
  const titleOf = (typeof opts.titleOf === 'function') ? opts.titleOf : ((slug) => String(slug ?? '—'));
  const weeks = (typeof report?.weeks === 'number' && Number.isFinite(report.weeks)) ? report.weeks : EFFORT_WEEKS;
  const minutes = (typeof totals.minutes_total === 'number' && Number.isFinite(totals.minutes_total)) ? totals.minutes_total : 0;
  const games = rankedGamesOf(report);
  const shown = games.slice(0, MAX_GAME_LINES);
  const lines = [
    `در ${faNumOf(weeks)} هفتهٔ اخیر، ${faNumOf(runs)} جلسهٔ تمرین با حدود ${faNumOf(minutes)} دقیقه انجام شد.`,
    ...shown.map((g) => gameLineFa(g, titleOf))
  ];
  const rest = games.length - shown.length;
  if (rest > 0) lines.push(`و ${faNumOf(rest)} تمرین دیگر`);
  lines.push(BOUNDARY_LINE);
  return { hasData: true, lines };
}

/* کارت روبه‌خانواده در پرونده — الگوی دو کارت تحلیلی progress-panel.js: همان endpoint پیشرفت،
   همان skeleton/errorState. opts.childName برای چاپ W160 نگه داشته شده؛ عنوان بازی‌ها به‌طور
   پیش‌فرض از کاتالوگ (rehacom.js) با titleResolverOf حل می‌شود — واکشی کاتالوگ موازی با گزارش
   (Promise.allSettled) و شکست کاتالوگ بی‌خط به خود اسلاگ خام می‌ریزد؛ opts.titleOf همچنان
   به‌عنوان نشانهٔ صریحِ بازنویسی می‌آید (قرارداد پیشین دست‌نخورده) */
export async function renderEffortCard(box, childId, opts = {}) {
  const id = String(childId ?? '');
  box.replaceChildren(skeletonState('list', 2));
  const bodyEl = el('div', { class: 'card__body gmk-effort__body' });
  const section = el('section', { class: 'card gmk-effort', role: 'region', 'aria-label': 'کارنامهٔ تلاش کودک' },
    el('div', { class: 'card__head' },
      el('div', { class: 'card__title' }, 'کارنامهٔ تلاش کودک'),
      el('span', { class: 'gmk-fact' }, 'همراه خانواده')),
    bodyEl);
  box.replaceChildren(section);

  const [cat, prog] = await Promise.allSettled([
    catalog(),
    api.get(`/api/games/children/${encodeURIComponent(id)}/progress?weeks=${EFFORT_WEEKS}`)
  ]);
  if (prog.status === 'rejected') {
    const err = prog.reason;
    const safeErr = (err instanceof Error && err.message) ? err : new Error('دریافت کارنامهٔ تلاش ناموفق بود');
    bodyEl.replaceChildren(errorState(safeErr, () => renderEffortCard(box, childId, opts)));
    return;
  }
  const report = prog.value?.data ?? prog.value ?? {};
  const R = cat.status === 'fulfilled' ? cat.value : null;
  const titleOf = (typeof opts.titleOf === 'function') ? opts.titleOf : titleResolverOf(R);
  const summary = effortSummaryFa(report, { titleOf });
  /* قلم مرزی — قاعدهٔ سربرگ: کلاس اصلاحی فقط اینجا می‌نشیند تا effortSummaryFa خالص بماند؛
     در شاخهٔ داده آخرین خط همان خط مرزی است و کلاس «gmk-effort__line--boundary» قاعدهٔ موجود
     views.css (جداساز نقطه‌چین، رنگ کم‌رنگ) را زنده می‌کند؛ شاخهٔ بی‌سابقه تک‌خط خالی بی‌کلاس مرزی. */
  const lineClsOf = (i) => (summary.hasData && i === summary.lines.length - 1)
    ? 'gmk-effort__line gmk-effort__line--boundary'
    : 'gmk-effort__line';
  bodyEl.replaceChildren(
    el('div', { class: 'gmk-effort__lines', 'aria-live': 'polite' },
      ...summary.lines.map((line, i) => el('p', { class: lineClsOf(i) }, line))));
}
