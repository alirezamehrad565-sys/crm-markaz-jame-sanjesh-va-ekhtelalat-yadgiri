/**
 * آزمون رفتاری منطق خالص کتابخانهٔ مداخلات — گام ۶ رودمپ فاز ۱
 * گیت‌های گردش (داور ≠ مؤلف، شش‌بخشی کامل، قفل نسخهٔ منتشرشده) هم قرارداد سرورند؛
 * پیش‌checkهای کلاینت باید همان حکم را تکرار کنند (الگوی front-exercises-logic.test.ts).
 */
import { describe, it, expect } from 'vitest';
// @ts-ignore — ماژول وانیل فرانت خارج از tsconfig است
import { STATUS_LABELS, SECTION_KEYS, SECTION_LABELS, missingSectionKeys, sectionProgress, editorDirty, isAuthor, canEditEntry, canReviewEntry, canPublishEntry, canSupersedeEntry, authorWaitsPeerReview, flowActionsFor, versionLabel, freshnessBadgeOf, nextRadioIndex, openLibraryFeedbackModal, parseLibraryHash, renderEntryReader, renderLibraryEntryPage, libraryTabOf, readingRoomRows } from '../../public/assets/js/views/intervention-library.js';

const author = { staffId: 'staff-a', role: 'therapist' };
const peer = { staffId: 'staff-b', role: 'therapist' };
const boss = { staffId: 'staff-m', role: 'manager' };

const entry = (over = {}) => ({
  id: 'e1',
  status: 'draft',
  createdBy: 'staff-a',
  version: 1,
  publishedVersion: null,
  reviewDecision: null,
  sections: {},
  references: [],
  ...over
});

describe('منطق خالص کتابخانهٔ مداخلات (intervention-library.js — behavioral)', () => {
  it('قرارداد شش‌بخشی — شش کلید با برچسب فارسی، و چهار وضعیت با برچسب', () => {
    expect(SECTION_KEYS).toEqual(['what', 'when', 'assess', 'how', 'progress', 'family']);
    expect(SECTION_LABELS.what).toBe('این مداخله چیست؟');
    expect(SECTION_LABELS.family).toBe('خانه و کلاس چه‌کار کنند؟');
    expect(Object.keys(SECTION_LABELS)).toEqual(SECTION_KEYS);
    expect(STATUS_LABELS).toEqual({ draft: 'پیش‌نویس', in_review: 'در داوری', published: 'منتشرشده', archived: 'آرشیو' });
  });

  it('missingSectionKeys/sectionProgress — آینهٔ requireCompleteSections سرور: متن trimشدهٔ غیرخالی حکم دارد', () => {
    expect(missingSectionKeys({})).toEqual(SECTION_KEYS);
    expect(missingSectionKeys(null)).toEqual(SECTION_KEYS);
    expect(missingSectionKeys({ what: '   ' })).toContain('what'); // فقط فاصله = خالی
    const full = { what: 'x', when: 'y', assess: 'z', how: 'w', progress: 'p', family: 'f' };
    expect(missingSectionKeys(full)).toEqual([]);
    const half = { what: 'متن', when: '  ', assess: 'متن' };
    const prog = sectionProgress(half);
    expect(prog.filled).toBe(2);
    expect(prog.total).toBe(6);
    expect(prog.missing).toEqual(['when', 'how', 'progress', 'family']);
  });

  it('isAuthor/canEditEntry — ویرایش فقط پیش‌نویس + مؤلف خودش یا مدیر', () => {
    expect(isAuthor(entry(), author)).toBe(true);
    expect(isAuthor(entry(), peer)).toBe(false);
    expect(canEditEntry(entry({ status: 'draft', createdBy: 'staff-a' }), author)).toBe(true);
    expect(canEditEntry(entry({ status: 'draft' }), boss)).toBe(true); // مدیر غیرمؤلف هم می‌تواند
    expect(canEditEntry(entry({ status: 'draft' }), peer)).toBe(false);
    expect(canEditEntry(entry({ status: 'in_review' }), author)).toBe(false); // در داوری قفل است
    expect(canEditEntry(entry({ status: 'in_review' }), boss)).toBe(false);
    expect(canEditEntry(entry({ status: 'published' }), author)).toBe(false); // نسخهٔ منتشرشده قفل است
  });

  it('canReviewEntry — گیت داور ≠ مؤلف (G2): هر همکار به‌جز مؤلف، فقط در وضعیت در داوری', () => {
    expect(canReviewEntry(entry({ status: 'in_review' }), peer)).toBe(true);
    expect(canReviewEntry(entry({ status: 'in_review' }), boss)).toBe(true);
    expect(canReviewEntry(entry({ status: 'in_review' }), author)).toBe(false); // داور نمی‌تواند مؤلف باشد
    expect(canReviewEntry(entry({ status: 'draft' }), peer)).toBe(false);
    expect(canReviewEntry(entry({ status: 'published' }), peer)).toBe(false);
  });

  it('canPublishEntry — فقط در داوریِ تأییدشده؛ canSupersedeEntry — منتشرشده + مؤلف/مدیر (آینهٔ assertEditor سرور)', () => {
    expect(canPublishEntry(entry({ status: 'in_review', reviewDecision: 'approved' }))).toBe(true);
    expect(canPublishEntry(entry({ status: 'in_review', reviewDecision: 'rejected' }))).toBe(false);
    expect(canPublishEntry(entry({ status: 'in_review', reviewDecision: null }))).toBe(false);
    expect(canPublishEntry(entry({ status: 'published', reviewDecision: 'approved' }))).toBe(false);
    // شکل قدیمی (بدون user): فقط گیت وضعیت
    expect(canSupersedeEntry(entry({ status: 'published' }))).toBe(true);
    expect(canSupersedeEntry(entry({ status: 'draft' }))).toBe(false);
    // با user: مؤلف و مدیر مجاز؛ همکار غیرمؤلف ممنوع (تلهٔ supersede — پیش‌نویسی که نمی‌تواند ویرایشش کند)
    expect(canSupersedeEntry(entry({ status: 'published' }), author)).toBe(true);
    expect(canSupersedeEntry(entry({ status: 'published' }), boss)).toBe(true);
    expect(canSupersedeEntry(entry({ status: 'published' }), peer)).toBe(false);
    expect(canSupersedeEntry(entry({ status: 'draft' }), author)).toBe(false);
    expect(canSupersedeEntry(null, author)).toBe(false);
  });

  it('authorWaitsPeerReview — مؤلفِ در داوریِ بی‌نتیجه فقط پیام انتظار می‌بیند؛ پس از تأیید منتظر نمی‌ماند', () => {
    expect(authorWaitsPeerReview(entry({ status: 'in_review' }), author)).toBe(true);
    expect(authorWaitsPeerReview(entry({ status: 'in_review', reviewDecision: 'approved' }), author)).toBe(false);
    expect(authorWaitsPeerReview(entry({ status: 'in_review', reviewDecision: 'rejected' }), author)).toBe(false);
    expect(authorWaitsPeerReview(entry({ status: 'in_review' }), peer)).toBe(false);
  });

  it('flowActionsFor — کلیدهای دکمهٔ گردش به تفکیک وضعیت و نسبت مؤلف/داور', () => {
    // پیش‌نویس: مؤلف و مدیر → ویرایش + ارسال به داوری؛ همکار دیگر → هیچ
    expect(flowActionsFor(entry({ status: 'draft' }), author)).toEqual(['edit', 'submit']);
    expect(flowActionsFor(entry({ status: 'draft' }), boss)).toEqual(['edit', 'submit']);
    expect(flowActionsFor(entry({ status: 'draft' }), peer)).toEqual([]);
    // در داوری: مؤلف بی‌نتیجه → هیچ (فقط پیام)؛ داور → داوری
    expect(flowActionsFor(entry({ status: 'in_review' }), author)).toEqual([]);
    expect(flowActionsFor(entry({ status: 'in_review' }), peer)).toEqual(['review']);
    // تأییدشده: دکمهٔ انتشار برای همه (مؤلف و داور) + داوری مجدد برای غیرمؤلف
    expect(flowActionsFor(entry({ status: 'in_review', reviewDecision: 'approved' }), author)).toEqual(['publish']);
    expect(flowActionsFor(entry({ status: 'in_review', reviewDecision: 'approved' }), peer)).toEqual(['review', 'publish']);
    // منتشرشده: مؤلف/مدیر → نسخهٔ تازه + بازخورد + نسخه‌ها؛ همکار غیرمؤلف → بازخورد + نسخه‌ها (بدون supersede)
    expect(flowActionsFor(entry({ status: 'published' }), author)).toEqual(['supersede', 'feedback', 'versions']);
    expect(flowActionsFor(entry({ status: 'published' }), boss)).toEqual(['supersede', 'feedback', 'versions']);
    expect(flowActionsFor(entry({ status: 'published' }), peer)).toEqual(['feedback', 'versions']);
    // آرشیو/بدون کاربر → هیچ
    expect(flowActionsFor(entry({ status: 'archived' }), author)).toEqual([]);
    expect(flowActionsFor(entry(), null)).toEqual([]);
  });

  it('versionLabel — پیش‌نویس v۱؛ منتشرشده v=۲ (با ارقام فارسی و fallback نسخهٔ جاری)', () => {
    expect(versionLabel(entry({ status: 'draft', version: 1 }))).toBe('v۱');
    expect(versionLabel(entry({ status: 'in_review', version: 3 }))).toBe('v۳');
    expect(versionLabel(entry({ status: 'published', version: 2, publishedVersion: 2 }))).toBe('v=۲');
    expect(versionLabel(entry({ status: 'published', version: 2, publishedVersion: null }))).toBe('v=۲'); // fallback
    expect(versionLabel(entry({ status: 'draft' }))).toBe('v۱'); // نسخهٔ غایب → ۱
    expect(versionLabel(null)).toBe('');
  });

  it('openLibraryFeedbackModal — export سطح فایل است (مصرف lazy پنل جلسات پرونده برای حلقهٔ بازخورد)', () => {
    expect(typeof openLibraryFeedbackModal).toBe('function');
  });

  it('freshnessBadgeOf — stale پاسخ سرور حکم دارد؛ وگرنه ageDays > staleAfterDays (پیش‌فرض ۱۸۰) کهنه می‌کند', () => {
    // بج کهنه با کلاس هشدار موجود + آستانهٔ شش‌ماهه در متن با ارقام فارسی
    const staleByFlag = freshnessBadgeOf({ stale: true, ageDays: 10, staleAfterDays: 180 });
    expect(staleByFlag.cls).toBe('badge--warning');
    expect(staleByFlag.label).toBe('کهنه — بیش از ۱۸۰ روز از انتشار');
    // بدون فلگ stale: سنِ بیشتر از آستانه = کهنه
    const staleByAge = freshnessBadgeOf({ ageDays: 200 });
    expect(staleByAge.cls).toBe('badge--warning');
    expect(staleByAge.label).toBe('کهنه — بیش از ۱۸۰ روز از انتشار');
    // مرز آستانه: ۱۸۰ روز = به‌روز (سرور: stale فقط با ageDays > 180)
    const atLimit = freshnessBadgeOf({ ageDays: 180 });
    expect(atLimit.cls).toBe('badge--success');
    expect(atLimit.label).toBe('به‌روز — ۱۸۰ روز از انتشار');
    // به‌روز با عمر فارسی‌شده
    const fresh = freshnessBadgeOf({ stale: false, ageDays: 45 });
    expect(fresh.cls).toBe('badge--success');
    expect(fresh.label).toBe('به‌روز — ۴۵ روز از انتشار');
    // آستانهٔ سفارشی از staleAfterDays پاسخ پشتوانه
    expect(freshnessBadgeOf({ ageDays: 100, staleAfterDays: 90 }).label).toBe('کهنه — بیش از ۹۰ روز از انتشار');
    // سنِ صفر هم به‌روز است؛ ورودی بی‌سن/نامعتبر → فقط «به‌روز»
    expect(freshnessBadgeOf({ ageDays: 0 }).label).toBe('به‌روز — ۰ روز از انتشار');
    expect(freshnessBadgeOf({})).toEqual({ label: 'به‌روز', cls: 'badge--success' });
    expect(freshnessBadgeOf({ ageDays: -3 })).toEqual({ label: 'به‌روز', cls: 'badge--success' });
    expect(freshnessBadgeOf({ ageDays: 'نامعتبر' })).toEqual({ label: 'به‌روز', cls: 'badge--success' });
    expect(freshnessBadgeOf(null)).toEqual({ label: 'به‌روز', cls: 'badge--success' });
  });

  it('editorDirty — مقایسهٔ trimشدهٔ snapshot ویرایشگر: عنوان + شش بخش + ارجاع‌ها', () => {
    const snap = { title: 'مداخلهٔ آگاهی واجی', sections: { what: 'متن اول', when: '  ' }, references: ['Adams et al. (2018)'] };
    // عین هم → خیر؛ فقط تفاوت در فاصلهٔ ابتدا/انتها → خیر (trim حکم دارد)
    expect(editorDirty(snap, snap)).toBe(false);
    expect(editorDirty(snap, { ...snap, title: '  مداخلهٔ آگاهی واجی ' })).toBe(false);
    expect(editorDirty(snap, { ...snap, sections: { what: 'متن اول ', when: '' } })).toBe(false);
    expect(editorDirty(snap, { ...snap, references: ['  Adams et al. (2018) '] })).toBe(false);
    // عنوان/بخش/ارجاعِ واقعاً متفاوت → بله
    expect(editorDirty(snap, { ...snap, title: 'عنوان دیگر' })).toBe(true);
    expect(editorDirty(snap, { ...snap, sections: { ...snap.sections, how: 'تازه' } })).toBe(true);
    expect(editorDirty(snap, { ...snap, sections: { what: 'متن دوم' } })).toBe(true);
    expect(editorDirty(snap, { ...snap, references: [] })).toBe(true);
    expect(editorDirty(snap, { ...snap, references: ['Adams et al. (2018)', 'دوم'] })).toBe(true);
    // ارجاعِ خالی/فاصله‌ای نادیده — هم‌قرارداد ذخیره که آن را فیلتر می‌کند
    expect(editorDirty(snap, { ...snap, references: ['Adams et al. (2018)', '   '] })).toBe(false);
    // غایب/نامعتبر = خالی — snapshot ناقص مثل فرم خالی حکم می‌شود
    expect(editorDirty(snap, {})).toBe(true);
    expect(editorDirty(null, {})).toBe(false);
    expect(editorDirty(undefined, undefined)).toBe(false);
    expect(editorDirty({}, { sections: { what: '   ' } })).toBe(false);
    expect(editorDirty({}, { references: ['x'] })).toBe(true);
  });

  it('nextRadioIndex — roving رادیوگروه با معنای RTL (چپ = بعدی) و Home/End؛ کلید بی‌اثر → -1', () => {
    // RTL: ArrowLeft جلو می‌رود، ArrowRight عقب — هم‌پایهٔ tablist در ui.js (چپ = بعدی)
    expect(nextRadioIndex(3, 0, 'ArrowLeft', true)).toBe(1);
    expect(nextRadioIndex(3, 2, 'ArrowLeft', true)).toBe(0); // wrap
    expect(nextRadioIndex(3, 0, 'ArrowRight', true)).toBe(2);
    expect(nextRadioIndex(3, 1, 'ArrowRight', true)).toBe(0);
    // LTR: برعکس
    expect(nextRadioIndex(3, 0, 'ArrowRight', false)).toBe(1);
    expect(nextRadioIndex(3, 2, 'ArrowRight', false)).toBe(0);
    expect(nextRadioIndex(3, 0, 'ArrowLeft', false)).toBe(2);
    // Home/End مستقل از جهت
    expect(nextRadioIndex(3, 2, 'Home', true)).toBe(0);
    expect(nextRadioIndex(3, 0, 'End', false)).toBe(2);
    // کلید بی‌اثر → -1 (فراخوان preventDefault نمی‌کند)
    expect(nextRadioIndex(3, 1, 'ArrowUp', true)).toBe(-1);
    expect(nextRadioIndex(3, 1, 'Enter', false)).toBe(-1);
    // ورودی نامعتبر: ایندکس بیرون بازه/غیرعدد → کلمپ به ۰؛ شمار صفر/منفی → -1
    expect(nextRadioIndex(3, 99, 'ArrowLeft', true)).toBe(1);
    expect(nextRadioIndex(3, -5, 'ArrowRight', true)).toBe(2);
    expect(nextRadioIndex(3, NaN, 'ArrowLeft', true)).toBe(1);
    expect(nextRadioIndex(0, 0, 'ArrowLeft', true)).toBe(-1);
    expect(nextRadioIndex(-1, 0, 'Home')).toBe(-1);
  });

  it('parseLibraryHash — الگوهای روت کتابخانه: فهرست، مدخل با کلید پایدار، query و نامعتبر', () => {
    // فهرست — با و بدون query
    expect(parseLibraryHash('#/library')).toEqual({ listQuery: {} });
    expect(parseLibraryHash('#/library?status=published&target_key=reading&q=آگاهی')).toEqual({ listQuery: { status: 'published', target_key: 'reading', q: 'آگاهی' } });
    // مدخل با کلید پایدار lib-<target>-<۸> — query پس از کلید نادیده گرفته می‌شود
    expect(parseLibraryHash('#/library/lib-dyslexia-1a2b3c4d')).toEqual({ key: 'lib-dyslexia-1a2b3c4d' });
    expect(parseLibraryHash('#/library/lib-x-123?tab=1')).toEqual({ key: 'lib-x-123' });
    // نامعتبر: نمای دیگر، کلید خالی، عمق اضافه، پیشوند مشابه، تهی/null
    expect(parseLibraryHash('#/students/5')).toBeNull();
    expect(parseLibraryHash('#/library/')).toBeNull();
    expect(parseLibraryHash('#/library/a/b')).toBeNull();
    expect(parseLibraryHash('#/libraryfoo')).toBeNull();
    expect(parseLibraryHash('')).toBeNull();
    expect(parseLibraryHash(null)).toBeNull();
  });

  it('renderEntryReader/renderLibraryEntryPage — export سطح فایل با قرارداد P0 (entry, { container, contextBack }) برای مصرف import داینامیک مودال بالینی', () => {
    // محیط تست node است (بدون DOM) — مثل openLibraryFeedbackModal فقط امضای سطح فایل گارد می‌شود؛
    // رندر واقعی ریدر (el/skeleton) در گیت e2e/دستی است.
    expect(typeof renderEntryReader).toBe('function');
    expect(typeof renderLibraryEntryPage).toBe('function');
  });

  it('libraryTabOf — اعتبارسنجی نرم تب hash query: فقط reading معنا دارد؛ غایب/نامعتبر پیش‌فرض workshop', () => {
    expect(libraryTabOf({ tab: 'reading' })).toBe('reading');
    expect(libraryTabOf({})).toBe('workshop'); // بدون tab — پیش‌فرض رفتار مدیریتی فعلی
    expect(libraryTabOf({ tab: 'garbage' })).toBe('workshop'); // نرم — بدون ردّ سختِ لینک بیرونی
    expect(libraryTabOf(null)).toBe('workshop');
  });

  it('readingRoomRows — فقط published، تازه‌تر اول، نگاشت خواندنی سطر با بج کهنگی freshnessBadgeOf', () => {
    const NOW = Date.parse('2026-11-30T00:00:00Z');
    const DAY = 86400000;
    const rows = readingRoomRows([
      entry({ status: 'draft', updatedAt: new Date(NOW - DAY).toISOString() }), // غیرمنتشره حذف می‌شود
      entry({ key: 'lib-x-old', status: 'published', version: 1, publishedVersion: 1, title: 'قدیمی', targetTitle: 'روان‌خوانی', references: ['a', 'b'], publishedAt: new Date(NOW - 200 * DAY).toISOString() }),
      entry({ key: 'lib-x-new', status: 'published', version: 2, publishedVersion: 2, title: 'تازه', targetTitle: 'آگاهی واجی', references: ['a'], publishedAt: new Date(NOW - 100 * DAY).toISOString() })
    ], NOW);
    expect(rows.map((r: { key: string }) => r.key)).toEqual(['lib-x-new', 'lib-x-old']); // تازه‌تر اول
    expect(rows[0]).toEqual({ key: 'lib-x-new', title: 'تازه', targetLabel: 'آگاهی واجی', version: 'v=۲', referencesCount: 1, badge: { label: 'به‌روز — ۱۰۰ روز از انتشار', cls: 'badge--success' } });
    expect(rows[1].badge.cls).toBe('badge--warning'); // ۲۰۰ روز از انتشار > آستانهٔ ۱۸۰ روز
    expect(readingRoomRows(null)).toEqual([]);
  });
});
