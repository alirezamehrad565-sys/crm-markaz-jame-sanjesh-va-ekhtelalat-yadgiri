import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(__dirname, '../..');
const read = (p: string) => readFileSync(join(ROOT, p), 'utf8');

describe('موج B — فلوی جلسه', () => {
  const view = read('public/assets/js/views/student-profile.js');
  const ce = read('public/assets/js/case-events.js');

  it('پرونده فقط ارجاع می‌فرستد؛ حل فیلدها در کتابخانه انواع است', () => {
    expect(view).toContain('previousSessionEvent');
    expect(view).toContain('{ eventTypeId: ev.eventTypeId, at: ev.occurredAt ?? ev.createdAt, payload: ev.payload ?? {} }');
    expect(ce).toContain('previousEventRef = null');
    expect(ce).toContain('const t = types.find((x) => x.id === previousEventRef.eventTypeId) ?? null;');
  });

  it('بلوک ادامه از جلسه قبل: پیش‌نمایش + بردن مقادیر فقط به فیلدهای خالی', () => {
    expect(ce).toContain("'بردن مقادیر جلسه قبل به فرم'");
    expect(ce).toContain('ادامه از جلسه قبل — ');
    expect(ce).toContain('if (!input || input.value) continue;');
    expect(ce).toContain('در گزارش قبلی پاسخی ثبت نشده بود.');
  });

  it('فرم مستقیم از خانه جلسات؛ انتخاب‌گر ثانویه در خود فرم (نقد §۶ — قرارداد کلاسیک ۱.۲۷.۵۷ — ۱.۲۷.۷۱)', () => {
    expect((view.match(/previousEventRef: previousSessionEvent\(/g) ?? []).length).toBe(2);
    const form = read('public/assets/js/case-events.js');
    expect(form).toContain('defaultTypeId = null, defaultTypeKey = null');
    expect(form).toContain('pickerTitle = null');
    expect(form).toContain('defaultTypeId');
  });

  it('فصل جاری در کارت وضعیت — یک منبع با فصل‌بندی تاریخچه، بعد از رسیدن داده', () => {
    expect(view).toContain('مرحله جاری: ${chapterLabelOf(timeline.meta.chapters.at(-1))}');
    expect(view).toContain('const chapterLabelOf = (ch) => {');
    expect(view).toContain('auxDone && Array.isArray(timeline?.meta?.chapters) && timeline.meta.chapters.length > 0');
  });

  it('ارجاع جلسه قبل مستقل از ترتیب نوبت‌ها و با فیلد زمان درست (E2E: occurredAt نه at)', () => {
    expect(view).toContain('Date.parse(a.startAt) < Date.parse(cur.startAt)');
    expect(view).toContain('at: ev.occurredAt ?? ev.createdAt');
    expect(view).not.toContain('at: ev.at,');
  });
});

describe('موج C — گزارش قطعی (۱.۳۰.۱۹: در ماژول مشترک report-snapshot.js)', () => {
  const view = read('public/assets/js/report-snapshot.js');
  const css = read('public/assets/css/views.css');

  it('چاپ A4 از snapshot: snapshot-first، سربرگ سند، پاکسازی پس از چاپ', () => {
    expect(view).toContain("export function printSnapshot(student, rec, variant, contentNode)");
    expect(view).toContain('contentNode.cloneNode(true)');
    expect(view).toContain("'چاپ A4'");
    expect(view).toContain("icon('printer', 14)");
    expect(css).toContain('#print-root');
    /* پنهان‌سازی چاپ سند گیت‌دار است (body.printing-doc) — قاعدهٔ بی‌شرط قبلی چاپ
       نمای صفحه (آمار دوره و بقیه) را صفحهٔ سفید می‌کرد */
    expect(css).toContain('body.printing-doc > *:not(#print-root) { display: none !important; }');
    expect(view).toContain("document.body.classList.add('printing-doc')");
    expect(view).toContain("document.body.classList.remove('printing-doc')");
  });

  it('پیش‌نمایش پیش از صدور: بج وضعیت با برچسب فارسی هم‌منبع + شمار جلسات مسیر', () => {
    expect(view).toContain('PATH_STATUS_LABEL[p.status] ?? p.status');
    expect(view).toContain('جلسه ثبت‌شده در این مسیر');
    expect(view).not.toContain('statusBadge(p.status)');
    expect(view).not.toContain("[p.templateTitle, p.status].filter(Boolean).join(' — ')");
  });
});
