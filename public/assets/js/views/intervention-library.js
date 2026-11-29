// «کتابخانهٔ مداخلات» — گام ۶ رودمپ فاز ۱: صفحهٔ مرجع هر هدف کاتالوگ با گردش تدوین ← داوری (داور ≠ مؤلف) ← انتشار
// بک‌اند ۱۳ endpoint در src/domain/intervention-library آماده است؛ این نما فقط فرانت است (الگوی treatment-plans/exercises).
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

/** آینهٔ requireCompleteSections سرور: بخشی پُر است که متن غیرخالی (پس از trim) داشته باشد */
export function missingSectionKeys(sections) {
  const sec = sections && typeof sections === 'object' ? sections : {};
  return SECTION_KEYS.filter((k) => !(typeof sec[k] === 'string' && sec[k].trim().length > 0));
}

export function sectionProgress(sections) {
  const missing = missingSectionKeys(sections);
  return { filled: SECTION_KEYS.length - missing.length, total: SECTION_KEYS.length, missing };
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

export function canSupersedeEntry(entry) {
  return Boolean(entry) && entry.status === 'published';
}

/** مؤلفِ مدخلِ در داوریِ بی‌نتیجه (هنوز هیچ تصمیمی ثبت نشده) — فقط پیام «در انتظار داوری همکار» می‌بیند */
export function authorWaitsPeerReview(entry, user) {
  return Boolean(entry && user) && entry.status === 'in_review' && entry.reviewDecision == null && isAuthor(entry, user);
}

/**
 * کلیدهای دکمه‌های گردش بر اساس status + createdBy نسبت به کاربر فعلی:
 * draft → ['edit','submit'] برای مؤلف/مدیر؛ in_review → ['review'] برای غیرمؤلف + ['publish'] برای تأییدشده؛
 * published → ['supersede','feedback','versions']؛ بقیه → []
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
  if (entry.status === 'published') return ['supersede', 'feedback', 'versions'];
  return [];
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

// ─── سازنده‌های DOM مشترک (بی‌حالت) ───

function statusBadgeOf(entry) {
  return el('span', { class: `badge badge--${STATUS_TONES[entry.status] ?? 'neutral'}` }, STATUS_LABELS[entry.status] ?? entry.status);
}

/* سربرگ بخش‌بندی‌شدهٔ فرم — الگوی formSection بانک تمرین (exb-formsec در views.css موجود است) */
function formSection(num, title, sub, fields) {
  return el('div', { class: 'exb-formsec' },
    el('div', { class: 'exb-formsec__head' },
      el('span', { class: 'exb-formsec__num' }, fa(num)),
      el('div', { class: 'exb-formsec__titles' },
        el('b', { class: 'exb-formsec__title' }, title),
        el('div', { class: 'cell-sub' }, sub))),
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
  const kindChips = el('div', { class: 'exb-grades', role: 'radiogroup', 'aria-label': 'نوع بازخورد' },
    ...Object.entries(FEEDBACK_KIND_LABELS).map(([k, label]) => el('button', {
      type: 'button',
      class: `chip${k === kind ? ' is-active' : ''}`,
      role: 'radio',
      'aria-checked': String(k === kind),
      style: { cursor: 'pointer' },
      onclick: (e) => {
        kind = k;
        for (const c of e.currentTarget.parentElement.querySelectorAll('.chip')) {
          c.classList.remove('is-active');
          c.setAttribute('aria-checked', 'false');
        }
        e.currentTarget.classList.add('is-active');
        e.currentTarget.setAttribute('aria-checked', 'true');
      }
    }, icon(FEEDBACK_KIND_ICONS[k] ?? 'note', 13), label)));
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

// ─── نما ───

export async function renderInterventionLibrary(container) {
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
    container.replaceChildren(errorState(err, () => renderInterventionLibrary(container)));
    return;
  }

  const state = { status: '', targetKey: '', q: '', page: 1 };
  let items = [];
  let total = 0;
  let hasMore = false;
  let gen = 0; // گارد نسل: پاسخ کهنهٔ درخواست قبلی نباید روی دادهٔ تازه بنشیند

  const body = el('div', { class: 'data-zone', style: { display: 'flex', flexDirection: 'column', gap: 'var(--sp-3)' } });

  /* ── mutationهای گردش — همه با تأیید/قفل دکمه و toastError برای گیت‌های فارسی سرور ── */

  async function submitEntry(entry) {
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
      replaceEntry(res.data);
    } catch (err) { toastError(err); }
  }

  async function publishEntry(entry) {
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
      replaceEntry(res.data);
    } catch (err) { toastError(err); }
  }

  async function supersedeEntry(entry) {
    const ok = await confirmModal({
      title: 'بازکردن نسخهٔ تازه',
      message: `از روی محتوای نسخهٔ منتشرشدهٔ «${entry.title}» پیش‌نویسِ نسخهٔ ${fa((entry.version ?? 1) + 1)} باز می‌شود؛ نسخهٔ منتشرشدهٔ فعلی خوانا و پایدار می‌ماند.`,
      confirmLabel: 'بازکردن نسخهٔ تازه'
    });
    if (!ok) return;
    try {
      const res = await api.post(`/api/library/entries/${entry.id}/supersede`, {});
      toast('نسخهٔ تازه به‌صورت پیش‌نویس باز شد', 'success');
      replaceEntry(res.data);
    } catch (err) { toastError(err); }
  }

  function openReviewModal(entry) {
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
        replaceEntry(res.data);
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

  /* ویرایشگر پیش‌نویس — ساخت/ویرایش؛ پیوند مهارت عمداً در فرم نیست و در جزئیات فقط نمایش داده می‌شود */
  function openEditor(entry, { onSaved }) {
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
    const sectionHint = `همین شش بخش، صفحهٔ مرجع مدخل را می‌سازند — ارسال به داوری فقط با شش بخش کامل ممکن است؛ الان: ${fa(sectionProgress(entry?.sections).filled)} از ${fa(SECTION_KEYS.length)} بخش پُر است`;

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
      formSection(2, 'شش بخش صفحهٔ مرجع', sectionHint, [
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
        closeModal?.();
        if (onSaved) onSaved(res.data);
      } catch (err) { toastError(err); } finally { saveBtn.disabled = false; }
    }

    openModal({
      title: isNew ? 'مدخل تازهٔ کتابخانه' : `ویرایش مدخل — ${entry?.title ?? ''}`,
      wide: true,
      body: bodyEl,
      actions: [
        (c) => el('button', { class: 'btn btn--ghost', type: 'button', onclick: c }, 'انصراف'),
        (c) => { closeModal = c; return saveBtn; }
      ]
    });
  }

  /* نمای جزئیات — شش بخش + ارجاع‌ها + مهارت‌ها + یادداشت داوری؛ دکمه‌های گردش همان‌جا */
  function openDetailModal(entry) {
    const user = session.user;
    const badges = el('div', { class: 'exb-grades' },
      statusBadgeOf(entry),
      el('span', { class: 'badge badge--neutral' }, icon('target', 12), entry.targetTitle ?? entry.targetKey),
      el('span', { class: 'badge badge--neutral' }, versionLabel(entry)),
      entry.reviewDecision === 'approved' ? el('span', { class: 'badge badge--success' }, icon('check', 12), 'تأیید داوری') : null,
      entry.reviewDecision === 'rejected' ? el('span', { class: 'badge badge--error' }, icon('x', 12), 'ردّ داوری') : null,
      (entry.skillKeys ?? []).length ? el('span', { class: 'badge badge--accent' }, icon('link', 12), `${fa(entry.skillKeys.length)} مهارت`) : null);
    const waitNote = authorWaitsPeerReview(entry, user)
      ? el('div', { class: 'alert alert--info', style: { marginTop: 'var(--sp-2)' } },
          icon('hourglass', 18),
          el('div', { class: 'alert__body' }, 'در انتظار داوری همکار — داور نمی‌تواند مؤلفِ همان مدخل باشد؛ همکار دیگر تأیید یا رد می‌کند.'))
      : null;
    const bodyEl = el('div', {},
      badges,
      waitNote,
      el('div', { class: 'form-grid', style: { marginTop: 'var(--sp-3)' } },
        ...sectionBlocks(entry.sections),
        refsBlock(entry.references),
        skillsBlock(entry.skillKeys),
        entry.reviewNote
          ? el('div', { class: 'field span-2' },
              el('div', { class: 'field__label' }, 'یادداشت داوری'),
              el('p', { style: { margin: '0', whiteSpace: 'pre-wrap' } }, entry.reviewNote))
          : null),
      // پشتوانهٔ علمی — بعد از مهارت‌ها/یادداشت داوری، قبل از خط تاریخ؛ fetch تنبل فقط روی باز کردن
      provenanceBlockOf(entry),
      el('div', { class: 'cell-sub', style: { marginTop: 'var(--sp-2)' } },
        `آخرین به‌روزرسانی: ${formatJalaliNumeric((entry.updatedAt ?? '').slice(0, 10))}${entry.submittedAt ? ` — ارسال به داوری: ${formatJalaliNumeric(entry.submittedAt.slice(0, 10))}` : ''}`));

    let closeDetail = null;
    const runThen = (fn) => () => { closeDetail?.(); fn(); };
    const flow = [];
    for (const key of flowActionsFor(entry, user)) {
      if (key === 'edit') flow.push(() => el('button', { class: 'btn btn--soft', type: 'button', onclick: runThen(() => openEditor(entry, { onSaved: replaceEntry })) }, icon('edit', 14), 'ویرایش'));
      else if (key === 'submit') flow.push(() => el('button', { class: 'btn btn--soft', type: 'button', onclick: runThen(() => submitEntry(entry)) }, icon('upload', 14), 'ارسال به داوری'));
      else if (key === 'review') flow.push(() => el('button', { class: 'btn btn--soft', type: 'button', onclick: runThen(() => openReviewModal(entry)) }, icon('shield', 14), 'داوری'));
      else if (key === 'publish') flow.push(() => el('button', { class: 'btn btn--primary', type: 'button', onclick: runThen(() => publishEntry(entry)) }, icon('check', 14), 'انتشار'));
      else if (key === 'supersede') flow.push(() => el('button', { class: 'btn btn--soft', type: 'button', onclick: runThen(() => supersedeEntry(entry)) }, icon('copy', 14), 'بازکردن نسخهٔ تازه'));
      else if (key === 'feedback') flow.push(() => el('button', { class: 'btn btn--ghost', type: 'button', onclick: runThen(() => openLibraryFeedbackModal(entry)) }, icon('note', 14), 'بازخورد'));
      else if (key === 'versions') flow.push(() => el('button', { class: 'btn btn--ghost', type: 'button', onclick: runThen(() => openVersionsModal(entry)) }, icon('clock', 14), 'نسخه‌ها'));
    }

    openModal({
      title: `جزئیات مدخل — ${entry.title}`,
      wide: true,
      body: (close) => { closeDetail = close; return bodyEl; },
      actions: [...flow, (c) => el('button', { class: 'btn btn--ghost', type: 'button', onclick: c }, 'بستن')]
    });
  }

  /* ── فهرست: کارت هر مدخل + دکمه‌های گردش بر اساس وضعیت و نقش ── */

  function flowButtons(entry, user) {
    const btns = [];
    for (const key of flowActionsFor(entry, user)) {
      if (key === 'edit') btns.push(el('button', { class: 'btn btn--soft btn--sm', onclick: () => openEditor(entry, { onSaved: replaceEntry }) }, icon('edit', 13), 'ویرایش'));
      else if (key === 'submit') btns.push(el('button', { class: 'btn btn--soft btn--sm', title: 'ارسال برای داوری همکار — هر شش بخش باید پر باشد', onclick: () => submitEntry(entry) }, icon('upload', 13), 'ارسال به داوری'));
      else if (key === 'review') btns.push(el('button', { class: 'btn btn--soft btn--sm', title: 'داوری این مدخل — تأیید یا ردّ با یادداشت', onclick: () => openReviewModal(entry) }, icon('shield', 13), 'داوری'));
      else if (key === 'publish') btns.push(el('button', { class: 'btn btn--primary btn--sm', title: 'انتشار نسخهٔ تغییرناپذیر — بدون ارجاع منتشر نمی‌شود', onclick: () => publishEntry(entry) }, icon('check', 13), 'انتشار'));
      else if (key === 'supersede') btns.push(el('button', { class: 'btn btn--soft btn--sm', title: 'نسخهٔ منتشرشده قفل است — برای ویرایش، نسخهٔ تازه باز کنید', onclick: () => supersedeEntry(entry) }, icon('copy', 13), 'بازکردن نسخهٔ تازه'));
      else if (key === 'feedback') btns.push(el('button', { class: 'btn btn--ghost btn--sm', title: 'ثبت بازخورد میدان (مفید/مشکل/پیشنهاد)', onclick: () => openLibraryFeedbackModal(entry) }, icon('note', 13), 'بازخورد'));
      else if (key === 'versions') btns.push(el('button', { class: 'btn btn--ghost btn--sm', title: 'نسخه‌های تغییرناپذیر', onclick: () => openVersionsModal(entry) }, icon('clock', 13), 'نسخه‌ها'));
    }
    return btns;
  }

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
    const actions = el('div', { style: { display: 'flex', gap: 'var(--sp-1)', flexWrap: 'wrap', alignItems: 'center' } },
      el('button', { class: 'btn btn--soft btn--sm', onclick: () => openDetailModal(entry) }, icon('eye', 13), 'جزئیات'),
      ...flowButtons(entry, user));
    if (authorWaitsPeerReview(entry, user)) {
      actions.append(el('span', { class: 'badge badge--neutral' }, icon('hourglass', 12), 'در انتظار داوری همکار'));
    }
    return el('div', { class: 'card lib-entry', dataset: { id: String(entry.id) }, style: { display: 'flex', gap: 'var(--sp-3)', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', padding: 'var(--sp-3)' } },
      el('div', { style: { minWidth: 0, flex: '1 1 320px' } },
        el('b', {}, entry.title),
        el('div', { style: { marginTop: 'var(--sp-2)' } }, badges)),
      actions);
  }

  /* پچ درجای کارت پس از mutation — خارج‌شدن از فیلتر وضعیت فعلی = همگام‌سازی بی‌صدا */
  function replaceEntry(updated) {
    if (!updated?.id || !body.isConnected) { refreshZone(); return; }
    items = items.map((r) => (r.id === updated.id ? updated : r));
    if (state.status && updated.status !== state.status) { refreshZone(); return; }
    const old = body.querySelector(`.lib-entry[data-id="${CSS.escape(String(updated.id))}"]`);
    if (!old) { refreshZone(); return; }
    const fresh = cardEl(updated);
    old.replaceWith(fresh);
    flashNode(fresh);
  }

  function buildPager() {
    const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
    const pager = el('div', { class: 'exb-pager' });
    if (state.page > 1) {
      pager.append(el('button', { class: 'btn btn--ghost btn--sm', onclick: () => { state.page -= 1; refreshZone(); } }, icon('chevR', 14), 'صفحهٔ قبل'));
    }
    pager.append(el('span', { class: 'exb-pager__label' }, `صفحهٔ ${fa(state.page)} از ${fa(totalPages)} — مجموع ${fa(total)} مدخل`));
    if (hasMore) {
      pager.append(el('button', { class: 'btn btn--ghost btn--sm', onclick: () => { state.page += 1; refreshZone(); } }, 'صفحهٔ بعد', icon('chevL', 14)));
    }
    return pager;
  }

  function drawList() {
    if (items.length === 0) {
      const filtered = state.status || state.targetKey || state.q;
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

  /* ── سربرگ و نوار فیلتر (یک‌بار مونت می‌شوند؛ mutationها فقط ناحیهٔ داده را تازه می‌کنند) ── */

  const head = el('div', { class: 'page-head' },
    el('div', {},
      el('div', { class: 'page-head__title' }, 'کتابخانهٔ مداخلات'),
      el('div', { class: 'page-head__desc' },
        'صفحهٔ مرجع هر هدف کاتالوگ: تدوین شش‌بخشی ← داوری همکار (داور ≠ مؤلف) ← انتشار نسخهٔ تغییرناپذیر؛ بازخورد میدان درمانگرها همین‌جا جمع می‌شود.')),
    el('div', { style: { display: 'flex', gap: 'var(--sp-2)', flexWrap: 'wrap' } },
      el('button', { class: 'btn btn--soft', onclick: () => openFeedbackInbox() }, icon('bell', 16), 'صندوق بازخورد'),
      el('button', { class: 'btn btn--primary', onclick: () => openEditor(null, { onSaved: () => refreshZone() }) }, icon('plus', 16), 'مدخل تازه')));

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
      refreshZone();
    }, 350);
  });

  const targetSel = el('select', { class: 'select', 'aria-label': 'فیلتر هدف' },
    el('option', { value: '' }, 'همهٔ هدف‌ها'),
    ...targets.map((t) => el('option', { value: t.key }, t.title)));
  targetSel.addEventListener('change', () => {
    state.targetKey = targetSel.value;
    state.page = 1;
    refreshZone();
  });

  const nav = el('div', { style: { display: 'flex', flexDirection: 'column', gap: 'var(--sp-2)', marginBottom: 'var(--sp-3)' } },
    chips,
    el('div', { class: 'exb-filters' }, search, targetSel));

  container.replaceChildren(head, nav, body);
  refreshZone();
}
