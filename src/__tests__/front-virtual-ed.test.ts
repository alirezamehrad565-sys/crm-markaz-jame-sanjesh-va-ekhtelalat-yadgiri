import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/* ۱.۳۰.۲۱ — آموزش مجازی: قرارداد فرانت (مسابقهٔ طراحی — طرح برنده A + کلید دادهٔ B)
   هاید دو آیکون دک، رادیو حالت برگزاری، کارت مجازی متمایز، شیت جزئیات با ارسال ربات، آمار من درمانگر */

const FRONT = join(__dirname, '../../public/assets/js');
const read = (p: string) => readFileSync(join(FRONT, p), 'utf8');

const dock = read('dock.js');
const sessionType = read('session-type.js');
const appointments = read('views/appointments.js');
const reports = read('views/reports.js');
const myStats = read('views/my-stats.js');
const exerciseSend = read('exercise-send.js');
const cssViews = readFileSync(join(__dirname, '../../public/assets/css/views.css'), 'utf8');
const migration167 = readFileSync(join(__dirname, '../../migrations/0167_virtual_ed_delivery.sql'), 'utf8');
const schemas = readFileSync(join(__dirname, '../../src/core/shared/schemas.ts'), 'utf8');
const apptRoutes = readFileSync(join(__dirname, '../../src/domain/appointment-core/routes.ts'), 'utf8');
const apptService = readFileSync(join(__dirname, '../../src/domain/appointment-core/service.ts'), 'utf8');
const weekCopy = readFileSync(join(__dirname, '../../src/domain/appointment-core/week-copy.ts'), 'utf8');
const exbRoutes = readFileSync(join(__dirname, '../../src/domain/exercise-bank/routes.ts'), 'utf8');
const exbService = readFileSync(join(__dirname, '../../src/domain/exercise-bank/service.ts'), 'utf8');

describe('۱.۳۰.۲۱ — دک درمانگر: «سنجش روزانه» و «تنظیمات» هاید شد', () => {
  test('MORE_ITEMS دک دیگر #/screening و #/settings ندارد (دک فقط برای therapist نصب می‌شود)', () => {
    expect(dock).not.toContain("hash: '#/screening'");
    expect(dock).not.toContain("hash: '#/settings'");
    expect(dock).toContain("session.user?.role !== 'therapist'");
    /* آیتم‌های مجاز دک دست‌نخورده می‌مانند */
    for (const keep of ['#/waitlist', '#/treatment-plans', '#/games', '#/case-event-types', '#/bug-report']) {
      expect(dock).toContain(`hash: '${keep}'`);
    }
  });

  test('گیت مسیرهای سروری تغییر نکرده — #/screening و #/settings همچنان دفتر-فقط', () => {
    const gate = readFileSync(join(__dirname, 'front-therapist-hours-gate.test.ts'), 'utf8');
    expect(gate).toContain('#/screening');
  });
});

describe('۱.۳۰.۲۱ — حالت برگزاری نوبت: حضوری/مجازی', () => {
  test('مهاجرت 0167: ستون فقط-افزودنی + پیوند نرم بستهٔ تمرین به نوبت', () => {
    expect(migration167).toContain("ALTER TABLE appointments ADD COLUMN delivery_mode TEXT NOT NULL DEFAULT 'in_person'");
    expect(migration167).toContain('ALTER TABLE exercise_batches ADD COLUMN appointment_id TEXT');
    expect(migration167).toContain('idx_appointments_delivery_mode');
    expect(migration167).toContain('idx_exercise_batches_appointment');
    expect(migration167).not.toMatch(/DROP|DELETE FROM|UPDATE appointments/i);
  });

  test('schema مشترک: delivery_mode در ساخت/ویرایش نوبت + appointment_id در بستهٔ تمرین', () => {
    expect(schemas).toMatch(/DELIVERY_MODE_KEYS/);
    expect(schemas).toMatch(/session_type: z\.enum\(SESSION_TYPE_KEYS\)\.nullish\(\),\s*\n\s*delivery_mode: z\.enum\(DELIVERY_MODE_KEYS\)\.nullish\(\)/);
    expect(schemas).toMatch(/UpdateAppointmentSchema = z\.object\(\{\s*\n\s*note: z\.string\(\)\.max\(2000\)\.nullish\(\),\s*\n\s*delivery_mode: z\.enum\(DELIVERY_MODE_KEYS\)\.optional\(\)/);
    expect(schemas).toMatch(/CreateExerciseBatchSchema[\s\S]{0,400}appointment_id: UuidSchema\.nullable\(\)\.optional\(\)/);
  });

  test('دامنهٔ نوبت: INSERT/SELECT/کپی هفته/PATCH همه delivery_mode را حمل می‌کنند', () => {
    expect(apptService).toContain('session_type, delivery_mode, note, version, created_by)');
    expect(apptService).toMatch(/input\.deliveryMode === 'virtual' \? 'virtual' : 'in_person'/);
    expect(apptService).toMatch(/UPDATE appointments SET note = \?, delivery_mode = \?, version = version \+ 1/);
    expect(weekCopy).toContain('session_type, delivery_mode, note, version, batch_id, created_by, created_at, updated_at');
    expect(weekCopy).toMatch(/item\.row\.delivery_mode \?\? 'in_person'/);
    expect(apptRoutes).toMatch(/deliveryMode: body\.delivery_mode \?\? null/);
    expect(apptRoutes).toMatch(/deliveryMode: body\.delivery_mode \}/);
  });

  test('فرم «نوبت جدید»: رادیوکارت حالت برگزاری با الگوی path-choice + payload delivery_mode', () => {
    expect(appointments).toMatch(/import \{ sessionTypeOf, sessionTypeChip, sessionTypeOptions, deliveryChip, DELIVERY_MODES \} from '\.\.\/session-type\.js';/);
    expect(appointments).toMatch(/class: 'path-choice deliv-choice', role: 'radiogroup', 'aria-label': 'حالت برگزاری'/);
    expect(appointments).toMatch(/role: 'radio', dataset: \{ value: d\.key \}/);
    expect(appointments).toMatch(/delivery_mode: pickedDeliv === 'virtual' \? 'virtual' : null,/);
    expect(appointments).toContain('حالت برگزاری');
    expect(appointments).toContain('نوبت آموزش مجازی ثبت شد');
  });

  test('کارت تقویم: کلاس grid-appt--virtual با انتخابگر دو-کلاسه + بج مجازی + خط «حالت: مجازی» در tooltip', () => {
    expect(appointments).toMatch(/\$\{a\.deliveryMode === 'virtual' \? ' grid-appt--virtual' : ''\}/);
    expect(appointments).toMatch(/tall && a\.deliveryMode === 'virtual' \? deliveryChip\('virtual'\) : null/);
    expect(appointments).toContain("...(a.deliveryMode === 'virtual' ? ['حالت: مجازی'] : []),");
    /* specificity دو-کلاسه — تا آبشار پایین‌تر پس‌زمینه/مرز را بازننویسد */
    expect(cssViews).toMatch(/\.grid-appt\.grid-appt--virtual \{[^}]*border: 1px dashed/);
    expect(cssViews).toMatch(/\.appt-badge--virtual \{/);
    /* گیت no-slop: ترنزیشن فقط رنگ/مرز */
    expect(cssViews).toMatch(/\.grid-appt\.grid-appt--virtual \{[^}]*transition: border-color 150ms ease, background-color 150ms ease/);
    expect(cssViews).not.toMatch(/\.grid-appt--virtual[^{]*\{[^}]*gradient/);
    /* دکمهٔ ارسال per-student: کلاس مستقل بدون hover قرمز + هدف لمسی ≥۴۴ روی لمسی */
    expect(appointments).toMatch(/class: 'appt-send-btn'/);
    expect(cssViews).toMatch(/\.appt-send-btn \{/);
    expect(cssViews).not.toMatch(/\.appt-send-btn:hover \{[^}]*error/);
    expect(cssViews).toMatch(/@media \(pointer: coarse\) \{\s*\.appt-send-btn \{ width: 44px; height: 44px; \}/);
  });

  test('شیت جزئیات: ردیف «حالت برگزاری» + دکمهٔ ارسال ربات + تبدیل مجازی/حضوری', () => {
    expect(appointments).toMatch(/row\('حالت برگزاری', a\.deliveryMode === 'virtual' \? deliveryChip\('virtual'\) : 'حضوری'\)/);
    expect(appointments).toContain("'ارسال درسنامه/تکلیف'");
    expect(appointments).toContain("'تبدیل به مجازی'");
    expect(appointments).toContain("'تبدیل به حضوری'");
    expect(appointments).toMatch(/delivery_mode: nextMode, version: a\.version/);
    expect(appointments).toMatch(/روی آیکون ارسال کنار نام هر دانش‌آموز بزنید/);
  });

  test('پیوند ارسال↔جلسه: exercise-send appointment_id را می‌فرستد و سرور اعتبار/مالکیت چک می‌کند', () => {
    expect(exerciseSend).toMatch(/export async function openExerciseSendModal\(\{ student, onSent, preset, appointmentId \} = \{\}\)/);
    expect(exerciseSend).toContain('payload.appointment_id = appointmentId');
    expect(exbRoutes).toMatch(/appointmentId: body\.appointment_id \?\? null/);
    expect(exbService).toContain('INSERT INTO exercise_batches (id, student_id, package_id, appointment_id, title, note, assigned_by, assigned_via)');
    expect(exbService).toMatch(/شما فقط می‌توانید تکلیف نوبت‌های خودتان را ثبت کنید/);
  });
});

describe('۱.۳۰.۲۱ — آمار من درمانگر: تعداد جلسات آموزش مجازی پایان دوره', () => {
  test('endpoint /api/my/virtual-stats: therapist قفل به خودش، دفتر با staff_id', () => {
    expect(apptRoutes).toMatch(/app\.get\('\/api\/my\/virtual-stats', requireRole\('manager', 'secretary', 'therapist'\)/);
    expect(apptRoutes).toMatch(/شما فقط آمار جلسات خودتان را می‌بینید/);
    expect(apptService).toMatch(/async virtualStats\(input: \{ staffId: string; from: string; to: string \}\)/);
    expect(apptService).toContain("eb.appointment_id = a.id AND eb.sent_at IS NOT NULL");
    expect(apptService).toMatch(/delivery_mode \?\? 'in_person'\) === 'virtual'/);
    expect(apptService).toMatch(/virtualSessions: virtual\.length/);
    expect(apptService).toMatch(/virtualSends: virtual\.reduce/);
    expect(apptService).toMatch(/inPersonSessions: rows\.length - virtual\.length/);
  });

  test('دسترس‌پذیری: مسیر #/reports درمانگر به my-stats می‌رود و کارت آموزش مجازی همان‌جاست', () => {
    const app = read('app.js');
    const myStats = read('views/my-stats.js');
    /* router: درمانگر → myStatsView (مقصد واقعی «آمار من») */
    expect(app).toMatch(/register\('#\/reports', \{[\s\S]*?if \(session\.user\?\.role === 'therapist'\) return myStatsView\(c\);[\s\S]*?return reportsView\(c\);/);
    /* کارت مجازی داخل my-stats است — نه در reports که برای درمانگر تب دفتری دارد */
    expect(myStats).toContain("'آموزش مجازی شما'");
    expect(myStats).toContain('`/api/my/virtual-stats${qs({ from, to })}`');
    expect(myStats).toContain('جلسات آموزش مجازی');
    expect(myStats).toContain('ارسال تکلیف/درسنامه');
    expect(myStats).toContain('دریافت گزارش');
    expect(myStats).toMatch(/tehranTimeOfIso/); /* ساعت تهران، نه برش UTC */
    /* reports.js برای درمانگر شاخهٔ ویژه ندارد — تب‌های دفتری فقط دفتر */
    expect(reports).not.toMatch(/buildVirtualView/);
  });

  test('پیوند ارسال↔جلسه: تعلق دانش‌آموز به نوبت هم چک می‌شود', () => {
    expect(exbService).toMatch(/EXISTS \(SELECT 1 FROM appointment_students s WHERE s\.appointment_id = a\.id AND s\.student_id = \?\)/);
    expect(exbService).toContain('دانش‌آموز در نوبت انتخاب‌شده نیست');
  });
});
