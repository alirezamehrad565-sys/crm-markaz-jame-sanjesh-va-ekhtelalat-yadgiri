/**
 * آزمون رفتاری منطق خالص کتابخانهٔ مداخلات — گام ۶ رودمپ فاز ۱
 * گیت‌های گردش (داور ≠ مؤلف، شش‌بخشی کامل، قفل نسخهٔ منتشرشده) هم قرارداد سرورند؛
 * پیش‌checkهای کلاینت باید همان حکم را تکرار کنند (الگوی front-exercises-logic.test.ts).
 */
import { describe, it, expect } from 'vitest';
// @ts-ignore — ماژول وانیل فرانت خارج از tsconfig است
import { STATUS_LABELS, SECTION_KEYS, SECTION_LABELS, missingSectionKeys, sectionProgress, isAuthor, canEditEntry, canReviewEntry, canPublishEntry, canSupersedeEntry, authorWaitsPeerReview, flowActionsFor, versionLabel, freshnessBadgeOf, openLibraryFeedbackModal } from '../../public/assets/js/views/intervention-library.js';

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

  it('canPublishEntry — فقط در داوریِ تأییدشده؛ canSupersedeEntry — فقط منتشرشده', () => {
    expect(canPublishEntry(entry({ status: 'in_review', reviewDecision: 'approved' }))).toBe(true);
    expect(canPublishEntry(entry({ status: 'in_review', reviewDecision: 'rejected' }))).toBe(false);
    expect(canPublishEntry(entry({ status: 'in_review', reviewDecision: null }))).toBe(false);
    expect(canPublishEntry(entry({ status: 'published', reviewDecision: 'approved' }))).toBe(false);
    expect(canSupersedeEntry(entry({ status: 'published' }))).toBe(true);
    expect(canSupersedeEntry(entry({ status: 'draft' }))).toBe(false);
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
    // منتشرشده: بازکردن نسخهٔ تازه + بازخورد + نسخه‌ها
    expect(flowActionsFor(entry({ status: 'published' }), author)).toEqual(['supersede', 'feedback', 'versions']);
    expect(flowActionsFor(entry({ status: 'published' }), peer)).toEqual(['supersede', 'feedback', 'versions']);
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
});
