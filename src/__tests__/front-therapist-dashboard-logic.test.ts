import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { addDaysYmd, iranianWeekdayOfYmd } from '@core/shared';

const FRONT = join(__dirname, '../../public/assets/js');
const read = (p: string) => readFileSync(join(FRONT, p), 'utf8');

describe('داشبورد درمانگر — ممیزی پونی‌تیل دور ۵ @۱.۲۷.۱۱۸', () => {
  // @ts-ignore
  let D: typeof import('../../public/assets/js/views/dashboard.js');

  beforeAll(async () => {
    (globalThis as Record<string, unknown>).sessionStorage = {
      getItem: () => null, setItem: () => {}, removeItem: () => {}
    };
    // @ts-ignore
    D = await import('../../public/assets/js/views/dashboard.js');
  });
  afterAll(() => {
    delete (globalThis as Record<string, unknown>).sessionStorage;
  });

  it('weekDaysOf — هفت روز پیوسته از شنبه تا جمعه که روز داده‌شده را در بر می‌گیرد', () => {
    for (const ymd of ['2026-01-03', '2026-01-04', '2026-01-07', '2026-01-09', '2026-12-31', '2027-01-01']) {
      const days = D.weekDaysOf(ymd);
      expect(days).toHaveLength(7);
      expect(days).toContain(ymd);
      expect(iranianWeekdayOfYmd(days[0])).toBe(0);
      expect(iranianWeekdayOfYmd(days[6])).toBe(6);
      for (let i = 0; i < 7; i++) expect(days[i]).toBe(addDaysYmd(days[0], i));
    }
  });

  it('کاشی «گزارش جلسهٔ مانده» دیگر به بن‌بست روز کاری نمی‌رود: صف گزارش درجا روی اندپوینت سبک', () => {
    const dash = read('views/dashboard.js');
    const therapist = dash.slice(dash.indexOf('function therapistDashboard('), dash.indexOf('const CASE_KIND_CHIPS'));
    expect(therapist.length).toBeGreaterThan(1000);
    expect(therapist).not.toContain('#/working-day');
    expect(therapist).toContain("'/api/dashboard/attention'");
    expect(therapist).toContain('students/${target.studentId}/note`');
    expect(therapist).toContain('location.hash = `#/appointments?date=${ymd}`');
  });

  it('رفع باگ نوسازی: کاشی «همین حالا» بعد از ثبت حضور دوباره داده می‌گیرد و به حالت خطا نمی‌رود', () => {
    const dash = read('views/dashboard.js');
    expect(dash).not.toContain('buildTodayHero(zone, myStats, null');
    expect(dash.match(/fetchWeekAppts\(\)/g)?.length).toBeGreaterThanOrEqual(3);
  });

  it('نقش نادرست listitem روی دکمه‌ها حذف شد و خط جلسه‌ها گروهِ برچسب‌دار است', () => {
    for (const f of ['views/dashboard.js', 'views/student-profile.js']) {
      expect(read(f)).not.toContain("role: 'listitem'");
    }
    expect(read('views/dashboard.js')).toContain("{ class: 'day-line', role: 'group', 'aria-label': 'خط جلسات امروز' }");
    expect(read('views/student-profile.js')).toContain("{ class: 'sline', role: 'group', 'aria-label': 'خط جلسات دورهٔ درمان' }");
  });

  it('بج کارهای در انتظار با یک درخواست سبک رنگ می‌شود و برچسب اقدام بعدی یک منبع دارد', () => {
    expect(read('dock.js')).not.toContain('/api/dashboard/me');
    expect(read('app.js')).toContain("'/api/dashboard/attention'");
    for (const f of ['views/appointments.js', 'views/dashboard.js']) {
      expect(read(f)).toContain("import { NEXT_ACTION_LABELS } from '../next-action.js';");
      expect(read(f)).not.toContain('const NEXT_ACTION_LABELS');
    }
  });

  it('تقویم مقصد اصلی داک است و از «بیشتر» بیرون کشیده شده (۱.۲۷.۱۱۸)', () => {
    const dock = read('dock.js');
    expect(dock).toContain("{ hash: '#/appointments', label: 'تقویم', icon: 'calendar' }");
    const more = dock.slice(dock.indexOf('const MORE_ITEMS'));
    expect(more).not.toContain('#/appointments');
  });

  it('نمای پیش‌فرض تقویم در همهٔ صفحه‌ها و اندازه‌ها هفتگی است', () => {
    const appt = read('views/appointments.js');
    expect(appt).toContain("if (!state.viewMode) state.viewMode = 'week';");
    expect(appt).not.toContain("(coarse || narrow) ? 'day' : 'week'");
  });

  it('زیر تقویم درمانگر ماژول ارتباط با دانش‌آموز و خانواده می‌نشیند', () => {
    const appt = read('views/appointments.js');
    expect(appt).toContain('commZone.replaceChildren(commCard(appts ?? []))');
    expect(appt).toContain("'ارتباط با دانش‌آموز و خانواده'");
    expect(appt).toContain('callBadge(info.guardianPhone');
    expect(appt).toContain('openExerciseSendModal({ student: info })');
  });
});
