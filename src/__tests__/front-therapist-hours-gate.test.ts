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
const screeningRoutes = readFileSync(join(__dirname, '../../src/domain/screening/routes.ts'), 'utf8');

describe('گیت ۱.۳۰.۱۷ — بستن روز کاری/سنجش روزانه/تنظیمات برای درمانگر', () => {
  test('مسیر #/settings دیگر therapist ندارد و پیام گیت به‌روز است', () => {
    const gate = app.match(/register\('#\/settings'[\s\S]*?roleOnly\(\s*\[([^\]]*)\]/)?.[1] ?? '';
    expect(gate).toContain("'manager'");
    expect(gate).toContain("'secretary'");
    expect(gate).not.toContain("'therapist'");
    expect(app).toContain('درمانگر به آن دسترسی ندارد');
  });

  test('مسیر ریدایرکت #/working-hours هم گیت دفتر دارد', () => {
    const gate = app.match(/register\('#\/working-hours'[\s\S]*?roleOnly\(\s*\[([^\]]*)\]/)?.[1] ?? '';
    expect(gate).toContain("'manager'");
    expect(gate).toContain("'secretary'");
    expect(gate).not.toContain("'therapist'");
  });

  test('مسیر و آیتم ناوبری #/working-day دیگر therapist ندارد', () => {
    const gate = app.match(/register\('#\/working-day'[\s\S]*?roleOnly\(\s*\[([^\]]*)\]/)?.[1] ?? '';
    expect(gate).toContain("'manager'");
    expect(gate).toContain("'secretary'");
    expect(gate).not.toContain("'therapist'");
    const navRow = app.match(/\{ hash: '#\/working-day', label: '[^']*', icon: '[^']*', group: '[^']*', roles: \[([^\]]*)\] \}/)?.[1] ?? '';
    expect(navRow).toContain("'manager'");
    expect(navRow).not.toContain("'therapist'");
  });

  test('مسیر و آیتم ناوبری #/screening (سنجش روزانه) دیگر therapist ندارد', () => {
    const gate = app.match(/register\('#\/screening'[\s\S]*?roleOnly\(\s*\[([^\]]*)\]/)?.[1] ?? '';
    expect(gate).toContain("'manager'");
    expect(gate).toContain("'secretary'");
    expect(gate).not.toContain("'therapist'");
    const navRow = app.match(/\{ hash: '#\/screening', label: '[^']*', icon: '[^']*', group: '[^']*', roles: \[([^\]]*)\] \}/)?.[1] ?? '';
    expect(navRow).toContain("'manager'");
    expect(navRow).not.toContain("'therapist'");
  });

  test('بخش‌های مدیریتی unchanged — مسیرها و منو فقط مدیر/منشی', () => {
    expect(app).toMatch(/register\('#\/staff', \{ title: 'کارکنان', render: managerOnly\(/);
    expect(app).toMatch(/register\('#\/finance', \{ title: 'بودجه و مالی', render: managerOnly\(/);
    expect(app).toMatch(/register\('#\/backup', \{ title: 'پشتیبان‌گیری و بازیابی', render: managerOnly\(/);
    expect(app).toMatch(/\{ hash: '#\/staff', label: 'کارکنان', icon: 'users', group: 'مرکز', roles: \['manager'\] \}/);
    expect(app).toMatch(/\{ hash: '#\/finance', label: 'بودجه و مالی', icon: 'calculator', group: 'مرکز', roles: \['manager'\] \}/);
    expect(app).toMatch(/\{ hash: '#\/backup', label: 'پشتیبان‌گیری', icon: 'save', group: 'سند و تنظیمات', roles: \['manager'\] \}/);
    expect(app).toMatch(/\{ hash: '#\/settings', label: 'تنظیمات', icon: 'settings', group: 'سند و تنظیمات', roles: \['manager', 'secretary'\] \}/);
  });

  test('مرز سرور — نوشتن ساعات کاری فقط دفتر مرکز؛ نوشتن سنجش روزانه بدون therapist', () => {
    expect(serverSettingsRoutes).toMatch(/app\.get\('\/api\/settings', requireRole\('manager', 'secretary'\)/);
    expect(serverSettingsRoutes).toMatch(/app\.put\('\/api\/settings\/center-hours', requireRole\('manager'\)/);
    expect(serverSettingsRoutes).toMatch(/app\.post\('\/api\/settings\/center-hours\/apply-to-all', requireRole\('manager'\)/);
    expect(serverHoursRoutes).toMatch(/app\.get\('\/api\/working-hours', async/);
    expect(serverHoursService).toMatch(/throw new ForbiddenError\('تنظیم روز و ساعات کاری فقط برای دفتر مرکز/);
    expect(serverHoursService).not.toContain("actor.role === 'therapist' && actor.staffId === staffId");
    expect(screeningRoutes).toMatch(/app\.post\('\/api\/screening', requireRole\('manager', 'secretary'\)/);
    expect(screeningRoutes).toMatch(/app\.patch\('\/api\/screening\/:id', requireRole\('manager', 'secretary'\)/);
    expect(screeningRoutes).toMatch(/app\.post\('\/api\/screening\/:id\/iq-evaluation', requireRole\('manager', 'secretary'\)/);
  });
});
