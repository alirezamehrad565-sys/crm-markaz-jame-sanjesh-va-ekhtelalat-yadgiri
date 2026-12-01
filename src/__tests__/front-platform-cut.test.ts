import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(__dirname, '../..');
const APP = readFileSync(join(ROOT, 'public/assets/js/app.js'), 'utf8');

describe('POLISH-4 M2 — قطع پلتفرمی پنل سلامت/ویزارد ابری از وب', () => {
  test('helperهای قطع پلتفرمی در app.js', () => {
    expect(APP).toContain('function isDesktopShell()');
    expect(APP).toContain('return Boolean(globalThis.__TAURI__);');
    expect(APP).toContain('function desktopOnly(render)');
    expect(APP).toContain('این بخش در نسخهٔ میز مرکز است');
  });

  test('هر دو مسیر (پنل سلامت و ویزارد ابری) با desktopOnly پیچیده شده‌اند', () => {
    expect(APP).toMatch(/register\('#\/health-panel'.*managerOnly\(desktopOnly\(lazyView/);
    expect(APP).toMatch(/register\('#\/cloud-setup'.*managerOnly\(desktopOnly\(lazyView/);
  });

  test('بنر ابری و هدایت اولین‌اجرا روی وب نمی‌آیند', () => {
    expect(APP).toContain('function withCloudSetupBanner(dashboardRender)');
    expect(APP).toContain('function armFirstRunCloudSetup()');
    const bannerAt = APP.indexOf('function withCloudSetupBanner(dashboardRender)');
    const armAt = APP.indexOf('function armFirstRunCloudSetup()');
    expect(bannerAt).toBeGreaterThan(-1);
    expect(armAt).toBeGreaterThan(-1);
    const webCut = 'if (!isDesktopShell()) return;';
    expect(APP.slice(bannerAt, armAt)).toContain(webCut);
    expect(APP.slice(armAt)).toContain(webCut);
  });

  test('دکمهٔ سربرگ از قبل فقط-میز بوده و دست‌نخورده مانده', () => {
    const pill = readFileSync(join(ROOT, 'public/assets/js/views/server-pill.js'), 'utf8');
    expect(pill).toContain('__TAURI__');
  });
});
