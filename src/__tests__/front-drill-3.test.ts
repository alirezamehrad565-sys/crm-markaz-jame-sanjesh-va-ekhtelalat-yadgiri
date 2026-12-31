import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const FRONT = join(__dirname, '../../public/assets/js');
const read = (p: string) => readFileSync(join(FRONT, p), 'utf8');

describe('POLISH-3 M2 — حفر نمودارها', () => {
  test('kpi مشترک: پارامتر href + کلاس kpi--link + کیبورد', () => {
    const ui = read('ui.js');
    expect(ui).toMatch(/export function kpi\(label, value, sub, tone = 'primary', fmt, href\)/);
    expect(ui).toContain('kpi--link');
    expect(ui).toContain('onkeydown');
  });

  test('داشبورد: گرید KPI مدیر حفر دارد', () => {
    const dash = read('views/dashboard.js');
    expect(dash).toContain("'primary', null, '#/appointments')");
    expect(dash).toContain("null, '#/working-day')");
    expect(dash).toContain("null, '#/waitlist')");
    expect(dash).toContain("'primary', null, '#/students')");
  });

  test('داشبورد: آلرت نوبت بعدی مدیر به تقویم می‌رود؛ درمانگر با پیوند عمیق به همین نوبت (۱.۳۰.۱۹)', () => {
    const dash = read('views/dashboard.js');
    expect(dash).toMatch(/title: 'مشاهده در تقویم نوبت‌ها', onclick: \(\) => \{ location\.hash = '#\/appointments'; \}/g);
    expect(dash.match(/title: 'مشاهده در تقویم نوبت‌ها'/g)?.length).toBe(1);
    expect(dash).toContain("location.hash = `#/appointments?date=${tehranYmdOfIso(focus.a.startAt)}&focus=${focus.a.id}`");
  });

  test('داشبورد: تابلو/پیگیری‌ها/پیرشدن/اطلاع‌رسانی/روند/امتیاز کل حفر دارند', () => {
    const dash = read('views/dashboard.js');
    expect(dash).toContain("scoring?.since, '#/staff')");
    expect(dash).toContain("'تابلوی پیشرفت', session.user?.staffId, scoring?.since));");
    expect(dash).toContain("'پیگیری‌های معوق در نیازهای ویژه'");
    expect(dash).toContain("#/special-needs");
    expect(dash).toContain("'لیست انتظار'");
    expect(dash).toContain("#/settings?tab=announce");
    expect(dash).toContain("'گزارش دوره'");
    expect(dash).toContain("title: 'جزئیات در گزارش دوره'");
  });

  test('گزارش دوره: گرید ۹KPI حفر دارد', () => {
    const rep = read('views/reports.js');
    expect(rep).toContain("'primary', null, '#/appointments')");
    expect(rep).toContain("null, '#/working-day')");
    expect(rep).toContain("(v) => \`${fa1(v)} روز\`, '#/waitlist')");
    expect(rep).toContain("'success', null, '#/exercises')");
    expect(rep).toContain("'primary', null, '#/students')");
    expect(rep).toContain("'neutral', null, '#/staff')");
  });

  test('گزارش دوره: دونات/بار کاری/مدارس/برچسب‌ها/قیف حفر دارند', () => {
    const rep = read('views/reports.js');
    expect(rep).toContain("'بورد جلسات روز'");
    expect(rep).toContain("'مدیریت کارکنان'");
    expect(rep).toContain('#/students?school_id=');
    expect(rep).toContain('#/students?tag_id=');
    expect(rep).toContain("'قیف لیست انتظار — کل تاریخ'");
    expect(rep).toMatch(/لیست انتظار', icon\('chevL', 13\)\)\s*\n\s*\)\s*\n\s*\}\);/);
  });

  test('students: مقصد حفرها — tag_id و school_id از query می‌آیند', () => {
    const stu = read('views/students.js');
    expect(stu).toContain("'tag_id' in ctx.query");
    expect(stu).toContain("'school_id' in ctx.query");
  });

  test('شاخص‌های مرکز: چهار بخش پیوند حفر دارند', () => {
    const ck = read('views/center-kpi.js');
    expect(ck).toContain('sectionTitle(iconName, text, linkTo = null)');
    expect(ck).toContain("'#/working-day'");
    expect(ck).toContain("'#/treatment-plans'");
    expect(ck).toContain("'#/case-event-types'");
    expect(ck).toContain("'#/family-surveys'");
  });
});
