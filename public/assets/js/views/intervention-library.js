// «کتابخانهٔ مداخلات» — مرجع خواندنی هر هدف کاتالوگ؛ همهٔ مدخل‌ها یک‌جا منتشرشده و برای همهٔ همکاران بازند
// (گردش تدوین/داوری/انتشار از رابط کاربری حذف شد — انتشار داده با مایگریشن 0134 و ایمپورت library-drafts انجام می‌شود).
// ریدر مشترک renderEntryReader هم صفحهٔ مدخل #/library/:key را می‌سازد هم مودال جزئیات/مودال بالینی — یک منبع، دو مصرف‌کننده.
// P2 لندینگ دسته‌بندی‌محور: پیش‌فرض #/library شش کارت دسته (LIBRARY_CATEGORIES) + «کارت‌های آمادهٔ مرتبط» بانک تمرین؛
// نمای دسته #/library?cat=<key> با سطرهای خواندنی همان دسته؛ صندوق بازخورد میدان و پنل نسخه‌ها از ریدر در دسترس‌اند.
import { api, session, qs } from '../api.js';
import {
  el,
  icon,
  toast,
  toastError,
  confirmModal,
  openModal,
  openModalAsync,
  emptyState,
  skeletonState,
  errorState,
  loadingState
} from '../ui.js';
import { fa, formatJalaliNumeric } from '../format.js';

// ─── منطق خالص (مستقل از DOM — آزمون src/__tests__/front-intervention-library-logic.test.ts) ───

// شش کلید قالب صفحهٔ مرجع — هم‌نام LIBRARY_SECTION_KEYS سمت سرور
export const SECTION_KEYS = ['what', 'when', 'assess', 'how', 'progress', 'family'];
export const SECTION_LABELS = {
  what: 'این مداخله چیست؟',
  when: 'کِی سراغش می‌رویم؟',
  assess: 'وضعیت الان را چه‌طور ببینیم؟',
  how: 'چه‌طور کار کنیم؟',
  progress: 'چه‌طور بفهمیم بهتر شده؟',
  family: 'خانه و کلاس چه‌کار کنند؟'
};

export const FEEDBACK_KIND_LABELS = { helpful: 'مفید بود', problem: 'گزارش مشکل', suggestion: 'پیشنهاد' };
const FEEDBACK_KIND_ICONS = { helpful: 'heart', problem: 'alert', suggestion: 'sparkles' };

/** ایندکس بعدیِ رادیوگروه برای کلیدهای جهت — معنای RTL هم‌پایهٔ tablist در ui.js (چپ = بعدی).
 * ArrowLeft/ArrowRight با جهت چیدمان، Home/End به ابتدا/انتها؛ کلید بی‌اثر → -1؛ ورودی نامعتبر → کلمپ به ۰.
 * خروجی همیشه ۰..count-1 یا -1 — خالص و مستقل از DOM (آزمون front-intervention-library-logic). */
export function nextRadioIndex(count, current, key, rtl = true) {
  if (!Number.isInteger(count) || count <= 0) return -1;
  const cur = Number.isInteger(current) && current >= 0 && current < count ? current : 0;
  const forward = rtl ? 'ArrowLeft' : 'ArrowRight';
  const back = rtl ? 'ArrowRight' : 'ArrowLeft';
  if (key === forward) return (cur + 1) % count;
  if (key === back) return (cur - 1 + count) % count;
  if (key === 'Home') return 0;
  if (key === 'End') return count - 1;
  return -1;
}

/** پارس هش کتابخانه — خالص و مستقل از DOM (آزمون front-intervention-library-logic).
 * '#/library' یا '#/library?k=v' → { listQuery } (فهرست؛ query با decode امن)؛
 * '#/library/<key>' → { key } (کلید پایدار مدخل؛ query پس از کلید نادیده گرفته می‌شود)؛
 * هر چیز دیگر → null: نمای دیگر، '#/library/' (کلید خالی)، '#/library/a/b' (عمق اضافه)،
 * رشتهٔ تهی/null. هم‌قرارداد parseHash روتر: '#/' اختیاری است؛ '%'-ناقص خطا نمی‌پاشد. */
export function parseLibraryHash(hash) {
  const raw = String(hash ?? '').replace(/^#\/?/, '');
  if (!raw.startsWith('library')) return null;
  const rest = raw.slice('library'.length);
  if (rest === '' || rest.startsWith('?')) {
    return { listQuery: parseHashQuery(rest.startsWith('?') ? rest.slice(1) : '') };
  }
  if (!rest.startsWith('/')) return null; // مثل libraryfoo — نما یا مسیر دیگری است
  const pathPart = rest.slice(1).split('?')[0];
  if (!pathPart || pathPart.includes('/')) return null; // کلید خالی یا عمقِ بیشتر از یک سگمنت
  return { key: safeDecode(pathPart) };
}

function safeDecode(v) {
  try { return decodeURIComponent(v); } catch { return v; } // '%'-ناقص: مقدار خام — خطای URIError ندارد
}

function parseHashQuery(queryPart) {
  const query = {};
  if (!queryPart) return query;
  for (const pair of queryPart.split('&')) {
    const [k, v = ''] = pair.split('=');
    if (k) query[safeDecode(k)] = safeDecode(v);
  }
  return query;
}

/** برچسب سادهٔ نسخه — «نسخهٔ n» با ارقام فارسی (همهٔ مدخل‌ها منتشرشده‌اند)؛ ورودی غایب → رشتهٔ تهی */
export function versionLabel(entry) {
  if (!entry) return '';
  return `نسخهٔ ${fa(entry.publishedVersion ?? entry.version ?? 1)}`;
}

/** بج کهنگی شش‌ماههٔ «پشتوانهٔ علمی» — هم‌قرارداد با LIBRARY_STALE_AFTER_DAYS = ۱۸۰ روز سمت سرور.
 * stale پاسخ سرور حکم دارد؛ غایب بودنش از ageDays > staleAfterDays نتیجه می‌شود (پیشنهادگر).
 * خروجی { label, cls } فقط با کلاس‌های بج موجود و ارقام فارسی — مصرف در پنل پشتوانه و جعبهٔ پیشنهاد مسیر. */
export function freshnessBadgeOf(meta = {}) {
  const { stale = null, ageDays = null, staleAfterDays = 180 } = meta ?? {};
  const limitRaw = Number(staleAfterDays);
  const limit = Number.isFinite(limitRaw) && limitRaw > 0 ? Math.round(limitRaw) : 180;
  const age = Number(ageDays); // حواس: Number(null/'') = ۰ — نبودِ سن باید قبل از تبدیل گارد شود
  const hasAge = ageDays != null && String(ageDays).trim() !== '' && Number.isFinite(age) && age >= 0;
  const isStale = stale === true || (hasAge && age > limit);
  if (isStale) return { label: `کهنه — بیش از ${fa(limit)} روز از انتشار`, cls: 'badge--warning' };
  return { label: hasAge ? `به‌روز — ${fa(Math.round(age))} روز از انتشار` : 'به‌روز', cls: 'badge--success' };
}

/* ─── P2 لندینگ دسته‌بندی‌محور — منطق خالص (آزمون front-intervention-library-logic) ─── */

/** شش دستهٔ لندینگ — پوشش کامل ۲۲ هدف کاتالوگ بدون تکرار؛ انحراف ثبت‌شده: «autism» که در طرح نیامده بود
 * به rehab رفت — هم‌راستا با خانوادهٔ «رشد و حرکت» بانک کارت (fam_development) — تا دستهٔ هفتم ساخته نشود. */
export const LIBRARY_CATEGORIES = [
  { key: 'reading', title: 'خواندن و زبان', icon: 'book', desc: 'واج‌شناسی، رمزگشایی ساخت‌مند، روانی خواندن و درک مطلب', targets: ['dyslexia', 'speech_language'] },
  { key: 'writing', title: 'نوشتن و آیین‌نگارش', icon: 'edit', desc: 'آمادگی حرکتی و خوانایی خط، املای واژه و نوشتن جمله و متن', targets: ['dysgraphia'] },
  { key: 'math', title: 'ریاضی و حس عدد', icon: 'calculator', desc: 'حس عدد، حقایق پایهٔ حساب، محاسبهٔ ملموس و مسئلهٔ کلامی', targets: ['dyscalculia'] },
  { key: 'ef', title: 'توجه، حافظه و کارکرد اجرایی', icon: 'brain', desc: 'توجه پایدار و انتخابی، حافظهٔ کاری، مهار تکانه و برنامه‌ریزی', targets: ['adhd', 'working_memory'] },
  { key: 'heart', title: 'رفتار، هیجان و انگیزه', icon: 'heart', desc: 'اضطراب و آرام‌سازی، انگیزه و خودباوری، عادت مطالعه و سازگاری با تغییر', targets: ['anxiety', 'test_anxiety', 'odd', 'demotivation', 'study_habits', 'transition', 'family_stress', 'opportunity_gap', 'slow_learner', 'single_subject'] },
  { key: 'rehab', title: 'توانبخشی و خانواده', icon: 'activity', desc: 'توانبخشی شناختی و حرکتی، مهارت خودیاری، هماهنگی حرکتی، طیف اتیسم و توانمندسازی خانواده', targets: ['rehab_cognitive', 'rehab_motor', 'rehab_adl', 'motor_coordination', 'rehab_family', 'autism'] }
];

const CATEGORY_BY_KEY = new Map(LIBRARY_CATEGORIES.map((c) => [c.key, c]));
const CATEGORY_OF_TARGET = new Map(LIBRARY_CATEGORIES.flatMap((c) => c.targets.map((t) => [t, c.key])));

/** فیلتر کارت‌های آمادهٔ مرتبط هر دسته روی GET /api/exercises — focus از درخت هدف focus.ts (سرور به زیرشاخه‌ها
 * گسترش می‌دهد)، disorder از خانواده‌های ثابت DISORDER_FAMILIES (fam_*). rehab در درخت هدف مهارت ندارد →
 * fam_development («رشد و حرکت»). focus/disorder با هم AND می‌شوند — هر دسته فقط یکی می‌فرستد. */
export const CATEGORY_EXERCISE_FILTER = {
  reading: { focus: ['lang_phonology', 'lang_ran', 'lang_comprehension', 'fluency_auto', 'reading_decode', 'reading_multisyllable', 'perception_auditory'] },
  writing: { focus: ['perception_visomotor', 'spatial_relations', 'lang_expression', 'ef_org_thoughts', 'spelling', 'written_expr', 'handwriting_tidy'] },
  math: { focus: ['proc_successive', 'proc_simultaneous', 'reason_problem', 'memory_sequence', 'number_sense', 'calc_facts', 'word_problems'] },
  ef: { focus: ['attention', 'exec', 'memory_working', 'memory_sequence', 'speed_processing'] },
  heart: { focus: ['heart', 'study', 'ef_emotion'] },
  rehab: { disorder: 'fam_development' }
};

/** کلید دستهٔ هدف/مدخل — رشتهٔ کلید، رکورد هدف (key) یا مدخل (targetKey اولویت دارد؛ «key» کلید خودِ مدخل است)؛ ناشناخته → null */
export function categoryOf(target) {
  const key = typeof target === 'string' ? target.trim() : String(target?.targetKey ?? target?.target_key ?? target?.key ?? '').trim();
  return CATEGORY_OF_TARGET.get(key) ?? null;
}

/** شمار کل مدخل‌های هر دسته از fetch صفحه‌ای — { [catKey]: n }؛ همهٔ مدخل‌ها منتشرشده و برای همهٔ همکاران بازند
 * (برچسب کارت لندینگ: «مدخل فعال»)؛ هدف خارج از کاتالوگ شمرده نمی‌شود. */
export function categoryCounts(rows) {
  const out = {};
  for (const c of LIBRARY_CATEGORIES) out[c.key] = 0;
  for (const e of Array.isArray(rows) ? rows : []) {
    const cat = categoryOf(e && typeof e === 'object' ? e : null);
    if (cat) out[cat] += 1;
  }
  return out;
}

/** نما از hash query با اعتبارسنجی نرم — فقط دو چهره: cat معتبر → 'cat'؛ هر چیز دیگر
 * (tab=workshop/status/q/target_key — دیپ‌لینک‌های قدیمی) بی‌صدا به 'landing' می‌رود. */
export function libraryTabOf(query) {
  const q = query && typeof query === 'object' ? query : {};
  const cat = String(q.cat ?? '').trim().toLowerCase();
  if (cat && CATEGORY_BY_KEY.has(cat)) return 'cat';
  return 'landing';
}

/** سطرهای خواندنی نمای دسته — همهٔ مدخل‌ها (یک‌جا منتشرشده و باز)، تازه‌تر اول (publishedAt/updatedAt/createdAt)؛
 * سطر: { key, title, targetLabel, version, referencesCount, badge } — بج از freshnessBadgeOf؛ سن از
 * ageDays پرووانانس اگر همراه باشد، وگرنه از publishedAt نسبت به now (پیش‌فرض Date.now()). */
export function readingRoomRows(entries, now = Date.now()) {
  const list = Array.isArray(entries) ? entries : [];
  const tsOf = (e) => ['publishedAt', 'updatedAt', 'createdAt'].map((k) => (typeof e[k] === 'string' ? Date.parse(e[k]) : NaN)).find(Number.isFinite) ?? 0;
  return list
    .filter((e) => Boolean(e) && typeof e === 'object')
    .sort((a, b) => tsOf(b) - tsOf(a))
    .map((e) => {
      const pub = Number.isFinite(Date.parse(e.publishedAt)) ? Date.parse(e.publishedAt) : null;
      const ageDays = e.ageDays != null ? Number(e.ageDays) : pub != null ? Math.max(0, Math.floor((now - pub) / 86400000)) : null;
      return {
        key: String(e.key ?? ''), title: String(e.title ?? ''), targetLabel: String(e.targetTitle ?? e.targetKey ?? '—'),
        version: versionLabel(e), referencesCount: Array.isArray(e.references) ? e.references.length : 0,
        badge: freshnessBadgeOf({ stale: typeof e.stale === 'boolean' ? e.stale : null, ageDays })
      };
    });
}

function sectionBlocks(sections) {
  const sec = sections && typeof sections === 'object' ? sections : {};
  return SECTION_KEYS.map((k) => el('div', { class: 'field span-2' },
    el('div', { class: 'field__label' }, SECTION_LABELS[k]),
    typeof sec[k] === 'string' && sec[k].trim()
      ? el('p', { style: { margin: '0', whiteSpace: 'pre-wrap' } }, sec[k])
      : el('span', { class: 'cell-sub' }, 'پر نشده')));
}

function refsBlock(refs) {
  const list = Array.isArray(refs) ? refs : [];
  return el('div', { class: 'field span-2' },
    el('div', { class: 'field__label' }, 'ارجاع‌های علمی'),
    list.length
      ? el('ol', { style: { margin: '0', paddingInlineStart: 'var(--sp-4)' } }, ...list.map((r) => el('li', {}, r)))
      : el('span', { class: 'cell-sub' }, 'بدون ارجاع ثبت‌شده'));
}

function skillsBlock(keys) {
  const list = Array.isArray(keys) ? keys : [];
  return el('div', { class: 'field span-2' },
    el('div', { class: 'field__label' }, 'مهارت‌های پیوسته'),
    list.length
      ? el('div', { class: 'exb-grades' }, ...list.map((k) => el('span', { class: 'badge badge--neutral' }, icon('target', 12), k)))
      : el('span', { class: 'cell-sub' }, 'بدون پیوند مهارت'));
}

/* پشتوانهٔ علمی در نقطهٔ استفاده — بلوک details تنبل: fetch فقط روی باز کردن (الگوی toggle پنل پراپ).
   بازشدن معمولی مودال جزئیات هیچ fetch اضافه نمی‌زند. */
function provenanceBlockOf(entry) {
  const listBox = el('div', { class: 'rehab-fx-guide__body' });
  const details = el('details', { class: 'science-guide' },
    el('summary', {}, icon('compass', 13), 'پشتوانهٔ علمی'),
    listBox);
  let loaded = false;
  details.addEventListener('toggle', () => { if (details.open && !loaded) load(); });
  async function load() {
    loaded = true;
    listBox.replaceChildren(loadingState('در حال دریافت پشتوانه…'));
    // نام ناشر از فهرست همکاران — الگوی exercise-pick: در دسترس نبودن، سطر نام بی‌صدا می‌افتد
    let staffNames = new Map();
    try {
      const [provRes, names] = await Promise.all([
        api.get(`/api/library/entries/${entry.id}/provenance`),
        api.get('/api/staff')
          .then((r) => {
            const items = Array.isArray(r.data) ? r.data : r.data?.items ?? [];
            return new Map(items.map((s) => [s.id, s.fullName]));
          })
          .catch(() => new Map())
      ]);
      const prov = provRes?.data ?? null;
      staffNames = names;
      if (!details.isConnected) return; // نتیجه حتی با بستنِ زودهنگام رندر می‌ماند — باز کردن دوباره خالی نیست
      if (!prov || !prov.publishedAt) {
        listBox.replaceChildren(el('div', { class: 'cell-sub' }, 'پشتوانه‌ای برای نمایش نیست'));
        return;
      }
      const fresh = freshnessBadgeOf(prov);
      const refs = Array.isArray(prov.references) ? prov.references : [];
      const nameOf = (id) => (id ? staffNames.get(id) ?? null : null);
      const whoLine = nameOf(prov.publishedBy) ? `ناشر: ${nameOf(prov.publishedBy)}` : null;
      listBox.replaceChildren(
        el('div', { class: 'exb-grades', style: { marginBottom: 'var(--sp-2)' } },
          el('span', { class: 'badge badge--neutral' }, `${fa(refs.length)} ارجاع`),
          el('span', { class: `badge ${fresh.cls}` }, fresh.label),
          el('span', { class: 'badge badge--neutral' }, `نسخهٔ ${fa(prov.version ?? 1)}`)),
        refs.length
          ? el('ol', { style: { margin: '0', paddingInlineStart: 'var(--sp-4)' } }, ...refs.map((r) => el('li', { class: 'cell-sub' }, r)))
          : el('div', { class: 'cell-sub' }, 'بدون ارجاع ثبت‌شده در نسخهٔ منتشرشده'),
        el('div', { class: 'cell-sub' },
          `منتشرشده در ${formatJalaliNumeric(String(prov.publishedAt).slice(0, 10))}${whoLine ? ` — ${whoLine}` : ''}`));
    } catch (err) {
      if (!details.isConnected) return;
      listBox.replaceChildren(el('div', { class: 'cell-sub', style: { display: 'flex', gap: 'var(--sp-2)', alignItems: 'center', flexWrap: 'wrap' } },
        `دریافت پشتوانه ناموفق بود — ${err?.message ?? ''}`,
        el('button', { class: 'btn btn--ghost btn--sm', type: 'button', onclick: () => load() }, icon('refresh', 12), 'تلاش دوباره')));
    }
  }
  return details;
}

function canUse() {
  return Boolean(session.user && ['manager', 'therapist'].includes(session.user.role));
}

/* مودال بازخورد میدان — export سطح فایل: علاوه بر این نما، پنل جلسات پرونده (clinical-insights.js)
   با import داینامیک lazy همین را باز می‌کند تا بازخوردِ «جلسهٔ انجام‌شده» روی کارت مرجع کتابخانه بسته شود.
   entry = رکورد کامل مدخل (EntryRecord) — ثبت با POST /api/library/entries/:id/feedback (کد موجود). */
export function openLibraryFeedbackModal(entry) {
  let kind = 'helpful';
  // رادیوگروه با roving tabindex — فلش‌ها با معنای RTL انتخاب + فوکوس را جابه‌جا می‌کنند (nextRadioIndex)
  const KIND_KEYS = Object.keys(FEEDBACK_KIND_LABELS);
  const kindBtns = [];
  const selectKind = (idx) => {
    kind = KIND_KEYS[idx] ?? kind;
    kindBtns.forEach((c, i) => {
      const on = i === idx;
      c.classList.toggle('is-active', on);
      c.setAttribute('aria-checked', String(on));
      c.tabIndex = on ? 0 : -1;
    });
  };
  const kindChips = el('div', { class: 'exb-grades', role: 'radiogroup', 'aria-label': 'نوع بازخورد' },
    ...KIND_KEYS.map((k, i) => {
      const btn = el('button', {
        type: 'button',
        class: `chip${k === kind ? ' is-active' : ''}`,
        role: 'radio',
        'aria-checked': String(k === kind),
        tabindex: k === kind ? '0' : '-1',
        style: { cursor: 'pointer' },
        onclick: () => selectKind(i)
      }, icon(FEEDBACK_KIND_ICONS[k] ?? 'note', 13), FEEDBACK_KIND_LABELS[k]);
      kindBtns.push(btn);
      return btn;
    }));
  kindChips.addEventListener('keydown', (e) => {
    const current = kindBtns.findIndex((b) => b.classList.contains('is-active'));
    const idx = nextRadioIndex(kindBtns.length, current, e.key, true);
    if (idx < 0) return;
    e.preventDefault();
    selectKind(idx);
    kindBtns[idx].focus();
  });
  const bodyTa = el('textarea', { class: 'textarea', rows: 4, maxlength: 2000, placeholder: 'در اجرای واقعی چه گذشت؟ چه چیزی کار کرد و چه چیزی نه؟ (حداقل ۳ نویسه)', 'aria-label': 'متن بازخورد' });
  let closeModal = null;
  const saveBtn = el('button', { class: 'btn btn--primary', type: 'button', onclick: onSave }, 'ثبت بازخورد');
  async function onSave() {
    if (saveBtn.disabled) return;
    const text = bodyTa.value.trim();
    if (text.length < 3) { toast('متن بازخورد حداقل ۳ نویسه است', 'warning'); bodyTa.focus(); return; }
    saveBtn.disabled = true;
    try {
      await api.post(`/api/library/entries/${entry.id}/feedback`, { kind, body: text });
      toast('بازخورد ثبت شد — گزارش میدانی شما در صندوق بازخورد می‌آید', 'success');
      closeModal?.();
    } catch (err) { toastError(err); } finally { saveBtn.disabled = false; }
  }
  openModal({
    title: `بازخورد میدانی — ${entry.title}`,
    body: el('div', { class: 'form-grid' },
      el('div', { class: 'field span-2' }, el('label', { class: 'field__label' }, 'نوع بازخورد'), kindChips),
      el('div', { class: 'field span-2' }, el('label', { class: 'field__label' }, 'متن بازخورد', el('span', { class: 'req' }, ' *')), bodyTa,
        el('div', { class: 'cell-sub', style: { marginTop: 'var(--sp-1)' } }, `بازخورد به ${versionLabel(entry)} این مدخل گره می‌خورد`))),
    actions: [
      (c) => el('button', { class: 'btn btn--ghost', type: 'button', onclick: c }, 'انصراف'),
      (c) => { closeModal = c; return saveBtn; }
    ]
  });
}

/* صندوق بازخورد — فیلتر open/resolved؛ «بستن» فقط مدیر (۴۰۳ بقیه با toastError از سرور) */
function openFeedbackInbox() {
  const isManager = session.user?.role === 'manager';
  const listWrap = el('div', { style: { display: 'flex', flexDirection: 'column', gap: 'var(--sp-2)' } });
  const statusSel = el('select', { class: 'select', 'aria-label': 'فیلتر وضعیت بازخورد' },
    el('option', { value: 'open' }, 'باز'),
    el('option', { value: 'resolved' }, 'بسته‌شده'));
  statusSel.addEventListener('change', load);

  async function resolveFeedback(fb) {
    const ok = await confirmModal({
      title: 'بستن بازخورد',
      message: `بازخورد «${FEEDBACK_KIND_LABELS[fb.kind] ?? fb.kind}» روی «${fb.entryTitle || 'مدخل'}» بسته می‌شود و به فهرست بسته‌شده‌ها می‌رود.`,
      confirmLabel: 'بستن بازخورد'
    });
    if (!ok) return;
    try {
      await api.post(`/api/library/feedback/${fb.id}/resolve`, {});
      toast('بازخورد بسته شد', 'success');
      load();
    } catch (err) { toastError(err); }
  }

  function fbRow(fb) {
    return el('div', { class: 'card', style: { padding: 'var(--sp-3)', display: 'flex', flexDirection: 'column', gap: 'var(--sp-2)' } },
      el('div', { class: 'exb-grades' },
        el('span', { class: `badge badge--${fb.kind === 'problem' ? 'warning' : fb.kind === 'helpful' ? 'success' : 'info'}` },
          icon(FEEDBACK_KIND_ICONS[fb.kind] ?? 'note', 12), FEEDBACK_KIND_LABELS[fb.kind] ?? fb.kind),
        el('b', {}, fb.entryTitle || '—'),
        fb.version ? el('span', { class: 'badge badge--neutral' }, `v${fa(fb.version)}`) : null,
        fb.status === 'resolved'
          ? el('span', { class: 'badge badge--success' }, 'بسته‌شده')
          : el('span', { class: 'badge badge--warning' }, 'باز')),
      el('p', { style: { margin: '0', whiteSpace: 'pre-wrap' } }, fb.body),
      fb.resolution ? el('div', { class: 'cell-sub' }, `پاسخ مدیر: ${fb.resolution}`) : null,
      el('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 'var(--sp-2)' } },
        el('span', { class: 'cell-sub' }, formatJalaliNumeric((fb.createdAt ?? '').slice(0, 10))),
        isManager && fb.status === 'open'
          ? el('button', { class: 'btn btn--soft btn--sm', onclick: () => resolveFeedback(fb) }, icon('check', 13), 'بستن')
          : null));
  }

  async function load() {
    listWrap.replaceChildren(loadingState('در حال دریافت بازخوردها…'));
    try {
      const res = await api.get(`/api/library/feedback${qs({ status: statusSel.value, limit: 100 })}`);
      const fbs = res.data ?? [];
      if (!listWrap.isConnected) return;
      listWrap.replaceChildren(...(fbs.length
        ? fbs.map(fbRow)
        : [el('div', { class: 'cell-sub', style: { padding: 'var(--sp-3)' } },
            statusSel.value === 'open' ? 'بازخورد بازی ثبت نشده است' : 'بازخورد بسته‌شده‌ای نیست')]));
    } catch (err) {
      if (listWrap.isConnected) listWrap.replaceChildren(errorState(err, load));
    }
  }

  openModal({
    title: 'صندوق بازخورد میدان',
    wide: true,
    body: el('div', { style: { display: 'flex', flexDirection: 'column', gap: 'var(--sp-3)' } },
      el('div', { class: 'exb-filters' }, statusSel,
        el('span', { class: 'cell-sub' },
          isManager ? 'بستن بازخورد فقط برای مدیر مجاز است' : 'بستن بازخورد فقط توسط مدیر مرکز ممکن است — از مدیر بخواهید')),
      listWrap),
    actions: [(c) => el('button', { class: 'btn btn--ghost', type: 'button', onclick: c }, 'بستن')]
  });
  load();
}

async function openVersionsModal(entry) {
  openModalAsync({
    title: `نسخه‌های «${entry.title}»`,
    wide: true,
    load: async () => {
      const res = await api.get(`/api/library/entries/${entry.id}/versions`);
      const versions = res.data ?? [];
      const bodyEl = versions.length === 0
        ? el('div', { class: 'cell-sub' }, 'هنوز نسخهٔ بایگانی‌شده‌ای برای این مدخل ثبت نشده است')
        : el('div', { style: { display: 'flex', flexDirection: 'column', gap: 'var(--sp-2)' } },
          ...versions.map((v) => el('div', { class: 'card', style: { padding: 'var(--sp-3)', display: 'flex', flexDirection: 'column', gap: 'var(--sp-2)' } },
            el('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 'var(--sp-2)' } },
              el('b', {}, `نسخهٔ ${fa(v.version)} — ${v.title}`),
              el('span', { class: 'cell-sub' }, formatJalaliNumeric((v.publishedAt ?? '').slice(0, 10)))),
            el('div', { class: 'exb-grades' },
              el('span', { class: 'badge badge--neutral' }, `${fa((v.references ?? []).length)} ارجاع`),
              (v.skillKeys ?? []).length ? el('span', { class: 'badge badge--neutral' }, `${fa(v.skillKeys.length)} مهارت`) : null),
            el('div', {},
              el('button', { class: 'btn btn--soft btn--sm', onclick: () => openVersionSnapshot(entry, v.version) }, icon('eye', 13), 'نمایش نسخه')))));
      return { body: bodyEl, actions: [(c) => el('button', { class: 'btn btn--ghost', type: 'button', onclick: c }, 'بستن')] };
    }
  });
}

async function openVersionSnapshot(entry, version) {
  openModalAsync({
    title: `نسخهٔ ${fa(version)} — ${entry.title}`,
    wide: true,
    load: async () => {
      const res = await api.get(`/api/library/entries/${entry.id}/versions/${version}`);
      const v = res.data;
      return {
        body: el('div', {},
          el('div', { class: 'cell-sub', style: { marginBottom: 'var(--sp-2)' } },
            `نسخهٔ تغییرناپذیر — منتشرشده در ${formatJalaliNumeric((v.publishedAt ?? '').slice(0, 10))}`),
          el('div', { class: 'form-grid' }, ...sectionBlocks(v.sections), refsBlock(v.references), skillsBlock(v.skillKeys))),
        actions: [(c) => el('button', { class: 'btn btn--ghost', type: 'button', onclick: c }, 'بستن')]
      };
    }
  });
}

/* ─── ریدر مدخل — قرارداد مشترک P0 «روت و ریدر»؛ امضا ثابت بماند ───
   renderEntryReader(entry, opts):
   • entry — رکورد کامل مدخل (از فهرست یا by-key)؛ غایب/بی‌id → حالت «مدخل پیدا نشد»
   • opts = { container, contextBack } اختیاری — container: محتوای آن replaceChildren می‌شود؛
     contextBack: تابع بازگشت یا هش مقصد (مثل '#/library') → دکمهٔ بازگشت بالای ریدر.
   • رندر: بج‌های خواندنی (هدف/نسخه/مهارت) + شش‌بخشی + ارجاع‌ها + مهارت‌ها + پنل پشتوانهٔ علمی
     (fetch تنبل) + خط آخرین به‌روزرسانی + دو کنش «بازخورد» و «نسخه‌ها».
   • خروجی همیشه ریشهٔ ریدر است — رفتار یکسان برای صفحهٔ مدخل و مودال بالینی
     (clinical-insights با import داینامیک همین را صدا می‌زند). */
export function renderEntryReader(entry, opts = null) {
  const { container = null, contextBack = null } = opts ?? {};
  const backGo = typeof contextBack === 'function'
    ? contextBack
    : (contextBack ? () => { location.hash = String(contextBack); } : null);
  const root = el('div', { class: 'lib-reader' });
  const cur = entry && typeof entry === 'object' ? entry : null;

  function backBar() {
    return el('button', { class: 'btn btn--ghost btn--sm', type: 'button', onclick: () => backGo?.() },
      icon('chevR', 14), 'بازگشت');
  }

  function draw() {
    if (!cur || !cur.id) {
      root.replaceChildren(...[
        backGo ? backBar() : null,
        emptyState({ iconName: 'book', title: 'مدخل پیدا نشد', hint: 'رکورد مدخل در دسترس نیست — شاید حذف شده یا نشانی کلید اشتباه است.' })
      ].filter(Boolean)); // پالایش null — ببین مونت
      return;
    }
    const badges = el('div', { class: 'exb-grades' },
      el('span', { class: 'badge badge--neutral' }, icon('target', 12), cur.targetTitle ?? cur.targetKey),
      el('span', { class: 'badge badge--neutral' }, versionLabel(cur)),
      (cur.skillKeys ?? []).length ? el('span', { class: 'badge badge--accent' }, icon('link', 12), `${fa(cur.skillKeys.length)} مهارت`) : null);
    const flow = el('div', { class: 'exb-grades', style: { marginTop: 'var(--sp-3)' } },
      el('button', { class: 'btn btn--ghost', type: 'button', title: 'ثبت بازخورد میدان (مفید/مشکل/پیشنهاد)', onclick: () => openLibraryFeedbackModal(cur) },
        icon('note', 14), 'بازخورد'),
      el('button', { class: 'btn btn--ghost', type: 'button', title: 'نسخه‌های بایگانی‌شدهٔ مدخل', onclick: () => openVersionsModal(cur) },
        icon('clock', 14), 'نسخه‌ها'));
    root.replaceChildren(...[
      backGo ? backBar() : null,
      badges,
      el('div', { class: 'form-grid', style: { marginTop: 'var(--sp-3)' } },
        ...sectionBlocks(cur.sections),
        refsBlock(cur.references),
        skillsBlock(cur.skillKeys)),
      // پشتوانهٔ علمی — بعد از مهارت‌ها، قبل از خط تاریخ؛ fetch تنبل فقط روی باز کردن
      provenanceBlockOf(cur),
      el('div', { class: 'cell-sub', style: { marginTop: 'var(--sp-2)' } },
        `آخرین به‌روزرسانی: ${formatJalaliNumeric((cur.updatedAt ?? '').slice(0, 10))}`),
      flow
    ].filter(Boolean)); // پالایش null — ببین مونت
  }

  if (container) container.replaceChildren(root);
  draw();
  return root;
}

/* ─── صفحهٔ مرجع مدخل — روت #/library/:key (ثبت در app.js با همان چانک فهرست؛ الگوی دو-export docs.js) ───
   کلید پایدار lib-<target>-<۸> از ctx.params می‌آید و با GET /api/library/entries/by-key/:key fetch می‌شود؛
   ۴۰۴/خطا → errorState با لینک «بازگشت به کتابخانه»؛ سپس ریدر مشترک (renderEntryReader). */
export async function renderLibraryEntryPage(container, ctx = null) {
  if (!canUse()) {
    container.replaceChildren(emptyState({ iconName: 'alert', title: 'دسترسی مجاز نیست', hint: 'کتابخانهٔ مداخلات برای مدیر و درمانگر فعال است.' }));
    return;
  }
  const key = String(ctx?.params?.key ?? '').trim();
  const errorBox = (err) => {
    // ۴۰۴ → بدون «تلاش مجدد» (کلید همین است)؛ فقط بازگشت به فهرست. خطای دیگر → تلاش مجدد + بازگشت
    const box = errorState(err, err?.status === 404 ? null : () => renderLibraryEntryPage(container, ctx));
    box.append(el('button', { class: 'btn btn--primary btn--sm', type: 'button', onclick: () => { location.hash = '#/library'; } },
      icon('chevR', 14), 'بازگشت به کتابخانه'));
    return box;
  };
  let entry = null;
  if (key) {
    try {
      const res = await api.get(`/api/library/entries/by-key/${encodeURIComponent(key)}`);
      entry = res?.data ?? null;
    } catch (err) {
      container.replaceChildren(errorBox(err));
      return;
    }
  }
  if (!entry || !entry.id) {
    container.replaceChildren(errorBox(Object.assign(new Error(`مدخلی با کلید «${key || '—'}» در کتابخانه پیدا نشد — کلید مدخل lib-<target>-<۸> است`), { status: 404 })));
    return;
  }
  renderEntryReader(entry, { container, contextBack: '#/library' });
}

/* P2 لندینگ: برچسب فرمت کارت آماده — آینهٔ FORMAT_LABELS بانک کارت؛ import نشده تا چانک lazy سبک بماند.
   استایل یک‌بار تزریق می‌شود (الگوی form-builder)؛ اندازه‌ها توکن — px فقط در نقاط شکست گرید و minmax. */
const EX_FORMAT_LABELS = { worksheet: 'تمرین', homework: 'تکلیف', game: 'بازی', instruction: 'دستورالعمل', family: 'آموزش خانواده' };

const LIB_LANDING_CSS = `
.libcats{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:var(--sp-3)}
@media (max-width:980px){.libcats{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media (max-width:640px){.libcats{grid-template-columns:1fr}}
.libcat{display:flex;flex-direction:column;gap:var(--sp-2);padding:var(--sp-4);color:inherit;text-decoration:none;min-height:44px}
@media (hover:hover){.libcat:hover{border-color:var(--primary)}}
.libcat:focus-visible{box-shadow:var(--focus-ring)}
.libcat__top{display:flex;align-items:center;gap:var(--sp-3)}
.libcat__ico{width:var(--sp-8);height:var(--sp-8);border-radius:var(--radius-md);background:var(--primary-soft);color:var(--primary);display:grid;place-items:center;flex-shrink:0}
.libcat__title{font-size:var(--fs-lg);font-weight:700}
.libcat__chev{margin-inline-start:auto;color:var(--text-3)}
.libcat__meta{display:flex;gap:var(--sp-1);flex-wrap:wrap;min-height:var(--sp-5)}
.libexs{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:var(--sp-2)}
.libex{display:flex;flex-direction:column;gap:var(--sp-2);justify-content:space-between;padding:var(--sp-3);color:inherit;text-decoration:none;min-height:44px}
@media (hover:hover){.libex:hover{border-color:var(--primary)}}
.libex:focus-visible{box-shadow:var(--focus-ring)}
`;
let libCssDone = false;
function ensureLibCss() {
  if (libCssDone) return;
  libCssDone = true;
  const style = document.createElement('style');
  style.textContent = LIB_LANDING_CSS;
  document.head.appendChild(style);
}

// ─── نما ───

export async function renderInterventionLibrary(container, ctx = null) {
  if (!canUse()) {
    container.replaceChildren(emptyState({ iconName: 'alert', title: 'دسترسی مجاز نیست', hint: 'کتابخانهٔ مداخلات برای مدیر و درمانگر فعال است.' }));
    return;
  }
  container.replaceChildren(skeletonState('cards', 3)); // اسکلت فقط برای سوارشدن نما

  /* دو چهره با libraryTabOf: landing (پیش‌فرض لندینگ شش‌دسته‌ای) / cat (?cat=<key>)؛
     هر hash دیگر (tab=workshop/status/q/target_key — دیپ‌لینک‌های قدیمی) بی‌صدا به لندینگ می‌رود. */
  const seedQuery = ctx?.query && typeof ctx.query === 'object' ? ctx.query : {};
  const seedCat = String(seedQuery.cat ?? '').trim().toLowerCase();
  const state = {
    mode: libraryTabOf(seedQuery),
    cat: CATEGORY_BY_KEY.has(seedCat) ? seedCat : ''
  };
  /* هم‌گام‌سازی بی‌صدای hash با replaceState — لندینگ بی‌پارامتر؛ دسته با ?cat=<key>. */
  function syncListHash() {
    const path = (location.hash || '#/library').split('?')[0];
    if (path !== '#/library') return;
    const p = new URLSearchParams();
    if (state.mode === 'cat' && state.cat) p.set('cat', state.cat);
    const qsStr = p.toString();
    history.replaceState(null, '', `${path}${qsStr ? `?${qsStr}` : ''}`);
  }
  if (state.mode === 'cat') syncListHash();
  /* ── نمای دسته (?cat=<key>) — سطرهای خواندنی (عنوان→ریدر + بج هدف/نسخه/کهنگی)؛
     fetch یک‌باره همهٔ مدخل‌ها (بدون فیلتر وضعیت — همه منتشرشده و باز) و پالایش دسته با categoryOf سمت کلاینت. */

  const catEntries = el('div', { class: 'data-zone', style: { display: 'flex', flexDirection: 'column', gap: 'var(--sp-2)' } });

  async function loadCatEntries() {
    catEntries.classList.add('is-loading');
    catEntries.setAttribute('aria-busy', 'true');
    try {
      // همهٔ مدخل‌ها — یک‌جا منتشرشده و برای همهٔ همکاران باز؛ بدون فیلتر وضعیت
      const res = await api.get(`/api/library/entries${qs({ page: 1, page_size: 100 })}`);
      if (!catEntries.isConnected) return;
      const rows = readingRoomRows((res.data?.items ?? []).filter((e) => categoryOf(e) === state.cat));
      catEntries.replaceChildren(...(rows.length
        ? rows.map(rrRowEl)
        : [emptyState({
            iconName: 'book',
            title: 'مدخلی در این دسته ثبت نشده',
            hint: 'مدخل‌های این دسته برای استفاده در جلسه‌ها و طرح درمان آماده‌اند.'
          })]));
    } catch (err) {
      if (catEntries.isConnected) catEntries.replaceChildren(errorState(err, loadCatEntries));
    } finally {
      if (catEntries.isConnected) { catEntries.classList.remove('is-loading'); catEntries.removeAttribute('aria-busy'); }
    }
  }

  function rrRowEl(row) {
    const attrs = { class: 'card', style: { display: 'flex', gap: 'var(--sp-3)', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', padding: 'var(--sp-3)', color: 'inherit', textDecoration: 'none' } };
    if (row.key) { attrs.href = `#/library/${encodeURIComponent(row.key)}`; attrs.title = 'صفحهٔ مرجع مدخل'; }
    return el(row.key ? 'a' : 'div', attrs,
      el('div', { style: { minWidth: 0, flex: '1 1 320px' } },
        el('b', {}, row.title),
        el('div', { class: 'exb-grades', style: { marginTop: 'var(--sp-2)' } },
          el('span', { class: 'badge badge--neutral' }, icon('target', 12), row.targetLabel),
          el('span', { class: 'badge badge--neutral' }, row.version),
          row.referencesCount ? el('span', { class: 'badge badge--neutral' }, `${fa(row.referencesCount)} ارجاع`) : null,
          el('span', { class: `badge ${row.badge.cls}` }, row.badge.label))),
      row.key ? icon('chevL', 14) : null);
  }

  function catSectionTitle(title, hint) {
    return el('div', {},
      el('b', { class: 'libcat__title' }, title),
      el('div', { class: 'cell-sub' }, hint));
  }

  const exList = el('div', {});
  const exSection = el('div', { style: { display: 'flex', flexDirection: 'column', gap: 'var(--sp-2)' } },
    catSectionTitle('کارت‌های آمادهٔ مرتبط', 'از بانک کارت‌های آماده، با فیلتر مرتبط با همین دسته'),
    exList);

  /* کارت آمادهٔ مرتبط → #/exercises — renderExercises فیلتر از query نمی‌پذیرد، پس لینک بی‌query است. */
  function exCardEl(ex) {
    return el('a', {
      class: 'card libex',
      href: '#/exercises',
      title: 'نمایش در بانک کارت‌های آماده',
      'aria-label': `کارت آمادهٔ «${String(ex?.title ?? '—')}» — بازکردن بانک کارت‌ها`
    },
      el('b', {}, String(ex?.title ?? '—')),
      el('span', { class: 'badge badge--neutral' }, EX_FORMAT_LABELS[ex?.format] ?? String(ex?.format ?? '—')));
  }

  async function loadCatExercises() {
    exList.replaceChildren(loadingState('در حال دریافت کارت‌های آماده…'));
    try {
      const f = CATEGORY_EXERCISE_FILTER[state.cat] ?? {};
      const res = await api.get(`/api/exercises${qs({
        focus: (f.focus ?? []).join(',') || undefined,
        disorder: f.disorder || undefined, // فقط rehab — fam_development
        published: true,
        page_size: 6
      })}`);
      if (!exSection.isConnected) return;
      const exs = res.data?.items ?? [];
      const total = res.data?.total ?? 0;
      if (exs.length === 0) {
        exList.replaceChildren(el('div', { class: 'cell-sub' }, 'کارت آماده‌ای برای این دسته ثبت نشده'));
        return;
      }
      exList.replaceChildren(...[
        el('div', { class: 'libexs' }, ...exs.map(exCardEl)),
        total > exs.length
          ? el('div', { class: 'cell-sub' }, `نمایش ${fa(exs.length)} از ${fa(total)} کارت مرتبط — بقیه در بانک کارت‌ها`)
          : null
      ].filter(Boolean)); // پالایش null — ببین مونت
    } catch {
      if (exSection.isConnected) exSection.remove(); // خطا → بخش اصلاً رندر نمی‌شود (قرارداد طرح)
    }
  }

  function drawCategoryZone() {
    const cat = CATEGORY_BY_KEY.get(state.cat);
    return el('div', { style: { display: 'flex', flexDirection: 'column', gap: 'var(--sp-3)' } },
      el('a', { class: 'btn btn--ghost btn--sm', href: '#/library', style: { textDecoration: 'none', minHeight: '44px', alignSelf: 'flex-start' } },
        icon('chevR', 14), 'همهٔ دسته‌ها'),
      el('div', { class: 'libcat__top' },
        el('span', { class: 'libcat__ico' }, icon(cat?.icon ?? 'book', 18)),
        el('div', {},
          el('b', { class: 'libcat__title' }, cat?.title ?? 'دستهٔ ناشناخته'),
          el('div', { class: 'cell-sub' }, cat?.desc ?? ''))),
      catSectionTitle('مدخل‌های این دسته', 'سطر را برای خواندن کامل باز کنید'),
      catEntries,
      exSection);
  }

  /* ── لندینگ — شش کارت دسته؛ شمار کل مدخل‌های هر دسته از fetch صفحه‌ای (categoryCounts)؛
     خطای آن حیاتی نیست — کارت‌ها بدون شمارنده می‌مانند. */

  const catMeta = new Map(LIBRARY_CATEGORIES.map((c) => [c.key, el('div', { class: 'libcat__meta' })]));
  const catGrid = el('div', { class: 'libcats' }, ...LIBRARY_CATEGORIES.map((c) => el('a', {
    class: 'card card--lift libcat',
    href: `#/library?cat=${encodeURIComponent(c.key)}`,
    'aria-label': `دستهٔ ${c.title} — ${c.desc}`,
    title: 'مدخل‌ها و کارت‌های آمادهٔ این دسته'
  },
    el('div', { class: 'libcat__top' },
      el('span', { class: 'libcat__ico' }, icon(c.icon, 18)),
      el('b', { class: 'libcat__title' }, c.title),
      el('span', { class: 'libcat__chev' }, icon('chevL', 14))),
    el('div', { class: 'cell-sub' }, c.desc),
    catMeta.get(c.key))));

  async function loadCounts() {
    try {
      const res = await api.get(`/api/library/entries${qs({ page: 1, page_size: 100 })}`);
      if (!catGrid.isConnected) return;
      const counts = categoryCounts(res.data?.items ?? []);
      for (const c of LIBRARY_CATEGORIES) {
        catMeta.get(c.key)?.replaceChildren(
          el('span', { class: 'badge badge--success' }, `${fa(counts[c.key] ?? 0)} مدخل فعال`));
      }
    } catch { /* شمارندهٔ دسته حیاتی نیست — بی‌صدا می‌افتد */ }
  }

  /* سربرگ مشترک دو چهره — توضیح زیر عنوان با چهره هماهنگ؛ همهٔ مدخل‌ها بازند و بازخورد/نسخه‌ها از ریدر در دسترس‌اند. */
  const headDesc = state.mode === 'landing'
    ? 'دستهٔ هدف را باز کنید: صفحهٔ مرجع هر هدف کاتالوگ با مدخل‌های آماده و کارت‌های آمادهٔ بانک تمرین کنار همان دسته. همهٔ مدخل‌ها برای همهٔ همکاران باز است.'
    : 'مدخل‌های این دسته برای استفاده در جلسه‌ها و طرح درمان آماده‌اند؛ بازخورد میدان درمانگرها همین‌جا جمع می‌شود.';
  const head = el('div', { class: 'page-head' },
    el('div', {},
      el('div', { class: 'page-head__title' }, 'کتابخانهٔ مداخلات'),
      el('div', { class: 'page-head__desc' }, headDesc)),
    el('div', { style: { display: 'flex', gap: 'var(--sp-2)', flexWrap: 'wrap' } },
      el('button', { class: 'btn btn--soft', onclick: () => openFeedbackInbox() }, icon('bell', 16), 'صندوق بازخورد')));

  /* مونت چهرهٔ فعال — لندینگ: شش کارت دسته؛ دسته: سطرهای مدخل + کارت‌های آمادهٔ مرتبط. */
  ensureLibCss();
  const mounted = [head];
  if (state.mode === 'cat') mounted.push(drawCategoryZone());
  else mounted.push(catGrid);
  container.replaceChildren(...mounted);
  if (state.mode === 'cat') { loadCatEntries(); loadCatExercises(); }
  else loadCounts(); // fetch صفحه‌ای مدخل‌ها → شمار «مدخل فعال» هر دسته
}
