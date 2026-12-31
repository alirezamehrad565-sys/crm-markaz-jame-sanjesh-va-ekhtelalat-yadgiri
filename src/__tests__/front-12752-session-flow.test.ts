import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(__dirname, '../..');
const read = (p: string) => readFileSync(join(ROOT, p), 'utf8');

describe('موج ۲ — سرور', () => {
  const routes = read('src/application/student-timeline/routes.ts');
  const service = read('src/application/student-timeline/service.ts');
  const types = read('src/application/student-timeline/types.ts');

  it('q از route به فیلترها می‌رسد و در TimelineFilters تایپ دارد', () => {
    expect(routes).toContain("q: c.req.query('q') || undefined");
    expect(types).toContain('q?: string');
    expect(types).toContain('dueAt?: string | null');
    expect(types).toContain('open?: boolean');
  });

  it('رویدادهای پیگیری سررسید و باز/بسته می‌گیرند (از FOLLOWUP_OPEN_STATUSES موجود)', () => {
    expect(service).toContain('dueAt: fu.due_at, open');
    expect(service).toContain('(FOLLOWUP_OPEN_STATUSES as readonly string[]).includes(fu.status)');
  });
});

describe('موج ۲ — کلاینت', () => {
  const view = read('public/assets/js/views/student-profile.js');

  it('جست‌وجو با debounce ۳۰۰ms و حداقل ۲ نویسه — بدون endpoint تازه', () => {
    expect(view).toContain("placeholder: 'جست‌وجو در تاریخچه (عنوان، توضیح، ثبت‌کننده)…'");
    expect(view).toContain('state.q = v.length >= 2 ? v : null;');
    expect(view).toContain('if (state.q) query.q = state.q;');
  });

  it('صف پیگیری: ترتیب سررسیدی + بج سررسیده/باز + ثبت نتیجه با PATCH موجود', () => {
    expect(view).toContain('const queueMode = state.filter === \'followups\';');
    expect(view).toContain("'عقب‌افتاده'");
    expect(view).toContain("api.patch(`/api/followups/${e.ref?.id}`");
    expect(view).toContain("'ثبت نتیجه'");
  });

  it('برگه جلسه: «ادامه از جلسه قبل» با صفر fetch تازه و بدون حالت ساختگی — بالای تب جلسات (۱.۳۰.۱۹)', () => {
    expect([
      "const lastAppt = appointments\n      .filter((a) => Date.parse(a.startAt) <= Date.now() && a.myAttendance !== 'cancelled' && a.myAttendance !== 'absent')",
      'ادامه از جلسه قبل — ${formatJalaliDateTime(lastAppt.startAt)}',
      "'بدون گزارش ثبت‌شده'",
      "'ثبت گزارش جلسه قبل'",
      "class: 'sess-continue'"
    ].every((t) => view.includes(t))).toBe(true);
    /* تعریف‌نشدهٔ openRecords (کلیک ریل مراحل = ReferenceError) با حذف تب مسیر بالینی رفع شد */
    expect(['function buildSessionSheet()', 'openRecords()'].some((t) => view.includes(t))).toBe(false);
  });

  it('لندینگ نقش‌محور کلاسیک — دیپ‌لینک ?tab=/?filter= محترم؛ followups به فیلتر تاریخچه می‌رود (۱.۲۷.۷۱ — بازگشت به قرارداد ۱.۲۷.۵۷؛ ۱.۳۰.۱۹ بدون پرش خودکار به جلسات)', () => {
    expect(view).not.toContain('const isProfileOwner = () =>');
    expect(view).not.toContain("selectTab('sessions');\n      return;");
    expect(view).toContain("const requestedTab = ctx.query?.tab;");
    expect(view).toContain("selectTab(requestedTab ? normalizeTab(requestedTab) : 'info');");
    expect(view).not.toContain('computeDeskState');
    expect(view).not.toContain('STATION_ORDER');
    expect(view).not.toContain('landing.drawer');
  });

  it('جدیدها با seen-at محلی و بدون جدول/endpoint', () => {
    expect(view).toContain("const seenKey = `cs.profile.seen.${id}`;");
    expect(view).toContain('const isNewEvent = (e) => Boolean(seenAt && e.at > seenAt);');
    expect(view).toContain("'جدید'");
  });
});
