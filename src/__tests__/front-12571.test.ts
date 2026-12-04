import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(__dirname, '../..');
const JS = join(ROOT, 'public/assets/js');
const SRC = join(ROOT, 'src');
const read = (p: string) => readFileSync(join(ROOT, p), 'utf8');

const app = readFileSync(join(JS, 'app.js'), 'utf8');
const routing = read('src/application/api-routing/routes.ts');

describe('گیت فرانت ۱.۲۵.۷۱ — قطع دو ماژول تشخیصی از UI بدون حذف کد', () => {
  test('① سایدبار و روتر: هیچ ثبت فعالی برای دو مسیر باقی نمانده باشد', () => {
    expect(app).not.toMatch(/\{ hash: '#\/health'/);
    expect(app).not.toMatch(/\{ hash: '#\/client-errors'/);
    expect(app).not.toMatch(/register\('#\/health'/);
    expect(app).not.toMatch(/register\('#\/client-errors'/);
    expect(app).toMatch(/register\('#\/health-panel', \{ title: 'پنل سلامت', render: managerOnly\(desktopOnly\(lazyView\(\(\) => import\('\.\/views\/health-panel\.js'\)/);
  });

  test('② کد حذف نشده: سورس نماها و ماژول‌های سرور سرِ جای خودشان‌اند', () => {
    expect(existsSync(join(JS, 'views/health-panel.js'))).toBe(true);
    expect(existsSync(join(JS, 'views/client-errors.js'))).toBe(true);
    expect(existsSync(join(SRC, 'application/health'))).toBe(true);
    expect(existsSync(join(SRC, 'application/client-errors'))).toBe(true);
    const healthView = readFileSync(join(JS, 'views/health-panel.js'), 'utf8');
    const errorsView = readFileSync(join(JS, 'views/client-errors.js'), 'utf8');
    expect(healthView).toMatch(/renderHealthPanel/);
    expect(errorsView).toMatch(/renderClientErrors/);
  });

  test('③ سیم‌کشی سرور و لولهٔ داده زنده: دو مسیر API ثبت‌شده و گزارشگر مرورگر فعال', () => {
    expect(routing).toMatch(/registerHealthRoutes\(app/);
    expect(routing).toMatch(/registerClientErrorsRoutes\(app/);
    expect(app).toMatch(/fetch\('\/public\/client-errors'/);
  });
});

describe('گیت فاز D2 — بنر ابری داشبورد (۱.۲۷.۱۲۸: بدون بن‌بست روی وب)', () => {
  test('هدف دکمهٔ «شروع پیکربندی ابری» بنر: میز → پنل سلامت؛ وب → تنظیمات با پیام فارسی', () => {
    expect(app).toMatch(/if \(!isDesktopShell\(\)\) \{\s*location\.hash = '#\/settings';\s*toast\('پیکربندی ابری فقط در نسخهٔ میز مرکز فعال است[^']*', 'warning'\);\s*return;\s*\}\s*location\.hash = '#\/health-panel';\s*\}\s*\}, icon\('settings', 14\), 'شروع پیکربندی ابری'/);
  });

  test('مسیر دیپ‌لینک ویزارد #/cloud-setup و آدرس کامل پانویس boot باقی مانده‌اند', () => {
    expect(app).toMatch(/register\('#\/cloud-setup'/);
    expect(app).toMatch(/location\.hash = '#\/cloud-setup'/);
  });
});
