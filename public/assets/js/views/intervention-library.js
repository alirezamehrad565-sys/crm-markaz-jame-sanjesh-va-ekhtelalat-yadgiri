// «کتابخانهٔ مداخلات» — گام ۶ رودمپ فاز ۱: صفحهٔ مرجع هر هدف کاتالوگ با گردش تدوین ← داوری (داور ≠ مؤلف) ← انتشار
// بک‌اند ۱۳ endpoint در src/domain/intervention-library آماده است؛ این نما فقط فرانت است (الگوی treatment-plans/exercises).
// P0 «روت و ریدر» فاز اتصال: #/library/:key (کلید پایدار lib-<target>-<۸>) با by-key؛ ریدر مشترک
// renderEntryReader هم صفحهٔ مدخل را می‌سازد هم مودال جزئیات/مودال بالینی — یک منبع، دو مصرف‌کننده.
// P2 لندینگ دسته‌بندی‌محور: پیش‌فرض #/library شش کارت دسته (LIBRARY_CATEGORIES) + «کارت‌های آمادهٔ مرتبط» بانک تمرین؛
// نمای دسته #/library?cat=<key>، کارگاه ?tab=workshop؛ اتاق مطالعهٔ P1 با لندینگ ادغام شد (tab=reading → لندینگ)
// و سطرهای readingRoomRows آن حالا فهرست منتشرشده‌های هر دسته را می‌سازد.
// گیت‌های سرور که پیام فارسی‌شان با toastError می‌آید: شش‌بخشی ناقص برای submit، داور=مؤلف (۴۰۳)، ردّ بی‌یادداشت (۴۰۰)،
// انتشار بی‌ارجاع (۴۰۹)، ویرایش نسخهٔ منتشرشده (۴۰۹) — پیش‌checkهای نرم همین قرارداد را روی کلاینت تکرار می‌کنند.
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
  loadingState,
  flashNode
} from '../ui.js';
import { fa, formatJalaliNumeric } from '../format.js';

const PAGE_SIZE = 20;

// ─── منطق خالص (مستقل از DOM — آزمون src/__tests__/front-intervention-library-logic.test.ts) ───

export const STATUS_LABELS = { draft: 'پیش‌نویس', in_review: 'در داوری', published: 'منتشرشده', archived: 'آرشیو' };
export const STATUS_TONES = { draft: 'warning', in_review: 'primary', published: 'success', archived: 'neutral' };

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

/** آینهٔ requireCompleteSections سرور: بخشی پُر است که متن غیرخالی (پس از trim) داشته باشد */
export function missingSectionKeys(sections) {
  const sec = sections && typeof sections === 'object' ? sections : {};
  return SECTION_KEYS.filter((k) => !(typeof sec[k] === 'string' && sec[k].trim().length > 0));
}

export function sectionProgress(sections) {
  const missing = missingSectionKeys(sections);
  return { filled: SECTION_KEYS.length - missing.length, total: SECTION_KEYS.length, missing };
}

/** دیتاگارد ویرایشگر — مقایسهٔ trimشدهٔ دو snapshot {title, sections, references}: تغییری نبوده = false.
 * ارجاع‌های خالی/فاصله‌ای نادیده گرفته می‌شوند (هم‌قرارداد ذخیره که آنها را فیلتر می‌کند).
 * خالص و مستقل از DOM — آزمون front-intervention-library-logic. */
export function editorDirty(initial, current) {
  const norm = (snap) => {
    const v = snap && typeof snap === 'object' ? snap : {};
    const sec = v.sections && typeof v.sections === 'object' ? v.sections : {};
    return {
      title: typeof v.title === 'string' ? v.title.trim() : '',
      sections: SECTION_KEYS.map((k) => (typeof sec[k] === 'string' ? sec[k].trim() : '')),
      references: (Array.isArray(v.references) ? v.references : []).map((r) => String(r ?? '').trim()).filter((r) => r.length > 0)
    };
  };
  const a = norm(initial);
  const b = norm(current);
  return a.title !== b.title
    || a.sections.some((s, i) => s !== b.sections[i])
    || a.references.length !== b.references.length
    || a.references.some((r, i) => r !== b.references[i]);
}

export function isAuthor(entry, user) {
  return Boolean(entry && user && user.staffId && entry.createdBy === user.staffId);
}

/** ویرایش = فقط پیش‌نویس + مؤلف خودش یا مدیر (آینهٔ assertEditor + قفل نسخهٔ منتشرشده/در داوری سرور) */
export function canEditEntry(entry, user) {
  return Boolean(entry && user) && entry.status === 'draft' && (isAuthor(entry, user) || user.role === 'manager');
}

/** داوری = در داوری + هر همکار به‌جز مؤلف (گیت داور ≠ مؤلف — G2) */
export function canReviewEntry(entry, user) {
  return Boolean(entry && user) && entry.status === 'in_review' && !isAuthor(entry, user);
}

/** انتشار = در داوری + تأییدشدهٔ داوری (سرور: گیت ارجاع هم دارد) */
export function canPublishEntry(entry) {
  return Boolean(entry) && entry.status === 'in_review' && entry.reviewDecision === 'approved';
}

/** بازکردن نسخهٔ تازه = مدخل منتشرشده + مؤلف یا مدیر (آینهٔ assertEditor روی supersede سرور).
 * بدون user فقط گیت وضعیت — شکل قدیمی فراخوان‌ها حفظ می‌ماند. شرطِ status در canEditEntry اینجا
 * اعمال نمی‌شود چون مدخلِ منتشرشده خودش ویرایش نمی‌شود؛ پیش‌نویسِ حاصلِ supersede همان حق ویرایش را دارد. */
export function canSupersedeEntry(entry, user = null) {
  if (!entry || entry.status !== 'published') return false;
  if (!user) return true;
  return isAuthor(entry, user) || user.role === 'manager';
}

/** مؤلفِ مدخلِ در داوریِ بی‌نتیجه (هنوز هیچ تصمیمی ثبت نشده) — فقط پیام «در انتظار داوری همکار» می‌بیند */
export function authorWaitsPeerReview(entry, user) {
  return Boolean(entry && user) && entry.status === 'in_review' && entry.reviewDecision == null && isAuthor(entry, user);
}

/**
 * کلیدهای دکمه‌های گردش بر اساس status + createdBy نسبت به کاربر فعلی:
 * draft → ['edit','submit'] برای مؤلف/مدیر؛ in_review → ['review'] برای غیرمؤلف + ['publish'] برای تأییدشده؛
 * published → ['supersede','feedback','versions'] برای مؤلف/مدیر و ['feedback','versions'] برای بقیه؛ بقیهٔ وضعیت‌ها → []
 */
export function flowActionsFor(entry, user) {
  if (!entry || !user) return [];
  if (entry.status === 'draft') return canEditEntry(entry, user) ? ['edit', 'submit'] : [];
  if (entry.status === 'in_review') {
    const acts = [];
    if (canReviewEntry(entry, user)) acts.push('review');
    if (canPublishEntry(entry)) acts.push('publish');
    return acts;
  }
  if (entry.status === 'published') {
    const acts = [];
    // آینهٔ گیت assertEditor سرور در supersede — کلید نسخهٔ تازه فقط برای مؤلف/مدیر (canSupersedeEntry)
    if (canSupersedeEntry(entry, user)) acts.push('supersede');
    acts.push('feedback', 'versions');
    return acts;
  }
  return [];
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

/** برچسب نسخه: پیش‌نویس/در داوری v۱ (نسخهٔ جاری)؛ منتشرشده v=۲ (نسخهٔ منتشرشدهٔ پایدار) */
export function versionLabel(entry) {
  if (!entry) return '';
  return entry.status === 'published'
    ? `v=${fa(entry.publishedVersion ?? entry.version ?? 1)}`
    : `v${fa(entry.version ?? 1)}`;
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

/** شمار مدخل هر دسته از fetch صفحه‌ای همهٔ وضعیت‌ها — { [catKey]: { published, pending, draft } }؛
 * pending = در داوری؛ آرشیو و هدف خارج از کاتالوگ شمرده نمی‌شود. */
export function categoryCounts(rows) {
  const out = {};
  for (const c of LIBRARY_CATEGORIES) out[c.key] = { published: 0, pending: 0, draft: 0 };
  for (const e of Array.isArray(rows) ? rows : []) {
    const cat = categoryOf(e && typeof e === 'object' ? e : null);
    if (!cat) continue;
    if (e.status === 'published') out[cat].published += 1;
    else if (e.status === 'in_review') out[cat].pending += 1;
    else if (e.status === 'draft') out[cat].draft += 1;
  }
  return out;
}

/** نما/تب از hash query با اعتبارسنجی نرم: cat معتبر → 'cat'؛ tab=workshop یا فیلترهای کارگاه (status/target/q) →
 * 'workshop'؛ tab=reading (ادغام‌شده در لندینگ) و بقیه → 'landing' (چهرهٔ پیش‌فرض دسته‌ها). */
export function libraryTabOf(query) {
  const q = query && typeof query === 'object' ? query : {};
  const cat = String(q.cat ?? '').trim().toLowerCase();
  if (cat && CATEGORY_BY_KEY.has(cat)) return 'cat';
  const tab = String(q.tab ?? '').trim().toLowerCase();
  if (tab === 'workshop') return 'workshop';
  const workshopSeed = ['status', 'target', 'target_key', 'q'].some((k) => String(q[k] ?? '').trim() !== '');
  return workshopSeed ? 'workshop' : 'landing';
}

/** سطرهای اتاق مطالعه — فقط published، تازه‌تر اول (publishedAt/updatedAt/createdAt)؛ سطر:
 * { key, title, targetLabel, version, referencesCount, badge } — بج از freshnessBadgeOf؛ سن از
 * ageDays پرووانانس اگر همراه باشد، وگرنه از publishedAt نسبت به now (پیش‌فرض Date.now()). */
export function readingRoomRows(entries, now = Date.now()) {
  const list = Array.isArray(entries) ? entries : [];
  const tsOf = (e) => ['publishedAt', 'updatedAt', 'createdAt'].map((k) => (typeof e[k] === 'string' ? Date.parse(e[k]) : NaN)).find(Number.isFinite) ?? 0;
  return list
    .filter((e) => Boolean(e) && typeof e === 'object' && e.status === 'published')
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

// ─── سازنده‌های DOM مشترک (بی‌حالت) ───

function statusBadgeOf(entry) {
  return el('span', { class: `badge badge--${STATUS_TONES[entry.status] ?? 'neutral'}` }, STATUS_LABELS[entry.status] ?? entry.status);
}

/* سربرگ بخش‌بندی‌شدهٔ فرم — الگوی formSection بانک تمرین (exb-formsec در views.css موجود است)
   sub رشته است → در .cell-sub می‌نشیند؛ گره است (hint زندهٔ ویرایشگر) → همان مستقیم جا می‌گیرد */
function formSection(num, title, sub, fields) {
  return el('div', { class: 'exb-formsec' },
    el('div', { class: 'exb-formsec__head' },
      el('span', { class: 'exb-formsec__num' }, fa(num)),
      el('div', { class: 'exb-formsec__titles' },
        el('b', { class: 'exb-formsec__title' }, title),
        typeof sub === 'string' ? el('div', { class: 'cell-sub' }, sub) : sub)),
    el('div', { class: 'form-grid' }, ...fields));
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
      : el('span', { class: 'cell-sub' }, 'بدون ارجاع — انتشار بدون دست‌کم یک ارجاع ممکن نیست'));
}

function skillsBlock(keys) {
  const list = Array.isArray(keys) ? keys : [];
  return el('div', { class: 'field span-2' },
    el('div', { class: 'field__label' }, 'مهارت‌های پیوسته'),
    list.length
      ? el('div', { class: 'exb-grades' }, ...list.map((k) => el('span', { class: 'badge badge--neutral' }, icon('target', 12), k)))
      : el('span', { class: 'cell-sub' }, 'بدون پیوند مهارت'));
}

/* پشتوانهٔ علمی در نقطهٔ تصمیم — بلوک details تنبل: fetch فقط روی باز کردن (الگوی toggle پنل پراپ).
   بازشدن معمولی مودال جزئیات هیچ fetch اضافه نمی‌زند؛ فقط منتشرنشده خط کوچک توضیح می‌گیرد. */
function provenanceBlockOf(entry) {
  if (entry.status !== 'published') {
    return el('div', { class: 'cell-sub', style: { marginTop: 'var(--sp-2)' } },
      'پشتوانه پس از انتشار نسخه ساخته می‌شود.');
  }
  const listBox = el('div', { class: 'rehab-fx-guide__body' });
  const details = el('details', { class: 'science-guide' },
    el('summary', {}, icon('compass', 13), 'پشتوانهٔ علمی'),
    listBox);
  let loaded = false;
  details.addEventListener('toggle', () => { if (details.open && !loaded) load(); });
  async function load() {
    loaded = true;
    listBox.replaceChildren(loadingState('در حال دریافت پشتوانه…'));
    // نام داور/ناشر از فهرست همکاران — الگوی exercise-pick: در دسترس نبود، سطر نام بی‌صدا می‌افتد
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
      const whoLine = [nameOf(prov.publishedBy) ? `ناشر: ${nameOf(prov.publishedBy)}` : null, nameOf(prov.reviewedBy) ? `داور: ${nameOf(prov.reviewedBy)}` : null]
        .filter(Boolean)
        .join(' — ');
      listBox.replaceChildren(
        el('div', { class: 'exb-grades', style: { marginBottom: 'var(--sp-2)' } },
          el('span', { class: 'badge badge--neutral' }, `${fa(refs.length)} ارجاع`),
          el('span', { class: `badge ${fresh.cls}` }, fresh.label),
          el('span', { class: 'badge badge--neutral' }, `نسخهٔ v=${fa(prov.version ?? 1)}`)),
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
        el('div', { class: 'cell-sub', style: { marginTop: 'var(--sp-1)' } }, `بازخورد به نسخهٔ ${versionLabel(entry)} این مدخل گره می‌خورد`))),
    actions: [
      (c) => el('button', { class: 'btn btn--ghost', type: 'button', onclick: c }, 'انصراف'),
      (c) => { closeModal = c; return saveBtn; }
    ]
  });
}

// ─── mutationهای گردش — سطح ماژول: صفحهٔ مدخل (#/library/:key) و مودال بالینی (عامل موازی)
//     با import داینامیک) همان منبع را مصرف می‌کنند؛ فهرست نتیجه را با replaceEntry روی کارت پچ می‌کند ───

async function submitEntry(entry, { onMutate = null } = {}) {
  const missing = missingSectionKeys(entry.sections);
  if (missing.length > 0) {
    toast(`برای ارسال به داوری هر شش بخش باید پر باشد — بخش‌های ناقص: ${missing.map((k) => SECTION_LABELS[k] ?? k).join('، ')}`, 'warning');
    return;
  }
  const ok = await confirmModal({
    title: 'ارسال به داوری',
    message: `«${entry.title}» برای داوری همکار ارسال می‌شود — پس از ارسال تا نتیجهٔ داوری ویرایش نمی‌شود و داور نمی‌تواند مؤلف باشد.`,
    confirmLabel: 'ارسال'
  });
  if (!ok) return;
  try {
    const res = await api.post(`/api/library/entries/${entry.id}/submit`, {});
    toast('مدخل به داوری ارسال شد', 'success');
    onMutate?.(res.data);
  } catch (err) { toastError(err); }
}

async function publishEntry(entry, { onMutate = null } = {}) {
  if ((entry.references ?? []).length === 0) {
    toast('بدون ارجاع منتشر نمی‌شود — دست‌کم یک ارجاع علمی در مدخل ثبت کنید', 'warning');
    return;
  }
  const ok = await confirmModal({
    title: 'انتشار مدخل',
    message: `«${entry.title}» با نسخهٔ ${versionLabel(entry)} منتشر می‌شود — نسخهٔ منتشرشده قفل می‌شود و ویرایش بعدی فقط با «بازکردن نسخهٔ تازه» ممکن است.`,
    confirmLabel: 'انتشار'
  });
  if (!ok) return;
  try {
    const res = await api.post(`/api/library/entries/${entry.id}/publish`, {});
    toast(`مدخل منتشر شد — نسخهٔ ${versionLabel(res.data ?? entry)} از این پس پایدار است`, 'success');
    onMutate?.(res.data);
  } catch (err) { toastError(err); }
}

async function supersedeEntry(entry, { onMutate = null } = {}) {
  const ok = await confirmModal({
    title: 'بازکردن نسخهٔ تازه',
    message: `از روی محتوای نسخهٔ منتشرشدهٔ «${entry.title}» پیش‌نویسِ نسخهٔ ${fa((entry.version ?? 1) + 1)} باز می‌شود؛ نسخهٔ منتشرشدهٔ فعلی خوانا و پایدار می‌ماند.`,
    confirmLabel: 'بازکردن نسخهٔ تازه'
  });
  if (!ok) return;
  try {
    const res = await api.post(`/api/library/entries/${entry.id}/supersede`, {});
    toast('نسخهٔ تازه به‌صورت پیش‌نویس باز شد', 'success');
    onMutate?.(res.data);
  } catch (err) { toastError(err); }
}

function openReviewModal(entry, { onMutate = null } = {}) {
  const decision = el('select', { class: 'select', 'aria-label': 'نتیجهٔ داوری' },
    el('option', { value: 'approved' }, 'تأیید — آمادهٔ انتشار'),
    el('option', { value: 'rejected' }, 'ردّ — بازگشت به مؤلف'));
  const note = el('textarea', { class: 'textarea', rows: 3, maxlength: 2000, placeholder: 'یادداشت داوری — نقاط قوت، کاستی‌ها و اصلاح‌های لازم', 'aria-label': 'یادداشت داوری' });
  let closeModal = null;
  const saveBtn = el('button', { class: 'btn btn--primary', type: 'button', onclick: onSave }, 'ثبت داوری');
  async function onSave() {
    if (saveBtn.disabled) return;
    const isReject = decision.value === 'rejected';
    const noteText = note.value.trim();
    if (isReject && !noteText) {
      toast('برای ردّ مدخل، یادداشت داوری (علت) الزامی است', 'warning');
      note.focus();
      return;
    }
    saveBtn.disabled = true;
    try {
      const res = await api.post(`/api/library/entries/${entry.id}/review`, { decision: decision.value, note: noteText || null });
      toast(isReject ? 'داوری ثبت شد — مدخل با یادداشت به مؤلف بازگشت' : 'داوری تأیید شد — مدخل آمادهٔ انتشار است', 'success');
      closeModal?.();
      onMutate?.(res.data);
    } catch (err) { toastError(err); } finally { saveBtn.disabled = false; }
  }
  openModal({
    title: `داوری «${entry.title}»`,
    body: el('div', { class: 'form-grid' },
      el('div', { class: 'field span-2' }, el('label', { class: 'field__label' }, 'نتیجهٔ داوری'), decision),
      el('div', { class: 'field span-2' }, el('label', { class: 'field__label' }, 'یادداشت داوری'), note,
        el('div', { class: 'cell-sub', style: { marginTop: 'var(--sp-1)' } }, 'یادداشت داوری برای مؤلف نمایش داده می‌شود — برای ردّ الزامی است'))),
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
        ? el('div', { class: 'cell-sub' }, 'هنوز نسخهٔ منتشرشده‌ای ندارد — نسخه با نخستین انتشار ساخته می‌شود')
        : el('div', { style: { display: 'flex', flexDirection: 'column', gap: 'var(--sp-2)' } },
          ...versions.map((v) => el('div', { class: 'card', style: { padding: 'var(--sp-3)', display: 'flex', flexDirection: 'column', gap: 'var(--sp-2)' } },
            el('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 'var(--sp-2)' } },
              el('b', {}, `نسخهٔ v${fa(v.version)} — ${v.title}`),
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
    title: `نسخهٔ v${fa(version)} — ${entry.title}`,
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

/* ویرایشگر پیش‌نویس — ساخت/ویرایش؛ targets فقط برای مدخل تازه لازم است (هدف پس از ساخت ثابت است) */
function openEditor(entry, { targets = [], onSaved = null } = {}) {
  const isNew = !entry;
  const title = el('input', { class: 'input', maxlength: 200, placeholder: 'مثلاً: مداخلهٔ آگاهی واجی برای خواندن — پایهٔ دوم', 'aria-label': 'عنوان مدخل' });
  title.value = entry?.title ?? '';
  const targetSel = el('select', { class: 'select', 'aria-label': 'هدف مدخل' },
    ...targets.map((t) => el('option', { value: t.key }, t.title)));
  targetSel.value = entry?.targetKey ?? targets[0]?.key ?? '';
  const targetField = isNew
    ? el('div', { class: 'field' }, el('label', { class: 'field__label' }, 'هدف', el('span', { class: 'req' }, ' *')), targetSel)
    : el('div', { class: 'field' }, el('label', { class: 'field__label' }, 'هدف'),
        el('div', {}, entry?.targetTitle ?? entry?.targetKey ?? '—'),
        el('div', { class: 'cell-sub', style: { marginTop: 'var(--sp-1)' } }, 'هدف مدخل پس از ساخت ثابت است'));

  const tas = {};
  for (const k of SECTION_KEYS) {
    const ta = el('textarea', { class: 'textarea', rows: 3, 'aria-label': SECTION_LABELS[k] });
    ta.value = entry?.sections?.[k] ?? '';
    tas[k] = ta;
  }

  /* hint «X از ۶ بخش» زنده — با هر input در شش بخش به‌روز می‌شود */
  const sectionHintEl = el('div', { class: 'cell-sub' });
  function drawSectionHint() {
    const filled = sectionProgress(Object.fromEntries(SECTION_KEYS.map((k) => [k, tas[k].value]))).filled;
    sectionHintEl.textContent = `همین شش بخش، صفحهٔ مرجع مدخل را می‌سازند — ارسال به داوری فقط با شش بخش کامل ممکن است؛ الان: ${fa(filled)} از ${fa(SECTION_KEYS.length)} بخش پُر است`;
  }
  for (const k of SECTION_KEYS) tas[k].addEventListener('input', drawSectionHint);
  drawSectionHint();

  /* دیتاگارد: snapshot لحظهٔ باز شدن (عنوان + شش بخش + ارجاع‌ها) — همهٔ مسیرهای بستن
     (Esc، کلیک overlay، انصراف) از guardClose می‌گذرند؛ تغییرناخورده یا پس از ذخیره بی‌سوال */
  const initialSnapshot = {
    title: entry?.title ?? '',
    sections: Object.fromEntries(SECTION_KEYS.map((k) => [k, entry?.sections?.[k] ?? ''])),
    references: [...(entry?.references ?? [])]
  };
  function currentSnapshot() {
    return {
      title: title.value,
      sections: Object.fromEntries(SECTION_KEYS.map((k) => [k, tas[k].value])),
      references: refs.slice()
    };
  }
  let saved = false; // پس از ذخیرهٔ موفق، بستن بدون دیتاگارد انجام می‌شود
  async function guardClose() {
    if (saved || !editorDirty(initialSnapshot, currentSnapshot())) return true;
    return confirmModal({
      title: 'خروج از ویرایشگر',
      message: 'پیش‌نویس ذخیره نشده — با خروج تغییرات پاک می‌شود. ادامه؟',
      confirmLabel: 'خروج بدون ذخیره'
    });
  }

  const refs = [...(entry?.references ?? [])];
  const refsWrap = el('div', { style: { display: 'flex', flexDirection: 'column', gap: 'var(--sp-2)' } });
  function refRow(text, i) {
    const inp = el('input', { class: 'input', value: text, placeholder: 'مثلاً: Adams et al. (2018) — Journal of …', 'aria-label': `ارجاع ${fa(i + 1)}`, oninput: (e) => { refs[i] = e.currentTarget.value; } });
    return el('div', { style: { display: 'flex', gap: 'var(--sp-1)', alignItems: 'center' } },
      inp,
      el('button', { class: 'btn btn--ghost btn--sm', type: 'button', title: 'حذف ارجاع', 'aria-label': `حذف ارجاع ${fa(i + 1)}`, onclick: () => { refs.splice(i, 1); drawRefs(); } }, icon('x', 12)));
  }
  function drawRefs() {
    refsWrap.replaceChildren(...refs.map((r, i) => refRow(r, i)),
      el('button', {
        class: 'btn btn--ghost btn--sm', type: 'button',
        onclick: () => { refs.push(''); drawRefs(); const rows = refsWrap.querySelectorAll('.input'); rows[rows.length - 1]?.focus(); }
      }, icon('plus', 13), 'افزودن ارجاع'));
  }
  drawRefs();

  const bodyEl = el('div', {},
    formSection(1, 'هویت مدخل', 'عنوان و هدف — هر مدخل به یک هدف کاتالوگ گره می‌خورد', [
      el('div', { class: 'field span-2' }, el('label', { class: 'field__label' }, 'عنوان مدخل', el('span', { class: 'req' }, ' *')), title),
      targetField
    ]),
    formSection(2, 'شش بخش صفحهٔ مرجع', sectionHintEl, [
      ...SECTION_KEYS.map((k) => el('div', { class: 'field span-2' },
        el('label', { class: 'field__label' }, SECTION_LABELS[k]), tas[k]))
    ]),
    formSection(3, 'ارجاع‌های علمی', 'انتشار بدون دست‌کم یک ارجاع ممکن نیست — کتاب، مقاله یا راهنمای رسمی', [
      el('div', { class: 'field span-2' }, refsWrap)
    ]));

  let closeModal = null;
  const saveBtn = el('button', { class: 'btn btn--primary', type: 'button', onclick: onSave }, isNew ? 'ذخیرهٔ پیش‌نویس' : 'ذخیرهٔ تغییرها');
  async function onSave() {
    if (saveBtn.disabled) return;
    const t = title.value.trim();
    if (t.length < 2) { toast('عنوان مدخل حداقل ۲ نویسه است', 'warning'); title.focus(); return; }
    if (isNew && !targetSel.value) { toast('هدف مدخل را انتخاب کنید', 'warning'); return; }
    const sections = {};
    for (const k of SECTION_KEYS) {
      const v = tas[k].value.trim();
      if (v) sections[k] = v;
    }
    const references = refs.map((r) => String(r ?? '').trim()).filter(Boolean);
    const payload = isNew ? { title: t, target_key: targetSel.value, sections, references } : { title: t, sections, references };
    saveBtn.disabled = true;
    try {
      const res = isNew
        ? await api.post('/api/library/entries', payload)
        : await api.put(`/api/library/entries/${entry.id}`, payload);
      toast(isNew ? 'پیش‌نویس مدخل ساخته شد' : 'تغییرها ذخیره شد', 'success');
      saved = true; // بستن پس از ذخیره از دیتاگارد می‌گذرد
      closeModal?.();
      if (onSaved) onSaved(res.data);
    } catch (err) { toastError(err); } finally { saveBtn.disabled = false; }
  }

  openModal({
    title: isNew ? 'مدخل تازهٔ کتابخانه' : `ویرایش مدخل — ${entry?.title ?? ''}`,
    wide: true,
    body: bodyEl,
    beforeClose: guardClose, // Esc/overlay/انصراف با تغییرِ ذخیره‌نشده → تأیید خروج
    actions: [
      (c) => el('button', { class: 'btn btn--ghost', type: 'button', onclick: c }, 'انصراف'),
      (c) => { closeModal = c; return saveBtn; }
    ]
  });
}

// ─── دکمه‌های گردش و ریدر مشترک مدخل ───

/* یک منبع برای ریدر صفحهٔ مدخل و کارت فهرست — تفاوت فقط اندازهٔ دکمه‌ها */
const FLOW_META = {
  edit: { icon: 'edit', label: 'ویرایش', tone: 'btn--soft', title: 'ویرایش پیش‌نویس' },
  submit: { icon: 'upload', label: 'ارسال به داوری', tone: 'btn--soft', title: 'ارسال برای داوری همکار — هر شش بخش باید پر باشد' },
  review: { icon: 'shield', label: 'داوری', tone: 'btn--soft', title: 'داوری این مدخل — تأیید یا ردّ با یادداشت' },
  publish: { icon: 'check', label: 'انتشار', tone: 'btn--primary', title: 'انتشار نسخهٔ تغییرناپذیر — بدون ارجاع منتشر نمی‌شود' },
  supersede: { icon: 'copy', label: 'بازکردن نسخهٔ تازه', tone: 'btn--soft', title: 'نسخهٔ منتشرشده قفل است — برای ویرایش، نسخهٔ تازه باز کنید' },
  feedback: { icon: 'note', label: 'بازخورد', tone: 'btn--ghost', title: 'ثبت بازخورد میدان (مفید/مشکل/پیشنهاد)' },
  versions: { icon: 'clock', label: 'نسخه‌ها', tone: 'btn--ghost', title: 'نسخه‌های تغییرناپذیر' }
};

function readerFlowButtons(entry, user, runAction, { small = false } = {}) {
  return flowActionsFor(entry, user).map((key) => {
    const meta = FLOW_META[key] ?? { icon: 'dots', label: key, tone: 'btn--soft' };
    return el('button', {
      class: `btn ${meta.tone}${small ? ' btn--sm' : ''}`,
      type: 'button',
      title: meta.title ?? meta.label,
      onclick: () => runAction(key, entry)
    }, icon(meta.icon, small ? 13 : 14), meta.label);
  });
}

/* اجرای اکشن گردش — onMutate پس از هر mutation موفق صدا می‌شود
   (فهرست: پچ درجای کارت؛ ریدر: بازرسم درجا با رکورد تازه) */
function runReaderAction(key, entry, { onMutate = null } = {}) {
  if (key === 'edit') openEditor(entry, { onSaved: (u) => onMutate?.(u) });
  else if (key === 'submit') submitEntry(entry, { onMutate });
  else if (key === 'review') openReviewModal(entry, { onMutate });
  else if (key === 'publish') publishEntry(entry, { onMutate });
  else if (key === 'supersede') supersedeEntry(entry, { onMutate });
  else if (key === 'feedback') openLibraryFeedbackModal(entry);
  else if (key === 'versions') openVersionsModal(entry);
}

/* ─── ریدر مدخل — قرارداد مشترک P0 «روت و ریدر»؛ امضا ثابت بماند ───
   renderEntryReader(entry, opts):
   • entry — رکورد کامل مدخل (از فهرست یا by-key)؛ غایب/بی‌id → حالت «مدخل پیدا نشد»
   • opts = { container, contextBack } اختیاری — container: محتوای آن replaceChildren می‌شود؛
     contextBack: تابع بازگشت یا هش مقصد (مثل '#/library') → دکمهٔ بازگشت بالای ریدر.
   • رندر: بج‌ها + هشدار انتظار داوری + شش‌بخشی + ارجاع‌ها + مهارت‌ها + یادداشت داوری +
     پنل provenance (fetch تنبل) + خط آخرین به‌روزرسانی + اکشن‌های گردشِ مجاز همین کاربر (flowActionsFor).
   • خروجی همیشه ریشهٔ ریدر است؛ پس از هر mutation موفق درجا با رکورد تازه بازرسم می‌شود —
     رفتار یکسان برای صفحهٔ مدخل و مودال بالینی (clinical-insights با import داینامیک همین را صدا می‌زند). */
export function renderEntryReader(entry, opts = null) {
  const { container = null, contextBack = null } = opts ?? {};
  const backGo = typeof contextBack === 'function'
    ? contextBack
    : (contextBack ? () => { location.hash = String(contextBack); } : null);
  const root = el('div', { class: 'lib-reader' });
  let current = entry && typeof entry === 'object' ? entry : null;

  function backBar() {
    return el('button', { class: 'btn btn--ghost btn--sm', type: 'button', onclick: () => backGo?.() },
      icon('chevR', 14), 'بازگشت');
  }

  function draw() {
    const user = session.user;
    const cur = current;
    if (!cur || !cur.id) {
      root.replaceChildren(...[
        backGo ? backBar() : null,
        emptyState({ iconName: 'book', title: 'مدخل پیدا نشد', hint: 'رکورد مدخل در دسترس نیست — شاید حذف شده یا نشانی کلید اشتباه است.' })
      ].filter(Boolean)); // پالایش null — ببین مونت
      return;
    }
    const runAction = (key) => runReaderAction(key, cur, { onMutate: onMutated });
    const badges = el('div', { class: 'exb-grades' },
      statusBadgeOf(cur),
      el('span', { class: 'badge badge--neutral' }, icon('target', 12), cur.targetTitle ?? cur.targetKey),
      el('span', { class: 'badge badge--neutral' }, versionLabel(cur)),
      cur.reviewDecision === 'approved' ? el('span', { class: 'badge badge--success' }, icon('check', 12), 'تأیید داوری') : null,
      cur.reviewDecision === 'rejected' ? el('span', { class: 'badge badge--error' }, icon('x', 12), 'ردّ داوری') : null,
      (cur.skillKeys ?? []).length ? el('span', { class: 'badge badge--accent' }, icon('link', 12), `${fa(cur.skillKeys.length)} مهارت`) : null);
    const waitNote = authorWaitsPeerReview(cur, user)
      ? el('div', { class: 'alert alert--info', style: { marginTop: 'var(--sp-2)' } },
          icon('hourglass', 18),
          el('div', { class: 'alert__body' }, 'در انتظار داوری همکار — داور نمی‌تواند مؤلفِ همان مدخل باشد؛ همکار دیگر تأیید یا رد می‌کند.'))
      : null;
    const flow = readerFlowButtons(cur, user, runAction);
    root.replaceChildren(...[
      backGo ? backBar() : null,
      badges,
      waitNote,
      el('div', { class: 'form-grid', style: { marginTop: 'var(--sp-3)' } },
        ...sectionBlocks(cur.sections),
        refsBlock(cur.references),
        skillsBlock(cur.skillKeys),
        cur.reviewNote
          ? el('div', { class: 'field span-2' },
              el('div', { class: 'field__label' }, 'یادداشت داوری'),
              el('p', { style: { margin: '0', whiteSpace: 'pre-wrap' } }, cur.reviewNote))
          : null),
      // پشتوانهٔ علمی — بعد از مهارت‌ها/یادداشت داوری، قبل از خط تاریخ؛ fetch تنبل فقط روی باز کردن
      provenanceBlockOf(cur),
      el('div', { class: 'cell-sub', style: { marginTop: 'var(--sp-2)' } },
        `آخرین به‌روزرسانی: ${formatJalaliNumeric((cur.updatedAt ?? '').slice(0, 10))}${cur.submittedAt ? ` — ارسال به داوری: ${formatJalaliNumeric(cur.submittedAt.slice(0, 10))}` : ''}`),
      flow.length
        ? el('div', { class: 'exb-grades', style: { marginTop: 'var(--sp-3)' } }, ...flow)
        : null
    ].filter(Boolean)); // پالایش null — ببین مونت
  }

  function onMutated(updated) {
    if (!updated || typeof updated !== 'object' || !updated.id) return;
    current = updated;
    draw(); // بازرسم درجا با رکورد تازه — ریشهٔ ریدر پایدار می‌ماند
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

  // هدف‌های بالینی برای فیلتر و فرم — الگوی treatment-plans
  let targets;
  try {
    targets = (await api.get('/api/clinical-targets')).data ?? [];
  } catch (err) {
    container.replaceChildren(errorState(err, () => renderInterventionLibrary(container, ctx)));
    return;
  }

  /* فیلترها از hash query seed می‌شوند (دیپ‌لینک status/target/q + هر دو نام target؛ اعتبارسنجی نرم).
     P2 سه-چهره با libraryTabOf: landing (پیش‌فرض) / workshop (?tab=workshop یا فیلترها) / cat (?cat=<key>). */
  const seedQuery = ctx?.query && typeof ctx.query === 'object' ? ctx.query : {};
  const seedStatus = String(seedQuery.status ?? '');
  const seedCat = String(seedQuery.cat ?? '').trim().toLowerCase();
  const state = {
    mode: libraryTabOf(seedQuery),
    cat: CATEGORY_BY_KEY.has(seedCat) ? seedCat : '',
    status: ['', 'draft', 'in_review', 'published', 'archived'].includes(seedStatus) ? seedStatus : '',
    targetKey: String(seedQuery.target_key ?? seedQuery.target ?? ''),
    q: String(seedQuery.q ?? ''),
    page: 1
  };
  /* هم‌گام‌سازی بی‌صدای hash با replaceState — لندینگ بی‌پارامتر؛ cat در دسته؛ status/q/target_key در کارگاه. */
  function syncListHash() {
    const path = (location.hash || '#/library').split('?')[0];
    if (path !== '#/library') return;
    const p = new URLSearchParams();
    if (state.mode === 'cat' && state.cat) p.set('cat', state.cat);
    else if (state.mode === 'workshop') {
      if (state.status) p.set('status', state.status);
      if (state.q) p.set('q', state.q);
      if (state.targetKey) p.set('target_key', state.targetKey);
    }
    const qsStr = p.toString();
    history.replaceState(null, '', `${path}${qsStr ? `?${qsStr}` : ''}`);
  }
  if (state.mode === 'cat') syncListHash();
  let items = [];
  let total = 0;
  let hasMore = false;
  let gen = 0; // گارد نسل: پاسخ کهنهٔ درخواست قبلی نباید روی دادهٔ تازه بنشیند

  const body = el('div', { class: 'data-zone', style: { display: 'flex', flexDirection: 'column', gap: 'var(--sp-3)' } });

  /* mutationهای گردش سطح ماژول شدند (submitEntry/publishEntry/supersedeEntry/openReviewModal/
     openFeedbackInbox/openVersionsModal/openEditor) تا صفحهٔ مدخل (#/library/:key) و مودال بالینی
     همان منبع را مصرف کنند — فهرست فقط نتیجهٔ هر mutation را با replaceEntry روی کارت پچ می‌کند */
  const runListAction = (key, entry) => runReaderAction(key, entry, { onMutate: replaceEntry });

  /* ── فهرست: کارت هر مدخل + دکمه‌های گردش بر اساس وضعیت و نقش ── */

  function cardEl(entry) {
    const user = session.user;
    const progress = entry.status === 'draft' ? sectionProgress(entry.sections) : null;
    const badges = el('div', { class: 'exb-grades' },
      statusBadgeOf(entry),
      el('span', { class: 'badge badge--neutral' }, icon('target', 12), entry.targetTitle ?? entry.targetKey),
      el('span', { class: 'badge badge--neutral' }, versionLabel(entry)),
      progress
        ? el('span', { class: `badge ${progress.missing.length ? 'badge--warning' : 'badge--success'}` }, `${fa(progress.filled)} از ${fa(progress.total)} بخش`)
        : null,
      entry.reviewDecision === 'approved' ? el('span', { class: 'badge badge--success' }, 'تأیید داوری') : null,
      entry.reviewDecision === 'rejected' ? el('span', { class: 'badge badge--error' }, 'ردّ داوری') : null,
      (entry.references ?? []).length ? el('span', { class: 'badge badge--neutral' }, `${fa(entry.references.length)} ارجاع`) : null);
    /* P0 «روت و ریدر»: جزئیات از مودال به صفحهٔ #/library/<key> رفت — عنوان کارت هم لنگر همان صفحه است
       با هدف لمسی ≥۴۴px (min-height روی لنگر تمام‌عرض ستون متن). مدخل بی‌کلید (دفاعی) به مودال ریدر برمی‌گردد. */
    const dest = entry.key ? `#/library/${encodeURIComponent(entry.key)}` : null;
    const titleNode = dest
      ? el('a', {
          href: dest,
          title: 'صفحهٔ مرجع مدخل',
          style: { display: 'flex', alignItems: 'center', minHeight: '44px', minWidth: 0, color: 'inherit', textDecoration: 'none' }
        }, el('b', {}, entry.title))
      : el('b', {}, entry.title);
    const actions = el('div', { style: { display: 'flex', gap: 'var(--sp-1)', flexWrap: 'wrap', alignItems: 'center' } },
      el('button', { class: 'btn btn--soft btn--sm', title: 'صفحهٔ مرجع مدخل', onclick: () => { if (dest) location.hash = dest; else openEntryFallbackModal(entry); } }, icon('eye', 13), 'جزئیات'),
      ...readerFlowButtons(entry, user, runListAction, { small: true }));
    if (authorWaitsPeerReview(entry, user)) {
      actions.append(el('span', { class: 'badge badge--neutral' }, icon('hourglass', 12), 'در انتظار داوری همکار'));
    }
    return el('div', { class: 'card lib-entry', dataset: { id: String(entry.id) }, style: { display: 'flex', gap: 'var(--sp-3)', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', padding: 'var(--sp-3)' } },
      el('div', { style: { minWidth: 0, flex: '1 1 320px' } },
        titleNode,
        el('div', { style: { marginTop: 'var(--sp-2)' } }, badges)),
      actions);
  }

  /* مودال بازگشتی فقط برای مدخل بی‌کلید (دفاعی؛ مسیر اصلی ناوبری به صفحهٔ مدخل است) — خودِ ریدر مشترک */
  function openEntryFallbackModal(entry) {
    openModal({
      title: `جزئیات مدخل — ${entry.title}`,
      wide: true,
      body: () => renderEntryReader(entry),
      actions: [(c) => el('button', { class: 'btn btn--ghost', type: 'button', onclick: c }, 'بستن')]
    });
  }

  /* پچ درجای کارت پس از mutation — خارج‌شدن از فیلتر وضعیت فعلی = همگام‌سازی بی‌صدا.
     حفظ فوکوس: اگر دکمهٔ فعال داخل کارتِ قدیمی بود، به خود کارت به‌روزشده (tabindex="-1") برمی‌گردد */
  function replaceEntry(updated) {
    if (!updated?.id || !body.isConnected) { refreshZone(); return; }
    items = items.map((r) => (r.id === updated.id ? updated : r));
    if (state.status && updated.status !== state.status) { refreshZone(); return; }
    const old = body.querySelector(`.lib-entry[data-id="${CSS.escape(String(updated.id))}"]`);
    if (!old) { refreshZone(); return; }
    const hadFocus = old.contains(document.activeElement);
    const fresh = cardEl(updated);
    old.replaceWith(fresh);
    flashNode(fresh);
    if (hadFocus) { fresh.tabIndex = -1; fresh.focus(); }
  }

  let focusPagerOnDraw = false; // صفحه‌بندی با کیبورد/کلیک: پس از drawList فوکوس به برچسب pager برگردد

  function buildPager() {
    const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
    const pager = el('div', { class: 'exb-pager' });
    if (state.page > 1) {
      pager.append(el('button', { class: 'btn btn--ghost btn--sm', onclick: () => { focusPagerOnDraw = true; state.page -= 1; refreshZone(); } }, icon('chevR', 14), 'صفحهٔ قبل'));
    }
    pager.append(el('span', { class: 'exb-pager__label' }, `صفحهٔ ${fa(state.page)} از ${fa(totalPages)} — مجموع ${fa(total)} مدخل`));
    if (hasMore) {
      pager.append(el('button', { class: 'btn btn--ghost btn--sm', onclick: () => { focusPagerOnDraw = true; state.page += 1; refreshZone(); } }, 'صفحهٔ بعد', icon('chevL', 14)));
    }
    return pager;
  }

  function drawList() {
    if (items.length === 0) {
      const filtered = state.status || state.targetKey || state.q;
      focusPagerOnDraw = false;
      body.replaceChildren(emptyState({
        iconName: filtered ? 'search' : 'book',
        title: filtered ? 'با این فیلترها مدخلی پیدا نشد' : 'هنوز مدخلی در کتابخانه ثبت نشده',
        hint: filtered
          ? 'فیلتر وضعیت، هدف یا جستجو را تغییر دهید.'
          : 'با «مدخل تازه» اولین مدخل را بسازید — شش بخش کامل، ارجاع علمی، داوری همکار و انتشار.'
      }));
      return;
    }
    body.replaceChildren(
      el('div', { style: { display: 'flex', flexDirection: 'column', gap: 'var(--sp-3)' } }, ...items.map((e) => cardEl(e))),
      buildPager());
    if (focusPagerOnDraw) { // دکمهٔ pager قبلی با rebuild حذف شده — فوکوس به برچسب صفحه برمی‌گردد
      focusPagerOnDraw = false;
      const label = body.querySelector('.exb-pager__label');
      if (label) { label.tabIndex = -1; label.focus(); }
    }
  }

  function fetchPage() {
    return api.get(`/api/library/entries${qs({
      status: state.status || undefined,
      target_key: state.targetKey || undefined,
      q: state.q || undefined,
      page: state.page,
      page_size: PAGE_SIZE
    })}`);
  }

  async function refreshZone() {
    const myGen = ++gen;
    body.setAttribute('aria-busy', 'true'); // پالس نرم ناحیهٔ داده — اسکلت فقط در مونت نما دیده می‌شود
    body.classList.add('is-loading');
    try {
      const res = await fetchPage();
      if (myGen !== gen || !body.isConnected) return;
      items = res.data?.items ?? [];
      total = res.data?.total ?? 0;
      state.page = res.data?.page ?? state.page; // صفحهٔ clampشدهٔ سرور
      hasMore = res.data?.hasMore ?? false;
      drawList();
    } catch (err) {
      if (myGen !== gen || !body.isConnected) return;
      body.replaceChildren(errorState(err, refreshZone));
    } finally {
      if (body.isConnected) {
        body.classList.remove('is-loading');
        body.removeAttribute('aria-busy');
      }
    }
  }

  /* ── P2 نمای دسته (?cat=<key>) — سطرهای اتاق-مطالعهٔ P1 (عنوان→ریدر + بج هدف/نسخه/کهنگی)؛
     فقط منتشرشده‌ها: fetch یک‌باره status=published و پالایش دسته با categoryOf سمت کلاینت. */

  const catEntries = el('div', { class: 'data-zone', style: { display: 'flex', flexDirection: 'column', gap: 'var(--sp-2)' } });

  async function loadCatEntries() {
    catEntries.classList.add('is-loading');
    catEntries.setAttribute('aria-busy', 'true');
    try {
      const res = await api.get(`/api/library/entries${qs({ status: 'published', page: 1, page_size: 100 })}`);
      if (!catEntries.isConnected) return;
      const rows = readingRoomRows((res.data?.items ?? []).filter((e) => categoryOf(e) === state.cat));
      catEntries.replaceChildren(...(rows.length
        ? rows.map(rrRowEl)
        : [emptyState({
            iconName: 'book',
            title: 'مدخل منتشرشده‌ای در این دسته نیست',
            hint: 'انتشار از «کارگاه تدوین» پس از داوری همکار انجام می‌شود — تا آن زمان این فهرست خالی می‌ماند.'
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
      catSectionTitle('مدخل‌های منتشرشدهٔ این دسته', 'فقط منتشرشده‌ها — سطر را برای خواندن کامل باز کنید'),
      catEntries,
      exSection);
  }

  /* ── P2 لندینگ — ردیف باریک کارگاه + شش کارت دسته؛ شمارنده‌ها از fetch صفحه‌ای مدخل‌ها (categoryCounts)؛
     خطای آن حیاتی نیست — کارت‌ها بدون شمارنده می‌مانند. */

  const isManager = session.user?.role === 'manager';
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
        const n = counts[c.key] ?? { published: 0, pending: 0, draft: 0 };
        catMeta.get(c.key)?.replaceChildren(...[
          el('span', { class: 'badge badge--success' }, `${fa(n.published)} منتشرشده`),
          n.pending ? el('span', { class: 'badge badge--primary' }, `${fa(n.pending)} در داوری`) : null,
          isManager && n.draft ? el('span', { class: 'badge badge--warning' }, `${fa(n.draft)} پیش‌نویس`) : null
        ].filter(Boolean)); // پالایش null — ببین مونت
      }
    } catch { /* شمارندهٔ دسته حیاتی نیست — بی‌صدا می‌افتد */ }
  }

  const wsRow = el('div', { class: 'exb-filters' },
    el('a', { class: 'btn btn--soft', href: '#/library?tab=workshop', style: { textDecoration: 'none', minHeight: '44px' } },
      icon('edit', 16), 'کارگاه تدوین'),
    el('span', { class: 'cell-sub' }, 'گردش مدیریتی مدخل‌ها: پیش‌نویس ← داوری ← انتشار، فیلتر وضعیت/هدف و جستجو'));

  /* سربرگ مشترک سه چهره — توضیح زیر عنوان با چهره هماهنگ؛ در کارگاه لینک بازگشت به دسته‌ها دارد. */
  const headDesc = state.mode === 'landing'
    ? 'دستهٔ هدف را باز کنید: صفحهٔ مرجع هر هدف کاتالوگ با گردش تدوین ← داوری همکار (داور ≠ مؤلف) ← انتشار نسخهٔ تغییرناپذیر ساخته می‌شود و کارت‌های آمادهٔ بانک تمرین کنار همان دسته پیشنهاد می‌شوند.'
    : 'صفحهٔ مرجع هر هدف کاتالوگ: تدوین شش‌بخشی ← داوری همکار (داور ≠ مؤلف) ← انتشار نسخهٔ تغییرناپذیر؛ بازخورد میدان درمانگرها همین‌جا جمع می‌شود.';
  const head = el('div', { class: 'page-head' },
    el('div', {},
      el('div', { class: 'page-head__title' }, 'کتابخانهٔ مداخلات'),
      el('div', { class: 'page-head__desc' }, headDesc)),
    el('div', { style: { display: 'flex', gap: 'var(--sp-2)', flexWrap: 'wrap' } },
      state.mode === 'workshop'
        ? el('a', { class: 'btn btn--ghost', href: '#/library', style: { textDecoration: 'none' } }, icon('grid', 16), 'دسته‌ها')
        : null,
      el('button', { class: 'btn btn--soft', onclick: () => openFeedbackInbox() }, icon('bell', 16), 'صندوق بازخورد'),
      el('button', { class: 'btn btn--primary', onclick: () => openEditor(null, { targets, onSaved: afterEntrySaved }) }, icon('plus', 16), 'مدخل تازه')));

  /* تازه‌کردن چهرهٔ فعال پس از ساخت/ویرایش مدخل — کارت‌ها در کارگاه، فهرست در دسته، شمارنده‌ها در لندینگ */
  function afterEntrySaved() {
    if (state.mode === 'workshop') refreshZone();
    else if (state.mode === 'cat') loadCatEntries();
    else loadCounts();
  }

  const chips = el('div', { class: 'exb-grades', role: 'group', 'aria-label': 'فیلتر وضعیت مدخل' },
    el('span', { class: 'cell-sub' }, 'وضعیت:'),
    ...[['', 'همه'], ['draft', 'پیش‌نویس'], ['in_review', 'در داوری'], ['published', 'منتشرشده']].map(([key, label]) =>
      el('button', {
        class: `chip${state.status === key ? ' is-active' : ''}`,
        type: 'button',
        'aria-pressed': String(state.status === key),
        style: { cursor: 'pointer' },
        dataset: { statusKey: key },
        onclick: () => {
          state.status = key;
          state.page = 1;
          syncChips();
          syncListHash();
          refreshZone();
        }
      }, label)));
  function syncChips() {
    for (const b of chips.querySelectorAll('button.chip')) {
      const on = (b.dataset.statusKey ?? '') === state.status;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-pressed', String(on));
    }
  }

  const search = el('input', { class: 'input exb-search', type: 'search', placeholder: 'جستجوی عنوان…', 'aria-label': 'جستجوی عنوان مدخل', value: state.q });
  let debounce = null;
  search.addEventListener('input', () => {
    clearTimeout(debounce);
    debounce = setTimeout(() => {
      state.q = search.value.trim();
      state.page = 1;
      syncListHash();
      refreshZone();
    }, 350);
  });

  const targetSel = el('select', { class: 'select', 'aria-label': 'فیلتر هدف' },
    el('option', { value: '' }, 'همهٔ هدف‌ها'),
    ...targets.map((t) => el('option', { value: t.key }, t.title)));
  targetSel.addEventListener('change', () => {
    state.targetKey = targetSel.value;
    state.page = 1;
    syncListHash();
    refreshZone();
  });

  const nav = el('div', { style: { display: 'flex', flexDirection: 'column', gap: 'var(--sp-2)', marginBottom: 'var(--sp-3)' } },
    chips,
    el('div', { class: 'exb-filters' }, search, targetSel));

  /* مونت چهرهٔ فعال با آرایهٔ پالایش‌شده — replaceChildren(null) در DOM رشتهٔ «null» می‌گذارد نه حذف نود. */
  ensureLibCss();
  const mounted = [head];
  if (state.mode === 'workshop') mounted.push(nav, body);
  else if (state.mode === 'cat') mounted.push(drawCategoryZone());
  else mounted.push(wsRow, catGrid);
  container.replaceChildren(...mounted);
  if (state.mode === 'landing') loadCounts(); // fetch صفحه‌ای مدخل‌ها → شمارندهٔ دسته‌ها (مستقل از کارگاه)
  if (state.mode === 'cat') { loadCatEntries(); loadCatExercises(); }
  else if (state.mode === 'workshop') refreshZone();
}
