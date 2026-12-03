import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const CSS = join(__dirname, '../../public/assets/css');
const read = (f: string) => readFileSync(join(CSS, f), 'utf8');

const base = read('base.css');
const components = read('components.css');
const views = read('views.css');

describe('گیت ممیزی UI/UX Pro Max (uupm.cc) — 1.09.0', () => {
  test('html: scroll-padding-top ≥ topbar+12 (WCAG 2.4.11 — فوکوس زیر topbar پنهان نشود)', () => {
    const m = base.match(/html\s*\{[^}]*\}/);
    expect(m).toBeTruthy();
    const rule = m![0];
    expect(rule).toMatch(/scroll-padding-top\s*:\s*calc\(\s*var\(--topbar-h/);
    expect(rule).toMatch(/scroll-padding-bottom/);
  });

  test('html: tap-highlight خاموش (بازخورد لمسی = زبان فشار A21، نه فلش خاکستری iOS)', () => {
    const m = base.match(/html\s*\{[^}]*\}/);
    expect(m![0]).toMatch(/-webkit-tap-highlight-color\s*:\s*transparent/);
  });

  test('لمس: ورودی‌ها کف 16px — نه فقط زیر 640px، بلکه همهٔ pointer:coarse (زوم iOS)', () => {
    expect(components).not.toMatch(/@media\s*\(max-width:\s*640px\)\s*\{[^}]*\.input[^}]*font-size/);
    const coarse = components.match(/@media\s*\(pointer:\s*coarse\)\s*\{[^@]*\.input,\s*\.select,\s*\.textarea\s*\{\s*font-size:\s*16px/);
    expect(coarse).toBeTruthy();
  });

  test('لمس: کنترل‌های فونت‌ریز scoped (sess-note/ot-skill) هم 16px روی لمس', () => {
    const tail = views.slice(-18000);
    expect(tail).toMatch(/\.sess-note__actions \.select[^}]*font-size:\s*16px/);
    expect(tail).toMatch(/\.ot-skill__prompt \.select[^}]*font-size:\s*16px/);
  });

  test('لمس: wgrid__cell ≥24px (WCAG 2.5.8 AA — موبایل قبلاً 14px بود)', () => {
    const tail = views.slice(-18000);
    expect(tail).toMatch(/\.wgrid__cell\s*\{\s*height:\s*2[4-9]px/);
  });

  test('لمس: exb-dom__chev ≥24px (موبایل قبلاً 18px بود)', () => {
    const tail = views.slice(-18000);
    expect(tail).toMatch(/\.exb-dom__chev\s*\{\s*width:\s*(2[4-9]|3\d)px[^}]*height:\s*(2[4-9]|3\d)px/);
  });

  test('دراور موبایل: 100dvh روی 100vh (نوار آدرس پویای iOS)', () => {
    const vh = base.indexOf('\n    height: 100vh;');
    expect(vh).toBeGreaterThan(-1);
    const after = base.slice(vh, vh + 120);
    expect(after).toMatch(/height:\s*100dvh/);
  });

  test('نسخه: سو 1.19.0 — قفل هم‌نسخه‌ای bump با انتشار (برچسب نسخهٔ سایدبار)', () => {
<<<<<<< HEAD
    expect(readFileSync(join(__dirname, '../core/version.ts'), 'utf8')).toMatch(/APP_VERSION = '1.27.123'/);
=======
    expect(readFileSync(join(__dirname, '../core/version.ts'), 'utf8')).toMatch(/APP_VERSION = '1.27.122'/);
>>>>>>> c92bfaa (دستهٔ ۳۷: پایداری وب @1.27.122 — سشن مرده دیگر صفحه را نمی‌شکند: هر ۴۰۱ در doRequest به authLostRedirect وصل شد (گاردها: مسیرهای auth/عمومی و صفحهٔ لاگین، میزک Tauri، گیت دوباره‌سازی ۲ثانیه؛ پاک‌سازی cs.loginOk + ریدایرکت #/login) — رفع ریشه‌ای طوفان ۴۰۱ پس از استقرار/انقضای سشن — منبع سوم بنرها (sync/announcements) فقط در میزک Tauri فراخوانی می‌شود (رفع ۴۰۴ همیشگی بوت وب روی مسیر موتور دسکتاپ) — ریشه‌یابی تولیدی: بیلد تازهٔ محلی دقیقاً boot.XAGLOMDV.js تولیدی را می‌سازد (prod==HEAD؛ بدون دانگریدی)، ۴۰۱های کنسول کاربر نشست کهنه پس از استقرار بود، ۴۰۴ مسیر مخصوص موتور دسکتاپ، لاگین ~۲.۵s هزینهٔ PBKDF2 100k روی Workers است (دست‌نخورده — امنیت) — قراردادها: front-auth-lost-401 (تک‌پین regex) و به‌روزرسانی front-synced-ann به گیت میز؛ بهداشت پین ۸۰۰≤۸۰۲ — گیت‌ها: vitest ۳۴۶۱/۳۴۶۱، tsc هر دو صفر، build پنج‌گانه، ۱۱ گیت نسخه/مسیر/مهاجرت/d1/slop/پیچیدگی/صدا/کنتراست/امنیت/دسکتاپ سبز — تأیید مرورگر: syncCalls=0 در پوستهٔ وب، ۴۰۱ → پاک‌سازی نشست و ریدایرکت لاگین)
  });

  test('۱.۱۹.۰ — روز کاری: جریان پیوسته (هیچ اکشنی کل نما را re-render نمی‌کند)', () => {
    const wd = readFileSync(join(__dirname, '../../public/assets/js/views/working-day.js'), 'utf8');
    expect(wd).toMatch(/function applyStudentStatusInBoard\(/);
    expect(wd).toMatch(/import \{[^}]*collapseRemove[^}]*\} from '\.\.\/ui\.js'/);
    expect(wd).toMatch(/function refreshApptChips\(/);
    expect(wd).toMatch(/function markStaffAttendance\(/);
    expect(wd).toMatch(/function syncAssessmentsLight\(/);
    const fn = (name: string) => wd.match(new RegExp(`(async )?function ${name}\\([\\s\\S]*?\\n\\}`))?.[0] ?? '';
    expect(fn('markStudent')).not.toMatch(/rerender\(\)/);
    expect(fn('markStaffAttendance')).not.toMatch(/rerender\(\)/);
    expect(fn('markOverdue')).not.toMatch(/rerender\(\)/);
    expect(fn('notesCard')).not.toMatch(/rerender\(\)/);
    expect(wd).toMatch(/dataset: \{ apptId/);
    expect(wd).toMatch(/dataset: \{ studentId/);
    expect(views).toMatch(/\.wd-flash/);
    expect(views).toMatch(/\.is-resolving/);
    expect(views).toMatch(/\.wd-appt__sbtn--ok\.is-active/);
    expect(views).toMatch(/\.att-row\.is-busy/);
    expect(views).toMatch(/prefers-reduced-motion/);
  });

  test('۱.۲۵.۰ — بازطراحی کارت‌های نوبت روز کاری (فقط UI؛ بدون تغییر منطق)', () => {
    const wd = readFileSync(join(__dirname, '../../public/assets/js/views/working-day.js'), 'utf8');
    const views = readFileSync(join(__dirname, '../../public/assets/css/views.css'), 'utf8');
    expect(wd).toMatch(/class: `wd-appt\$\{cancelled[\s\S]*?dataset: \{ apptId: a\.id \}/);
    expect(wd).toMatch(/wd-appt__meta/);
    expect(wd).not.toMatch(/wd-appt__time/);
    expect(wd).not.toMatch(/wd-appt__savatar/);
    expect(wd).toMatch(/el\('b', \{\}, fa\(tehranTimeOfIso\(a\.startAt\)\)\)/);
    expect(wd).toMatch(/wd-block__count/);
    expect(wd).toMatch(/'aria-pressed': !cancelled && s\.attendance === status \? 'true' : 'false'/);
    expect(views).toMatch(/\.wd-appt__sactions \{[\s\S]*?border-radius: var\(--radius-full\)/);
    expect(views).toMatch(/\.wd-appt__meta \.btn--icon \{ width: 26px/);
    expect(views).toMatch(/@media \(min-width: 1100px\) \{\n  \.wd-flow \{ display: grid/);
    expect(views).toMatch(/@keyframes wdNowRing/);
    expect(views).not.toMatch(/\.wd-appt__savatar/);
  });

  test('۱.۱۸.۰ — حذف سیستم موازی «وضعیت عملیاتی» (آمد/نیامد/شروع و اتمام جلسه): فقط حضور و غیاب', () => {
    const wd = readFileSync(join(__dirname, '../../public/assets/js/views/working-day.js'), 'utf8');
    expect(wd).not.toMatch(/OPS_ACTIONS|setOps\(|ops-status|absenceFollowUpDone|createAbsenceFollowUp|promptSessionReport/);
    expect(wd).toMatch(/function attStateOf\(/);
    expect(wd).toMatch(/ATT_DOT/);
    const appts = readFileSync(join(__dirname, '../../public/assets/js/views/appointments.js'), 'utf8');
    expect(appts).not.toMatch(/opsStatus/);
    expect(appts).toMatch(/attStateOf\(/);
    const routes = readFileSync(join(__dirname, '../../src/domain/appointment-core/routes.ts'), 'utf8');
    expect(routes).not.toMatch(/ops-status|SetOpsStatusSchema/);
  });

  test('۱.۱۶.۰ — فهرست دانش‌آموزان: منوی ⋯ مودال‌محور حذف، دایره‌های اقدام سرِ ردیف + جدایی حذف از CTA', () => {
    const students = readFileSync(join(__dirname, '../../public/assets/js/views/students.js'), 'utf8');
    expect(students).not.toMatch(/rowMenu\(/);
    expect(students).toMatch(/class: 'cell-actions row-circles'/);
    expect(students).toMatch(/icon-circle--danger/);
    expect(students).toMatch(/lockBtn\(e\.currentTarget, onclick\)/);
    expect(students).toMatch(/openStudentForm\(\{ student: s/);
    expect(students).toMatch(/openRowTagEditor\(s, ctl\)/);
    expect(students).toMatch(/openRowFocusEditor\(s\)/);
    expect(students).toMatch(/openStudentDelete\(s, \{ onDeleted/);
    expect(views).toMatch(/\.card-circles\s*\{[^}]*flex-wrap:\s*nowrap/);
    expect(views).toMatch(/\.card-circles\s*\{[^}]*flex:\s*none/);
    expect(views).toMatch(/\.row-circles\s*\{[^}]*flex-wrap:\s*nowrap/);
    expect(views).toMatch(/\.row-circles\s*\{[^}]*justify-content:\s*flex-end/);
    expect(views).toMatch(/\.row-circles\s+\.icon-circle\s*\{[^}]*width:\s*30px/);
    expect(views).toMatch(/@media\s*\(pointer:\s*coarse\)\s*\{\s*\.row-circles\s+\.icon-circle\s*\{[^}]*width:\s*38px/);
    expect(views).toMatch(/\.card-circles \.icon-circle--danger, \.row-circles \.icon-circle--danger\s*\{[^}]*margin-inline-start/);
  });

  test('۱.۱۷.۰ — مدارس: منوی ⋯ مودال‌محور حذف (مدرسه و کلاس)، دایره‌های اقدام سرِ ردیف + ریل دایره‌های کارت پرونده', () => {
    const schools = readFileSync(join(__dirname, '../../public/assets/js/views/schools.js'), 'utf8');
    expect(schools).not.toMatch(/rowMenu\(/);
    expect((schools.match(/class: 'cell-actions row-circles', role: 'group'/g) ?? []).length).toBeGreaterThanOrEqual(2);
    expect(schools).toMatch(/lockBtn\(e\.currentTarget, onclick\)/);
    expect(schools).toMatch(/actionCircle\('student', 'کلاس‌ها و معلم‌ها'/);
    expect(schools).toMatch(/actionCircle\('zap', 'وضعیت همکاری'/);
    expect(schools).toMatch(/actionCircle\('edit', 'ویرایش'/);
    expect(schools).toMatch(/actionCircle\('pause', 'غیرفعال‌سازی/);
    expect(schools).toMatch(/actionCircle\('bot', 'کد اتصال معلم/);
    expect((schools.match(/actionCircle\('trash'/g) ?? []).length).toBe(2);
    expect(schools).toMatch(/confirmModal\(\{ title: 'غیرفعال‌سازی مدرسه'/);
    expect(schools).toMatch(/confirmModal\(\{ title: 'حذف کامل مدرسه'/);
    expect(views).toMatch(/\.card-circles\s*\{[^}]*border-inline-start:\s*1px dashed var\(--border\)/);
    expect(views).toMatch(/\.card-circles\s*\{[^}]*padding-inline-start:\s*var\(--sp-3\)/);
    const mobileCircles = views.match(/@media \(max-width: 720px\) \{\s*\.card-circles \{[^}]*\}/);
    expect(mobileCircles![0]).toMatch(/border-inline-start:\s*0/);
    expect(mobileCircles![0]).toMatch(/padding-inline-start:\s*0/);
  });

  test('۱.۲۷.۷۱ — پروفایل کلاسیک: اقدام کلیدی برچسب روشن دارد و حذف/معلم‌ها سیم‌کشی مستقیم‌اند', () => {
    const profile = readFileSync(join(__dirname, '../../public/assets/js/views/student-profile.js'), 'utf8');
    expect(profile).toMatch(/'اقدامات پرونده/);
    expect(profile).toMatch(/profile-head__actions/);
    expect(profile).toMatch(/lockBtn\(e\.currentTarget, onclick\)/);
    expect(profile).toMatch(/openStudentDelete\(student/);
    expect(profile).toMatch(/openTeacherManager\(student/);
    const sharedDelete = readFileSync(join(__dirname, '../../public/assets/js/student-delete.js'), 'utf8');
    expect(sharedDelete).toMatch(/delete-check/);
    expect(sharedDelete).toMatch(/force=true/);
    const sharedTeachers = readFileSync(join(__dirname, '../../public/assets/js/student-teachers.js'), 'utf8');
    expect(sharedTeachers).toMatch(/\/teachers`, \{/);
    expect(sharedTeachers).toMatch(/\/teachers\/\$\{t\.id\}/);
    expect(views).toMatch(/\.dd__item\s*\{[^}]*min-height:\s*(3[8-9]|[4-9]\d)px|\.dd__item\s*\{[^}]*padding/);
  });

  test('۱.۱۲.۰ — UX روانی ناوبری: گود اسکرول پایدار + ارتفاع ثابت اوتلت + قفل مشغولی دکمه', () => {
    const htmlRule = base.match(/html\s*\{[^}]*overflow-y:\s*scroll[^}]*\}/);
    expect(htmlRule).toBeTruthy();
    expect(htmlRule![0]).toMatch(/scrollbar-gutter:\s*stable/);
    expect(base).toMatch(/\.content\s*\{[^}]*min-height:\s*58vh/);
    expect(components).toMatch(/\.btn\.is-busy[^{]*\{/);
    expect(components).toMatch(/@keyframes btn-spin/);
  });

  test('۱.۱۱.۰ — داشبورد مدیر: ردیف قهرمان «کارهای من» + «اطلاع‌رسانی» هم‌قد و هم‌تراز', () => {
    expect(views).toMatch(/\.dash-duo\s*\{[^}]*align-items:\s*stretch/);
    expect(views).toMatch(/\.dash-duo\s*>\s*\.card\s*\{[^}]*flex-direction:\s*column[^}]*height:\s*100%/);
    expect(views).toMatch(/\.dash-duo\s+\.card__body\s*\{[^}]*flex:\s*1/);
    expect(views).toMatch(/\.dash-duo\s+\.todo-list\s*\{[^}]*max-height/);
    expect(views).toMatch(/@media\s*\(min-width:\s*1080px\)\s*\{\s*\.dash-duo\s*\{[^}]*minmax\(0,\s*2fr\)\s+minmax\(300px,\s*1fr\)/);
  });

  test('۱.۱۱.۰ — داشبورد مدیر: «خط زمانی امروز» حذف شده و «دانش‌افزایی» بالای صفحه است', () => {
    const dash = readFileSync(join(__dirname, '../../public/assets/js/views/dashboard.js'), 'utf8');
    expect(dash).not.toMatch(/todayTimelineCard/);
    expect(dash).not.toMatch(/'خط زمانی امروز'/);
    const office = dash.match(/function officeDashboard[\s\S]*?\n\}/)?.[0] ?? '';
    expect(office).toMatch(/dash-duo/);
    expect(office).toMatch(/announcementsCard\(announcements\)/);
    expect(office).toMatch(/knowledgeCard\(knowledge\)/);
    const duoIdx = office.indexOf('dash-duo');
    const knIdx = office.indexOf('knowledgeCard(knowledge)');
    const kpiIdx = office.indexOf("class: `kpi-grid");
    expect(duoIdx).toBeGreaterThan(-1);
    expect(knIdx).toBeGreaterThan(duoIdx);
    expect(kpiIdx).toBeGreaterThan(knIdx);
    const ther = dash.match(/function therapistDashboard[\s\S]*?\n\}/)?.[0] ?? '';
    const infoIdx = ther.indexOf('infoGrid(knowledge, announcements)');
    const heroIdx = ther.indexOf('heroScore(');
    expect(infoIdx).toBeGreaterThan(-1);
    expect(heroIdx).toBeGreaterThan(infoIdx);
  });

  test('۱.۲۳.۰ — فاز ۴ جریان پیوسته: سنجش روزانه (ثبت زنجیره‌ای بدون شکستن فوکوس) + فهرست دانش‌آموزان (ترکیبی)', () => {
    const screening = readFileSync(join(__dirname, '../../public/assets/js/views/screening.js'), 'utf8');
    expect(screening).toMatch(/entries = \[res\.data, \.\.\.entries\]/);
    expect(screening).toMatch(/old\.replaceWith\(fresh\);\s*\n\s*flashNode\(fresh\)/);
    expect(screening).toMatch(/collapseRemove\(old\)/);
    expect(screening).toMatch(/input\.focus\(\)/);
    expect(screening).toMatch(/resultsZone\.replaceChildren\(\.\.\.\[kpis, chartCard, breakdownCard, followCard, handledCard, listCard\]\.filter\(Boolean\)\)/);
    expect(screening).not.toMatch(/searchRefocus/);

    const students = readFileSync(join(__dirname, '../../public/assets/js/views/students.js'), 'utf8');
    expect(students).toMatch(/ctl\.patch\(res\.data\)/);
    expect(students).toMatch(/ctl\.patch\(student\)/);
    expect(students).toMatch(/collapseRemove\(old\)/);
    expect(students).toMatch(/meta: \{ \.\.\.\(result\.meta \?\? \{\}\), total/);
    expect(students).toMatch(/quietSync: refreshRows/);
    expect(students).not.toMatch(/renderStudents\(container\)/);
    expect(students).not.toMatch(/skeletonState\('table', 4\)/);
  });

  test('۱.۲۴.۰ — بازخوانی سراسری: رفع‌های ممیزی رفتاری روی ۲۴ نما', () => {
    const settings = readFileSync(join(__dirname, '../../public/assets/js/views/settings.js'), 'utf8');
    expect(settings).toMatch(/onSelect: selectTab/);
    expect(settings).not.toMatch(/tabBar\.root\.querySelectorAll\('\.tab'\)/);

    const staff = readFileSync(join(__dirname, '../../public/assets/js/views/staff.js'), 'utf8');
    expect(staff).toMatch(/renderTbody\(rows\.filter\(matchesFilter\)\)|list\.filter\(matchesFilter\)/);
    expect(staff).toMatch(/function updateCountBadge\(/);

    const schools = readFileSync(join(__dirname, '../../public/assets/js/views/schools.js'), 'utf8');
    expect(schools).toMatch(/actionCircle\('check', 'فعال‌سازی'/);
    expect(schools).toMatch(/\/activate`/);

    const wd = readFileSync(join(__dirname, '../../public/assets/js/views/working-day.js'), 'utf8');
    expect(wd).toMatch(/finally \{\s*\n\s*btn\.disabled = false/);

    const finance = readFileSync(join(__dirname, '../../public/assets/js/views/finance.js'), 'utf8');
    expect((finance.match(/lockBtn\(btn/g) ?? []).length).toBeGreaterThanOrEqual(3);

    const profile = readFileSync(join(__dirname, '../../public/assets/js/views/student-profile.js'), 'utf8');
    expect(profile).toMatch(/const btn = e\.currentTarget/);

    const screening = readFileSync(join(__dirname, '../../public/assets/js/views/screening.js'), 'utf8');
    expect(screening).toMatch(/paintCounts\(\)/);
  });

  test('۱.۲۵.۰۳ — گزارش‌ها: جریان پیوسته (تغییر بازه کل نما را با اسکلت بازسازی نمی‌کند)', () => {
    const rp = readFileSync(join(__dirname, '../../public/assets/js/views/reports.js'), 'utf8');
    expect(rp).toMatch(/class: 'report-content'/);
    expect(rp).toMatch(/content\.classList\.add\('is-loading'\)/);
    expect(rp).toMatch(/content\.classList\.remove\('is-loading'\)/);
    expect(rp).not.toMatch(/onclick: \(\) => renderReports\(container\)/);
    expect(rp).not.toMatch(/renderReports\(container\);\s*\n\s*\}/);
    expect(rp).toMatch(/onclick: \(\) => load\(\)/);
    expect(rp).toMatch(/skeletonState\('table', 6\)/);
    expect((rp.match(/myGen !== renderGen/g) ?? []).length).toBeGreaterThanOrEqual(4);
    const css = readFileSync(join(__dirname, '../../public/assets/css/views.css'), 'utf8');
    expect(css).toMatch(/\.report-content\.is-loading \{ opacity: \.55/);
    expect(css).toMatch(/@media \(prefers-reduced-motion: reduce\) \{\s*\n\s*\.report-content \{ transition: none; \}/);
  });

  test('۱.۲۵.۰۴ — نیازهای ویژه: جریان پیوسته (فیلتر کل نما را با اسکلت بازسازی نمی‌کند؛ سوییچ سنجه بدون درخواست)', () => {
    const sn = readFileSync(join(__dirname, '../../public/assets/js/views/special-needs.js'), 'utf8');
    expect(sn).not.toMatch(/renderSpecialNeeds\(container\);\s*\}\)/);
    expect((sn.match(/state\.schoolId = v; load\(\)/g) ?? []).length).toBe(1);
    expect((sn.match(/state\.grade = v; load\(\)/g) ?? []).length).toBe(1);
    expect((sn.match(/state\.severity = v; load\(\)/g) ?? []).length).toBe(1);
    expect(sn).toMatch(/onclick: \(\) => setMetric\(m\.key\)/);
    expect(sn).toMatch(/function setMetric\(key\) \{[\s\S]{0,500}repaintData\(\);/);
    expect(sn).not.toMatch(/function setMetric\(key\) \{[\s\S]{0,500}api\./);
    expect(sn).toMatch(/class: 'data-zone'/);
    expect(sn).toMatch(/dataZone\.classList\.add\('is-loading'\)/);
    expect(sn).toMatch(/dataZone\.classList\.remove\('is-loading'\)/);
    expect((sn.match(/myGen !== snGen/g) ?? []).length).toBeGreaterThanOrEqual(3);
    expect((sn.match(/skeletonState\('table', 5\)/g) ?? []).length).toBe(1);
  });

  test('۱.۲۵.۰۴ — مالی: CSS تزریقی حذف شد و refresh پالس نرم دارد', () => {
    const fin = readFileSync(join(__dirname, '../../public/assets/js/views/finance.js'), 'utf8');
    expect(fin).not.toMatch(/createElement\('style'\)/);
    expect(fin).not.toMatch(/ensureFinStyles/);
    expect((fin.match(/class: '[^']*data-zone'/g) ?? []).length).toBe(3);
    expect(fin).toMatch(/n\.classList\.add\('is-loading'\)/);
    expect(fin).toMatch(/finally \{/);
    const css = readFileSync(join(__dirname, '../../public/assets/css/views.css'), 'utf8');
    expect(css).toMatch(/\.fin-bar \{ width: 100%; max-width: 420px/);
    expect(css).toMatch(/body\.fin-print-on > \*:not\(\.fin-report-host\) \{ display: none !important; \}/);
    expect(css).toMatch(/\.data-zone\.is-loading \{ opacity: \.55/);
    expect(css).toMatch(/@media \(prefers-reduced-motion: reduce\) \{\s*\n\s*\.data-zone \{ transition: none; \}/);
  });

  test('۱.۲۵.۰۴ — طرح درمان: ذخیره/غیرفعال‌سازی فقط ناحیهٔ فهرست را تازه می‌کند', () => {
    const tp = readFileSync(join(__dirname, '../../public/assets/js/views/treatment-plans.js'), 'utf8');
    expect(tp).not.toMatch(/refresh = \(\) => renderTreatmentPlans\(container\)/);
    expect(tp).toMatch(/function refresh\(\) \{ load\(\); \}/);
    expect(tp).toMatch(/class: 'data-zone'/);
    expect(tp).toMatch(/zone\.classList\.add\('is-loading'\)/);
    expect(tp).toMatch(/zone\.classList\.remove\('is-loading'\)/);
    expect((tp.match(/skeletonState\('cards', 3\)/g) ?? []).length).toBe(1);
    expect((tp.match(/api\.get\('\/api\/pathway-templates'\)/g) ?? []).length).toBe(1);
    expect((tp.match(/api\.get\('\/api\/clinical-targets'\)/g) ?? []).length).toBe(1);
  });
});

describe('گیت ۱.۲۵.۱۰ — گزارش‌ها / صندوق اعلان‌ها / طرح درمان', () => {
  const js = (f: string) => readFileSync(join(__dirname, '../../public/assets/js', f), 'utf8');

  test('گزارش‌ها: برچسب از/تا در گروه چفت‌شده است — دیگر برچسبِ یتیم روی خط شکسته ساخته نمی‌شود', () => {
    const rp = js('views/reports.js');
    expect((rp.match(/class: 'rpt-field'/g) ?? []).length).toBe(6);
    expect((rp.match(/class: 'rpt-presets'/g) ?? []).length).toBe(3);
    expect((rp.match(/class: 'rpt-actions'/g) ?? []).length).toBe(3);
    expect(rp).not.toMatch(/marginInlineStart: 'var\(--sp-2\)'.*از/);
    expect(rp).not.toMatch(/fontSize: 'var\(--fs-sm\)' \} \}, 'تا'\)/);
    const css = readFileSync(join(__dirname, '../../public/assets/css/views.css'), 'utf8');
    expect(css).toMatch(/\.rpt-field \{ display: flex; align-items: center; gap: 7px; min-width: 0; \}/);
    expect(css).toMatch(/\.rpt-field \{ flex: 1 1 100%; \}/);
    expect((rp.match(/kpi-grid kpi-grid--rpt/g) ?? []).length).toBe(2);
    expect(css).toMatch(/\.kpi-grid--rpt \{ grid-template-columns: repeat\(auto-fit, minmax\(280px, 1fr\)\); \}/);
    expect(rp).toMatch(/s\.studentId\s*\n\s*\?/);
  });

  test('نمودار ستونی: برچسب‌های محور با تراکم کنترل‌شده — هر برچسب ≥۴۶px جای دارد', () => {
    const ch = js('charts.js');
    expect(ch).toMatch(/tickEvery = Math\.max\(1, Math\.ceil\(\(points\.length \* 46\) \/ W\)\)/);
    expect(ch).toMatch(/i % tickEvery === 0/);
    expect(ch).not.toMatch(/points\.length <= 16 \|\|/);
  });

  test('صندوق اعلان‌ها: «تلاش دوبارهٔ همه» در سربرگ بخش ناموفق‌هاست نه پایین صفحه؛ ردیف‌ها کلاس‌دار و بی‌متای خالی', () => {
    const ob = js('views/outbox.js');
    expect(ob).toMatch(/marginInlineStart: 'auto' \}, onclick: \(e\) => lockBtn\(e\.currentTarget, retryAll\)/);
    expect(ob).toMatch(/makeSection\('failed', 'ناموفق‌ها', 'پس از ۵ تلاش متوقف شده‌اند — علت در خطای ردیف\.', retryAllBtn\)/);
    expect(ob).not.toMatch(/outlet\.append\(retryRow\)/);
    expect(ob).toMatch(/class: 'ob-row'/);
    expect(ob).toMatch(/meta\.length \? el\('div', \{ class: 'cell-sub' \}/);
    expect(ob).not.toMatch(/meta\.join\(' · '\) \|\| '—'/);
    const css = readFileSync(join(__dirname, '../../public/assets/css/views.css'), 'utf8');
    expect(css).toMatch(/\.ob-row__main \{ flex: 1 1 100%; \}/);
    expect(css).toMatch(/\.ob-row__side \{ flex: 1 1 100%; justify-content: space-between; \}/);
  });

  test('طرح درمان: جابه‌جایی جلسه روی لمسی (بالا/پایین) + بدون پاراگراف راهنمای استفاده', () => {
    const tp = js('views/treatment-plans.js');
    expect((tp.match(/tpl-session__move/g) ?? []).length).toBe(2);
    expect(tp).toMatch(/insertBefore\(block, p\); renumber\(\)/);
    expect(tp).toMatch(/insertBefore\(n, block\); renumber\(\)/);
    expect(tp).not.toMatch(/جلسه‌ها را با دستگیرهٔ ⠿ جابه‌جا کنید/);
    expect(tp).not.toMatch(/هر جلسه: هدف \+ معیار تسلط \+ کارت‌ها/);
    expect(tp).not.toMatch(/شالودهٔ مداخلهٔ دانش‌آموز است/);
    const css = readFileSync(join(__dirname, '../../public/assets/css/views.css'), 'utf8');
    expect(css).toMatch(/\.tpl-card__actions \.btn \{ width: 100%; \}/);
  });
});
