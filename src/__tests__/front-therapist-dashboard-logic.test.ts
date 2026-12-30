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

  it('کاشی «گزارش جلسه مانده» دیگر به بن‌بست روز کاری نمی‌رود: صف گزارش درجا روی اندپوینت سبک', () => {
    const dash = read('views/dashboard.js');
    const therapist = dash.slice(dash.indexOf('function therapistDashboard('), dash.indexOf('const CASE_KIND_CHIPS'));
    expect(therapist.length).toBeGreaterThan(1000);
    expect(therapist).not.toContain('#/working-day');
    expect(therapist).toContain("'/api/dashboard/attention'");
    expect(therapist).toContain('openCaseEventForm');
    expect(therapist).not.toContain('/note`');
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
    const queue = dash.slice(dash.indexOf('function openMissingReports(container)'), dash.indexOf('function openSessionSheet(appt, nameMap, onDone)'));
    expect(queue).not.toContain('renderDashboard');
    expect(queue).toContain('refreshMissingReportsBadge');
    expect(queue).toContain('openCaseEventForm');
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

  it('جست‌وجوی سریع دانش‌آموز روی داشبورد درمانگر — اندپوینت scope خودم، فیلتر نام/کد ملی و پرش به پرونده @۱.۳۰.۷', () => {
    const dash = read('views/dashboard.js');
    expect(dash).toContain("push(studentQuickSearch(), 'w6')");
    const fn = dash.slice(dash.indexOf('function studentQuickSearch('), dash.indexOf('const DAY_STATE_LABELS'));
    expect(fn.length).toBeGreaterThan(600);
    expect(fn).toContain("type: 'search'");
    expect(fn).toContain("'aria-label': 'جست‌وجوی دانش‌آموزان من'");
    expect(fn).toContain(".get('/api/appointments/my-students')");
    // فیلتر با نام و کد ملی — همان قرارداد الگوی pick-list
    expect(fn).toContain('`${s.firstName} ${s.lastName}`.includes(q)');
    expect(fn).toContain('s.nationalId && String(s.nationalId).includes(q)');
    // پرش به پرونده + سقف نتیجه + راهنمای حالت خالی
    expect(fn).toContain('location.hash = `#/students/${s.id}`');
    expect(fn).toContain('filtered.slice(0, 8)');
    expect(fn).toContain('عبارت کوتاه‌تری امتحان کن');
    // کیبورد: Enter = اولین نتیجه، Escape = پاک‌کردن
    expect(fn).toContain("e.key === 'Enter'");
    expect(fn).toContain("e.key === 'Escape'");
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
