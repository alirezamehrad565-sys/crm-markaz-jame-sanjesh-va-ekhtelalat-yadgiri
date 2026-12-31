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

  it('کاشی «گزارش جلسه مانده» دیگر به بن‌بست روز کاری نمی‌رود: صف گزارش درجا روی اندپوینت سبک (۱.۳۰.۱۹: در «کارهای امروز»)', () => {
    const dash = read('views/dashboard.js');
    const therapist = dash.slice(dash.indexOf('function therapistDashboard('), dash.indexOf('async function officeDashboard('));
    expect(therapist.length).toBeGreaterThan(1000);
    expect(therapist).not.toContain('#/working-day');
    expect(therapist).toContain("'/api/dashboard/attention'");
    expect(therapist).toContain('openCaseEventForm');
    expect(therapist).not.toContain('/note`');
    /* «مشاهده در تقویم» به همین نوبت می‌رود (date+focus) — نه به صفحهٔ کلی تقویم */
    expect(therapist).toContain('location.hash = `#/appointments?date=${tehranYmdOfIso(focus.a.startAt)}&focus=${focus.a.id}`');
    expect(therapist).not.toContain("title: 'مشاهده در تقویم نوبت‌ها', onclick: () => { location.hash = '#/appointments'; }");
  });

  it('بازطراحی «امروز» ۱.۳۰.۱۹ — سه لایهٔ اکنون/کارهای امروز/پرونده‌های من؛ کارت‌های بی‌کاربرد حذف شدند (سیم‌کشی منبع)', () => {
    const dash = read('views/dashboard.js');
    const therapist = dash.slice(dash.indexOf('function therapistDashboard('), dash.indexOf('async function officeDashboard('));
    expect(["push(todayQueueCard(container, myStats, onReportSaved), 'w6')", "push(myCasesCard(myStats, weekP), 'w6')", "el('div', { class: 'page-head__title' }, 'امروز')"].every((t) => therapist.includes(t))).toBe(true);
    expect(['studentQuickSearch', "'هفته من'", "'شروع سریع طرح SLD'", 'tdash-quick', 'weekStripCard'].some((t) => dash.includes(t))).toBe(false);
    expect(["title: 'کارهای امروز'", "dataset: { missingReportsTile: '1' }", 'node.repaintQueue = (data) =>'].every((t) => dash.includes(t))).toBe(true);
    expect(["title: 'پرونده‌های من'", 'myCaseLines(rows, weekRows)'].every((t) => dash.includes(t))).toBe(true);
    expect(dash.includes("title: 'پرونده‌های اخیر'")).toBe(false);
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
    expect(read('views/student-profile.js')).toContain("{ class: 'sline', role: 'group', 'aria-label': 'خط جلسات دوره درمان' }");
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

  it('نمای پیش‌فرض تقویم در همه صفحه‌ها و اندازه‌ها هفتگی است', () => {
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

describe('موج ۱.۲۸.۵ — رفرش هدفمند پس از ذخیره گزارش و a11y چیپ‌ها و کاشی امتیاز', () => {
  it('ذخیره گزارش جلسه داشبورد را کامل دوباره نمی‌سازد — بج کاشی با اندپوینت سبک هدفمند نوسازی می‌شود', () => {
    const dash = read('views/dashboard.js');
    expect(dash).toContain('function refreshMissingReportsBadge(container)');
    expect(dash).toContain("dataset: { missingReportsTile: '1' }");
    expect(dash).toMatch(/refreshMissingReportsBadge[\s\S]*?\/api\/dashboard\/attention/);
    const onReportSaved = dash.slice(dash.indexOf('const onReportSaved'), dash.indexOf('const heroZone'));
    expect(onReportSaved).toContain('refreshMissingReportsBadge');
    expect(onReportSaved).not.toContain('renderDashboard');
    const queue = dash.slice(dash.indexOf('function todayQueueCard('), dash.indexOf('function myCasesCard('));
    expect(queue).not.toContain('renderDashboard');
    expect(queue).toContain('onReportSaved');
    expect(queue).toContain('openCaseEventForm');
    /* نوسازی صف با همان اندپوینت سبک — نه بازسازی داشبورد */
    expect(dash).toMatch(/refreshMissingReportsBadge[\s\S]*?tile\.repaintQueue\?\.\(/);
  });

  it('چیپ‌های دو مودال نوبت وضعیت aria-pressed صادقانه دارند — هم‌گام با کلاس is-active', () => {
    const appt = read('views/appointments.js');
    expect(appt.match(/chip\.setAttribute\('aria-pressed', String\(on\)\);/g)?.length).toBe(3);
    const assess = appt.slice(appt.indexOf("'aria-label': 'درمانگران درگیر' }"), appt.indexOf('function openAssessmentBlockDetailModal'));
    expect(assess).toContain("chip.setAttribute('aria-pressed', String(on));");
    expect(assess).toContain("'aria-pressed': 'false',");
    const duration = appt.slice(appt.indexOf('chipBox = el'), appt.indexOf('const typeSelect = sessionTypeField()'));
    expect(duration).toContain("chip.setAttribute('aria-pressed', String(on));");
  });

  it('کاشی «امتیاز کل شما» با الگوی linkable کیبوردی است — بدون onclick خام', () => {
    const dash = read('views/dashboard.js');
    expect(dash).toMatch(/return linkable\(\s*\n\s*el\(\s*\n\s*'div',\s*\n\s*\{ class: 'hero-score'/);
    expect(dash).toContain("    '#/reports'\n  );\n}");
    expect(dash).not.toContain("title: 'جزئیات در گزارش دوره', onclick");
  });

  it('مودال «حسابرسی موردی» روی قرارداد formModal است — برچسب for خودکار، کلید switch و بازماندن در خطا', () => {
    const dash = read('views/dashboard.js');
    const audit = dash.slice(dash.indexOf('function openCaseAuditModal()'));
    expect(audit).toContain('formModal({');
    expect(audit).toContain("type: 'switch'");
    expect(audit).toContain("submitLabel: 'ثبت حسابرسی'");
    expect(audit).toContain("if (v.student_id.length < 8) throw new Error");
    expect(audit).not.toContain('saveBtn.addEventListener');
    expect(audit).not.toContain('fidelity-row');
    expect(audit).not.toContain('openModal({');
  });

  it('جست‌وجوی دانش‌آموز ۱.۳۰.۱۹ — کارت «جست‌وجوی سریع» داشبورد حذف شد؛ جست‌وجوی تاپ‌بار/Ctrl+K (پالت سراسری) همان کار را می‌کند', () => {
    const dash = read('views/dashboard.js');
    expect(dash).not.toContain('studentQuickSearch');
    expect(dash).not.toContain("'جست‌وجوی دانش‌آموزان من'");
    const app = read('app.js');
    expect(app).toContain("document.getElementById('topbar-search-btn')?.addEventListener('click', lazySearch)");
    const gs = read('global-search.js');
    expect(gs).toContain("api.get(`/api/search?q=${encodeURIComponent(q)}`)");
    expect(gs).toContain("String(e.key).toLowerCase() === 'k'");
  });
});

describe('موج ۱.۳۰.۱۶ — دک درمانگر به سبک تلگرام: پرش ایکون و منوی سریع فشار طولانی', () => {
  it('پرش ایکون با WAAPI و گارد حرکت‌کاهشی اجرا می‌شود — نه transition CSS روی transform', () => {
    const dock = read('dock.js');
    expect(dock).toContain('import { el, openModal, icon, motionOK } from \'./ui.js\';');
    expect(dock).toContain('function bounceIcon');
    expect(dock).toContain('ico.animate(');
    expect(read('ui.js')).toContain('export function motionOK');
    // پرش فقط هنگام تغییر مقصد، نه در نخستین ترسیم
    expect(dock).toContain('lastActiveKey !== null');
  });

  it('«بیشتر» منوی سریع شناور دارد: فشار طولانی ۴۲۰ms، راست‌کلیک، Esc، بستن بیرون‌کلیک و aria-expanded', () => {
    const dock = read('dock.js');
    expect(dock).toContain('const LONGPRESS_MS = 420');
    expect(dock).toContain("addEventListener('pointerdown'");
    expect(dock).toContain("addEventListener('contextmenu'");
    expect(dock).toContain("e.key === 'Escape'");
    expect(dock).toContain("document.addEventListener('pointerdown', onPopOutside, true)");
    expect(dock).toContain("'aria-expanded'");
    expect(dock).toContain("role: 'menu'");
    // حرکت انگشت منو را لغو می‌کند تا با اسکرول اشتباه نشود
    expect(dock).toContain('Math.hypot');
    // داده‌های منو یک منبع دارد — popover و شیت هر دو moreGrid را می‌خوانند، تکرار ممنوع
    expect((dock.match(/MORE_ITEMS\.map/g) || []).length).toBe(1);
    const pop = dock.slice(dock.indexOf('function openQuickPop'));
    expect(pop).toContain('moreGrid(');
    expect(pop).not.toContain('#/waitlist');
  });

  it('بج توجه هنگام آشکارشدن با گارد حرکت‌کاهشی پاپ می‌شود و در هر نوسازی تکرار نمی‌شود', () => {
    const app = read('app.js');
    expect(app).toContain('const wasHidden = badge.hidden');
    expect(app).toContain('if (wasHidden && motionOK(badge))');
    expect(app).toContain('badge.animate(');
  });
});

describe('«امروز» ۱.۳۰.۱۹ — منطق خالص صف کارها و پرونده‌های من (behavioral)', () => {
  // @ts-ignore
  let D: typeof import('../../public/assets/js/views/dashboard.js');
  beforeAll(async () => {
    (globalThis as Record<string, unknown>).sessionStorage = { getItem: () => null, setItem: () => {}, removeItem: () => {} };
    // @ts-ignore
    D = await import('../../public/assets/js/views/dashboard.js');
  });
  afterAll(() => { delete (globalThis as Record<string, unknown>).sessionStorage; });

  const NOW = Date.parse('2026-12-31T08:00:00.000Z');

  it('todayQueueRows — گزارش‌های مانده، سپس پرسشنامه‌های در انتظار، سپس حداکثر ۳ پاسخ‌رسیده؛ total فقط شمار منتظر کنش', () => {
    const out: any = D.todayQueueRows({
      missingItems: [
        { studentId: 's1', appointmentId: 'a1', displayName: 'علی', startAt: '2026-12-29T08:00:00.000Z' },
        { studentId: 's2', appointmentId: 'a2', displayName: 'سارا', startAt: '2026-12-28T08:00:00.000Z' }
      ],
      surveyItems: [
        { studentId: 's1', displayName: 'علی', formKey: 'f1', formName: 'فرم خانواده', status: 'pending', sentAt: '2026-12-20T08:00:00.000Z', completedAt: null },
        { studentId: 's3', displayName: 'رضا', formKey: 'f2', formName: 'فرم معلم', status: 'completed', sentAt: null, completedAt: '2026-12-30T08:00:00.000Z' },
        { studentId: 's4', displayName: 'مریم', formKey: 'f3', formName: 'فرم A', status: 'completed', sentAt: null, completedAt: null },
        { studentId: 's5', displayName: 'حسین', formKey: 'f4', formName: 'فرم B', status: 'completed', sentAt: null, completedAt: null },
        { studentId: 's6', displayName: 'نازنین', formKey: 'f5', formName: 'فرم C', status: 'completed', sentAt: null, completedAt: null }
      ]
    });
    expect(out.rows.map((r: any) => r.kind)).toEqual(['report', 'report', 'survey-pending', 'survey-done', 'survey-done', 'survey-done']);
    expect(out.rows.map((r: any) => r.action)).toEqual(['report', 'report', 'follow', 'read', 'read', 'read']);
    expect(out.total).toBe(3);
    expect(out.doneShown).toBe(3);
    expect(out.rows[0].name).toBe('علی');
    expect(out.rows[2].sub).toContain('فرم خانواده');
    expect(out.rows[2].sub).toContain('ارسال:');
    expect(D.todayQueueRows({}).rows).toEqual([]);
    expect(D.todayQueueRows({}).total).toBe(0);
  });

  it('nextSessionOf/myCaseLines — جلسهٔ بعدی همین هفته فقط برای همان دانش‌آموز، نوبت لغوشده/گذشته نمی‌آید؛ بدون جلسه، آخرین فعالیت', () => {
    const week = [
      { id: 'w1', startAt: '2026-12-30T08:00:00.000Z', status: 'scheduled', students: [{ studentId: 's1', attendance: 'pending' }] },
      { id: 'w2', startAt: '2027-01-02T08:00:00.000Z', status: 'scheduled', students: [{ studentId: 's1', attendance: 'pending' }] },
      { id: 'w3', startAt: '2027-01-01T08:00:00.000Z', status: 'cancelled', students: [{ studentId: 's1', attendance: 'pending' }] },
      { id: 'w4', startAt: '2027-01-01T09:00:00.000Z', status: 'scheduled', students: [{ studentId: 's9', attendance: 'pending' }] }
    ];
    expect(D.nextSessionOf(week, 's1', NOW)?.id).toBe('w2');
    expect(D.nextSessionOf(week, 's9', NOW)?.id).toBe('w4');
    expect(D.nextSessionOf(week, 's7', NOW)).toBeNull();
    expect(D.nextSessionOf(null, 's1', NOW)).toBeNull();
    const lines: any = D.myCaseLines(
      [
        { studentId: 's1', displayName: 'علی', lastAt: '2026-12-20T08:00:00.000Z', kind: 'session', brief: 'گزارش جلسه' },
        { studentId: 's7', displayName: 'بی‌جلسه', lastAt: '2026-12-25T08:00:00.000Z', kind: 'event', brief: 'رویداد' }
      ],
      week,
      NOW
    );
    expect(lines.map((l: any) => l.nextAt === null)).toEqual([false, true]);
    expect(lines[0].line.startsWith('جلسهٔ بعدی: ')).toBe(true);
    expect(lines[1].line).toContain('آخرین فعالیت:');
    expect(lines[1].line).toContain('رویداد');
    expect(D.myCaseLines([], week, NOW)).toEqual([]);
  });
});
