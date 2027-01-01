import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/* ۱.۳۰.۲۳ — طرح C برندهٔ مسابقهٔ سه‌طرحی «روز تعطیلی حضوری»: تبدیل گروهی نوبت‌های یک روز
   به مجازی/حضوری + اطلاع‌رسانی خودکار خانواده‌ها. قرارداد فرانت/کارگر: صفر مهاجرت، صفر کرون،
   دو اندپوینت تازه (رجیستری ۴۵۲→۴۵۴)، ledger در settings و dedup پایدار */

const ROOT = join(__dirname, '../..');
const read = (p: string) => readFileSync(join(ROOT, p), 'utf8');

const appts = read('public/assets/js/views/appointments.js');
const schemas = read('src/core/shared/schemas.ts');
const sharedIndex = read('src/core/shared/index.ts');
const constants = read('src/core/shared/constants.ts');
const templates = read('src/core/notify/templates.ts');
const timelinePure = read('src/application/student-timeline/pure.ts');
const dayVirtual = read('src/domain/appointment-core/day-virtual.ts');
const apptService = read('src/domain/appointment-core/service.ts');
const apptRoutes = read('src/domain/appointment-core/routes.ts');
const apptIndex = read('src/domain/appointment-core/index.ts');
const notifyService = read('src/application/notify/service.ts');
const composition = read('src/application/api-routing/composition.ts');
const registry = JSON.parse(read('docs/route-registry.json')) as { summary: { totalEndpoints: number } };

describe('گام ۳ «روز تعطیلی حضوری» — قرارداد تبدیل گروهی روز به مجازی', () => {
  test('دو اندپوینت تازه در رجیستری (۴۵۴؛ پس از مرج با درخت تشخیص و تصمیم درختی ۴۶۳ و مرور کلینیک ۴۶۴ در ۵۵ ماژول)', () => {
    expect(registry.summary.totalEndpoints).toBe(464);
    expect(apptRoutes).toContain("app.post('/api/appointments/day-delivery'");
    expect(apptRoutes).toContain("app.post('/api/appointments/day-delivery/:ymd/undo'");
    expect(apptRoutes).toContain("requireRole('manager', 'secretary', 'therapist')");
    expect(schemas).toContain('DayDeliverySchema');
    expect(schemas).toContain('dry_run: z.boolean().optional().default(false)');
    expect(schemas).toContain('notify: z.boolean().optional().default(true)');
    expect(sharedIndex).toContain('DayDeliverySchema');
  });

  test('توابع خالص طرح C — برنامهٔ تبدیل، ledger بازگشت و dedup پایدار، بی‌D1 آزمون‌پذیر', () => {
    expect(dayVirtual).toContain('export function planDayDelivery');
    expect(dayVirtual).toContain("cancelled += 1");
    expect(dayVirtual).toContain("DAY_VIRTUAL_FLAG_PREFIX = 'virtual_day:'");
    expect(dayVirtual).toContain('export function parseDayVirtualFlag');
    expect(dayVirtual).toContain('export function mergeDayVirtualFlag');
    expect(dayVirtual).toContain('export function dayDeliveryDedupKey');
    expect(dayVirtual).toContain('`vd:${kind}:${ymd}:${chatId}`');
    expect(dayVirtual).toContain('export function flagScopeAllowsUndo');
    expect(apptIndex).toContain('planDayDelivery');
  });

  test('سرویس: گارد روز گذشته، UPDATE شرطی idempotent، آودیت دسته‌ای و coerce نوبت تازه', () => {
    expect(apptService).toContain("action: 'appointment.day_delivery'");
    expect(apptService).toContain("action: 'appointment.day_delivery_undo'");
    expect(apptService).toContain("COALESCE(delivery_mode, 'in_person') != ?");
    expect(apptService).toContain('روز گذشته دیگر قابل تبدیل نیست');
    expect(apptService).toContain("reason: { from: null, to: 'day_virtual_flag' }");
    expect(apptService).toContain('setDayDeliveryNotifier');
    expect(apptService).toContain('day_delivery.notify.failed');
  });

  test('قالب‌های اعلان روز مجازی + رجیستری + عنوان تایم‌لاین', () => {
    expect(constants).toContain("'day_virtual',");
    expect(constants).toContain("'day_virtual_revert'");
    expect(templates).toContain("case 'day_virtual':");
    expect(templates).toContain("case 'day_virtual_revert':");
    expect(templates).toContain('درسنامه و تکلیف جلسه از طریق همین ربات برای شما ارسال می‌شود');
    expect(timelinePure).toContain("day_virtual: 'اطلاع‌رسانی روز مجازی به خانواده ارسال شد'");
    expect(timelinePure).toContain("day_virtual_revert: 'اطلاع‌رسانی بازگشت به حضوری ارسال شد'");
    expect(notifyService).toContain('async notifyDayDelivery(notice: DayDeliveryNotice)');
    expect(notifyService).toContain('dayDeliveryDedupKey(kind, notice.dateYmd, chat)');
    expect(composition).toContain('appointments.setDayDeliveryNotifier((notice) => notify.notifyDayDelivery(notice))');
  });

  test('فرانت تقویم: دکمهٔ سطح روز با پیش‌نمایش dry_run + تیک اطلاع‌رسانی + بازآرایی', () => {
    expect(appts).toContain('api.post(\'/api/appointments/day-delivery\', { date_ymd: ymd, mode, dry_run: true, notify: true })');
    expect(appts).toContain('api.post(\'/api/appointments/day-delivery\', { date_ymd: ymd, mode, dry_run: false, notify: notifyInput.checked })');
    expect(appts).toContain("'تبدیل روز به مجازی'");
    expect(appts).toContain("'بازگشت روز به حضوری'");
    expect(appts).toContain('syncDayDeliveryBtn');
    expect(appts).toContain('اطلاع‌رسانی به خانواده‌ها با ربات بله');
  });

  test('قواعد no-slop/a11y — بدون گرادیان، هدف لمسی ۴۴px برای ردیف تیک، بدون CSS تازه', () => {
    expect(appts).not.toMatch(/linear-gradient/);
    expect(appts).not.toMatch(/backdrop-filter/);
    expect(appts).toContain("minHeight: '44px'");
    expect(appts).toContain("borderRadius: 'var(--radius)'");
    expect(appts).toMatch(/openModal\(\{\s*title: mode === 'virtual' \? 'تبدیل روز به مجازی' : 'بازگشت روز به حضوری'/s);
  });
});
