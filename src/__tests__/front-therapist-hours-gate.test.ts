import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const FRONT = join(__dirname, '../../public/assets/js');
const read = (p: string) => readFileSync(join(FRONT, p), 'utf8');

const app = read('app.js');
const settings = read('views/settings.js');
const workingHours = read('views/working-hours.js');
const serverSettingsRoutes = readFileSync(join(__dirname, '../../src/application/settings/routes.ts'), 'utf8');
const serverHoursRoutes = readFileSync(join(__dirname, '../../src/domain/working-hours/routes.ts'), 'utf8');
const serverHoursService = readFileSync(join(__dirname, '../../src/domain/working-hours/service.ts'), 'utf8');

describe('گیت ۱.۳۰.۱۲ — باز شدن ساعات/روز کاری برای therapist', () => {
  test('مسیر #/settings شامل therapist در roleOnly است و پیام گیت به‌روز است', () => {
    const gate = app.match(/register\('#\/settings'[\s\S]*?roleOnly\(\s*\[([^\]]*)\]/)?.[1] ?? '';
    expect(gate).toContain("'manager'");
    expect(gate).toContain("'secretary'");
    expect(gate).toContain("'therapist'");
    expect(app).toContain('تنظیمات برای درمانگر فقط ساعات کاری را نشان می‌دهد');
  });

  test('مسیر و آیتم ناوبری #/working-day شامل therapist است', () => {
    const gate = app.match(/register\('#\/working-day'[\s\S]*?roleOnly\(\s*\[([^\]]*)\]/)?.[1] ?? '';
    expect(gate).toContain("'manager'");
    expect(gate).toContain("'secretary'");
    expect(gate).toContain("'therapist'");
    const navRow = app.match(/\{ hash: '#\/working-day', label: '[^']*', icon: '[^']*', group: '[^']*', roles: \[([^\]]*)\] \}/)?.[1] ?? '';
    expect(navRow).toContain("'manager'");
    expect(navRow).toContain("'therapist'");
  });

  test('بخش‌های مدیریتی unchanged — مسیرها و منو فقط مدیر/منشی', () => {
    expect(app).toMatch(/register\('#\/staff', \{ title: 'کارکنان', render: managerOnly\(/);
    expect(app).toMatch(/register\('#\/finance', \{ title: 'بودجه و مالی', render: managerOnly\(/);
    expect(app).toMatch(/register\('#\/backup', \{ title: 'پشتیبان‌گیری و بازیابی', render: managerOnly\(/);
    expect(app).toMatch(/\{ hash: '#\/staff', label: 'کارکنان', icon: 'users', group: 'مرکز', roles: \['manager'\] \}/);
    expect(app).toMatch(/\{ hash: '#\/finance', label: 'بودجه و مالی', icon: 'calculator', group: 'مرکز', roles: \['manager'\] \}/);
    expect(app).toMatch(/\{ hash: '#\/backup', label: 'پشتیبان‌گیری', icon: 'save', group: 'سند و تنظیمات', roles: \['manager'\] \}/);
    expect(app).toMatch(/\{ hash: '#\/settings', label: 'تنظیمات', icon: 'settings', group: 'سند و تنظیمات', roles: \['manager', 'secretary', 'therapist'\] \}/);
  });

  test('view تنظیمات: برای therapist همهٔ تب‌ها به «بازه کاری کارکنان» هدایت می‌شود', () => {
    expect(settings).toMatch(/if \(isTherapist && local\.tab !== 'staff'\) local\.tab = 'staff';/);
    expect(settings).toMatch(/\.\.\.\(isOffice \? \[\{ key: 'center', label: 'بازه کاری مرکز', icon: 'clock' \}\] : \[\]\)/);
    expect(settings).toMatch(/\.\.\.\(isOffice \? \[\{ key: 'notify', label: 'اعلان‌ها و بات', icon: 'bell' \}\] : \[\]\)/);
    expect(settings).toMatch(/\{ key: 'staff', label: 'بازه کاری کارکنان', icon: 'users' \}/);
  });

  test('تب‌های مدیریتی تنظیمات unchanged — سنجش/امتیاز/اعلان مدیر و دانش‌افزایی دفتر', () => {
    expect(settings).toMatch(/\.\.\.\(isManager \? \[\{ key: 'sanj', label: 'شاخص سنجش', icon: 'dashboard' \}\] : \[\]\)/);
    expect(settings).toMatch(/\.\.\.\(isManager \? \[\{ key: 'scoring', label: 'امتیازبندی همکاران', icon: 'trophy' \}\] : \[\]\)/);
    expect(settings).toMatch(/\.\.\.\(isManager \? \[\{ key: 'announce', label: 'اعلان‌های مدیر', icon: 'zap' \}\] : \[\]\)/);
    expect(settings).toMatch(/\.\.\.\(\['manager', 'secretary'\]\.includes\(session\.user\?\.role\) \? \[\{ key: 'knowledge', label: 'دانش‌افزایی', icon: 'file' \}\] : \[\]\)/);
  });

  test('خطای خواندن /api/settings برای تب ساعات، برنامه هفتگی را می‌آورد نه صفحهٔ خطا', () => {
    expect(settings).toMatch(/if \(local\.tab === 'staff'\) renderStaffHoursInto\(body, staffParam \|\| undefined\);/);
  });

  test('ویرایشگر ساعات: انتخاب پیش‌فرض برای درمانگر، خودِ اوست', () => {
    expect(workingHours).toMatch(/const selfId = session\.user\?\.staffId \?\? '';/);
    expect(workingHours).toMatch(/local\.staffId = requestedStaff \|\| local\.staffId \|\| \(selfInList \? selfId : local\.staffList\[0\]\?\.id\) \|\| '';/);
  });

  test('مرز سرور unchanged — تنظیمات مرکز فقط مدیر و نوشتن ساعات درمانگر فقط برای خودش', () => {
    expect(serverSettingsRoutes).toMatch(/app\.get\('\/api\/settings', requireRole\('manager', 'secretary'\)/);
    expect(serverSettingsRoutes).toMatch(/app\.put\('\/api\/settings\/center-hours', requireRole\('manager'\)/);
    expect(serverSettingsRoutes).toMatch(/app\.post\('\/api\/settings\/center-hours\/apply-to-all', requireRole\('manager'\)/);
    expect(serverHoursRoutes).toMatch(/app\.get\('\/api\/working-hours', async/);
    expect(serverHoursService).toMatch(/if \(actor\.role === 'therapist' && actor\.staffId === staffId\) return;/);
  });
});
