import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
// @ts-ignore
import { GATE_GLOSS, SYNTHESIS_META, DIFF_META } from '../../public/assets/js/clinical-content.js';
// @ts-ignore
import { PROBE_V2_AREAS, PROBE_LIMITATION_FA } from '../../public/assets/js/profile/insights-cards.js';

const ROOT = join(import.meta.dirname, '../..');
const read = (p: string) => readFileSync(join(ROOT, p), 'utf8');

const insights = read('public/assets/js/clinical-insights.js');
const profile = read('public/assets/js/views/student-profile.js');
const cards = read('public/assets/js/profile/insights-cards.js');
const content = read('public/assets/js/clinical-content.js');
const formulation = read('public/assets/js/case-formulation.js');
const events = read('public/assets/js/case-events.js');

describe('مرج درخت دانش در گام ۵ — گیت سطح منبع', () => {
  it('بدنهٔ گام ۵ جایگاه data-dx-tree-slot را پس از کارت جمع‌بندی و پیش از جدول افتراق می‌سازد', () => {
    expect(insights).toContain("dataset: { dxTreeSlot: '1' }");
    expect(["host.querySelector('[data-dx-tree-slot]')", 'if (canSeeClinical) renderDxTreeSegment(box);'].every((t) => profile.includes(t))).toBe(true);
    const start = insights.lastIndexOf('needs: () => {');
    const needsBody = insights.slice(start, insights.indexOf('intervention: () => {', start));
    expect(needsBody.includes('synthesis) body.push(synthesis)')).toBe(true);
    const slotAt = needsBody.indexOf('dxTreeSlot');
    const diffAt = needsBody.indexOf('diffSection) body.push(diffSection)');
    expect(slotAt).toBeGreaterThan(-1);
    expect(diffAt).toBeGreaterThan(slotAt);
  });

  it('کارت مستقل درخت و سطوح کهنهٔ فرضیه حذف شده‌اند', () => {
    const gone = ['درخت تشخیص — نمای فرضیه‌ها و ارجاع‌ها', 'فرضیه‌ها — به ترتیب شواهد', 'لج فرضیه', 'renderFamilyGroup', 'hypothesisCard', 'HYP_LOG_META'];
    expect(gone.every((t) => !insights.includes(t) && !profile.includes(t))).toBe(true);
    expect(content.includes('HYP_LOG_META')).toBe(false);
  });

  it('سطوح نگه‌داشته‌شدهٔ گام ۵ سر جایشان است — جدول DSM، افتراق، شواهد موجود و پیوندها', () => {
    expect(['جدول ملاک‌های DSM-5-TR — چهارحالته', 'DIFF_META', 'seenChipsBlock', 'connectionsSection'].every((t) => insights.includes(t))).toBe(true);
  });
});

describe('رونویسهٔ جمع‌بندی — کپی کوتاه و انسانی', () => {
  it('بلاک «نزدیک‌ترین فرضیه سامانه» حذف و راهنمای توضیح اصلی بازنویسی شده است', () => {
    expect(SYNTHESIS_META.primaryHint).toBe('روایت خود شما از وضعیت دانش‌آموز');
    expect(SYNTHESIS_META.topHypothesis).toBeUndefined();
    expect(['نزدیک‌ترین فرضیه سامانه', 'clx-syn__tophypo', 'نمای اتم‌ها'].every((t) => !formulation.includes(t))).toBe(true);
    expect(['جزئیات شواهد', 'هنوز شواهدی برای جمع‌بندی نیست — با ثبت شرح‌حال، چک‌لیست‌ها و نتیجهٔ آزمون‌ها اینجا فعال می‌شود.'].every((t) => formulation.includes(t))).toBe(true);
  });

  it('عنوان افتراق، بج رقیب و واژه‌های تخصصی بازنویسی شده‌اند', () => {
    expect(DIFF_META.title).toBe('افتراق نارسایی‌های یادگیری — سه رقیب اصلی');
    expect(insights.includes("'رقیب نزدیک'")).toBe(true);
    expect(insights.includes('فرضیه رقیب — امتیاز')).toBe(false);
    expect(["'ثبت سنجش'", 'سنجش پیشروی'].every((t) => insights.includes(t))).toBe(true);
    expect(content.includes('اسنپ\u200cشات')).toBe(false);
    expect(insights.includes('اسنپ\u200cشات')).toBe(false);
  });

  it('پسوند «نسخهٔ دوم» از عنوان ابزارهای بازنشسته‌شدهٔ قدیم برداشته شده است', () => {
    expect(PROBE_V2_AREAS.map((a: { title: string }) => a.title))
      .toEqual(['آزمون کوتاه خواندن', 'آزمون کوتاه نوشتن', 'آزمون کوتاه حساب']);
    expect(insights.includes('آزمون‌های عملکرد مرکزی — نسخهٔ دوم')).toBe(false);
    expect(insights.includes('آزمون‌های عملکرد مرکزی')).toBe(true);
  });
});

describe('دکمه‌های آزمون عملکرد و هدر پرونده', () => {
  it('برچسب دکمهٔ کارت و سطر محدودیت تازه است', () => {
    expect(cards.includes("existing ? 'اجرای دوباره' : 'اجرای آزمون'")).toBe(true);
    expect(PROBE_LIMITATION_FA).toBe('نتیجه، تخمین داخلی است — رتبهٔ رسمی نیست');
    expect(insights.includes('حضوری و از خود کودک؛ اجرای دوباره آزاد است.')).toBe(true);
  });

  it('مودال اجرا تک‌مرحله‌ای با متن تازه مانده است — تاریخ اجرا همان‌جا گرفته می‌شود', () => {
    expect(cards.includes('— اجرای دوباره')).toBe(false);
    expect(cards.includes('اگر اجرا در روز دیگری بوده، تاریخش را وارد کنید.')).toBe(true);
    expect(insights.includes('openProbeV2RunModal({ area: nextProbe, student, onDone: refresh })')).toBe(true);
    expect(GATE_GLOSS.skills.learningActionLabel).toBe('اجرای آزمون عملکرد');
  });

  it('دکمهٔ هدر پرونده «ثبت رویداد تازه» با اندازهٔ یکنواخت است و کشو ارسال با بله سر جایش است', () => {
    expect(profile.includes("'ثبت رویداد تازه'")).toBe(true);
    expect(profile.includes('ثبت رویداد پرونده')).toBe(false);
    expect(profile.includes("class: 'btn btn--primary btn--sm', type: 'button', onclick: () => openCaseEventForm({ student, onSaved: onCaseEventSaved })")).toBe(true);
    expect(profile.includes('openChecklistSendModal({ student, onSent: onCaseEventSaved })')).toBe(true);
  });
});

describe('ارسال چک‌لیست با مودال اختصاصی', () => {
  it('CTA گام ۳ و دکمهٔ نوار تفسیر هر دو openChecklistSendModal را باز می‌کنند', () => {
    expect(GATE_GLOSS.behavioral.actionLabel).toBe('ارسال چک‌لیست به خانواده یا معلم');
    expect(insights.split('openChecklistSendModal({ student, onSent: refresh })').length - 1).toBe(2);
    expect(['onlyKeys: [...SCREEN_KEYS, ...SPECIFIC_KEYS]', 'چک‌لیست‌های خانواده و معلم‌محور'].every((t) => !insights.includes(t))).toBe(true);
  });

  it('متن مودال ارسال کوتاه شده است — برچسب و راهنمای جدا، گیرنده‌ها دست‌نخورده', () => {
    expect([
      "label: 'قالب چک‌لیست'",
      'گزینه‌های مناسب بر اساس برچسب‌های دانش‌آموز پیشنهاد شده است.',
      "label: 'انتخاب معلم'",
      'هر معلم لینک مستقل خودش را می‌گیرد',
      'افزودن معلم تازه',
      'کلاس/درس — اختیاری (مثل «چهارم ب، ریاضی»)',
      "label: 'راه ارتباطی معلم — اختیاری'",
      'خانواده (ولیّ‌های متصل بله)',
      'معلم کلاس (چت متصل کلاس)',
      'خانواده و معلم'
    ].every((t) => events.includes(t))).toBe(true);
    expect(events.includes('\uFF0B')).toBe(false);
  });
});
