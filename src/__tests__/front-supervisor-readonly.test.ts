import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const FRONT = join(__dirname, '../../public/assets/js');
const read = (p: string) => readFileSync(join(FRONT, p), 'utf8');

const app = read('app.js');

describe('گیت ۱.۲۵.۰۱ — مسیرهای منوی ناظر', () => {
  test('هر سه مسیر وعده‌داده‌شدهٔ ناظر، supervisor را در گیت دارند', () => {
    const apptGate = app.match(/register\('#\/appointments'[\s\S]*?roleOnly\(\s*\[([^\]]*)\]/)?.[1] ?? '';
    expect(apptGate).toContain("'supervisor'");
    const waitGate = app.match(/register\('#\/waitlist'[\s\S]*?roleOnly\(\[([^\]]*)\]/)?.[1] ?? '';
    expect(waitGate).toContain("'supervisor'");
    const archGate = app.match(/register\('#\/archive'[\s\S]*?roleOnly\(\[([^\]]*)\]/)?.[1] ?? '';
    expect(archGate).toContain("'supervisor'");
  });

  test('منوی ناظر دقیقاً همان صفحاتی است که گیت می‌دهد (readHashes هم‌پوشان با گیت‌ها)', () => {
    expect(app).toMatch(/readHashes = \['#\/dashboard', '#\/appointments', '#\/students', '#\/waitlist', '#\/archive', '#\/reports', '#\/exercises'\]/);
    expect(app).toMatch(/register\('#\/dashboard', \{ title: 'داشبورد', render: withCloudSetupBanner\(renderDashboard\) \}\)/);
    expect(app).toMatch(/register\('#\/students', \{ title: 'دانش‌آموزان', render: lazyView/);
    expect(app).toMatch(/register\('#\/exercises', \{ title: 'بانک تمرین‌ها', render: lazyView/);
  });
});

describe('گیت ۱.۲۵.۰۱ — نماها برای ناظر اکشن نوشتنی رندر نمی‌کنند', () => {
  test('تقویم نوبت‌ها: کلیک سلول و درگ کارت برای ناظر خاموش', () => {
    const appt = read('views/appointments.js');
    expect(appt).toMatch(/function isSupervisorRole\(\)/);
    expect(appt).toMatch(/cell\.addEventListener\('click', \(\) => \{\s*if \(!isSupervisorRole\(\) && isBlockedMinute\(ymd, m, state\.staffFilter\)\)/);
    expect(appt).toMatch(/if \(!isSupervisorRole\(\)\) openQuickCreate\(ymd, m\);/);
    expect(appt).toMatch(/draggable: isSupervisorRole\(\) \? null : 'true'/);
    expect(appt).toMatch(/if \(!isSupervisorRole\(\)\) \{[\s\S]*?card\.addEventListener\('dragstart'/);
  });

  test('لیست انتظار: ثبت متقاضی و اکشن حالت خالی برای ناظر پنهان', () => {
    const wl = read('waitlist.js');
    expect(wl).toMatch(/const canAddApplicant = !isSupervisor;/);
    expect(wl).toMatch(/const addBtn = canAddApplicant/);
    expect(wl).toMatch(/canAddApplicant \? \{ actionLabel: 'ثبت اولین متقاضی'/);
    expect(wl).toMatch(/isSupervisor \? 'دسترسی شما: فقط مشاهدهٔ لیست انتظار\.' : 'دسترسی شما: فقط ثبت متقاضی جدید\.'/);
  });

  test('آرشیو: اکشن‌های نوشتنی ردیف و «دانش‌آموز جدید» برای ناظر پنهان', () => {
    const arch = read('views/archive.js');
    expect(arch).toMatch(/const isSupervisor = session\.user\?\.role === 'supervisor';/);
    expect(arch).toMatch(/\.\.\.\(isSupervisor \? \[\] : \[/);
    expect(arch).toMatch(/\.\.\.\(isSupervisor \? \[\] : \[el\('button', \{ class: 'btn btn--primary btn--sm', onclick: openNewArchiveStudent \}/);
    expect(arch).toMatch(/onAction: hasFilter \|\| isSupervisor \? undefined : openNewArchiveStudent/);
    expect(arch).toMatch(/title: 'پروفایل'/);
    expect(arch).toMatch(/title: 'تاریخچهٔ تحصیلی'/);
  });

  test('داشبورد: دکمهٔ حسابرسی موردی فقط برای دفتر مرکز', () => {
    const dash = read('views/dashboard.js');
    expect(dash).toMatch(/const canAudit = \['manager', 'secretary'\]\.includes\(session\.user\?\.role\);/);
    expect(dash).toMatch(/canAudit\s*\?\s*el\('button', \{ class: 'btn btn--soft btn--sm', onclick: \(\) => openCaseAuditModal\(\) \}/);
  });
});

describe('گیت ۱.۲۵.۰۱ — هم‌نسخه‌ای انتشار', () => {
<<<<<<< HEAD
  const APP_VERSION = '1.27.123';
=======
  const APP_VERSION = '1.27.122';
>>>>>>> c92bfaa (دستهٔ ۳۷: پایداری وب @1.27.122 — سشن مرده دیگر صفحه را نمی‌شکند: هر ۴۰۱ در doRequest به authLostRedirect وصل شد (گاردها: مسیرهای auth/عمومی و صفحهٔ لاگین، میزک Tauri، گیت دوباره‌سازی ۲ثانیه؛ پاک‌سازی cs.loginOk + ریدایرکت #/login) — رفع ریشه‌ای طوفان ۴۰۱ پس از استقرار/انقضای سشن — منبع سوم بنرها (sync/announcements) فقط در میزک Tauri فراخوانی می‌شود (رفع ۴۰۴ همیشگی بوت وب روی مسیر موتور دسکتاپ) — ریشه‌یابی تولیدی: بیلد تازهٔ محلی دقیقاً boot.XAGLOMDV.js تولیدی را می‌سازد (prod==HEAD؛ بدون دانگریدی)، ۴۰۱های کنسول کاربر نشست کهنه پس از استقرار بود، ۴۰۴ مسیر مخصوص موتور دسکتاپ، لاگین ~۲.۵s هزینهٔ PBKDF2 100k روی Workers است (دست‌نخورده — امنیت) — قراردادها: front-auth-lost-401 (تک‌پین regex) و به‌روزرسانی front-synced-ann به گیت میز؛ بهداشت پین ۸۰۰≤۸۰۲ — گیت‌ها: vitest ۳۴۶۱/۳۴۶۱، tsc هر دو صفر، build پنج‌گانه، ۱۱ گیت نسخه/مسیر/مهاجرت/d1/slop/پیچیدگی/صدا/کنتراست/امنیت/دسکتاپ سبز — تأیید مرورگر: syncCalls=0 در پوستهٔ وب، ۴۰۱ → پاک‌سازی نشست و ریدایرکت لاگین)

  test('version.ts = ?v=های index.html = VERSION سوورکر', () => {
    expect(readFileSync(join(__dirname, '../core/version.ts'), 'utf8')).toContain(`APP_VERSION = '${APP_VERSION}'`);
    const html = readFileSync(join(__dirname, '../../public/index.html'), 'utf8');
    expect(html).not.toMatch(/\?v=1\.25\.0"/);
    expect(html).toContain(`?v=${APP_VERSION}"`);
    expect(readFileSync(join(__dirname, '../../public/sw.js'), 'utf8')).toContain(`const VERSION = 'v${APP_VERSION}';`);
  });
});
