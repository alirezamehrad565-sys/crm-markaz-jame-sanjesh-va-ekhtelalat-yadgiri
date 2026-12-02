export type TutorialRole = 'manager' | 'secretary' | 'therapist';

export interface TutorialStep {
  id: string;
  role: TutorialRole;
  title: string;
  text: string;
  path: string;
  selector: string | null;
}

function nav(hash: string): string {
  return `[data-nav="${hash}"]`;
}

function step(
  id: string,
  role: TutorialRole,
  title: string,
  text: string,
  path: string,
  selector: string | null
): TutorialStep {
  return { id, role, title, text, path, selector };
}

export const MANAGER_STEPS: TutorialStep[] = [
  step('mgr-01-welcome', 'manager', 'به «مرکز جامع» خوش آمدید',
    'این تور کوتاه، صفحه‌های اصلی مرکز را از دید مدیر نشان می‌دهد. هر لحظه می‌توانید با «رد کردن» خارج شوید — تور هیچ مسیری را قفل نمی‌کند.',
    '#/dashboard', null),
  step('mgr-02-appointments', 'manager', 'تقویم نوبت‌ها',
    'برنامهٔ نوبت‌های مرکز اینجاست: ثبت، جابه‌جایی و مرور نوبت‌های روز و هفته. منشی هم به همین صفحه دسترسی دارد.',
    '#/appointments', nav('#/appointments')),
  step('mgr-03-screening', 'manager', 'سنجش روزانه',
    'چک‌لیست سنجش روزانهٔ نوآموزان؛ کارهای امروزِ سنجش را همین‌جا دنبال می‌کنید.',
    '#/screening', nav('#/screening')),
  step('mgr-04-students', 'manager', 'دانش‌آموزان',
    'پروندهٔ هر دانش‌آموز از همین فهرست باز می‌شود: ارزیابی‌ها، گزارش پیشرفت و روند درمان.',
    '#/students', nav('#/students')),
  step('mgr-05-treatment-plans', 'manager', 'طرح درمان',
    'طرح‌های درمان و مداخلات؛ برنامهٔ هر کودک و وضعیت اجرای آن را این‌جا می‌بینید.',
    '#/treatment-plans', nav('#/treatment-plans')),
  step('mgr-06-games', 'manager', 'بازی‌ها',
    'بسته‌های بازی شناختی و پیش‌نمایش آن‌ها؛ درمانگر از همین‌جا بازی را برای کودک تجویز می‌کند.',
    '#/games', nav('#/games')),
  step('mgr-07-reports', 'manager', 'آمار دوره',
    'گزارش آماری دوره و شاخص‌های مرکز — جمع‌بندی فعالیت‌ها در یک بازهٔ زمانی.',
    '#/reports', nav('#/reports')),
  step('mgr-08-staff', 'manager', 'کارکنان',
    'مدیریت همکاران مرکز: پروندهٔ شغلی، دسترسی‌ها و وضعیت هر درمانگر و منشی.',
    '#/staff', nav('#/staff')),
  step('mgr-09-backup', 'manager', 'پشتیبان‌گیری',
    'تهیهٔ نسخهٔ پشتیبان از داده‌های مرکز. توصیه می‌شود بازهٔ منظم پشتیبان‌گیری را فراموش نکنید.',
    '#/backup', nav('#/backup')),
  step('mgr-10-end', 'manager', 'تنظیمات و پایان تور',
    'بازهٔ کاری مرکز، اعلان‌ها و «اجرای دوبارهٔ راهنمای شروع» در تنظیمات است. تور تمام شد — موفق باشید!',
    '#/settings', nav('#/settings')),
];

export const SECRETARY_STEPS: TutorialStep[] = [
  step('sec-01-welcome', 'secretary', 'به «مرکز جامع» خوش آمدید',
    'این تور کوتاه، صفحه‌های روزمرهٔ منشی را نشان می‌دهد. هر لحظه می‌توانید با «رد کردن» خارج شوید — تور هیچ مسیری را قفل نمی‌کند.',
    '#/dashboard', null),
  step('sec-02-appointments', 'secretary', 'تقویم نوبت‌ها',
    'قلب کار روزانهٔ شما: ثبت نوبت تازه، جابه‌جایی و مرور برنامهٔ درمانگرها در تقویم مرکز.',
    '#/appointments', nav('#/appointments')),
  step('sec-03-working-day', 'secretary', 'روز کاری (تابلوی امروز)',
    'تابلوی امروز مرکز: حضور و غیاب، جلسات جاری و وضعیت لحظه‌ای روز کاری.',
    '#/working-day', nav('#/working-day')),
  step('sec-04-waitlist', 'secretary', 'لیست انتظار',
    'متقاضیان خدمات جدید این‌جا ثبت و دنبال می‌شوند؛ از همین فهرست به نوبت تبدیلشان می‌کنید.',
    '#/waitlist', nav('#/waitlist')),
  step('sec-05-screening', 'secretary', 'سنجش روزانه',
    'چک‌لیست سنجش روزانهٔ نوآموزان — کارهای امروز را تیک بزنید تا از قلم نیفتد.',
    '#/screening', nav('#/screening')),
  step('sec-06-students', 'secretary', 'دانش‌آموزان',
    'فهرست دانش‌آموزان مرکز؛ پروندهٔ هر کودک، ارزیابی‌ها و گزارش‌هایش از همین‌جا باز می‌شود.',
    '#/students', nav('#/students')),
  step('sec-07-schools', 'secretary', 'مدارس',
    'فهرست مدارس همکار و اطلاعات تماس آن‌ها برای هماهنگی‌های مراجعه و غربالگری.',
    '#/schools', nav('#/schools')),
  step('sec-08-archive', 'secretary', 'آرشیو',
    'بایگانی پرونده‌های بسته‌شده؛ هر زمان لازم شد از همین‌جا بازیابی می‌شوند.',
    '#/archive', nav('#/archive')),
  step('sec-09-outbox', 'secretary', 'صندوق اعلان‌ها',
    'اعلان‌ها و یادآوری‌های ارسالی به خانواده‌ها و همکاران از این صندوق مدیریت می‌شود.',
    '#/outbox', nav('#/outbox')),
  step('sec-10-reports', 'secretary', 'آمار دوره',
    'گزارش آماری دوره؛ خروجی فعالیت‌های مرکز را برای مدیر از همین صفحه آماده می‌کنید.',
    '#/reports', nav('#/reports')),
  step('sec-11-end', 'secretary', 'تنظیمات و پایان تور',
    'بازهٔ کاری مرکز و «اجرای دوبارهٔ راهنمای شروع» در تنظیمات است. تور تمام شد — موفق باشید!',
    '#/settings', nav('#/settings')),
];

export const THERAPIST_STEPS: TutorialStep[] = [
  step('thr-01-welcome', 'therapist', 'به «مرکز جامع» خوش آمدید',
    'این تور کوتاه، ابزارهای درمانگری را نشان می‌دهد. هر لحظه می‌توانید با «رد کردن» خارج شوید — تور هیچ مسیری را قفل نمی‌کند.',
    '#/dashboard', null),
  step('thr-02-appointments', 'therapist', 'تقویم من',
    'برنامهٔ شخصی شما: نوبت‌های امروز و هفتهٔ پیشِ رو در تقویم خودتان.',
    '#/appointments', nav('#/appointments')),
  step('thr-03-today', 'therapist', 'همین حالا (داشبورد)',
    'کاشی «همین حالا» تابلوی روز کاری شماست: خط جلسات امروز، حضور مراجعان و ثبت رویدادها همه در داشبورد جمع است.',
    '#/dashboard', nav('#/dashboard')),
  step('thr-04-waitlist', 'therapist', 'لیست انتظار',
    'متقاضیان جدید را می‌بینید و می‌توانید برایشان ثبت‌نام اولیه انجام دهید.',
    '#/waitlist', nav('#/waitlist')),
  step('thr-05-students', 'therapist', 'دانش‌آموزان و گزارش پیشرفت',
    'پروندهٔ هر کودک این‌جاست؛ «گزارش پیشرفت» از داخل پروفایل همان دانش‌آموز ساخته می‌شود.',
    '#/students', nav('#/students')),
  step('thr-06-treatment-plans', 'therapist', 'طرح درمان',
    'طرح درمان هر کودک و مداخلات تعیین‌شده — مبنای کار هفتگی شما.',
    '#/treatment-plans', nav('#/treatment-plans')),
  step('thr-07-games', 'therapist', 'تجویز بازی',
    'بسته‌های بازی شناختی را همین‌جا برای کودک تجویز می‌کنید؛ نتیجهٔ هر جلسه در گزارش می‌نشیند.',
    '#/games', nav('#/games')),
  step('thr-08-exercises', 'therapist', 'کارت‌های آماده',
    'بانک تمرین‌های آماده برای ارسال به خانواده — به‌جای نوشتن از صفر، کارت مناسب را بفرستید.',
    '#/exercises', nav('#/exercises')),
  step('thr-09-case-event-types', 'therapist', 'فرم‌ها و پرسش‌نامه‌ها',
    'فرم‌ها و پرسش‌نامه‌های استانداردِ پرونده؛ تکمیل آن‌ها روند ارزیابی را یکدست می‌کند.',
    '#/case-event-types', nav('#/case-event-types')),
  step('thr-10-end', 'therapist', 'پایان تور',
    'همه چیز آماده است: از «تقویم من» شروع کنید. تور تمام شد — موفق باشید!',
    '#/dashboard', null),
];

export function stepsForRole(role: TutorialRole): TutorialStep[] {
  if (role === 'manager') return MANAGER_STEPS;
  if (role === 'secretary') return SECRETARY_STEPS;
  return THERAPIST_STEPS;
}

export function allTutorialSteps(): TutorialStep[] {
  return [...MANAGER_STEPS, ...SECRETARY_STEPS, ...THERAPIST_STEPS];
}

export function supportedRole(role: string | null | undefined): TutorialRole | null {
  if (role === 'manager' || role === 'secretary' || role === 'therapist') return role;
  return null;
}
