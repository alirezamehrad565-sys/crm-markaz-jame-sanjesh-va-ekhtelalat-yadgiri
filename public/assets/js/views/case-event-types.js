import { api } from '../api.js';
import { fa, formatJalaliDateTime } from '../format.js';
import { el, icon, openModal, formModal, confirmModal, toast, toastError, emptyState, errorState, skeletonState, scienceNote, rowMenu, collapseRemove, flashNode, lockBtn } from '../ui.js'; /* ۱.۲۲.۰ — collapseRemove/flashNode/lockBtn برای جریان پیوسته */
import { TOOL_GUIDES } from '../clinical-content.js';
import { session } from '../api.js';
import { openChecklistSendModal, fillTargetOf } from '../case-events.js';
import { TYPE_ICON_CHOICES, typeIconNode } from '../case-event-icons.js';
/* ۱.۲۵.۶۰ — نظرسنجی خانواده‌ها به ماژول مستقل «#/family-surveys» منتقل شد (فقط مدیر)؛
   این نما فقط فرم‌ساز است و تب نظرسنجی/کدهای آن از این‌جا حذف شده‌اند. */

const CATEGORY_LABELS = { session: 'جلسه', checklist: 'چک‌لیست', note: 'یادداشت' };

/* دسته‌بندی کشویی کتابخانهٔ فرم‌ها — خواست کارفرمای ۱.۲۷.۹۴: «۳۳+ فرم، فهرست تخت طولانی است؛
   به دسته‌بندی کشویی با سربرگ فارسی نیاز داریم». از دل مقادیر واقعیِ موجودِ DB مشتق شده، نه
   طبقه‌بندی موازی: هر کلید از خانوادهٔ واقعی کلیدها/کارکردش به یکی از هشت دستهٔ زیر می‌رود —
   هیچ مقداری در DB عوض نمی‌شود و category='checklist' در نمره‌دهی، باتری و ارسال لینک
   دست‌نخوردنی می‌ماند. قالب‌های سفارشی مرکز (t-*) و هر قالب آیندهٔ غیرسیستمی همیشه دستهٔ
   خودشان را دارند؛ قالب سیستمی ناشناختهٔ آینده به سطل امن «پایش و پیگیری» می‌رود، نه گم‌شدن. */
export const FORM_CATEGORY_ORDER = ['intake', 'sld', 'scales', 'family', 'monitor', 'comorbid', 'clinic', 'custom'];
export const FORM_CATEGORY_LABELS = {
  intake: 'ورودی و سوابق',
  sld: 'سنجش‌های SLD',
  scales: 'مقیاس‌های معلم/والد',
  family: 'خانواده و خانه',
  monitor: 'پایش و پیگیری',
  comorbid: 'ابزارهای هم‌بودی و افتراق',
  clinic: 'ثبت جلسه و جمع‌بندی درمانگر',
  custom: 'ابزارهای سفارشی مرکز'
};
/* نقشهٔ صریح کلیدهای واقعی seed (مایگریشن‌های 0029 تا 0105) — خوانا و قابل ممیزی، نه regex تاریک */
const KEY_CATEGORY = {
  // ورودی و سوابق — گفت‌وگوی اول/شرح‌حال و بستهٔ جامع غربالگری
  anamnesis: 'intake',
  'ce-anamnesis-v2': 'intake',
  'ce-anamnesis-v3': 'intake',
  'ce-comp-family-v2': 'intake',
  'ce-comp-teacher-v2': 'intake',
  legacy_assessment: 'intake',
  // سنجش‌های SLD — چک‌لیست‌های ملاک خواندن/نوشتن/حساب + پروب‌های کوتاه درمانگر
  'ce-sld-read-v1': 'sld',
  'ce-sld-wri-v1': 'sld',
  'ce-sld-calc-v1': 'sld',
  'ce-sld-class-t-v1': 'sld',
  'ce-probe-read-v1': 'sld',
  'ce-probe-write-v1': 'sld',
  'ce-probe-calc-v1': 'sld',
  // مقیاس‌های استاندارد والد/معلم
  'sdq-parent': 'scales',
  'ce-sdq-p-v1': 'scales',
  'ce-sdq-t-v1': 'scales',
  'ce-snap-iv-p-v1': 'scales',
  'ce-snap-iv-t-v1': 'scales',
  'ce-scared-p-v1': 'scales',
  'conners-short': 'scales',
  'achenbach-practical': 'scales',
  'teacher-classroom': 'scales',
  'quick-multi-v1': 'scales',
  'ce-dcdq-v1': 'scales',
  // خانواده و خانه — مشاهده/پایش در خانه و انطباق روزمره
  home_behavior: 'family',
  'ce-home-monitor-v2': 'family',
  'ce-id-adapt-v1': 'family',
  // پایش و پیگیری — نظرسنجی‌ها و فرم پیگیری ۳–۶ماهه
  'ce-followup-3m-v1': 'monitor',
  'ce-survey-progress-v1': 'monitor',
  'ce-survey-discharge-v1': 'monitor',
  'ce-center-survey-v1': 'monitor',
  // ابزارهای هم‌بودی و افتراق — چک‌لیست‌های ملاک DSM چندمنبعی
  'ce-asd-criteria-v1': 'comorbid',
  'ce-odd-criteria-v1': 'comorbid',
  'ce-speech-criteria-v1': 'comorbid',
  // ثبت جلسه و جمع‌بندی درمانگر — وکسلر، کاردرمانی ذهنی، نتایج و لج‌ها
  'ce-ot-session-v1': 'clinic',
  'ce-rehab-adl-v1': 'clinic',
  'ce-rehab-cog-v1': 'clinic',
  'ce-rehab-motor-v1': 'clinic',
  'ce-wechsler-w4-v1': 'clinic',
  wechsler: 'clinic',
  intervention: 'clinic',
  'ce-results-v1': 'clinic',
  'ce-needs-v1': 'clinic',
  'ce-hypothesis-log-v1': 'clinic',
  'ce-clinical-suspicion-v1': 'clinic'
};
export function formCategoryOf(t) {
  if (!t || !t.isSystem) return 'custom';
  const key = String(t.key ?? '');
  if (KEY_CATEGORY[key]) return KEY_CATEGORY[key];
  // قواعد خانوادهٔ کلید برای قالب‌های سیستمی آینده — همان منطق قبلی با دسته‌های تازه
  if (/^ce-(sld|probe)-/.test(key)) return 'sld';
  if (/(sdq|snap|scared|conners|dcdq|achenbach|quick-multi)/.test(key)) return 'scales';
  if (/-criteria(-|$)/.test(key)) return 'comorbid';
  if (/^ce-(survey|followup)/.test(key)) return 'monitor';
  if (t.category === 'session' || t.category === 'note') return 'clinic';
  return 'monitor'; // سطل امن — هر چک‌لیست سیستمی ناشناخته = پایش/نظرسنجی
}
export function categoryGroups(types) {
  return FORM_CATEGORY_ORDER
    .map((id) => ({ id, label: FORM_CATEGORY_LABELS[id] ?? id, items: types.filter((t) => formCategoryOf(t) === id) }))
    .filter((g) => g.items.length > 0);
}
export function typeMatchesFilter(t, f) {
  const q = (f.q2 ?? '').trim();
  return Boolean(t.active)
    && (f.grp === 'all' || formCategoryOf(t) === f.grp)
    && (f.aud === 'all' || t.audience === f.aud || t.audience === 'both')
    && (!q || String(t.title ?? '').includes(q));
}
// — برچسب فارسی آیکون‌ها برای aria-label دکمه‌های انتخاب آیکون (title انگلیسیِ آیکون برای منطق انتخاب فعال باید بماند)
const ICON_LABELS = {
  clipboard: 'برگهٔ فرم', puzzle: 'پازل', note: 'یادداشت', book: 'کتاب', edit: 'ویرایش',
  calculator: 'ماشین‌حساب', zap: 'برق', speech: 'گفتار', heart: 'قلب', activity: 'فعالیت',
  shield: 'سپر', brain: 'مغز', star: 'ستاره', target: 'هدف', users: 'افراد', calendar: 'تقویم',
  trophy: 'جام', medal: 'مدال', sparkles: 'درخشش', compass: 'قطب‌نما', board: 'تخته', gamepad: 'دستهٔ بازی'
};
const AUDIENCE_LABELS = { family: 'خانواده', teacher: 'معلم کلاس', both: 'خانواده و معلم' };
const FIELD_TYPE_LABELS = {
  text: 'متن کوتاه',
  longtext: 'متن بلند',
  number: 'عدد',
  select: 'گزینه‌ای (بدون نمره)',
  scale: 'نمره‌ای (۰ تا سقف)',
  single: 'گزینه‌ای نمره‌دار'
};
const BAND_COLOR_LABELS = { ok: 'مطلوب (سبز)', warn: 'مرزی/هشدار (زرد)', danger: 'قابل توجه (قرمز)' };
const BAND_TONES = { ok: 'success', warn: 'warning', danger: 'error' };
/* هشت رنگ زیرمقیاس از توکن‌های hue (S3-11) — تعداد ۸ با SUBSCALES_MAX می‌خواند؛ در هر دو تم نسخهٔ درست خودش را می‌گیرد */
const SUBSCALE_DOT_COLORS = ['var(--hue-1-strong)', 'var(--hue-7-strong)', 'var(--hue-4-strong)', 'var(--hue-2-strong)', 'var(--hue-5-strong)', 'var(--hue-8-strong)', 'var(--hue-6-strong)', 'var(--hue-3-strong)'];
const SCALE_MAX_LIMIT = 10;
const FIELD_OPTIONS_MAX = 12;
const SUBSCALES_MAX = 8;
const TYPE_DESCRIPTION_MAX = 1200; /* هم‌رقم TYPE_DESCRIPTION_MAX در src/domain/case-events/pure.ts — توضیح روایی قالب */

/* ۱.۲۷.۸۸ — ممیزی روان‌سنجی (quick wins): «کتابخانهٔ باتری» — بخش فقط-خواندنی بالای نما.
   قالب‌های سیستمی باتری (بلوک‌های JSON باتری) با دستهٔ ۹‌گانهٔ batteryCategory گروه می‌شوند؛
   هر ردیف: نام + چیپ مخاطب + شناسنامهٔ ابزار (مبدأ/هنجار — ستون‌های مایگریشن ۰۱۱۷).
   قالب بی‌مبدأ «مبدأ ثبت‌نشده». برای همهٔ نقش‌های این نما فقط-خواندنی است و هیچ اکشنی ندارد.
   ۱.۲۷.۱۰۴ — ردیف‌ها مرتب شدند: مخاطب همیشه فارسی، «مبدأ» و «هنجار» فقط وقتی ثبت شده‌اند. */
const BATTERY_CATEGORY_ORDER = ['شناختی/هوش', 'توجه/اجرایی', 'حرکتی', 'زبان-گفتار', 'اجتماعی-هیجانی', 'رفتار/تنظیم', 'خودیاری والدین', 'غربگری', 'پروتکل درمانی'];
const BATTERY_NO_SOURCE = 'مبدأ ثبت‌نشده';

function batteryRow(t) {
  return el('div', { style: { display: 'flex', flexDirection: 'column', gap: '2px', padding: 'var(--sp-2) 0', borderTop: '1px solid var(--border)' } },
    el('div', { style: { display: 'flex', alignItems: 'baseline', gap: 'var(--sp-2)', flexWrap: 'wrap' } },
      el('b', { style: { fontSize: 'var(--fs-sm)' } }, t.title),
      el('span', { class: 'badge badge--neutral' }, AUDIENCE_LABELS[t.audience] ?? 'خانواده'),
      t.active ? null : el('span', { class: 'badge badge--neutral' }, 'خارج از گردش')),
    el('span', { class: 'cell-sub' },
      t.toolSource ? `مبدأ ابزار: ${t.toolSource}` : BATTERY_NO_SOURCE),
    t.toolNorm ? el('span', { class: 'cell-sub' }, `هنجار و روایی: ${t.toolNorm}`) : null
  );
}

function batteryLibrarySection(types) {
  const items = types.filter((t) => t.batteryCategory);
  const groups = BATTERY_CATEGORY_ORDER
    .map((cat) => ({ cat, rows: items.filter((t) => t.batteryCategory === cat) }))
    .filter((g) => g.rows.length > 0);
  return el('section', { class: 'card', dataset: { zone: 'battery-library' }, style: { margin: '0 0 var(--sp-4)' } },
    el('div', { class: 'card__body' },
      el('div', { style: { display: 'flex', alignItems: 'baseline', gap: 'var(--sp-2)', flexWrap: 'wrap' } },
        el('b', { style: { fontSize: 'var(--fs-md)' } }, 'کتابخانهٔ باتری'),
        el('span', { class: 'badge badge--accent' }, `${fa(items.length)} ابزار سیستمی`),
        el('span', { class: 'cell-sub' }, 'فقط-خواندنی — شناسنامهٔ ابزارهای سیستمی در ۹ دستهٔ ممیزی روان‌سنجی؛ «مبدأ» و «هنجار» هر ابزار از خودِ همان قالب می‌آید.')),
      groups.length === 0
        ? emptyState({ iconName: 'book', title: 'باتری در دسترس نیست', hint: 'هنوز ابزار سیستمیِ باتری ثبت نشده است.' })
        : el('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: 'var(--sp-4)', marginTop: 'var(--sp-3)' } },
            ...groups.map((g) => el('div', {},
              el('div', { style: { display: 'flex', alignItems: 'baseline', gap: 'var(--sp-2)', margin: '0 0 var(--sp-1)' } },
                el('b', { style: { fontSize: 'var(--fs-sm)', color: 'var(--primary)' } }, g.cat),
                el('span', { class: 'chip', style: { fontSize: 'var(--fs-2xs)' } }, fa(g.rows.length))),
              el('div', { style: { display: 'flex', flexDirection: 'column' } },
                ...g.rows.map((t) => batteryRow(t))))))
    )
  );
}

function canUse() {
  return Boolean(session.user && ['manager', 'secretary', 'therapist'].includes(session.user.role));
}
function isManager() {
  return Boolean(session.user && session.user.role === 'manager');
}

function itemMax(f) {
  if (f.type === 'single') {
    const opts = f.scoredOptions ?? [];
    return opts.length ? Math.max(...opts.map((o) => Number(o.score) || 0)) : 0;
  }
  return f.scaleMax ?? 3;
}
function subscaleMax(fields, subscaleId) {
  return fields.filter((f) => f.subscaleId === subscaleId).reduce((s, f) => s + itemMax(f), 0);
}
function totalMax(fields, subscales) {
  const excluded = new Set((subscales ?? []).filter((s) => s.excludeFromTotal).map((s) => s.id));
  return fields.filter((f) => !(f.subscaleId && excluded.has(f.subscaleId))).reduce((s, f) => s + itemMax(f), 0);
}

/* ۱.۲۷.۱۰۴ — «شناسنامهٔ مرتب» کارت فرم: هر ویژگی یک ردیف با برچسب فارسی ساده + مقدار فارسی؛
   ردیف بی‌مقدار اصلاً برنمی‌گردد تا کارت خالی و بی‌دانه رندر نشود. کدهای خام (مخاطب family/teacher/both)
   با نگاشت AUDIENCE_LABELS فارسی می‌شوند و مبدأ/هنجار عین متن فارسیِ شناسنامهٔ ابزار می‌آیند.
   خالص و اکسپورت‌شده تا آزمون رفتاری front-form-groups-logic هم همان نگاشت‌ها را ببیند. */
export function typeIdentityRows(t) {
  const isChecklist = t?.category === 'checklist';
  const fields = t?.fields ?? [];
  const subscales = isChecklist ? (t?.subscales ?? []) : [];
  const bands = isChecklist ? (t?.bands ?? []) : [];
  const rows = [{ label: 'تعداد گزاره‌ها', value: `${fa(fields.length)} گزاره` }];
  if (isChecklist) {
    const max = totalMax(fields, subscales);
    rows.push({ label: 'نمره‌گذاری', value: max > 0 ? `تا ${fa(max)} نمره — تحلیل خودکار` : 'بدون نمرهٔ خودکار' });
  } else {
    rows.push({ label: 'نمره‌گذاری', value: 'بدون نمره — یادداشت بالینی درمانگر' });
  }
  if (subscales.length > 0) rows.push({ label: 'زیرمقیاس‌ها', value: `${fa(subscales.length)} حیطه` });
  if (bands.length > 0) rows.push({ label: 'باند تفسیر', value: `${fa(bands.length)} باند برای تفسیر نتیجه` });
  rows.push({
    label: 'پرکردن توسط خانواده',
    value: isChecklist && t?.familyFillable
      ? `بله — ${AUDIENCE_LABELS[t?.audience] ?? 'خانواده'} با پیام بله`
      : 'خیر — درمانگر در پرونده پر می‌کند'
  });
  if (t?.toolSource) rows.push({ label: 'مرجع ابزار', value: String(t.toolSource) });
  if (t?.toolNorm) rows.push({ label: 'هنجار و روایی', value: String(t.toolNorm) });
  if (t?.batteryCategory) rows.push({ label: 'دستهٔ باتری', value: String(t.batteryCategory) });
  return rows;
}

export async function renderCaseEventTypes(container) {
  if (!canUse()) {
    container.replaceChildren(emptyState({ iconName: 'alert', title: 'دسترسی مجاز نیست', hint: 'این بخش برای همکاران مرکز فعال است.' }));
    return;
  }
  container.replaceChildren(skeletonState('table', 5));

  let types, tags, pending;
  try {
    [types, tags, pending] = await Promise.all([
      api.get('/api/case-events/types').then((r) => r.data ?? []),
      api.get('/api/tags?category=disorder').then((r) => r.data ?? []).catch(() => []),
      api.get('/api/case-events/pending').then((r) => r.data ?? [])
    ]);
  } catch (err) {
    container.replaceChildren(errorState(err, () => renderCaseEventTypes(container)));
    return;
  }
  const tagName = new Map((tags ?? []).map((t) => [t.id, t.name]));
  const state = { tab: 'library', grp: 'all', aud: 'all', types, pending, tagName };

  /* —— ۱.۲۲.۰ جریان پیوسته (زبان ۱.۱۹–۱.۲۱): شِلِ نما — سربرگ، تب‌ها، نوار فیلترهای
     کتابخانه و ناحیه‌های فهرست — یک‌بار مونت می‌شود و هیچ اکشنی دیگر کل container را
     با اسکلت rebuild نمی‌کند. ساخت/ویرایش/غیرفعال‌سازی/حذف قالب فقط همان کارت را پچ
     (ctl.patch) یا جمع (ctl.remove) می‌کنند یا ناحیهٔ فهرست را بی‌صدا همگام می‌کنند
     (ctl.quietSync)؛ یادآوری/لغو/حذف چک‌لیست هم فقط ناحیهٔ صف انتظار را. فیلتر
     گروه/مخاطب/جستجو فقط ناحیهٔ فهرست را عوض می‌کند و چیپ‌ها درجا فعال می‌شوند —
     ورودی جستجو دیگر هرگز بازسازی نمی‌شود، پس هک بازگرداندن مکان‌نما (searchRefocus)
     حذف شد. اسکلت فقط روی مونت اولیه و خطای مرگبار بارگذاری. —— */
  let gen = 0; // — گارد نسل قالب‌ها: پاسخ کهنهٔ درخواست قبلی نباید روی دادهٔ تازه بنشیند
  let pendingGen = 0; /* ۱.۲۲.۲ (F11) — گارد نسل مستقل صف انتظار؛ درخواست قالب‌ها و صف همدیگر را دور نمی‌ریزند */

  const head = el('div', { class: 'page-head' },
    el('div', {},
      el('div', { class: 'page-head__title' }, 'فرم‌ها و پرسش‌نامه‌ها — رویدادساز'),
      el('div', { class: 'page-head__desc' },
        'فرم و پرسش‌نامهٔ استاندارد بسازید — با نمره‌گذاری، زیرمقیاس و تفسیر خودکار — و چک‌لیست را با یک کلیک برای خانواده و معلم در بله بفرستید.' /* H1 — بازنویسی انسانی: انباشت اصطلاح و «به‌علاوهٔ» حذف شد */
      )
    ),
    el('button', { class: 'btn btn--primary', onclick: () => openTypeForm({ tagName, onSaved: () => ctl.quietSync() }) }, /* ۱.۲۲.۰ — جای قالب تازه را ترتیب سرور تعیین می‌کند */
      icon('plus', 16), 'قالب جدید')
  );

  /* ۱.۲۷.۴۰ — فرم‌ساز تعاملی از آیتم مستقل منو به تب سوم همین نما منتقل شد (خواست کارفرما،
     هم‌الگوی ادغام صندوق ورودی در لیست انتظار ۱.۲۷.۳۸)؛ #/form-builder فقط ریدایرکت می‌ماند. */
  const tabBtns = { /* ۱.۲۲.۰ — ارجاع تب‌ها برای تازه‌سازی شمارنده‌ها بدون rebuild */
    library: tabBtn('library', `کتابخانهٔ فرم‌ها (${fa(types.filter((t) => t.active).length)})`),
    pending: tabBtn('pending', `در انتظار پاسخ (${fa(pending.length)})`),
    builder: tabBtn('builder', 'فرم‌ساز تعاملی') /* ۱.۲۷.۴۰ */
  }; /* ۱.۲۵.۶۰ — تب «نظرسنجی خانواده‌ها» حذف شد؛ ماژول مستقل #/family-surveys (فقط مدیر) */
  const tabs = el('div', { style: { display: 'flex', gap: 'var(--sp-2)', margin: '0 0 var(--sp-4)', flexWrap: 'wrap' } },
    tabBtns.library, tabBtns.pending, tabBtns.builder
  );
  const TAB_INDEX = { library: 0, pending: 1, builder: 2 }; /* ۱.۲۷.۴۰ */
  let builderStarted = false; /* ۱.۲۷.۴۰ — فرم‌ساز فقط بار اول lazy-import می‌شود؛ تعویض تب دوباره نمی‌سازد */
  function tabBtn(key, label) {
    return el('button', {
      class: `btn btn--sm ${state.tab === key ? 'btn--primary' : 'btn--soft'}`,
      onclick: () => { state.tab = key; renderTabs(); }
    }, label);
  }
  function renderTabs() {
    for (const b of tabs.querySelectorAll('button')) {
      b.classList.remove('btn--primary');
      b.classList.add('btn--soft');
    }
    const activeBtn = tabs.querySelectorAll('button')[TAB_INDEX[state.tab] ?? 0];
    activeBtn.classList.remove('btn--soft');
    activeBtn.classList.add('btn--primary');
    renderBodyZone(); /* ۱.۲۲.۰ — تعویض تب فقط ناحیهٔ بدنه را جابه‌جا می‌کند؛ شِل دست‌نخورده */
  }

  /* ۱.۲۲.۰ — ناحیه‌های یک‌بارمونت: نوار فیلتر کتابخانه، فهرست قالب‌ها و صف انتظار */
  const libraryFilters = buildLibraryFilters();
  /* ۱.۲۷.۸۸ — کتابخانهٔ باتری: فقط-خواندنی، بالای تب‌ها؛ با هر همگام‌سازی بی‌صدا تازه می‌شود */
  const batteryZone = el('div', {});
  paintBatteryZone();
  const listZone = el('div', {});
  const pendingZone = el('div', {});
  const builderZone = el('div', {}); /* ۱.۲۷.۴۰ */
  const body = el('div', {});
  container.replaceChildren(head, batteryZone, tabs, body);
  renderBodyZone();

  function paintBatteryZone() {
    batteryZone.replaceChildren(batteryLibrarySection(state.types));
  }

  function renderBodyZone() {
    if (state.tab === 'library') {
      body.replaceChildren(libraryFilters, listZone);
      paintTypeZone();
    } else if (state.tab === 'builder') {
      /* ۱.۲۷.۴۰ — فرم‌ساز تعاملی: ماژول لِیزی خودش می‌ماند (چانک جدا؛ eager ratchet دست نمی‌خورد) */
      body.replaceChildren(builderZone);
      if (!builderStarted) {
        builderStarted = true;
        import('./form-builder.js').then((m) => m.renderFormBuilder(builderZone)).catch((err) => {
          builderZone.replaceChildren(errorState(err instanceof Error ? err.message : 'بارگذاری فرم‌ساز شکست خورد', 'دوباره تلاش کنید', () => { builderStarted = false; renderTabs(); }));
        });
      }
    } else {
      body.replaceChildren(pendingZone);
      paintPendingZone();
    }
  }

  /* ۱.۲۲.۰ — شمارندهٔ تب‌ها پس از هر mutation تازه می‌شود (به‌جای rebuild کل نما) */
  function updateCounts() {
    tabBtns.library.textContent = `کتابخانهٔ فرم‌ها (${fa(state.types.filter((t) => t.active).length)})`;
    tabBtns.pending.textContent = `در انتظار پاسخ (${fa(state.pending.length)})`;
  }

  /* فیلتر بخش فعال — همان منطق قبلی renderLibrary؛ فیلتر «دسته» به «گروه» کتابخانه ارتقا یافت */
  function matchesTypeFilter(t) {
    return typeMatchesFilter(t, state);
  }

  /* ۱.۲۲.۰ — رندر «فقط ناحیهٔ فهرست قالب‌ها» از state محلی — بدون GET، بدون اسکلت، بدون پرش اسکرول
     ۱.۲۷.۴۰ — خواست کارفرما: قالب‌های غیرفعال دیگر هیچ‌جا رندر نمی‌شوند (نه بخش جدا، نه کم‌رنگ)
     ۱.۲۷.۹۴ — دسته‌های کشویی: هر دسته یک <details> با الگوی همان .pr-domain («گزارش پیشرفت» —
       سربرگ + نشان تعداد + فلش). حالت باز/بستهٔ هر دسته در sessionStorage همین نشست می‌ماند؛
       با جستجوی فعال، دسته‌های غیرخالی همه باز می‌شوند تا نتیجه پشت سرهم نباشد. */
  const LIB_OPEN_KEY = 'case-event-types.lib-open';
  function openCatsOf() {
    try {
      const raw = sessionStorage.getItem(LIB_OPEN_KEY);
      const parsed = raw ? JSON.parse(raw) : null;
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) return parsed;
    } catch { /* حافظهٔ نشست اختیاری است */ }
    return { intake: true }; // پیش‌فرض: فقط «ورودی و سوابق» باز — بقیه جمع‌شده
  }
  function rememberOpenCat(id, open) {
    try {
      const cats = openCatsOf();
      cats[id] = open;
      sessionStorage.setItem(LIB_OPEN_KEY, JSON.stringify(cats));
    } catch { /* حافظهٔ نشست اختیاری است */ }
  }

  function paintTypeZone() {
    if (!listZone.isConnected) return;
    updateCounts();
    const active = state.types.filter(matchesTypeFilter);
    if (active.length === 0) {
      listZone.replaceChildren(emptyState({
        iconName: 'file',
        title: 'قالبی در این فیلتر نیست',
        hint: 'با «قالب جدید» فرم خودتان را بسازید؛ قالب‌های سنجش استاندارد (SDQ، کانرز، چک‌لیست رفتاری، معلم، غربال چندگزینه‌ای) از قبل در کتابخانه هست.'
      }));
      return;
    }
    const searchActive = Boolean((state.q2 ?? '').trim());
    const openCats = openCatsOf();
    listZone.replaceChildren(
      el('div', { dataset: { zone: 'active' } },
        ...categoryGroups(active).map((g) => {
          const summary = el('summary', {},
            el('b', {}, g.label),
            el('span', { class: 'badge badge--neutral' }, `${fa(g.items.length)} فرم`),
            el('span', { class: 'pr-domain__chev', 'aria-hidden': 'true' }, icon('chevD', 14)));
          const grid = el('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: 'var(--sp-4)' } },
            ...g.items.map((t) => typeCard(t)));
          const det = el('details', { class: 'pr-domain', dataset: { cat: g.id }, style: { margin: '0 0 var(--sp-4)' } },
            summary,
            el('div', { style: { padding: 'var(--sp-3) var(--sp-4)' } }, grid));
          det.open = searchActive ? true : Boolean(openCats[g.id]); // جستجو → دسته‌های غیرخالی خودکار باز
          det.addEventListener('toggle', () => rememberOpenCat(g.id, det.open));
          return det;
        }))
    );
  }

  /* ۱.۲۲.۰ — پس از جمع‌شدن نرمِ یک کارت، اگر فهرست با state ناهم‌خوان شد حالت درستِ همان
     ناحیه بی‌صدا بنشیند (بدون قطع انیمیشن) — ۱.۲۷.۴۰: بخش «غیرفعال» حذف شد */
  function ensureNonEmptyPaint() {
    setTimeout(() => {
      if (!listZone.isConnected) return;
      const grid = listZone.querySelector('[data-zone="active"]');
      const stateActive = state.types.filter(matchesTypeFilter).length;
      const activeMismatch = stateActive === 0
        ? Boolean(grid)
        : !grid || grid.querySelectorAll('[data-id]').length !== stateActive;
      if (activeMismatch) paintTypeZone();
    }, 320);
  }

  /* ۱.۲۲.۰ — نوار فیلترهای کتابخانه (چیپ‌های گروه/مخاطب + جستجو) — یک‌بار ساخته می‌شود */
  function buildLibraryFilters() {
    const chip = (label, active, onClick, key = null) => el('button', {
      class: `chip ${active ? 'is-active' : ''}`,
      type: 'button',
      'aria-pressed': String(active), /* S3-21 */
      ...(key ? { dataset: { chip: key } } : {}), /* ۱.۲۲.۰ — کلید چیپ برای فعال‌سازی درجا */
      style: { cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 'var(--sp-1)' },
      onclick: onClick
    }, label);

    const searchInput = el('input', {
      class: 'input exb-search',
      placeholder: 'جستجوی عنوان قالب…',
      value: state.q2 ?? '',
      style: { maxWidth: '220px' }
    });
    let searchTimer = null;
    searchInput.addEventListener('input', () => {
      clearTimeout(searchTimer);
      searchTimer = setTimeout(() => { state.q2 = searchInput.value.trim(); paintTypeZone(); }, 250); /* ۱.۲۲.۰ — فقط ناحیهٔ فهرست؛ گرهٔ input و مکان‌نما سرِ جایش می‌ماند */
    });

    return el('div', { style: { display: 'flex', gap: 'var(--sp-2)', flexWrap: 'wrap', margin: '0 0 var(--sp-4)', alignItems: 'center' } },
      el('span', { class: 'cell-sub' }, 'دسته:'),
      chip('همه', state.grp === 'all', () => setTypeFilter('grp', 'all'), 'grp:all'),
      ...FORM_CATEGORY_ORDER.map((k) => chip(FORM_CATEGORY_LABELS[k], state.grp === k, () => setTypeFilter('grp', k), `grp:${k}`)),
      el('span', { style: { width: 'var(--sp-3)' } }),
      el('span', { class: 'cell-sub' }, 'مخاطب:'),
      chip('همه', state.aud === 'all', () => setTypeFilter('aud', 'all'), 'aud:all'),
      ...Object.entries(AUDIENCE_LABELS).map(([k, v]) => chip(v, state.aud === k, () => setTypeFilter('aud', k), `aud:${k}`)),
      el('span', { style: { flex: 1 } }),
      searchInput
    );
  }

  /* ۱.۲۲.۰ — تغییر فیلتر گروه/مخاطب: فقط ناحیهٔ فهرست رندر می‌شود؛ فعال‌بودن چیپ‌ها درجا عوض می‌شود */
  function setTypeFilter(kind, value) {
    if (kind === 'grp') state.grp = value;
    else state.aud = value;
    paintFilterChips();
    paintTypeZone();
  }

  function paintFilterChips() {
    for (const b of libraryFilters.querySelectorAll('button[data-chip]')) {
      const on = b.dataset.chip === `grp:${state.grp}` || b.dataset.chip === `aud:${state.aud}`;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-pressed', String(on)); /* S3-21 */
    }
  }

  /* ۱.۲۲.۰ — رندر «فقط ناحیهٔ صف انتظار» از state محلی */
  function paintPendingZone() {
    if (!pendingZone.isConnected) return;
    updateCounts();
    if (state.pending.length === 0) {
      pendingZone.replaceChildren(emptyState({
        iconName: 'check',
        title: 'صف خالی است',
        hint: 'چک‌لیست در انتظاری وجود ندارد — از پروندهٔ دانش‌آموز یا دکمهٔ «ارسال» قالب‌ها، چک‌لیست جدید برای خانواده/معلم بفرستید.'
      }));
      return;
    }
    pendingZone.replaceChildren(
      el('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: 'var(--sp-4)' } },
        ...state.pending.map((p) => pendingCard(p)))
    );
  }

  /* ۱.۲۲.۰ — حذف نرم کارت از صف (لغو/حذف — پاسخ سرور کارت‌پذیر نیست): جمع‌شدن همان کارت */
  function removePending(id) {
    state.pending = state.pending.filter((x) => x.id !== id);
    updateCounts();
    const old = pendingZone.querySelector(`[data-id="${CSS.escape(String(id))}"]`);
    if (old) collapseRemove(old);
    setTimeout(() => {
      if (pendingZone.isConnected && !pendingZone.querySelector('[data-id]')) paintPendingZone(); // حالت خالی پس از جمع‌شدن
    }, 320);
  }

  /* ۱.۲۲.۰ — همگام‌سازی بی‌صدای دادهٔ صف (پاسخ «ارسال» فقط شمارنده دارد) — بدون اسکلت */
  async function refreshPending() {
    const myGen = ++pendingGen;
    try {
      const res = await api.get('/api/case-events/pending');
      if (myGen !== pendingGen) return;
      state.pending = res.data ?? [];
      updateCounts();
      if (pendingZone.isConnected) paintPendingZone();
    } catch (err) {
      if (myGen === pendingGen) toastError(err);
    }
  }
  const ctl = {
    /* ۱.۲۲.۰ — پچ درجای یک کارت از بدنهٔ پاسخ mutation — بدون GET، بدون اسکلت، بدون پرش اسکرول */
    patch(t) {
      updateCounts();
      const prev = state.types.find((x) => x.id === t?.id);
      if (prev?.batteryCategory) paintBatteryZone(); /* ۱.۲۷.۸۸ — شناسنامهٔ ابزار باتری درجا تازه شود (پاسخ mutation شناسنامه را ندارد) */
      if (!t?.id || !listZone.isConnected) { ctl.quietSync(); return; }
      state.types = state.types.map((x) => (x.id === t.id ? t : x));
      const old = listZone.querySelector(`[data-id="${CSS.escape(String(t.id))}"]`);
      if (!old) { ctl.quietSync(); return; } // با فیلتر فعلی تازه وارد دید شده — همگام‌سازی بی‌صدا
      // از فیلتر گروه/مخاطب/جستجو خارج شد (فقط کارت‌های فعال فیلتر می‌شوند — ۱.۲۷.۴۰: غیرفعال‌ها اصلاً رندر نمی‌شوند)
      if (t.active && !matchesTypeFilter(t)) { collapseRemove(old); ensureNonEmptyPaint(); return; }
      if (Boolean(prev?.active) !== Boolean(t.active) || formCategoryOf(prev) !== formCategoryOf(t)) { paintTypeZone(); return; } // قالب غیرفعال شد یا دسته‌اش عوض شد → رندر تازهٔ فهرست
      const fresh = typeCard(t);
      old.replaceWith(fresh);
      flashNode(fresh);
    },
    /* ۱.۲۲.۰ — حذف کامل قالب (پاسخ {ok:true} بی‌داده): جمع‌شدن نرم همان کارت */
    remove(id) {
      state.types = state.types.filter((x) => x.id !== id);
      updateCounts();
      const old = listZone.querySelector(`[data-id="${CSS.escape(String(id))}"]`);
      if (old) { collapseRemove(old); ensureNonEmptyPaint(); }
    },
    /* ۱.۲۲.۰ — همگام‌سازی بی‌صدا: GET قالب‌ها → فقط ناحیهٔ فهرست؛ سربرگ/تب‌ها/فیلترها دست‌نخورده */
    async quietSync() {
      const myGen = ++gen;
      try {
        const res = await api.get('/api/case-events/types');
        if (myGen !== gen) return;
        state.types = res.data ?? [];
        updateCounts();
        paintBatteryZone(); /* ۱.۲۷.۸۸ — شناسنامهٔ باتری با دادهٔ تازه */
        if (listZone.isConnected) paintTypeZone();
      } catch (err) {
        if (myGen === gen) toastError(err);
      }
    }
  };

  function pendingCard(p) {
    const sentLine = p.sentCount > 0
      ? `ارسال: ${fa(p.sentCount)} بار — آخرین: ${formatJalaliDateTime(p.sentAt)}`
      : 'هنوز از پنل ارسال نشده — خانواده فقط از داخل بات می‌تواند آن را ببیند';
    return el('div', { class: 'card', dataset: { id: String(p.id) } }, /* ۱.۲۲.۰ — data-id برای پچ/حذف درجای کارت */
      el('div', { class: 'card__body' },
        el('div', { style: { display: 'flex', alignItems: 'center', gap: 'var(--sp-2)', flexWrap: 'wrap' } },
          el('span', { class: 'typegrid__icon typegrid__icon--lg', style: { display: 'inline-flex' } }, typeIconNode(null, p.typeIcon, 20)),
          el('b', {}, p.studentName || 'دانش‌آموز'),
          el('span', { class: 'badge badge--primary' }, p.typeTitle),
          el('span', { class: 'badge badge--neutral' }, AUDIENCE_LABELS[p.typeAudience] ?? 'خانواده'),
          p.expired ? el('span', { class: 'badge badge--error' }, 'مهلت تمام شده') : el('span', { class: 'badge badge--warning' }, 'در انتظار پاسخ')
        ),
        el('div', { class: 'cell-sub', style: { margin: 'var(--sp-2) 0' } },
          `ثبت: ${formatJalaliDateTime(p.occurredAt)} — ${sentLine}`),
        /* UX-ممیزی فاز ۳: چهار دکمهٔ هم‌اندازه در هر کارت → یک CTA اصلی + منوی «⋯» با تفکیک مخرب‌ها */
        el('div', { style: { display: 'flex', gap: 'var(--sp-2)', flexWrap: 'wrap', alignItems: 'center' } },
          el('button', {
            class: 'btn btn--primary btn--sm',
            onclick: async (e) => lockBtn(e.currentTarget, async () => { /* ۱.۲۲.۰ — قفل دکمه + همگام‌سازی بی‌صدای صف */
              try {
                const res = await api.post(`/api/case-events/${p.id}/send`, { audience: p.typeAudience });
                toast(res.data.sent > 0
                  ? `یادآوری برای ${fa(res.data.sent)} نفر ارسال شد`
                  : 'همین حالا ارسال شده — یک دقیقه بعد تلاش کنید', res.data.sent > 0 ? 'success' : 'warning');
                refreshPending(); // — پاسخ سرور فقط شمارندهٔ ارسال دارد؛ فقط ناحیهٔ صف بی‌صدا همگام می‌شود
              } catch (err) { toastError(err); }
            })
          }, icon('bell', 14), p.sentCount > 0 ? 'یادآوری دوباره' : 'ارسال پیام بله'),
          rowMenu({
            label: `اقدامات بیشتر برای چک‌لیست ${p.studentName}`,
            items: [
              { icon: 'student', label: 'پروندهٔ دانش‌آموز', onclick: () => { location.hash = `#/students/${p.studentId}`; } },
              { icon: 'x', label: 'لغو چک‌لیست', danger: true, onclick: async () => {
                  const ok = await confirmModal({ title: 'لغو چک‌لیست', message: `چک‌لیست «${p.typeTitle}» برای «${p.studentName}» لغو شود؟`, confirmLabel: 'لغو', danger: true });
                  if (!ok) return;
                  try {
                    await api.post(`/api/case-events/${p.id}/cancel`, {});
                    toast('لغو شد');
                    removePending(p.id); // ۱.۲۲.۰ — جمع‌شدن نرم همان کارت از صف (رویداد دیگر «در انتظار» نیست)
                  } catch (err) { toastError(err); }
                } },
              isManager()
                ? { icon: 'trash', label: 'حذف کامل (مدیر)', danger: true, onclick: async () => {
                    const ok = await confirmModal({
                      title: 'حذف رویداد (مدیر)',
                      message: `چک‌لیست «${p.typeTitle}» برای «${p.studentName}» برای همیشه از صف و پرونده حذف شود؟ این عمل در گزارش رخدادها ثبت می‌شود.`,
                      confirmLabel: 'حذف', danger: true
                    });
                    if (!ok) return;
                    try {
                      await api.del(`/api/case-events/${p.id}`);
                      toast('رویداد حذف شد');
                      removePending(p.id); // ۱.۲۲.۰ — جمع‌شدن نرم همان کارت از صف
                    } catch (err) { toastError(err); }
                  } }
                : null
            ].filter(Boolean)
          })
        )
      )
    );
  }

  function typeCard(t) {
    const tagChips = (t.tags ?? [])
      .map((id) => ({ id, name: state.tagName?.get?.(id) ?? null }))
      .filter((x) => x.name);
    const isChecklist = t.category === 'checklist';
    const subscales = t.subscales ?? [];
    return el('div', { class: 'card', dataset: { id: String(t.id) } }, /* ۱.۲۲.۰ — data-id برای پچ/حذف درجای کارت */
      el('div', { class: 'card__body', style: { display: 'flex', flexDirection: 'column', height: '100%' } }, /* ۱.۲۷.۴۲ — فوتر کارت‌ها هم‌تراز */
        el('div', { style: { display: 'flex', alignItems: 'flex-start', gap: 'var(--sp-3)', flex: '1' } },
          el('div', {
            class: 'typegrid__icon typegrid__icon--lg',
            style: {
              width: '44px', height: '44px', borderRadius: 'var(--radius-sm)', flexShrink: '0',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              background: isChecklist ? 'var(--accent-soft)' : 'var(--surface-2)', /* fallback غلط آبی حذف (S3-22) */
              color: 'var(--primary)'
            }
          }, typeIconNode(t.category, t.icon, 22)),
          el('div', { style: { flex: '1', minWidth: '0' } },
            el('div', { style: { display: 'flex', alignItems: 'center', gap: 'var(--sp-2)', flexWrap: 'wrap' } },
              el('b', {}, t.title),
              el('span', { class: 'badge badge--neutral' }, CATEGORY_LABELS[t.category] ?? t.category),
              el('span', { class: `badge ${fillTargetOf(t).badgeClass}` }, fillTargetOf(t).badge)
              /* ۱.۲۷.۴۰ — نشان «غیرفعال» حذف شد: قالب غیرفعال اصلاً رندر نمی‌شود */
            ),
            /* ۱.۲۷.۱۰۴ — شناسنامهٔ مرتب: ردیف‌های برچسب‌دار فارسی؛ مقدار خالی اصلاً رندر نمی‌شود */
            el('div', { class: 'cell-sub', style: { display: 'flex', flexDirection: 'column', gap: '2px', marginTop: 'var(--sp-2)' } },
              ...typeIdentityRows(t).map((r) => el('div', { style: { display: 'flex', gap: 'var(--sp-1)', alignItems: 'baseline' } },
                el('span', { style: { flexShrink: '0', fontWeight: '600' } }, `${r.label}:`),
                el('span', { style: { minWidth: '0', overflowWrap: 'anywhere' } }, r.value)))),
            subscales.length > 0
              ? el('div', { style: { display: 'flex', gap: 'var(--sp-1)', flexWrap: 'wrap', marginTop: 'var(--sp-2)' } },
                  ...subscales.slice(0, 4).map((s, i) => el('span', { /* ۱.۲۷.۴۲ — سقف نمایش چهار زیرمقیاس؛ بقیه با شمارنده */
                    class: 'chip',
                    style: { fontSize: 'var(--fs-2xs)', display: 'inline-flex', alignItems: 'center', gap: 'var(--sp-1)' } /* S3-12 */
                  },
                  el('span', { style: { width: '8px', height: '8px', borderRadius: '50%', background: SUBSCALE_DOT_COLORS[i % SUBSCALE_DOT_COLORS.length], display: 'inline-block' } }),
                  s.name + (s.excludeFromTotal ? ' (خارج از کل)' : ''))),
                  subscales.length > 4
                    ? el('span', { class: 'chip', title: subscales.map((x) => x.name).join('، '), style: { fontSize: 'var(--fs-2xs)' } }, `+${fa(subscales.length - 4)} بیشتر`)
                    : null)
              : null,
            tagChips.length > 0
              ? el('div', { style: { display: 'flex', gap: 'var(--sp-1)', flexWrap: 'wrap', marginTop: 'var(--sp-2)' } },
                  ...tagChips.slice(0, 4).map((x) => el('span', { class: 'chip', style: { fontSize: 'var(--fs-2xs)' } }, `#${x.name}`)), /* S3-12 */
                  tagChips.length > 4
                    ? el('span', { class: 'chip', title: tagChips.map((x) => '#' + x.name).join(' '), style: { fontSize: 'var(--fs-2xs)' } }, `+${fa(tagChips.length - 4)} بیشتر`)
                    : null)
              : null
          )
        ),
        /* ۱.۲۷.۱۰۴ — «حذف پنجرهٔ فقط‌خواندنی»: اکشن اصلی کارت = ویرایش قالب (باز کردن همان ادیتور)؛
           قالب سیستمی هم به همان ادیتور در حالت «مرور» می‌رود. پیش‌نمایش دید خانواده دیگر دکمهٔ کارت
           نیست — آیتم فرعی منوی «⋯» است، با همان پیش‌نمایش فقط-خواندنی قبلی و برچسب روشن‌تر. */
        el('div', { style: { display: 'flex', gap: 'var(--sp-2)', marginTop: 'var(--sp-3)', flexWrap: 'wrap', alignItems: 'center' } },
          el('button', {
            class: 'btn btn--primary btn--sm',
            onclick: () => openTypeForm({ type: t, tagName: state.tagName, onSaved: (updated) => (updated ? ctl.patch(updated) : ctl.quietSync()) }) /* ۱.۲۲.۰ — پس از ذخیره، همان کارت درجا پچ می‌شود */
          }, icon('edit', 14), t.isSystem ? 'مرور قالب' : 'ویرایش قالب'),
          isChecklist && t.familyFillable && t.active
            ? el('button', {
                class: 'btn btn--soft btn--sm',
                onclick: () => openStudentPicker(t)
              }, icon('zap', 14), `ارسال برای ${fillTargetOf(t).label}`) /* B6 — گیرندهٔ واقعی فرم خانواده/معلم است؛ «دانش‌آموز» فقط معرفی‌کنندهٔ پرونده است */
            : null,
          rowMenu({
            label: `اقدامات بیشتر برای «${t.title}»`,
            items: [
              t.active
                ? { icon: 'eye', label: 'پیش‌نمایش دید خانواده', onclick: () => openSavedPreview(t) } /* ۱.۲۷.۱۰۴ — فرعی شد؛ همان POST /public/case-events/preview با برچسب روشن‌تر */
                : null,
              t.active
                ? { icon: 'x', label: 'غیرفعال‌سازی', danger: true, onclick: async () => {
                    const ok = await confirmModal({ title: 'غیرفعال‌سازی قالب', message: `«${t.title}» از فهرست انتخاب و ارسال حذف می‌شود (رویدادهای قبلی می‌مانند).`, confirmLabel: 'غیرفعال کن', danger: true });
                    if (!ok) return;
                    try {
                      await api.post(`/api/case-events/types/${t.id}/deactivate`, {});
                      toast('قالب غیرفعال شد');
                      ctl.quietSync(); // ۱.۲۲.۰ — پاسخ {ok:true} بی‌داده است؛ فقط ناحیهٔ فهرست بی‌صدا همگام می‌شود (کارت به بخش «غیرفعال» می‌رود)
                    } catch (err) { toastError(err); }
                  } }
                : null,
              isManager() ? { sep: true } : null,
              isManager()
                ? { icon: 'trash', label: 'حذف کامل (مدیر)', danger: true, onclick: async () => {
                    const ok = await confirmModal({
                      title: 'حذف کامل قالب (مدیر)',
                      message: `«${t.title}» از کتابخانه حذف شود؟ اگر به این قالب رویدادی وصل باشد، حذف رد می‌شود و باید آن را غیرفعال کنید.`,
                      confirmLabel: 'حذف', danger: true
                    });
                    if (!ok) return;
                    try {
                      await api.del(`/api/case-events/types/${t.id}`);
                      toast('قالب حذف شد');
                      ctl.remove(t.id); // ۱.۲۲.۰ — جمع‌شدن نرم همان کارت
                    } catch (err) { toastError(err); }
                  } }
                : null
            ].filter(Boolean)
          })
        ),
        // — : «پشتوانهٔ علمی و نحوهٔ استفاده» زیر هر کارت چک‌لیست
        scienceNote(TOOL_GUIDES[t.key])
      )
    );
  }

  /* ۱.۲۷.۴۲ — پیش‌نمایش قالب ذخیره‌شده از خود کارت — همان POST /public/case-events/preview
     که «پیش‌نمایش از نگاه خانواده» ادیتور می‌زند؛ این‌بار از تعریف ذخیره‌شدهٔ قالب */
  function openSavedPreview(t) {
    const hidden = (name, value) => el('input', { type: 'hidden', name, value });
    const definition = {
      title: t.title,
      description: t.description ?? null, /* ۱.۲۷.۱۰۴ — توضیح روایی هم در پیش‌نمایش، عین فرم خانواده */
      category: t.category,
      icon: t.icon ?? null,
      familyFillable: Boolean(t.familyFillable),
      fields: t.fields ?? [],
      bands: t.category === 'checklist' ? (t.bands ?? null) : null,
      subscales: t.category === 'checklist' ? (t.subscales?.length ? t.subscales : null) : null,
      tags: t.tags ?? [],
      audience: t.category === 'checklist' ? (t.audience ?? 'family') : 'family',
      toolSource: t.toolSource ?? null,
      toolNorm: t.toolNorm ?? null
    };
    const form = el('form', { method: 'POST', action: '/public/case-events/preview', target: '_blank', style: { display: 'none' } },
      hidden('definition', JSON.stringify(definition)));
    /* ۱.۲۷.۸۲ (ADR-005): فیلد مخفی توکن حذف شد — فرم هم‌مبدأ کوکی نشست را می‌فرستد و
       سمت سرور previewStaffOf از کوکی fallback می‌گیرد */
    document.body.appendChild(form);
    form.submit();
    setTimeout(() => form.remove(), 2000);
  }

  function openStudentPicker(type) {
    const results = el('div', { style: { display: 'flex', flexDirection: 'column', gap: 'var(--sp-2)', margin: 'var(--sp-3) 0', maxHeight: '320px', overflowY: 'auto' } });
    /* B5 — مودال بدون راهنما باز می‌شد: فقط یک input خالی؛ کاربر نمی‌دانست باید تایپ کند */
    const hint = el('p', { class: 'cell-sub', style: { margin: 'var(--sp-3) 0' } }, 'بخشی از نام یا کد ملی دانش‌آموز را بنویسید تا فهرست بگیرید.');
    results.replaceChildren(hint);
    const input = el('input', {
      class: 'input',
      type: 'search',
      placeholder: 'جستجوی نام دانش‌آموز…',
      style: { width: '100%' }
    });
    let timer = null;
    async function search(q) {
      results.replaceChildren(el('p', { class: 'cell-sub' }, 'در حال جستجو…'));
      try {
        /* B2 — سرور پارامتر «query» را می‌خواند نه «q»؛ با «q» فیلتر بی‌صدا بی‌اثر می‌شد (هم‌الگو: games-console.js) */
        const res = await api.get(`/api/students?query=${encodeURIComponent(q)}&page=1&pageSize=8`);
        const items = res.data?.items ?? res.data ?? [];
        if (items.length === 0) {
          results.replaceChildren(el('p', { class: 'cell-sub' }, 'چیزی پیدا نشد — با کد ملی یا بخشی از نام جستجو کنید.'));
          return;
        }
        results.replaceChildren(...items.map((s) => {
          const name = [s.firstName, s.lastName].filter(Boolean).join(' ') || s.fullName || '—';
          return el('button', {
            class: 'btn btn--soft',
            style: { justifyContent: 'flex-start', width: '100%' },
            onclick: () => {
              closeModal();
              openChecklistSendModal({ student: s, typeId: type.id, onSent: () => refreshPending() }); /* ۱.۲۲.۰ — شمارندهٔ صف و داده‌اش بی‌صدا تازه می‌شود */
            }
          }, `${name}${s.class_name ? ` — ${s.class_name}` : ''}`);
        }));
      } catch (err) {
        results.replaceChildren(el('p', { class: 'cell-sub' }, 'جستجو ناموفق بود — دوباره تلاش کنید'));
      }
    }
    input.addEventListener('input', () => {
      clearTimeout(timer);
      const q = input.value.trim();
      if (q.length < 2) { results.replaceChildren(hint); return; } /* B5 — بر گشت به راهنما */
      timer = setTimeout(() => search(q), 350);
    });

    const { close: closeModal } = openModal({
      title: `ارسال «${type.title}» — انتخاب دانش‌آموز`,
      body: el('div', {}, input, results),
      actions: [(close) => el('button', { class: 'btn btn--ghost', onclick: close }, 'بستن')]
    });
    setTimeout(() => input.focus(), 100);
  }
}

function openTypeForm({ type = null, tagName = null, onSaved }) {
  const isEdit = Boolean(type);
  const isChecklistInit = isEdit ? type.category === 'checklist' : true;
  /* ۱.۲۷.۱۰۴ — «حذف پنجرهٔ فقط‌خواندنی»: قالب سیستمی باتری سمت سرور قابل ویرایش نیست (is_system —
     پیام ۴۰۹ سرویس: «تغییر ملاک فقط با نسخهٔ جدید سامانه»)؛ برای آن‌ها همین ادیتور حالت «مرور»
     می‌سازد: همهٔ کنترل‌ها خاموش، بدون دکمهٔ ذخیره — پنجرهٔ جداگانهٔ فقط-خواندنی وجود ندارد. */
  const readOnly = Boolean(type?.isSystem);
  const st = {
    title: type?.title ?? '',
    description: type?.description ?? '', /* ۱.۲۷.۱۰۴ — توضیح روایی قالب (فرم خانواده و پیش‌نمایش نشان می‌دهند) */
    category: type?.category ?? 'checklist',
    icon: TYPE_ICON_CHOICES.includes(type?.icon ?? '') ? type.icon : 'clipboard',
    familyFillable: type?.familyFillable ?? (isChecklistInit ? true : false),
    audience: type?.audience ?? 'family',
    fields: isEdit ? JSON.parse(JSON.stringify(type.fields ?? [])) : [],
    bands: isEdit && type.bands ? JSON.parse(JSON.stringify(type.bands)) : null,
    subscales: isEdit && type.subscales ? JSON.parse(JSON.stringify(type.subscales)) : null,
    tags: new Set(isEdit ? (type.tags ?? []) : []),
    toolSource: type?.toolSource ?? '', /* ۱.۲۷.۲۸ — M5: شناسنامهٔ ابزار — منبع/مرجع */
    toolNorm: type?.toolNorm ?? '', /* ۱.۲۷.۲۸ — M5: شناسنامهٔ ابزار — هنجار سنی/روایی */
    batteryCategory: type?.batteryCategory ?? null /* ۱.۲۷.۱۰۴ — دستهٔ باتری از رجیستری ممیزی روان‌سنجی (GET types) — فقط نمایش */
  };
  const tagMap = tagName instanceof Map ? tagName : new Map(Object.entries(tagName ?? {}));
  const availableTags = [...tagMap.entries()].map(([id, name]) => ({ id, name }));

  const { close } = openModal({
    title: readOnly ? `مرور قالب سیستمی: ${type.title}` : isEdit ? `ویرایش قالب: ${type.title}` : 'قالب جدید — فرم‌ساز سنجش',
    wide: true,
    body: el('div', {}),
    actions: readOnly
      ? [
          (closeModal) => el('button', { class: 'btn btn--ghost', onclick: closeModal }, 'بستن')
        ]
      : [
          (closeModal) => el('button', { /* ۱.۲۵.۸۱ — خواست کارفرما: پیش‌نمایش از نگاه خانواده */
            class: 'btn btn--soft',
            type: 'button',
            onclick: () => openFamilyPreview()
          }, icon('eye', 16), 'پیش‌نمایش از نگاه خانواده'),
          (closeModal) => el('button', {
            class: 'btn btn--primary',
            onclick: (e) => lockBtn(e.currentTarget, () => save(closeModal)) /* ۱.۲۲.۲ (F12) — قفل مشغولی: دوبارکلیک قالب تکراری نمی‌سازد */
          }, icon('check', 16), isEdit ? 'ذخیره تغییرات' : 'ساخت قالب'),
          (closeModal) => el('button', { class: 'btn btn--ghost', onclick: closeModal }, 'انصراف')
        ]
  });
  const overlays = document.querySelectorAll('.modal-overlay');
  const lastOverlay = overlays[overlays.length - 1];
  const bodySlot = lastOverlay?.querySelector('.modal__body') ?? null;

  function v(text) { return String(text ?? '').trim(); }

  /* ۱.۲۷.۱۰۴ — «شناسنامهٔ پرسشنامه» — همهٔ ویژگی‌های شناسنامه‌ای در یک بخش بالای مودال:
     عنوان، توضیح روایی، دسته، آیکون، پرکردن توسط خانواده/مخاطب، برچسب‌ها، مرجع ابزار و هنجار،
     و دستهٔ باتری (از رجیستری ممیزی روان‌سنجی — فقط نمایش). حالت «قالب جدید» همین‌جا خالی
     باز می‌شود و قابل پر کردن است. */
  function identitySection() {
    const titleInput = el('input', { class: 'input', type: 'text', value: st.title, placeholder: 'مثلاً: پرسش‌نامهٔ رفتار کودک — فرم خانواده', style: { width: '100%' } });
    titleInput.addEventListener('input', () => { st.title = titleInput.value; });
    const descInput = el('textarea', {
      class: 'input', rows: 3, maxlength: String(TYPE_DESCRIPTION_MAX), style: { width: '100%' },
      placeholder: 'یک دوخطی برای خانواده و همکار — این فرم چیست، چه کسی پر می‌کند و حدوداً چقدر وقت می‌برد. در فرم خانواده و پیش‌نمایش نمایش داده می‌شود.'
    }, st.description ?? '');
    descInput.addEventListener('input', () => { st.description = descInput.value; });
    const catSelect = el('select', { class: 'input', style: { width: '100%' }, onchange: (e) => { st.category = e.target.value; rerender(); } },
      ...Object.entries(CATEGORY_LABELS).map(([value, label]) => el('option', { value, selected: st.category === value }, label)));

    const iconPicker = el('div', { class: 'iconpicker' },
      ...TYPE_ICON_CHOICES.map((name) =>
        el('button', {
          type: 'button',
          class: `iconpicker__btn${st.icon === name ? ' is-active' : ''}`,
          dataset: { icon: name }, /* S3-15: کلید داخلی در dataset، نه در tooltip */
          title: ICON_LABELS[name] ?? name,
          'aria-label': `آیکون ${ICON_LABELS[name] ?? name}`,
          'aria-pressed': String(st.icon === name), /* S3-21 */
          onclick: () => {
            st.icon = name;
            for (const b of iconPicker.querySelectorAll('button')) {
              b.classList.toggle('is-active', b.dataset.icon === name);
              b.setAttribute('aria-pressed', String(b.title === name)); /* S3-21 */
            }
          }
        }, icon(name, 17))
      )
    );

    const rows = el('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 'var(--sp-3)' } },
      fieldWrap('عنوان قالب', titleInput),
      fieldWrap('دستهٔ رویداد', catSelect)
    );
    rows.appendChild(el('div', { style: { gridColumn: '1 / -1' } }, fieldWrap('توضیح قالب (اختیاری — برای خانواده و همکار)', descInput)));

    if (st.category === 'checklist') {
      const ff = el('input', { type: 'checkbox', checked: st.familyFillable, onchange: (e) => { st.familyFillable = e.target.checked; } });
      const audSelect = el('select', { class: 'input', style: { width: '100%' }, onchange: (e) => { st.audience = e.target.value; } },
        ...Object.entries(AUDIENCE_LABELS).map(([value, label]) => el('option', { value, selected: st.audience === value }, label)));
      rows.appendChild(fieldWrap('گیرنده می‌تواند خودش پر کند (وب‌فرم/بات)', ff, 'فقط دستهٔ چک‌لیست — نتیجهٔ پر شدن خودکار تحلیل می‌شود'));
      rows.appendChild(fieldWrap('مخاطب پیش‌فرض ارسال', audSelect, 'خانواده = ولیّ‌های متصل بله — معلم = چت متصل کلاس'));
      rows.appendChild(el('div', { class: 'cell-sub', style: { gridColumn: '1 / -1' } },
        `پرکنندهٔ این فرم: خانواده/معلم با پیام بله (لینک امن وب‌فرم) — در انتخابگر پروفایل زیر گروه «${AUDIENCE_LABELS[st.audience] ?? 'خانواده'}» دیده می‌شود.`));
    } else {
      rows.appendChild(el('div', { class: 'cell-sub', style: { gridColumn: '1 / -1' } },
        'پرکنندهٔ این فرم: درمانگر — در پروندهٔ دانش‌آموز، همین‌جا در سایت باز و پر می‌شود (ثبت روی تایم‌لاین پرونده).'));
    }

    /* برچسب‌های مرتبط — از بخش «۵)» پایین مودال به شناسنامه منتقل شد تا همهٔ شناسنامه یک‌جا باشد */
    const tagChips = availableTags.length === 0
      ? el('p', { class: 'cell-sub', style: { margin: 'var(--sp-1) 0' } }, 'برچسبی تعریف نشده است — برچسب‌های اختلال از بخش مدیریت برچسب‌ها اضافه می‌شوند.')
      : el('div', { style: { display: 'flex', gap: 'var(--sp-2)', flexWrap: 'wrap', margin: 'var(--sp-2) 0' } },
          ...availableTags.map((t) => el('button', {
            class: `chip ${st.tags.has(t.id) ? 'is-active' : ''}`,
            type: 'button',
            'aria-pressed': String(st.tags.has(t.id)), /* S3-21 */
            style: { cursor: 'pointer' },
            onclick: () => {
              if (st.tags.has(t.id)) st.tags.delete(t.id);
              else st.tags.add(t.id);
              rerender();
            }
          }, `#${t.name}`)));

    /* دستهٔ باتری — مقدار از رجیستری ممیزی روان‌سنجی (کلید قالب محور) می‌آید؛ ستون DB ندارد و
       بدون مایگریشن قابل ذخیره نیست، پس فقط نمایش داده می‌شود (نه منوی انتخاب). */
    const batteryRow = el('div', { style: { display: 'flex', flexDirection: 'column', gap: 'var(--sp-1)', fontSize: 'var(--fs-2xs)', color: 'var(--muted)', gridColumn: '1 / -1' } },
      'دستهٔ باتری (ممیزی روان‌سنجی)',
      el('div', { class: 'cell-sub', style: { fontSize: 'var(--fs-xs)', fontWeight: '600', color: 'var(--ink)' } },
        st.batteryCategory ? st.batteryCategory : 'خارج از کتابخانهٔ باتری'),
      el('span', { class: 'cell-sub', style: { fontSize: 'var(--fs-2xs)' } },
        st.batteryCategory
          ? 'این قالب جزو ابزارهای سیستمی باتری است؛ دسته‌اش با کلید قالب در رجیستری ممیزی روان‌سنجی سامانه تعیین می‌شود.'
          : 'این قالب جزو ابزارهای باتری نیست — دسته‌بندی باتری فقط برای ابزارهای سیستمی سامانه تعریف می‌شود.'));

    return el('div', {},
      sectionTitle('۱) شناسنامهٔ پرسشنامه', readOnly ? 'مرور فقط‌خواندنی' : null),
      rows,
      tagChips,
      el('p', { class: 'cell-sub', style: { margin: '0 0 var(--sp-1)' } }, 'قالب برای دانش‌آموزانی که همین برچسب‌ها را دارند پیشنهاد خودکار می‌شود.'),
      /* ۱.۲۷.۲۸ — M5 POLISH-3: شناسنامهٔ ابزار — منبع و هنجار سنی/روایی؛ اختیاری، در شناسنامهٔ
         کارت کتابخانه هم نمایش داده می‌شود تا «این ابزار از کجاست» برای هر قالب صریح باشد. */
      el('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 'var(--sp-3)', marginTop: 'var(--sp-2)' } },
        fieldWrap('مرجع ابزار (اختیاری — از کجا آمده؟)',
          el('textarea', { class: 'input', rows: 2, placeholder: 'مثلاً اداپتهٔ رسمی فارسی SDQ — یا «ساخت درون‌مرکزی»', oninput: (e) => { st.toolSource = e.target.value; } }, st.toolSource ?? '')),
        fieldWrap('هنجار سنی و روایی (اختیاری — برای چه سنی، چه اعتباری؟)',
          el('textarea', { class: 'input', rows: 2, placeholder: 'مثلاً هنجار ۶–۱۱ سال؛ روایی سازه در مطالعهٔ داخلی ۱۴۰۲', oninput: (e) => { st.toolNorm = e.target.value; } }, st.toolNorm ?? ''))),
      batteryRow,
      fieldWrap('آیکون قالب (وکتوری — در کتابخانه و بات نمایش داده می‌شود)', iconPicker)
    );
  }

  /* ۱.۲۷.۱۰۴ — بنر «مرور قالب سیستمی»: چرا دکمهٔ ذخیره نیست و چه چیزی قابل تغییر نیست */
  function systemNotice() {
    return el('div', { style: { background: 'var(--accent-soft)', border: '1px solid var(--accent)', borderRadius: 'var(--radius-sm)', padding: 'var(--sp-3)' } },
      el('b', { style: { fontSize: 'var(--fs-xs)' } }, 'ابزار سیستمی باتری بالینی — مرور ساختار'),
      el('p', { class: 'cell-sub', style: { margin: '2px 0 0' } },
        'ملاک‌ها و گویه‌های این قالب فقط با نسخهٔ جدید سامانه تغییر می‌کنند؛ این پنجره برای مرور ساختار است و دکمهٔ ذخیره ندارد.')
    );
  }

  function subscalesSection() {
    const subs = st.subscales ?? [];
    const list = el('div', { style: { display: 'flex', flexDirection: 'column', gap: 'var(--sp-2)', margin: 'var(--sp-2) 0' } });
    if (subs.length === 0) {
      list.appendChild(el('p', { class: 'cell-sub' },
        'زیرمقیاسی تعریف نشده است — نمرهٔ کل از جمع همهٔ آیتم‌ها حساب می‌شود. برای چک‌لیست‌های چندبعدی (مثل SDQ) زیرمقیاس بسازید تا نمرهٔ هر بُعد جدا و با باند مستقل تفسیر شود.'));
    }
    subs.forEach((s, i) => {
      const dot = el('span', { style: { width: '10px', height: '10px', borderRadius: '50%', background: SUBSCALE_DOT_COLORS[i % SUBSCALE_DOT_COLORS.length], display: 'inline-block', flexShrink: '0' } });
      list.appendChild(el('div', { style: { display: 'flex', alignItems: 'center', gap: 'var(--sp-2)', flexWrap: 'wrap', background: 'var(--surface-2)', borderRadius: 'var(--radius-sm)', padding: 'var(--sp-2) var(--sp-3)' } },
        dot,
        el('b', { style: { fontSize: 'var(--fs-xs)' } }, s.name),
        s.excludeFromTotal ? el('span', { class: 'badge badge--neutral' }, 'خارج از نمرهٔ کل (نقطهٔ قوت)') : null,
        el('span', { class: 'cell-sub' }, `ماکسیمم ${fa(subscaleMax(st.fields, s.id))} نمره`),
        (s.bands?.length ?? 0) > 0 ? el('span', { class: 'badge badge--accent' }, `${fa(s.bands.length)} باند مستقل`) : el('span', { class: 'cell-sub' }, 'بدون باند مستقل'),
        el('span', { style: { flex: 1 } }),
        el('button', { class: 'btn btn--ghost btn--sm', onclick: () => openBandsEditor(s.bands, subscaleMax(st.fields, s.id), (nb) => { s.bands = nb; rerender(); }) }, 'باندها'),
        el('button', { class: 'btn btn--ghost btn--sm', onclick: () => openSubscaleEditor(s, (ns) => { Object.assign(s, ns); rerender(); }) }, 'ویرایش'),
        el('button', {
          class: 'btn btn--ghost btn--sm', title: 'حذف زیرمقیاس', 'aria-label': 'حذف زیرمقیاس',
          onclick: async () => {
            const hasItems = st.fields.some((f) => f.subscaleId === s.id);
            const ok = await confirmModal({
              title: 'حذف زیرمقیاس',
              message: hasItems ? `آیتم‌های متصل به «${s.name}» بی‌زیرمقیاس می‌شوند و در نمرهٔ کل جمع می‌شوند. ادامه؟` : `«${s.name}» حذف شود؟`,
              confirmLabel: 'حذف', danger: true
            });
            if (!ok) return;
            st.fields.forEach((f) => { if (f.subscaleId === s.id) f.subscaleId = null; });
            subs.splice(i, 1);
            if (subs.length === 0) st.subscales = null;
            rerender();
          }
        }, icon('x', 14))
      ));
    });
    return el('div', {},
      sectionTitle('۲) زیرمقیاس‌ها (اختیاری)', `${fa(subs.length)} از ${fa(SUBSCALES_MAX)}`),
      list,
      subs.length < SUBSCALES_MAX
        ? el('button', { class: 'btn btn--soft btn--sm', onclick: () => openSubscaleEditor(null, (ns) => { (st.subscales ??= []).push(ns); rerender(); }) }, icon('plus', 14), 'زیرمقیاس جدید')
        : null
    );
  }

  function fieldsSection() {
    const list = el('div', { style: { display: 'flex', flexDirection: 'column', gap: 'var(--sp-2)', margin: 'var(--sp-2) 0' } });
    if (st.fields.length === 0) {
      list.appendChild(el('p', { class: 'cell-sub' }, 'هنوز آیتمی اضافه نشده — با «آیتم جدید» شروع کنید.'));
    }
    const subName = new Map((st.subscales ?? []).map((s) => [s.id, s.name]));
    st.fields.forEach((f, i) => {
      const subIdx = (st.subscales ?? []).findIndex((s) => s.id === f.subscaleId);
      const dotColor = f.subscaleId ? SUBSCALE_DOT_COLORS[subIdx % SUBSCALE_DOT_COLORS.length] : null;
      list.appendChild(el('div', { style: { display: 'flex', alignItems: 'center', gap: 'var(--sp-2)', flexWrap: 'wrap', background: 'var(--surface-2)', borderRadius: 'var(--radius-sm)', padding: 'var(--sp-2) var(--sp-3)' } },
        el('b', { style: { fontSize: 'var(--fs-xs)' } }, `${fa(i + 1)}. ${f.label}`),
        el('span', { class: 'badge badge--neutral' }, FIELD_TYPE_LABELS[f.type] ?? f.type),
        f.required ? el('span', { class: 'badge badge--warning' }, 'الزامی') : null,
        f.reverse ? el('span', { class: 'badge badge--accent' }, 'معکوس') : null,
        f.critical ? el('span', { class: 'badge badge--error' }, 'بحرانی') : null,
        f.type === 'single' ? el('span', { class: 'cell-sub' }, `${fa((f.scoredOptions ?? []).length)} گزینه نمره‌دار — تا ${fa(itemMax(f))}`) : null,
        f.type === 'scale' ? el('span', { class: 'cell-sub' }, `تا ${fa(f.scaleMax ?? 3)}`) : null,
        f.type === 'select' && f.options?.length ? el('span', { class: 'cell-sub' }, `(${fa(f.options.length)} گزینه)`) : null,
        f.subscaleId && subName.has(f.subscaleId)
          ? el('span', { class: 'chip', style: { fontSize: 'var(--fs-2xs)', display: 'inline-flex', alignItems: 'center', gap: 'var(--sp-1)' } }, /* S3-12 */
              el('span', { style: { width: '8px', height: '8px', borderRadius: '50%', background: dotColor, display: 'inline-block' } }),
              subName.get(f.subscaleId))
          : null,
        el('span', { style: { flex: 1 } }),
        el('button', { class: 'btn btn--ghost btn--icon', title: 'بالا', 'aria-label': 'بالا', onclick: () => { if (i > 0) { [st.fields[i - 1], st.fields[i]] = [st.fields[i], st.fields[i - 1]]; rerender(); } } }, icon('chevU', 14)), /* I3: ↑ خام به آیکون */
        el('button', { class: 'btn btn--ghost btn--icon', title: 'پایین', 'aria-label': 'پایین', onclick: () => { if (i < st.fields.length - 1) { [st.fields[i + 1], st.fields[i]] = [st.fields[i], st.fields[i + 1]]; rerender(); } } }, icon('chevD', 14)),
        el('button', { class: 'btn btn--ghost btn--icon', title: 'ویرایش', 'aria-label': 'ویرایش', onclick: () => openFieldEditor(f, (nf) => { st.fields[i] = nf; rerender(); }) }, icon('edit', 14)),
        el('button', { class: 'btn btn--ghost btn--icon', title: 'حذف', 'aria-label': 'حذف', onclick: () => { st.fields.splice(i, 1); rerender(); } }, icon('x', 14))
      ));
    });
    const stats = st.fields.length > 0 && (st.category === 'checklist')
      ? el('div', { class: 'cell-sub', style: { margin: 'var(--sp-2) var(--sp-1)' } },
          `جمع: ${fa(st.fields.length)} آیتم — ماکسیمم نمرهٔ کل: ${fa(totalMax(st.fields, st.subscales))}`)
      : null;
    return el('div', {},
      sectionTitle('۳) آیتم‌های فرم', `${fa(st.fields.length)} آیتم`),
      list,
      stats,
      el('div', { style: { display: 'flex', gap: 'var(--sp-2)', flexWrap: 'wrap' } },
        el('button', { class: 'btn btn--soft btn--sm', onclick: () => openFieldEditor(null, (nf) => { st.fields.push(nf); rerender(); }) }, icon('plus', 14), 'آیتم جدید'),
        st.fields.length > 0
          ? el('button', {
              class: 'btn btn--ghost btn--sm',
              onclick: async () => {
                const ok = await confirmModal({ title: 'پاک کردن همهٔ آیتم‌ها', message: 'همهٔ آیتم‌ها حذف شوند؟', confirmLabel: 'پاک کن', danger: true });
                if (!ok) return;
                st.fields = [];
                rerender();
              }
            }, 'پاک کردن همه')
          : null
      )
    );
  }

  function bandsSection() {
    const maxTotal = totalMax(st.fields, st.subscales);
    const chips = st.bands?.length
      ? el('div', { style: { display: 'flex', gap: 'var(--sp-2)', flexWrap: 'wrap', margin: 'var(--sp-2) 0' } },
          ...st.bands.map((b) => el('span', {
            class: `badge badge--${BAND_TONES[b.color] ?? 'neutral'}`,
            title: b.advice ?? ''
          }, `تا ${b.max === 9999 ? '∞' : fa(b.max)}: ${b.label}`)))
      : el('p', { class: 'cell-sub', style: { margin: 'var(--sp-2) 0' } },
          'بدون باند — نتیجه فقط به‌صورت جمع نمره گزارش می‌شود. با باندها، سامانه به‌طور خودکار تفسیر و توصیهٔ بالینی تولید می‌کند.');
    const rows = el('div', { style: { display: 'flex', gap: 'var(--sp-2)', flexWrap: 'wrap' } },
      el('button', { class: 'btn btn--soft btn--sm', onclick: () => openBandsEditor(st.bands, maxTotal, (nb) => { st.bands = nb; rerender(); }) },
        st.bands?.length ? 'ویرایش باندها' : 'تعریف باندهای تحلیل'),
      st.bands?.length
        ? el('button', { class: 'btn btn--ghost btn--sm', onclick: () => { st.bands = null; rerender(); } }, 'حذف باندها')
        : null
    );
    return el('div', {},
      sectionTitle('۴) باندهای تحلیل و تفسیر خودکار', maxTotal > 0 ? `ماکسیمم ${fa(maxTotal)}` : null),
      chips, rows
    );
  }

  /* ۱.۲۷.۱۰۴ — بخش «۵) برچسب‌های مرتبط» به «شناسنامهٔ پرسشنامه» (بخش ۱) منتقل شد؛ شماره‌گذاری بخش‌ها بی‌پرش ماند. */

  function rerender() {
    if (!bodySlot) return;
    const parts = [];
    if (readOnly) parts.push(systemNotice()); /* ۱.۲۷.۱۰۴ — بنر مرور قالب سیستمی، بالای شناسنامه */
    parts.push(identitySection());
    if (st.category === 'checklist') {
      parts.push(subscalesSection(), fieldsSection(), bandsSection());
    } else {
      parts.push(fieldsSection());
    }
    bodySlot.replaceChildren(el('div', { style: { display: 'flex', flexDirection: 'column', gap: 'var(--sp-4)' } }, ...parts));
  }
  rerender();
  if (readOnly) {
    /* ۱.۲۷.۱۰۴ — حالت مرور قالب سیستمی: همهٔ کنترل‌های بدنهٔ مودال خاموش می‌شوند — هیچ تغییری
       درون مودال ممکن نیست و دکمهٔ ذخیره هم وجود ندارد (اکشن‌های مودال فقط «بستن» دارند). */
    for (const node of bodySlot.querySelectorAll('input, select, textarea, button')) node.disabled = true;
  }

  function sectionTitle(text, hint) {
    return el('div', { style: { display: 'flex', alignItems: 'baseline', gap: 'var(--sp-2)', marginTop: 'var(--sp-1)' } },
      el('b', { style: { fontSize: 'var(--fs-sm)' } }, text),
      hint ? el('span', { class: 'cell-sub' }, hint) : null
    );
  }
  function fieldWrap(label, inputEl, hint) {
    return el('label', { style: { display: 'flex', flexDirection: 'column', gap: 'var(--sp-1)', fontSize: 'var(--fs-2xs)', color: 'var(--muted)' } }, /* */
      label, inputEl,
      hint ? el('span', { class: 'cell-sub', style: { fontSize: 'var(--fs-2xs)' } }, hint) : null /* S3-12 */
    );
  }

  /* ۱.۲۵.۸۱ — تعریف قالب از حالت همین‌لحظهٔ ادیتور (حتی ذخیره‌نشده) — save و پیش‌نمایش
     هر دو از همین یک سازنده می‌خوانند تا «پیش‌نمایش = عین چیزی که ذخیره می‌شود». */
  function definitionPayload() {
    return {
      title: v(st.title),
      description: v(st.description) || null, /* ۱.۲۷.۱۰۴ — توضیح روایی قالب */
      category: st.category,
      icon: v(st.icon) || null,
      familyFillable: st.category === 'checklist' ? Boolean(st.familyFillable) : false,
      fields: st.fields,
      bands: st.category === 'checklist' ? (st.bands ?? null) : null,
      subscales: st.category === 'checklist' ? (st.subscales && st.subscales.length > 0 ? st.subscales : null) : null,
      tags: [...st.tags],
      audience: st.category === 'checklist' ? st.audience : 'family',
      toolSource: v(st.toolSource) || null, /* ۱.۲۷.۲۸ — M5: شناسنامهٔ ابزار */
      toolNorm: v(st.toolNorm) || null
    };
  }

  /* ۱.۲۵.۸۱ — «پیش‌نمایش از نگاه خانواده» (خواست کارفرما): تعریفِ در حال طراحی با فرم POST
     در تب تازه باز می‌شود؛ صفحهٔ بازشده عین فرم خانواده است و پر کردنش هیچ جایی ذخیره
     نمی‌شود (تحلیل خالص سمت سرور). فرم مخفی = تنها راه گذاشتن تعریف بزرگ در بدنهٔ POST
     با تب تازه؛ ۱.۲۷.۸۲ (ADR-005) — احراز با کوکی نشست هم‌مبدأ است و هیچ توکنی در بدنه یا هدر نمی‌رود. */
  function openFamilyPreview() {
    if (v(st.title).length < 2 || st.fields.length === 0) {
      toast('برای پیش‌نمایش، عنوان قالب و حداقل یک آیتم لازم است', 'error');
      return;
    }
    const hidden = (name, value) => el('input', { type: 'hidden', name, value });
    const form = el('form', { method: 'POST', action: '/public/case-events/preview', target: '_blank', style: { display: 'none' } },
      hidden('definition', JSON.stringify(definitionPayload())));
    document.body.appendChild(form); // ۱.۲۷.۸۲ (ADR-005): توکن مخفی حذف شد — احراز با کوکی نشست
    form.submit();
    setTimeout(() => form.remove(), 2000);
  }

  async function save(closeModal) {
    if (v(st.title).length < 2) { toast('عنوان قالب الزامی است', 'error'); return; }
    if (st.fields.length === 0) { toast('حداقل یک آیتم فرم لازم است', 'error'); return; }
    if (st.category === 'checklist') {
      for (const f of st.fields) {
        if (f.type !== 'scale' && f.type !== 'single') {
          toast(`آیتم «${f.label}» نمره‌دار نیست — چک‌لیست فقط آیتم نمره‌ای یا گزینه‌ای نمره‌دار می‌پذیرد`, 'error');
          return;
        }
      }
      if (st.bands?.length && st.bands[st.bands.length - 1].max < totalMax(st.fields, st.subscales)) {
        toast('سقف آخرین باند باید برابر ماکسیمم نمرهٔ کل باشد', 'error');
        return;
      }
    }
    const payload = definitionPayload();
    try {
      if (isEdit) {
        const res = await api.patch(`/api/case-events/types/${type.id}`, payload); /* ۱.۲۲.۰ — بدنهٔ پاسخ سرور برای پچ درجای همان کارت */
        toast('قالب به‌روزرسانی شد', 'success');
        onSaved?.(res?.data);
      } else {
        await api.post('/api/case-events/types', payload);
        toast('قالب ساخته شد', 'success');
        onSaved?.();
      }
      closeModal();
    } catch (err) {
      toastError(err);
    }
  }

  function openSubscaleEditor(initial, onSave) {
    formModal({
      title: initial ? `ویرایش زیرمقیاس: ${initial.name}` : 'زیرمقیاس جدید',
      submitLabel: 'ثبت',
      fields: [
        { name: 'name', label: 'نام زیرمقیاس (مثلاً: هیجانی و اضطرابی)', type: 'text', required: true, span: 2, value: initial?.name ?? '' },
        { name: 'excludeFromTotal', label: 'خارج از نمرهٔ کل باشد (نقطهٔ قوت — مثل رفتار اجتماعی SDQ)', type: 'switch', value: initial?.excludeFromTotal ?? false }
      ],
      onSubmit: async (vals) => {
        const name = v(vals.name);
        if (name.length < 2) throw new Error('نام زیرمقیاس الزامی است');
        let id = initial?.id;
        if (!id) {
          const base = `sub_${Date.now().toString(36)}`;
          id = base.slice(-12);
        }
        onSave({ id, name, excludeFromTotal: Boolean(vals.excludeFromTotal), bands: initial?.bands ?? null });
        return true;
      }
    });
  }

  function openBandsEditor(initial, expectedMax, onSave) {
    let rows = (initial && initial.length > 0)
      ? JSON.parse(JSON.stringify(initial))
      : [{ max: Math.max(1, Math.floor(expectedMax / 2)), label: 'در محدودهٔ مطلوب', color: 'ok', advice: '' },
         { max: Math.max(2, Math.floor(expectedMax * 0.7)), label: 'مرزی — نیاز به توجه', color: 'warn', advice: '' },
         { max: Math.max(3, expectedMax), label: 'قابل توجه — نیاز به ارزیابی تخصصی', color: 'danger', advice: '' }];
    if (rows.length && rows[rows.length - 1].max < expectedMax) rows[rows.length - 1].max = expectedMax;

    let slot = null;
    const { close } = openModal({
      title: 'باندهای تحلیل — از کم به زیاد',
      wide: true,
      body: el('div', {}),
      actions: [
        () => el('button', { class: 'btn btn--primary', onclick: () => submit(close) }, 'ثبت باندها'),
        (closeModal) => el('button', { class: 'btn btn--ghost', onclick: closeModal }, 'انصراف')
      ]
    });
    const _ov = document.querySelectorAll('.modal-overlay');
    slot = _ov[_ov.length - 1]?.querySelector('.modal__body') ?? null;

    function rerender() {
      const list = el('div', { style: { display: 'flex', flexDirection: 'column', gap: 'var(--sp-2)' } });
      rows.forEach((b, i) => {
        const maxInput = el('input', { class: 'input', type: 'number', min: '1', value: b.max, style: { width: '90px' } });
        maxInput.addEventListener('input', () => { b.max = Number(maxInput.value); });
        const labelInput = el('input', { class: 'input', type: 'text', value: b.label, style: { flex: '1', minWidth: '140px' } });
        labelInput.addEventListener('input', () => { b.label = labelInput.value; });
        const colorSelect = el('select', { class: 'input', style: { width: '160px' }, onchange: (e) => { b.color = e.target.value; } },
          ...Object.entries(BAND_COLOR_LABELS).map(([value, label]) => el('option', { value, selected: b.color === value }, label)));
        const adviceInput = el('input', { class: 'input', type: 'text', value: b.advice ?? '', placeholder: 'توصیهٔ خودکار این باند (نمایش در تفسیر نتیجه)', style: { width: '100%', marginTop: 'var(--sp-2)' } });
        adviceInput.addEventListener('input', () => { b.advice = adviceInput.value; });
        list.appendChild(el('div', { style: { background: 'var(--surface-2)', borderRadius: 'var(--radius-sm)', padding: 'var(--sp-3)' } },
          el('div', { style: { display: 'flex', gap: 'var(--sp-2)', flexWrap: 'wrap', alignItems: 'center' } },
            el('span', { class: 'cell-sub' }, i === 0 ? 'نمره تا' : 'تا'),
            maxInput,
            labelInput,
            colorSelect,
            el('button', { class: 'btn btn--ghost btn--icon', title: 'حذف باند', 'aria-label': 'حذف باند', onclick: () => { rows.splice(i, 1); rerender(); } }, icon('x', 14))
          ),
          adviceInput
        ));
      });
      slot.replaceChildren(
        el('p', { class: 'cell-sub', style: { margin: '0 0 var(--sp-2)' } },
          `باندها صعودی‌اند؛ سقف آخرین باند باید برابر ماکسیمم (${fa(expectedMax)}) باشد. رنگ هر باند و توصیهٔ آن در تفسیر خودکار نتیجه می‌آید.`),
        list,
        rows.length < 5
          ? el('button', { class: 'btn btn--soft btn--sm', style: { marginTop: 'var(--sp-2)' }, onclick: () => { rows.push({ max: expectedMax, label: 'باند جدید', color: 'warn', advice: '' }); rerender(); } }, icon('plus', 14), 'باند جدید') /* S3-19 */
          : null
      );
    }
    rerender();

    function submit(closeModal) {
      if (rows.length === 0) { toast('حداقل یک باند لازم است', 'error'); return; }
      const cleaned = rows.map((b) => ({ max: Number(b.max), label: v(b.label), color: b.color ?? null, advice: v(b.advice) || null }));
      for (const b of cleaned) {
        if (!Number.isFinite(b.max) || b.max < 1) { toast('سقف هر باند باید عدد مثبت باشد', 'error'); return; }
        if (!b.label) { toast('عنوان هر باند الزامی است', 'error'); return; }
      }
      for (let i = 1; i < cleaned.length; i++) {
        if (cleaned[i].max <= cleaned[i - 1].max) { toast('سقف باندها باید صعودی باشد', 'error'); return; }
      }
      if (expectedMax > 0 && cleaned[cleaned.length - 1].max < expectedMax) {
        toast(`سقف آخرین باند باید برابر ماکسیمم (${fa(expectedMax)}) باشد`, 'error');
        return;
      }
      onSave(cleaned);
      closeModal();
    }
  }

  function openFieldEditor(initial, onSave) {
    const f = initial
      ? JSON.parse(JSON.stringify(initial))
      : { key: `f${Date.now().toString(36)}${Math.floor(Math.random() * 1000).toString(36)}`, label: '', type: st.category === 'checklist' ? 'scale' : 'text', required: false };
    if (st.category === 'checklist' && f.type === 'single' && !f.scoredOptions) {
      f.scoredOptions = [{ label: '', score: 0 }, { label: '', score: 1 }];
    }

    let slot = null;
    const { close } = openModal({
      title: initial ? `ویرایش آیتم: ${initial.label}` : 'آیتم جدید',
      wide: true,
      body: el('div', {}),
      actions: [
        () => el('button', { class: 'btn btn--primary', onclick: () => submit(close) }, 'ثبت آیتم'),
        (closeModal) => el('button', { class: 'btn btn--ghost', onclick: closeModal }, 'انصراف')
      ]
    });
    const _ov = document.querySelectorAll('.modal-overlay');
    slot = _ov[_ov.length - 1]?.querySelector('.modal__body') ?? null;

    function rerender() {
      const labelInput = el('input', { class: 'input', type: 'text', value: f.label, placeholder: 'متن آیتم/پرسش', style: { width: '100%' } });
      labelInput.addEventListener('input', () => { f.label = labelInput.value; });

      const typeOptions = Object.entries(FIELD_TYPE_LABELS)
        .filter(([value]) => st.category === 'checklist' ? ['scale', 'single'].includes(value) : value !== 'single')
        .map(([value, label]) => el('option', { value, selected: f.type === value }, label));
      const typeSelect = el('select', { class: 'input', style: { width: '100%' }, onchange: (e) => {
        const prev = f.type;
        f.type = e.target.value;
        if (f.type === 'single' && !f.scoredOptions) f.scoredOptions = [{ label: '', score: 0 }, { label: '', score: 1 }];
        if (f.type !== 'single') delete f.scoredOptions;
        if (f.type !== 'scale') delete f.reverse;
        if (f.type !== 'scale' && f.type !== 'single') { delete f.critical; delete f.criticalMin; }
        if (prev !== f.type) rerender();
      } }, ...typeOptions);

      const requiredCheck = el('input', { type: 'checkbox', checked: Boolean(f.required), onchange: (e) => { f.required = e.target.checked; } });

      const head = el('div', { style: { display: 'grid', gridTemplateColumns: '2fr 1fr auto', gap: 'var(--sp-3)', alignItems: 'end' } },
        fieldWrap('متن آیتم', labelInput),
        fieldWrap('نوع آیتم', typeSelect),
        fieldWrap('الزامی', requiredCheck)
      );
      const parts = [head];

      if (f.type === 'scale') {
        const maxInput = el('input', { class: 'input', type: 'number', min: '1', max: String(SCALE_MAX_LIMIT), value: f.scaleMax ?? 3, style: { width: '110px' } });
        maxInput.addEventListener('input', () => { f.scaleMax = Number(maxInput.value); });
        const reverseCheck = el('input', { type: 'checkbox', checked: Boolean(f.reverse), onchange: (e) => { f.reverse = e.target.checked; rerender(); } });
        parts.push(el('div', { style: { display: 'grid', gridTemplateColumns: 'auto 1fr', gap: 'var(--sp-3)', alignItems: 'end' } },
          fieldWrap('سقف نمره (۰ تا سقف)', maxInput, 'پاسخ عددی از ۰ تا سقف — برچسب هرگز/گاهی/اغلب/همیشه برای سقف ۳'),
          fieldWrap('آیتم معکوس (جملهٔ مثبت — نمره برعکس محاسبه می‌شود)', reverseCheck)
        ));
      }

      if (f.type === 'single') {
        const optsList = el('div', { style: { display: 'flex', flexDirection: 'column', gap: 'var(--sp-2)', margin: 'var(--sp-2) 0' } });
        (f.scoredOptions ?? []).forEach((o, i) => {
          const labelIn = el('input', { class: 'input', type: 'text', value: o.label, placeholder: `برچسب گزینهٔ ${fa(i + 1)}`, style: { flex: '1', minWidth: '160px' } });
          labelIn.addEventListener('input', () => { o.label = labelIn.value; });
          const scoreIn = el('input', { class: 'input', type: 'number', min: '0', max: String(SCALE_MAX_LIMIT), value: o.score, style: { width: '90px' } });
          scoreIn.addEventListener('input', () => { o.score = Number(scoreIn.value); });
          optsList.appendChild(el('div', { style: { display: 'flex', gap: 'var(--sp-2)', alignItems: 'center', flexWrap: 'wrap', background: 'var(--surface-2)', borderRadius: 'var(--radius-sm)', padding: 'var(--sp-2) var(--sp-3)' } },
            el('span', { class: 'cell-sub', style: { minWidth: '18px' } }, `${fa(i + 1)}.`),
            labelIn,
            fieldWrap('نمره', scoreIn),
            el('button', { class: 'btn btn--ghost btn--icon', title: 'حذف گزینه', 'aria-label': 'حذف گزینه', onclick: () => { f.scoredOptions.splice(i, 1); rerender(); } }, icon('x', 14))
          ));
        });
        parts.push(el('div', {},
          el('div', { style: { fontWeight: '600', fontSize: 'var(--fs-xs)', margin: 'var(--sp-2) 0 var(--sp-1)' } },
            `گزینه‌های نمره‌دار — نمرهٔ هر گزینه فقط برای جمع‌بندی بالینی است و به گیرنده نمایش داده نمی‌شود`),
          optsList,
          (f.scoredOptions?.length ?? 0) < FIELD_OPTIONS_MAX
            ? el('button', { class: 'btn btn--soft btn--sm', onclick: () => { f.scoredOptions.push({ label: '', score: (f.scoredOptions.length * 1) }); rerender(); } }, icon('plus', 14), 'گزینهٔ جدید')
            : null
        ));
      }

      if (f.type === 'select') {
        const optionsInput = el('input', { class: 'input', type: 'text', value: (f.options ?? []).join('، '), placeholder: 'گزینه‌ها را با ویرگول جدا کنید', style: { width: '100%' } });
        optionsInput.addEventListener('input', () => {
          f.options = optionsInput.value.split(/[,،]/).map((s) => s.trim()).filter(Boolean);
        });
        parts.push(fieldWrap('گزینه‌ها (بدون نمره — برای نمره‌دهی از «گزینه‌ای نمره‌دار» استفاده کنید)', optionsInput));
      }

      if (f.type === 'scale' || f.type === 'single') {
        const criticalCheck = el('input', { type: 'checkbox', checked: Boolean(f.critical), onchange: (e) => { f.critical = e.target.checked; rerender(); } });
        const critRow = [fieldWrap('آیتم بحرانی (خط قرمز بالینی — مستقل از جمع کل پرچم می‌زند)', criticalCheck)];
        if (f.critical) {
          const critMinInput = el('input', { class: 'input', type: 'number', min: '0', max: String(SCALE_MAX_LIMIT), value: f.criticalMin ?? itemMax(f), style: { width: '110px' } });
          critMinInput.addEventListener('input', () => { f.criticalMin = Number(critMinInput.value); });
          critRow.push(fieldWrap('آستانهٔ پرچم (نمرهٔ مؤثر ≥ این آستانه)', critMinInput));
        }
        parts.push(el('div', { style: { display: 'grid', gridTemplateColumns: f.critical ? '1fr auto' : '1fr', gap: 'var(--sp-3)', alignItems: 'end' } }, ...critRow));
      }

      if (st.category === 'checklist' && (st.subscales ?? []).length > 0) {
        const subSelect = el('select', { class: 'input', style: { width: '100%' }, onchange: (e) => { f.subscaleId = e.target.value || null; } },
          el('option', { value: '', selected: !f.subscaleId }, 'بدون زیرمقیاس'),
          ...(st.subscales ?? []).map((s) => el('option', { value: s.id, selected: f.subscaleId === s.id }, s.name)));
        parts.push(fieldWrap('زیرمقیاس (نمرهٔ این آیتم در نمرهٔ همان زیرمقیاس جمع می‌شود)', subSelect));
      }

      slot.replaceChildren(el('div', { style: { display: 'flex', flexDirection: 'column', gap: 'var(--sp-3)' } }, ...parts));
    }
    rerender();

    function submit(closeModal) {
      if (!v(f.label)) { toast('متن آیتم الزامی است', 'error'); return; }
      if (f.type === 'select' && (f.options ?? []).length < 2) { toast('فیلد گزینه‌ای حداقل به دو گزینه نیاز دارد', 'error'); return; }
      if (f.type === 'single') {
        const opts = (f.scoredOptions ?? []).filter((o) => v(o.label));
        if (opts.length < 2) { toast('آیتم گزینه‌ای نمره‌دار حداقل به دو گزینه نیاز دارد', 'error'); return; }
        f.scoredOptions = opts.map((o) => ({ label: v(o.label), score: Number(o.score) || 0 }));
      }
      if (f.type === 'scale') {
        const max = f.scaleMax === undefined || f.scaleMax === null ? 3 : Number(f.scaleMax);
        if (!Number.isFinite(max) || max < 1 || max > SCALE_MAX_LIMIT) { toast('سقف نمره باید عددی بین ۱ تا ۱۰ باشد', 'error'); return; }
        f.scaleMax = max;
      }
      if (f.critical && f.reverse) { toast('آیتم نمی‌تواند هم‌زمان معکوس و بحرانی باشد', 'error'); return; }
      if (!f.critical) delete f.criticalMin;
      onSave(f);
      closeModal();
    }
  }
}
